import { makeObservable, observable, computed, runInAction } from 'mobx';
import Api from '../shared/api.js';

/**
 * Reference data shared by the modules, loaded once per page load (each load* call after the first returns
 * the same promise; a failed load is tried again on the next call).
 */
export default class MetadataStore {
  /** Retail sectors ("store types"): { id, name }[]; null until loaded. */
  retailSectors = null;
  /** Floor item types (shelf, fridge...) by id. */
  floorItemTypes = {};
  pending = new Map();

  constructor() {
    makeObservable(this, {
      retailSectors: observable.ref,
      floorItemTypes: observable.ref,
      sectorNames: computed,
    });
  }

  /** Sector id → name. */
  get sectorNames() {
    return new Map((this.retailSectors ?? []).map((t) => [t.id, t.name]));
  }

  /** @returns {Promise<{ id: string, name: string }[]>} */
  loadRetailSectors() {
    return this.once('retailSectors', () => Api.getRetailSectors(), (sectors) => { this.retailSectors = sectors; });
  }

  loadFloorItemTypes() {
    return this.once('floorItemTypes', () => Api.getFloorItemTypes(), (types) => {
      this.floorItemTypes = Object.fromEntries((types ?? []).map((t) => [t.id, t]));
    });
  }

  // Not aborted with a page's signal: another page may be waiting on the same request.
  once(key, fetch, apply) {
    if (!this.pending.has(key)) {
      const promise = fetch()
        .then((data) => { runInAction(() => apply(data)); return data; })
        .catch((e) => { this.pending.delete(key); throw e; });
      this.pending.set(key, promise);
    }
    return this.pending.get(key);
  }
}
