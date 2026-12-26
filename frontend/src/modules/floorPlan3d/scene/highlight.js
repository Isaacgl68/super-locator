import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';

const COLOR = '#d50000'; // as in the 2D map
const BAR = 0.1;
const AROUND = 0.1; // between the frame and the furniture

/**
 * What was found, as parts of plan items: partitions next to each other are one part.
 * @param {object[]} places from buildFurniture
 * @param {Map<string, Set<string>>} spots plan item id → partition ids
 * @returns {{ place: object, x0: number, x1: number }[]}
 */
export function foundParts(places, spots) {
  return places.flatMap((place) => {
    const ids = spots.get(place.item.id);
    if (!ids) return [];
    const parts = [];
    let open = null;
    for (const span of place.spans) {
      if (!ids.has(span.id)) open = null;
      else if (open) open.x1 = span.x1;
      else parts.push(open = { place, x0: span.x0, x1: span.x1 });
    }
    return parts;
  });
}

/** For the names: where the pin of each found part goes (over its middle), and its corners. */
export const pinsOf = (parts) => parts.map(({ place, x0, x1 }) => {
  const half = place.item.height / 2;
  const at = (x, y, z) => new Vector3(x, y, z).applyMatrix4(place.frame);
  return {
    id: place.item.id,
    at: at((x0 + x1) / 2, place.height + 0.25, 0),
    corners: [x0, x1].flatMap((x) => [0, place.height].flatMap((y) => [-half, half].map((z) => at(x, y, z)))),
  };
});

/** The box around all the found parts, on the floor (for the camera). */
export function boxAround(parts) {
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity, height: 0 };
  for (const { place, x0, x1 } of parts) {
    const half = place.item.height / 2;
    for (const [x, z] of [[x0, -half], [x0, half], [x1, -half], [x1, half]]) {
      const p = new Vector3(x, 0, z).applyMatrix4(place.frame);
      box.left = Math.min(box.left, p.x);
      box.right = Math.max(box.right, p.x);
      box.top = Math.min(box.top, p.z);
      box.bottom = Math.max(box.bottom, p.z);
    }
    box.height = Math.max(box.height, place.height);
  }
  return box;
}

/** The box, large enough for points of the floor ({ x, y }) too. */
export function withPoints(box, points) {
  return points.reduce((b, { x, y }) => ({
    ...b, left: Math.min(b.left, x), right: Math.max(b.right, x), top: Math.min(b.top, y), bottom: Math.max(b.bottom, y),
  }), box);
}

/** Red frames around the found parts; seen faintly through what stands before them. */
export function makeFrames(parts) {
  const bars = [];
  for (const { place, x0, x1 } of parts) {
    const w = x1 - x0 + 2 * AROUND;
    const h = place.height + AROUND;
    const d = place.item.height + 2 * AROUND;
    const cx = (x0 + x1) / 2;
    const bar = (x, y, z, sx, sy, sz) => bars.push(new Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z).premultiply(place.frame));
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        bar(cx, a > 0 ? h : BAR / 2, (b * d) / 2, w + BAR, BAR, BAR);
        bar(cx + (b * w) / 2, a > 0 ? h : BAR / 2, 0, BAR, BAR, d);
        bar(cx + (a * w) / 2, h / 2, (b * d) / 2, BAR, h, BAR);
      }
    }
  }
  const geometry = new BoxGeometry(1, 1, 1);
  const materials = [
    new MeshBasicMaterial({ color: COLOR, toneMapped: false }),
    new MeshBasicMaterial({ color: COLOR, toneMapped: false, transparent: true, opacity: 0.28, depthTest: false, depthWrite: false }),
  ];
  const meshes = materials.map((material, i) => {
    const mesh = new InstancedMesh(geometry, material, bars.length);
    bars.forEach((m, n) => mesh.setMatrixAt(n, m));
    mesh.frustumCulled = false;
    mesh.renderOrder = i * 10;
    return mesh;
  });
  const dispose = () => [geometry, ...materials, ...meshes].forEach((x) => x.dispose());
  return { meshes, dispose };
}
