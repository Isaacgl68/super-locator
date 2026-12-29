import {
  BackSide, BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, Shape, Sprite, SpriteMaterial,
} from 'three';
import { C } from '../../../shared/characters/palette.js';
import { hash } from '../../floorPlan3d/furniture/kit.js';

// The products of the game: larger than the goods on the shelves, with their name on them. Their bottom is at 0, 0, 0; 1 = half a meter.

const LOOKS = [ // body, band and lid
  [C.tomato, C.yellow], [C.blue, C.ink], [C.green, C.yellow], [C.pink, C.wine], [C.wine, C.yellow], [C.pickle, C.ink],
];
const FONT = "'Assistant Variable', 'Segoe UI', Arial, sans-serif";
const TEXTURE = 256; // px, its height
const GLOW = 2;

/** The words in lines that are not wider than `width`; a longer word gets its own line. */
function linesOf(ctx, text, width) {
  const lines = [];
  for (const word of text.split(/\s+/)) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && ctx.measureText(longer).width <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/** The printed side of a package. `aspect` = width / height; `inner` = the part of the width for the name (less on round ones). */
function makeLabel(name, [body, band], aspect, inner) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.round(TEXTURE * aspect);
  const h = canvas.height = TEXTURE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = band;
  ctx.fillRect(0, h * 0.08, w, h * 0.06);
  ctx.fillRect(0, h * 0.86, w, h * 0.06);
  const width = w * inner;
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.roundRect((w - width) / 2, h * 0.2, width, h * 0.6, 10);
  ctx.fill();
  let size = 60;
  let lines;
  do {
    size -= 2;
    ctx.font = `700 ${size}px ${FONT}`;
    lines = linesOf(ctx, name, width - 16);
  } while (size > 14 && (lines.length * size * 1.05 > h * 0.56 || lines.some((line) => ctx.measureText(line).width > width - 16)));
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = /[\u0590-\u05ff]/.test(name) ? 'rtl' : 'ltr';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.05));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A round body with the label twice around it, one of them at the front (+z). */
function roundBody(radius, height, texture) {
  texture.wrapS = RepeatWrapping;
  texture.repeat.x = 2;
  return new CylinderGeometry(radius, radius, height, 28).rotateY(-Math.PI / 2).translate(0, height / 2, 0);
}

/** [geometry, material or materials] of the parts of a package. */
const PACKAGES = {
  box: (name, look, solid, printed) => {
    const [w, h, d] = [0.64, 0.88, 0.4];
    const label = printed(makeLabel(name, look, w / h, 0.86));
    const plain = solid(look[0]);
    return [[new BoxGeometry(w, h, d).translate(0, h / 2, 0), [plain, plain, plain, plain, label, label]]];
  },
  jar: (name, look, solid, printed) => {
    const [r, h] = [0.31, 0.66];
    const texture = makeLabel(name, look, (Math.PI * r) / h, 0.6);
    return [
      [roundBody(r, h, texture), [printed(texture), solid(look[0]), solid(look[0])]],
      [new CylinderGeometry(r * 0.94, r * 0.94, 0.16, 28).translate(0, h + 0.08, 0), solid(look[1])],
    ];
  },
  bottle: (name, look, solid, printed) => {
    const [r, h] = [0.26, 0.62];
    const texture = makeLabel(name, look, (Math.PI * r) / h, 0.62);
    return [
      [roundBody(r, h, texture), [printed(texture), solid(look[0]), solid(look[0])]],
      [new CylinderGeometry(0.1, r, 0.24, 28).translate(0, h + 0.12, 0), solid(look[0])],
      [new CylinderGeometry(0.12, 0.12, 0.13, 16).translate(0, h + 0.3, 0), solid(look[1])],
    ];
  },
};
const KINDS = Object.values(PACKAGES);

function makeGlow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  light.addColorStop(0, 'rgba(255, 224, 102, 0.85)');
  light.addColorStop(0.45, 'rgba(255, 211, 63, 0.4)');
  light.addColorStop(1, 'rgba(255, 211, 63, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * One product, `count` times (everywhere it is in the store); looks the same every time.
 * @param {{ id: string, name: string }} product
 * @returns {{ copies: { root: Group, pack: Group, glow: Sprite }[], dispose: () => void }} pack = what turns, in the glow
 */
export function makeProduct({ id, name }, count) {
  const seed = hash(`${id}`);
  const disposables = [];
  const keep = (x) => {
    disposables.push(x);
    return x;
  };
  const solid = (color) => keep(new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25 }));
  const printed = (map) => keep(new MeshLambertMaterial({ map: keep(map), emissive: C.white, emissiveMap: map, emissiveIntensity: 0.3 }));
  const parts = KINDS[seed % KINDS.length](name, LOOKS[(seed >>> 8) % LOOKS.length], solid, printed);
  parts.forEach(([geometry]) => keep(geometry));
  const light = keep(new SpriteMaterial({ map: keep(makeGlow()), transparent: true, depthWrite: false, toneMapped: false }));
  const copies = Array.from({ length: count }, () => {
    const pack = new Group();
    pack.add(...parts.map(([geometry, material]) => new Mesh(geometry, material)));
    const glow = new Sprite(light);
    glow.scale.setScalar(GLOW);
    const root = new Group();
    root.add(glow, pack);
    return { root, pack, glow };
  });
  return { copies, dispose: () => disposables.forEach((x) => x.dispose()) };
}

/** A star with five points around 0, 0, 0, that stands in the x, y plane. */
function starBody(outer, inner, depth) {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r);
  }
  return new ExtrudeGeometry(shape, { depth, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 }).translate(0, 0, -depth / 2);
}

/** A bonus star with a dark edge, in a glow. Its middle is at 0, 0, 0; pack = what turns. */
export function makeStar() {
  const geometries = [starBody(0.62, 0.3, 0.14), starBody(0.74, 0.36, 0.2)];
  const map = makeGlow();
  const materials = [
    new MeshLambertMaterial({ color: C.yellow, emissive: C.yellow, emissiveIntensity: 0.45 }),
    new MeshBasicMaterial({ color: C.ink, side: BackSide }),
    new SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  ];
  const pack = new Group();
  pack.add(...geometries.map((geometry, i) => new Mesh(geometry, materials[i])));
  const glow = new Sprite(materials[2]);
  glow.scale.setScalar(GLOW * 1.3);
  const root = new Group();
  root.add(glow, pack);
  return { root, pack, glow, dispose: () => [...geometries, map, ...materials].forEach((x) => x.dispose()) };
}

/** An arrow that points down at a checkout, seen through everything: its point is at 0, 0, 0. */
export function makeArrow() {
  const head = new ConeGeometry(0.75, 1.1, 24).rotateX(Math.PI).translate(0, 0.55, 0);
  const edge = new ConeGeometry(0.92, 1.38, 24).rotateX(Math.PI).translate(0, 0.52, 0);
  const materials = [
    new MeshBasicMaterial({ color: C.ink, side: BackSide, depthTest: false, transparent: true, toneMapped: false }),
    new MeshBasicMaterial({ color: C.yellow, depthTest: false, transparent: true, toneMapped: false }),
  ];
  const root = new Group();
  [edge, head].forEach((geometry, i) => {
    const mesh = new Mesh(geometry, materials[i]);
    mesh.renderOrder = 25 + i; // over the names
    root.add(mesh);
  });
  return { root, dispose: () => [head, edge, ...materials].forEach((x) => x.dispose()) };
}
