import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { HANDLE } from './cartShapes.js';
import { EYES, FOV } from './view.js';

// The way of the camera between the map and the eyes of the walker, as poses { position, quaternion, fov }.

const NARROW = MathUtils.degToRad(54); // at least this much is seen from left to right, so both hands show on a phone too

export const PITCH = -0.27; // the walker looks a little down: the way, the cart and the hands

const euler = new Euler();

export const poseOf = (camera) => ({ position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov });

/** The pose of the map camera for a view (see view.js); moves the camera there and back. */
export function poseOfView(camera, view, apply) {
  const now = poseOf(camera);
  apply(camera, new Vector3(), view);
  const pose = { ...poseOf(camera), fov: FOV };
  setPose(camera, now);
  return pose;
}

export function setPose(camera, { position, quaternion, fov }) {
  camera.position.copy(position);
  camera.quaternion.copy(quaternion);
  if (camera.fov === fov) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

/** Eyes at a point, turned to `heading` (0 = +z) and up by `pitch`. */
export const eyesAt = (x, y, z, heading, pitch, fov) => ({
  position: new Vector3(x, y, z),
  quaternion: new Quaternion().setFromEuler(euler.set(pitch, heading + Math.PI, 0, 'YXZ')),
  fov,
});

/** What the walker sees from top to bottom (degrees); more on a narrow screen. */
export function eyesFov({ width, height }) {
  const tall = 2 * Math.atan((Math.tan(NARROW / 2) * height) / width);
  return MathUtils.clamp(MathUtils.radToDeg(tall), 60, 84);
}

/** Where the walker sees the cart's handle: { y, perUnit } = px from the top, and px of one unit along it; its middle is in the middle. */
export function handleOnScreen(size) {
  const [up, away] = [HANDLE.y - EYES, HANDLE.z];
  const depth = away * Math.cos(PITCH) + up * Math.sin(PITCH);
  const perUnit = size.height / 2 / Math.tan(MathUtils.degToRad(eyesFov(size) / 2)) / depth;
  return { y: size.height / 2 - (up * Math.cos(PITCH) - away * Math.sin(PITCH)) * perUnit, perUnit };
}

/** The part of the screen (px) that the cart takes. */
export function cartOnScreen(size) {
  const { y, perUnit } = handleOnScreen(size);
  const half = 0.54 * perUnit;
  return { left: size.width / 2 - half, right: size.width / 2 + half, top: y - 0.32 * perUnit, bottom: size.height };
}

const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Between two poses, t = 0 to 1; softly from standstill to standstill. `high` = both are down in the store: over the furniture between them. */
export function between(from, to, t, high = false) {
  const k = smooth(MathUtils.clamp(t, 0, 1));
  const position = new Vector3().lerpVectors(from.position, to.position, k);
  // Not straight: from the lower end it first goes up (or comes down last), over the furniture
  const far = from.position.distanceTo(to.position);
  const arch = Math.sin(Math.PI * k) * (high ? Math.max(9, far * 0.4) : Math.min(6, far * 0.06));
  position.y += arch;
  return { position, quaternion: new Quaternion().slerpQuaternions(from.quaternion, to.quaternion, k), fov: from.fov + (to.fov - from.fov) * k };
}
