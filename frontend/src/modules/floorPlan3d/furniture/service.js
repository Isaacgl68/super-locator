import { M, Piece } from './kit.js';

/** Glass sliding doors under a sign, and a mat inside. */
export function gate(p, { height, mat = M.dark }) {
  const { w, d, accent } = p;
  const rear = -d / 2 + 0.2;
  p.box(0, 0, 0.1, w * 0.72, 0.04, d - 0.3, mat);
  for (const side of [-1, 1]) {
    p.box(side * (w / 2 - 0.12), 0, rear, 0.24, height, 0.36, M.steel, { m: 'metal' });
    p.box(side * w * 0.36, 0.06, rear, w * 0.24, height - 0.8, 0.05, M.glass, { m: 'glass' });
    p.box(side * w * 0.24, 0, rear, 0.08, height - 0.7, 0.1, M.chrome, { m: 'metal' });
  }
  p.box(0, height - 0.75, rear, w, 0.75, 0.42, accent, { m: 'gloss' });
  p.box(0, height - 0.5, rear + 0.22, w * 0.5, 0.26, 0.03, M.white, { m: 'light' });
}

/** Anti-theft posts. */
export function sensor(p, { height }) {
  const { w, d, accent } = p;
  for (const side of w > 1.5 ? [-1, 1] : [0]) {
    const x = side * (w / 2 - 0.2);
    p.box(x, 0, 0, 0.3, 0.12, d * 0.9, M.dark);
    p.box(x, 0.12, 0, 0.1, height - 0.12, d * 0.72, M.white, { m: 'gloss' });
    p.box(x, height * 0.7, 0, 0.13, 0.2, d * 0.74, accent, { m: 'gloss' });
  }
}

/** A service desk with screens. */
export function desk(p, { height }) {
  const { w, d, accent } = p;
  const depth = Math.min(d * 0.5, 1.4);
  const z = d / 2 - depth / 2;
  p.box(0, 0, z, w - 0.1, 0.16, depth - 0.16, M.black);
  p.box(0, 0.16, z, w, height * 0.8 - 0.16, depth, M.woodLight);
  p.box(0, height * 0.28, d / 2 + 0.01, w * 0.96, height * 0.26, 0.05, accent, { m: 'gloss' });
  p.box(0, height * 0.8, z, w + 0.08, 0.1, depth + 0.1, M.white, { m: 'gloss' });
  p.box(-w / 2 + depth / 2, 0, -d * 0.18, depth, height * 0.72, d * 0.6, M.woodLight);
  p.box(-w / 2 + depth / 2, height * 0.72, -d * 0.18, depth + 0.06, 0.1, d * 0.6, M.white, { m: 'gloss' });
  for (const [x] of Piece.split(-w / 2 + depth, w / 2, 3)) {
    p.box(x, height * 0.8 + 0.1, z - depth * 0.1, 0.1, 0.24, 0.1, M.dark);
    p.box(x, height * 0.8 + 0.26, z - depth * 0.1, 0.9, 0.56, 0.07, M.black);
    p.box(x, height * 0.8 + 0.3, z - depth * 0.1 - 0.05, 0.8, 0.46, 0.03, M.screen, { m: 'light' });
    p.tube(x, 0, -d * 0.2, 0.12, 0.8, M.chrome, { m: 'metal' });
    p.tube(x, 0.8, -d * 0.2, 0.66, 0.14, M.dark);
  }
}

/** Shopping carts pushed into each other, between rails. */
export function cartBay(p, { height }) {
  const { w, d, accent } = p;
  const lanes = Math.max(1, Math.floor(d / 1.35));
  const lane = d / lanes;
  for (let i = 0; i <= lanes; i++) {
    const z = -d / 2 + 0.06 + (i * (d - 0.12)) / lanes;
    p.tube(0, height * 0.42, z, 0.09, w, M.chrome, { m: 'metal', axis: 'x' });
    for (const [x] of Piece.split(-w / 2, w / 2, 3)) p.tube(x, 0, z, 0.08, height * 0.42, M.chrome, { m: 'metal' });
  }
  const step = p.detailed ? 0.5 : 0.8;
  for (let i = 0; i < lanes; i++) {
    const z = -d / 2 + lane * (i + 0.5);
    const wide = Math.min(lane - 0.35, 1);
    const count = Math.floor((w * (0.65 + p.random() * 0.25)) / step);
    for (let c = 0; c < count; c++) {
      const x = -w / 2 + 0.7 + c * step;
      p.part('box', x, height * 0.56, z, 1.1, 0.05, wide, M.grey, { m: 'metal', rz: 0.08 }); // the basket's bottom
      for (const s of [-1, 1]) {
        p.box(x, height * 0.56, z + (s * wide) / 2, 1.15, height * 0.26, 0.04, M.steel, { m: 'metal' });
        p.tube(x - 0.35, 0.1, z + (s * wide) / 2, 0.16, 0.08, M.black, { axis: 'z' });
      }
      p.box(x + 0.56, height * 0.5, z, 0.05, height * 0.32, wide, M.steel, { m: 'metal' });
      p.tube(x - 0.6, height * 0.86, z, 0.1, wide + 0.1, accent === '#1B1B2F' ? M.red : accent, { m: 'gloss', axis: 'x', ry: Math.PI / 2 });
    }
  }
}

/** Piles of shopping baskets. */
export function basketStand(p, { height }) {
  const { w, d, accent } = p;
  for (const [x, width] of Piece.split(-w / 2 + 0.1, w / 2 - 0.1, 1)) {
    const count = 5 + Math.floor(p.random() * 4);
    const wide = width * 0.82;
    const deep = Math.min(d * 0.7, 0.8);
    p.box(x, 0, 0, wide, 0.12, deep, M.dark);
    for (let i = 0; i < count; i++) p.box(x, 0.14 + i * 0.2, 0, wide * (i % 2 ? 1 : 0.96), 0.17, deep, i % 2 ? accent : M.red, { m: 'gloss' });
    const top = 0.14 + count * 0.2;
    p.box(x, top - 0.02, 0, wide * 0.84, 0.03, deep * 0.8, M.black);
    p.tube(x, Math.min(height, top + 0.2), 0, 0.06, wide, M.chrome, { m: 'metal', axis: 'x' });
  }
}
