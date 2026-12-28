import {
  BackSide, CapsuleGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial,
  Quaternion, SphereGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The walker stands at 0, 0, 0 and looks to +z; 1 = half a meter.
export const HANDLE = { y: 2.3, z: 1.38, half: 0.55, r: 0.055 };
// Smaller than a real one, to get through narrow aisles. Its front ends at 2.74: see NOSE in walk/Drive.js and walk/Trip.js
const WIDE = 0.88;
const LONG = 0.72;
const REAR = 1.55; // of the basket
export const HAND_X = 0.32;
const WIRE = 0.016;
const TUBE = 0.035;
const EDGE = 0.012; // dark outline of the hands, as of the figure
const COLORS = { wire: '#aeb9bf', handle: '#247a3e', cap: '#ffd23f', wheel: '#2b3530', skin: '#ffc61a', ink: '#16291c' };

const up = new Vector3(0, 1, 0);

/** A point of a cart of real size → of this one. Points and not the finished shape, so the tubes and wheels stay round. */
const small = ([x, y, z]) => [x * WIDE, y, REAR + (z - REAR) * LONG];

/** A round bar from a to b ([x, y, z]); `r2` = its radius at b; `round` = with round ends. */
function bar(a, b, r, { r2 = r, round = false, sides = 6 } = {}) {
  const from = new Vector3(...a);
  const to = new Vector3(...b);
  const along = new Vector3().subVectors(to, from);
  const length = along.length();
  const geometry = round ? new CapsuleGeometry(r, length, 4, 10) : new CylinderGeometry(r2, r, length, sides);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(up, along.normalize()));
  return geometry.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
}

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** The basket of wire: open at the top, lower and narrower at the front, as the real ones that go into each other. */
function basketWires() {
  // Corners: side (-1, 1) → [rear top, front top, rear bottom, front bottom]
  const corners = (s) => [[s * 0.58, 2.12, 1.55], [s * 0.45, 1.98, 3.2], [s * 0.5, 1.2, 1.62], [s * 0.38, 1.36, 3.02]].map(small);
  const [l, r] = [corners(-1), corners(1)];
  const wires = [];
  const grid = (topA, topB, lowA, lowB, across, down) => { // wires on one side of the basket
    for (let i = 0; i <= across; i++) wires.push(bar(mix(topA, topB, i / across), mix(lowA, lowB, i / across), WIRE));
    for (let i = 1; i <= down; i++) wires.push(bar(mix(topA, lowA, i / down), mix(topB, lowB, i / down), WIRE));
  };
  for (const [rearTop, frontTop, rearLow, frontLow] of [l, r]) grid(rearTop, frontTop, rearLow, frontLow, 10, 4);
  grid(l[1], r[1], l[3], r[3], 8, 4); // front
  grid(l[0], r[0], l[2], r[2], 9, 4); // rear
  grid(l[2], r[2], l[3], r[3], 9, 7); // floor
  const rim = [[l[0], l[1]], [l[1], r[1]], [r[1], r[0]], [r[0], l[0]]].map(([a, b]) => bar(a, b, TUBE, { round: true }));
  return [...wires, ...rim];
}

function frameTubes() {
  return [-1, 1].flatMap((s) => [
    bar([s * (HANDLE.half - 0.06), HANDLE.y, HANDLE.z], small([s * 0.57, 2.1, 1.56]), TUBE, { round: true }), // from the handle to the basket
    bar(small([s * 0.52, 1.95, 1.58]), small([s * 0.5, 0.42, 1.75]), TUBE, { round: true }),
    bar(small([s * 0.5, 0.42, 1.75]), small([s * 0.36, 0.42, 3.05]), TUBE, { round: true }),
    bar(small([s * 0.38, 1.36, 3.0]), small([s * 0.36, 0.42, 3.05]), TUBE, { round: true }),
    bar(small([s * 0.5, 0.42, 1.75]), small([s * 0.5, 0.2, 1.7]), TUBE),
    bar(small([s * 0.36, 0.42, 3.05]), small([s * 0.36, 0.2, 3.0]), TUBE),
  ]);
}

const wheels = () => [[0.5, 0.13, 1.7], [0.36, 0.13, 3.0]].map(small).flatMap(([x, , z]) => [-1, 1].map((s) => bar([s * x - 0.04, 0.13, z], [s * x + 0.04, 0.13, z], 0.13, { sides: 14 })));

/** One hand on the handle: the palm rests on it from above, the fingers close around it. `s` = its side. */
function hand(s) {
  const at = (x, y, z) => [s * (HAND_X + x), HANDLE.y + y, HANDLE.z + z];
  const palm = new SphereGeometry(1, 16, 12).scale(0.155, 0.062, 0.17).rotateX(0.12);
  const parts = [palm.translate(...at(0, 0.09, -0.17))];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.082;
    const reach = [0.92, 1, 1.02, 0.88][i];
    const knuckle = at(x, 0.105, -0.075);
    const middle = at(x * 1.04, 0.075, 0.085 * reach);
    parts.push(
      bar(at(x * 0.7, 0.09, -0.2), knuckle, 0.034, { round: true }), // the back of the hand
      bar(knuckle, middle, 0.036, { round: true }), // over the handle
      bar(middle, at(x * 1.04, -0.05, 0.095 * reach), 0.033, { round: true }), // and down in front of it
    );
  }
  parts.push(
    bar(at(-0.1, 0.07, -0.22), at(-0.185, 0.03, -0.1), 0.042, { round: true }), // the thumb, along the handle to the middle
    bar(at(-0.185, 0.03, -0.1), at(-0.225, -0.035, -0.03), 0.036, { round: true }),
    bar(at(0, 0.075, -0.28), at(0.04, 0.01, -0.46), 0.072, { round: true }), // wrist
    bar(at(0.04, 0.01, -0.44), at(0.2, -0.62, -1.2), 0.076, { r2: 0.135, sides: 16 }), // forearm
  );
  return parts;
}

