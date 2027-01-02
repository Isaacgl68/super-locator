import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildApp } from '../src/app.js'
import { resolveVectorSearch } from '../src/config.js'
import { openDb } from '../src/db/connection.js'
import { listStores } from '../src/db/stores.js'
import { seed, SEED_DIR } from '../src/db/seed.js'
import { partitionDocuments, storeDocuments } from '../src/vectorSearch/documents.js'
import { decodeVector, embed, embeddingsFile, encodeVector, hashOf, readVectors, similarity, writeVectors } from '../src/vectorSearch/embeddings.js'
import { createVectorSearch } from '../src/vectorSearch/index.js'

// Search by meaning against a fake OpenRouter (no network, no key), whose "meaning" is which of these words a text has.
const WORDS = ['milk', 'bread', 'soap', 'haifa']
const vectorOf = (text) => [...WORDS.map((w) => (text.toLowerCase().includes(w) ? 1 : 0)), 0.1]
const QUERY = { type: 'search_query' }
let fake, embeddings, folder, requests, fail

before(async () => {
  folder = mkdtempSync(join(tmpdir(), 'super-vectors-'))
  mkdirSync(join(folder, 'en'))
  fake = createServer(async (req, res) => {
    let text = ''
    for await (const c of req) text += c
    const body = JSON.parse(text)
    requests.push(body)
    const status = fail(requests.length)
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(status === 200
      ? { data: body.input.map((input, index) => ({ index, embedding: vectorOf(input) })).reverse() }
      : { error: { message: 'no luck' } }))
  }).listen(0, '127.0.0.1')
  await once(fake, 'listening')
  embeddings = { apiKey: 'test-key', model: 'test/embed', dimensions: 5, baseURL: `http://127.0.0.1:${fake.address().port}` }
})
after(() => {
  fake.closeAllConnections()
  fake.close()
  rmSync(folder, { recursive: true, force: true })
})
beforeEach(() => {
  requests = []
  fail = () => 200
})

/** Two stores, each with a unit of two categories, a product and an item. */
function smallDb() {
  const db = openDb(':memory:')
  db.exec(`
    INSERT INTO retail_sectors (id, name) VALUES ('supermarket', 'Supermarket');
    INSERT INTO chains (id, name, sector_id) VALUES ('c1', 'Corner chain', 'supermarket');
    INSERT INTO stores (id, name, chain_id, address1, city) VALUES (1, 'Corner', 'c1', 'Herzl 1', 'Haifa');
    INSERT INTO stores (id, name, sector_id, city) VALUES (2, 'Other', 'supermarket', 'Eilat');
    INSERT INTO floors (id, store_id, name, width, height) VALUES (1, 1, 'Ground', 10, 10), (2, 2, 'Ground', 10, 10);
    INSERT INTO floor_item_types (id, name, color) VALUES (3, 'fridge', '#fff');
    INSERT INTO categories (id, name, sector_id) VALUES (10, 'Dairy', 'supermarket'), (20, 'Snacks', 'supermarket');
    INSERT INTO categories (id, name, parent_id, sector_id) VALUES (11, 'Milk', 10, 'supermarket'), (21, 'Chips', 20, 'supermarket'), (22, 'Nuts', 20, 'supermarket');
    INSERT INTO products (id, name, category_id) VALUES (30, 'Bamba', 21);
    INSERT INTO plan_items (id, floor_id, type_id, name, x, y, width, height) VALUES (4, 1, 3, 'Cold wall', 0, 0, 2, 1), (5, 1, 3, 'Bread stand', 3, 0, 2, 1), (6, 2, 3, 'Milk', 0, 0, 2, 1);
    INSERT INTO items (name, category_id, plan_item_id) VALUES ('Oat drink', 11, 4), ('Not placed', 11, NULL);
    INSERT INTO partition_categories (partition_id, category_id) SELECT id, 11 FROM plan_item_partitions WHERE plan_item_id = 4;
    INSERT INTO partition_categories (partition_id, category_id) SELECT id, 20 FROM plan_item_partitions WHERE plan_item_id = 4;
    INSERT INTO partition_products (partition_id, product_id) SELECT id, 30 FROM plan_item_partitions WHERE plan_item_id = 4;`)
  return db
}

test('the texts of a store and of a partition', () => {
  const db = smallDb()
  assert.deepEqual(storeDocuments(db, 'en').map((d) => d.text), [
    'Store: Corner\nType: Supermarket\nChain: Corner chain\nAddress: Herzl 1\nCity: Haifa', 'Store: Other\nType: Supermarket\nCity: Eilat',
  ])
  const [first, ...others] = partitionDocuments(db, 'en', '1')
  db.close()
  assert.equal(others.length, 1)
  assert.equal(first.text, [
    'Floor: Ground', 'Unit: Cold wall (fridge)', 'Partition: Partition 1', 'Categories: Dairy > Milk; Snacks (Chips, Nuts)',
    'Products: Bamba (Snacks > Chips)', 'Items on this unit: Oat drink (Dairy > Milk)',
  ].join('\n'))
  assert.deepEqual([first.storeId, first.planItem.id, first.categoryIds, first.productIds], ['1', '4', ['11', '20'], ['30']])
})

