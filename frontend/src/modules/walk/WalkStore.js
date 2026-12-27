import { comparer, makeAutoObservable, observable, reaction } from 'mobx';
import { blocksOf, goalsOf, startOf } from './places.js';
import Trip from './Trip.js';
import WalkMap from './walkMap.js';

const SHOWN_KEY = 'super.showFigure';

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
  /** The user has moved it once: no need to say that it can be moved. */
  moved = false;

  constructor(root) {
    this.root = root;
    makeAutoObservable(this, { root: false, placed: false, trip: observable.ref }, { autoBind: true });
    // Something found is shown together with the way to it
    root.floorEditor.alsoInView = () => this.way ?? [];
    // Something else is looked for, or another floor shown: back to the map
    reaction(() => [root.floorEditor.finding, root.floorEditor.floorData?.id], this.leave, { equals: comparer.shallow });
  }

  get map() {
    const { floorData, planItems } = this.root.floorEditor;
    return floorData?.width && floorData?.height ? new WalkMap(floorData, blocksOf(planItems)) : null;
  }

  get start() { return this.map && startOf(this.map, this.root.floorEditor.planItems); }

  /** Where the figure is: { x, y } in grid units; null = hidden, no floor, or no free place on it. Without it there is no `way` either. */
  get position() {
    if (!this.shown) return null;
    return this.placed.get(this.root.floorEditor.floorData?.id) ?? this.start;
  }

  get distances() {
    const { found, planItems } = this.root.floorEditor;
    const goals = this.map && found ? goalsOf(this.map, planItems, found.spots) : [];
    return goals.length ? this.map.distancesTo(goals) : null;
  }

  /** The way to the nearest place of what was found, as points from the figure on; null = nothing found on this floor. */
  get way() {
    if (this.trip) return this.trip.way;
    return this.distances && this.position ? this.map.wayFrom(this.position, this.distances) : null;
  }

  /** The walk along the way as it is now. */
  get nextTrip() {
    return this.way && !this.trip && !this.lifted ? new Trip(this.map, this.way, this.root.floorEditor.floorData.id) : null;
  }

  /** There is some way to go. */
  get canPlay() { return (this.nextTrip?.length ?? 0) > 1; }

  /** Walk along the dots with a cart. Only the 3D map can show it. */
  play() {
    if (!this.canPlay) return;
    this.trip = this.nextTrip;
    this.moved = true;
    this.root.floorEditor.setHover(null);
    this.root.floorPlan.openIn3d();
  }

  /** Back to the map, at the shelf or on the way: the figure stands where one has come to. */
  leave() {
    const { trip } = this;
    if (!trip) return;
    const { x, y } = trip.at(trip.walked);
    this.placed.set(trip.floorId, { x, y });
    this.trip = null;
  }

  /** Hide or show the figure and the way; remembered for the next visit. Hidden, the figure keeps its place. */
  toggle() {
    this.drop();
    this.leave();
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

  /** Another store: at its entrance again. */
  reset() {
    this.trip = null;
    this.placed.clear();
    this.lifted = false;
  }
}
