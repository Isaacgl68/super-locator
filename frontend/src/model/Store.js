import { makeObservable, observable, action, computed } from 'mobx';
import { center, fromApiPlanItem, fromCenter, normalizeAngle, snapCenter } from './geometry';

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 4;

class Store {

  floorData
  planItems = [];
  floorItemTypes = {};
  selectedItemId = null;
  // Viewport of the floor canvas: scale + stage offset (screen px) + visible size.
  zoomLevel = 1;
  stagePos = { x: 0, y: 0 };
  viewSize = { width: 0, height: 0 };
  // Re-fit the floor when the panel resizes, until the user zooms or pans.
  autoFit = true;
  // Item under the mouse, for the tooltip: { id, x, y } (x/y = px inside the canvas).
  hover = null;

  constructor() {
    makeObservable(this, {
      floorData: observable,
      planItems: observable,
      floorItemTypes: observable,
      selectedItemId: observable,
      zoomLevel: observable,
      stagePos: observable,
      viewSize: observable,
      autoFit: observable,
      selectedItem: computed,
      setSelectedItem: action,
      setPlanItems: action,
      setPlanItem: action,
      updatePlanItem: action,
      rotatePlanItem: action,
      setFloorData: action,
      setFloorItemTypes: action,
      setZoomLevel: action,
      zoomTo: action,
      setStagePos: action,
      setViewSize: action,
      fitFloor: action,
      hover: observable.ref,
      setHover: action,
    });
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
    this.floorData = data;
  }
  setFloorItemTypes(types) {
    // API returns an array; keep a map by id.
    this.floorItemTypes = Array.isArray(types)
      ? Object.fromEntries(types.map(t => [t.id, t]))
      : (types ?? {});
  }
  setSelectedItem(item) {
    this.selectedItemId = item?.id ?? null;
  }
  /** Items from the API: `rotation` (boolean) is converted to degrees. */
  setPlanItems(items) {
    this.planItems = (items ?? []).map(fromApiPlanItem);
  }
  setPlanItem(item) {
    this.planItems = this.planItems.map(i => i.id === item.id ? item : i);
  }
  updatePlanItem(id, patch) {
    this.planItems = this.planItems.map(i => i.id === id ? { ...i, ...patch } : i);
  }

  /** Rotate around the item's center, then snap/keep it inside the floor. */
  rotatePlanItem(id, degrees) {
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
  /** Scale and center so the whole floor is visible. `unit` = px per grid unit. */
  fitFloor(unit) {
    const { width, height } = this.viewSize;
    if (!this.floorData?.width || !width || !height) return;
    const w = this.floorData.width * unit;
    const h = this.floorData.height * unit;
    const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(width / w, height / h) * 0.95));
    this.autoFit = true;
    this.zoomLevel = scale;
    this.stagePos = { x: (width - w * scale) / 2, y: (height - h * scale) / 2 };
  }
}

// Create a singleton instance
const store = new Store();

export default store;
