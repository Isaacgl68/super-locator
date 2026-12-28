import { action, makeObservable, observable } from 'mobx';
import { alongWay } from './walkMap.js';

// Lengths in grid units (half a meter), times in seconds
const STEP = 0.25; // between the points of the path
const SMOOTH = 4; // points on each side that a point is evened out with: softer turns than the dots
const AHEAD = 2.5; // the cart is turned to this place on the path: with less its front swings out into the shelves, with more it cuts the corners
const VIEW = 3; // not nearer than this to the shelf, to see it
const NOSE = 2.85; // the front of the cart, before the walker
const LAST = 5; // the walk ends somewhere in this last part of the way
const TIME = 13; // about how long a long walk takes
const SPEED = { min: 3.8, max: 6.5 };
const RAMP = 0.9; // time to get to full speed, and to stop

const toward = (a, b) => Math.atan2(b.x - a.x, b.y - a.y); // 0 = to the bottom of the plan

/** One walk with the cart along a way (see WalkMap.wayFrom): where one is and looks after so many units or seconds. */
export default class Trip {
  /** How far one has come; kept here by who draws the walk. */
  walked = 0;
  /** One has come to the shelf and looked at it. */
  isDone = false;

  /**
   * @param {import('./walkMap.js').default} map
   * @param {{ x: number, y: number }[]} way its last point = the shelf
   */
  constructor(map, way) {
    makeObservable(this, { isDone: observable, finish: action });
    this.way = way;
    this.goal = way.at(-1);
    const middle = (points) => points.map((p, i) => {
      const near = Math.min(SMOOTH, i, points.length - 1 - i);
      const part = points.slice(i - near, i + near + 1);
      const even = { x: part.reduce((sum, q) => sum + q.x, 0) / part.length, y: part.reduce((sum, q) => sum + q.y, 0) / part.length };
      return map.canStand(even) ? even : p;
    });
    this.path = alongWay(middle(alongWay(way.slice(0, -1), STEP, 0)), STEP, 0);
    if (!this.path.length) this.path = [way[0]]; // at the shelf already
    this.length = Math.max(0, this.path.length - 1) * STEP; // until the end is chosen
    this.length = this.findEnd(map);
    this.speed = Math.min(Math.max(SPEED.min, Math.min(SPEED.max, this.length / TIME)), this.length / RAMP);
    /** How long the walk takes. */
    this.time = this.length ? this.length / this.speed + RAMP : 0;
  }

  /** Where to stop: near the shelf, but with room for the cart and to see it. */
  findEnd(map) {
    let best = null;
    for (let s = this.length; s >= Math.max(0, this.length - LAST); s -= STEP) {
      const p = this.at(s);
      const distance = Math.hypot(p.x - this.goal.x, p.y - this.goal.y);
      const angle = this.directionTo(s);
      const hasRoom = [NOSE, NOSE - 0.8].every((d) => map.freeAt(p.x + Math.sin(angle) * d, p.y + Math.cos(angle) * d) > 0.3);
      const cost = Math.abs(distance - VIEW) + (distance < VIEW ? 5 : 0) + (hasRoom ? 0 : 20);
      if (!best || cost < best.cost) best = { s, cost };
    }
    return best.s;
  }

  finish() { this.isDone = true; }

  /** Where one is now: { x, y }. */
  get here() { return this.at(this.walked); }

  get startHeading() { return this.headingAt(0); }

  /** The direction in which one comes to a place on the path. */
  directionTo(s) {
    const from = this.at(Math.max(0, s - 1.5));
    const to = this.at(s);
    return Math.hypot(to.x - from.x, to.y - from.y) < 0.1 ? toward(to, this.goal) : toward(from, to);
  }

  /** The place on the floor after `s` units; past the end: straight on. */
  at(s) {
    if (s > this.length) {
      const end = this.at(this.length);
      const angle = this.directionTo(this.length);
      return { x: end.x + Math.sin(angle) * (s - this.length), y: end.y + Math.cos(angle) * (s - this.length) };
    }
    const i = Math.min(Math.floor(s / STEP), this.path.length - 1);
    const a = this.path[i];
    const b = this.path[Math.min(i + 1, this.path.length - 1)];
    const k = s / STEP - i;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }

  /** Where the walker and the cart are turned to (radians, 0 = to the bottom of the plan). */
  headingAt(s) { return toward(this.at(s), this.at(s + AHEAD)); }

  /** How far one is after so many seconds: starts and stops softly. */
  walkedAt(seconds) {
    const { length, speed, time } = this;
    if (seconds >= time) return length;
    if (seconds < RAMP) return (speed * seconds ** 2) / (2 * RAMP);
    if (seconds < time - RAMP) return speed * (seconds - RAMP / 2);
    return length - (speed * (time - seconds) ** 2) / (2 * RAMP);
  }

  /** The other way round: after how many seconds one is so far. */
  timeAt(walked) {
    const { length, speed, time } = this;
    const ramp = (speed * RAMP) / 2; // how far one comes in it
    if (walked >= length) return time;
    if (walked < ramp) return Math.sqrt((2 * RAMP * walked) / speed);
    if (walked < length - ramp) return walked / speed + RAMP / 2;
    return time - Math.sqrt((2 * RAMP * (length - walked)) / speed);
  }
}
