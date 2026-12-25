import { makeAutoObservable } from 'mobx';
import Api from '../../shared/api.js';
import Loader from '../../state/Loader.js';
import { buildTree, byName } from './tree.js';

const SEARCH_DELAY = 250; // ms after the last key before searching on the server

/** A loader of what is directly in a category: its sub-categories and its products. */
export const contentsLoader = (id) => new Loader(async (signal) => {
  const [children, products] = await Promise.all([Api.getSubCategories(id, signal), Api.getCategoryProducts(id, signal)]);
  return { children, products };
});

/**
 * A store type's tree of categories, sub-categories and products to pick from: loaded level by level, or searched on
 * the server. Used by the admin's PartitionContentsDialog and the user app's floor plan page.
 */
export default class CatalogTreeStore {
  query = '';
  // Open categories: id → Loader of { children, products }; a search has its own, empty for each search.
  browseOpen = new Map();
  searchOpen = new Map();
  searchTimer = null;

  /** @param {string} sectorId the store type whose tree is offered */
  constructor(sectorId) {
    this.roots = new Loader((signal) => Api.getRootCategories(sectorId, signal));
    this.results = new Loader((signal) => Api.searchCategoryTree(sectorId, this.query.trim(), signal));
    makeAutoObservable(this, { roots: false, results: false, searchTimer: false }, { autoBind: true });
  }

  /** Stop what is still loading. */
  dispose() {
    clearTimeout(this.searchTimer);
    [this.roots, this.results, ...this.browseOpen.values(), ...this.searchOpen.values()].forEach((l) => l.reset());
  }

  setQuery(query) {
    this.query = query;
    this.searchOpen.clear();
    clearTimeout(this.searchTimer);
    if (query.trim()) this.searchTimer = setTimeout(() => this.results.load(), SEARCH_DELAY);
    else this.results.reset();
  }

  /** Load what is shown (again): the search result, or the top level. */
  load() {
    return (this.query.trim() ? this.results : this.roots).load();
  }

  /** The search result to show; null when not searching or until the first answer. */
  get found() {
    return this.query.trim() ? this.results.data : null;
  }

  get open() {
    return this.found ? this.searchOpen : this.browseOpen;
  }

  /** The top level to show; null until loaded. */
  get rows() {
    if (this.found) return buildTree(this.found).sort(byName);
    return this.roots.data;
  }

  get error() {
    return this.query.trim() ? this.results.error : this.roots.error;
  }

  toggle(id) {
    if (this.open.delete(id)) return;
    const loader = contentsLoader(id);
    this.open.set(id, loader);
    loader.load();
  }
}
