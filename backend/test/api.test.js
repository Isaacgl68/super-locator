import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { buildApp } from '../src/app.js'

let app
before(async () => {
  app = await buildApp({ dbFile: ':memory:', staticDir: '/nonexistent', logger: false })
})
after(() => app.close())

const get = (url) => app.inject({ method: 'GET', url })
const send = (method, url, payload) => app.inject({ method, url, payload })

test('seed data is loaded and /live reports it', async () => {
  const res = await get('/live')
  assert.equal(res.statusCode, 200)
  const { db } = res.json()
  assert.equal(db.engine, 'sqlite')
  assert.equal(db.stores, 11)
  assert.equal(db.planItems, 2 + 55 + 35) // store 1000 + the store 1004 and 1006 demo plans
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
  })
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
  const pantry = (await get('/super-api/search?categoryId=110')).json()
  assert.equal(pantry.length, 5 + 14) // store 1000's 5 + store 1004's pasta, rice, canned, oil, baking and spice shelves
  assert.equal(pantry.at(-1).name, 'Olive Oil 500ml')
  assert.equal(pantry.at(-1).location, null) // not placed -> sorted last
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

  const [bread] = (await get('/super-api/search?q=challah')).json()
  assert.equal(bread.location.storeId, '1004')
  assert.equal(bread.location.planItem.name, 'Bakery')
  assert.equal(bread.category.name, 'Bakery')
  const fruit = (await get('/super-api/search?categoryId=120&storeId=1004')).json()
  assert.equal(fruit.length, 15) // Fruit + Vegetables sub-categories
  assert.ok(fruit.every((h) => h.location?.storeId === '1004'))

  const { seedFloorPlans } = await import('../src/db/seed.js')
  assert.equal(seedFloorPlans(app.db), 0) // floors already filled -> skipped
})

test('store 1006 has the demo pharmacy floor plan', async () => {
  const body = (await get('/super-api/stores/1006')).json()
  assert.deepEqual([body.floor.name, body.floor.width, body.floor.height], ['Ground floor', 40, 30])
  assert.equal(body.planItems.length, 35)
  const [hit] = (await get('/super-api/search?q=paracetamol')).json()
  assert.equal(hit.location.storeId, '1006')
  assert.equal(hit.location.planItem.name, 'Over-the-counter medicines')
  const pharmacy = (await get('/super-api/search?categoryId=300&storeId=1006')).json()
  assert.equal(pharmacy.length, 14) // pain, cold, vitamins, first aid
})

test('categories: one tree per retail sector, roots and sub-categories', async () => {
  // every store type is seeded with 20-25 top-level categories and 150-200 sub-categories, two levels
  const sectors = (await get('/super-api/metadata/retailSectors')).json()
  let total = 0
  for (const { id: sectorId } of sectors) {
    const roots = (await get(`/super-api/categories/roots?sectorId=${sectorId}`)).json()
    const all = (await get(`/super-api/categories?sectorId=${sectorId}`)).json()
    const subs = all.length - roots.length
    assert.ok(roots.length >= 20 && roots.length <= 25, `${sectorId}: ${roots.length} top-level`)
    assert.ok(subs >= 150 && subs <= 200, `${sectorId}: ${subs} sub-categories`)
    assert.equal(roots.reduce((n, r) => n + r.childCount, 0), subs, `${sectorId}: all subs are under a root`)
    assert.ok(all.every((c) => c.sectorId === sectorId))
    total += all.length
  }
  assert.equal((await get('/super-api/categories')).json().length, total)

  const pharmacy = (await get('/super-api/categories/roots?sectorId=pharmacy')).json()
  assert.deepEqual(pharmacy.find((c) => c.name === 'Pharmacy'), {
    id: '300', name: 'Pharmacy', sectorId: 'pharmacy', parentId: null, childCount: 12,
  })
  // a similar category in another sector is a category of its own
  const market = (await get('/super-api/categories/roots?sectorId=supermarket')).json()
  const beauty = market.find((c) => c.name === 'Health & Beauty')
  assert.deepEqual([beauty.id, beauty.childCount], ['210', 8])
  assert.notEqual(pharmacy.find((c) => c.name === 'Health & Beauty').id, beauty.id)
  assert.deepEqual((await get('/super-api/categories/roots?sectorId=no-such-type')).json(), [])
  assert.equal((await get('/super-api/categories/roots')).statusCode, 400)

  const dairy = (await get('/super-api/categories/100/children')).json()
  assert.deepEqual(dairy.map((c) => c.name), [
    'Butter & Margarine', 'Cheese', 'Cottage & Soft Cheese', 'Cream & Sour Cream', 'Eggs', 'Milk', 'Plant-based Milk', 'Yogurt & Desserts',
  ])
  assert.ok(dairy.every((c) => c.parentId === '100' && c.sectorId === 'supermarket' && c.childCount === 0))
  assert.deepEqual((await get('/super-api/categories/101/children')).json(), [])
  assert.equal((await get('/super-api/categories/99999/children')).statusCode, 404)
})