test('a search finds what fits, in its store only; new and edited texts are embedded once', async () => {
  const db = smallDb()
  writeVectors(embeddingsFile(folder, 'en'), embeddings, new Map(partitionDocuments(db, 'en', '1').map((d) => [hashOf(d.text), encodeVector(vectorOf(d.text))])))
  const search = createVectorSearch({ embeddings, seedDir: folder })
  const find = async (query) => (await search.searchPartitions({ db, lang: 'en', storeId: '1', queries: [query], limit: 1 }))[0]

  const [milk] = await find('milk please')
  assert.equal(milk.planItem.name, 'Cold wall')
  assert.ok(milk.score > 0.9)
  assert.deepEqual(requests.map((r) => r.input), [['milk please']]) // the others are in the file
  assert.equal((await find('bread'))[0].planItem.name, 'Bread stand')

  db.exec(`UPDATE plan_items SET name = 'Soap' WHERE id = 5`)
  requests = []
  assert.equal((await find('soap'))[0].planItem.name, 'Soap')
  await find('soap')
  assert.deepEqual(requests.map((r) => [r.input_type, r.input.length]).sort(), [['search_document', 1], ['search_query', 1], ['search_query', 1]])

  requests = []
  const both = await search.searchPartitions({ db, lang: 'en', storeId: '1', queries: ['soap', 'milk'] })
  assert.deepEqual(both.map(([best]) => best.planItem.name), ['Soap', 'Cold wall'])
  assert.equal(requests.length, 1)
  assert.deepEqual((await search.searchPartitions({ db, lang: 'en', storeId: '2', queries: ['bread'] }))[0].map((d) => d.storeId), ['2'])
  assert.equal((await search.searchStores({ db, lang: 'en', queries: ['in Haifa'] }))[0][0].store.id, '1')
  db.close()
})

test('a busy service is tried again, a refusal is not', async () => {
  fail = (n) => (n === 1 ? 429 : 200)
  assert.deepEqual(await embed(['milk', 'bread'], embeddings, QUERY), [vectorOf('milk'), vectorOf('bread')]) // the fake answers in another order
  assert.equal(requests.length, 2)
  assert.deepEqual(requests[1], { model: 'test/embed', dimensions: 5, input_type: 'search_query', input: ['milk', 'bread'] })

  requests = []
  fail = () => 401
  await assert.rejects(embed(['milk'], embeddings, QUERY), /401.*no luck/)
  assert.equal(requests.length, 1)
  await assert.rejects(embed(['milk'], { ...embeddings, apiKey: undefined }, QUERY), /OPENROUTER_API_KEY/)
})

test('a saved vector keeps its direction; those of another model are not used', () => {
  const vector = Array.from({ length: 1536 }, (_, i) => Math.sin(i * 7.3) / 30)
  assert.ok(similarity(vector, decodeVector(encodeVector(vector))) > 0.9999)
  const file = join(folder, 'model.json')
  writeVectors(file, embeddings, new Map([['a', 'AAAA']]))
  assert.equal(readVectors(file, embeddings).size, 1)
  assert.equal(readVectors(file, { ...embeddings, model: 'other' }).size, 0)
  assert.equal(readVectors(join(folder, 'none.json'), embeddings).size, 0)
})

test('the app has it only with USE_VECTOR_DB=true and a key', async () => {
  const saved = process.env.USE_VECTOR_DB
  try {
    for (const [value, enabled] of [[undefined, false], ['', false], ['false', false], ['true', true], [' TRUE ', true]]) {
      if (value === undefined) delete process.env.USE_VECTOR_DB
      else process.env.USE_VECTOR_DB = value
      assert.equal(resolveVectorSearch().enabled, enabled, String(value))
    }
  } finally {
    if (saved === undefined) delete process.env.USE_VECTOR_DB
    else process.env.USE_VECTOR_DB = saved
  }
  for (const [enabled, apiKey, has] of [[false, 'key', false], [true, undefined, false], [true, 'key', true]]) {
    const app = await buildApp({
      dbFiles: { en: ':memory:' }, seedIfEmpty: false, staticDir: '/nonexistent', logger: false, vectorSearch: { enabled, embeddings: { ...embeddings, apiKey } },
    })
    assert.equal(app.vectorSearch !== null, has)
    await app.close()
  }
})

test('the saved vectors are exactly those of the seed data', () => {
  const { embeddings: service } = resolveVectorSearch()
  for (const lang of ['en', 'he']) {
    const db = openDb(':memory:')
    seed(db, lang)
    const documents = [...storeDocuments(db, lang), ...listStores(db).flatMap((s) => partitionDocuments(db, lang, s.id))]
    assert.equal(documents.length, 71 + db.prepare('SELECT COUNT(*) AS n FROM plan_item_partitions').get().n)
    db.close()
    const wanted = new Set(documents.map((d) => hashOf(d.text)))
    assert.deepEqual(new Set(readVectors(embeddingsFile(SEED_DIR, lang), service).keys()), wanted, `run "npm run embeddings" and commit seed/${lang}/embeddings.json`)
  }
})
