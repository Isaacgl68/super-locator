import { makeAutoObservable } from 'mobx';
import Api from '../../shared/api.js';
import Loader from '../../state/Loader.js';
import { buildTree, byName } from './tree.js';

const DEFAULT_SECTOR = 'supermarket';
const SEARCH_DELAY = 250; // ms after the last key before searching on the server

// Top-level categories: by name, or the biggest first.
export const SORTS = {
  name: { label: 'Name', compare: byName },
  size: { label: 'Most sub-categories', compare: (a, b) => b.childCount - a.childCount || byName(a, b) },
};
const DEFAULT_SORT = 'name';
export const SHOW = {
  all: 'All',
  with: 'With sub-categories',
  without: 'Without sub-categories',
};

/** A loader of what is directly in a category: its sub-categories and its products. */
export const contentsLoader = (id) => new Loader(async (signal) => {
  const [children, products] = await Promise.all([Api.getSubCategories(id, signal), Api.getCategoryProducts(id, signal)]);
  return { children, products };
});

/**
 * Categories module state (`rootStore.categories`): the selected store type (retail sector) and its category tree,
 * loaded level by level (the top level first, what is in a category when it is opened), the page's
 * search/filter/sort/view and the open dialog. Kept while the admin moves to another page.
 */
export default class CategoriesStore {
  sectorId = DEFAULT_SECTOR; // the selected store type
  view = 'table'; // 'table' (grouped) | 'cards'
  query = '';
  show = 'all'; // key of SHOW
  sortBy = DEFAULT_SORT;
  editing = null; // { category: null (add) | category, parentId } while the add/edit popup is open
  deleting = null; // the category whose delete is being confirmed
  editingProduct = null; // { product: null (add) | product, categoryId } while the product popup is open
  deletingProduct = null; // the product whose delete is being confirmed
  searchTimer = null;
  // Open categories: id → Loader of { children, products }. Search results have their own, empty for each search.
  browseOpen = new Map();
  searchOpen = new Map();

  constructor(root) {
    this.root = root;
    // The data says which type it is of: after a type switch the old one stays shown until the new one loads.
    this.loader = new Loader(async (signal) => {
      const sectorId = this.sectorId;
      const [categories] = await Promise.all([
        Api.getRootCategories(sectorId, signal),
        root.metadata.loadRetailSectors(),
      ]);
      return { sectorId, categories };
    });
    this.results = new Loader(async (signal) => {
      const { sectorId } = this;
      return { sectorId, ...await Api.searchCategoryTree(sectorId, this.query.trim(), signal) };
    });
    makeAutoObservable(this, { root: false, loader: false, results: false, searchTimer: false }, { autoBind: true });
  }

  /** Load (again) the selected type's top level, the open categories and the search; the old data stays shown meanwhile. */
  load() {
    this.browseOpen.forEach((loader) => loader.load());
    this.searchOpen.forEach((loader) => loader.load());
    if (this.query.trim()) this.results.load();
    return this.loader.load();
  }

  get error() {
    return this.loader.error;
  }

  get sectors() {
    return this.root.metadata.retailSectors ?? [];
  }

  /** The store type whose categories are shown (may lag `sectorId` while switching). */
  get loadedSector() {
    const id = this.loader.data?.sectorId;
    if (!id) return null;
    return this.sectors.find((t) => t.id === id) ?? { id, name: id };
  }

  /** The shown categories are of the selected type (not still the previous one's). */
  get isCurrent() {
    return this.loader.data?.sectorId === this.sectorId;
  }

  /** Top-level categories; null until loaded. */
  get rows() {
    return this.loader.data?.categories ?? null;
  }

  get filtered() {
    return this.query.trim() !== '' || this.show !== 'all';
  }

  /** The search result to show; null when not searching or until the first answer (while typing, the last one). */
  get found() {
    const { data } = this.results;
    return this.query.trim() && data && data.sectorId === this.loader.data?.sectorId ? data : null;
  }

  /** The search failed (message), or null. */
  get searchError() {
    return this.query.trim() ? this.results.error : null;
  }

