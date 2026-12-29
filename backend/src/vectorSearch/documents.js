// The texts that are searched by meaning: one per store, and one per partition of a store's plan items.
import * as catalog from '../db/catalog.js'
import { listChains, listFloorItemTypes, listFloors, listPlanItems, listRetailSectors, listStores } from '../db/stores.js'

const LABELS = {
  en: {
    store: 'Store', type: 'Type', chain: 'Chain', address: 'Address', city: 'City',
    floor: 'Floor', unit: 'Unit', partition: 'Partition', categories: 'Categories', products: 'Products', items: 'Items on this unit',
  },
  he: {
    store: 'חנות', type: 'סוג', chain: 'רשת', address: 'כתובת', city: 'עיר',
    floor: 'קומה', unit: 'יחידה', partition: 'מחיצה', categories: 'קטגוריות', products: 'מוצרים', items: 'פריטים ביחידה זו',
  },
}

const names = (rows) => new Map(rows.map((r) => [r.id, r.name]))
/** "Label: value" lines, without those that have no value. */
const lines = (rows) => rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join('\n')

/** @returns {{ text: string, store: object }[]} every store with its type, chain and address; store = as in listStores() */
export function storeDocuments(db, lang) {
  const label = LABELS[lang]
  const sectors = names(listRetailSectors(db))
  const chains = names(listChains(db))
  return listStores(db).map((store) => ({
    text: lines([
      [label.store, store.name], [label.type, sectors.get(store.effectiveSectorId)], [label.chain, chains.get(store.chainId)],
      [label.address, [store.address1, store.address2].filter(Boolean).join(', ')], [label.city, store.city],
    ]),
    store,
  }))
}

/**
 * What is in each partition on a store's floors. The text doesn't name the store, so stores with the same floor plan share the vectors.
 * @returns {{ text: string, storeId: string, floor: { id: string, name: string }, planItem: { id: string, name: string, kind: string },
 *   partition: { id: string, name: string }, categoryIds: string[], productIds: string[] }[]}
 */
export function partitionDocuments(db, lang, storeId) {
  const label = LABELS[lang]
  const types = names(listFloorItemTypes(db))
  const categories = new Map(catalog.listCategories(db).map((c) => [c.id, c]))
  const subCategories = Map.groupBy(categories.values(), (c) => c.parentId)

  /** "Dairy > Milk" */
  const pathOf = (id) => {
    const { name, parentId } = categories.get(id)
    return parentId ? `${categories.get(parentId).name} > ${name}` : name
  }
  // A partition with a whole top-level category holds all of its sub-categories
  const categoryText = (id) => {
    const subs = subCategories.get(id)
    return subs ? `${pathOf(id)} (${subs.map((c) => c.name).join(', ')})` : pathOf(id)
  }
  const withCategory = (name, categoryId) => (categoryId ? `${name} (${pathOf(categoryId)})` : name)

  const items = Map.groupBy(catalog.searchItems(db, { storeId, limit: -1 }), (i) => i.location.planItem.id) // -1 = all
  return listFloors(db, storeId).flatMap((floor) => {
    const planItems = listPlanItems(db, floor.id)
    const products = new Map(catalog.catalogOf(db, planItems).products.map((p) => [p.id, p]))
    return planItems.flatMap((planItem) => {
      const kind = types.get(planItem.type)
      const unitItems = (items.get(planItem.id) ?? []).map((i) => withCategory(i.name, i.category?.id))
      return planItem.partitions.map(({ id, name, categoryIds, productIds }) => ({
        text: lines([
          [label.floor, floor.name],
          [label.unit, planItem.name ? `${planItem.name} (${kind})` : kind],
          [label.partition, name],
          [label.categories, categoryIds.map(categoryText).join('; ')],
          [label.products, productIds.map((p) => withCategory(products.get(p).name, products.get(p).categoryId)).join('; ')],
          [label.items, unitItems.join('; ')],
        ]),
        storeId, floor: { id: floor.id, name: floor.name }, planItem: { id: planItem.id, name: planItem.name, kind },
        partition: { id, name }, categoryIds, productIds,
      }))
    })
  })
}
