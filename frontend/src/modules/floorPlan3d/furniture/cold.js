import { M, Piece } from './kit.js';

/** An open refrigerated display: a lit case with shelves and a roof over them. */
export function openFridge(p, { height }) {
  const { w, d, spans, accent } = p;
  const rear = -d / 2;
  const base = 0.75;
  const levels = 4;
  const top = height - 0.55;
  const gap = (top - base) / levels;
  const deep = d - 0.35;

  p.box(0, 0, 0, w, 0.18, d - 0.12, M.black);
  p.box(0, 0.18, 0, w, base - 0.22, d, M.steel, { m: 'metal' });
  p.box(0, base - 0.1, d / 2 - 0.04, w, 0.16, 0.1, M.dark); // bumper
  p.box(0, base, rear + 0.15, w, height - base, 0.3, M.white);
  for (const side of [-1, 1]) p.box(side * (w / 2 - 0.06), base, -0.12, 0.12, height - base, d - 0.24, M.dark);
  p.box(0, top + 0.05, rear + d * 0.42, w, 0.5, d * 0.84, M.dark);
  p.box(0, top + 0.1, rear + d * 0.84 + 0.03, w, 0.38, 0.06, accent, { m: 'gloss' });
  p.box(0, top, rear + d * 0.78, w - 0.3, 0.05, 0.14, M.cool, { m: 'light' });
  for (let level = 0; level < levels; level++) {
    const y = base + gap * level;
    const depth = deep * (level === 0 ? 0.98 : 0.72 - 0.05 * level);
    const front = rear + 0.3 + depth;
    p.box(0, y - 0.05, rear + 0.3 + depth / 2, w - 0.24, 0.05, depth, M.chrome, { m: 'metal' });
    p.box(0, y - 0.12, front, w - 0.24, 0.11, 0.03, M.white, { m: 'gloss' });
    for (const span of spans) {
      p.row(span, { x0: span.x0 + 0.14, x1: span.x1 - 0.14, y, front: front - 0.06, depth: depth * 0.75, maxH: gap - 0.12, size: 0.42 });
    }
  }
  for (const span of spans.slice(1)) p.box(span.x0, base, rear + d * 0.42, 0.05, top - base, d * 0.6, M.glass, { m: 'glass' });
}

/** A fridge with glass doors. */
export function doorFridge(p, { height }) {
  const { w, d, spans, accent } = p;
  const rear = -d / 2;
  const front = d / 2 - 0.08;
  const base = 0.45;
  const top = height - 0.5;
  const levels = 4;
  const gap = (top - base) / levels;

  p.box(0, 0, -0.04, w, base, d - 0.08, M.black);
  p.box(0, base, rear + 0.1, w, height - base, 0.2, M.white);
  p.box(0, top, -0.04, w, 0.5, d - 0.08, M.dark);
  p.box(0, top + 0.06, front + 0.03, w, 0.38, 0.06, accent, { m: 'gloss' });
  p.box(0, top - 0.05, front - 0.16, w - 0.3, 0.05, 0.12, M.cool, { m: 'light' });
  for (const side of [-1, 1]) p.box(side * (w / 2 - 0.06), base, -0.04, 0.12, top - base, d - 0.08, M.dark);
  for (let level = 0; level < levels; level++) {
    const y = base + gap * level + 0.05;
    p.box(0, y - 0.05, 0, w - 0.24, 0.04, d - 0.4, M.chrome, { m: 'metal' });
    for (const span of spans) {
      const goods = { ...p.goods(span), bottles: true };
      p.row(span, { x0: span.x0 + 0.14, x1: span.x1 - 0.14, y, front: front - 0.2, depth: d * 0.55, maxH: gap - 0.1, goods, size: 0.36 });
    }
  }
  for (const [x, width] of Piece.split(-w / 2, w / 2, 1.6)) {
    p.box(x, base, front, width - 0.08, top - base, 0.04, M.glass, { m: 'glass' });
    p.box(x - width / 2 + 0.04, base, front + 0.02, 0.08, top - base, 0.06, M.dark);
    p.box(x + width / 2 - 0.2, base + (top - base) * 0.35, front + 0.08, 0.05, (top - base) * 0.32, 0.06, M.chrome, { m: 'metal' });
  }
  p.box(w / 2 - 0.04, base, front + 0.02, 0.08, top - base, 0.06, M.dark);
}

/** A freezer chest with sliding glass lids; a deep one is open from both sides, with a divider. */
export function freezerChest(p, { height }) {
  const { w, d, spans, accent } = p;
  const wall = 0.16;
  const rim = height - 0.14;
  const fill = rim - 0.45;
  p.box(0, 0, 0, w - 0.1, 0.14, d - 0.1, M.black);
  for (const side of [-1, 1]) {
    p.box(0, 0.14, side * (d / 2 - wall / 2), w, rim - 0.14, wall, M.white, { m: 'gloss' });
    p.box(side * (w / 2 - wall / 2), 0.14, 0, wall, rim - 0.14, d - 2 * wall, M.white, { m: 'gloss' });
    p.box(0, rim, side * (d / 2 - wall / 2), w, 0.14, wall + 0.06, M.dark);
    p.box(side * (w / 2 - wall / 2), rim, 0, wall + 0.06, 0.14, d, M.dark);
    p.box(0, rim * 0.62, side * (d / 2 + 0.01), w - 0.02, 0.26, 0.03, accent, { m: 'gloss' });
    p.box(side * (w / 2 + 0.01), rim * 0.62, 0, 0.03, 0.26, d - 0.02, accent, { m: 'gloss' });
  }
  p.box(0, 0.14, 0, w - 2 * wall, 0.4, d - 2 * wall, M.ice);
  const rows = d >= 2.6 ? 2 : 1;
  const inner = d - 2 * wall;
  if (rows === 2) p.box(0, 0.14, 0, w - 2 * wall, rim - 0.1, 0.12, M.white);
  for (const span of spans) {
    const x0 = Math.max(span.x0, -w / 2 + wall) + 0.08;
    const x1 = Math.min(span.x1, w / 2 - wall) - 0.08;
    const goods = p.goods(span);
    const lines = rows * (p.detailed ? 3 : 2);
    for (let line = 0; line < lines; line++) {
      const depth = inner / lines;
      p.row(span, { x0, x1, y: 0.5, front: -inner / 2 + depth * (line + 1) - 0.05, depth: depth - 0.1, maxH: fill, goods, size: 0.7 });
    }
    if (span !== spans[0]) p.box(span.x0, 0.5, 0, 0.06, rim - 0.5, inner, M.steel);
  }
  // Lids: every second one lies a little higher, as if it slides over the next
  Piece.split(-w / 2 + wall, w / 2 - wall, 1.9).forEach(([x, width], i) => {
    const y = rim + 0.08 + (i % 2) * 0.05;
    p.box(x, y, 0, width, 0.03, inner, M.glass, { m: 'glass' });
    p.box(x - width / 2, y, 0, 0.06, 0.06, inner, M.chrome, { m: 'metal' });
  });
}
