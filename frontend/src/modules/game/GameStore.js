import { makeAutoObservable, observable, reaction, runInAction } from 'mobx';
import i18n from '../../i18n';
import { findStores } from '../../shared/api.js';
import Loader from '../../state/Loader.js';
import { GRAB_S, SLOW_FROM, checkoutsOf, chooseGoods, isAtCheckout, reachOf, shuffled } from './shopping.js';

const TICK_MS = 200;
const HINT_MS = 1800;
const TRIES = 5; // stores, until one fits the game

/**
 * The mini game of the end user app (`rootStore.game`): a random store, a short shopping list, a look at the store from above, then the
 * user drives a cart through it (`rootStore.walk.drive`), grabs the products and goes to a checkout; the clock runs.
 * The store's plan is in `rootStore.floorEditor`, as on the floor plan page.
 */
export default class GameStore {
  /** May get fields in the first popup later. */
  options = { itemCount: 3, lookSeconds: 20 };
  /** The game's page is open. */
  isOpen = false;
  /** 'intro' = the popup that explains it, 'look' = from above, 'shop' = in the store, 'done' = the popup with the time. */
  phase = 'intro';
  /** The shopping list: see chooseGoods, and `slot` = its place in the cart (null = not taken yet), `from` = the place it was taken from. */
  goods = [];
  checkouts = [];
  isListOpen = false;
  /** The clock (ms): when it was started, and now. */
  since = 0;
  now = 0;
  timer = null;
  /** The buttons of the open 3D map (see FloorPlanStore.scene); null = not open yet. */
  scene = null;
  no3d = false;
  /** The user has tapped a product that is too far away. */
  isTooFar = false;
  hintTimer = null;
  /** The id of the product that the hand puts in the cart now; null = the hand is free. */
  grabbing = null;
  grabTimer = null;
  lastStoreId = null;
  viewBefore = null;

  constructor(root) {
    this.root = root;
    this.loader = new Loader((signal) => this.prepare(signal));
    makeAutoObservable(this, {
      root: false, loader: false, goods: observable.shallow, checkouts: observable.ref, scene: observable.ref, timer: false, hintTimer: false, grabTimer: false, lastStoreId: false, viewBefore: false,
    }, { autoBind: true });
    // The clock starts when the camera has come down into the store
    reaction(() => this.isShopping, (isShopping) => { if (isShopping) this.startClock(); });
    reaction(() => this.isNearProduct || this.grabbing !== null, (isSlow) => root.walk.drive?.setSlow(isSlow));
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
    clearTimeout(this.hintTimer);
    clearTimeout(this.grabTimer);
    this.loader.reset();
    this.root.walk.reset();
    Object.assign(this, { phase: 'intro', goods: [], checkouts: [], isListOpen: false, since: 0, now: 0, isTooFar: false, grabbing: null, no3d: false });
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
  }

  /** Since the clock was started. */
  get seconds() { return Math.floor((this.now - this.since) / 1000); }

  get secondsLeft() { return Math.max(0, this.options.lookSeconds - this.seconds); }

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

  /** Into the cart; without an id: the nearest one. Too far away, it says so. */
  grab(id) {
    if (!this.isShopping || this.grabbing !== null) return;
    const hit = this.inReach.find(({ good }) => id === undefined || good.id === id);
    clearTimeout(this.hintTimer);
    this.isTooFar = !hit && id !== undefined;
    if (this.isTooFar) this.hintTimer = setTimeout(this.hideHint, HINT_MS);
    if (!hit) return;
    const slot = this.takenCount;
    this.goods = this.goods.map((g) => (g.id === hit.good.id ? { ...g, slot, from: hit.place } : g));
    this.grabbing = hit.good.id;
    this.grabTimer = setTimeout(this.freeHand, GRAB_S * 1000);
  }

  freeHand() { this.grabbing = null; }

  hideHint() { this.isTooFar = false; }

  /** At the checkout with everything: the camera goes back up, and the popup says the time. */
  finish() {
    this.tick();
    this.stopClock();
    this.phase = 'done';
    this.root.walk.leave();
  }
}
