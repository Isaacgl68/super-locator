import { M, Piece } from './kit.js';

// What lies in the counters: colors of the goods, and the tray under them.
const FOODS = {
  bakery: { colors: ['#c98a45', '#b06f30', '#dda860', '#8f5526'], tray: M.woodLight, shape: 'ball' },
  meat: { colors: ['#b8322f', '#d4625a', '#9c2428', '#e39a8c'], tray: M.white, shape: 'slab' },
  fish: { colors: ['#9fb4c0', '#e98b6d', '#c4d2d8', '#6f8794'], tray: M.ice, shape: 'ball' },
  deli: { colors: ['#efcb5b', '#e5b041', '#d98a86', '#f3e3a8'], tray: M.white, shape: 'slab' },
  hot: { colors: ['#d8772a', '#b5521e', '#e2ab3f', '#7f9a3c'], tray: M.steel, shape: 'pan' },
  salad: { colors: ['#5aa044', '#d9402f', '#efc53d', '#9cc95a'], tray: M.steel, shape: 'pan' },
};

/** A counter with the goods under curved glass, and a worktop behind it. */
export function glassCounter(p, { height, food, body = M.white }) {
  const { w, d, spans, accent } = p;
  const { colors, tray, shape } = FOODS[food];
  const deck = height * 0.5; // where the goods lie
  const work = Math.min(0.8, d * 0.34); // the worktop's depth
  const rear = -d / 2;
  const caseDepth = d - work;
  const caseZ = rear + work + caseDepth / 2;

  p.box(0, 0, 0, w - 0.1, 0.2, d - 0.16, M.black);
  p.box(0, 0.2, 0, w, deck - 0.2, d, body);
  p.box(0, deck * 0.42, d / 2 + 0.01, w, deck * 0.3, 0.04, accent, { m: 'gloss' });
  p.box(0, 0.2, d / 2 + 0.01, w, 0.12, 0.05, M.steel, { m: 'metal' });
  p.box(0, deck, rear + work / 2, w, height * 0.26, work, body);
  p.box(0, deck + height * 0.26, rear + work / 2, w + 0.04, 0.08, work + 0.08, M.steel, { m: 'metal' });
  p.box(0, deck, caseZ, w, 0.06, caseDepth, M.steel, { m: 'metal' });
  // Glass: curved at the front, flat on top, with a frame at the ends
  const glassH = height * 0.42;
  p.part('arc', 0, deck + glassH / 2 + 0.06, caseZ + caseDepth * 0.12, w - 0.06, glassH, caseDepth * 0.72, M.glass, { m: 'glass' });
  p.box(0, deck + glassH + 0.04, caseZ - caseDepth * 0.32, w, 0.06, caseDepth * 0.3, M.chrome, { m: 'metal' });
  p.box(0, deck + glassH, caseZ - caseDepth * 0.3, w - 0.2, 0.05, 0.12, M.lamp, { m: 'light' });
  for (const side of [-1, 1]) p.box(side * (w / 2 - 0.03), deck, caseZ - caseDepth * 0.1, 0.05, glassH, caseDepth * 0.72, M.glass, { m: 'glass' });

  const lines = caseDepth > 1.4 ? 2 : 1;
  for (const span of spans) {
    const { random } = p.goods(span);
    const options = { part: span.id };
    for (const [x, width] of Piece.split(span.x0 + 0.08, span.x1 - 0.08, 1.1)) {
      for (let line = 0; line < lines; line++) {
        const depth = (caseDepth * 0.84) / lines;
        const z = caseZ - caseDepth * 0.42 + depth * (line + 0.5);
        const y = deck + 0.08 + (lines - 1 - line) * 0.14; // the back row is higher
        const color = colors[Math.floor(random() * colors.length)];
        p.box(x, y, z, width - 0.08, 0.08, depth - 0.06, tray, options);
        if (shape === 'pan') {
          p.box(x, y + 0.08, z, width - 0.2, 0.06, depth - 0.18, color, options);
          if (p.detailed) for (let i = 0; i < 4; i++) p.ball(x + (random() - 0.5) * (width - 0.45), y + 0.07, z + (random() - 0.5) * (depth - 0.35), 0.2, 0.14, 0.2, colors[Math.floor(random() * colors.length)], options);
        } else if (shape === 'slab') {
          const count = p.detailed ? 3 : 1;
          for (let i = 0; i < count; i++) {
            const size = (width - 0.2) / count;
            p.box(x - (width - 0.2) / 2 + size * (i + 0.5), y + 0.08, z, size - 0.05, 0.12 + random() * 0.14, depth * 0.72, colors[Math.floor(random() * colors.length)], { m: 'gloss', ...options });
          }
        } else {
          const count = p.detailed ? 3 : 2;
          for (let i = 0; i < count; i++) {
            const size = (width - 0.16) / count;
            p.ball(x - (width - 0.16) / 2 + size * (i + 0.5), y + 0.07, z, size * 0.95, 0.24, depth * 0.8, color, options);
          }
        }
      }
    }
  }
  // A scale on the worktop
  p.box(p.exit * w * 0.28, deck + height * 0.26 + 0.08, rear + work / 2, 0.55, 0.16, 0.45, M.white);
  p.box(p.exit * w * 0.28, deck + height * 0.26 + 0.24, rear + work / 2 - 0.12, 0.4, 0.26, 0.05, M.dark);
}

