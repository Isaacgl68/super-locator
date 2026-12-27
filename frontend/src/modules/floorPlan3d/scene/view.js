import { MathUtils, Vector3 } from 'three';
import { FIGURE_HEIGHT, SMALLEST_PX } from '../../walk/look.js';

// Where the camera stands: { x, z, distance, polar, azimuth } = the point on the floor it looks at, how far it is from it, the
// angle from straight above, and the turn around the store (0 = from the front, the bottom of the plan).

export const FOV = 35;
export const FRONT = { polar: MathUtils.degToRad(60), azimuth: 0 }; // looks down at 30°
export const MIN_POLAR = MathUtils.degToRad(8);
export const MAX_POLAR = MathUtils.degToRad(76);
export const MIN_DISTANCE = 9;
const FOUND_DISTANCE = 34; // not closer to what was found, so what is around it shows
const MOVE_MS = 750;
const STORE_TOP = 7; // higher than the walls and all the furniture

/** The user asked their device for less motion. */
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const right = new Vector3();
const up = new Vector3();
const back = new Vector3();

function setBasis(polar, azimuth) {
  back.setFromSphericalCoords(1, polar, azimuth);
  right.set(Math.cos(azimuth), 0, -Math.sin(azimuth));
  up.crossVectors(back, right);
}

/**
 * The view that shows a box (in grid units, from the floor up to `top`) as large as possible, in the middle.
 * @param {{ left: number, right: number, top: number, bottom: number, height: number }} box
 * @param {{ width: number, height: number }} size of the canvas in px
 * @param {{ x: number, top: number, bottom: number }} margin free px at the sides, top and bottom
 */
export function viewOf(box, size, { polar, azimuth }, margin) {
  setBasis(polar, azimuth);
  const tanY = Math.tan(MathUtils.degToRad(FOV / 2));
  const perPx = (2 * tanY) / size.height; // tangent of the angle one px takes
  const halfX = Math.max(size.width / 2 - margin.x, size.width / 4) * perPx;
  const halfY = Math.max((size.height - margin.top - margin.bottom) / 2, size.height / 4) * perPx;
  // The free area's middle is lower than the canvas's when the top margin is larger
  const shiftY = ((margin.bottom - margin.top) / 2) * perPx;

  const corners = [];
  for (const x of [box.left, box.right]) {
    for (const z of [box.top, box.bottom]) {
      for (const y of [0, box.height]) corners.push(new Vector3(x, y, z));
    }
  }
  const target = new Vector3((box.left + box.right) / 2, 0, (box.top + box.bottom) / 2);
  const p = new Vector3();
  let distance = 1;
  // Near corners look larger than far ones, so what is in the middle depends on the distance: a few rounds settle it
  for (let round = 0; round < 12; round++) {
    distance = 1;
    for (const c of corners) {
      p.subVectors(c, target);
      const toward = p.dot(back);
      distance = Math.max(distance, toward + Math.abs(p.dot(right)) / halfX, toward + Math.abs(p.dot(up)) / halfY);
    }
    let min = Infinity;
    let max = -Infinity;
    let minX = Infinity;
    let maxX = -Infinity;
    for (const c of corners) {
      p.subVectors(c, target);
      const depth = distance - p.dot(back);
      const y = p.dot(up) / depth;
      const x = p.dot(right) / depth;
      min = Math.min(min, y);
      max = Math.max(max, y);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
    // Move along the floor: away from the camera (screen up) and to the right
    const alongUp = (((min + max) / 2 - shiftY) * distance) / Math.max(0.3, Math.cos(polar));
    const alongRight = ((minX + maxX) / 2) * distance;
    target.x += -Math.sin(azimuth) * alongUp * 0.8 + right.x * alongRight * 0.8;
    target.z += -Math.cos(azimuth) * alongUp * 0.8 + right.z * alongRight * 0.8;
  }
  return { x: target.x, z: target.z, distance: Math.max(distance, MIN_DISTANCE), polar, azimuth };
}

/** The view of the found items: not too close. */
export function viewOfFound(box, size, angles, margin) {
  const view = viewOf(box, size, angles, margin);
  return { ...view, distance: Math.max(view.distance, FOUND_DISTANCE) };
}

/** Moves smoothly from one view to another; `at(now)` = the view at a time. */
export class ViewMove {
  constructor(from, to, now, ms = MOVE_MS) {
    // Turn the short way around
    const turn = MathUtils.euclideanModulo(to.azimuth - from.azimuth + Math.PI, 2 * Math.PI) - Math.PI;
    Object.assign(this, { from, to: { ...to, azimuth: from.azimuth + turn }, start: now, ms });
  }

  at(now) {
    const t = MathUtils.clamp((now - this.start) / this.ms, 0, 1);
    const k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const { from, to } = this;
    const mix = (key) => from[key] + (to[key] - from[key]) * k;
    return {
      x: mix('x'),
      z: mix('z'),
      polar: mix('polar'),
      azimuth: mix('azimuth'),
      distance: from.distance * (to.distance / from.distance) ** k,
      done: t >= 1,
    };
  }
}

/** Puts the camera and the point the controls turn around at a view. */
export function applyView(camera, target, { x, z, distance, polar, azimuth }) {
  target.set(x, 0, z);
  camera.position.setFromSphericalCoords(distance, polar, azimuth).add(target);
  camera.lookAt(target);
}

/**
 * Lets the camera see just from the store's nearest to its farthest point. With a much wider range the graphics card can't
 * tell surfaces close to each other apart, and they flicker.
 * @param {{ width: number, height: number }} floor
 * @param {number} nearest what is nearer than this isn't seen
 */
export function fitDepth(camera, floor, nearest = 1) {
  const { x, y, z } = camera.position;
  const outside = (v, max) => Math.max(-v, 0, v - max);
  const near = Math.max(nearest, Math.hypot(outside(x, floor.width), outside(y, STORE_TOP), outside(z, floor.height)) * 0.9 - 1);
  const far = Math.hypot(Math.max(x, floor.width - x), y, Math.max(z, floor.height - z)) + 10;
  if (near === camera.near && far === camera.far) return;
  camera.near = near;
  camera.far = far;
  camera.updateProjectionMatrix();
}

const point = new Vector3();

/** Screen px per grid unit at a point of the floor. */
export function pxPerUnit(camera, size, x, z) {
  const depth = Math.max(1, -point.set(x, 0, z).applyMatrix4(camera.matrixWorldInverse).z);
  return size.height / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * depth);
}

/** How much larger than it is the user's figure is drawn at a point of the floor, to be at least `px` high. */
export const figureScale = (camera, size, x, z, px = SMALLEST_PX) => Math.max(1, px / (FIGURE_HEIGHT * pxPerUnit(camera, size, x, z)));

export const EYES = 3.2; // of the walker: 1.6 m high

/** The camera is where the eyes of the walker are (or nearly): then the figure isn't drawn, but the hands are. */
export const isInHead = (camera, { x, y }) => Math.hypot(camera.position.x - x, camera.position.y - EYES, camera.position.z - y) < 2.6;

/** The view the camera has now. */
export function currentView(camera, target) {
  const offset = new Vector3().subVectors(camera.position, target);
  const distance = offset.length();
  return {
    x: target.x,
    z: target.z,
    distance,
    polar: Math.acos(MathUtils.clamp(offset.y / distance, -1, 1)),
    azimuth: Math.atan2(offset.x, offset.z),
  };
}
