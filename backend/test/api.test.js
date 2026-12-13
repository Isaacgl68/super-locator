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
  assert.equal(db.stores, 1)
  assert.equal(db.planItems, 2)
})

test('GET store keeps the { floor, planItems } contract the frontend uses', async () => {
  const res = await get('/super-api/stores/1000')
  assert.equal(res.statusCode, 200)
  const body = res.json()
  assert.deepEqual(body.floor, { id: '10000', storeId: '1000', name: 'Floor 1', width: 45, height: 30 })
  assert.deepEqual(body.planItems[1], {
    id: '10001', name: 'milk refrigerator', type: '2001', width: 4, height: 1, rotation: true, x: 0, y: 10,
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
  const hits = (await get('/super-api/search?q=milk')).json()
  assert.deepEqual(hits.map((h) => h.name), ['Skim Milk 1L', 'Whole Milk 1L'])
  assert.equal(hits[0].location.planItem.id, '10001')
  assert.equal(hits[0].location.floor.id, '10000')
  assert.equal(hits[0].category.name, 'Milk')
})

test('search by category includes sub-categories, unplaced items have no location', async () => {
  const dairy = (await get('/super-api/search?categoryId=100')).json()
  assert.equal(dairy.length, 4) // Milk x2, Cheese, Yogurt
  const pantry = (await get('/super-api/search?categoryId=110')).json()
  assert.equal(pantry.length, 5)
  assert.equal(pantry.at(-1).name, 'Olive Oil 500ml')
  assert.equal(pantry.at(-1).location, null) // not placed -> sorted last
})

test('search treats % and _ literally', async () => {
  assert.deepEqual((await get('/super-api/search?q=%25')).json(), [])
  assert.equal((await get('/super-api/search?q=MILK')).json().length, 2) // case-insensitive
})

test('admin: move a plan item and the item location follows', async () => {
  const patch = await send('PATCH', '/super-api/admin/plan-items/10001', { x: 20, rotation: false })
  assert.equal(patch.statusCode, 200)
  assert.equal(patch.json().x, 20)
  assert.equal(patch.json().rotation, false)
  const [hit] = (await get('/super-api/search?q=cheddar')).json()
  assert.equal(hit.location.planItem.x, 20)
})

test('admin: create and delete plan item, deleting unplaces its items', async () => {
  const created = await send('POST', '/super-api/admin/floors/10000/plan-items', { type: 2004, x: 5, y: 5, width: 2, height: 2 })
  assert.equal(created.statusCode, 201)
  const planId = Number(created.json().id)

  const item = await send('POST', '/super-api/admin/items', { name: 'Test Soap', planItemId: planId })
  assert.equal(item.statusCode, 201)
  assert.equal((await get('/super-api/search?q=soap')).json()[0].location.planItem.id, String(planId))

  assert.equal((await send('DELETE', `/super-api/admin/plan-items/${planId}`)).statusCode, 204)
  assert.equal((await get('/super-api/search?q=soap')).json()[0].location, null)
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
})

test('admin: deleting a category keeps its items and sub-categories', async () => {
  assert.equal((await send('DELETE', '/super-api/admin/categories/100')).statusCode, 204)
  const cats = (await get('/super-api/categories')).json()
  assert.equal(cats.find((c) => c.id === '101').parentId, null)
  const [milk] = (await get('/super-api/search?q=whole milk')).json()
  assert.equal(milk.category.id, '101')
})
