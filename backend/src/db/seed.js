// Demo data, one set per language with the same ids: seed/en (English) and seed/he (Hebrew),
// each loaded into its own database (see config.js). Floor item types + store 1000 come from the JSON files the
// frontend mocks used; catalog.json = store 1000's items; categories.json = item
// categories and sub-categories per retail sector (store type);
// products.json = brand products (Nutella, Bamba...) in the sub-categories;
// chains.json = retail sectors + real Israeli chains (fixed UUIDs);
// stores.json = demo Shufersal, Super-Pharm + Victory stores (made-up addresses);
// FLOOR_PLANS = demo floor plans (with catalog items) for some of those stores.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_LANG } from '../config.js'
import { tx } from './connection.js'
import { setPartitions } from './stores.js'

const SEED_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../seed')
const readSeed = (lang, name) => JSON.parse(readFileSync(resolve(SEED_DIR, lang, name), 'utf-8'))

// the demo store: independent (no chain), so it has its own type; not ready yet (though it has a floor plan)
const STORE_ID = 1000
const STORE_FILE = `store-${STORE_ID}.json`
const FLOOR_PLANS = ['store-1004.json', 'store-1006.json']

/** Seed partitions as setPartitions takes them; their products are linked by seedPartitionProducts. */
const withoutProducts = (partitions) => partitions.map(({ productIds: _products, ...p }) => p)

export function isEmpty(db) {
  return db.prepare('SELECT COUNT(*) AS n FROM stores').get().n === 0
}

/**
 * Load retail sectors and chains from seed/<lang>/chains.json. Rows that already exist
 * (same id) are left alone, so it is safe on a DB that has data. Call inside a
 * transaction (seed does).
 * @returns {{ sectors: number, chains: number }} rows added
 */
export function seedChains(db, lang = DEFAULT_LANG) {
  const { sectors, chains } = readSeed(lang, 'chains.json')
  const addSector = db.prepare('INSERT OR IGNORE INTO retail_sectors (id, name) VALUES (?, ?)')
  const addChain = db.prepare('INSERT OR IGNORE INTO chains (id, name, sector_id) VALUES (?, ?, ?)')
  const added = { sectors: 0, chains: 0 }
  for (const t of sectors) added.sectors += addSector.run(t.id, t.name).changes
  for (const c of chains) added.chains += addChain.run(c.id, c.name, c.sectorId ?? null).changes
  return added
}

/**
 * Add the demo stores from seed/<lang>/stores.json (Shufersal, Super-Pharm + Victory branches),
 * each with one empty floor. Stores that already exist (same id) are left alone.
 * Needs the chains (seedChains first). Call inside a transaction (seed does).
 * @returns {number} stores added
 */
