import { M, hash } from './kit.js';

/** A checkout lane: belt, till and a place to pack, ending at the store's exit. */
export function checkoutLane(p, { height }) {
  const { w, d, accent, exit } = p;
  const top = height * 0.5;
  const counter = d * 0.62;
  const z = -d / 2 + counter / 2 + 0.05;
  const at = (k) => exit * w * k; // k from -0.5 (into the store) to 0.5 (exit)

  p.box(0, 0, z, w - 0.1, 0.16, counter - 0.16, M.black);
  p.box(0, 0.16, z, w, top - 0.16, counter, M.white);
  p.box(0, top * 0.48, z + counter / 2 + 0.01, w, 0.3, 0.03, accent, { m: 'gloss' });
  p.box(0, top * 0.48, z - counter / 2 - 0.01, w, 0.3, 0.03, accent, { m: 'gloss' });
  p.box(at(-0.2), top, z, w * 0.56, 0.06, counter * 0.8, M.black); // belt
  for (const s of [-1, 1]) p.box(0, top, z + s * (counter / 2 - 0.05), w, 0.12, 0.1, M.steel, { m: 'metal' });
  p.box(at(0.15), top, z, w * 0.12, 0.08, counter * 0.8, M.chrome, { m: 'metal' }); // scanner
  p.box(at(0.36), top, z, w * 0.26, 0.05, counter * 0.8, M.steel, { m: 'metal' });
  // Till with its screen
  p.box(at(0.15), top, z + counter * 0.36, 0.1, 0.62, 0.1, M.dark);
  p.box(at(0.15), top + 0.5, z + counter * 0.36, 0.62, 0.46, 0.08, M.black);
  p.box(at(0.15), top + 0.54, z + counter * 0.36 - 0.05, 0.54, 0.36, 0.03, M.screen, { m: 'light' });
  // A few things on the belt
  const colors = ['#d8402f', '#f2c230', '#2f8f4e', '#2b6cb8', '#e98a2b'];
  for (let i = 0; i < 4; i++) {
    const h = 0.2 + p.random() * 0.35;
    p.box(at(-0.42 + i * 0.13), top + 0.06, z + (p.random() - 0.5) * counter * 0.4, 0.26, h, 0.24, colors[Math.floor(p.random() * colors.length)], { m: 'gloss' });
  }
  p.box(at(0.4), top + 0.05, z, 0.4, 0.42, 0.3, '#e9dcc0'); // bag
  // The cashier's chair
  const chairZ = z + counter / 2 + 0.36;
  p.tube(at(0.15), 0, chairZ, 0.12, 0.85, M.chrome, { m: 'metal' });
  p.tube(at(0.15), 0.85, chairZ, 0.6, 0.12, M.dark);
  // The lane's light
  p.tube(at(0.02), top, z - counter * 0.4, 0.08, height - top - 0.1, M.chrome, { m: 'metal' });
  const open = hash(String(p.itemId)) % 4 !== 0;
  p.box(at(0.02), height - 0.34, z - counter * 0.4, 0.4, 0.4, 0.4, open ? '#46d07a' : '#f3f4f2', { m: 'light' });
}

/** A self-checkout: scanner, screen and a bagging shelf. */
export function selfCheckout(p, { height }) {
  const { w, d, accent } = p;
  const s = Math.min(w, d);
  p.box(-s * 0.18, 0, 0, s * 0.5, height * 0.42, s * 0.6, M.white, { m: 'gloss' });
  p.box(-s * 0.18, height * 0.42, 0, s * 0.52, 0.07, s * 0.62, M.dark);
  p.box(-s * 0.18, height * 0.42 + 0.07, s * 0.08, s * 0.32, 0.03, s * 0.3, M.screen, { m: 'light' });
  p.box(-s * 0.18, height * 0.42, -s * 0.22, s * 0.3, height * 0.4, 0.16, accent, { m: 'gloss' });
  p.part('box', -s * 0.18, height * 0.74, -s * 0.12, s * 0.42, height * 0.26, 0.08, M.black, { rx: -0.25 });
  p.part('box', -s * 0.18, height * 0.74, -s * 0.12 + 0.05, s * 0.37, height * 0.21, 0.03, M.screen, { m: 'light', rx: -0.25 });
  p.box(s * 0.26, 0, 0, s * 0.36, height * 0.3, s * 0.56, M.steel, { m: 'metal' });
  p.box(s * 0.26, height * 0.3, 0, s * 0.3, 0.45, s * 0.26, '#e9dcc0');
  p.tube(-s * 0.36, height * 0.4, -s * 0.24, 0.06, height * 0.62, M.chrome, { m: 'metal' });
  p.ball(-s * 0.36, height, -s * 0.24, 0.22, 0.22, 0.22, '#46d07a', { m: 'light' });
}

/** A standing machine with a screen: ATM, price scanner, gift card kiosk, digital sign. */
export function kiosk(p, { height, size = 0.8, thin = false }) {
  const { w, d, accent } = p;
  const kw = Math.min(w * 0.9, size * 1.6);
  const kd = thin ? 0.22 : Math.min(d * 0.8, size * 1.3);
  if (thin) {
    p.box(0, 0, 0, kw * 0.7, 0.08, 0.6, M.dark);
    p.box(0, 0.08, 0, 0.12, height * 0.5, 0.12, M.chrome, { m: 'metal' });
  } else {
    p.box(0, 0, 0, kw, height * 0.96, kd, M.white, { m: 'gloss' });
    p.box(0, 0, kd / 2 + 0.01, kw, height * 0.3, 0.04, M.dark);
  }
  p.box(0, height * 0.86, 0, kw + 0.04, height * 0.14, kd + 0.06, accent, { m: 'gloss' });
  p.box(0, height * 0.46, kd / 2, kw * 0.86, height * 0.36, 0.06, M.black);
  p.box(0, height * 0.49, kd / 2 + 0.03, kw * 0.74, height * 0.3, 0.03, M.screen, { m: 'light' });
  if (!thin) p.box(0, height * 0.36, kd / 2 + 0.12, kw * 0.7, 0.06, 0.26, M.steel, { m: 'metal' });
}