  /** The open categories of what is shown (the search result or the whole tree). */
  get open() {
    return this.found ? this.searchOpen : this.browseOpen;
  }

  /** The top level to show: after the search / Show filter, in the toolbar's sort order. */
  get shownRows() {
    return (this.found ? buildTree(this.found) : this.rows ?? [])
      .filter((r) => this.show === 'all' || (this.show === 'with') === (r.childCount > 0))
      .sort(SORTS[this.sortBy].compare);
  }

  /** All categories loaded so far, flat: everything shown and the categories above it (for paths in the dialogs). */
  get knownCategories() {
    const known = new Map();
    const add = (list) => list?.forEach((c) => known.set(c.id, c));
    add(this.rows);
    add(this.found?.categories);
    for (const loader of [...this.browseOpen.values(), ...this.searchOpen.values()]) add(loader.data?.children);
    return [...known.values()];
  }

  /** Show another store type's categories. */
  setSectorId(sectorId) {
    if (sectorId === this.sectorId) return;
    this.sectorId = sectorId;
    this.browseOpen.clear();
    this.searchOpen.clear();
    this.load();
  }

  /** Show what is in a category; loaded only now. */
  openCategory(id) {
    if (this.open.has(id)) return;
    const loader = contentsLoader(id);
    this.open.set(id, loader);
    loader.load();
  }

  toggleCategory(id) {
    if (!this.open.delete(id)) this.openCategory(id);
  }

  collapseAll() { this.open.clear(); }

  setView(view) { this.view = view; }
  setQuery(query) {
    this.query = query;
    this.searchOpen.clear();
    clearTimeout(this.searchTimer);
    if (query.trim()) this.searchTimer = setTimeout(() => this.results.load(), SEARCH_DELAY);
    else this.results.reset();
  }
  setShow(show) { this.show = show; }
  setSortBy(sortBy) { this.sortBy = sortBy; }
  clearFilters() { this.setQuery(''); this.show = 'all'; }

  openAdd() { this.editing = { category: null, parentId: null }; }
  openAddSub(parent) { this.editing = { category: null, parentId: parent.id }; }
  openEdit(category) { this.editing = { category, parentId: category.parentId }; }
  openDelete(category) { this.deleting = category; }
  openAddProduct(category) { this.editingProduct = { product: null, categoryId: category.id }; }
  openEditProduct(product) { this.editingProduct = { product, categoryId: product.categoryId }; }
  openDeleteProduct(product) { this.deletingProduct = product; }
  closeDialogs() {
    this.editing = null;
    this.deleting = null;
    this.editingProduct = null;
    this.deletingProduct = null;
  }

  /**
   * Create (add popup, in the shown type) or update (edit popup) a category, then close the popup, open its
   * parent and reload.
   * @param {{ name: string, parentId: string|null }} values
   */
  *saveCategory(values) {
    const category = this.editing?.category;
    const saved = category
      ? yield Api.updateCategory(category.id, values)
      : yield Api.createCategory({ ...values, sectorId: this.loadedSector.id });
    this.closeDialogs();
    if (saved.parentId) this.openCategory(saved.parentId);
    this.load();
    return saved;
  }

  /**
   * Create or update a product, then close the popup, open its category and reload.
   * @param {{ name: string, categoryId: string }} values
   */
  *saveProduct(values) {
    const product = this.editingProduct?.product;
    const saved = product
      ? yield Api.updateProduct(product.id, values)
      : yield Api.createProduct(values);
    this.closeDialogs();
    this.openCategory(saved.categoryId);
    this.load();
    return saved;
  }

  /** Delete a product, then close the popup and reload. */
  *deleteProduct(product) {
    yield Api.deleteProduct(product.id);
    this.closeDialogs();
    this.load();
  }

  /** Delete a category (its sub-categories become top level), then close the popup and reload. */
  *deleteCategory(category) {
    yield Api.deleteCategory(category.id);
    this.browseOpen.delete(category.id);
    this.searchOpen.delete(category.id);
    this.closeDialogs();
    this.load();
  }
}
