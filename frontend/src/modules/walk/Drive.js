import { action, makeObservable, observable } from 'mobx';

// Lengths in grid units (half a meter), times in seconds, angles in radians
const SPEED = 4.5;
const SPEED_UP = 6; // per second
const BRAKE = 14;
const BACK_OFF = 3; // how quickly the cart is pulled back when it is turned into something
const TURN = 1.6;
const TURN_UP = 9;
const LEAST_TURN = 0.26; // of a short press: about 15°
const OVERTURN = (TURN * TURN) / TURN_UP / 2; // until a turn has stopped
const MOVED = 0.5; // `onMove` is called this often
// The cart's front, before the walker. It ends at 2.74, but may touch a shelf: else it is hard to turn in a narrow aisle
const NOSE = [1.7, 2.25];
const ROOM = 0.35; // free floor around it
const AROUND = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]; // how far it turns by itself to get past something
// Into an aisle that the user has turned to, but not exactly: turned further or back (angle, to the same side) and pushed sideways, the least first
const INTO_AISLE = [0, 0.2, 0.4, 0.6, 0.8, 1, -0.2, -0.4]
  .flatMap((angle) => Array.from({ length: 25 }, (_, i) => ({ angle, aside: (i - 12) / 4 })))
  .sort((a, b) => Math.abs(a.angle) * 2 + Math.abs(a.aside) - Math.abs(b.angle) * 2 - Math.abs(b.aside));
const PUSH = 2.4; // how quickly
const JUST = 5; // so far after a turn
const AHEAD = [0.4, 1, 1.6]; // how far it looks for that
const SLOW = 1.5; // while it touches something
const LOOKS = 16; // directions tried for the start
const FAR = 12;

const near = (value, goal, step) => (value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step));
const ahead = ({ x, y }, heading, d) => ({ x: x + Math.sin(heading) * d, y: y + Math.cos(heading) * d });

/** The direction (0 = to the bottom of the plan) with much free floor, rather one near `wanted`. */
export function openHeading(map, at, wanted) {
  const isFree = (heading, d) => map.canStand(ahead(at, heading, d));
  let best = null;
  for (let i = 0; i < LOOKS; i++) {
    const heading = wanted + (i * 2 * Math.PI) / LOOKS;
    let far = 0;
    while (far < FAR && isFree(heading, far + 0.5)) far += 0.5;
    const value = far + 4 * Math.cos(heading - wanted);
    if (!best || value > best.value) best = { heading, value };
  }
  return best.heading;
}

/**
 * The user drives the cart: `toggle` = go / stop, `press(side)` ... `release` = turn, also on the spot. It stays on the free
 * floor: turns along what is in the way, gets into an aisle that the user has turned to only roughly, stops before what is right ahead, and is pulled back when turned into something, so
 * there is no need to go backwards. Drawn by floorPlan3d/scene/FirstPerson.jsx, which calls `step` on every frame.
 */
export default class Drive {
  /** The camera has come down to the walker's eyes: now one can drive. */
  isReady = false;
  going = false;
  /** 1 = left, -1 = right (as angles on the plan), 0 = straight on. */
  turning = 0;
  // Written on every frame, so not observable
  speed = 0;
  turnSpeed = 0;
  /** Of a short press, or `face`: how far it still turns, and where to. */
  rest = { angle: 0, side: 0 };
  walked = 0;
  /** Where the user turned last, and what was `walked` then. */
  lastTurn = { side: 0, at: -Infinity };
  /** See `intoAisle`. */
  into = null;

  /**
   * @param {import('./walkMap.js').default} map
   * @param {{ x: number, y: number, heading: number }} from
   * @param {(stands: boolean) => void} onMove it has moved a little, or come to a stand
   */
  constructor(map, { x, y, heading }, onMove = () => {}) {
    this.map = map;
    this.onMove = onMove;
    this.here = { x, y, heading };
    this.told = { x, y }; // where `onMove` was called last
    this.startHeading = heading;
    makeObservable(this, {
      isReady: observable, arrive: action.bound, going: observable, turning: observable, rest: observable.ref, toggle: action.bound, stop: action.bound, press: action.bound, release: action.bound, step: action,
    });
  }

