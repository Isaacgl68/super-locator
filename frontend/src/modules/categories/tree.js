// Category tree helpers. The page loads the tree level by level: a node is a category as the API gives it; the
// nodes of a search result also carry the part of their contents that matches (`children`, `productHits`).

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
export const byName = (a, b) => collator.compare(a.name, b.name);

/** The top-level nodes of a search result (flat categories + products), nested, children by name. */
export function buildTree({ categories, products }) {
  const nodes = new Map(categories.map((c) => [c.id, { ...c, children: [], productHits: [] }]));
  const roots = [];
  for (const node of nodes.values()) {
    const parent = node.parentId && nodes.get(node.parentId);
    (parent ? parent.children : roots).push(node);
  }
  for (const node of nodes.values()) node.children.sort(byName);
  for (const p of products) nodes.get(p.categoryId)?.productHits.push(p);
  return roots;
}

/**
 * What to show under a node: everything in it when it is open (`open`: category id → Loader of
 * { children, products }), else only what the search found in it (nothing when not searching).
 * @returns {{ children: object[], products: object[], isOpen: boolean, canToggle: boolean, loading: boolean, error: string|null }}
 */
export function contentsOf(node, open) {
  const children = node.children ?? [];
  const products = node.productHits ?? [];
  const inside = node.childCount + node.productCount;
  const loader = inside > 0 ? open.get(node.id) : undefined;
  if (!loader) {
    const canToggle = children.length + products.length < inside; // there is more to load
    return { children, products, isOpen: false, canToggle, loading: false, error: null };
  }
  const { data, error } = loader;
  const found = new Map(children.map((c) => [c.id, c])); // keep what the search found further down
  return {
    children: data ? data.children.map((c) => found.get(c.id) ?? c) : children,
    products: data ? data.products : products,
    isOpen: true,
    canToggle: true,
    loading: !data && !error,
    error: data ? null : error,
  };
}

const plural = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** "12 sub-categories, 3 products"; '' when there is nothing in it. */
export const countText = ({ childCount, productCount }) => [
  childCount > 0 && plural(childCount, 'sub-category', 'sub-categories'),
  productCount > 0 && plural(productCount, 'product', 'products'),
].filter(Boolean).join(', ');

/** "Dairy › Milk": a category's name after its parents' (those in `categories`). */
export function pathOf(categories, id) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const names = [];
  for (let c = byId.get(id), guard = 0; c && guard < 50; c = byId.get(c.parentId), guard++) names.unshift(c.name);
  return names.join(' › ');
}
