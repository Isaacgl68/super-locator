import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildApp } from '../src/app.js'
import { setPartitions } from '../src/db/stores.js'

let app
before(async () => {
  app = await buildApp({ dbFiles: { en: ':memory:', he: ':memory:' }, staticDir: '/nonexistent', logger: false })
})
after(() => app.close())

const get = (url) => app.inject({ method: 'GET', url })
// the floor plans shared by several stores (seed/<lang>/floor-*.json)
const SHARED_PLANS = [...[1, 2, 3, 4, 5, 6].map((n) => `floor-supermarket-${n}`), ...[1, 2, 3, 4].map((n) => `floor-pharmacy-${n}`)]
const seedFile = (lang, name) => JSON.parse(readFileSync(new URL(`../seed/${lang}/${name}.json`, import.meta.url), 'utf-8'))
const send = (method, url, payload) => app.inject({ method, url, payload })

test('seed data is loaded and /live reports it', async () => {
  const res = await get('/live')
  assert.equal(res.statusCode, 200)
  const { en: db, he } = res.json().dbs
  assert.deepEqual(he, db) // the Hebrew database: same demo data, translated
  assert.equal(db.engine, 'sqlite')
  assert.equal(db.stores, 71)
  const shared = SHARED_PLANS.map((name) => seedFile('en', name)).reduce((n, p) => n + p.storeIds.length * p.planItems.length, 0)
  assert.equal(db.planItems, 55 + 35 + shared) // the store 1004 and 1006 demo plans + the shared ones
  assert.ok(db.partitions > db.planItems) // each has at least one, many demo shelves several
})

