// Category tree helpers. The API gives one sector's categories as a flat list
// (parentId = null for the top level); the page shows them as a tree.

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
export const byName = (a, b) => collator.compare(a.name, b.name);

/**
 * Build the tree: top-level nodes, each { ...category, children: node[], total }, children by name;
 * total = number of categories below it at any depth (kept when the tree is filtered).
 * A category whose parent isn't in the list is shown at the top level.
 */
export function buildTree(categories) {
  const nodes = new Map(categories.map((c) => [c.id, { ...c, children: [] }]));
  const roots = [];
  for (const node of nodes.values()) {
    const parent = node.parentId && nodes.get(node.parentId);
    (parent ? parent.children : roots).push(node);
  }
  const sortDeep = (list) => {
    list.sort(byName);
    for (const n of list) {
      sortDeep(n.children);
      n.total = n.children.reduce((sum, c) => sum + 1 + c.total, 0);
    }
    return list;
  };
  return sortDeep(roots);
}

/** Ids of a category and everything below it (a category can't be moved under these). */
export function subtreeIds(categories, id) {
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) {
      if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) { ids.add(c.id); grew = true; }
    }
  }
  return ids;
}

/** "Dairy › Milk": a category's name after its parents'. */
export function pathOf(categories, id) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const names = [];
  for (let c = byId.get(id), guard = 0; c && guard < 50; c = byId.get(c.parentId), guard++) names.unshift(c.name);
  return names.join(' › ');
}

/**
 * Keep the nodes whose name contains `q` (any case) with everything below them,
 * plus the parents leading to them. Matching nodes get `match: true`.
 * Returns the filtered tree (new objects), or the tree itself when q is empty.
 */
export function filterTree(roots, q) {
  const needle = q.trim().toLocaleLowerCase();
  if (!needle) return roots;
  const walk = (list) => list.flatMap((node) => {
    if (node.name.toLocaleLowerCase().includes(needle)) {
      return [{ ...node, match: true, children: markAll(node.children, needle) }];
    }
    const children = walk(node.children);
    return children.length ? [{ ...node, children }] : [];
  });
  return walk(roots);
}

// Under a match everything is shown; still mark the descendants that match too.
const markAll = (list, needle) => list.map((node) => ({
  ...node,
  match: node.name.toLocaleLowerCase().includes(needle),
  children: markAll(node.children, needle),
}));
