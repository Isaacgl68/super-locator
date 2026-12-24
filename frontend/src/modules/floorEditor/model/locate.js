// Where categories and products are on a floor, from what its plan items' partitions hold.

/**
 * @param {object[]} planItems
 * @param {{ categories: Map<string, object>, products: Map<string, object> }} catalog what the partitions hold, with
 *   the categories above them
 * @returns {{ onCategory: Map, inCategory: Map, onProduct: Map, onPlanItem: Map }} id → spots (Map: plan item id → Set of partition ids);
 *   onCategory = partitions with the category itself, inCategory = also those with anything in it, onPlanItem = all of a plan item
 */
export function indexSpots(planItems, catalog) {
  const index = { onCategory: new Map(), inCategory: new Map(), onProduct: new Map(), onPlanItem: new Map() };
  const add = (map, id, item, partition) => {
    if (!map.has(id)) map.set(id, new Map());
    const spots = map.get(id);
    if (!spots.has(item.id)) spots.set(item.id, new Set());
    spots.get(item.id).add(partition.id);
  };
  const addWithParents = (categoryId, item, partition) => {
    const seen = new Set();
    for (let id = categoryId; id && !seen.has(id); id = catalog.categories.get(id)?.parentId) {
      seen.add(id);
      add(index.inCategory, id, item, partition);
    }
  };
  for (const item of planItems) {
    for (const partition of item.partitions ?? []) {
      add(index.onPlanItem, item.id, item, partition);
      for (const id of partition.categoryIds ?? []) {
        add(index.onCategory, id, item, partition);
        addWithParents(id, item, partition);
      }
      for (const id of partition.productIds ?? []) {
        add(index.onProduct, id, item, partition);
        addWithParents(catalog.products.get(id)?.categoryId, item, partition);
      }
    }
  }
  return index;
}

/**
 * Where a category, product or item (which is on a plan item, not in a partition of it) is. One that no partition holds is looked for in the categories above it, the nearest first.
 * @param {ReturnType<typeof indexSpots>} index
 * @param {{ type: 'category'|'product'|'item', id: string, above: { id: string, name: string }[], planItemId?: string }} target
 *   above = the categories it is in, top level first; planItemId = of an item: the plan item it is on
 * @returns {{ spots: Map<string, Set<string>>, via: { id: string, name: string }|null }|null} via = the category above it
 *   that was found instead; null = not on this floor
 */
export function locate(index, { type, id, above, planItemId }) {
  if (type === 'item') {
    const spots = index.onPlanItem.get(planItemId);
    return spots ? { spots, via: null } : null;
  }
  const own = (type === 'product' ? index.onProduct : index.inCategory).get(id);
  if (own) return { spots: own, via: null };
  for (const via of [...above].reverse()) {
    const spots = index.onCategory.get(via.id);
    if (spots) return { spots, via };
  }
  return null;
}
