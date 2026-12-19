import { makeObservable, observable, action, computed, runInAction } from 'mobx';
import { center, fromApiPlanItem, fromCenter, halfExtents, normalizeAngle, snapCenter } from './geometry';
import { getStore, saveFloorPlan } from '../../../shared/api.js';
import { GRID_UNIT_SIZE } from './constants';

// Plan items added in the editor get a temporary id until the floor is saved.
const NEW_ID_PREFIX = 'new-';
let newIdCounter = 0;

/** The floor + plan items as they would be saved (also used for dirty checks). */
function planPayload(floor, planItems) {
  return {
    name: floor?.name,
    width: floor?.width,
    height: floor?.height,
    planItems: planItems.map(({ id, type, name, x, y, width, height, rotation }) => ({
      ...(String(id).startsWith(NEW_ID_PREFIX) ? {} : { id }),
      type, name: name ?? '', x, y, width, height, rotation,
    })),
  };
}

// Zoom range, as the on-screen size of one grid square (1 unit). At 16px small
// items stay easy to grab (their handles don't cover them); a big floor may not
// fit whole at the lowest zoom and is panned.
export const MIN_SQUARE_PX = 16;
export const MAX_SQUARE_PX = 100;
export const MIN_ZOOM = MIN_SQUARE_PX / GRID_UNIT_SIZE; // 0.32
export const MAX_ZOOM = MAX_SQUARE_PX / GRID_UNIT_SIZE; // 2

/**
 * Floor editor module state (`rootStore.floorEditor`): the store being edited, its floors, the shown floor's
 * plan items, selection, viewport and save state. Floor item types come from `rootStore.metadata`.
 */
export default class FloorEditorStore {

  // The store being edited and all its floors ({ id, name, width, height }, in order).
  // The demo has one floor per store, but the API and DB allow several.
  storeId = null;
  floors = [];
  floorData
  planItems = [];
  selectedItemId = null;
  // Viewport of the floor canvas: scale + stage offset (screen px) + visible size.
  zoomLevel = 1;
  stagePos = { x: 0, y: 0 };
  viewSize = { width: 0, height: 0 };
  // Re-fit the floor when the panel resizes, until the user zooms or pans.
  autoFit = true;
  showMiniMap = true;
  // Item under the mouse, for the tooltip: { id, x, y } (x/y = px inside the canvas).
  hover = null;
  // Last saved/loaded floor plan (JSON of planPayload), to know if there are unsaved changes.
  savedPlan = null;
  // While true the floor plan is read-only: user edits are ignored (see editable).
  saving = false;

  constructor(root) {
    this.root = root;
    makeObservable(this, {
      storeId: observable,
      floors: observable,
      floorOptions: computed,
      floorData: observable,
      planItems: observable,
      floorItemTypes: computed,
      selectedItemId: observable,
      zoomLevel: observable,
      stagePos: observable,
      viewSize: observable,
      autoFit: observable,
      showMiniMap: observable,
      toggleMiniMap: action,
      centerOn: action,
      revealItem: action,
      selectedItem: computed,
      setSelectedItem: action,
      setPlanItems: action,
      setPlanItem: action,
      updatePlanItem: action,
      rotatePlanItem: action,
      setFloorData: action,
      setZoomLevel: action,
      zoomTo: action,
      setStagePos: action,
      setViewSize: action,
      fitFloor: action,
      hover: observable.ref,
      savedPlan: observable,
      saving: observable,
      isDirty: computed,
      editable: computed,
      loadFloorPlan: action,
      addPlanItem: action,
      saveFloor: action,
      setHover: action,
    });
  }

  /** Floor item types (shelf, fridge...) by id, shared app-wide (`rootStore.metadata`). */
  get floorItemTypes() {
    return this.root.metadata.floorItemTypes;
  }

  /**
   * Open a store in the editor: its floors (showing the first) and the floor item types.
   * Throws on failure (an AbortError when `signal` aborts).
   */
  async open(storeId, signal) {
    await Promise.all([this.loadStoreFloor(storeId, null, signal), this.root.metadata.loadFloorItemTypes()]);
  }

