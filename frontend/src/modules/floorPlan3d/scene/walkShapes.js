import {
  BackSide, CapsuleGeometry, CircleGeometry, CylinderGeometry, GreaterDepth, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, SphereGeometry,
} from 'three';
import { WAY_COLOR } from '../../walk/look.js';
import { alongWay } from '../../walk/walkMap.js';

export const FIGURE_HEIGHT = 3.4; // 1.7 m
const HEAD = 2.96; // its middle
const YELLOW = '#ffc61a';
const INK = '#16291c';
const EDGE = 0.07; // dark outline of the figure
const DOT = 0.2; // radius
const DOT_GAP = 1;
const FEET = 0.9; // free of dots
const ORDER = 30; // over the names

/**
 * The user's yellow figure: feet at 0, 0, 0. Where furniture hides it, it shows faintly.
 * `limbs` turn around the shoulders and hips; `hung` = all of it, turns around the head (see figureMoves.js).
 */
export function makeFigure() {
  // All "transparent", so they are drawn after the store and in this order
  const layers = [
    new MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.6, depthFunc: GreaterDepth, depthWrite: false }), // hidden
    new MeshBasicMaterial({ color: INK, side: BackSide, transparent: true }), // edge
    new MeshLambertMaterial({ color: YELLOW, emissive: YELLOW, emissiveIntensity: 0.3, transparent: true }),
  ];
  const disposables = [...layers];
  /** A part that turns around x, y. */
  const part = (geometry, x, y) => {
    // A little larger and seen from the inside: only its edge shows around the part
    const outline = geometry.clone();
    const { position, normal } = outline.attributes;
    for (let i = 0; i < position.array.length; i++) position.array[i] += normal.array[i] * EDGE;
    disposables.push(geometry, outline);
    const group = new Group();
    group.position.set(x, y, 0);
    layers.forEach((material, i) => {
      const mesh = new Mesh(i === 1 ? outline : geometry, material);
      mesh.renderOrder = ORDER + i;
      group.add(mesh);
    });
    return group;
  };
  const arm = (side) => part(new CapsuleGeometry(0.15, 0.85, 4, 10).translate(0, -0.42, 0), side * 0.57, 2.27);
  const leg = (side) => part(new CapsuleGeometry(0.19, 0.95, 4, 10).translate(0, -0.58, 0), side * 0.21, 1.25);
  const limbs = { armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) };
  const inner = new Group();
  inner.position.y = -HEAD;
  inner.add(
    part(new SphereGeometry(0.44, 20, 14), 0, HEAD),
    part(new CylinderGeometry(0.56, 0.4, 1.15, 20).scale(1, 1, 0.7), 0, 1.86),
    ...Object.values(limbs),
  );
  const hung = new Group();
  hung.userData.y = hung.position.y = HEAD;
  hung.add(inner);
  const body = new Group();
  body.add(hung);

  const shade = new CircleGeometry(0.8, 28).rotateX(-Math.PI / 2);
  const dark = new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.35, depthWrite: false });
  const spot = new Mesh(shade, dark);
  spot.position.y = 0.06;
  spot.renderOrder = 1;
  disposables.push(shade, dark);
  const root = new Group();
  root.add(spot, body);
  return { root, body, hung, limbs, dispose: () => disposables.forEach((x) => x.dispose()) };
}

/** The dotted way on the floor, faint where furniture hides it. `fill(k)` puts the dots, k times as large and as far apart. */
export function makeWay(points) {
  const geometry = new SphereGeometry(DOT, 12, 8);
  const materials = [
    new MeshBasicMaterial({ color: WAY_COLOR, toneMapped: false }),
    new MeshBasicMaterial({ color: WAY_COLOR, toneMapped: false, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false }),
  ];
  const most = Math.max(1, alongWay(points, DOT_GAP, FEET).length);
  const meshes = materials.map((material, i) => {
    const mesh = new InstancedMesh(geometry, material, most);
    mesh.frustumCulled = false;
    mesh.renderOrder = i * 9; // under the found frames and the names
    return mesh;
  });
  const m = new Matrix4();
  const fill = (k) => {
    const dots = alongWay(points, DOT_GAP * k, FEET * k);
    for (const mesh of meshes) {
      dots.forEach(({ x, y }, i) => mesh.setMatrixAt(i, m.makeScale(k, k * 0.6, k).setPosition(x, 0.12 * k, y)));
      mesh.count = dots.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  return { meshes, fill, dispose: () => [geometry, ...materials, ...meshes].forEach((x) => x.dispose()) };
}
