import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { MIGRATIONS } from '../src/db/schema.js'
import { tx } from '../src/db/connection.js'

test('migration 2: boolean rotation -> degrees, items keep their placement', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(MIGRATIONS[0])
  db.exec(`
    INSERT INTO stores VALUES (1, 's');
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'f', 20, 20);
    INSERT INTO floor_item_types VALUES (1, 't', '#000000');
    INSERT INTO plan_items (id, floor_id, type_id, x, y, width, height, rotation) VALUES
      (1, 1, 1, 0, 10, 4, 1, 1), (2, 1, 1, 15, 10, 4, 1, 0);
    INSERT INTO items (id, name, plan_item_id) VALUES (1, 'a', 1), (2, 'b', 2), (3, 'c', NULL);
  `)
  tx(db, () => db.exec(MIGRATIONS[1]))

  const rows = db.prepare('SELECT id, x, y, width, height, rotation FROM plan_items ORDER BY id').all().map((r) => ({ ...r }))
  assert.deepEqual(rows, [
    { id: 1, x: -1.5, y: 11.5, width: 4, height: 1, rotation: 90 },
    { id: 2, x: 15, y: 10, width: 4, height: 1, rotation: 0 },
  ])
  const places = db.prepare('SELECT id, plan_item_id FROM items ORDER BY id').all().map((r) => ({ ...r }))
  assert.deepEqual(places, [{ id: 1, plan_item_id: 1 }, { id: 2, plan_item_id: 2 }, { id: 3, plan_item_id: null }])
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
  // the FK from items still points at the rebuilt table
  db.exec('DELETE FROM plan_items WHERE id = 1')
  assert.equal(db.prepare('SELECT plan_item_id FROM items WHERE id = 1').get().plan_item_id, null)
})

test('migration 3: chains table, existing stores have no chain', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(MIGRATIONS[0])
  db.exec(`INSERT INTO stores VALUES (1, 's')`)
  tx(db, () => db.exec(MIGRATIONS[1]))
  tx(db, () => db.exec(MIGRATIONS[2]))

  assert.equal(db.prepare('SELECT chain_id FROM stores WHERE id = 1').get().chain_id, null)
  db.exec(`INSERT INTO chains VALUES (7, 'c'); UPDATE stores SET chain_id = 7`)
  db.exec('DELETE FROM chains WHERE id = 7')
  assert.equal(db.prepare('SELECT chain_id FROM stores WHERE id = 1').get().chain_id, null)
})

test('migration 4: chain ids become text, stores keep their chain, floors survive the rebuild', async () => {
  const { runMigration } = await import('../src/db/connection.js')
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (let v = 0; v < 3; v++) runMigration(db, MIGRATIONS[v], v + 1)
  db.exec(`
    INSERT INTO chains VALUES (7, 'c');
    INSERT INTO stores (id, name, chain_id) VALUES (1, 's', 7), (2, 't', NULL);
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'f', 20, 20);
  `)
  runMigration(db, MIGRATIONS[3], 4)

  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 4)
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1)
  assert.deepEqual({ ...db.prepare('SELECT id, name, sector_id FROM chains').get() }, { id: '7', name: 'c', sector_id: null })
  const stores = db.prepare('SELECT id, chain_id FROM stores ORDER BY id').all().map((r) => ({ ...r }))
  assert.deepEqual(stores, [{ id: 1, chain_id: '7' }, { id: 2, chain_id: null }])
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM floors').get().n, 1)
  // the FKs point at the rebuilt tables
  db.exec(`DELETE FROM chains WHERE id = '7'`)
  assert.equal(db.prepare('SELECT chain_id FROM stores WHERE id = 1').get().chain_id, null)
  db.exec('DELETE FROM stores WHERE id = 1')
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM floors').get().n, 0)
})

