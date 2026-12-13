// Demo data: floor item types + store 1000 come from the JSON files the
// frontend mocks used; the catalog (categories/items) is a small demo set.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tx } from './connection.js'

const SEED_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../seed')
const readSeed = (name) => JSON.parse(readFileSync(resolve(SEED_DIR, name), 'utf-8'))

const STORE_ID = 1000
const STORE_NAME = 'Demo Store'

export function isEmpty(db) {
  return db.prepare('SELECT COUNT(*) AS n FROM stores').get().n === 0
}

export function seed(db) {
  const types = readSeed('floorItemTypes.json')
  const { floor, planItems } = readSeed('store-1000.json')
  const { categories, items } = readSeed('catalog.json')

  tx(db, () => {
    const addType = db.prepare('INSERT INTO floor_item_types (id, name, color) VALUES (?, ?, ?)')
    for (const t of Object.values(types)) addType.run(Number(t.id), t.name, t.color)

    db.prepare('INSERT INTO stores (id, name) VALUES (?, ?)').run(STORE_ID, STORE_NAME)
    db.prepare('INSERT INTO floors (id, store_id, name, width, height) VALUES (?, ?, ?, ?, ?)')
      .run(Number(floor.id), STORE_ID, floor.name, floor.width, floor.height)

    const addPlan = db.prepare(
      `INSERT INTO plan_items (id, floor_id, type_id, name, x, y, width, height, rotation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const p of planItems) {
      addPlan.run(Number(p.id), Number(floor.id), Number(p.type), p.name ?? '', p.x, p.y, p.width, p.height, p.rotation ? 1 : 0)
    }

    // parents are listed before their children in catalog.json
    const addCat = db.prepare('INSERT INTO categories (id, name, parent_id) VALUES (?, ?, ?)')
    for (const c of categories) addCat.run(c.id, c.name, c.parentId ?? null)

    const addItem = db.prepare('INSERT INTO items (name, category_id, plan_item_id) VALUES (?, ?, ?)')
    for (const i of items) addItem.run(i.name, i.categoryId ?? null, i.planItemId ?? null)
  })
}

/** Delete every row (children first) so the seed can be re-applied. */
export function clear(db) {
  tx(db, () => {
    for (const t of ['items', 'categories', 'plan_items', 'floors', 'stores', 'floor_item_types']) {
      db.exec(`DELETE FROM ${t}`)
    }
  })
}
