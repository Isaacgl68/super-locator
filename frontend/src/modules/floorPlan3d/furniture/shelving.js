import { M, Piece } from './kit.js';

/** Shelves with rows of packages, one side; a two-sided one is two of these back to back. */
export function shelving(p, { height, levels = 4, frame = M.white, board = M.white, back = '#dfe3e2', plinth = M.dark, ends = false, cross = false, lit = false }) {
  const { w, d, spans, accent } = p;
  const base = 0.32;
  const top = height - 0.42; // the sign is above
  const gap = (top - base) / levels;
  const rear = -d / 2;

  p.box(0, 0, 0, w, base - 0.06, d - 0.08, plinth);
  p.box(0, base - 0.06, rear + 0.04, w, height - base + 0.06, 0.08, back);
  // Ends: full panels, or open posts
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 0.04);
    if (ends) p.box(x, 0, 0, 0.08, height - 0.3, d, frame);
    else {
      p.box(x, 0, rear + 0.08, 0.08, height, 0.14, frame);
      p.box(x, base, 0, 0.04, height - base - 0.42, d * 0.86, frame);
    }
  }
  for (const span of spans.slice(1)) p.box(span.x0, base, rear + d * 0.45, 0.05, height - base - 0.42, d * 0.86, frame);

  for (let level = 0; level < levels; level++) {
    const y = base + gap * level;
    // The lowest shelf is the deepest
    const depth = d * (level === 0 ? 0.94 : 0.82);
    const front = rear + 0.06 + depth;
    p.box(0, y - 0.06, rear + 0.06 + depth / 2, w - 0.06, 0.06, depth, board);
    p.box(0, y - 0.13, front + 0.015, w - 0.06, 0.13, 0.03, '#f7f3df', { m: 'gloss' }); // price rail
    for (const span of spans) p.row(span, { y, front: front - 0.05, depth: depth * 0.8, maxH: gap - 0.14 });
    if (lit && level > 0) p.box(0, y - 0.09, front - 0.08, w - 0.1, 0.03, 0.06, M.lamp, { m: 'light' });
  }
  // The sign on top, in the color of the type
  p.box(0, height - 0.36, rear + 0.1, w, 0.36, 0.14, accent, { m: 'gloss' });
  if (cross) {
    p.box(0, height - 0.02, rear + 0.1, 0.62, 0.2, 0.12, '#2fa35a', { m: 'gloss' });
    p.box(0, height - 0.22, rear + 0.1, 0.2, 0.6, 0.12, '#2fa35a', { m: 'gloss' });
  }
}

/** Wine: a wooden rack with standing bottles. */
export function wineRack(p, { height }) {
  const { w, d, spans, accent } = p;
  const levels = 4;
  const base = 0.4;
  const gap = (height - 0.4 - base) / levels;
  const rear = -d / 2;
  p.box(0, 0, 0, w, base, d - 0.06, M.woodDark);
  p.box(0, base, rear + 0.05, w, height - base, 0.1, M.woodDark);
  for (const x of [-w / 2 + 0.06, ...spans.slice(1).map((s) => s.x0), w / 2 - 0.06]) p.box(x, base, 0, 0.12, height - base - 0.3, d * 0.9, M.wood);
  p.box(0, height - 0.34, rear + d * 0.45, w, 0.14, d * 0.9, M.wood);
  p.box(0, height - 0.2, rear + 0.12, w, 0.3, 0.14, accent, { m: 'gloss' });
  const glass = ['#1f3d2a', '#4a1524', '#2b2117', '#c9b24e', '#365b3a'];
  for (let level = 0; level < levels; level++) {
    const y = base + gap * level;
    // Steps: lower shelves stand out more
    const front = rear + d * (0.95 - 0.1 * level);
    p.box(0, y - 0.05, (rear + front) / 2, w - 0.1, 0.07, front - rear, M.wood);
    for (const span of spans) {
      const { random } = p.goods(span);
      const color = glass[Math.floor(random() * glass.length)];
      const options = { m: 'gloss', part: span.id };
      for (const [x, size] of Piece.split(span.x0 + 0.12, span.x1 - 0.12, p.detailed ? 0.3 : 0.62)) {
        const s = Math.min(size * 0.78, 0.34);
        p.tube(x, y, front - 0.22, s, gap * 0.52, color, options);
        p.tube(x, y + gap * 0.52, front - 0.22, s * 0.38, gap * 0.26, level % 2 ? '#c8a24a' : M.red, options);
        if (p.detailed) p.box(x, y + gap * 0.14, front - 0.22 + s * 0.46, s * 0.62, gap * 0.22, 0.03, M.cream, options);
      }
    }
  }
}