  /** User edits to the floor / plan items are allowed (not while saving). */
  get editable() {
    return !this.saving;
  }

  /** Scale that fits the whole floor in the view (with a margin), or null. */
  fitScale(unit = GRID_UNIT_SIZE) {
    const { width, height } = this.viewSize;
    if (!this.floorData?.width || !this.floorData?.height || !width || !height) return null;
    return Math.min(width / (this.floorData.width * unit), height / (this.floorData.height * unit)) * 0.95;
  }

  get isDirty() {
    return this.savedPlan !== null
      && JSON.stringify(planPayload(this.floorData, this.planItems)) !== this.savedPlan;
  }

  /** Floors for the floor select; the shown floor with its edited (unsaved) name. */
  get floorOptions() {
    return this.floors.map((f) => ({
      id: f.id,
      name: (f.id === this.floorData?.id ? this.floorData.name : f.name) || 'Unnamed floor',
    }));
  }

  /**
   * Load a store's floor list and one floor's plan (floorId null = the store's
   * first floor). Throws on failure (an AbortError when `signal` aborts).
   */
  async loadStoreFloor(storeId, floorId = null, signal) {
    // Another store: don't show the previous store's floors while loading.
    if (String(storeId) !== this.storeId) runInAction(() => { this.floors = []; });
    const data = await getStore(storeId, floorId, signal);
    runInAction(() => {
      this.storeId = String(storeId);
      this.floors = data.floors ?? [data.floor];
      this.selectedItemId = null;
      this.hover = null;
      this.loadFloorPlan(data.floor, data.planItems);
    });
  }

  /** Floor + plan items from the API; this is now the saved state. */
  loadFloorPlan(floor, planItems) {
    this.floorData = floor;
    // Keep the floor list in step (e.g. a floor renamed and saved).
    this.floors = this.floors.map((f) => (f.id === floor?.id ? { ...f, ...floor } : f));
    this.setPlanItems(planItems);
    this.savedPlan = JSON.stringify(planPayload(this.floorData, this.planItems));
  }

  /**
   * Add a new plan item (first item type, 2 x 1) in the middle of the visible
   * part of the floor, and select it. It is stored by saveFloor().
   */
  addPlanItem() {
    if (!this.editable) return;
    const type = Object.keys(this.floorItemTypes).sort((a, b) => Number(a) - Number(b))[0];
    if (!type || !this.floorData?.width) return;
    const width = 2;
    const height = 1;
    const scale = this.zoomLevel * GRID_UNIT_SIZE;
    const cx = (this.viewSize.width / 2 - this.stagePos.x) / scale;
    const cy = (this.viewSize.height / 2 - this.stagePos.y) / scale;
    const s = snapCenter(cx, cy, width, height, 0, this.floorData);
    const item = {
      id: `${NEW_ID_PREFIX}${++newIdCounter}`,
      name: '',
      type,
      ...fromCenter(s.x, s.y, width, height),
      rotation: 0,
    };
    this.planItems = [...this.planItems, item];
    this.selectedItemId = item.id;
  }

  /** Save the floor and its plan items to the backend. Throws on failure. */
  async saveFloor() {
    if (this.saving || !this.floorData?.id) return;
    this.saving = true;
    const payload = planPayload(this.floorData, this.planItems);
    // The response lists plan items in the order sent: remap the selection.
    const selectedIndex = this.planItems.findIndex(i => i.id === this.selectedItemId);
    try {
      const saved = await saveFloorPlan(this.floorData.id, payload);
      runInAction(() => {
        this.loadFloorPlan(saved.floor, saved.planItems);
        if (selectedIndex >= 0) this.selectedItemId = this.planItems[selectedIndex]?.id ?? null;
      });
    } finally {
      runInAction(() => { this.saving = false; });
    }
  }