test('categories: search by name within a sector, names that start with it first', async () => {
  const hits = (await get('/super-api/categories/search?sectorId=supermarket&q=fish')).json()
  // "Fish" starts with it, then the names containing it, by name; a top-level one too
  assert.deepEqual(hits.map((h) => h.name), ['Fish', 'Bird & Fish Food', 'Frozen Fish', 'Meat & Fish', 'Smoked Fish'])
  assert.deepEqual(hits[0], {
    id: '142', name: 'Fish', sectorId: 'supermarket', parentId: '140', childCount: 0, parent: { id: '140', name: 'Meat & Fish' },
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

test('admin: categories are created in a sector, sub-categories stay in their parent\'s', async () => {
  const url = '/super-api/admin/categories'
  const root = await send('POST', url, { name: 'Toys', sectorId: 'toys' })
  assert.equal(root.statusCode, 201)
  const { id } = root.json()
  assert.deepEqual(root.json(), { id, name: 'Toys', sectorId: 'toys', parentId: null, childCount: 0 })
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
  assert.deepEqual((await get('/super-api/search?q=%25')).json().map((h) => h.name), ['Fresh Milk 3% 1L', 'Low-fat Milk 1% 1L'])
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
  assert.deepEqual(body.planItems[1], { id: a.id, name: 'moved', type: '2000', x: 6, y: 7, width: 2, height: 1, rotation: 0 })

  const stored = (await get(`/super-api/stores/1000?floorId=${floorId}`)).json()
  assert.deepEqual(stored.planItems.map((p) => p.id).sort(), body.planItems.map((p) => p.id).sort())
  assert.ok(!stored.planItems.some((p) => p.id === b.id)) // not listed -> deleted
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
  assert.deepEqual(shufersal, { id: shufersal.id, name: 'Shufersal', sectorId: 'supermarket', storeCount: 5 })
  const storeList = (await get('/super-api/stores')).json()
  assert.equal(storeList.length, 11)
  assert.deepEqual(storeList[0], {
    id: '1000', name: 'Sonya Superstore', chainId: null, sectorId: 'supermarket', effectiveSectorId: 'supermarket',
    address1: 'Ahuza St 116', address2: null, city: "Ra'anana",
  })
  const pharm = chains.find((c) => c.name === 'Super-Pharm')
  assert.equal(pharm.storeCount, 5)
  assert.deepEqual(storeList.find((s) => s.id === '1006'), {
    id: '1006', name: 'Super-Pharm Dizengoff Center', chainId: pharm.id, sectorId: null, effectiveSectorId: 'pharmacy',
    address1: 'Dizengoff St 50', address2: 'Dizengoff Center, Gate 3', city: 'Tel Aviv-Yafo',
  })
  // each seeded store has one (empty) floor, so the floor editor can open it
  const seeded = (await get('/super-api/stores/1007')).json()
  assert.equal(seeded.floors.length, 1)
  assert.deepEqual(seeded.planItems, [])

  const sectors = (await get('/super-api/metadata/retailSectors')).json()
  const sectorIds = new Set(sectors.map((t) => t.id))
  assert.ok(sectors.some((t) => t.id === 'pharmacy' && t.name === 'Pharmacy & Drugstore'))
  for (const c of chains) assert.ok(sectorIds.has(c.sectorId), c.name)
})

test('seedChains is idempotent and keeps other data', async () => {
  const { seedChains } = await import('../src/db/seed.js')
  assert.deepEqual(seedChains(app.db), { sectors: 0, chains: 0 })
  const { seedStores } = await import('../src/db/seed.js')
  assert.equal(seedStores(app.db), 0)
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
  assert.equal((await get('/super-api/stores')).json().length, 11)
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
    address1: 'Herzl St 1', address2: null, city: 'Rehovot',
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
    address1: 'Herzl St 1', address2: 'Unit 4', city: 'Rehovot',
  })

  assert.equal((await send('POST', '/super-api/admin/stores', { city: 'X' })).statusCode, 400)
  assert.equal((await send('PATCH', `/super-api/admin/stores/${id}`, {})).statusCode, 400)
  assert.equal((await send('PATCH', `/super-api/admin/stores/${id}`, { sectorId: 'no-such-sector' })).statusCode, 409)
  assert.equal((await send('PATCH', `/super-api/admin/stores/${id}`, { chainId: '00000000-0000-4000-8000-000000000000' })).statusCode, 409)
  assert.equal((await send('PATCH', '/super-api/admin/stores/999999', { name: 'X' })).statusCode, 404)
  assert.equal((await send('DELETE', `/super-api/admin/stores/${id}`)).statusCode, 204)
  assert.equal((await send('DELETE', `/super-api/admin/stores/${id}`)).statusCode, 404)
})
