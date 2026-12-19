import { makeAutoObservable } from 'mobx';
import Api from '../../shared/api.js';
import Loader from '../../state/Loader.js';
import { buildTree, byName, filterTree } from './tree.js';

const DEFAULT_SECTOR = 'supermarket';

// Top-level categories: by name, or the biggest trees first.
export const SORTS = {
  name: { label: 'Name', compare: byName },
  size: { label: 'Most sub-categories', compare: (a, b) => b.total - a.total || byName(a, b) },
};
const DEFAULT_SORT = 'name';
export const SHOW = {
  all: 'All',
  with: 'With sub-categories',
  without: 'Without sub-categories',
};

/**
 * Categories module state (`rootStore.categories`): the selected store type (retail sector) and its
 * categories, the page's search/filter/sort/view and the open dialog. Kept while the admin moves to another page.
 */
export default class CategoriesStore {
  sectorId = DEFAULT_SECTOR; // the selected store type
  view = 'table'; // 'table' (grouped) | 'cards'
  query = '';
  show = 'all'; // key of SHOW
  sortBy = DEFAULT_SORT;
  editing = null; // { category: null (add) | category, parentId } while the add/edit popup is open
  deleting = null; // the category whose delete is being confirmed

  constructor(root) {
    this.root = root;
    // The data says which type it is of: after a type switch the old one stays shown until the new one loads.
    this.loader = new Loader(async (signal) => {
      const sectorId = this.sectorId;
      const [categories] = await Promise.all([
        Api.getCategories(sectorId, signal),
        root.metadata.loadRetailSectors(),
      ]);
      return { sectorId, categories };
    });
    makeAutoObservable(this, { root: false, loader: false }, { autoBind: true });
  }

  /** Load (again) the selected type's categories; the old ones stay shown meanwhile. */
  load() {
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

  /** The shown type's categories, flat (for the dialogs). */
  get categories() {
    return this.loader.data?.categories ?? [];
  }

  /** Top-level categories as a tree; null until loaded. */
  get rows() {
    return this.loader.data ? buildTree(this.loader.data.categories) : null;
  }

  get filtered() {
    return this.query.trim() !== '' || this.show !== 'all';
  }

  /** The tree after the search / Show filter, top level in the toolbar's sort order. */
  get shownRows() {
    return filterTree(this.rows ?? [], this.query)
      .filter((r) => this.show === 'all' || (this.show === 'with') === (r.childCount > 0))
      .sort(SORTS[this.sortBy].compare);
  }

  /** Show another store type's categories. */
  setSectorId(sectorId) {
    if (sectorId === this.sectorId) return;
    this.sectorId = sectorId;
    this.load();
  }

  setView(view) { this.view = view; }
  setQuery(query) { this.query = query; }
  setShow(show) { this.show = show; }
  setSortBy(sortBy) { this.sortBy = sortBy; }
  clearFilters() { this.query = ''; this.show = 'all'; }

  openAdd() { this.editing = { category: null, parentId: null }; }
  openAddSub(parent) { this.editing = { category: null, parentId: parent.id }; }
  openEdit(category) { this.editing = { category }; }
  openDelete(category) { this.deleting = category; }
  closeDialogs() { this.editing = null; this.deleting = null; }

  /**
   * Create (add popup, in the shown type) or update (edit popup) a category, then close the popup and reload.
   * @param {{ name: string, parentId: string|null }} values
   */
  *saveCategory(values) {
    const category = this.editing?.category;
    const saved = category
      ? yield Api.updateCategory(category.id, values)
      : yield Api.createCategory({ ...values, sectorId: this.loadedSector.id });
    this.closeDialogs();
    this.load();
    return saved;
  }

  /** Delete a category (its sub-categories become top level), then close the popup and reload. */
  *deleteCategory(category) {
    yield Api.deleteCategory(category.id);
    this.closeDialogs();
    this.load();
  }
}
