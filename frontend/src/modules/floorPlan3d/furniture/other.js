import { M, Piece } from './kit.js';

/** A promotion: a pile of cartons on a pallet, with a sign. */
export function promoStand(p, { height }) {
  const { w, d, spans, accent } = p;
  p.box(0, 0, 0, w * 0.96, 0.2, d * 0.96, M.wood);
  const layers = 3;
  const layer = (height * 0.58) / layers;
  for (const span of spans) {
    const { colors, random } = p.goods(span);
    for (let l = 0; l < layers; l++) {
      const inset = l * 0.14;
      for (const [x, width] of Piece.split(span.x0 + 0.06 + inset, span.x1 - 0.06 - inset, p.detailed ? 0.7 : 1.2)) {
        const color = colors[Math.floor(random() * 2)];
        p.box(x, 0.2 + l * layer, 0, width - 0.05, layer - 0.04, d * 0.9 - inset * 2, color, { m: 'gloss', part: span.id });
        if (p.detailed) p.box(x, 0.2 + (l + 0.3) * layer, 0, width - 0.2, layer * 0.4, d * 0.9 - inset * 2 + 0.03, M.white, { part: span.id });
      }
    }
  }
  p.tube(0, 0.2, -d * 0.3, 0.08, height - 0.5, M.chrome, { m: 'metal' });
  p.box(0, height - 0.75, -d * 0.3, Math.min(w * 0.8, 2.4), 0.75, 0.08, accent, { m: 'gloss' });
}

/** Clothes on a rail. */
export function hangingRack(p, { height }) {
  const { w, d, spans, accent } = p;
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 0.1);
    p.tube(x, 0, 0, 0.08, height, M.chrome, { m: 'metal' });
    p.box(x, 0, 0, 0.1, 0.08, d * 0.8, M.dark);
  }
  p.tube(0, height - 0.06, 0, 0.08, w - 0.1, M.chrome, { m: 'metal', axis: 'x' });
  p.box(0, height, 0, Math.min(w * 0.6, 1.6), 0.3, 0.06, accent, { m: 'gloss' });
  for (const span of spans) {
    const { colors, random } = p.goods(span);
    for (const [x] of Piece.split(span.x0 + 0.2, span.x1 - 0.2, p.detailed ? 0.2 : 0.4)) {
      const long = height * (0.42 + random() * 0.14);
      p.box(x, height - 0.2 - long, 0, 0.12, long, Math.min(d * 0.62, 0.9), colors[Math.floor(random() * colors.length)], { part: span.id });
    }
  }
}

/** Tools and small things hanging on a board. */
export function pegboard(p, { height }) {
  const { w, d, spans, accent } = p;
  const z = -d / 2 + 0.14;
  p.box(0, 0, 0, w, 0.3, d * 0.9, M.dark);
  p.box(0, 0.3, z - 0.06, w, height - 0.3, 0.1, M.cream);
  p.box(0, height - 0.3, z, w, 0.3, 0.14, accent, { m: 'gloss' });
  for (const span of spans) {
    const { colors, random } = p.goods(span);
    for (const [x, width] of Piece.split(span.x0 + 0.1, span.x1 - 0.1, 0.55)) {
      for (let row = 0; row < 4; row++) {
        const h = 0.3 + random() * 0.3;
        p.box(x, 0.5 + row * ((height - 1) / 4), z + 0.12, width * 0.6, h, 0.22, colors[Math.floor(random() * colors.length)], { m: 'gloss', part: span.id });
      }
    }
  }
}

/** A block with doors: lockers, storage cabinets. */
export function lockers(p, { height, body = M.grey }) {
  const { w, d, accent } = p;
  const front = d / 2 - 0.03;
  p.box(0, 0, 0, w, height, d - 0.06, body);
  p.box(0, height, 0, w + 0.04, 0.08, d, M.dark);
  for (const [x, width] of Piece.split(-w / 2, w / 2, 0.9)) {
    p.box(x, 0.16, front + 0.01, width - 0.07, height - 0.26, 0.04, accent, { m: 'gloss' });
    p.box(x + width * 0.28, height * 0.48, front + 0.05, 0.05, 0.3, 0.05, M.chrome, { m: 'metal' });
  }
}

