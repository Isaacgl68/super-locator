import { makeAutoObservable, observable, reaction, runInAction } from 'mobx';
import i18n from '../../i18n';
import { findStores } from '../../shared/api.js';
import Loader from '../../state/Loader.js';
import { GRAB_S, SLOW_FROM, checkoutsOf, chooseGoods, chooseStars, isAtCheckout, isAtStar, nearestGood, reachOf, shuffled } from './shopping.js';

const TICK_MS = 200;
const MESSAGE_MS = 1800;
const TRIES = 5; // stores, until one fits the game

/**
 * The mini game of the end user app (`rootStore.game`): a random store, a short shopping list, a look at the store from above, then the
 * user drives a cart through it (`rootStore.walk.drive`), grabs the products and goes to a checkout; the clock runs.
 * Bonus stars on the floor take time off the total, hints (the way to a product, for a while) add to it.
 * The store's plan is in `rootStore.floorEditor`, as on the floor plan page.
 */
export default class GameStore {
  /** May get fields in the first popup later. `starBonus` and `hintPenalty` = seconds of the total; `hintSeconds` = how long a hint is shown. */
  options = { itemCount: 3, lookSeconds: 20, starCount: 3, starBonus: 10, hintCount: 2, hintSeconds: 10, hintPenalty: 10 };
  /** The game's page is open. */
  isOpen = false;
  /** 'intro' = the popup that explains it, 'look' = from above, 'shop' = in the store, 'done' = the popup with the time. */
  phase = 'intro';
  /** The shopping list: see chooseGoods, and `slot` = its place in the cart (null = not taken yet), `from` = the place it was taken from. */
  goods = [];
  checkouts = [];
  /** The bonus stars: { id, x, y, isTaken } */
  stars = [];
  hintsUsed = 0;
  /** The hint that is shown now: { id: the product's, name, until: ms on the clock }. */
  hint = null;
  isListOpen = false;
  /** The clock (ms): when it was started, and now. */
  since = 0;
  now = 0;
  timer = null;
  /** The buttons of the open 3D map (see FloorPlanStore.scene); null = not open yet. */
  scene = null;
  no3d = false;
  /** Said for a moment: 'tooFar' = the user has tapped a product that is too far away, 'star' = got a star. */
  message = null;
  messageTimer = null;
  /** The id of the product that the hand puts in the cart now; null = the hand is free. */
  grabbing = null;
  grabTimer = null;
  lastStoreId = null;
  viewBefore = null;

  constructor(root) {
    this.root = root;
    this.loader = new Loader((signal) => this.prepare(signal));
    makeAutoObservable(this, {
      root: false, loader: false, goods: observable.shallow, checkouts: observable.ref, stars: observable.ref, hint: observable.ref, scene: observable.ref, timer: false, messageTimer: false, grabTimer: false, lastStoreId: false, viewBefore: false,
    }, { autoBind: true });
    // The clock starts when the camera has come down into the store
    reaction(() => this.isShopping, (isShopping) => { if (isShopping) this.startClock(); });
    reaction(() => this.isNearProduct || this.grabbing !== null, (isSlow) => root.walk.drive?.setSlow(isSlow));
    reaction(() => this.starHere, (star) => { if (star) this.takeStar(star); });
    reaction(() => this.hasArrived, (hasArrived) => { if (hasArrived) this.finish(); });
  }

  /** Loads random stores until one has enough products and a checkout. */
  async prepare(signal) {
    const { floorEditor, walk } = this.root;
    const stores = (await findStores({}, signal)).filter((s) => s.provisionStatus === 'published' && s.id !== this.lastStoreId);
    for (const { id } of shuffled(stores).slice(0, TRIES)) {
      await floorEditor.open(id, signal);
      signal.throwIfAborted();
      const { map } = walk;
      const goods = map ? chooseGoods(map, floorEditor, this.options.itemCount) : [];
      const checkouts = checkoutsOf(floorEditor.planItems);
      if (goods.length < this.options.itemCount || !checkouts.length) continue;
      runInAction(() => {
        this.lastStoreId = id;
        this.goods = goods.map((good) => ({ ...good, slot: null, from: null }));
        this.checkouts = checkouts;
        this.stars = chooseStars(map, walk.start, this.options.starCount).map((star) => ({ ...star, isTaken: false }));
      });
      return true;
    }
    throw new Error(i18n.t('game.noStore'));
  }

  /** The store is loaded: its 3D map can be shown. */
  get hasStore() { return Boolean(this.loader.data); }

  get hasDialog() { return this.isOpen && !this.no3d && !this.loader.error && (this.phase === 'intro' || this.phase === 'done'); }

  /** Its 3D map is open too: the game can start. */
  get isReady() { return this.hasStore && Boolean(this.scene); }

  get storeName() { return this.hasStore ? this.root.floorEditor.storeInfo.name : null; }

  /** The page is opened. */
  open() {
    this.isOpen = true;
    this.viewBefore = this.root.floorPlan.view;
    this.root.walk.setFixed(true);
    this.load();
  }

  /** A new game, in another store. */
  load() {
    this.reset();
    this.loader.load();
  }

  reset() {
    this.stopClock();
    clearTimeout(this.messageTimer);
    clearTimeout(this.grabTimer);
    this.loader.reset();
    this.root.walk.reset();
    Object.assign(this, { phase: 'intro', goods: [], checkouts: [], stars: [], hintsUsed: 0, hint: null, isListOpen: false, since: 0, now: 0, message: null, grabbing: null, no3d: false });
  }