const PRODUCE = ['#d23b2c', '#ef8e2c', '#f2cd3d', '#62a63c', '#8b3f63', '#a9713b', '#9fce4d', '#e7613a'];

/** A table with tilted crates of fruit and vegetables, seen from one side. */
export function produceTable(p, { height }) {
  const { w, d, spans, accent } = p;
  const low = height * 0.62;
  p.box(0, 0, 0, w - 0.3, low - 0.2, d - 0.2, M.woodDark);
  p.box(0, low - 0.2, 0, w, 0.16, d, M.wood);
  p.box(0, low - 0.26, d / 2 + 0.01, w, 0.24, 0.05, accent, { m: 'gloss' });
  const lines = Math.max(1, Math.round(d / 1.1));
  const depth = d / lines;
  const tilt = 0.2;
  for (const span of spans) {
    const { random } = p.goods(span);
    const options = { part: span.id };
    for (const [x, width] of Piece.split(span.x0 + 0.04, span.x1 - 0.04, 1.25)) {
      for (let line = 0; line < lines; line++) {
        const z = -d / 2 + depth * (line + 0.5);
        const y = low - 0.02 + (lines - 1 - line) * depth * 0.24 + 0.08;
        const color = PRODUCE[Math.floor(random() * PRODUCE.length)];
        p.box(x, low - 0.1, z, width - 0.1, y - low + 0.12, depth - 0.1, M.woodDark);
        p.part('box', x, y + 0.14, z, width - 0.06, 0.3, depth - 0.04, M.woodLight, { ...options, rx: tilt });
        p.part('box', x, y + 0.23, z, width - 0.2, 0.18, depth - 0.2, color, { ...options, rx: tilt });
        const across = p.detailed ? 3 : 2;
        const deep = p.detailed ? 2 : 1;
        const size = (width - 0.2) / across;
        for (let i = 0; i < across * deep; i++) {
          const bx = x - (width - 0.2) / 2 + size * ((i % across) + 0.5);
          const row = Math.floor(i / across);
          const bz = z + (deep === 1 ? 0 : (row - 0.5) * (depth - 0.25) * 0.5);
          const by = y + 0.22 - (bz - z) * Math.tan(tilt);
          const long = deep === 1 ? depth * 0.72 : size * 0.98;
          p.ball(bx, by, bz, size * 0.98, size * 0.8, long, color, options);
        }
      }
    }
  }
}

const FLOWERS = ['#e8486a', '#f4c93b', '#f7f1f4', '#b05fc0', '#ef7f3a', '#e97fb0'];

/** Buckets of flowers on two steps. */
export function flowerStand(p, { height }) {
  const { w, d, spans, accent } = p;
  const step = height * 0.3;
  p.box(0, 0, d * 0.25, w, step * 0.5, d * 0.5, M.wood);
  p.box(0, 0, -d * 0.25, w, step * 1.4, d * 0.5, M.wood);
  p.box(0, step * 0.12, d / 2 + 0.01, w, step * 0.28, 0.04, accent, { m: 'gloss' });
  for (const span of spans) {
    const { random } = p.goods(span);
    const options = { part: span.id };
    for (const [x, width] of Piece.split(span.x0 + 0.05, span.x1 - 0.05, 0.85)) {
      for (const [z, y] of [[d * 0.25, step * 0.5], [-d * 0.25, step * 1.4]]) {
        const size = Math.min(width, d * 0.5) * 0.62;
        const color = FLOWERS[Math.floor(random() * FLOWERS.length)];
        p.tube(x, y, z, size, 0.5, M.steel, { m: 'metal', ...options });
        p.ball(x, y + 0.38, z, size * 1.35, 0.5, size * 1.35, M.leaf, { m: 'matte', ...options });
        for (let i = 0; i < (p.detailed ? 5 : 3); i++) {
          const a = i * 2.4 + random();
          p.ball(x + Math.cos(a) * size * 0.42, y + 0.68 + random() * 0.2, z + Math.sin(a) * size * 0.42, 0.32, 0.28, 0.32, color, options);
        }
      }
    }
  }
}
