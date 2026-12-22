import { makeAutoObservable } from 'mobx';
import Api from '../../shared/api.js';
import Loader from '../../state/Loader.js';
import { PROVISION_STATUSES } from './provisionStatus.js';

// Filter value for stores without a chain / type / city (not a real id).
export const NONE = '\u0000none';
const NO_CHAIN = 'Independent'; // the stores without a chain (their group, filter option, card text)
const NO_TYPE = 'No type';
const NO_CITY = 'No city';

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const byName = (a, b) => collator.compare(a, b);
// Rows missing the key (chainId, effectiveSectorId, city) go last.
const missingLast = (key) => (a, b) => !a[key] - !b[key];

export const SORTS = {
  chain: {
    label: 'Chain, then name',
    compare: (a, b) => missingLast('chainId')(a, b) || byName(a.chainName, b.chainName) || byName(a.name, b.name),
  },
  name: { label: 'Name', compare: (a, b) => byName(a.name, b.name) },
  city: {
    label: 'City, then name',
    compare: (a, b) => missingLast('city')(a, b) || byName(a.city ?? '', b.city ?? '') || byName(a.name, b.name),
  },
  type: {
    label: 'Type, then name',
    compare: (a, b) => missingLast('effectiveSectorId')(a, b) || byName(a.sectorName, b.sectorName) || byName(a.name, b.name),
  },
  id: { label: 'Store #', compare: (a, b) => byName(a.id, b.id) },
};
const DEFAULT_SORT = 'chain';

// "Dizengoff St 50, Dizengoff Center, Gate 3, Tel Aviv-Yafo" (empty parts skipped)
const addressOf = (s) => [s.address1, s.address2, s.city].filter(Boolean).join(', ');

// Filter options: [{ value, label, count }] sorted by label, the "none" option last.
const optionsOf = (rows, valueOf, labelOf, noneLabel) => {
  const map = new Map();
  for (const r of rows) {
    const value = valueOf(r) || NONE;
    const o = map.get(value) ?? { value, label: value === NONE ? noneLabel : labelOf(r), count: 0 };
    o.count += 1;
    map.set(value, o);
  }
  return [...map.values()].sort((a, b) => (a.value === NONE) - (b.value === NONE) || byName(a.label, b.label));
};

const inFilter = (selected, value) => selected.length === 0 || selected.includes(value || NONE);

/**
 * Stores module state (`rootStore.stores`): the store list (+ the chains, for names and the dialog), the
 * page's filters/sort/view and the open dialog. Kept while the admin moves to another page.
 */
export default class StoresStore {
  view = 'cards'; // 'cards' | 'table' (grouped by chain)
  query = '';
  chainIds = []; // filters (NONE = without one); empty = all
  sectorIds = [];
  cities = [];
  statuses = []; // provision statuses
  sortBy = DEFAULT_SORT;
  editing = null; // { store: null (add) | store } while the add/edit popup is open
  deleting = null; // the store whose delete is being confirmed

  constructor(root) {
    this.root = root;
    this.loader = new Loader(async (signal) => {
      const [stores, chains] = await Promise.all([
        Api.getStores(signal),
        Api.getChains(signal),
        root.metadata.loadRetailSectors(),
      ]);
      return { stores, chains };
    });
    makeAutoObservable(this, { root: false, loader: false }, { autoBind: true });
  }

  /** Load (again) the stores and chains; the old list stays shown meanwhile. */
  load() {
    return this.loader.load();
  }

  get error() {
    return this.loader.error;
  }

  /** Chains sorted by name (for the dialog). */
  get chains() {
    return [...(this.loader.data?.chains ?? [])].sort((a, b) => byName(a.name, b.name));
  }

  get sectors() {
    return this.root.metadata.retailSectors ?? [];
  }

  /** Stores with `chainName`, `sectorName` (effective type) and `address`; null until loaded. */
  get rows() {
    const data = this.loader.data;
    if (!data) return null;
    const chainNames = new Map(data.chains.map((c) => [c.id, c.name]));
    const sectorNames = this.root.metadata.sectorNames;
    return data.stores.map((s) => ({
      ...s,
      chainName: (s.chainId && chainNames.get(s.chainId)) || NO_CHAIN,
      sectorName: (s.effectiveSectorId && sectorNames.get(s.effectiveSectorId)) || NO_TYPE,
      address: addressOf(s),
    }));
  }

  get chainOptions() { return optionsOf(this.rows ?? [], (s) => s.chainId, (s) => s.chainName, NO_CHAIN); }
  get sectorOptions() { return optionsOf(this.rows ?? [], (s) => s.effectiveSectorId, (s) => s.sectorName, NO_TYPE); }
  get cityOptions() { return optionsOf(this.rows ?? [], (s) => s.city, (s) => s.city, NO_CITY); }

  /** All provision statuses in workflow order (also those no store has). */
  get statusOptions() {
    const rows = this.rows ?? [];
    return PROVISION_STATUSES.map((o) => ({ ...o, count: rows.filter((s) => s.provisionStatus === o.value).length }));
  }

  get filtered() {
    return Boolean(
      this.query || this.chainIds.length || this.sectorIds.length || this.cities.length || this.statuses.length,
    );
  }

  /** The rows after the toolbar's filters, in its sort order. */
  get shownRows() {
    const q = this.query.trim().toLocaleLowerCase();
    return (this.rows ?? [])
      .filter((s) => !q || `${s.name}\n${s.address}\n${s.id}`.toLocaleLowerCase().includes(q))
      .filter((s) => inFilter(this.chainIds, s.chainId))
      .filter((s) => inFilter(this.sectorIds, s.effectiveSectorId))
      .filter((s) => inFilter(this.cities, s.city))
      .filter((s) => inFilter(this.statuses, s.provisionStatus))
      .sort(SORTS[this.sortBy].compare);
  }

  setView(view) { this.view = view; }
  setQuery(query) { this.query = query; }
  setChainIds(ids) { this.chainIds = ids; }
  setSectorIds(ids) { this.sectorIds = ids; }
  setCities(cities) { this.cities = cities; }
  setStatuses(statuses) { this.statuses = statuses; }
  setSortBy(sortBy) { this.sortBy = sortBy; }
  clearFilters() {
    this.query = '';
    this.chainIds = [];
    this.sectorIds = [];
    this.cities = [];
    this.statuses = [];
  }

  openAdd() { this.editing = { store: null }; }
  openEdit(store) { this.editing = { store }; }
  openDelete(store) { this.deleting = store; }
  closeDialogs() { this.editing = null; this.deleting = null; }

  /** Create (add popup) or update (edit popup) a store, then close the popup and reload. Throws on failure. */
  *saveStore(values) {
    const store = this.editing?.store;
    const saved = store ? yield Api.updateStore(store.id, values) : yield Api.createStore(values);
    this.closeDialogs();
    this.load();
    return saved;
  }

  /** Delete a store with its floors and plans, then close the popup and reload. Throws on failure. */
  *deleteStore(store) {
    yield Api.deleteStore(store.id);
    this.closeDialogs();
    this.load();
  }
}
