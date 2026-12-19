// Demo data: floor item types + store 1000 come from the JSON files the
// frontend mocks used; catalog.json = store 1000's items; categories.json = item
// categories and sub-categories per retail sector (store type);
// chains.json = retail sectors + real Israeli chains (fixed UUIDs);
// stores.json = demo Shufersal + Super-Pharm stores (made-up addresses);
// FLOOR_PLANS = demo floor plans (with catalog items) for some of those stores.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tx } from './connection.js'

const SEED_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../seed')
const readSeed = (name) => JSON.parse(readFileSync(resolve(SEED_DIR, name), 'utf-8'))

const STORE_ID = 1000
// the demo store: independent (no chain), so it has its own type
const STORE = { name: 'Sonya Superstore', sectorId: 'supermarket', address1: 'Ahuza St 116', city: "Ra'anana" }
const FLOOR_PLANS = ['store-1004.json', 'store-1006.json']

export function isEmpty(db) {
  return db.prepare('SELECT COUNT(*) AS n FROM stores').get().n === 0
}

/**
 * Load retail sectors and chains from seed/chains.json. Rows that already exist
 * (same id) are left alone, so it is safe on a DB that has data. Call inside a
 * transaction (seed does).
 * @returns {{ sectors: number, chains: number }} rows added
 */
export function seedChains(db) {
  const { sectors, chains } = readSeed('chains.json')
  const addSector = db.prepare('INSERT OR IGNORE INTO retail_sectors (id, name) VALUES (?, ?)')
  const addChain = db.prepare('INSERT OR IGNORE INTO chains (id, name, sector_id) VALUES (?, ?, ?)')
  const added = { sectors: 0, chains: 0 }
  for (const t of sectors) added.sectors += addSector.run(t.id, t.name).changes
  for (const c of chains) added.chains += addChain.run(c.id, c.name, c.sectorId ?? null).changes
  return added
}

/**
 * Add the demo stores from seed/stores.json (Shufersal + Super-Pharm branches),
 * each with one empty floor. Stores that already exist (same id) are left alone.
 * Needs the chains (seedChains first). Call inside a transaction (seed does).
 * @returns {number} stores added
 */
export function seedStores(db) {
  const { floor, stores } = readSeed('stores.json')
  const chainId = db.prepare('SELECT id FROM chains WHERE name = ?')
  const addStore = db.prepare(
    `INSERT OR IGNORE INTO stores (id, name, chain_id, sector_id, address1, address2, city)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  const addFloor = db.prepare('INSERT INTO floors (store_id, name, width, height) VALUES (?, ?, ?, ?)')
  let added = 0
  for (const s of stores) {
    const chain = s.chain ? chainId.get(s.chain)?.id : null
    if (chain === undefined) throw new Error(`stores.json: no chain named ${s.chain}`)
    const { changes } = addStore.run(s.id, s.name, chain, s.sectorId ?? null, s.address1 ?? null, s.address2 ?? null, s.city ?? null)
    if (changes) addFloor.run(s.id, floor.name, floor.width, floor.height)
    added += changes
  }
  return added
}

/**
 * Add the item categories of seed/categories.json: per retail sector, top-level
 * categories with their sub-categories. Categories that already exist (same id)
 * are left alone, so it is safe on a DB that has data. Sectors that don't exist
 * are skipped, and so are the sub-categories of a top-level category that exists
 * in another sector (an older DB, migrated: a sub-category must be in its parent's
 * sector). Call inside a transaction (seed does).
 * @returns {number} categories added
 */
export function seedCategories(db) {
  const bySector = readSeed('categories.json')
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
 * Fill the first floor of the stores in FLOOR_PLANS (seed/store-*.json: floor
 * size, plan items, catalog items placed on them). A store that is missing or
 * whose first floor already has plan items is skipped. Adds the categories that
 * are missing first (seedCategories), since the items use them. Call inside a
 * transaction (seed does).
 * @returns {number} floor plans filled
 */
export function seedFloorPlans(db) {
  seedCategories(db)

  const firstFloor = db.prepare('SELECT id FROM floors WHERE store_id = ? ORDER BY sort_order, id LIMIT 1')
  const hasItems = db.prepare('SELECT 1 FROM plan_items WHERE floor_id = ? LIMIT 1')
  const setFloor = db.prepare('UPDATE floors SET name = ?, width = ?, height = ? WHERE id = ?')
  const addPlan = db.prepare(
    `INSERT INTO plan_items (floor_id, type_id, name, x, y, width, height, rotation)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const addItem = db.prepare('INSERT INTO items (name, category_id, plan_item_id) VALUES (?, ?, ?)')
  let filled = 0
  for (const file of FLOOR_PLANS) {
    const { storeId, floor, planItems, items } = readSeed(file)
    const floorId = firstFloor.get(storeId)?.id
    if (floorId === undefined || hasItems.get(floorId)) continue
    setFloor.run(floor.name, floor.width, floor.height, floorId)
    const ids = new Map()
    for (const p of planItems) {
      const { lastInsertRowid } = addPlan.run(floorId, Number(p.type), p.name ?? '', p.x, p.y, p.width, p.height, p.rotation ?? 0)
      ids.set(p.key, lastInsertRowid)
    }
    for (const i of items) {
      const planItemId = i.planItem ? ids.get(i.planItem) : null
      if (planItemId === undefined) throw new Error(`${file}: no plan item with key ${i.planItem}`)
      addItem.run(i.name, i.categoryId ?? null, planItemId)
    }
    filled++
  }
  return filled
}

export function seed(db) {
  const types = readSeed('floorItemTypes.json')
  const { floor, planItems } = readSeed('store-1000.json')
  const { items } = readSeed('catalog.json')

  tx(db, () => {
    const addType = db.prepare('INSERT INTO floor_item_types (id, name, color) VALUES (?, ?, ?)')
    for (const t of Object.values(types)) addType.run(Number(t.id), t.name, t.color)

    seedChains(db) // the sectors first: the demo store has its own
    db.prepare('INSERT INTO stores (id, name, sector_id, address1, city) VALUES (?, ?, ?, ?, ?)')
      .run(STORE_ID, STORE.name, STORE.sectorId, STORE.address1, STORE.city)
    db.prepare('INSERT INTO floors (id, store_id, name, width, height) VALUES (?, ?, ?, ?, ?)')
      .run(Number(floor.id), STORE_ID, floor.name, floor.width, floor.height)

    const addPlan = db.prepare(
      `INSERT INTO plan_items (id, floor_id, type_id, name, x, y, width, height, rotation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const p of planItems) {
      addPlan.run(Number(p.id), Number(floor.id), Number(p.type), p.name ?? '', p.x, p.y, p.width, p.height, p.rotation ?? 0)
    }

    seedCategories(db) // needs the sectors (seedChains)

    const addItem = db.prepare('INSERT INTO items (name, category_id, plan_item_id) VALUES (?, ?, ?)')
    for (const i of items) addItem.run(i.name, i.categoryId ?? null, i.planItemId ?? null)

    seedStores(db)
    seedFloorPlans(db)
  })
}

/** Delete every row (children first) so the seed can be re-applied. */
export function clear(db) {
  tx(db, () => {
    for (const t of ['items', 'categories', 'plan_items', 'floors', 'stores', 'chains', 'retail_sectors', 'floor_item_types']) {
      db.exec(`DELETE FROM ${t}`)
    }
  })
}