// the tests below use a small floor with fixed ids in store 1000, in the English database only
test('store 1000 gets the small test floor instead of its demo floor plan', () => {
  const { floor, planItems, items } = JSON.parse(readFileSync(new URL('./fixtures/small-floor.json', import.meta.url), 'utf-8'))
  const db = app.dbs.en
  const floorId = Number(floor.id)
  db.prepare('DELETE FROM items WHERE plan_item_id IN (SELECT id FROM plan_items WHERE floor_id = ?)').run(floorId)
  db.prepare('DELETE FROM plan_items WHERE floor_id = ?').run(floorId)
  db.prepare('UPDATE floors SET name = ?, width = ?, height = ? WHERE id = ?').run(floor.name, floor.width, floor.height, floorId)
  for (const p of planItems) {
    db.prepare('INSERT INTO plan_items (id, floor_id, type_id, name, x, y, width, height, rotation) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(Number(p.id), floorId, Number(p.type), p.name, p.x, p.y, p.width, p.height, p.rotation)
    setPartitions(db, Number(p.id), p.partitions)
  }
  const addItem = db.prepare('INSERT INTO items (name, category_id, plan_item_id) VALUES (?, ?, ?)')
  for (const i of items) addItem.run(i.name, i.categoryId, i.planItemId ?? null)
})

test('GET store keeps the { floor, planItems } contract the frontend uses', async () => {
  const res = await get('/super-api/stores/1000')
  assert.equal(res.statusCode, 200)
  const body = res.json()
  assert.deepEqual(body.floor, { id: '10000', storeId: '1000', name: 'Floor 1', width: 45, height: 30 })
  // All the store's floors (the header floor select); the demo has one per store.
  assert.deepEqual(body.floors, [body.floor])
  assert.deepEqual(body.planItems[1], {
    id: '10001', name: 'milk refrigerator', type: '2001', width: 4, height: 1, rotation: 90, x: -1.5, y: 11.5,
    partitions: [
      { id: body.planItems[1].partitions[0].id, name: 'Milk', order: 1, width: 2, categoryIds: ['101'], productIds: ['65', '105', '106', '107', '108'] },
      { id: body.planItems[1].partitions[1].id, name: 'Cream', order: 2, width: 1, categoryIds: ['10003'], productIds: ['109', '110', '111'] },
      { id: body.planItems[1].partitions[2].id, name: 'Yogurt', order: 3, width: 1, categoryIds: ['10001'], productIds: ['59', '60', '61', '62', '112'] },
    ],
  })
  // a plan item without seeded partitions has the default one
  assert.deepEqual(body.planItems[0].partitions.map(({ name, order, width }) => ({ name, order, width })),
    [{ name: 'Partition 1', order: 1, width: 1 }])
  assert.equal((await get('/super-api/stores/999')).statusCode, 404)
  assert.equal((await get('/super-api/stores/1000?floorId=1')).statusCode, 404)
})

test('floor item types metadata', async () => {
  const types = (await get('/super-api/metadata/floorItemTypes')).json()
  assert.equal(types.length, 50)
  assert.deepEqual(types[0], { id: '2000', name: 'shelf unit', color: '#F44336' })
})

test('search finds an item with its place on the map', async () => {
  const hits = (await get('/super-api/search?q=milk&storeId=1000')).json()
  assert.deepEqual(hits.map((h) => h.name), ['Skim Milk 1L', 'Whole Milk 1L'])
  assert.equal(hits[0].location.planItem.id, '10001')
  assert.equal(hits[0].location.floor.id, '10000')
  assert.equal(hits[0].category.name, 'Milk')
})

test('search by category includes sub-categories, unplaced items have no location', async () => {
  const dairy = (await get('/super-api/search?categoryId=100&storeId=1000')).json()
  assert.equal(dairy.length, 4) // Milk x2, Cheese, Yogurt
  const pantry = (await get('/super-api/search?categoryId=110&storeId=1000')).json()
  assert.equal(pantry.length, 4) // store 1000's placed ones
  // store 1004's pasta, rice, canned, oil, baking and spice shelves
  assert.equal((await get('/super-api/search?categoryId=110&storeId=1004')).json().length, 14)
  const oil = (await get('/super-api/search?categoryId=110&q=olive%20oil&limit=200')).json()
  assert.equal(oil.at(-1).name, 'Olive Oil 500ml')
  assert.equal(oil.at(-1).location, null) // not placed -> sorted last
})

test('store 1004 has the demo supermarket floor plan, its items are found there', async () => {
  const body = (await get('/super-api/stores/1004')).json()
  assert.deepEqual([body.floor.name, body.floor.width, body.floor.height], ['Ground floor', 60, 40])
  assert.equal(body.planItems.length, 55)
  // a middle gondola is two shelves back to back, each named by the aisle it faces
  const left = body.planItems.find((p) => p.name === 'Aisle 1 · Breakfast & cereals')
  const right = body.planItems.find((p) => p.name === 'Aisle 2 · Pasta')
  assert.deepEqual([left.x, left.y, left.width, left.height, left.rotation], [1.5, 9.5, 10, 1, 90])
  assert.deepEqual([right.x - left.x, right.y], [1, 9.5])

  const [bread] = (await get('/super-api/search?q=challah&storeId=1004')).json()
  assert.equal(bread.location.storeId, '1004')
  assert.equal(bread.location.planItem.name, 'Bakery')
  assert.equal(bread.category.name, 'Bakery')
  const fruit = (await get('/super-api/search?categoryId=120&storeId=1004')).json()
  assert.equal(fruit.length, 15) // Fruit + Vegetables sub-categories
  assert.ok(fruit.every((h) => h.location?.storeId === '1004'))

  const { seedFloorPlans } = await import('../src/db/seed.js')
  assert.equal(seedFloorPlans(app.dbs.en), 0) // floors already filled -> skipped
})

test('store 1006 has the demo pharmacy floor plan', async () => {
  const body = (await get('/super-api/stores/1006')).json()
  assert.deepEqual([body.floor.name, body.floor.width, body.floor.height], ['Ground floor', 40, 30])
  assert.equal(body.planItems.length, 35)
  const [hit] = (await get('/super-api/search?q=paracetamol&storeId=1006')).json()
  assert.equal(hit.location.storeId, '1006')
  assert.equal(hit.location.planItem.name, 'Over-the-counter medicines')
  const pharmacy = (await get('/super-api/search?categoryId=300&storeId=1006')).json()
  assert.equal(pharmacy.length, 14) // pain, cold, vitamins, first aid
})

test('categories: one tree per retail sector, roots and sub-categories', async () => {
  // every store type is seeded with 20-25 top-level categories, two levels; supermarket and pharmacy
  // have 500 sub-categories, the others 150-200
  const sectors = (await get('/super-api/metadata/retailSectors')).json()
  let total = 0
  for (const { id: sectorId } of sectors) {
    const roots = (await get(`/super-api/categories/roots?sectorId=${sectorId}`)).json()
    const all = (await get(`/super-api/categories?sectorId=${sectorId}`)).json()
    const subs = all.length - roots.length
    assert.ok(roots.length >= 20 && roots.length <= 25, `${sectorId}: ${roots.length} top-level`)
    const [min, max] = ['supermarket', 'pharmacy'].includes(sectorId) ? [500, 500] : [150, 200]
    assert.ok(subs >= min && subs <= max, `${sectorId}: ${subs} sub-categories`)
    assert.equal(roots.reduce((n, r) => n + r.childCount, 0), subs, `${sectorId}: all subs are under a root`)
    assert.ok(all.every((c) => c.sectorId === sectorId))
    total += all.length
  }
  assert.equal((await get('/super-api/categories')).json().length, total)

  const pharmacy = (await get('/super-api/categories/roots?sectorId=pharmacy')).json()
  assert.deepEqual(pharmacy.find((c) => c.name === 'Pharmacy'), {
    id: '300', name: 'Pharmacy', sectorId: 'pharmacy', parentId: null, childCount: 28, productCount: 0,
  })
  // a similar category in another sector is a category of its own
  const market = (await get('/super-api/categories/roots?sectorId=supermarket')).json()
  const beauty = market.find((c) => c.name === 'Health & Beauty')
  assert.deepEqual([beauty.id, beauty.name], ['210', 'Health & Beauty'])
  assert.notEqual(pharmacy.find((c) => c.name === 'Health & Beauty').id, beauty.id)
  assert.deepEqual((await get('/super-api/categories/roots?sectorId=no-such-type')).json(), [])
  assert.equal((await get('/super-api/categories/roots')).statusCode, 400)

  const dairy = (await get('/super-api/categories/100/children')).json()
  assert.deepEqual(dairy.slice(0, 4).map((c) => c.name), ['Butter & Margarine', 'Cheese', 'Cottage & Soft Cheese', 'Cream & Sour Cream'])
  assert.equal(dairy.length, market.find((c) => c.id === '100').childCount)
  assert.ok(dairy.every((c) => c.parentId === '100' && c.sectorId === 'supermarket' && c.childCount === 0))
  assert.deepEqual((await get('/super-api/categories/101/children')).json(), [])
  assert.equal((await get('/super-api/categories/99999/children')).statusCode, 404)
})

test('categories: search by name within a sector, names that start with it first', async () => {
  const hits = (await get('/super-api/categories/search?sectorId=supermarket&q=fish')).json()
  // "Fish" starts with it, then the names containing it, by name; a top-level one too
  assert.deepEqual(hits.map((h) => h.name), [
    'Fish', 'Bird & Fish Food', 'Canned Tuna & Fish', 'Frozen Fish', 'Herring & Pickled Fish', 'Meat & Fish', 'Smoked Fish',
    'White Fish Fillets', 'Whole Fish',
  ])
  assert.deepEqual(hits[0], {
    id: '142', name: 'Fish', sectorId: 'supermarket', parentId: '140', childCount: 0, productCount: 0, parent: { id: '140', name: 'Meat & Fish' },
  })
  assert.equal(hits.find((h) => h.name === 'Meat & Fish').parent, null)
  assert.equal((await get('/super-api/categories/search?sectorId=supermarket&q=e&limit=10')).json().length, 10)

  const juice = (await get('/super-api/categories/search?sectorId=pharmacy&q=JUICE')).json()
  assert.deepEqual(juice.map((h) => [h.id, h.parent.name]), [['332', 'Snacks & Drinks']]) // not the supermarket one
  const roots = (await get('/super-api/categories/search?sectorId=pharmacy&q=pharm')).json()
  assert.deepEqual(roots.map((h) => [h.name, h.parent]), [['Pharmacy', null]])
  assert.deepEqual((await get('/super-api/categories/search?sectorId=pharmacy&q=%25')).json(), [])
  assert.equal((await get('/super-api/categories/search?sectorId=pharmacy')).statusCode, 400)
})

test('products: the level under the sub-categories, loaded per category', async () => {
  const all = (await get('/super-api/categories')).json()
  assert.equal(all.reduce((n, c) => n + c.productCount, 0), 655)
  assert.ok(all.every((c) => c.parentId !== null || c.productCount === 0)) // only in sub-categories

  const snacks = (await get('/super-api/categories/181/products')).json()
  assert.deepEqual(snacks.map((p) => p.name), ['Apropo', 'Bamba', 'Bisli', 'Cheetos', 'Kefli'])
  assert.deepEqual(snacks[1], { id: '3', name: 'Bamba', categoryId: '181' })
  assert.equal(all.find((c) => c.id === '181').productCount, 5)
  const spreads = all.find((c) => c.name === 'Chocolate Spreads')
  assert.ok((await get(`/super-api/categories/${spreads.id}/products`)).json().some((p) => p.name === 'Nutella'))

  assert.deepEqual((await get('/super-api/categories/100/products')).json(), []) // not its sub-categories' ones
  assert.equal((await get('/super-api/categories/99999/products')).statusCode, 404)
})

test('shared floor plans: each of their stores has its own copy, valid and published', async () => {
  const plans = SHARED_PLANS.map((name) => seedFile('en', name))
  assert.equal(new Set(plans.map((p) => `${p.floor.width}x${p.floor.height}`)).size, 10) // all of different sizes
  const linked = plans.flatMap((p) => p.storeIds)
  assert.equal(new Set(linked).size, linked.length) // a store has one floor plan
  const floorIds = new Set()
  for (const [i, plan] of plans.entries()) {
    const boxes = plan.planItems.map(({ key, x, y, width, height, rotation }) => {
      const [w, h] = rotation === 90 ? [height, width] : [width, height]
      return { key, left: x + (width - w) / 2, top: y + (height - h) / 2, w, h }
    })
    for (const [j, a] of boxes.entries()) {
      assert.ok(a.left >= 0 && a.top >= 0 && a.left + a.w <= plan.floor.width && a.top + a.h <= plan.floor.height, `${SHARED_PLANS[i]}: ${a.key} outside`)
      for (const b of boxes.slice(j + 1)) {
        assert.ok(a.left >= b.left + b.w || b.left >= a.left + a.w || a.top >= b.top + b.h || b.top >= a.top + a.h, `${SHARED_PLANS[i]}: ${a.key} overlaps ${b.key}`)
      }
    }
    const productIds = new Set(plan.planItems.flatMap((p) => p.partitions).flatMap((p) => p.productIds ?? []))
    for (const storeId of plan.storeIds) {
      const { store, floors, floor, planItems, catalog } = (await get(`/super-api/he/stores/${storeId}`)).json() // Hebrew: not changed by the other tests
      assert.equal(store.provisionStatus, 'published')
      assert.equal(store.effectiveSectorId, SHARED_PLANS[i].split('-')[1])
      assert.equal(floors.length, 1)
      assert.deepEqual([floor.width, floor.height, planItems.length], [plan.floor.width, plan.floor.height, plan.planItems.length])
      assert.equal(catalog.products.length, productIds.size)
      floorIds.add(floor.id)
    }
  }
  assert.equal(floorIds.size, linked.length)
})

test('demo floor plans have products in their partitions, of the store\'s own type', async () => {
  const categories = new Map((await get('/super-api/categories')).json().map((c) => [c.id, c]))
  for (const [storeId, sector, min] of [[1000, 'supermarket', 20], [1004, 'supermarket', 300], [1006, 'pharmacy', 180]]) {
    const { planItems, catalog } = (await get(`/super-api/stores/${storeId}`)).json()
    const known = new Map(catalog.products.map((p) => [p.id, p]))
    const ids = planItems.flatMap((p) => p.partitions).flatMap((p) => p.productIds)
    assert.ok(ids.length >= min, `store ${storeId}: ${ids.length} products`)
    for (const id of ids) assert.equal(categories.get(known.get(id).categoryId).sectorId, sector)
  }
  const { planItems, catalog } = (await get('/super-api/stores/1004')).json()
  const chips = planItems.find((p) => p.name === 'Aisle 4 · Snacks & chips').partitions[0]
  assert.ok(chips.productIds.map((id) => catalog.products.find((p) => p.id === id).name).includes('Bamba'))
})

test('seedPartitionProducts fills only partitions without products, and is safe to repeat', async () => {
  const { openDb, tx } = await import('../src/db/connection.js')
  const { seed, seedPartitionProducts } = await import('../src/db/seed.js')
  const db = openDb(':memory:')
  seed(db)
  const count = () => db.prepare('SELECT COUNT(*) AS n FROM partition_products').get().n
  const all = count()
  assert.equal(tx(db, () => seedPartitionProducts(db)), 0)
  db.exec('DELETE FROM partition_products')
  const partition = db.prepare("SELECT id FROM plan_item_partitions WHERE name = 'Popcorn' ORDER BY id").get().id
  db.prepare('INSERT INTO partition_products VALUES (?, 1)').run(partition) // the admin's own choice stays
  tx(db, () => seedPartitionProducts(db))
  assert.deepEqual(db.prepare('SELECT product_id FROM partition_products WHERE partition_id = ?').all(partition).map((r) => r.product_id), [1])
  assert.equal(count(), all - 3 + 1) // popcorn's three seeded ones are not added
  db.close()
})

test('search tree: matching categories and products with the categories above them', async () => {
  const search = async (q, more = '') => (await get(`/super-api/categories/searchTree?sectorId=supermarket&q=${q}${more}`)).json()
  // a product: its category and the ones above, not marked as matches
  const bamba = await search('BAMB')
  assert.deepEqual(bamba.products, [{ id: '3', name: 'Bamba', categoryId: '181', category: { id: '181', name: 'Salty Snacks' } }])
  assert.deepEqual(bamba.categories.map((c) => [c.name, c.match]), [['Salty Snacks', false], ['Snacks & Sweets', false]])
  assert.equal(bamba.categories[0].productCount, 5) // the real counts, not only what matched
  assert.equal(bamba.truncated, false)
  // categories and products together, names that start with it first
  const choc = await search('chocolate')
  assert.ok(choc.categories.some((c) => c.name === 'Chocolate Spreads' && c.match))
  assert.ok(choc.categories.some((c) => c.name === 'Breakfast' && !c.match))
  assert.deepEqual(choc.products.map((p) => p.name), ['Elite Milk Chocolate'])
  const ids = new Set(choc.categories.map((c) => c.id))
  assert.ok(choc.categories.every((c) => c.parentId === null || ids.has(c.parentId)))

  const cut = await search('e', '&limit=5')
  assert.deepEqual([cut.truncated, cut.categories.filter((c) => c.match).length, cut.products.length], [true, 5, 5])
  assert.deepEqual(await search('%25%25'), { categories: [], products: [], truncated: false })
  const other = (await get('/super-api/categories/searchTree?sectorId=pharmacy&q=nutella')).json()
  assert.deepEqual(other.products, [])
  assert.equal((await get('/super-api/categories/searchTree?q=bamba')).statusCode, 400)
})

test('admin: products are created, changed, moved and deleted', async () => {
  const url = '/super-api/admin/products'
  const res = await send('POST', url, { name: 'Test Bar', categoryId: 181 })
  assert.equal(res.statusCode, 201)
  const { id } = res.json()
  assert.deepEqual(res.json(), { id, name: 'Test Bar', categoryId: '181' })
  const moved = await send('PATCH', `${url}/${id}`, { name: 'Test Bar 2', categoryId: 182 })
  assert.deepEqual(moved.json(), { id, name: 'Test Bar 2', categoryId: '182' })
  assert.ok((await get('/super-api/categories/182/products')).json().some((p) => p.id === id))

  assert.equal((await send('POST', url, { name: 'X' })).statusCode, 400)
  assert.equal((await send('POST', url, { name: '', categoryId: 181 })).statusCode, 400)
  assert.equal((await send('POST', url, { name: 'X', categoryId: 999999 })).statusCode, 409)
  assert.equal((await send('POST', url, { name: 'X', categoryId: 180 })).statusCode, 409) // top level
  assert.equal((await send('PATCH', `${url}/${id}`, { categoryId: 180 })).statusCode, 409)
  assert.equal((await send('PATCH', `${url}/999999`, { name: 'X' })).statusCode, 404)

  // its category becomes top level: it can still be renamed there
  const root = (await send('POST', '/super-api/admin/categories', { name: 'Tmp', sectorId: 'toys' })).json()
  const sub = (await send('POST', '/super-api/admin/categories', { name: 'Tmp sub', parentId: Number(root.id) })).json()
  await send('PATCH', `${url}/${id}`, { categoryId: Number(sub.id) })
  await send('DELETE', `/super-api/admin/categories/${root.id}`)
  assert.equal((await send('PATCH', `${url}/${id}`, { name: 'Y', categoryId: Number(sub.id) })).statusCode, 200)
  await send('DELETE', `/super-api/admin/categories/${sub.id}`)

  assert.equal((await send('DELETE', `${url}/${id}`)).statusCode, 204)
  assert.equal((await send('DELETE', `${url}/${id}`)).statusCode, 404)
})

test('admin: categories are created in a sector, sub-categories stay in their parent\'s', async () => {
  const url = '/super-api/admin/categories'
  const root = await send('POST', url, { name: 'Toys', sectorId: 'toys' })
  assert.equal(root.statusCode, 201)
  const { id } = root.json()
  assert.deepEqual(root.json(), { id, name: 'Toys', sectorId: 'toys', parentId: null, childCount: 0, productCount: 0 })
  // sectorId taken from the parent
  const sub = (await send('POST', url, { name: 'Puzzles', parentId: Number(id) })).json()
  assert.deepEqual([sub.sectorId, sub.parentId], ['toys', id])
  assert.equal((await get(`/super-api/categories/${id}/children`)).json().length, 1)

  assert.equal((await send('POST', url, { name: 'X' })).statusCode, 400) // no sector, no parent
  assert.equal((await send('POST', url, { name: 'X', sectorId: 'no-such-sector' })).statusCode, 409)
  assert.equal((await send('POST', url, { name: 'X', parentId: 99999 })).statusCode, 409)
  assert.equal((await send('POST', url, { name: 'X', sectorId: 'pharmacy', parentId: Number(id) })).statusCode, 409)
  // a parent in another sector, itself, or its own sub-category -> 409
  assert.equal((await send('PATCH', `${url}/${sub.id}`, { parentId: 100 })).statusCode, 409)
  assert.equal((await send('PATCH', `${url}/${id}`, { parentId: Number(id) })).statusCode, 409)
  assert.equal((await send('PATCH', `${url}/${id}`, { parentId: Number(sub.id) })).statusCode, 409)
  // the levels are fixed (category > sub-category > product): nothing under a sub-category, by adding or moving
  assert.equal((await send('POST', url, { name: 'X', parentId: Number(sub.id) })).statusCode, 409)
  const other = (await send('POST', url, { name: 'Other', sectorId: 'toys' })).json()
  assert.equal((await send('PATCH', `${url}/${other.id}`, { parentId: Number(sub.id) })).statusCode, 409)
  assert.equal((await send('PATCH', `${url}/${id}`, { parentId: Number(other.id) })).statusCode, 409) // it has a sub-category
  assert.equal((await send('DELETE', `${url}/${other.id}`)).statusCode, 204)
  assert.equal((await send('PATCH', `${url}/181`, { parentId: null })).statusCode, 409) // it has products
  assert.equal((await send('PATCH', `${url}/181`, { name: 'Salty Snacks', parentId: 180 })).statusCode, 200) // not moved
  // the sector is fixed: not a patch field, so it is dropped (Fastify removes unknown properties)
  assert.equal((await send('PATCH', `${url}/${id}`, { name: 'Toys', sectorId: 'pharmacy' })).json().sectorId, 'toys')

  // move it to the top level and back
  assert.equal((await send('PATCH', `${url}/${sub.id}`, { parentId: null })).json().parentId, null)
  assert.equal((await send('PATCH', `${url}/${sub.id}`, { parentId: Number(id), name: 'Jigsaws' })).json().name, 'Jigsaws')
  assert.equal((await send('PATCH', `${url}/99999`, { parentId: Number(id) })).statusCode, 404)
  assert.equal((await send('DELETE', `${url}/${sub.id}`)).statusCode, 204)
  assert.equal((await send('DELETE', `${url}/${id}`)).statusCode, 204)
})

test('search treats % and _ literally', async () => {
  assert.deepEqual((await get('/super-api/search?q=%25&storeId=1004')).json().map((h) => h.name), ['Fresh Milk 3% 1L', 'Low-fat Milk 1% 1L'])
  assert.deepEqual((await get('/super-api/search?q=_')).json(), [])
  assert.equal((await get('/super-api/search?q=MILK&storeId=1000')).json().length, 2) // case-insensitive
})

test('admin: move a plan item and the item location follows', async () => {
  const patch = await send('PATCH', '/super-api/admin/plan-items/10001', { x: 20, rotation: 45.5 })
  assert.equal(patch.statusCode, 200)
  assert.equal(patch.json().x, 20)
  assert.equal(patch.json().rotation, 45.5)
  const [hit] = (await get('/super-api/search?q=cheddar')).json()
  assert.equal(hit.location.planItem.x, 20)
})

test('admin: create and delete plan item, deleting unplaces its items', async () => {
  const created = await send('POST', '/super-api/admin/floors/10000/plan-items', { type: 2004, x: 5, y: 5, width: 2, height: 2 })
  assert.equal(created.statusCode, 201)
  const planId = Number(created.json().id)

  const item = await send('POST', '/super-api/admin/items', { name: 'Test Soap', planItemId: planId })
  assert.equal(item.statusCode, 201)
  assert.equal((await get('/super-api/search?q=test soap')).json()[0].location.planItem.id, String(planId))

  assert.equal((await send('DELETE', `/super-api/admin/plan-items/${planId}`)).statusCode, 204)
  assert.equal((await get('/super-api/search?q=test soap')).json()[0].location, null)
  assert.equal((await send('DELETE', `/super-api/admin/plan-items/${planId}`)).statusCode, 404)
})

test('admin: validation and constraint errors', async () => {
  const noBody = await send('POST', '/super-api/admin/floors/10000/plan-items', { type: 2000, x: 1, y: 1, width: 0, height: 1 })
  assert.equal(noBody.statusCode, 400)
  const badType = await send('POST', '/super-api/admin/floors/10000/plan-items', { type: 99999, x: 1, y: 1, width: 1, height: 1 })
  assert.equal(badType.statusCode, 409) // unknown floor item type -> foreign key
  const inUse = await send('DELETE', '/super-api/admin/floor-item-types/2000')
  assert.equal(inUse.statusCode, 409) // a plan item still uses it
  assert.equal((await send('POST', '/super-api/admin/floors/777/plan-items', { type: 2000, x: 1, y: 1, width: 1, height: 1 })).statusCode, 404)
  assert.equal((await send('PATCH', '/super-api/admin/items/1', {})).statusCode, 400) // empty patch
  assert.equal((await send('PATCH', '/super-api/admin/plan-items/10000', { rotation: 360 })).statusCode, 400)
})

test('admin: deleting a category keeps its items and sub-categories', async () => {
  assert.equal((await send('DELETE', '/super-api/admin/categories/100')).statusCode, 204)
  const cats = (await get('/super-api/categories')).json()
  assert.equal(cats.find((c) => c.id === '101').parentId, null)
  const [milk] = (await get('/super-api/search?q=whole milk&storeId=1000')).json()
  assert.equal(milk.category.id, '101')
})

test('admin: save a whole floor plan (update, create, delete in one go)', async () => {
  const floor = await send('POST', '/super-api/admin/stores/1000/floors', { name: 'Plan test', width: 10, height: 10 })
  const floorId = floor.json().id
  const a = (await send('POST', `/super-api/admin/floors/${floorId}/plan-items`, { type: 2000, x: 1, y: 1, width: 2, height: 1 })).json()
  const b = (await send('POST', `/super-api/admin/floors/${floorId}/plan-items`, { type: 2000, x: 3, y: 3, width: 2, height: 1 })).json()

  const res = await send('PUT', `/super-api/admin/floors/${floorId}/plan`, {
    name: 'Plan test 2',
    width: 12,
    planItems: [
      { type: '2001', name: 'new one', x: 0.5, y: 2, width: 1, height: 3, rotation: 90 },
      { id: a.id, type: '2000', name: 'moved', x: 6, y: 7, width: 2, height: 1, rotation: 0 },
    ],
  })
  assert.equal(res.statusCode, 200)
  const body = res.json()
  assert.deepEqual(body.floor, { id: floorId, storeId: '1000', name: 'Plan test 2', width: 12, height: 10 })
  assert.equal(body.planItems.length, 2)
  assert.equal(body.planItems[0].name, 'new one')
  assert.equal(body.planItems[0].x, 0.5)
  assert.equal(body.planItems[0].rotation, 90)
  const { partitions, ...moved } = body.planItems[1]
  assert.deepEqual(moved, { id: a.id, name: 'moved', type: '2000', x: 6, y: 7, width: 2, height: 1, rotation: 0 })
  assert.deepEqual(partitions, a.partitions) // not sent -> kept

  const stored = (await get(`/super-api/stores/1000?floorId=${floorId}`)).json()
  assert.deepEqual(stored.planItems.map((p) => p.id).sort(), body.planItems.map((p) => p.id).sort())
  assert.ok(!stored.planItems.some((p) => p.id === b.id)) // not listed -> deleted
})

test('admin: plan item partitions (default one, create/update/reorder/delete, at least one)', async () => {
  const floor = (await send('POST', '/super-api/admin/stores/1000/floors', { name: 'Partitions', width: 10, height: 10 })).json()
  const item = (await send('POST', `/super-api/admin/floors/${floor.id}/plan-items`, { type: 2000, x: 1, y: 1, width: 4, height: 1 })).json()
  assert.equal(item.partitions.length, 1)
  const [first] = item.partitions
  assert.deepEqual({ ...first, id: undefined }, { id: undefined, name: 'Partition 1', order: 1, width: 1, categoryIds: [], productIds: [] })

  // add two, the new ones first; then the order is the list order
  const url = `/super-api/admin/plan-items/${item.id}`
  let res = await send('PATCH', url, { partitions: [{ name: 'A', width: 2 }, { name: 'B' }, { id: first.id, name: 'Renamed', width: 12 }] })
  assert.equal(res.statusCode, 200)
  const parts = res.json().partitions
  assert.deepEqual(parts.map(({ name, order, width }) => [name, order, width]), [['A', 1, 2], ['B', 2, 1], ['Renamed', 3, 12]])
  assert.equal(parts[2].id, first.id) // updated, not re-created

  // reorder + delete one (not listed) through the whole-plan save
  res = await send('PUT', `/super-api/admin/floors/${floor.id}/plan`, {
    planItems: [{ id: item.id, type: 2000, x: 1, y: 1, width: 4, height: 1, partitions: [{ id: parts[2].id, name: 'Renamed' }, { id: parts[0].id, name: 'A', width: 2 }] }],
  })
  assert.equal(res.statusCode, 200)
  const saved = res.json().planItems[0].partitions
  assert.deepEqual(saved.map(({ id, name, order, width }) => [id, name, order, width]), [[parts[2].id, 'Renamed', 1, 1], [parts[0].id, 'A', 2, 2]])

  // the last one can't be deleted; widths must be > 0; another item's partition -> 400
  assert.equal((await send('PATCH', url, { partitions: [] })).statusCode, 400)
  // widths: whole numbers 1-12
  for (const width of [0, 13, 1.5, -1]) {
    assert.equal((await send('PATCH', url, { partitions: [{ name: 'Z', width }] })).statusCode, 400, `width ${width}`)
  }
  const otherPartition = (await get('/super-api/stores/1000')).json().planItems[0].partitions[0].id
  assert.equal((await send('PATCH', url, { partitions: [{ id: otherPartition, name: 'X' }] })).statusCode, 400)
  assert.equal((await send('PATCH', url, { partitions: [{ id: parts[0].id }, { id: parts[0].id }] })).statusCode, 400)
  assert.equal((await get(`/super-api/stores/1000?floorId=${floor.id}`)).json().planItems[0].partitions.length, 2)

  // a new plan item can come with its partitions
  const withParts = (await send('POST', `/super-api/admin/floors/${floor.id}/plan-items`, {
    type: 2000, x: 5, y: 5, width: 2, height: 1, partitions: [{ name: 'L' }, { name: 'R' }],
  })).json()
  assert.deepEqual(withParts.partitions.map((p) => p.name), ['L', 'R'])
})

test('admin: partition categories (0..n, any level; kept when left out; removed with the category)', async () => {
  const floor = (await send('POST', '/super-api/admin/stores/1000/floors', { name: 'Partition cats', width: 10, height: 10 })).json()
  const item = (await send('POST', `/super-api/admin/floors/${floor.id}/plan-items`, {
    type: 2000, x: 1, y: 1, width: 4, height: 1,
    partitions: [{ name: 'Pantry', categoryIds: ['112', 110, '111', 111] }, { name: 'Empty' }],
  })).json()
  // ids as strings, ascending, no duplicates; a top-level category and its sub-categories both allowed
  assert.deepEqual(item.partitions.map((p) => p.categoryIds), [['110', '111', '112'], []])

  const url = `/super-api/admin/plan-items/${item.id}`
  const [dairy, empty] = item.partitions
  // left out = kept; [] = none
  let res = await send('PATCH', url, { partitions: [{ id: dairy.id, name: 'Dairy' }, { id: empty.id, categoryIds: ['142'] }] })
  assert.deepEqual(res.json().partitions.map((p) => p.categoryIds), [['110', '111', '112'], ['142']])
  res = await send('PATCH', url, { partitions: [{ id: dairy.id, categoryIds: [] }, { id: empty.id }] })
  assert.deepEqual(res.json().partitions.map((p) => p.categoryIds), [[], ['142']])

  // unknown category -> 409, nothing changed
  assert.equal((await send('PATCH', url, { partitions: [{ id: dairy.id, categoryIds: ['999999'] }] })).statusCode, 409)
  const stored = () => get(`/super-api/stores/1000?floorId=${floor.id}`).then((r) => r.json().planItems[0].partitions)
  assert.deepEqual((await stored()).map((p) => p.categoryIds), [[], ['142']])

  // deleting a category removes its links
  const cat = (await send('POST', '/super-api/admin/categories', { name: 'Temp', sectorId: 'supermarket' })).json()
  await send('PATCH', url, { partitions: [{ id: dairy.id, categoryIds: [cat.id, '101'] }, { id: empty.id }] })
  assert.equal((await send('DELETE', `/super-api/admin/categories/${cat.id}`)).statusCode, 204)
  assert.deepEqual((await stored()).map((p) => p.categoryIds), [['101'], ['142']])
})

test('admin: partition products, next to categories; the store carries the names of both', async () => {
  const post = async (url, payload) => (await send('POST', `/super-api/admin${url}`, payload)).json()
  const floor = await post('/stores/1000/floors', { name: 'Partition products', width: 10, height: 10 })
  const top = await post('/categories', { name: 'Top', sectorId: 'supermarket' })
  const sub = await post('/categories', { name: 'Sub', parentId: top.id })
  const a = await post('/products', { name: 'A', categoryId: sub.id })
  const b = await post('/products', { name: 'B', categoryId: sub.id })
  const item = await post(`/floors/${floor.id}/plan-items`, {
    type: 2000, x: 1, y: 1, width: 4, height: 1, partitions: [{ name: 'P', productIds: [b.id, a.id, a.id] }],
  })
  const partition = item.partitions[0]
  assert.deepEqual([partition.categoryIds, partition.productIds], [[], [a.id, b.id]])

  // the names, with the categories above a product (none of which is picked here)
  const stored = () => get(`/super-api/stores/1000?floorId=${floor.id}`).then((r) => r.json())
  let { catalog } = await stored()
  assert.deepEqual(catalog.categories.map((c) => c.id).sort(), [top.id, sub.id].sort())
  assert.deepEqual(catalog.products, [a, b])

  // a sub-category and a product in it at once; products left out = kept
  const url = `/super-api/admin/plan-items/${item.id}`
  let res = await send('PATCH', url, { partitions: [{ id: partition.id, categoryIds: [sub.id] }] })
  assert.deepEqual([res.json().partitions[0].categoryIds, res.json().partitions[0].productIds], [[sub.id], [a.id, b.id]])
  // unknown product -> 409, nothing changed
  assert.equal((await send('PATCH', url, { partitions: [{ id: partition.id, productIds: ['999999'] }] })).statusCode, 409)
  // a deleted product goes away; one whose category is deleted stays
  await send('DELETE', `/super-api/admin/products/${a.id}`)
  await send('DELETE', `/super-api/admin/categories/${sub.id}`)
  const after = await stored()
  assert.deepEqual([after.planItems[0].partitions[0].categoryIds, after.planItems[0].partitions[0].productIds], [[], [b.id]])
  assert.deepEqual(after.catalog, { categories: [], products: [{ ...b, categoryId: null }] })
  await send('DELETE', `/super-api/admin/products/${b.id}`)
  await send('DELETE', `/super-api/admin/categories/${top.id}`)
})

test('admin: saving a floor plan is all or nothing', async () => {
  const url = '/super-api/admin/floors/10000/plan'
  const before = (await get('/super-api/stores/1000')).json()
  const keep = before.planItems.map(({ id, type, x, y, width, height }) => ({ id, type, x, y, width, height }))
  // a plan item of another floor / listed twice -> 400, nothing changed
  assert.equal((await send('PUT', url, { name: 'X', planItems: [...keep, { id: '999999', type: 2000, x: 0, y: 0, width: 1, height: 1 }] })).statusCode, 400)
  assert.equal((await send('PUT', url, { name: 'X', planItems: [...keep, keep[0]] })).statusCode, 400)
  // unknown type -> 409
  assert.equal((await send('PUT', url, { name: 'X', planItems: [{ type: 99999, x: 0, y: 0, width: 1, height: 1 }] })).statusCode, 409)
  assert.deepEqual((await get('/super-api/stores/1000')).json(), before)
  assert.equal((await send('PUT', '/super-api/admin/floors/777/plan', { planItems: [] })).statusCode, 404)
})

test('chains: 25 seeded chains with UUID ids and a sector; the demo store is independent', async () => {
  const chains = (await get('/super-api/chains')).json()
  assert.equal(chains.length, 25)
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
  for (const c of chains) {
    assert.match(c.id, uuid)
    assert.equal(typeof c.sectorId, 'string')
  }
  const shufersal = chains.find((c) => c.name === 'Shufersal')
  assert.deepEqual(shufersal, { id: shufersal.id, name: 'Shufersal', sectorId: 'supermarket', storeCount: 25 })
  const storeList = (await get('/super-api/stores')).json()
  assert.equal(storeList.length, 71)
  assert.deepEqual(storeList[0], {
    id: '1000', name: 'Sonya Superstore', chainId: null, sectorId: 'supermarket', effectiveSectorId: 'supermarket',
    address1: 'Ahuza St 116', address2: null, city: "Ra'anana", provisionStatus: 'published',
  })
  // all have a demo floor plan and are published, except three without one: two not ready, one not published
  const idsWith = (status) => storeList.filter((s) => s.provisionStatus === status).map((s) => s.id)
  assert.deepEqual(idsWith('not-ready'), ['1007', '1029'])
  assert.deepEqual(idsWith('not-published'), ['1070'])
  assert.equal(idsWith('published').length, 68)
  const pharm = chains.find((c) => c.name === 'Super-Pharm')
  assert.equal(pharm.storeCount, 25)
  assert.equal(chains.find((c) => c.name === 'Victory').storeCount, 20)
  assert.deepEqual(storeList.find((s) => s.id === '1006'), {
    id: '1006', name: 'Super-Pharm Dizengoff Center', chainId: pharm.id, sectorId: null, effectiveSectorId: 'pharmacy',
    address1: 'Dizengoff St 50', address2: 'Dizengoff Center, Gate 3', city: 'Tel Aviv-Yafo', provisionStatus: 'published',
  })
  // a store without a floor plan has one empty floor, so the floor editor can open it
  const seeded = (await get('/super-api/stores/1007')).json()
  assert.equal(seeded.floors.length, 1)
  assert.deepEqual(seeded.planItems, [])

  const sectors = (await get('/super-api/metadata/retailSectors')).json()
  const sectorIds = new Set(sectors.map((t) => t.id))
  assert.ok(sectors.some((t) => t.id === 'pharmacy' && t.name === 'Pharmacy & Drugstore'))
  for (const c of chains) assert.ok(sectorIds.has(c.sectorId), c.name)
})

test('store finder: sectors, chains, cities and stores filtered on the server', async () => {
  const list = async (path, params = {}, base = '/super-api') => {
    const res = await get(`${base}${path}?${new URLSearchParams(params)}`)
    assert.equal(res.statusCode, 200, res.body)
    return res.json()
  }
  const names = (rows) => rows.map((r) => r.name)

  // name contains, any case; % is literal, blank = no filter
  assert.deepEqual(names(await list('/metadata/retailSectors', { q: 'PHARM' })), ['Pharmacy & Drugstore'])
  assert.deepEqual(names(await list('/chains', { q: 'FERSAL' })), ['Shufersal'])
  assert.deepEqual(await list('/chains', { q: '%' }), [])
  assert.equal((await list('/chains', { q: ' ' })).length, (await list('/chains')).length)
  assert.deepEqual(await list('/cities', { q: 'AVIV' }), ['Tel Aviv-Yafo'])
  assert.deepEqual(await list('/cities', { q: 'אביב' }, '/super-api/he'), ['תל אביב-יפו'])

  // the sector narrows the chains
  const pharmacies = await list('/chains', { sectorId: 'pharmacy' })
  assert.ok(pharmacies.length > 0 && pharmacies.every((c) => c.sectorId === 'pharmacy'))
  assert.deepEqual(await list('/chains', { sectorId: 'pharmacy', q: 'shufersal' }), [])

  // stores by any combination; the sector is the effective one (inherited from the chain)
  const pharm = pharmacies.find((c) => c.name === 'Super-Pharm')
  const all = await list('/stores')
  assert.deepEqual(await list('/stores', { sectorId: 'pharmacy' }), all.filter((s) => s.effectiveSectorId === 'pharmacy'))
  assert.deepEqual(await list('/stores', { city: 'haifa' }), all.filter((s) => s.city === 'Haifa'))
  const both = all.filter((s) => s.city === 'Haifa' && s.chainId === pharm.id)
  assert.ok(both.length > 0)
  assert.deepEqual(await list('/stores', { sectorId: 'pharmacy', chainId: pharm.id, city: 'Haifa' }), both)
  assert.deepEqual(await list('/stores', { sectorId: 'supermarket', chainId: pharm.id }), [])

  // q: every word is in the name or the address, any order and case
  assert.deepEqual(names(await list('/stores', { q: 'ahuza SONYA' })), ['Sonya Superstore'])
  assert.deepEqual(names(await list('/stores', { q: 'סוניה אחוזה' }, '/super-api/he')), ['סופרסטור סוניה'])
  assert.deepEqual(await list('/stores', { q: 'sonya haifa' }), [])
  assert.deepEqual(await list('/stores', { q: '%' }), [])
  assert.deepEqual(await list('/stores', { q: ' ' }), all)
  assert.deepEqual(await list('/stores', { q: 'sonya', city: 'Haifa' }), [])

  // cities: only those with such stores, each once
  const cities = await list('/cities', { chainId: pharm.id, sectorId: 'pharmacy' })
  assert.deepEqual([...cities].sort(), [...new Set(all.filter((s) => s.chainId === pharm.id).map((s) => s.city))].sort())

  assert.equal((await get('/super-api/stores?chainId=nope')).statusCode, 400)

  // a store with its own sector makes its chain show up under that sector too
  const { id } = (await send('POST', '/super-api/admin/stores', { name: 'Toy corner', chainId: pharm.id, sectorId: 'toys' })).json()
  assert.ok(names(await list('/chains', { sectorId: 'toys' })).includes('Super-Pharm'))
  assert.equal((await send('DELETE', `/super-api/admin/stores/${id}`)).statusCode, 204)
})

test('withStores leaves out the sectors and chains that have no stores', async () => {
  for (const base of ['/super-api', '/super-api/he']) {
    const list = async (path) => (await get(base + path)).json()
    const all = await list('/stores')
    const [sectors, chains] = [await list('/metadata/retailSectors'), await list('/chains')]
    const withStores = sectors.filter((x) => all.some((s) => s.effectiveSectorId === x.id))
    assert.ok(withStores.length > 0 && withStores.length < sectors.length)
    assert.deepEqual(await list('/metadata/retailSectors?withStores=true'), withStores)
    assert.ok(chains.some((c) => !c.storeCount))
    assert.deepEqual(await list('/chains?withStores=true'), chains.filter((c) => c.storeCount))
    assert.deepEqual(await list('/chains?withStores=false'), chains)
  }

  // with a sector: chains with stores of that effective sector, not only chains of it
  const names = async (sectorId) => (await get(`/super-api/chains?withStores=true&sectorId=${sectorId}`)).json().map((c) => c.name)
  const chain = (await send('POST', '/super-api/admin/chains', { name: 'Toy Box', sectorId: 'toys' })).json()
  assert.ok(!(await names('toys')).includes('Toy Box'))
  const store = (await send('POST', '/super-api/admin/stores', { name: 'Shop', chainId: chain.id, sectorId: 'pharmacy' })).json()
  assert.ok(!(await names('toys')).includes('Toy Box'))
  assert.ok((await names('pharmacy')).includes('Toy Box'))
  await send('PATCH', `/super-api/admin/stores/${store.id}`, { sectorId: null }) // the chain's
  assert.ok((await names('toys')).includes('Toy Box'))
  assert.equal((await send('DELETE', `/super-api/admin/stores/${store.id}`)).statusCode, 204)
  assert.equal((await send('DELETE', `/super-api/admin/chains/${chain.id}`)).statusCode, 204)
})

test('seedChains is idempotent and keeps other data', async () => {
  const { seedChains } = await import('../src/db/seed.js')
  assert.deepEqual(seedChains(app.dbs.en), { sectors: 0, chains: 0 })
  const { seedStores } = await import('../src/db/seed.js')
  assert.equal(seedStores(app.dbs.en), 0)
  assert.equal((await get('/super-api/chains')).json().length, 25)
})

test('admin: create, edit and delete a chain; deleting keeps its stores', async () => {
  const created = await send('POST', '/super-api/admin/chains', { name: 'Big Box', sectorId: 'hardware' })
  assert.equal(created.statusCode, 201)
  const { id } = created.json()
  assert.match(id, /^[0-9a-f-]{36}$/)
  assert.deepEqual(created.json(), { id, name: 'Big Box', sectorId: 'hardware', storeCount: 0 })

  const patched = await send('PATCH', `/super-api/admin/chains/${id}`, { name: 'Bigger Box', sectorId: null })
  assert.deepEqual(patched.json(), { id, name: 'Bigger Box', sectorId: null, storeCount: 0 })

  assert.equal((await send('POST', '/super-api/admin/chains', { name: '' })).statusCode, 400)
  assert.equal((await send('POST', '/super-api/admin/chains', { name: 'X', sectorId: 'no-such-sector' })).statusCode, 409)
  assert.equal((await send('PATCH', '/super-api/admin/chains/123', { name: 'X' })).statusCode, 400)
  assert.equal((await send('DELETE', `/super-api/admin/chains/${id}`)).statusCode, 204)
  assert.equal((await send('DELETE', `/super-api/admin/chains/${id}`)).statusCode, 404)

  // deleting a store's chain leaves the store without a chain (and without the chain's type)
  const { chainId } = (await get('/super-api/stores/1001')).json().store
  assert.equal((await send('DELETE', `/super-api/admin/chains/${chainId}`)).statusCode, 204)
  const orphan = (await get('/super-api/stores')).json().find((s) => s.id === '1001')
  assert.equal(orphan.chainId, null)
  assert.equal(orphan.effectiveSectorId, null)
  // its other stores stay too
  assert.equal((await get('/super-api/stores')).json().length, 71)
})

test('admin: create, edit and delete a store; its sector is inherited from the chain or overridden', async () => {
  const chains = (await get('/super-api/chains')).json()
  const pharm = chains.find((c) => c.name === 'Super-Pharm')
  const created = await send('POST', '/super-api/admin/stores', {
    name: 'Pop-up', chainId: pharm.id, address1: 'Herzl St 1', city: 'Rehovot',
  })
  assert.equal(created.statusCode, 201)
  const { id } = created.json()
  assert.deepEqual(created.json(), {
    id, name: 'Pop-up', chainId: pharm.id, sectorId: null, effectiveSectorId: 'pharmacy',
    address1: 'Herzl St 1', address2: null, city: 'Rehovot', provisionStatus: 'not-ready',
  })
  // it gets an empty first floor, so the floor editor can open it
  const opened = (await get(`/super-api/stores/${id}`)).json()
  assert.deepEqual([opened.floor.name, opened.planItems], ['Floor 1', []])

  // override the chain's sector, then drop the chain: the store's own sector stays
  let patched = await send('PATCH', `/super-api/admin/stores/${id}`, { sectorId: 'toys', address2: 'Unit 4' })
  assert.equal(patched.json().effectiveSectorId, 'toys')
  patched = await send('PATCH', `/super-api/admin/stores/${id}`, { chainId: null })
  assert.deepEqual(patched.json(), {
    id, name: 'Pop-up', chainId: null, sectorId: 'toys', effectiveSectorId: 'toys',
    address1: 'Herzl St 1', address2: 'Unit 4', city: 'Rehovot', provisionStatus: 'not-ready',
  })
  // provision status: not ready -> not published -> published; anything else is 400
  patched = await send('PATCH', `/super-api/admin/stores/${id}`, { provisionStatus: 'not-published' })
  assert.equal(patched.json().provisionStatus, 'not-published')
  patched = await send('PATCH', `/super-api/admin/stores/${id}`, { provisionStatus: 'published' })
  assert.equal(patched.json().provisionStatus, 'published')
  assert.equal((await send('PATCH', `/super-api/admin/stores/${id}`, { provisionStatus: 'live' })).statusCode, 400)
  assert.equal((await send('PATCH', `/super-api/admin/stores/${id}`, { provisionStatus: null })).statusCode, 400)
  const published = await send('POST', '/super-api/admin/stores', { name: 'Ready made', provisionStatus: 'published' })
  assert.equal(published.json().provisionStatus, 'published')
  assert.equal((await send('DELETE', `/super-api/admin/stores/${published.json().id}`)).statusCode, 204)

  assert.equal((await send('POST', '/super-api/admin/stores', { city: 'X' })).statusCode, 400)
  assert.equal((await send('PATCH', `/super-api/admin/stores/${id}`, {})).statusCode, 400)
  assert.equal((await send('PATCH', `/super-api/admin/stores/${id}`, { sectorId: 'no-such-sector' })).statusCode, 409)
  assert.equal((await send('PATCH', `/super-api/admin/stores/${id}`, { chainId: '00000000-0000-4000-8000-000000000000' })).statusCode, 409)
  assert.equal((await send('PATCH', '/super-api/admin/stores/999999', { name: 'X' })).statusCode, 404)
  assert.equal((await send('DELETE', `/super-api/admin/stores/${id}`)).statusCode, 204)
  assert.equal((await send('DELETE', `/super-api/admin/stores/${id}`)).statusCode, 404)
})

test('/super-api/he serves the Hebrew database: same ids, links and layout, Hebrew names', async () => {
  const both = async (path) => Promise.all(['/super-api', '/super-api/he'].map(async (base) => (await get(base + path)).json()))
  const [enStores, heStores] = await both('/stores')
  const ids = (rows) => rows.map((r) => r.id).sort()
  assert.ok(heStores.some((s) => s.name === 'סופרסטור סוניה'))
  assert.ok(heStores.every((s) => /[א-ת]/.test(s.name)))
  assert.ok(enStores.every((s) => !/[א-ת]/.test(s.name)))
  // stores the other tests add are in the English database only
  assert.ok(ids(heStores).every((id) => Number(id) <= 1070))

  // the seed files differ in text only
  const structure = (lang, name) => JSON.parse(readFileSync(new URL(`../seed/${lang}/${name}.json`, import.meta.url), 'utf-8'), (key, value) =>
    (['name', 'comment', 'chain', 'address1', 'address2', 'city'].includes(key) ? undefined : value))
  for (const name of ['categories', 'products', 'chains', 'stores', 'floorItemTypes', 'store-1000', ...SHARED_PLANS]) {
    assert.deepEqual(structure('he', name), structure('en', name), name)
  }
  assert.equal(app.dbs.he.prepare("SELECT COUNT(*) AS n FROM plan_item_partitions WHERE name LIKE 'Partition%'").get().n, 0)

  const store = (await get('/super-api/he/stores/1004')).json()
  assert.equal(store.planItems.length, 55)
  assert.ok(store.catalog.products.length > 0)
  const hits = (await get(`/super-api/he/search?storeId=1000&q=${encodeURIComponent('חלב')}`)).json()
  assert.ok(hits.some((h) => h.location.planItem.name === 'חלב ושמנת'))
})

test('writes go to one language database only', async () => {
  const before = (await get('/super-api/chains')).json().length
  const res = await send('POST', '/super-api/he/admin/chains', { name: 'רשת חדשה' })
  assert.equal(res.statusCode, 201)
  assert.equal((await get('/super-api/chains')).json().length, before)
  assert.ok((await get('/super-api/he/chains')).json().some((c) => c.name === 'רשת חדשה'))
  assert.equal((await send('DELETE', `/super-api/he/admin/chains/${res.json().id}`)).statusCode, 204)
})