  setHover(hover) {
    this.hover = hover;
  }

  init() {
    this.setFloorData({ id: '', name: '', width: 0, height: 0 });
  }

  get selectedItem() {
    return this.planItems.find(i => i.id === this.selectedItemId) ?? null;
  }

  setFloorData(data) {
    if (!this.editable) return;
    this.floorData = data;
  }
  setSelectedItem(item) {
    this.selectedItemId = item?.id ?? null;
  }
  /** Items from the API: `rotation` (boolean) is converted to degrees. */
  setPlanItems(items) {
    this.planItems = (items ?? []).map(fromApiPlanItem);
  }
  setPlanItem(item) {
    if (!this.editable) return;
    this.planItems = this.planItems.map(i => i.id === item.id ? item : i);
  }
  updatePlanItem(id, patch) {
    if (!this.editable) return;
    this.planItems = this.planItems.map(i => i.id === id ? { ...i, ...patch } : i);
  }

  /** Rotate around the item's center, then snap/keep it inside the floor. */
  rotatePlanItem(id, degrees) {
    if (!this.editable) return;
    const item = this.planItems.find(i => i.id === id);
    if (!item) return;
    const rotation = normalizeAngle(degrees);
    const c = center(item);
    const s = snapCenter(c.x, c.y, item.width, item.height, rotation, this.floorData);
    this.updatePlanItem(id, { ...fromCenter(s.x, s.y, item.width, item.height), rotation });
  }

  getZoomLevel() {
    return this.zoomLevel;
  }
  setZoomLevel(level) {
    this.zoomTo(level);
  }
  /** Zoom keeping `point` (screen px inside the canvas, default: its center) fixed. */
  zoomTo(level, point) {
    this.autoFit = false;
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, level));
    const p = point ?? { x: this.viewSize.width / 2, y: this.viewSize.height / 2 };
    const old = this.zoomLevel;
    const world = { x: (p.x - this.stagePos.x) / old, y: (p.y - this.stagePos.y) / old };
    this.zoomLevel = next;
    this.stagePos = { x: p.x - world.x * next, y: p.y - world.y * next };
  }
  setStagePos(pos) {
    this.autoFit = false;
    this.stagePos = { x: pos.x, y: pos.y };
  }
  setViewSize(size) {
    this.viewSize = size;
  }
  toggleMiniMap() {
    this.showMiniMap = !this.showMiniMap;
  }
  /** Pan so grid point (x, y) is in the middle of the view (mini map). */
  centerOn(x, y) {
    const s = this.zoomLevel * GRID_UNIT_SIZE;
    this.setStagePos({ x: this.viewSize.width / 2 - x * s, y: this.viewSize.height / 2 - y * s });
  }
  /** Pan to the plan item if any part of it is outside the view (picked from the items list). */
  revealItem(id) {
    const item = this.planItems.find(i => i.id === id);
    if (!item || !this.viewSize.width) return;
    const s = this.zoomLevel * GRID_UNIT_SIZE;
    const c = center(item);
    const h = halfExtents(item.width, item.height, item.rotation);
    const left = (c.x - h.x) * s + this.stagePos.x;
    const top = (c.y - h.y) * s + this.stagePos.y;
    const right = (c.x + h.x) * s + this.stagePos.x;
    const bottom = (c.y + h.y) * s + this.stagePos.y;
    if (left < 0 || top < 0 || right > this.viewSize.width || bottom > this.viewSize.height) {
      this.centerOn(c.x, c.y);
    }
  }
  /** Scale and center so the whole floor is visible. `unit` = px per grid unit. */
  fitFloor(unit) {
    const fit = this.fitScale(unit);
    if (fit === null) return;
    const { width, height } = this.viewSize;
    const w = this.floorData.width * unit;
    const h = this.floorData.height * unit;
    const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, fit));
    this.autoFit = true;
    this.zoomLevel = scale;
    this.stagePos = { x: (width - w * scale) / 2, y: (height - h * scale) / 2 };
  }
}

