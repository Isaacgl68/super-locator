import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { buildApp } from '../src/app.js'
import { resolveVectorSearch } from '../src/config.js'
import { SEED_DIR } from '../src/db/seed.js'
import { partitionDocuments } from '../src/vectorSearch/documents.js'
import { decodeVector, embeddingsFile, hashOf, readVectors } from '../src/vectorSearch/embeddings.js'

// The chat about a store with the search by meaning, on the seed data and its saved vectors, against a fake OpenRouter for both.
// A text "means" the same as one of the store's shelves: meanings = part of a text → that shelf's vector.
const STORE = '1006'
let fake, app, base, chats, searches, respond, embedStatus, meanings, shelf

const build = async (enabled) => {
  const baseURL = `http://127.0.0.1:${fake.address().port}`
  return buildApp({
    dbFiles: { en: ':memory:' }, staticDir: '/nonexistent', logger: false, limits: { perMinute: 1000, perDay: 1000, totalPerDay: 1000 },
    ai: { apiKey: 'test-key', model: 'test/model', baseURL },
    vectorSearch: { enabled, embeddings: { ...resolveVectorSearch().embeddings, apiKey: 'test-key', baseURL } },
  })
}

before(async () => {
  fake = createServer(async (req, res) => {
    let text = ''
    for await (const c of req) text += c
    const body = JSON.parse(text)
    const send = (status, json) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(json))
    if (req.url !== '/embeddings') {
      chats.push(body)
      const [name, args] = respond(chats.length)
      return send(200, { id: 'x', choices: [{ index: 0, finish_reason: 'tool_calls', message: { role: 'assistant', content: null,
        tool_calls: [{ id: `call-${chats.length}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] })
    }
    searches.push(body.input)
    if (!embedStatus) return undefined // never answers
    if (embedStatus !== 200) return send(embedStatus, { error: { message: 'no luck' } })
    return send(200, { data: body.input.map((input, index) => ({ index, embedding: meanings.find(([part]) => input.includes(part))[1] })) })
  }).listen(0, '127.0.0.1')
  await once(fake, 'listening')
  app = await build(true)
  base = await app.listen({ port: 0, host: '127.0.0.1' })

  const vectors = readVectors(embeddingsFile(SEED_DIR, 'en'), resolveVectorSearch().embeddings)
  const shelves = partitionDocuments(app.dbs.en, 'en', STORE)
  const meaning = (word) => {
    const found = shelves.find((d) => d.text.toLowerCase().includes(word))
    return { ...found, vector: [...decodeVector(vectors.get(hashOf(found.text)))] }
  }
  shelf = meaning('pain relief')
  meanings = [['head', shelf.vector], ['sunburn', meaning('after sun').vector]]
})
after(async () => {
  app.server.closeAllConnections()
  await app.close()
  fake.closeAllConnections()
  fake.close()
})
beforeEach(() => {
  chats = []
  searches = []
  embedStatus = 200
})

const script = (...steps) => { respond = (n) => steps[n - 1] }
const ask = async (...texts) => {
  const messages = texts.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content }))
  const res = await fetch(`${base}/super-api/stores/${STORE}/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages }) })
  assert.equal(res.status, 200)
  return res.json()
}
const text = (content) => (typeof content === 'string' ? content : content[0].text)
const prompt = () => text(chats[0].messages[0].content)
const suggested = () => JSON.parse(prompt().match(/\nShelves that may fit, best.*\n(.*)$/)[1])
const done = ['answer_user', { message: 'Done', show: [] }]

test('the shelves that fit the last message are in the prompt, so one model call can answer', async () => {
  const categoryId = shelf.categoryIds[0]
  script(['answer_user', { message: 'There.', show: [{ type: 'category', id: categoryId }] }])
  const { message, findings } = await ask('sunburn', 'Look at the sun shelf.', 'and my head hurts')
  assert.equal(message, 'There.')
  assert.equal(findings[0].id, categoryId)
  assert.deepEqual(searches, [['and my head hurts', 'sunburn\nand my head hurts']])
  assert.equal(chats.length, 1)

  const shelves = suggested()
  assert.equal(shelves.length, 5)
  assert.ok(shelves[0].name.startsWith(shelf.planItem.name))
  assert.equal(shelves[0].kind, shelf.planItem.kind)
  assert.deepEqual(shelves[0].has.map((h) => [h.type, h.id]), [
    ...shelf.categoryIds.map((id) => ['category', id]), ...shelf.productIds.map((id) => ['product', id])])
  assert.ok(shelves[0].has.every((h) => h.name))
  assert.match(prompt(), /shelvesByMeaning/)
})

test('a follow-up is searched with the question before it too', async () => {
  meanings.unshift(['sunburn\nhow do I get there', meanings[1][1]])
  script(done)
  await ask('sunburn', 'Look at the sun shelf.', 'how do I get there? my head')
  const shelves = suggested()
  assert.equal(shelves.length, 5)
  assert.ok(shelves[0].name.startsWith(shelf.planItem.name))
  assert.match(JSON.stringify(shelves[1]), /after sun/i)
  assert.equal(new Set(shelves.map((s) => s.name)).size, 5) // none twice
})

test('search_items searches by meaning for what no name has, in one request', async () => {
  script(['search_items', { texts: ['my head hurts', 'sham', 'sunburnt'] }], done)
  await ask('head')
  assert.deepEqual(searches, [['head'], ['my head hurts', 'sunburnt']])
  const [head, shampoo, sun] = JSON.parse(text(chats[1].messages.at(-1).content))
  assert.deepEqual([head.total, head.shelvesByMeaning.length, sun.shelvesByMeaning.length], [0, 3, 3])
  assert.ok(shampoo.total > 0 && !('shelvesByMeaning' in shampoo)) // found by name
  assert.ok(head.shelvesByMeaning[0].name.startsWith(shelf.planItem.name))
  assert.notDeepEqual(head.shelvesByMeaning[0], sun.shelvesByMeaning[0])
})

test('the chat works when the search fails or is too slow', async () => {
  for (const status of [401, 0]) {
    chats = []
    embedStatus = status
    script(done)
    assert.deepEqual(await ask('head'), { message: 'Done', findings: [] })
    assert.doesNotMatch(prompt(), /shelves that may fit/i)
  }
  // in the tool too
  chats = []
  embedStatus = 401
  script(['search_items', { texts: ['sham', 'my head hurts'] }], done)
  await ask('head')
  assert.equal(searches.length, 4)
  const [byName, unknown] = JSON.parse(text(chats[1].messages.at(-1).content))
  assert.ok(byName.total > 0)
  assert.deepEqual(unknown, { text: 'my head hurts', total: 0, results: [] })
})

test('with USE_VECTOR_DB off nothing is searched by meaning or said about it', async () => {
  const off = await build(false)
  try {
    script(['search_items', { texts: ['my head hurts'] }], done)
    const res = await off.inject({ method: 'POST', url: `/super-api/stores/${STORE}/chat`, payload: { messages: [{ role: 'user', content: 'head' }] } })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(searches, [])
    assert.doesNotMatch(prompt(), /by meaning/i)
    assert.ok(!('shelvesByMeaning' in JSON.parse(text(chats[1].messages.at(-1).content))[0]))
  } finally {
    await off.close()
  }
})