function merged(parts) {
  // Boxes and round bars have the same attributes; all are indexed
  const geometry = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return geometry;
}

/** A part of a hand or an arm, with its dark outline. `keep` collects what is to be disposed. */
function skinned(parts, keep) {
  const skin = merged(parts);
  const outline = skin.clone();
  const { position, normal } = outline.attributes;
  for (let i = 0; i < position.array.length; i++) position.array[i] += normal.array[i] * EDGE;
  const materials = [
    new MeshBasicMaterial({ color: COLORS.ink, side: BackSide }),
    new MeshLambertMaterial({ color: COLORS.skin, emissive: COLORS.skin, emissiveIntensity: 0.25 }),
  ];
  keep.push(skin, outline, ...materials);
  const group = new Group();
  group.add(new Mesh(outline, materials[0]), new Mesh(skin, materials[1]));
  return group;
}

/**
 * A hand that grabs something before it, with its arm (the mini game). `place(hand, shoulder, { side, yaw, open, size })`: hand and shoulder = Vector3;
 * side = 1 left, -1 right; yaw = where the hand points to (0 = +z); open = 0 (closed) to 1.
 */
export function makeGrabbingHand() {
  const disposables = [];
  const round = { round: true };
  const palm = skinned([new SphereGeometry(1, 16, 12).scale(0.23, 0.21, 0.1)], disposables);
  // Around the package: the fingers on its outer side, the thumb on the other
  const fingers = skinned([0, 1, 2, 3].flatMap((i) => {
    const y = (i - 1.5) * 0.115;
    const reach = [0.9, 1, 0.98, 0.84][i];
    return [bar([0, y, 0], [0.24, y * 1.1, 0.12], 0.055, round), bar([0.24, y * 1.1, 0.12], [0.22, y * 1.1, 0.5 * reach], 0.052, round)];
  }), disposables);
  fingers.position.x = 0.15;
  const thumb = skinned([bar([0, 0, 0], [-0.24, 0.06, 0.12], 0.066, round), bar([-0.24, 0.06, 0.12], [-0.22, 0.08, 0.38], 0.06, round)], disposables);
  thumb.position.x = -0.15;
  const hand = new Group();
  hand.add(palm, fingers, thumb);
  const arm = skinned([new CylinderGeometry(0.09, 0.17, 1, 16).translate(0, 0.5, 0)], disposables); // from the shoulder up
  const root = new Group();
  root.add(hand, arm);
  const along = new Vector3();
  const place = (at, shoulder, { side, yaw, open, size }) => {
    hand.position.copy(at);
    hand.rotation.y = yaw;
    hand.scale.set(side * size, size, size);
    fingers.rotation.y = open * 0.75;
    thumb.rotation.y = -open * 0.75;
    along.subVectors(at, shoulder);
    arm.position.copy(shoulder);
    arm.scale.set(1, along.length(), 1);
    arm.quaternion.setFromUnitVectors(up, along.normalize());
  };
  return { root, place, dispose: () => disposables.forEach((x) => x.dispose()) };
}

/** The shopping cart and the hands that push it: { root, hands, sides: [{ side (1 = left, -1 = right), group }], dispose }. */
export function makeCart(quality) {
  const solid = (color, look) => (quality.standard ? new MeshStandardMaterial({ color, ...look }) : new MeshLambertMaterial({ color }));
  const disposables = [];
  const mesh = (geometry, material) => {
    disposables.push(geometry, material);
    return new Mesh(geometry, material);
  };
  const end = (s) => [s * HANDLE.half, HANDLE.y, HANDLE.z];
  const root = new Group();
  root.add(
    mesh(merged([...basketWires(), ...frameTubes()]), solid(COLORS.wire, { roughness: 0.35, metalness: 0.6 })),
    mesh(bar(end(-1), end(1), HANDLE.r, { sides: 16 }), solid(COLORS.handle, { roughness: 0.45 })),
    mesh(merged([-1, 1].map((s) => bar([s * (HANDLE.half - 0.05), HANDLE.y, HANDLE.z], [s * (HANDLE.half + 0.03), HANDLE.y, HANDLE.z], HANDLE.r * 1.35, { sides: 16 }))),
      solid(COLORS.cap, { roughness: 0.5 })),
    mesh(merged(wheels()), solid(COLORS.wheel, { roughness: 0.8 })),
  );
  const shade = mesh(new CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(0.66, 1, 0.9),
    new MeshBasicMaterial({ color: COLORS.ink, transparent: true, opacity: 0.22, depthWrite: false }));
  shade.position.set(0, 0.05, 2.1);
  root.add(shade);

  const sides = [-1, 1].map((side) => ({ side, group: skinned(hand(side), disposables) }));
  const hands = new Group();
  hands.add(...sides.map(({ group }) => group));
  root.add(hands);
  return { root, hands, sides, dispose: () => disposables.forEach((x) => x.dispose()) };
}
