import { Matrix4 } from 'three';

// What the furniture is built with. All sizes are in grid units: 1 = half a meter.

/** Colors of the materials. */
export const M = {
  white: '#f4f5f3',
  cream: '#ece4d4',
  grey: '#b9bfc2',
  dark: '#3a4145',
  black: '#23282b',
  steel: '#d3d8db',
  chrome: '#e6eaec',
  wood: '#b98a5c',
  woodLight: '#d9b88c',
  woodDark: '#7a5234',
  glass: '#cfe8ee',
  lamp: '#fffbe9',
  cool: '#eafaff',
  screen: '#8fd3ff',
  red: '#d5392c',
  leaf: '#4d9a3f',
  ice: '#eef6f9',
};

// Packages: each partition gets one of these, so the parts of a shelf look different.
const PACKAGES = [
  ['#d8402f', '#f2c230', '#f6efe0', '#b52a20'],
  ['#2f8f4e', '#a9cf54', '#f4f1e4', '#1f6b3a'],
  ['#2b6cb8', '#8cc4ea', '#f5f7f8', '#1d4a86'],
  ['#e98a2b', '#8a5230', '#f3dcae', '#c7611e'],
  ['#8b4a9e', '#e79bbd', '#f7eef2', '#c04f86'],
  ['#c9a26a', '#6e4a2e', '#efe3cb', '#9c7440'],
  ['#1f9c9c', '#f0d24a', '#eef6f5', '#17706f'],
  ['#e25c5c', '#f7f2ea', '#4a5a6a', '#f0a63c'],
  ['#f0c93a', '#3e7fc1', '#fdfaf0', '#dd6b2a'],
  ['#5d7f3a', '#d9d08b', '#a8482f', '#f1ecd8'],
];

/** A number from a text, the same every time. */
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Random numbers 0-1 that are the same every time for a seed (mulberry32). */
export function randomFrom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const QUARTER = Math.PI / 2;
const APART = 0.012; // between faces that would lie in one plane

/**
 * Two faces in one plane flicker when the camera moves: the graphics card can't tell which is in front. So where a face of
 * a new box would lie in the plane of an earlier box's, over it and in another color, it is moved out a little.
 * @param {object[]} boxes the earlier ones: { min: [x, y, z], max, look }; the new one is added
 */
function keepApart(boxes, box) {
  const { min, max, look } = box;
  const over = (o, axis) => min[axis] < o.max[axis] && max[axis] > o.min[axis];
  const others = boxes.filter((o) => o.look !== look);
  for (let axis = 0; axis < 3; axis++) {
    const near = others.filter((o) => over(o, (axis + 1) % 3) && over(o, (axis + 2) % 3));
    while (near.some((o) => Math.abs(o.max[axis] - max[axis]) < APART * 0.9)) max[axis] += APART;
    if (axis === 1) continue; // nobody looks from below
    while (near.some((o) => Math.abs(o.min[axis] - min[axis]) < APART * 0.9)) min[axis] -= APART;
  }
  boxes.push(box);
}

/**
 * One piece of furniture (or one side of a two-sided one) while it is built: x = along its width, 0 in the middle;
 * z = depth, the front is +; y = up from the floor. The builders in this folder only see this.
 */
export class Piece {
  /**
   * @param {import('../scene/partBatch.js').default} batch
   * @param {object} o
   * @param {Matrix4} o.frame where it stands; w, d = its size
   * @param {{ x0: number, x1: number, id: string }[]} o.spans its partitions, left to right as seen from the front
   * @param {string} o.accent the color its type has in the 2D map
   * @param {1|-1} o.exit the end of its width nearer to the front of the store
   * @param {boolean} o.detailed draw single products (else groups)
   */
  constructor(batch, { frame, w, d, spans, accent, exit, detailed, itemId }) {
    Object.assign(this, { batch, frame, w, d, spans, accent, exit, detailed, itemId });
    this.random = randomFrom(hash(String(itemId)));
    this.goodsOf = new Map();
    this.boxes = []; // of the furniture itself, for keepApart
  }

