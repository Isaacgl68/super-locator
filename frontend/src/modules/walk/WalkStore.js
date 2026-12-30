import { comparer, makeAutoObservable, observable, reaction } from 'mobx';
import Drive, { openHeading } from './Drive.js';
import { blocksOf, goalsOf, startOf } from './places.js';
import Trip from './Trip.js';
import WalkMap, { alongWay } from './walkMap.js';

const SHOWN_KEY = 'super.showFigure';
const STAY_MS = 2500; // at the shelf, to see it, before going back by itself
const LOOK_AT = 3; // so far along the way is where the driver is turned to

/** The user's last choice; shown when they never chose. */
function readShown() {
  try {
    return window.localStorage.getItem(SHOWN_KEY) !== 'false';
  } catch {
    return true; // storage is blocked
  }
}

/**
 * The yellow figure of the end user app (`rootStore.walk`): where the user is on the shown floor, and the way from there to
 * what was found (`rootStore.floorEditor.found`). Drawn by Walk2D.jsx and, in 3D, by floorPlan3d/scene/Walker.jsx.
 */
export default class WalkStore {
  /** Where the user put the figure: floor id → { x, y } (grid units); not there = at the entrance. */
  placed = observable.map({}, { deep: false });
  /** The figure and the way are shown (the button with the view buttons). */
  shown = readShown();
  /** The figure is held now. */
  lifted = false;
  /** The walk along the dots that is shown now, through the walker's eyes (floorPlan3d/scene/FirstPerson.jsx); null = the map. */
  trip = null;
  /** The user drives the cart (Drive.js), seen in the same way, and the figure goes with it; null = the map, or the walk by itself. */
  drive = null;
  /** The map ('2d' / '3d') that the ride was started from. */
  viewBefore = null;
  /** Where the user drove when they started the walk along the dots: { x, y, heading }; null = it was started from the map. */
  drivenBefore = null;
  /** The cart still rolls; then it turns to the way. */
  turnsToWay = false;
  /** The user has moved it once: no need to say that it can be moved. */
  moved = false;
  /** The figure is shown, at the entrance, and can't be moved or hidden: the mini game (modules/game). */
  fixed = false;
  /** Goals (see WalkMap.distancesTo) that the way goes to instead of what was found: the mini game's hint. */
  guide = null;

  constructor(root) {
    this.root = root;
    makeAutoObservable(this, { root: false, placed: false, trip: observable.ref, drive: observable.ref, guide: observable.ref, turnsToWay: false, viewBefore: false, drivenBefore: false }, { autoBind: true });
    // Something found is shown together with the way to it
    root.floorEditor.alsoInView = () => this.way ?? [];
    // Another floor: back to the map. Something else is looked for: through the walker's eyes one stays there, and sees the way from there
    reaction(() => [root.floorEditor.floorData?.id, root.floorEditor.finding], ([floor], [before]) => (floor === before ? this.showWayFromHere() : this.leave()),
      { equals: comparer.shallow });
    // At the shelf: back by itself to what was seen before the walk, unless the user walks again or drives on from there
    let timer = null;
    reaction(() => (this.trip?.isDone ? this.trip : null), (trip) => {
      clearTimeout(timer);
      if (trip) timer = setTimeout(this.endTrip, STAY_MS);
    });
  }

  get map() {
    const { floorData, planItems } = this.root.floorEditor;
    return floorData?.width && floorData?.height ? new WalkMap(floorData, blocksOf(planItems)) : null;
  }

  get start() { return this.map && startOf(this.map, this.root.floorEditor.planItems); }

  /** Where the figure is: { x, y } in grid units; null = hidden, no floor, or no free place on it. Without it there is no `way` either. */
  get position() {
    if (!this.shown && !this.fixed) return null;
    return this.placed.get(this.root.floorEditor.floorData?.id) ?? this.start;
  }

  /** What is seen through the walker's eyes: `trip` or `drive`; null = the map. */
  get ride() { return this.trip ?? this.drive; }

  get distances() {
    const { found, planItems } = this.root.floorEditor;
    const goals = this.guide ?? (this.map && found ? goalsOf(this.map, planItems, found.spots) : []);
    return this.map && goals.length ? this.map.distancesTo(goals) : null;
  }

  /** The way to the nearest place of what was found, as points from the figure on; null = nothing found on this floor. */
  get way() {
    if (this.trip) return this.trip.way;
    return this.distances && this.position ? this.map.wayFrom(this.position, this.distances) : null;
  }

  /** The walk along the way as it is now. */
  get nextTrip() {
    return this.way && !this.trip && !this.lifted ? new Trip(this.map, this.way) : null;
  }

  /** There is some way to go. */
  get canPlay() { return (this.nextTrip?.length ?? 0) > 1; }