/** A door in its frame. */
export function door(p, { height }) {
  const { w, d, accent } = p;
  const wide = Math.min(w * 0.9, 2);
  p.box(0, 0, 0, wide + 0.3, height, Math.min(d, 0.3), M.white);
  p.box(0, 0, 0, wide, height - 0.2, Math.min(d, 0.3) + 0.08, accent);
  p.ball(wide * 0.36, height * 0.46, Math.min(d, 0.3) / 2 + 0.06, 0.14, 0.14, 0.14, M.chrome, { m: 'metal' });
}

/** A table with chairs. */
export function table(p, { height, chairs = true }) {
  const { w, d, accent } = p;
  p.box(0, height - 0.12, 0, w * 0.92, 0.12, d * 0.62, accent, { m: 'gloss' });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) p.tube(sx * w * 0.4, 0, sz * d * 0.24, 0.1, height - 0.12, M.dark);
  }
  if (!chairs) return;
  for (const [x] of Piece.split(-w * 0.45, w * 0.45, 1.3)) {
    for (const s of [-1, 1]) {
      p.box(x, height * 0.55, s * d * 0.4, 0.6, 0.08, 0.5, M.woodLight);
      p.box(x, 0, s * d * 0.4, 0.1, height * 0.55, 0.1, M.dark);
    }
  }
}

/** Washing machines side by side. */
export function laundry(p, { height }) {
  const { w, d, accent } = p;
  for (const [x, width] of Piece.split(-w / 2, w / 2, 1.25)) {
    p.box(x, 0, 0, width - 0.06, height, d - 0.1, M.white, { m: 'gloss' });
    p.box(x, height - 0.3, d / 2 - 0.04, width - 0.1, 0.24, 0.04, accent, { m: 'gloss' });
    const size = Math.min(width, height) * 0.58;
    p.tube(x, height * 0.42, d / 2 - 0.04, size, 0.08, M.chrome, { m: 'metal', axis: 'z' });
    p.tube(x, height * 0.42, d / 2, size * 0.76, 0.06, M.black, { m: 'gloss', axis: 'z' });
  }
}

/** A board on posts: information, signs. */
export function board(p, { height }) {
  const { w, d, accent } = p;
  for (const side of [-1, 1]) {
    p.tube(side * w * 0.42, 0, 0, 0.1, height, M.dark);
    p.box(side * w * 0.42, 0, 0, 0.14, 0.08, Math.min(d, 0.9), M.dark);
  }
  p.box(0, height * 0.42, 0, w * 0.86, height * 0.55, 0.12, accent, { m: 'gloss' });
  for (const s of [-1, 1]) p.box(0, height * 0.48, s * 0.07, w * 0.76, height * 0.42, 0.02, M.white);
}

/** A sign that lies on the floor. */
export function floorSign(p) {
  const { w, d, accent } = p;
  p.box(0, 0, 0, w * 0.96, 0.03, d * 0.96, accent, { m: 'gloss' });
  p.box(0, 0.02, 0, w * 0.7, 0.02, d * 0.5, M.white);
}

/** A banner that hangs over the floor. */
export function banner(p, { height }) {
  const { w, accent } = p;
  p.box(0, height - 1.1, 0, w, 1.1, 0.06, accent);
  p.tube(0, height, 0, 0.08, w, M.chrome, { m: 'metal', axis: 'x' });
  for (const side of [-1, 1]) p.tube(side * w * 0.45, height, 0, 0.03, 1.2, M.grey);
}

/** Posts with a belt between them. */
export function queueDivider(p, { height }) {
  const { w, accent } = p;
  const xs = [-w / 2 + 0.2, ...Piece.split(-w / 2 + 0.2, w / 2 - 0.2, 2.4).slice(1).map(([x, width]) => x - width / 2), w / 2 - 0.2];
  for (const x of xs) {
    p.tube(x, 0, 0, 0.5, 0.08, M.dark);
    p.tube(x, 0, 0, 0.1, height, M.chrome, { m: 'metal' });
  }
  p.box(0, height - 0.24, 0, w - 0.4, 0.14, 0.04, accent);
}

/** Anything that has no builder of its own (a type that was added later): a neat block in its color. */
export function block(p, { height }) {
  const { w, d, accent } = p;
  p.box(0, 0, 0, w - 0.1, 0.12, d - 0.1, M.dark);
  p.box(0, 0.12, 0, w - 0.04, height - 0.3, d - 0.04, M.white, { m: 'gloss' });
  p.box(0, height - 0.18, 0, w, 0.18, d, accent, { m: 'gloss' });
}
