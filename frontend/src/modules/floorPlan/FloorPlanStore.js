import { makeAutoObservable, runInAction } from 'mobx';
import i18n from '../../i18n';
import Loader from '../../state/Loader.js';
import CatalogTreeStore from '../categories/CatalogTreeStore.js';
import { locate } from '../floorEditor/viewer.js';

/**
 * Floor plan page of the end user app (`rootStore.floorPlan`): a published store's floor plan, read-only, and the
 * category or product the user looks for on it. The plan, its viewport and what is highlighted are in
 * `rootStore.floorEditor` (read-only there).
 */
export default class FloorPlanStore {
  storeId = null;
  /** The store type's tree to pick from; null = not loaded yet, or the store has no type. */
  tree = null;
  isPickerOpen = false;
  /** Aborts the loading of another floor by show(). */
  floorCtrl = null;

  constructor(root) {
    this.root = root;
    this.loader = new Loader(async (signal) => {
      const { floorEditor } = root;
      await floorEditor.open(this.storeId, signal);
      if (floorEditor.storeInfo?.provisionStatus !== 'published') throw new Error(i18n.t('floorPlan.notPublished'));
      runInAction(() => { this.tree = floorEditor.sectorId ? new CatalogTreeStore(floorEditor.sectorId) : null; });
      return true;
    });
    makeAutoObservable(this, { root: false, loader: false, floorCtrl: false }, { autoBind: true });
  }

  /** The store's plan is loaded and may be shown. */
  get ready() { return Boolean(this.loader.data); }

  /** Its name for the header; null until loaded. */
  get storeName() { return this.ready ? this.root.floorEditor.storeInfo.name : null; }

  open(storeId) {
    this.close();
    this.storeId = storeId;
    this.loader.load();
  }

  /** Leave the page: stop what is loading and forget the search. */
  close() {
    this.loader.reset();
    this.tree?.dispose();
    this.tree = null;
    this.isPickerOpen = false;
    this.floorCtrl?.abort();
    this.root.floorEditor.setFinding(null);
    this.root.itemChat.reset(); // it is about this store
  }

  setPickerOpen(open) {
    this.isPickerOpen = open;
    if (open && !this.tree.roots.data) this.tree.roots.load();
  }

  /**
   * Those of the categories / products (`type`) in the categories `above` that can be highlighted on the shown floor.
   * hitsOnly = also leave out a search result's categories that are there only for hits that are not on the floor.
   */
  onFloor(type, nodes, above, hitsOnly = false) {
    const { spotIndex } = this.root.floorEditor;
    const hasHit = (node) => {
      if (node.match !== false) return true; // found by its name, or not from a search
      const inside = [...above, node];
      return this.onFloor('category', node.children, inside, true).length > 0
        || this.onFloor('product', node.productHits, inside).length > 0;
    };
    return nodes.filter((node) => locate(spotIndex, { type, id: node.id, above }) && (!hitsOnly || hasHit(node)));
  }

  /** The user picked a category or product: { type, id, name, above } (see floorEditor/model/locate.js). */
  select(target) {
    this.isPickerOpen = false;
    this.floorCtrl?.abort();
    this.root.floorEditor.setFinding(target);
  }

  /**
   * Highlight what the AI chat found (see askItemChat): a target as in select(), with the `places` where it is. If none is on
   * the shown floor, the floor of the first is loaded.
   */
  *show(finding) {
    this.select(finding);
    const { floorEditor } = this.root;
    if (finding.places.some((p) => p.floor.id === floorEditor.floorData.id)) return;
    const ctrl = new AbortController();
    this.floorCtrl = ctrl;
    try {
      yield floorEditor.loadStoreFloor(this.storeId, finding.places[0].floor.id, ctrl.signal);
      floorEditor.setFinding(finding); // again, to bring it into view on this floor
    } catch (e) {
      if (!ctrl.signal.aborted) console.error('API error:', e); // the page says "Not on this floor"
    }
  }

  clear() { this.root.floorEditor.setFinding(null); }

  /**
   * Where the picked one is, in words: { via, places } (via = name of the category found instead of it, or null);
   * null = it isn't on the shown floor.
   */
  get result() {
    const { found, planItems, floorItemTypes } = this.root.floorEditor;
    if (!found) return null;
    const places = planItems.filter((i) => found.spots.has(i.id)).map((item) => {
      const name = item.name || floorItemTypes[item.type]?.name || i18n.t('floorPlan.unnamedItem');
      const ids = found.spots.get(item.id);
      const parts = item.partitions.length > 1 ? item.partitions.filter((p) => ids.has(p.id)) : [];
      const partNames = parts.length < item.partitions.length ? parts.map((p) => p.name).filter(Boolean).join(', ') : '';
      return { id: item.id, name: partNames ? `${name} (${partNames})` : name };
    });
    return { via: found.via?.name ?? null, places };
  }
}
