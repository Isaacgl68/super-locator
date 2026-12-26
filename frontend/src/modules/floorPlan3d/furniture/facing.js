// Which way the plan items face. The plan doesn't say it (a shelf turned 90° could face left or right), so it is
// worked out: the front is the side with more free floor, away from a wall or from a shelf that stands back to back.

const FAR = 8; // grid units; more free floor than this doesn't count
const AISLE = 1.5; // free floor needed on both sides for a two-sided piece
const TWO_SIDED_DEPTH = 1.8; // a shelf this deep in the open has two fronts
const SAMPLES = [-0.35, 0, 0.35]; // where along the width the free floor is measured

const radians = (deg) => (deg * Math.PI) / 180;

function frameOf(item) {
  const a = radians(item.rotation);
  return {
    x: item.x + item.width / 2,
    y: item.y + item.height / 2,
    cos: Math.cos(a),
    sin: Math.sin(a),
    hw: item.width / 2,
    hh: item.height / 2,
  };
}

/** Distance from a point along a direction to a rectangle; FAR = doesn't hit it. */
function distanceTo(px, py, dx, dy, r) {
  const ox = px - r.x;
  const oy = py - r.y;
  // The ray as seen by the rectangle
  const x = ox * r.cos + oy * r.sin;
  const y = -ox * r.sin + oy * r.cos;
  const vx = dx * r.cos + dy * r.sin;
  const vy = -dx * r.sin + dy * r.cos;
  let near = -Infinity;
  let far = Infinity;
  for (const [o, v, h] of [[x, vx, r.hw], [y, vy, r.hh]]) {
    if (Math.abs(v) < 1e-9) {
      if (Math.abs(o) >= h) return FAR;
    } else {
      const t1 = (-h - o) / v;
      const t2 = (h - o) / v;
      near = Math.max(near, Math.min(t1, t2));
      far = Math.min(far, Math.max(t1, t2));
    }
  }
  return near > far || far <= 1e-6 ? FAR : Math.max(0, near);
}

/** Distance from a point along a direction to the floor's edge. */
function distanceToEdge(px, py, dx, dy, floor) {
  let d = FAR;
  if (dx > 1e-9) d = Math.min(d, (floor.width - px) / dx);
  if (dx < -1e-9) d = Math.min(d, -px / dx);
  if (dy > 1e-9) d = Math.min(d, (floor.height - py) / dy);
  if (dy < -1e-9) d = Math.min(d, -py / dy);
  return Math.max(0, d);
}

/** Average free floor in front of (side 1) or behind (side -1) an unrotated item. */
function freeFloor(frame, side, others, floor) {
  // Unrotated, the front looks to the bottom of the plan (+y)
  const dx = -frame.sin * side;
  const dy = frame.cos * side;
  const sum = SAMPLES.reduce((total, s) => {
    const along = s * 2 * frame.hw;
    const out = frame.hh - 0.02; // a little inside, so touching neighbors count
    const px = frame.x + frame.cos * along + dx * out;
    const py = frame.y + frame.sin * along + dy * out;
    let d = distanceToEdge(px, py, dx, dy, floor);
    for (const other of others) d = Math.min(d, distanceTo(px, py, dx, dy, other));
    return total + d;
  }, 0);
  return sum / SAMPLES.length;
}

/**
 * @param {object[]} items plan items (unrotated x, y, width, height + rotation in degrees)
 * @param {{ width: number, height: number }} floor
 * @returns {Map<string, { front: 1|-1, open: boolean, exit: 1|-1 }>} by plan item id: front = 1 when the front is the item's
 *   own bottom side (-1 = its top side); open = deep, with an aisle on both sides; exit = the end of its width
 *   (1 = right) that is nearer to the front of the store
 */
export function facingOf(items, floor) {
  const frames = items.map(frameOf);
  return new Map(items.map((item, i) => {
    const frame = frames[i];
    const others = frames.filter((_, j) => j !== i);
    const ahead = freeFloor(frame, 1, others, floor);
    const behind = freeFloor(frame, -1, others, floor);
    const toEntrance = frame.cos >= -1e-6 ? 1 : -1;
    const front = Math.abs(ahead - behind) < 0.25 ? toEntrance : Math.sign(ahead - behind);
    return [item.id, {
      front,
      open: item.height >= TWO_SIDED_DEPTH && ahead >= AISLE && behind >= AISLE,
      exit: frame.sin >= -1e-6 ? 1 : -1,
    }];
  }));
}