  /** Any part; y is its middle. */
  part(shape, x, y, z, w, h, d, color, { m = 'matte', part = null, rx, ry, rz } = {}) {
    this.batch.add(this.frame, { shape, material: m, x, y, z, w, h, d, rx, ry, rz, color }, { itemId: this.itemId, partitionId: part });
  }

  /** A box standing at height y. */
  box(x, y, z, w, h, d, color, options) {
    if (options?.part) { // goods: many, and they stand inside
      this.part('box', x, y + h / 2, z, w, h, d, color, options);
      return;
    }
    const min = [x - w / 2, y, z - d / 2];
    const max = [x + w / 2, y + h, z + d / 2];
    keepApart(this.boxes, { min, max, look: `${color}/${options?.m}` });
    const middle = min.map((a, i) => (a + max[i]) / 2);
    const size = min.map((a, i) => max[i] - a);
    this.part('box', ...middle, ...size, color, options);
  }

  /** A cylinder standing at height y; `axis` x or z = lying, with y its middle. */
  tube(x, y, z, size, length, color, { axis = 'y', ...options } = {}) {
    if (axis === 'y') this.part('cylinder', x, y + length / 2, z, size, length, size, color, options);
    else this.part('cylinder', x, y, z, size, length, size, color, { ...options, ...(axis === 'x' ? { rz: QUARTER } : { rx: QUARTER }) });
  }

  /** A ball lying at height y. */
  ball(x, y, z, w, h, d, color, options) {
    this.part('ball', x, y + h / 2, z, w, h, d, color, { m: 'gloss', ...options });
  }

  /** What a partition's goods look like: `colors`, `bottles` (else boxes), `random` for the rest; the same every time. */
  goods(span) {
    let goods = this.goodsOf.get(span.id);
    if (!goods) {
      const seed = hash(`${this.itemId}/${span.id}`);
      goods = { colors: PACKAGES[seed % PACKAGES.length], bottles: (seed >>> 8) % 3 === 0, random: randomFrom(seed) };
      this.goodsOf.set(span.id, goods);
    }
    return goods;
  }

  /** The places of `count` things side by side along x0..x1: [x, width]. */
  static split(x0, x1, size) {
    const count = Math.max(1, Math.round((x1 - x0) / size));
    const width = (x1 - x0) / count;
    return Array.from({ length: count }, (_, i) => [x0 + width * (i + 0.5), width]);
  }

  /**
   * A row of packages on a shelf, from x0 to x1: a few of the same next to each other, then others.
   * @param {object} o y = the shelf's top; front = z of their front; depth; maxH = room above the shelf
   */
  row(span, { x0 = span.x0 + 0.08, x1 = span.x1 - 0.08, y, front, depth, maxH, goods = this.goods(span), size = 0.46 }) {
    const { colors, bottles, random } = goods;
    const options = { m: 'gloss', part: span.id };
    for (let x = x0; x1 - x > 0.12;) {
      const height = maxH * (0.55 + random() * 0.38);
      const color = colors[Math.floor(random() * colors.length)];
      const label = colors[Math.floor(random() * colors.length)];
      const asBottles = bottles && random() < 0.7;
      const width = asBottles ? size * 0.62 : size * (0.7 + random() * 0.7);
      const count = Math.max(1, Math.min(asBottles ? 5 : 2 + Math.floor(random() * 4), Math.floor((x1 - x) / width)));
      const run = Math.min(count * width, x1 - x);
      if (!this.detailed) {
        this.box(x + run / 2, y, front - depth / 2, run - 0.06, height, depth, color, options);
      } else {
        const w = run / count;
        for (let i = 0; i < count; i++) {
          const cx = x + w * (i + 0.5);
          if (asBottles) {
            const s = Math.min(w, depth) * 0.88;
            this.tube(cx, y, front - s / 2, s, height * 0.76, color, options);
            this.tube(cx, y + height * 0.76, front - s / 2, s * 0.44, height * 0.22, label, options);
          } else {
            this.box(cx, y, front - depth / 2, w - 0.035, height, depth, color, options);
          }
        }
        // One printed band over the whole group
        if (!asBottles && label !== color) this.box(x + run / 2, y + height * 0.3, front, run - 0.05, height * 0.34, 0.02, label, options);
      }
      x += run + 0.03;
    }
  }
}
