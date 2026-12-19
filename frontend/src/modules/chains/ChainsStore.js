import { makeAutoObservable } from 'mobx';
import Api from '../../shared/api.js';
import Loader from '../../state/Loader.js';

export const NO_SECTOR = 'No type';

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const byName = (a, b) => collator.compare(a, b);

// Default: by type, then name; chains with no type go last.
export const SORTS = {
  sector: {
    label: 'Type, then name',
    compare: (a, b) => (!a.sectorId - !b.sectorId) || byName(a.sectorName, b.sectorName) || byName(a.name, b.name),
  },
  name: { label: 'Name', compare: (a, b) => byName(a.name, b.name) },
};
const DEFAULT_SORT = 'sector';

/**
 * Chains module state (`rootStore.chains`): the chain list, the page's filters/sort/view and the open dialog.
 * Kept while the admin moves to another page, so coming back shows the same list and filters.
 */
export default class ChainsStore {
  view = 'cards'; // 'cards' | 'table'
  query = '';
  sectorIds = []; // type filter; empty = all types
  sortBy = DEFAULT_SORT;
  editing = null; // { chain: null (add) | chain } while the add/edit popup is open
  deleting = null; // the chain whose delete is being confirmed

  constructor(root) {
    this.root = root;
    this.loader = new Loader(async (signal) => {
      const [chains] = await Promise.all([Api.getChains(signal), root.metadata.loadRetailSectors()]);
      return chains;
    });
    makeAutoObservable(this, { root: false, loader: false }, { autoBind: true });
  }

  /** Load (again) the chains; the old list stays shown meanwhile. */
  load() {
    return this.loader.load();
  }

  get error() {
    return this.loader.error;
  }

  /** Chains with `sectorName`; null until loaded. */
  get rows() {
    const names = this.root.metadata.sectorNames;
    return this.loader.data?.map((c) => ({ ...c, sectorName: (c.sectorId && names.get(c.sectorId)) || NO_SECTOR })) ?? null;
  }

  /** Retail sectors, each with its number of chains (`chainCount`). */
  get sectors() {
    const counts = new Map();
    for (const c of this.loader.data ?? []) counts.set(c.sectorId, (counts.get(c.sectorId) ?? 0) + 1);
    return (this.root.metadata.retailSectors ?? []).map((t) => ({ ...t, chainCount: counts.get(t.id) ?? 0 }));
  }

  get filtered() {
    return Boolean(this.query || this.sectorIds.length);
  }

  /** The rows after the toolbar's filters, in its sort order. */
  get shownRows() {
    const q = this.query.trim().toLocaleLowerCase();
    return (this.rows ?? [])
      .filter((c) => !q || c.name.toLocaleLowerCase().includes(q))
      .filter((c) => this.sectorIds.length === 0 || this.sectorIds.includes(c.sectorId))
      .sort(SORTS[this.sortBy].compare);
  }

  setView(view) { this.view = view; }
  setQuery(query) { this.query = query; }
  setSectorIds(ids) { this.sectorIds = ids; }
  setSortBy(sortBy) { this.sortBy = sortBy; }
  clearFilters() { this.query = ''; this.sectorIds = []; }

  openAdd() { this.editing = { chain: null }; }
  openEdit(chain) { this.editing = { chain }; }
  openDelete(chain) { this.deleting = chain; }
  closeDialogs() { this.editing = null; this.deleting = null; }

  /** Create (add popup) or update (edit popup) a chain, then close the popup and reload. Throws on failure. */
  *saveChain(values) {
    const chain = this.editing?.chain;
    const saved = chain ? yield Api.updateChain(chain.id, values) : yield Api.createChain(values);
    this.closeDialogs();
    this.load();
    return saved;
  }

  /** Delete a chain (its stores are kept, without a chain), then close the popup and reload. Throws on failure. */
  *deleteChain(chain) {
    yield Api.deleteChain(chain.id);
    this.closeDialogs();
    this.load();
  }
}
