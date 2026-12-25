import { makeAutoObservable } from 'mobx';
import { CatalogTreeStore, byName } from '../../categories';

const byId = (a, b) => Number(a) - Number(b); // the order the API gives ids in

/**
 * State of the popup that picks what a partition holds (PartitionContentsDialog), one per opening: on the left the
 * store type's tree, loaded level by level or searched on the server, on the right the picked categories,
 * sub-categories and products. Each is picked on its own: a sub-category doesn't pick its products or the other way
 * around. Nothing reaches the partition until the popup hands over `selection`.
 */
export default class CatalogPickerStore {
  // The picked ids, and the categories / products known by id: all picked ones and the categories above them.
  categoryIds = new Set();
  productIds = new Set();
  known;

  /**
   * @param {string} sectorId the store type whose tree is offered
   * @param {{ categoryIds: string[], productIds: string[] }} partition what is picked at the start
   * @param {{ categories: Map<string, object>, products: Map<string, object> }} catalog names of (at least) those
   */
  constructor(sectorId, partition, catalog) {
    this.known = { categories: new Map(catalog.categories), products: new Map(catalog.products) };
    this.tree = new CatalogTreeStore(sectorId); // left
    makeAutoObservable(this, { known: false, tree: false }, { autoBind: true });
    this.categoryIds.replace(partition.categoryIds ?? []);
    this.productIds.replace(partition.productIds ?? []);
  }

  // ---- right: the picked ones ----

  get count() {
    return this.categoryIds.size + this.productIds.size;
  }

  /** Pick a category; `above` = the categories it is in (known from here on, for the tree of picked ones). */
  addCategory(category, above) {
    this.remember([...above, category]);
    this.categoryIds.add(category.id);
  }
  addProduct(product, above) {
    this.remember(above);
    this.known.products.set(product.id, product);
    this.productIds.add(product.id);
  }
  remember(categories) {
    categories.forEach(({ id, name, parentId }) => this.known.categories.set(id, { id, name, parentId }));
  }

  /** Remove a picked category (what is picked in it stays), or everything picked in one that isn't itself picked. */
  removeCategory(node) {
    if (this.categoryIds.delete(node.id)) return;
    node.products.forEach((p) => this.productIds.delete(p.id));
    node.children.forEach((c) => { this.categoryIds.delete(c.id); this.removeCategory(c); });
  }
  removeProduct(product) {
    this.productIds.delete(product.id);
  }
  removeAll() {
    this.categoryIds.clear();
    this.productIds.clear();
  }

  /**
   * The picked ones as a tree: `roots` = nodes { id, name, picked, children, products }, where picked = false is a
   * category shown only because something in it is picked; `products` = picked products that are in no category.
   */
  get pickedTree() {
    const nodes = new Map();
    const roots = [];
    const nodeOf = (id) => {
      if (nodes.has(id)) return nodes.get(id);
      const category = this.known.categories.get(id) ?? { id, name: `Category ${id}`, parentId: null };
      const node = { ...category, picked: this.categoryIds.has(id), children: [], products: [] };
      nodes.set(id, node);
      (category.parentId ? nodeOf(category.parentId).children : roots).push(node);
      return node;
    };
    const products = [];
    this.categoryIds.forEach(nodeOf);
    this.productIds.forEach((id) => {
      const product = this.known.products.get(id) ?? { id, name: `Product ${id}`, categoryId: null };
      (product.categoryId ? nodeOf(product.categoryId).products : products).push(product);
    });
    nodes.forEach((n) => { n.children.sort(byName); n.products.sort(byName); });
    return { roots: roots.sort(byName), products: products.sort(byName) };
  }

  /** The picked ids, as a partition keeps them. */
  get selection() {
    return { categoryIds: [...this.categoryIds].sort(byId), productIds: [...this.productIds].sort(byId) };
  }
}
