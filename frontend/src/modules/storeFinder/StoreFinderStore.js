import { makeAutoObservable } from 'mobx';
import i18n from '../../i18n';
import Api from '../../shared/api.js';
import Loader from '../../state/Loader.js';
import FilterStore from './FilterStore.js';

const LARGE_LIST = 25; // more stores than this: suggest to narrow the search (as the backend's ai/storeAgent/results.js)

/**
 * Store finder state (`rootStore.storeFinder`): the three selects, the text and the stores of the last "Find".
 * All filtering is done by the server.
 */
export default class StoreFinderStore {
  isOpen = false; // the popup with the search fields (StoreSearchPanel.jsx)
  text = ''; // words of the store's name or address

  // Filter changes that need the server run one after the other; `find` waits for them.
  queue = Promise.resolve();

  constructor(root) {
    this.root = root;
    this.sector = new FilterStore((q, signal) => Api.searchRetailSectors({ q }, signal));
    this.chain = new FilterStore((q, signal) => Api.searchChains({ q, sectorId: this.sector.selected?.id }, signal));
    this.city = new FilterStore(async (q, signal) => {
      const cities = await Api.searchCities({ q, sectorId: this.sector.selected?.id, chainId: this.chain.selected?.id }, signal);
      return cities.map((name) => ({ id: name, name }));
    });
    // Each filter narrows the options of the ones after it.
    this.filters = [this.sector, this.chain, this.city];
    this.loader = new Loader(async (signal) => {
      const [stores] = await Promise.all([
        Api.findStores({
          q: this.text.trim(),
          sectorId: this.sector.selected?.id, chainId: this.chain.selected?.id, city: this.city.selected?.id,
        }, signal),
        root.metadata.loadRetailSectors(), // for the type names
      ]);
      return stores;
    });
    makeAutoObservable(this, {
      root: false, queue: false, sector: false, chain: false, city: false, filters: false, loader: false,
    }, { autoBind: true });
  }

  /** At least one filter is needed. */
  get canFind() {
    return Boolean(this.text.trim()) || this.filters.some((f) => f.filled);
  }

  /** Stores of the last search, with `sectorName` and `address`; null before the first one. */
  get stores() {
    const { sectorNames } = this.root.metadata;
    return this.loader.data?.map((s) => ({
      ...s,
      sectorName: sectorNames.get(s.effectiveSectorId),
      address: [s.address1, s.address2, s.city].filter(Boolean).join(', '),
    })) ?? null;
  }

  /** For a long list of stores: how to narrow it, by the selects that are still empty; else null. */
  get narrowHint() {
    if (!(this.loader.data?.length > LARGE_LIST)) return null;
    const empty = [[this.city, 'storeFinder.aCity'], [this.chain, 'storeFinder.aChain'], [this.sector, 'storeFinder.aType']]
      .filter(([f]) => !f.filled).map(([, key]) => i18n.t(key));
    return empty.length ? i18n.t('storeFinder.narrowSelect', { filters: empty }) : i18n.t('storeFinder.narrowText');
  }

  open() { this.isOpen = true; }

  close() { this.isOpen = false; }

  setText(text) { this.text = text; }

  /** The user picked an option (null = cleared the filter). */
  select(filter, option) {
    filter.select(option);
    this.enqueue(() => this.refreshAfter(filter));
  }

  /** The user left the field: text that is not an option is cleared. */
  leave(filter) {
    if (filter.text === null) return;
    this.enqueue(async () => {
      const before = filter.selected;
      await filter.commitText();
      if (filter.selected?.id !== before?.id) await this.refreshAfter(filter);
    });
  }

  /**
   * Set all the filters and find their stores (the AI chat's answer). null = that filter is empty.
   * @param {{ sector: { id, name }|null, chain: { id, name }|null, city: string|null, q: string|null }} filter
   */
  apply({ sector, chain, city, q }) {
    this.enqueue(() => {
      this.setText(q ?? '');
      this.sector.set(sector);
      this.chain.set(chain);
      this.city.set(city && { id: city, name: city });
    });
    return this.find();
  }

  async refreshAfter(filter) {
    for (const f of this.filters.slice(this.filters.indexOf(filter) + 1)) await f.refresh();
  }

  enqueue(task) {
    this.queue = this.queue.then(task);
  }

  /** Returns whether it found stores. */
  async find() {
    await this.queue;
    if (!this.text.trim() && !this.filters.some((f) => f.selected)) return false;
    await this.loader.load();
    return !this.loader.error && this.loader.data?.length > 0;
  }

  /** Find, from the popup: it closes when there are stores to show, else it says so and stays. */
  async search() {
    if (await this.find()) this.close();
  }
}