  arrive() { this.isReady = true; }

  toggle() { this.going = !this.going; }

  stop() { this.going = false; }

  press(side) {
    this.turning = side;
    this.rest = { angle: LEAST_TURN, side };
  }

  release() { this.turning = 0; }

  /** Turns to a direction by itself. */
  face(heading) {
    const turn = Math.atan2(Math.sin(heading - this.here.heading), Math.cos(heading - this.here.heading));
    this.rest = { angle: Math.max(0, Math.abs(turn) - OVERTURN), side: Math.sign(turn) };
  }

  get isMoving() { return this.going || this.turning !== 0 || this.rest.angle > 0 || this.speed > 0 || this.turnSpeed !== 0; }

  fits(at, heading) {
    return this.map.canStand(at) && NOSE.every((d) => {
      const p = ahead(at, heading, d);
      return this.map.freeAt(p.x, p.y) > ROOM;
    });
  }

  step(dt) {
    const { here, told, speed } = this;
    this.move(dt);
    const stands = speed > 0 && !this.speed;
    if (!stands && Math.hypot(here.x - told.x, here.y - told.y) < MOVED) return;
    this.told = { x: here.x, y: here.y };
    this.onMove(stands);
  }

  move(dt) {
    const { here, rest } = this;
    const side = this.turning || (rest.angle > 0 ? rest.side : 0);
    this.into = side ? null : this.intoAisle();
    if (this.into?.aside) {
      const { aside } = this.into;
      const pushed = ahead(here, here.heading + Math.PI / 2, Math.sign(aside) * Math.min(Math.abs(aside), PUSH * dt));
      if (this.map.canStand(pushed)) Object.assign(here, pushed);
    }
    this.turnSpeed = near(this.turnSpeed, (side || this.sideAround()) * TURN, TURN_UP * dt);
    here.heading += this.turnSpeed * dt;
    rest.angle = Math.max(0, rest.angle - Math.abs(this.turnSpeed) * dt);
    if (side) this.lastTurn = { side, at: this.walked };
    const goal = this.going ? SPEED : 0;
    this.speed = near(this.speed, goal, (this.speed < goal ? SPEED_UP : BRAKE) * dt);

    if (!this.fits(here, here.heading)) {
      const back = ahead(here, here.heading, -BACK_OFF * dt);
      if (this.map.canStand(back)) Object.assign(here, back);
    }
    if (!this.speed) return;
    const next = ahead(here, here.heading, this.speed * dt);
    if (this.fits(next, here.heading)) {
      Object.assign(here, next);
      this.walked += this.speed * dt;
    } else if (side || this.sideAround() || this.into) this.speed = Math.min(this.speed, SLOW); // until there is room
    else {
      this.going = false;
      this.speed = 0;
    }
  }

  /** Is there a way from a place, for a little? */
  isWay(at, heading) { return AHEAD.every((d) => this.fits(ahead(at, heading, d), heading)); }

  /** The user has just turned to an aisle, but there is something ahead: how to get into it, as in INTO_AISLE; null = it is free, or there is none. */
  intoAisle() {
    const { here, map, lastTurn } = this;
    if (!this.going || this.walked - lastTurn.at > JUST || this.isWay(here, here.heading)) return null;
    const way = INTO_AISLE.find(({ angle, aside }) => {
      const to = ahead(here, here.heading + Math.PI / 2, aside);
      return map.canStand(to) && map.canStand(ahead(here, here.heading + Math.PI / 2, aside / 2)) && this.isWay(to, here.heading + lastTurn.side * angle);
    });
    return way ? { aside: way.aside, side: Math.sign(way.angle) * lastTurn.side } : null;
  }

  /** Where to turn to get past what is ahead: 1, -1; 0 = the way is free, or there is none. */
  sideAround() {
    const { here } = this;
    if (this.into) return this.into.side;
    if (!this.going || this.isWay(here, here.heading)) return 0;
    return Math.sign(AROUND.flatMap((angle) => [angle, -angle]).find((turn) => this.isWay(here, here.heading + turn)) ?? 0);
  }
}