  /** The page is left. */
  close() {
    this.isOpen = false;
    this.reset();
    this.root.walk.setFixed(false);
    this.root.floorPlan.setView(this.viewBefore); // the ride has set it to 3D
  }

  setScene(scene) { this.scene = scene; }

  fail3d() {
    this.reset();
    this.no3d = true;
  }

  startClock() {
    this.stopClock();
    this.since = this.now = performance.now();
    this.timer = setInterval(this.tick, TICK_MS);
  }

  stopClock() {
    clearInterval(this.timer);
    this.timer = null;
  }

  tick() {
    this.now = performance.now();
    if (this.phase === 'look' && this.secondsLeft <= 0) this.enterStore();
    if (this.hint && this.now >= this.hint.until) this.endHint();
  }

  /** Since the clock was started. */
  get seconds() { return Math.floor((this.now - this.since) / 1000); }

  get secondsLeft() { return Math.max(0, this.options.lookSeconds - this.seconds); }

  get starsTaken() { return this.stars.filter((s) => s.isTaken).length; }

  /** Seconds that the stars take off the total, and that the hints add to it. */
  get bonus() { return this.starsTaken * this.options.starBonus; }

  get penalty() { return this.hintsUsed * this.options.hintPenalty; }

  /** The result: the clock with the stars and the hints. */
  get total() { return Math.max(0, this.seconds - this.bonus + this.penalty); }

  /** The user has read what to do: show the list and the store from above. */
  start() {
    if (this.phase !== 'intro' || !this.isReady) return;
    this.phase = 'look';
    this.isListOpen = true;
    this.startClock();
  }

  enterStore() {
    if (this.phase !== 'look') return;
    this.stopClock();
    this.since = this.now;
    this.phase = 'shop';
    this.isListOpen = false;
    this.root.walk.startDrive();
  }

  toggleList() { this.isListOpen = !this.isListOpen; }

  /** In the store, with the eyes of the walker (not on the way down any more). */
  get isShopping() { return this.phase === 'shop' && Boolean(this.root.walk.drive?.isReady); }

  get takenCount() { return this.goods.filter((g) => g.slot !== null).length; }

  get hasAll() { return this.goods.length > 0 && this.takenCount === this.goods.length; }

  get hasArrived() { return this.isShopping && this.hasAll && this.grabbing === null && isAtCheckout(this.checkouts, this.root.walk.position); }

  /** The products that can be grabbed from where the user is now, the nearest first: { good, place, distance }. */
  get inReach() {
    if (!this.isShopping || this.grabbing !== null) return [];
    const { map, position } = this.root.walk;
    return this.goods.filter((g) => g.slot === null).flatMap((good) => good.places
      .map((place) => ({ good, place, distance: reachOf(map, place, position) })))
      .filter((r) => r.distance !== null)
      .sort((a, b) => a.distance - b.distance);
  }

  /** A product of the list that is still on its shelf comes near: the cart slows down. */
  get isNearProduct() {
    if (!this.isShopping) return false;
    const { map, position } = this.root.walk;
    return this.goods.some((g) => g.slot === null && g.places.some((place) => reachOf(map, place, position, SLOW_FROM) !== null));
  }

  /** The star that the cart has come to. */
  get starHere() {
    if (!this.isShopping) return undefined;
    const { map, position } = this.root.walk;
    return this.stars.find((s) => !s.isTaken && isAtStar(map, s, position));
  }

  takeStar({ id }) {
    this.stars = this.stars.map((s) => (s.id === id ? { ...s, isTaken: true } : s));
    this.say('star');
  }

  get hintsLeft() { return this.options.hintCount - this.hintsUsed; }

  get canHint() { return this.isShopping && !this.hint && this.hintsLeft > 0 && !this.hasAll; }

  /** Of the hint that is shown. */
  get hintSecondsLeft() { return this.hint ? Math.max(0, Math.ceil((this.hint.until - this.now) / 1000)) : 0; }

  /** Shows the way to the nearest product that is still to find, for a while; costs time in the total. */
  showHint() {
    if (!this.canHint) return;
    const { walk } = this.root;
    const good = nearestGood(walk.map, this.goods.filter((g) => g.slot === null), walk.position);
    if (!good) return;
    this.tick();
    this.hintsUsed++;
    this.hint = { id: good.id, name: good.name, until: this.now + this.options.hintSeconds * 1000 };
    walk.setGuide(good.places);
  }

  endHint() {
    this.hint = null;
    this.root.walk.setGuide(null);
  }

  /** Into the cart; without an id: the nearest one. Too far away, it says so. */
  grab(id) {
    if (!this.isShopping || this.grabbing !== null) return;
    const hit = this.inReach.find(({ good }) => id === undefined || good.id === id);
    if (!hit) {
      if (id !== undefined) this.say('tooFar');
      return;
    }
    if (this.message === 'tooFar') this.say(null);
    if (this.hint?.id === hit.good.id) this.endHint();
    const slot = this.takenCount;
    this.goods = this.goods.map((g) => (g.id === hit.good.id ? { ...g, slot, from: hit.place } : g));
    this.grabbing = hit.good.id;
    this.grabTimer = setTimeout(this.freeHand, GRAB_S * 1000);
  }

  freeHand() { this.grabbing = null; }

  /** For a moment; null = nothing any more. */
  say(message) {
    clearTimeout(this.messageTimer);
    this.message = message;
    if (message) this.messageTimer = setTimeout(this.say, MESSAGE_MS, null);
  }

  /** At the checkout with everything: the camera goes back up, and the popup says the time. */
  finish() {
    this.tick();
    this.stopClock();
    this.phase = 'done';
    this.endHint();
    this.root.walk.leave();
  }
}