  /** Walk along the dots with a cart, from the figure or from where the user has driven to. Only the 3D map can show it. */
  play() {
    this.placeAtCart();
    if (!this.canPlay) return;
    this.keepView();
    this.drivenBefore = this.drive && { ...this.drive.here };
    this.trip = this.nextTrip;
    this.drive = null;
    this.openRide();
  }

  /** The same walk once more, from its start. */
  replay() { if (this.trip) this.trip = new Trip(this.map, this.trip.way); }

  get canDrive() { return Boolean(this.start) && !this.drive && !this.lifted; }

  /** Drive the cart oneself: from where the figure is, or from where the walk along the dots has come to. */
  startDrive() {
    if (!this.canDrive) return;
    this.keepView();
    const { map, trip, way } = this;
    const { floorData } = this.root.floorEditor;
    const at = trip?.here ?? this.placed.get(floorData.id) ?? this.start;
    const toward = way?.[1] ?? { x: floorData.width / 2, y: floorData.height / 2 };
    const heading = trip ? trip.headingAt(trip.walked) : openHeading(map, at, Math.atan2(toward.x - at.x, toward.y - at.y));
    this.drive = new Drive(map, { x: at.x, y: at.y, heading }, this.onDriven);
    this.trip = null;
    this.placeAtCart();
    this.turnsToWay = false;
    this.openRide();
  }

  /** The figure goes with the cart that the user drives, and so does the start of the way. */
  placeAtCart() {
    const { floorData } = this.root.floorEditor;
    if (this.drive && this.drive.map.floor === floorData) this.moveTo(this.drive.here.x, this.drive.here.y); // else another floor is shown by now
  }

  onDriven(stands) {
    this.placeAtCart();
    if (stands && this.turnsToWay) this.turnToWay();
  }

  /** Something was looked for while one sees the store through the walker's eyes: stay there, turned to the way. */
  showWayFromHere() {
    if (this.trip) this.startDrive();
    const { drive } = this;
    if (!drive) return;
    drive.stop();
    this.placeAtCart();
    if (drive.speed) this.turnsToWay = true; // when it stands: the way may be another one from there
    else this.turnToWay();
  }

  turnToWay() {
    this.turnsToWay = false;
    if (!this.way) return;
    const { here } = this.drive;
    const to = alongWay(this.way, LOOK_AT)[0] ?? this.way.at(-1);
    this.drive.face(Math.atan2(to.x - here.x, to.y - here.y));
  }

  keepView() { if (!this.ride) this.viewBefore = this.root.floorPlan.view; }

  openRide() {
    this.moved = true;
    this.root.floorEditor.setHover(null);
    this.root.floorPlan.openIn3d();
  }

  /** End the ride, on the 3D map. After driving the figure stands where the cart has come to; after the walk along the dots where that has started, as it only shows the way: the user is still there. */
  leave() {
    this.placeAtCart();
    this.trip = null;
    this.drive = null;
  }

  /** The walk along the dots is over: back to driving, where the user was, or to the map. */
  endTrip() {
    if (!this.trip) return;
    if (!this.drivenBefore) {
      this.backToMap();
      return;
    }
    this.drive = new Drive(this.map, this.drivenBefore, this.onDriven);
    this.trip = null;
    this.turnsToWay = false;
  }

  /** The ride is over: back to the map it was started from. */
  backToMap() {
    if (!this.ride) return;
    this.leave();
    this.root.floorEditor.keepsView = this.viewBefore === '2d';
    this.root.floorPlan.setView(this.viewBefore);
  }

  /** Hide or show the figure and the way; remembered for the next visit. Hidden, the figure keeps its place. */
  toggle() {
    this.drop();
    if (this.trip) this.leave();
    this.shown = !this.shown;
    try {
      window.localStorage.setItem(SHOWN_KEY, String(this.shown));
    } catch { /* storage is blocked: only for this visit */ }
  }

  lift() {
    this.lifted = true;
    this.moved = true;
    this.root.floorEditor.setHover(null);
  }

  /** Held over a point of the floor. Returns the point, kept on the floor. */
  moveTo(x, y) {
    const { id, width, height } = this.root.floorEditor.floorData;
    const at = { x: Math.min(width, Math.max(0, x)), y: Math.min(height, Math.max(0, y)) };
    this.placed.set(id, at);
    return at;
  }

  /** Let go: it stands there, or on the nearest free floor. */
  drop() {
    if (!this.lifted) return;
    this.lifted = false;
    const { x, y } = this.map.nearest(this.position.x, this.position.y);
    this.moveTo(x, y);
  }

  setFixed(fixed) { this.fixed = fixed; }

  /** Show the way to some goals, and turn the driver to it; null = not any more. */
  setGuide(goals) {
    this.guide = goals;
    if (goals) this.showWayFromHere();
  }

  /** Another store: at its entrance again. */
  reset() {
    this.leave();
    this.placed.clear();
    this.lifted = false;
    this.guide = null;
  }
}