test('migration 6: categories get the sector of the stores using them, items keep their category', async () => {
  const { runMigration } = await import('../src/db/connection.js')
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (let v = 0; v < 5; v++) runMigration(db, MIGRATIONS[v], v + 1)
  db.exec(`
    INSERT INTO retail_sectors VALUES ('pharmacy', 'P');
    INSERT INTO chains VALUES ('c1', 'c', 'pharmacy');
    INSERT INTO stores (id, name, chain_id) VALUES (1, 's', 'c1');
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'f', 20, 20);
    INSERT INTO floor_item_types VALUES (1, 't', '#000000');
    INSERT INTO plan_items (id, floor_id, type_id, x, y, width, height) VALUES (1, 1, 1, 0, 0, 1, 1);
    -- 1 > 2: placed in the pharmacy store (via a sub-category); 3: not placed anywhere
    INSERT INTO categories (id, name, parent_id) VALUES (1, 'Pharmacy', NULL), (2, 'Pain', 1), (3, 'Dairy', NULL);
    INSERT INTO items (id, name, category_id, plan_item_id) VALUES (1, 'aspirin', 2, 1), (2, 'milk', 3, NULL);
  `)
  runMigration(db, MIGRATIONS[5], 6)

  const cats = db.prepare('SELECT id, sector_id, parent_id FROM categories ORDER BY id').all().map((r) => ({ ...r }))
  assert.deepEqual(cats, [
    { id: 1, sector_id: 'pharmacy', parent_id: null },
    { id: 2, sector_id: 'pharmacy', parent_id: 1 },
    { id: 3, sector_id: 'supermarket', parent_id: null }, // default, the sector is added
  ])
  assert.equal(db.prepare(`SELECT name FROM retail_sectors WHERE id = 'supermarket'`).get().name, 'Supermarket')
  assert.deepEqual(db.prepare('SELECT category_id FROM items ORDER BY id').all().map((r) => r.category_id), [2, 3])
  // a sub-category must be in its parent's sector
  assert.throws(() => db.exec(`INSERT INTO categories (name, sector_id, parent_id) VALUES ('x', 'supermarket', 1)`), /another retail sector/)
  assert.throws(() => db.exec(`UPDATE categories SET parent_id = 3 WHERE id = 2`), /another retail sector/)
  assert.throws(() => db.exec(`UPDATE categories SET sector_id = 'supermarket' WHERE id = 1`), /sub-categories/)
  // the FKs point at the rebuilt table
  db.exec('DELETE FROM categories WHERE id = 1')
  assert.equal(db.prepare('SELECT parent_id FROM categories WHERE id = 2').get().parent_id, null)
  db.exec('DELETE FROM categories WHERE id = 3')
  assert.equal(db.prepare('SELECT category_id FROM items WHERE id = 2').get().category_id, null)
})

test('migration 5: store sector + address columns, existing stores inherit and keep their floors', async () => {
  const { runMigration } = await import('../src/db/connection.js')
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (let v = 0; v < 4; v++) runMigration(db, MIGRATIONS[v], v + 1)
  db.exec(`
    INSERT INTO retail_sectors VALUES ('supermarket', 'S'), ('pharmacy', 'P');
    INSERT INTO chains VALUES ('c1', 'c', 'supermarket');
    INSERT INTO stores (id, name, chain_id) VALUES (1, 's', 'c1');
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'f', 20, 20);
  `)
  runMigration(db, MIGRATIONS[4], 5)

  assert.deepEqual(
    { ...db.prepare('SELECT sector_id, address1, address2, city FROM stores WHERE id = 1').get() },
    { sector_id: null, address1: null, address2: null, city: null },
  )
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM floors').get().n, 1)
  db.exec(`UPDATE stores SET sector_id = 'pharmacy' WHERE id = 1`)
  assert.throws(() => db.exec(`UPDATE stores SET sector_id = 'nope' WHERE id = 1`), /FOREIGN KEY/)
  db.exec(`DELETE FROM retail_sectors WHERE id = 'pharmacy'`)
  assert.equal(db.prepare('SELECT sector_id FROM stores WHERE id = 1').get().sector_id, null)
})

test('migration 7: each existing plan item gets one partition, new ones get one too, deleted with the item', async () => {
  const { runMigration } = await import('../src/db/connection.js')
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (let v = 0; v < 6; v++) runMigration(db, MIGRATIONS[v], v + 1)
  db.exec(`
    INSERT INTO stores (id, name) VALUES (1, 's');
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'f', 20, 20);
    INSERT INTO floor_item_types VALUES (1, 't', '#000000');
    INSERT INTO plan_items (id, floor_id, type_id, x, y, width, height) VALUES (1, 1, 1, 0, 0, 4, 1), (2, 1, 1, 5, 5, 2, 1);
  `)
  runMigration(db, MIGRATIONS[6], 7)

  const rows = () => db.prepare('SELECT plan_item_id, name, sort_order, width FROM plan_item_partitions ORDER BY plan_item_id')
    .all().map((r) => ({ ...r }))
  assert.deepEqual(rows(), [
    { plan_item_id: 1, name: 'Partition 1', sort_order: 1, width: 1 },
    { plan_item_id: 2, name: 'Partition 1', sort_order: 1, width: 1 },
  ])
  db.exec('INSERT INTO plan_items (id, floor_id, type_id, x, y, width, height) VALUES (3, 1, 1, 9, 9, 1, 1)')
  assert.equal(rows().length, 3)
  db.exec('DELETE FROM plan_items WHERE id = 1')
  assert.deepEqual(rows().map((r) => r.plan_item_id), [2, 3])
  assert.throws(() => db.exec('UPDATE plan_item_partitions SET width = 0'), /CHECK/)
  assert.throws(() => db.exec('UPDATE plan_item_partitions SET width = 13'), /CHECK/)
})

