// Finds the way on a floor, around the furniture. Pure math, in grid units; no imports.

const CELL = 0.5; // the floor is divided into squares of this size
const MAX_CELLS = 150000; // larger squares on a very big floor
const BODY = 0.7; // free floor needed on each side: a gap of less than about 1.5 (75 cm) isn't a way
const ROOM = 2; // nearer than this to furniture or a wall is walked only when needed: the way keeps to the middle of an aisle
const TIGHT = 2; // how much longer a step right beside the furniture counts
const CORNER = 0.8; // corners of the way are rounded from this far
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** A queue that gives the cell with the lowest value first (binary heap). */
class CellQueue {
  cells = [];
  values = [];

  get size() { return this.cells.length; }

  push(cell, value) {
    let i = this.cells.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.values[parent] <= value) break;
      this.cells[i] = this.cells[parent];
      this.values[i] = this.values[parent];
      i = parent;
    }
    this.cells[i] = cell;
    this.values[i] = value;
  }

  pop() {
    const first = [this.cells[0], this.values[0]];
    const cell = this.cells.pop();
    const value = this.values.pop();
    const n = this.cells.length;
    if (n) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= n) break;
        if (child + 1 < n && this.values[child + 1] < this.values[child]) child++;
        if (this.values[child] >= value) break;
        this.cells[i] = this.cells[child];
        this.values[i] = this.values[child];
        i = child;
      }
      this.cells[i] = cell;
      this.values[i] = value;
    }
    return first;
  }
}

/** Where one can walk on a floor. */
export default class WalkMap {
  /**
   * @param {{ width: number, height: number }} floor
   * @param {object[]} blocks plan items that stand in the way (unrotated x, y, width, height + rotation in degrees)
   */
  constructor(floor, blocks) {
    this.floor = floor;
    this.cell = Math.max(CELL, Math.sqrt((floor.width * floor.height) / MAX_CELLS));
    this.cols = Math.max(1, Math.ceil(floor.width / this.cell));
    this.rows = Math.max(1, Math.ceil(floor.height / this.cell));
    this.cost = this.costs(blocks); // of a step on each cell; Infinity = can't be walked on
    this.keepLargestArea();
  }

  xOf(i) { return ((i % this.cols) + 0.5) * this.cell; }
  yOf(i) { return (Math.floor(i / this.cols) + 0.5) * this.cell; }

  /** The cell of a point; -1 = not on the floor. */
  cellAt(x, y) {
    const col = Math.floor(x / this.cell);
    const row = Math.floor(y / this.cell);
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows ? -1 : row * this.cols + col;
  }

  /** How much free floor there is around a point; 0 = off the floor. */
  freeAt(x, y) { return this.free[this.cellAt(x, y)] ?? 0; }

  canStand({ x, y }) { return this.cost[this.cellAt(x, y)] < Infinity; }

  costs(blocks) {
    const { cell, cols, rows, floor } = this;
    const free = new Float32Array(cols * rows); // distance to the nearest furniture or wall
    for (let i = 0; i < free.length; i++) {
      const x = this.xOf(i);
      const y = this.yOf(i);
      free[i] = Math.min(ROOM, x, y, floor.width - x, floor.height - y);
    }
    for (const b of blocks) {
      const angle = (b.rotation * Math.PI) / 180;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const [cx, cy] = [b.x + b.width / 2, b.y + b.height / 2];
      const reach = Math.hypot(b.width, b.height) / 2 + ROOM;
      const from = (v) => Math.max(0, Math.floor((v - reach) / cell));
      const to = (v, max) => Math.min(max - 1, Math.floor((v + reach) / cell));
      for (let row = from(cy); row <= to(cy, rows); row++) {
        for (let col = from(cx); col <= to(cx, cols); col++) {
          const dx = (col + 0.5) * cell - cx;
          const dy = (row + 0.5) * cell - cy;
          // As seen by the unrotated item
          const outX = Math.max(0, Math.abs(dx * cos + dy * sin) - b.width / 2);
          const outY = Math.max(0, Math.abs(dy * cos - dx * sin) - b.height / 2);
          const i = row * cols + col;
          free[i] = Math.min(free[i], Math.hypot(outX, outY));
        }
      }
    }
    this.free = free;
    return free.map((d) => (d < BODY ? Infinity : 1 + TIGHT * (1 - d / ROOM)));
  }

  /** The cells one step from a cell, as f(cell, length); not diagonally past a corner. */
  eachNext(i, f) {
    const { cols, rows, cost } = this;
    const col = i % cols;
    const row = (i - col) / cols;
    for (const [dx, dy] of AROUND) {
      if (col + dx < 0 || col + dx >= cols || row + dy < 0 || row + dy >= rows) continue;
      const next = i + dx + dy * cols;
      if (cost[next] === Infinity) continue;
      if (dx && dy && (cost[i + dx] === Infinity || cost[i + dy * cols] === Infinity)) continue;
      f(next, this.cell * (dx && dy ? Math.SQRT2 : 1));
    }
  }

  /** Closes what is cut off from the store (behind a counter), so there is a way between any two places left. */
  keepLargestArea() {
    const { cost } = this;
    const area = new Int32Array(cost.length);
    let largest = { id: 0, size: 0 };
    let id = 0;
    for (let start = 0; start < cost.length; start++) {
      if (area[start] || cost[start] === Infinity) continue;
      area[start] = ++id;
      const cells = [start];
      for (let n = 0; n < cells.length; n++) {
        this.eachNext(cells[n], (next) => {
          if (area[next]) return;
          area[next] = id;
          cells.push(next);
        });
      }
      if (cells.length > largest.size) largest = { id, size: cells.length };
    }
    for (let i = 0; i < cost.length; i++) if (area[i] !== largest.id) cost[i] = Infinity;
  }

