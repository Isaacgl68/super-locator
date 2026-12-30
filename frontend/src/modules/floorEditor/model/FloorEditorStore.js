import { makeObservable, observable, action, computed, runInAction } from 'mobx';
import { center, fromApiPlanItem, fromCenter, halfExtents, normalizeAngle, snapCenter } from './geometry';
import { indexSpots, locate } from './locate';
import i18n from '../../../i18n';
import { getStore, saveFloorPlan } from '../../../shared/api.js';
import { GRID_UNIT_SIZE } from './constants';

// Plan items and partitions added in the editor get a temporary id until the floor is saved.
const NEW_ID_PREFIX = 'new-';
let newIdCounter = 0;
const newId = () => `${NEW_ID_PREFIX}${++newIdCounter}`;
const isNew = (id) => String(id).startsWith(NEW_ID_PREFIX);

/** A new partition (relative width 1). */
const newPartition = (name) => ({ id: newId(), name, width: 1, categoryIds: [], productIds: [] });
/** Partitions in list order, with `order` = position (1, 2, ...). */
const numbered = (partitions) => partitions.map((p, i) => ({ ...p, order: i + 1 }));

/** The floor + plan items as they would be saved (also used for dirty checks). */
function planPayload(floor, planItems) {
  return {
    name: floor?.name,
    width: floor?.width,
    height: floor?.height,
    planItems: planItems.map(({ id, type, name, x, y, width, height, rotation, partitions }) => ({
      ...(isNew(id) ? {} : { id }),
      type, name: name ?? '', x, y, width, height, rotation,
      partitions: (partitions ?? []).map((p) => ({
        ...(isNew(p.id) ? {} : { id: p.id }),
        name: p.name ?? '',
        width: p.width,
        categoryIds: p.categoryIds ?? [],
        productIds: p.productIds ?? [],
      })),
    })),
  };
}

/** The rectangle around plan items, and points if any, in grid units. */
function boundsOf(items, points = []) {
  const boxes = items.map((item) => {
    const c = center(item);
    const h = halfExtents(item.width, item.height, item.rotation);
    return { left: c.x - h.x, top: c.y - h.y, right: c.x + h.x, bottom: c.y + h.y };
  }).concat(points.map(({ x, y }) => ({ left: x, top: y, right: x, bottom: y })));
  return {
    left: Math.min(...boxes.map(b => b.left)),
    top: Math.min(...boxes.map(b => b.top)),
    right: Math.max(...boxes.map(b => b.right)),
    bottom: Math.max(...boxes.map(b => b.bottom)),
  };
}

// Zoom range, as the on-screen size of one grid square (1 unit). At 16px small
// items stay easy to grab (their handles don't cover them); a big floor may not
// fit whole at the lowest zoom and is panned (not when read-only, see minZoom).
export const MIN_SQUARE_PX = 16;
export const MAX_SQUARE_PX = 100;
export const MIN_ZOOM = MIN_SQUARE_PX / GRID_UNIT_SIZE; // 0.32
export const MAX_ZOOM = MAX_SQUARE_PX / GRID_UNIT_SIZE; // 2
// Zooming to what was found: names are readable at this zoom, and what is around it still shows.
const FOUND_ZOOM = 0.6;
const FOUND_MARGIN_PX = 56; // around it, clear of the buttons and the label over the canvas

/**
 * Floor editor module state (`rootStore.floorEditor`): the store being edited, its floors, the shown floor's
 * plan items, selection, viewport and save state. Floor item types come from `rootStore.metadata`.
 * The end user app has one too, with `readOnly`: it shows the floor and highlights what the user looks for.
 */
export default class FloorEditorStore {

  // The store being edited and all its floors ({ id, name, width, height }, in order).
  // The demo has one floor per store, but the API and DB allow several.
  storeId = null;
  // The store itself (name, provisionStatus...), as loaded.
  storeInfo = null;
  // The store's retail sector (its own, else its chain's; null = none): partitions hold categories and products of it.
  sectorId = null;
  // Names of the categories and products in the partitions, by id (with the categories above them); not the whole
  // sector's: the picker loads those level by level. Replaced, not changed.
  catalog = { categories: new Map(), products: new Map() };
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
  // What autoFit fits: what was found (when it is on the floor) instead of the whole floor.
  fitsFound = false;
  // The 2D canvas, when it is opened next, keeps the user's zoom and position (back from a walk in 3D). Not observable.
  keepsView = false;
  showMiniMap = true;
  // Item under the mouse or tapped, for the tooltip: { id, x, y, now } (x/y = px inside the canvas; now = without delay).
  hover = null;
  // Last saved/loaded floor plan (JSON of planPayload), to know if there are unsaved changes.
  savedPlan = null;
  // The category, product or item being looked for on the floor ({ type, id, name, above }, see locate.js); null = none.
  finding = null;
  // Gives points ({ x, y }) to show together with what was found: the way to it (set by modules/walk; not observable).
  alsoInView = () => [];
  // While true the floor plan is read-only: user edits are ignored (see editable).
  saving = false;