export function seedStores(db, lang = DEFAULT_LANG) {
  const { floor, stores } = readSeed(lang, 'stores.json')
  const chainId = db.prepare('SELECT id FROM chains WHERE name = ?')
  const addStore = db.prepare(
    `INSERT OR IGNORE INTO stores (id, name, chain_id, sector_id, address1, address2, city, provision_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const addFloor = db.prepare('INSERT INTO floors (store_id, name, width, height) VALUES (?, ?, ?, ?)')
  let added = 0
  for (const s of stores) {
    const chain = s.chain ? chainId.get(s.chain)?.id : null
    if (chain === undefined) throw new Error(`stores.json: no chain named ${s.chain}`)
    const { changes } = addStore.run(
      s.id, s.name, chain, s.sectorId ?? null, s.address1 ?? null, s.address2 ?? null, s.city ?? null,
      s.provisionStatus ?? 'not-ready',
    )
    if (changes) addFloor.run(s.id, floor.name, floor.width, floor.height)
    added += changes
  }
  return added
}

/**
 * Add the item categories of seed/<lang>/categories.json: per retail sector, top-level
 * categories with their sub-categories. Categories that already exist (same id)
 * are left alone, so it is safe on a DB that has data. Sectors that don't exist
 * are skipped, and so are the sub-categories of a top-level category that exists
 * in another sector (an older DB, migrated: a sub-category must be in its parent's
 * sector). Call inside a transaction (seed does).
 * @returns {number} categories added
 */
export function seedCategories(db, lang = DEFAULT_LANG) {
  const bySector = readSeed(lang, 'categories.json')
  delete bySector.comment
  const hasSector = db.prepare('SELECT 1 FROM retail_sectors WHERE id = ?')
  const sectorOf = db.prepare('SELECT sector_id FROM categories WHERE id = ?')
  const add = db.prepare('INSERT OR IGNORE INTO categories (id, sector_id, name, parent_id) VALUES (?, ?, ?, ?)')
  let added = 0
  for (const [sectorId, roots] of Object.entries(bySector)) {
    if (!hasSector.get(sectorId)) continue
    for (const root of roots) {
      added += add.run(root.id, sectorId, root.name, null).changes
      if (sectorOf.get(root.id).sector_id !== sectorId) continue
      for (const sub of root.subs) added += add.run(sub.id, sectorId, sub.name, root.id).changes
    }
  }
  return added
}

/**
 * Add the brand products of seed/<lang>/products.json to their sub-categories. Products
 * that already exist (same id) are left alone; one whose category doesn't exist is
 * skipped. Needs the categories (seedCategories first). Call inside a transaction.
 * @returns {number} products added
 */
export function seedProducts(db, lang = DEFAULT_LANG) {
  const add = db.prepare(
    'INSERT OR IGNORE INTO products (id, name, category_id) SELECT ?, ?, id FROM categories WHERE id = ?',
  )
  let added = 0
  for (const p of readSeed(lang, 'products.json').products) added += add.run(p.id, p.name, p.categoryId).changes
  return added
}

/**
 * Link the products of the demo floor plans (`productIds` of the partitions in seed/<lang>/store-*.json) to those stores'
 * partitions, found by plan item + partition name on the store's first floor. A partition that is missing or
 * renamed, or that already holds products, is left alone, and products that don't exist are skipped, so it is safe on
 * a DB that has data. Needs the products (seedProducts first). Call inside a transaction.
 * @param {string[]} [files] the floor plans to do; default: all of them
 * @returns {number} links added
 */
export function seedPartitionProducts(db, lang = DEFAULT_LANG, files = [STORE_FILE, ...FLOOR_PLANS]) {
  const find = db.prepare(
    `SELECT pp.id FROM plan_item_partitions pp JOIN plan_items pi ON pi.id = pp.plan_item_id
     WHERE pi.floor_id = (SELECT id FROM floors WHERE store_id = :storeId ORDER BY sort_order, id LIMIT 1)
       AND pi.name = :item AND (:itemId IS NULL OR pi.id = :itemId) AND pp.name = :partition
       AND NOT EXISTS (SELECT 1 FROM partition_products x WHERE x.partition_id = pp.id)`,
  )
  const add = db.prepare('INSERT INTO partition_products (partition_id, product_id) SELECT ?, id FROM products WHERE id = ?')
  let added = 0
  for (const file of files) {
    const { storeId = STORE_ID, planItems } = readSeed(lang, file)
    for (const item of planItems) {
      for (const { name, productIds } of item.partitions ?? []) {
        if (!productIds) continue
        // store 1000's plan items have fixed ids (one has no name)
        const rows = find.all({ storeId, item: item.name ?? '', itemId: item.id ? Number(item.id) : null, partition: name })
        for (const { id } of rows) for (const productId of productIds) added += add.run(id, productId).changes
      }
    }
  }
  return added
}

/**
 * Fill the first floor of the stores in FLOOR_PLANS (seed/<lang>/store-*.json: floor
 * size, plan items, catalog items placed on them) and publish those stores. A store that is missing or
 * whose first floor already has plan items is skipped. Adds the categories and products
 * that are missing first, since the items and partitions use them. Call inside a
 * transaction (seed does).
 * @returns {number} floor plans filled
 */
export function seedFloorPlans(db, lang = DEFAULT_LANG) {
  seedCategories(db, lang)
  seedProducts(db, lang)

  const firstFloor = db.prepare('SELECT id FROM floors WHERE store_id = ? ORDER BY sort_order, id LIMIT 1')
  const hasItems = db.prepare('SELECT 1 FROM plan_items WHERE floor_id = ? LIMIT 1')
  const setFloor = db.prepare('UPDATE floors SET name = ?, width = ?, height = ? WHERE id = ?')
  const publish = db.prepare(`UPDATE stores SET provision_status = 'published' WHERE id = ?`)
  const addPlan = db.prepare(
    `INSERT INTO plan_items (floor_id, type_id, name, x, y, width, height, rotation)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const addItem = db.prepare('INSERT INTO items (name, category_id, plan_item_id) VALUES (?, ?, ?)')
  let filled = 0
  for (const file of FLOOR_PLANS) {
    const { storeId, floor, planItems, items } = readSeed(lang, file)
    const floorId = firstFloor.get(storeId)?.id
    if (floorId === undefined || hasItems.get(floorId)) continue
    setFloor.run(floor.name, floor.width, floor.height, floorId)
    publish.run(storeId) // the stores with a demo floor plan are published
    const ids = new Map()
    for (const p of planItems) {
      const { lastInsertRowid } = addPlan.run(floorId, Number(p.type), p.name ?? '', p.x, p.y, p.width, p.height, p.rotation ?? 0)
      // without "partitions" the plan item keeps the default "Partition 1" (DB trigger)
      if (p.partitions) setPartitions(db, lastInsertRowid, withoutProducts(p.partitions))
      ids.set(p.key, lastInsertRowid)
    }
    for (const i of items) {
      const planItemId = i.planItem ? ids.get(i.planItem) : null
      if (planItemId === undefined) throw new Error(`${file}: no plan item with key ${i.planItem}`)
      addItem.run(i.name, i.categoryId ?? null, planItemId)
    }
    seedPartitionProducts(db, lang, [file])
    filled++
  }
  return filled
}

/** Load a language's whole demo set (seed/<lang>) into an empty DB. */
export function seed(db, lang = DEFAULT_LANG) {
  const types = readSeed(lang, 'floorItemTypes.json')
  const { store, floor, planItems } = readSeed(lang, STORE_FILE)
  const { items } = readSeed(lang, 'catalog.json')

  tx(db, () => {
    const addType = db.prepare('INSERT INTO floor_item_types (id, name, color) VALUES (?, ?, ?)')
    for (const t of Object.values(types)) addType.run(Number(t.id), t.name, t.color)

    seedChains(db, lang) // the sectors first: the demo store has its own
    db.prepare(`INSERT INTO stores (id, name, sector_id, address1, city, provision_status)
      VALUES (?, ?, ?, ?, ?, 'not-ready')`)
      .run(STORE_ID, store.name, store.sectorId, store.address1, store.city)
    db.prepare('INSERT INTO floors (id, store_id, name, width, height) VALUES (?, ?, ?, ?, ?)')
      .run(Number(floor.id), STORE_ID, floor.name, floor.width, floor.height)

    const addPlan = db.prepare(
      `INSERT INTO plan_items (id, floor_id, type_id, name, x, y, width, height, rotation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const p of planItems) {
      addPlan.run(Number(p.id), Number(floor.id), Number(p.type), p.name ?? '', p.x, p.y, p.width, p.height, p.rotation ?? 0)
    }

    seedCategories(db, lang) // needs the sectors (seedChains)
    seedProducts(db, lang)
    // partitions link to categories: after seedCategories
    for (const p of planItems) if (p.partitions) setPartitions(db, Number(p.id), withoutProducts(p.partitions))
    seedPartitionProducts(db, lang, [STORE_FILE])

    const addItem = db.prepare('INSERT INTO items (name, category_id, plan_item_id) VALUES (?, ?, ?)')
    for (const i of items) addItem.run(i.name, i.categoryId ?? null, i.planItemId ?? null)

    seedStores(db, lang)
    seedFloorPlans(db, lang)
  })
}

/** Delete every row (children first) so the seed can be re-applied. */
export function clear(db) {
  tx(db, () => {
    for (const t of ['items', 'partition_products', 'products', 'partition_categories', 'categories', 'plan_item_partitions', 'plan_items', 'floors', 'stores', 'chains', 'retail_sectors', 'floor_item_types']) {
      db.exec(`DELETE FROM ${t}`)
    }
  })
}
