// What is where in one store: categories and products from what the partitions on its floor plans hold, items from the
// plan item they are placed on. Same rules as the floor plan page (frontend/src/modules/floorEditor/model/locate.js), on all floors.
import * as catalog from './catalog.js'
import { listFloorItemTypes, listFloors, listPlanItems } from './stores.js'

const byId = (rows) => new Map(rows.map((r) => [r.id, r]))
const byName = (a, b) => a.name.localeCompare(b.name)

/**
 * @typedef {{ type: 'category'|'product'|'item', id: string, name: string, above: { id: string, name: string }[],
 *   via: { id: string, name: string }|null, planItemId?: string, places: { floor: { id, name }, kind: string|null, name: string }[] }} Located
 *   above = the categories it is in, top level first; via = the category above it that is marked instead of it; planItemId: of an item;
 *   places = { name: "Dairy 2 (Milk)", kind: "fridge" }, in floor plan order
 */

/**
 * Read a store's floor plans to search them.
 * @param {{ id: string, effectiveSectorId: string|null }} store
 */
export function openStorePlan(db, store) {
  const floors = listFloors(db, store.id)
  const planItems = floors.flatMap((floor) => listPlanItems(db, floor.id).map((p) => ({ ...p, floor: { id: floor.id, name: floor.name } })))
  const typeNames = new Map(listFloorItemTypes(db).map((t) => [t.id, t.name]))
  const held = catalog.catalogOf(db, planItems)
  const categories = byId(held.categories)
  const products = byId(held.products)
  const items = byId(catalog.searchItems(db, { storeId: store.id, limit: -1 })) // -1 = all
  const planItemsById = byId(planItems)

  // id → Set of partition ids; onCategory = the partitions with the category itself, inCategory = also those with anything in it
  const onCategory = new Map()
  const inCategory = new Map()
  const onProduct = new Map()
  const add = (map, id, partition) => map.set(id, (map.get(id) ?? new Set()).add(partition.id))

  /** The category and those above it, top level first. */
  const pathOf = (categoryId) => {
    const path = []
    for (let id = categoryId; id && !path.some((c) => c.id === id);) {
      const category = categories.get(id) ?? catalog.getCategory(db, id)
      if (!category) break
      path.unshift({ id: category.id, name: category.name })
      id = category.parentId
    }
    return path
  }
  for (const partition of planItems.flatMap((p) => p.partitions)) {
    for (const id of partition.categoryIds) {
      add(onCategory, id, partition)
      for (const c of pathOf(id)) add(inCategory, c.id, partition)
    }
    for (const id of partition.productIds) {
      add(onProduct, id, partition)
      for (const c of pathOf(products.get(id)?.categoryId)) add(inCategory, c.id, partition)
    }
  }

  const place = (planItem, partitions) => {
    const kind = typeNames.get(planItem.type) ?? null
    const name = planItem.name || kind || 'Unnamed'
    const some = partitions.length < planItem.partitions.length ? partitions.map((p) => p.name).filter(Boolean).join(', ') : ''
    return { floor: planItem.floor, kind, name: some ? `${name} (${some})` : name }
  }
  const placesOf = (partitionIds) => planItems.flatMap((planItem) => {
    const partitions = planItem.partitions.filter((p) => partitionIds.has(p.id))
    return partitions.length ? [place(planItem, partitions)] : []
  })

  /** @returns {Located|null} null = there is no such thing, or it isn't in this store */
  function locate({ type, id }) {
    if (type === 'item') {
      const item = items.get(id)
      if (!item) return null
      const planItem = planItemsById.get(item.location.planItem.id)
      return {
        type, id, name: item.name, above: pathOf(item.category?.id), via: null, planItemId: planItem.id, places: [place(planItem, planItem.partitions)],
      }
    }
    const isProduct = type === 'product'
    const node = isProduct ? products.get(id) ?? catalog.getProduct(db, id) : categories.get(id) ?? catalog.getCategory(db, id)
    if (!node) return null
    const above = pathOf(isProduct ? node.categoryId : node.parentId)
    const found = (partitionIds, via) => ({ type, id, name: node.name, above, via, places: placesOf(partitionIds) })
    const own = (isProduct ? onProduct : inCategory).get(id)
    if (own) return found(own, null)
    const via = above.findLast((c) => onCategory.has(c.id))
    return via ? found(onCategory.get(via.id), via) : null
  }

  /**
   * Categories and products of the store's type, and the store's items, whose name contains `text` (any case).
   * @returns {{ found: Located[], notHere: string[] }} found = those marked themselves first; notHere = names of the ones that
   *   aren't in this store
   */
  function search(text) {
    const q = text.trim().toLowerCase()
    const tree = store.effectiveSectorId ? catalog.searchTree(db, { sectorId: store.effectiveSectorId, q }) : { categories: [], products: [] }
    const found = []
    const notHere = []
    const look = (type, rows) => {
      for (const { id, name } of rows) {
        const located = locate({ type, id })
        if (located) found.push(located)
        else notHere.push(name)
      }
    }
    look('category', tree.categories.filter((c) => c.match))
    look('product', tree.products)
    look('item', [...items.values()].filter((i) => i.name.toLowerCase().includes(q)))
    return { found: found.sort((a, b) => Boolean(a.via) - Boolean(b.via)), notHere }
  }

  /** The top-level categories that are in the store, each with its sub-categories that are. */
  const departments = () => {
    const here = held.categories.filter((c) => inCategory.has(c.id)).sort(byName)
    return here.filter((c) => !c.parentId).map(({ id, name }) => ({
      id, name, subCategories: here.filter((c) => c.parentId === id).map((c) => ({ id: c.id, name: c.name })),
    }))
  }

  /** The products and items of a category and its sub-categories that are marked in the store; null = no such category in it. */
  function contents(categoryId) {
    const category = locate({ type: 'category', id: categoryId })
    if (!category) return null
    const inside = (id) => pathOf(id).some((c) => c.id === categoryId)
    return {
      category,
      products: held.products.filter((p) => inside(p.categoryId)).map((p) => locate({ type: 'product', id: p.id })),
      items: [...items.values()].filter((i) => inside(i.category?.id)).map((i) => locate({ type: 'item', id: i.id })),
    }
  }

  /**
   * A partition and what it holds itself; items = those on its plan item (they aren't placed on a partition).
   * @returns {{ place: Located['places'][0], holds: Located[], items: Located[] }|null} null = no such partition in the store
   */
  function shelf(partitionId) {
    const planItem = planItems.find((p) => p.partitions.some((part) => part.id === partitionId))
    if (!planItem) return null
    const partition = planItem.partitions.find((p) => p.id === partitionId)
    const all = (type, ids) => ids.map((id) => locate({ type, id }))
    return {
      place: place(planItem, [partition]),
      holds: [...all('category', partition.categoryIds), ...all('product', partition.productIds)],
      items: all('item', [...items.values()].filter((i) => i.location.planItem.id === planItem.id).map((i) => i.id)),
    }
  }

  return { floors, locate, search, departments, contents, shelf }
}