  constructor(root, { readOnly = false } = {}) {
    this.root = root;
    this.readOnly = readOnly;
    makeObservable(this, {
      storeId: observable,
      storeInfo: observable.ref,
      sectorId: observable,
      catalog: observable.ref,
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
      fitsFound: observable,
      minZoom: computed,
      fitView: action,
      zoomToItems: action,
      showMiniMap: observable,
      toggleMiniMap: action,
      centerOn: action,
      revealItems: action,
      finding: observable.ref,
      setFinding: action,
      spotIndex: computed,
      found: computed,
      selectedItem: computed,
      setSelectedItem: action,
      setPlanItems: action,
      setPlanItem: action,
      updatePlanItem: action,
      rotatePlanItem: action,
      addPartition: action,
      updatePartition: action,
      setPartitionContents: action,
      removePartition: action,
      movePartition: action,
      reorderPartition: action,
      setFloorData: action,
      setZoomLevel: action,
      zoomTo: action,
      pinch: action,
      setStagePos: action,
      setViewSize: action,
      fitFloor: action,
      fitWhole: action,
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

  /** User edits to the floor / plan items are allowed (not while saving, never when read-only). */
  get editable() {
    return !this.readOnly && !this.saving;
  }

  /** Scale that fits the whole floor in the view (with a margin), or null. */
  fitScale() {
    const unit = GRID_UNIT_SIZE;
    const { width, height } = this.viewSize;
    if (!this.floorData?.width || !this.floorData?.height || !width || !height) return null;
    return Math.min(width / (this.floorData.width * unit), height / (this.floorData.height * unit)) * 0.95;
  }

  /** Lowest zoom. Read-only there is nothing to grab, so a big floor may get as small as needed to be seen whole. */
  get minZoom() {
    return this.readOnly ? Math.min(MIN_ZOOM, this.fitScale() ?? MIN_ZOOM) : MIN_ZOOM;
  }

  get isDirty() {
    return this.savedPlan !== null
      && JSON.stringify(planPayload(this.floorData, this.planItems)) !== this.savedPlan;
  }

  /** Floors for the floor select; the shown floor with its edited (unsaved) name. */
  get floorOptions() {
    return this.floors.map((f) => ({
      id: f.id,
      name: (f.id === this.floorData?.id ? this.floorData.name : f.name) || i18n.t('floorView.unnamedFloor'),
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
    const mapOf = (list) => new Map((list ?? []).map((x) => [x.id, x]));
    runInAction(() => {
      this.storeId = String(storeId);
      this.storeInfo = data.store ?? null;
      this.sectorId = data.store?.effectiveSectorId ?? null;
      this.catalog = { categories: mapOf(data.catalog?.categories), products: mapOf(data.catalog?.products) };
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
      id: newId(),
      name: '',
      type,
      ...fromCenter(s.x, s.y, width, height),
      rotation: 0,
      partitions: numbered([newPartition('Partition 1')]),
    };
    this.planItems = [...this.planItems, item];
    this.selectedItemId = item.id;
  }

  /** Save the floor and its plan items to the backend. Throws on failure. */
  async saveFloor() {
    if (!this.editable || !this.floorData?.id) return;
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

  /** Where the categories and products are on the shown floor. */
  get spotIndex() {
    return indexSpots(this.planItems, this.catalog);
  }

  /** Where `finding` is, to highlight it: { spots, via } (see locate.js); null = nothing to highlight. */
  get found() {
    return this.finding && locate(this.spotIndex, this.finding);
  }

  /** Look for a category or product and zoom to where it is; null = stop, and show the whole floor again. */
  setFinding(finding) {
    this.finding = finding;
    this.fitsFound = Boolean(finding);
    this.fitView();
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

  // ---- partitions: side by side along the item's width, in list order; width is relative ----

  /** Replace a plan item's partitions (renumbering `order`). */
  setPartitions(itemId, fn) {
    const item = this.planItems.find(i => i.id === itemId);
    if (!item) return;
    this.updatePlanItem(itemId, { partitions: numbered(fn(item.partitions ?? [])) });
  }
  /** Add a partition at the end, named after its position. */
  addPartition(itemId) {
    this.setPartitions(itemId, (parts) => [...parts, newPartition(`Partition ${parts.length + 1}`)]);
  }
  updatePartition(itemId, partitionId, patch) {
    this.setPartitions(itemId, (parts) => parts.map(p => (p.id === partitionId ? { ...p, ...patch } : p)));
  }
  /** Set the categories and products a partition holds; `catalog` = the store's `catalog` with the new ones' names. */
  setPartitionContents(itemId, partitionId, { categoryIds, productIds }, catalog) {
    if (!this.editable) return;
    this.catalog = catalog;
    this.updatePartition(itemId, partitionId, { categoryIds, productIds });
  }
  /** Remove a partition; the last one stays (every plan item has at least one). */
  removePartition(itemId, partitionId) {
    this.setPartitions(itemId, (parts) => (parts.length > 1 ? parts.filter(p => p.id !== partitionId) : parts));
  }
  /** Move a partition `delta` places (-1 = up / left, 1 = down / right): keyboard reordering. */
  movePartition(itemId, partitionId, delta) {
    const parts = this.planItems.find(i => i.id === itemId)?.partitions ?? [];
    const from = parts.findIndex(p => p.id === partitionId);
    if (from >= 0) this.reorderPartition(itemId, partitionId, from + delta);
  }
  /** Move a partition to position `toIndex` (0-based, in the list without it): drag and drop. */
  reorderPartition(itemId, partitionId, toIndex) {
    this.setPartitions(itemId, (parts) => {
      const from = parts.findIndex(p => p.id === partitionId);
      if (from < 0 || toIndex < 0 || toIndex >= parts.length || toIndex === from) return parts;
      const next = parts.filter(p => p.id !== partitionId);
      next.splice(toIndex, 0, parts[from]);
      return next;
    });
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
    this.hover = null;
    const next = Math.min(MAX_ZOOM, Math.max(this.minZoom, level));
    const p = point ?? { x: this.viewSize.width / 2, y: this.viewSize.height / 2 };
    const old = this.zoomLevel;
    const world = { x: (p.x - this.stagePos.x) / old, y: (p.y - this.stagePos.y) / old };
    this.zoomLevel = next;
    this.stagePos = { x: p.x - world.x * next, y: p.y - world.y * next };
  }
  /** Two-finger zoom and pan, from one touch event to the next: { x, y, distance } = middle of the fingers, px between them. */
  pinch(from, to) {
    this.setStagePos({ x: this.stagePos.x + to.x - from.x, y: this.stagePos.y + to.y - from.y });
    if (from.distance && to.distance) this.zoomTo(this.zoomLevel * to.distance / from.distance, to);
  }
  setStagePos(pos) {
    this.autoFit = false;
    this.hover = null;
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
  /**
   * Pan to the plan items if any part of them is outside the view: to the middle of them all, or to the first one when
   * they don't fit in the view together.
   */
  revealItems(ids) {
    const items = this.planItems.filter(i => ids.includes(i.id));
    if (!items.length || !this.viewSize.width) return;
    const { left, top, right, bottom } = boundsOf(items);
    const s = this.zoomLevel * GRID_UNIT_SIZE;
    const { x, y } = this.stagePos;
    const { width, height } = this.viewSize;
    if (left * s + x >= 0 && top * s + y >= 0 && right * s + x <= width && bottom * s + y <= height) return;
    if ((right - left) * s <= width && (bottom - top) * s <= height) {
      this.centerOn((left + right) / 2, (top + bottom) / 2);
    } else {
      const c = center(items[0]);
      this.centerOn(c.x, c.y);
    }
  }
  /** Zoom so the plan items (and points) are all in view, in the middle: to the rectangle around them, but not closer than FOUND_ZOOM. */
  zoomToItems(ids, points) {
    const items = this.planItems.filter(i => ids.includes(i.id));
    const { width, height } = this.viewSize;
    if (!items.length || !width || !height) return;
    const { left, top, right, bottom } = boundsOf(items, points);
    const room = (size) => Math.max(size - 2 * FOUND_MARGIN_PX, size / 2);
    const fit = Math.min(room(width) / (right - left), room(height) / (bottom - top)) / GRID_UNIT_SIZE;
    this.zoomLevel = Math.max(this.minZoom, Math.min(FOUND_ZOOM, fit));
    this.centerOn((left + right) / 2, (top + bottom) / 2);
    this.autoFit = true;
  }
  /** Fit what autoFit is for: what was found, else the whole floor. */
  fitView() {
    if (this.fitsFound && this.found) this.zoomToItems([...this.found.spots.keys()], this.alsoInView());
    else this.fitWhole();
  }
  /** Show the whole floor (the Fit button), also when something is highlighted. */
  fitFloor() {
    this.fitsFound = false;
    this.fitWhole();
  }
  /** Scale and center so the whole floor is visible. */
  fitWhole() {
    const unit = GRID_UNIT_SIZE;
    const fit = this.fitScale();
    if (fit === null) return;
    const { width, height } = this.viewSize;
    const w = this.floorData.width * unit;
    const h = this.floorData.height * unit;
    const scale = Math.min(MAX_ZOOM, Math.max(this.minZoom, fit));
    this.autoFit = true;
    this.hover = null;
    this.zoomLevel = scale;
    this.stagePos = { x: (width - w * scale) / 2, y: (height - h * scale) / 2 };
  }
}

