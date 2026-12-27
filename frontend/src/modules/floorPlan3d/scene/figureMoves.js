// How the user's figure moves its arms and legs. Pure math: angles in radians, time in seconds.

const REST = { armL: 0.14, armR: 0.14, legL: 0, legR: 0, stepL: 0, stepR: 0, reach: 0, bob: 0 };
const EASE = 11; // how quickly the limbs follow
const MAX_TILT = 0.55;

/** How long each move takes (s); hanging goes on while the figure is held. */
export const MOVES = { wave: 2.2, steps: 2.4, hang: Infinity, push: Infinity };

/**
 * The pose at a time of a move: arm and leg angles to the side (0 = down, more = outward and up), steps forward and back
 * (arms swing against the legs), `reach` = both arms to the front (negative), and how much the body goes up. `hand` = the arm that waves.
 */
function poseOf(move, t, hand) {
  const sin = (speed, shift = 0) => Math.sin(t * speed + shift);
  if (move === 'wave') return { ...REST, armL: 0.24, armR: 0.24, [hand]: 2.55 + 0.38 * sin(11) };
  if (move === 'steps') return { ...REST, stepL: 0.75 * sin(9), stepR: -0.75 * sin(9), bob: 0.09 * Math.abs(sin(9)) };
  if (move === 'push') return { ...REST, armL: 0, armR: 0, reach: -1.05 };
  if (move === 'hang') {
    return { ...REST, armL: 1.15 + 0.4 * sin(8), armR: 1.15 + 0.4 * sin(8, 1.9), legL: 0.2 + 0.16 * sin(7), legR: 0.2 + 0.16 * sin(7, 2.4), stepL: 0.45 * sin(7), stepR: -0.45 * sin(7) };
  }
  return REST;
}

/** Moves the limbs of a figure (see makeFigure) smoothly from pose to pose. */
export default class FigureMoves {
  move = null;
  time = 0;
  hand = 'armL';
  now = { ...REST, tilt: 0 };

  constructor({ limbs, hung }) {
    this.limbs = limbs;
    this.hung = hung;
  }

  start(move) {
    if (move === 'wave') this.hand = this.hand === 'armL' ? 'armR' : 'armL'; // the other one each time
    this.move = move;
    this.time = 0;
  }

  /** End a move, if it is the one going on. */
  stop(move) { if (this.move === move) this.move = null; }

  /**
   * @param {number} seconds since the last frame
   * @param {number} pull how fast the held figure goes to the right on the screen (grid units per second): it swings behind
   * @returns {boolean} it still moves: another frame is needed
   */
  update(seconds, pull = 0) {
    const dt = Math.min(seconds, 0.05); // the map doesn't draw while it is still: the first frame comes after a long time
    this.time += dt;
    if (this.move && this.time > MOVES[this.move]) this.move = null;
    const goal = { ...poseOf(this.move, this.time, this.hand), tilt: Math.max(-MAX_TILT, Math.min(MAX_TILT, -pull * 0.025)) };
    const k = 1 - Math.exp(-dt * EASE);
    let settled = true;
    for (const key of Object.keys(goal)) {
      const left = goal[key] - this.now[key];
      if (Math.abs(left) < 0.004) this.now[key] = goal[key];
      else {
        this.now[key] += left * k;
        settled = false;
      }
    }
    const { armL, armR, legL, legR, stepL, stepR, reach, bob, tilt } = this.now;
    this.limbs.armL.rotation.set(stepR + reach, 0, -armL);
    this.limbs.armR.rotation.set(stepL + reach, 0, armR);
    this.limbs.legL.rotation.set(-stepL, 0, -legL);
    this.limbs.legR.rotation.set(-stepR, 0, legR);
    this.hung.rotation.z = tilt;
    this.hung.position.y = this.hung.userData.y + bob;
    return Boolean(this.move) || !settled;
  }
}
