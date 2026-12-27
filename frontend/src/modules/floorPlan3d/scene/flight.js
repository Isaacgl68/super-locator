import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { FOV } from './view.js';

// The way of the camera between the map and the eyes of the walker, as poses { position, quaternion, fov }.

const NARROW = MathUtils.degToRad(54); // at least this much is seen from left to right, so both hands show on a phone too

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

const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Between two poses, t = 0 to 1; softly from standstill to standstill. */
export function between(from, to, t) {
  const k = smooth(MathUtils.clamp(t, 0, 1));
  const position = new Vector3().lerpVectors(from.position, to.position, k);
  // Not straight: from the lower end it first goes up (or comes down last), over the furniture
  const arch = Math.sin(Math.PI * k) * Math.min(6, from.position.distanceTo(to.position) * 0.06);
  position.y += arch;
  return { position, quaternion: new Quaternion().slerpQuaternions(from.quaternion, to.quaternion, k), fov: from.fov + (to.fov - from.fov) * k };
}