  /** The nearest place to a point where one can stand: { x, y, cell, distance } (the point itself when possible); null = nowhere. */
  nearest(x, y) {
    const own = this.cellAt(x, y);
    if (own >= 0 && this.cost[own] !== Infinity) return { x, y, cell: own, distance: 0 };
    let best = -1;
    let least = Infinity;
    for (let i = 0; i < this.cost.length; i++) {
      if (this.cost[i] === Infinity) continue;
      const d = (this.xOf(i) - x) ** 2 + (this.yOf(i) - y) ** 2;
      if (d < least) [best, least] = [i, d];
    }
    return best < 0 ? null : { x: this.xOf(best), y: this.yOf(best), cell: best, distance: Math.sqrt(least) };
  }

  /**
   * How far every cell is from the nearest of the goals. Worked out once per search: the way from any place is then quick to
   * find, also while the user drags the figure.
   * @param {{ x: number, y: number, cell: number }[]} goals x, y = where the way ends; cell = where one stands there
   */
  distancesTo(goals) {
    const far = new Float64Array(this.cost.length).fill(Infinity);
    const goalAt = new Map();
    const queue = new CellQueue();
    for (const goal of goals) {
      if (goalAt.has(goal.cell)) continue;
      goalAt.set(goal.cell, goal);
      far[goal.cell] = 0;
      queue.push(goal.cell, 0);
    }
    while (queue.size) {
      const [i, value] = queue.pop();
      if (value > far[i]) continue;
      this.eachNext(i, (next, length) => {
        const there = value + this.step(i, next, length);
        if (there >= far[next]) return;
        far[next] = there;
        queue.push(next, there);
      });
    }
    return { far, goalAt };
  }

  step(a, b, length) { return (length * (this.cost[a] + this.cost[b])) / 2; }

  /**
   * The way from a point to the nearest goal, as points; null = there is none.
   * @param {ReturnType<WalkMap['distancesTo']>} distances
   */
  wayFrom({ x, y }, { far, goalAt }) {
    const start = this.nearest(x, y);
    if (!start || far[start.cell] === Infinity) return null;
    const cells = [start.cell];
    for (let i = start.cell; !goalAt.has(i);) {
      let best = -1;
      let least = Infinity;
      this.eachNext(i, (next, length) => {
        const total = far[next] + this.step(i, next, length);
        if (total < least && far[next] < far[i]) [best, least] = [next, total];
      });
      if (best < 0) return null;
      cells.push(best);
      i = best;
    }
    const goal = goalAt.get(cells.at(-1));
    const middles = cells.map((i) => ({ x: this.xOf(i), y: this.yOf(i) }));
    middles[0] = { x: start.x, y: start.y }; // from the figure itself
    const points = this.straighten(middles, cells.map((i) => far[i]));
    if (start.distance) points.unshift({ x, y }); // held over furniture: first out of there
    return this.roundCorners([...points, { x: goal.x, y: goal.y }]);
  }

  /** Leaves out the points between which one can as well go straight. `far` = of each point. */
  straighten(points, far) {
    const kept = [points[0]];
    let from = 0;
    for (let i = 2; i < points.length; i++) {
      if (this.straightCost(points[from], points[i]) <= (far[from] - far[i]) * 1.02 + 0.2) continue;
      from = i - 1;
      kept.push(points[from]);
    }
    if (points.length > 1) kept.push(points.at(-1));
    return kept;
  }

  straightCost({ x, y }, to) {
    const [dx, dy] = [to.x - x, to.y - y];
    const length = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil((length / this.cell) * 5)); // close enough not to skip the corner of a shelf
    let sum = 0;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      sum += this.cost[this.cellAt(x + dx * t, y + dy * t)];
      if (sum === Infinity) return Infinity;
    }
    return (sum * length) / n;
  }

  /** Rounds the corners of a way, as far as the furniture leaves room. */
  roundCorners(points) {
    const out = [points[0]];
    for (let i = 1; i < points.length - 1; i++) {
      const curves = [CORNER, CORNER / 2, CORNER / 4].map((reach) => curve(points[i - 1], points[i], points[i + 1], reach));
      out.push(...(curves.find((c) => c.every((p) => this.cost[this.cellAt(p.x, p.y)] < Infinity)) ?? [points[i]]));
    }
    out.push(points.at(-1));
    return out;
  }
}

/** A corner p between a and b, cut from `reach` before it to `reach` after it. */
function curve(a, p, b, reach) {
  const toward = (to) => { // not past the middle
    const length = Math.hypot(to.x - p.x, to.y - p.y) || 1;
    const k = Math.min(reach, length / 2) / length;
    return { x: p.x + (to.x - p.x) * k, y: p.y + (to.y - p.y) * k };
  };
  const [from, to] = [toward(a), toward(b)];
  return [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const [ka, kp, kb] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return { x: ka * from.x + kp * p.x + kb * to.x, y: ka * from.y + kp * p.y + kb * to.y };
  });
}

/** Points along a way at even distances, from its start on; the first one after `skip`. */
export function alongWay(points, gap, skip = gap) {
  const dots = [];
  let next = skip;
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    for (; next <= walked + length; next += gap) {
      const k = (next - walked) / (length || 1);
      dots.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    }
    walked += length;
  }
  return dots;
}

/** The dots of a way, counted from its end: they stay where they are while the figure comes nearer. `feet` = left free before the figure. */
export function dotsAlong(points, gap, feet) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return alongWay([...points].reverse(), gap, gap / 2).filter((_, i) => (i + 0.5) * gap <= length - feet);
}