test('migration 8: partition categories, removed with the partition or the category', async () => {
  const { runMigration } = await import('../src/db/connection.js')
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (let v = 0; v < 7; v++) runMigration(db, MIGRATIONS[v], v + 1)
  db.exec(`
    INSERT INTO retail_sectors VALUES ('supermarket', 'S');
    INSERT INTO categories (id, sector_id, name) VALUES (1, 'supermarket', 'a'), (2, 'supermarket', 'b');
    INSERT INTO stores (id, name) VALUES (1, 's');
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'f', 20, 20);
    INSERT INTO floor_item_types VALUES (1, 't', '#000000');
    INSERT INTO plan_items (id, floor_id, type_id, x, y, width, height) VALUES (1, 1, 1, 0, 0, 4, 1);
  `)
  runMigration(db, MIGRATIONS[7], 8)
  const partition = db.prepare('SELECT id FROM plan_item_partitions').get().id
  db.prepare('INSERT INTO partition_categories VALUES (?, 1), (?, 2)').run(partition, partition)
  const count = () => db.prepare('SELECT COUNT(*) AS n FROM partition_categories').get().n
  assert.throws(() => db.prepare('INSERT INTO partition_categories VALUES (?, 3)').run(partition), /FOREIGN KEY/)
  db.exec('DELETE FROM categories WHERE id = 1')
  assert.equal(count(), 1)
  db.exec('DELETE FROM plan_items')
  assert.equal(count(), 0)
})

test('migration 10: products in a category, kept without one when it is deleted', async () => {
  const { runMigration } = await import('../src/db/connection.js')
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (let v = 0; v < 9; v++) runMigration(db, MIGRATIONS[v], v + 1)
  db.exec(`
    INSERT INTO retail_sectors VALUES ('supermarket', 'S');
    INSERT INTO categories (id, sector_id, name, parent_id) VALUES (1, 'supermarket', 'a', NULL), (2, 'supermarket', 'b', 1);
  `)
  runMigration(db, MIGRATIONS[9], 10)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM categories').get().n, 2)
  db.exec(`INSERT INTO products (id, name, category_id) VALUES (1, 'Nutella', 2)`)
  assert.throws(() => db.exec(`INSERT INTO products (name, category_id) VALUES ('x', 3)`), /FOREIGN KEY/)
  db.exec('DELETE FROM categories WHERE id = 2')
  assert.deepEqual({ ...db.prepare('SELECT * FROM products').get() }, { id: 1, name: 'Nutella', category_id: null })
})

test('migration 11: partition products, removed with the partition or the product', async () => {
  const { runMigration } = await import('../src/db/connection.js')
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (let v = 0; v < 10; v++) runMigration(db, MIGRATIONS[v], v + 1)
  db.exec(`
    INSERT INTO products (id, name) VALUES (1, 'a'), (2, 'b');
    INSERT INTO stores (id, name) VALUES (1, 's');
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'f', 20, 20);
    INSERT INTO floor_item_types VALUES (1, 't', '#000000');
    INSERT INTO plan_items (id, floor_id, type_id, x, y, width, height) VALUES (1, 1, 1, 0, 0, 4, 1);
  `)
  runMigration(db, MIGRATIONS[10], 11)
  const partition = db.prepare('SELECT id FROM plan_item_partitions').get().id
  db.prepare('INSERT INTO partition_products VALUES (?, 1), (?, 2)').run(partition, partition)
  const count = () => db.prepare('SELECT COUNT(*) AS n FROM partition_products').get().n
  assert.throws(() => db.prepare('INSERT INTO partition_products VALUES (?, 3)').run(partition), /FOREIGN KEY/)
  db.exec('DELETE FROM products WHERE id = 1')
  assert.equal(count(), 1)
  db.exec('DELETE FROM plan_items')
  assert.equal(count(), 0)
})

test('migration 9: store provision status, stores with a floor plan are published', async () => {
  const { runMigration } = await import('../src/db/connection.js')
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  for (let v = 0; v < 8; v++) runMigration(db, MIGRATIONS[v], v + 1)
  db.exec(`
    INSERT INTO stores (id, name) VALUES (1, 'with plan'), (2, 'empty floor'), (3, 'no floor');
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'f', 20, 20), (2, 2, 'f', 20, 20);
    INSERT INTO floor_item_types VALUES (1, 't', '#000000');
    INSERT INTO plan_items (floor_id, type_id, x, y, width, height) VALUES (1, 1, 0, 0, 4, 1), (1, 1, 5, 5, 2, 1);
  `)
  runMigration(db, MIGRATIONS[8], 9)
  const status = () => db.prepare('SELECT id, provision_status FROM stores ORDER BY id').all().map((r) => ({ ...r }))
  assert.deepEqual(status(), [
    { id: 1, provision_status: 'published' },
    { id: 2, provision_status: 'not-ready' },
    { id: 3, provision_status: 'not-ready' },
  ])
  db.exec(`INSERT INTO stores (id, name) VALUES (4, 'new')`)
  assert.equal(status()[3].provision_status, 'not-ready')
  db.exec(`UPDATE stores SET provision_status = 'not-published' WHERE id = 2`)
  assert.throws(() => db.exec(`UPDATE stores SET provision_status = 'live' WHERE id = 2`), /CHECK/)
  assert.throws(() => db.exec('UPDATE stores SET provision_status = NULL WHERE id = 2'), /NOT NULL/)
})
