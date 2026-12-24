import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { getGlobalTraceProvider } from '@openai/agents'
import { buildApp } from '../src/app.js'
import { resolveAi } from '../src/config.js'

// The AI chat against a fake OpenRouter / OpenAI (no network, no key), on the seed data.
let fake, app, base, requests, respond
const build = (ai) => buildApp({ dbFiles: { en: ':memory:', he: ':memory:' }, staticDir: '/nonexistent', logger: false, ai })

before(async () => {
  fake = createServer(async (req, res) => {
    let body = ''
    for await (const c of req) body += c
    requests.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body) })
    respond(res)
  }).listen(0, '127.0.0.1')
  await once(fake, 'listening')
  app = await build({ apiKey: 'test-key', model: 'test/model', baseURL: `http://127.0.0.1:${fake.address().port}/v1` })
  base = await app.listen({ port: 0, host: '127.0.0.1' })
})
after(async () => {
  app.server.closeAllConnections() // else close() waits for fetch's keep-alive connections
  await app.close()
  fake.closeAllConnections()
  fake.close()
})
beforeEach(() => { requests = [] })

const complete = (res, message, finish_reason = 'stop') =>
  res.writeHead(200, { 'Content-Type': 'application/json' })
    .end(JSON.stringify({ id: 'x', choices: [{ index: 0, message: { role: 'assistant', ...message }, finish_reason }] }))
const call = (name, args) => (res) => complete(res, {
  content: null,
  tool_calls: [{ id: `call-${requests.length}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }],
}, 'tool_calls')
const answer = (message, filter = null) => call('answer_user', { message, filter })
/** The model's answers, one per request. */
const script = (...steps) => { respond = (res) => steps[requests.length - 1](res) }
/** What the tool call before request n returned to the model. */
const toolResult = (n) => {
  const { role, content } = requests[n].body.messages.at(-1)
  assert.equal(role, 'tool')
  return JSON.parse(typeof content === 'string' ? content : content[0].text)
}
const chat = (messages, { path = '/super-api/chat', signal } = {}) =>
  fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages }), signal,
  })
const hello = [{ role: 'user', content: 'Hello' }]
const get = async (path) => (await fetch(`${base}/super-api${path}`)).json()

test('answers a message without a filter', async () => {
  script(answer('Hi שלום'))
  const res = await chat(hello)
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { message: 'Hi שלום', filter: null })
  const { url, auth, body } = requests[0]
  assert.equal(url, '/v1/chat/completions')
  assert.equal(auth, 'Bearer test-key')
  assert.equal(body.model, 'test/model')
  assert.equal(body.max_tokens, undefined)
  assert.equal(body.tool_choice, 'required')
  assert.deepEqual(body.tools.map((t) => t.function.name), ['list_store_types', 'list_chains', 'list_cities', 'count_stores', 'search_stores', 'answer_user'])
  assert.equal(body.messages[0].role, 'system')
  assert.deepEqual(body.messages.slice(1), hello)
})

test('finds stores with the tools and returns a filter that gives the same stores', async () => {
  const [chain] = await get('/chains?q=shufersal')
  const filter = { sectorId: 'supermarket', chainId: chain.id, city: 'jerusalem', q: null }
  script(
    call('list_store_types', { name: 'SUPER' }),
    call('list_chains', { name: 'shufersal', sectorId: 'supermarket' }),
    call('list_cities', { name: 'jeru', sectorId: null, chainId: chain.id }),
    call('count_stores', filter),
    answer('Found some.', filter),
  )
  const res = await (await chat(hello)).json()
  const found = await get(`/stores?sectorId=supermarket&chainId=${chain.id}&city=Jerusalem`)
  assert.ok(found.length > 0)
  assert.deepEqual(toolResult(1), { total: 1, results: [{ id: 'supermarket', name: 'Supermarket' }] })
  assert.deepEqual(toolResult(2), { total: 1, results: [chain] })
  assert.deepEqual(toolResult(3), { total: 1, results: ['Jerusalem'] })
  assert.deepEqual(toolResult(4), { count: found.length })
  assert.deepEqual(res, {
    message: 'Found some.',
    filter: {
      sector: { id: 'supermarket', name: 'Supermarket' }, chain: { id: chain.id, name: chain.name }, city: 'Jerusalem', q: null, count: found.length,
    },
  })
})

test('finds a store by its name or address', async () => {
  const filter = { sectorId: null, chainId: null, city: null, q: 'ahuza sonya' }
  script(call('search_stores', filter), answer('Found it.', filter))
  const res = await (await chat(hello)).json()
  assert.deepEqual(toolResult(1), { total: 1, results: [{ name: 'Sonya Superstore', address: 'Ahuza St 116', city: "Ra'anana" }] })
  assert.deepEqual(res.filter, { sector: null, chain: null, city: null, q: 'ahuza sonya', count: 1 })
})

test('more than 25 stores: the tools say so, with the filters that would narrow them', async () => {
  const none = { sectorId: null, chainId: null, city: null, q: null }
  const all = await get('/stores')
  const supermarkets = all.filter((s) => s.effectiveSectorId === 'supermarket')
  assert.ok(supermarkets.length > 25)
  script(
    call('count_stores', { ...none, sectorId: 'supermarket' }),
    call('search_stores', { ...none, q: 'a' }),
    call('count_stores', { ...none, sectorId: 'pharmacy' }),
    answer('Many. Which city?', { ...none, sectorId: 'supermarket' }),
  )
  const res = await (await chat(hello)).json()
  assert.equal(res.filter.count, supermarkets.length) // the user can still see them all

  const { count, large, narrowBy } = toolResult(1)
  assert.equal(count, supermarkets.length)
  assert.equal(large, true)
  assert.deepEqual(Object.keys(narrowBy), ['city', 'chain']) // the store type is already used
  assert.ok(narrowBy.city.length <= 5)
  const [top] = narrowBy.city
  assert.equal(top.count, supermarkets.filter((s) => s.city === top.name).length)
  assert.ok(narrowBy.city.every((c) => c.count <= top.count))

  const search = toolResult(2)
  assert.ok(search.total > 25 && search.large)
  assert.equal(search.results.length, 20)
  assert.deepEqual(Object.keys(search.narrowBy), ['city', 'chain', 'storeType'])

  const few = toolResult(3)
  assert.ok(few.count <= 25)
  assert.deepEqual(Object.keys(few), ['count'])
})

test('null tool filters list everything; the Hebrew API reads the Hebrew data', async () => {
  script(call('list_chains', { name: null, sectorId: null }), answer('ok', { sectorId: 'supermarket', chainId: null, city: null, q: null }))
  const { filter } = await (await chat(hello, { path: '/super-api/he/chat' })).json()
  assert.deepEqual(toolResult(1).results, await get('/he/chains'))
  assert.equal(filter.sector.name, 'סופרמרקט')
})

test('a wrong filter is an error for the model, which can correct its answer', async () => {
  const none = { sectorId: null, chainId: null, city: null, q: null }
  for (const [filter, error] of [[{ ...none, sectorId: 'nope' }, /sectorId/], [{ ...none, chainId: 'nope' }, /chainId/], [none, /at least one/],
    [{ ...none, q: 'x'.repeat(101) }, /longer than 100/]]) {
    requests = []
    script(call('count_stores', filter), answer('Here', filter), answer('Sorry'))
    assert.deepEqual(await (await chat(hello)).json(), { message: 'Sorry', filter: null })
    assert.match(toolResult(1).error, error)
    assert.match(toolResult(2).error, error)
  }
  requests = []
  script(call('count_stores', { ...none, city: 'Atlantis' }), answer('Here', { ...none, city: 'Atlantis' }), answer('None'))
  assert.deepEqual(await (await chat(hello)).json(), { message: 'None', filter: null })
  assert.deepEqual(toolResult(1), { count: 0 })
  assert.match(toolResult(2).error, /No store/)
})

test('a plain text answer is accepted too', async () => {
  script((res) => complete(res, { content: 'Just text' }))
  assert.deepEqual(await (await chat(hello)).json(), { message: 'Just text', filter: null })
})

test('long earlier replies are shortened', async () => {
  script(answer('ok'))
  await chat([...hello, { role: 'assistant', content: 'x'.repeat(5000) }, ...hello])
  assert.deepEqual(requests[0].body.messages[2], { role: 'assistant', content: [{ type: 'text', text: 'x'.repeat(4000) }] })
})

test('bad conversations are rejected without calling the AI service', async () => {
  for (const messages of [[], [{ role: 'system', content: 'x' }], [{ role: 'user', content: '' }], Array(11).fill(hello[0]),
    [{ role: 'user', content: 'x'.repeat(301) }]]) {
    assert.equal((await chat(messages)).status, 400)
  }
  assert.equal(requests.length, 0)
})

test('a failure of the AI service is a 502 with a message', async () => {
  const failsWith = async (step, message) => {
    requests = []
    respond = step
    const res = await chat(hello)
    assert.equal(res.status, 502)
    assert.match((await res.json()).message, message)
  }
  await failsWith((res) => res.writeHead(401, { 'Content-Type': 'application/json' }).end('{"error":{"message":"secret detail"}}'),
    /^The AI service failed \(status 401\)$/)
  await failsWith(call('list_store_types', { name: null }), /did not finish/) // never answers
  assert.equal(requests.length, 8)
})

test('stopping the reply stops the AI request', async () => {
  const asked = Promise.withResolvers()
  respond = (res) => asked.resolve({ closed: once(res, 'close') }) // never answers
  const ctrl = new AbortController()
  const res = chat(hello, { signal: ctrl.signal })
  const { closed } = await asked.promise
  ctrl.abort()
  await assert.rejects(res)
  await closed
})

test('traces go to OpenAI only when turned on, with their own key', async (t) => {
  const traces = []
  const realFetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (!String(url).startsWith('https://api.openai.com/')) return realFetch(url, init)
    traces.push({ url, auth: init.headers.Authorization, body: init.body })
    return new Response('{}')
  })
  const ai = { apiKey: 'test-key', model: 'test/model', baseURL: `http://127.0.0.1:${fake.address().port}/v1` }
  const tracesWith = async (options) => {
    traces.length = 0
    requests = []
    script(answer('Hi'))
    const traced = await build({ ...ai, ...options })
    const res = await traced.inject({ method: 'POST', url: '/super-api/chat', payload: { messages: hello } })
    assert.equal(res.statusCode, 200, res.body)
    assert.equal(requests[0].auth, 'Bearer test-key')
    await getGlobalTraceProvider().forceFlush()
    await traced.close()
    return traces
  }
  assert.equal((await tracesWith({ tracingApiKey: 'openai-key' })).length, 0)
  assert.equal((await tracesWith({ tracing: true })).length, 0) // no key
  const sent = await tracesWith({ tracing: true, tracingApiKey: 'openai-key' })
  assert.ok(sent.length > 0 && sent.every((s) => s.auth === 'Bearer openai-key'))
  assert.match(sent.map((s) => s.body).join(), /Store chat.*answer_user/s)
})

test('OpenAI as the provider: the Responses API, without OpenRouter options', async () => {
  const filter = { sectorId: 'pharmacy', chainId: null, city: null, q: null }
  const respondWith = (name, args) => (res) => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({
    id: 'resp_1', object: 'response', status: 'completed', usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
    output: [{ type: 'function_call', id: 'fc_1', call_id: `call-${requests.length}`, name, arguments: JSON.stringify(args), status: 'completed' }],
  }))
  const openai = await build({ provider: 'openai', apiKey: 'openai-key', model: 'gpt-test', baseURL: `http://127.0.0.1:${fake.address().port}/v1` })
  script(respondWith('count_stores', filter), respondWith('answer_user', { message: 'Found', filter }))
  const messages = [...hello, { role: 'assistant', content: 'Hi' }, ...hello]
  const res = await openai.inject({ method: 'POST', url: '/super-api/chat', payload: { messages } })
  await openai.close()
  assert.equal(res.statusCode, 200, res.body)
  assert.equal(res.json().message, 'Found')
  assert.equal(res.json().filter.sector.id, 'pharmacy')
  const { url, auth, body } = requests[0]
  assert.equal(url, '/v1/responses')
  assert.equal(auth, 'Bearer openai-key')
  assert.equal(body.model, 'gpt-test')
  assert.equal(body.tool_choice, 'required')
  assert.equal(body.provider, undefined)
  assert.deepEqual(body.input.map((m) => m.role), ['user', 'assistant', 'user'])
  const { type, output } = requests[1].body.input.at(-1)
  assert.equal(type, 'function_call_output')
  assert.equal(JSON.parse(output).count, res.json().filter.count)
})

/** Set env variables for one test (undefined = not set). */
const setEnv = (t, vars) => {
  const before = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]))
  const assign = (values) => {
    for (const [k, v] of Object.entries(values)) if (v === undefined) delete process.env[k]; else process.env[k] = v
  }
  t.after(() => assign(before))
  assign(vars)
}

test('AI_PROVIDER picks the key and model', (t) => {
  setEnv(t, { AI_PROVIDER: undefined, OPENROUTER_API_KEY: 'or-key', SELECTED_MODEL: 'a/b', OPENAI_API_KEY: 'oa-key', OPENAI_MODEL: 'gpt' })
  const pick = ({ provider, apiKey, model, baseURL }) => [provider, apiKey, model, new URL(baseURL).host]
  assert.deepEqual(pick(resolveAi()), ['openrouter', 'or-key', 'a/b', 'openrouter.ai'])
  process.env.AI_PROVIDER = 'OpenAI'
  assert.deepEqual(pick(resolveAi()), ['openai', 'oa-key', 'gpt', 'api.openai.com'])
  process.env.AI_PROVIDER = 'nope'
  assert.throws(resolveAi, /openrouter, openai/)
})

test('OPENAI_TRACING is off unless it is true', (t) => {
  setEnv(t, { OPENAI_TRACING: undefined })
  assert.equal(resolveAi().tracing, false)
  for (const [value, on] of [['', false], ['false', false], ['0', false], ['true', true], ['TRUE', true]]) {
    process.env.OPENAI_TRACING = value
    assert.equal(resolveAi().tracing, on, value)
  }
})

test('without a key or model the chat is a 503', async () => {
  const off = await build({ baseURL: 'http://127.0.0.1:1' })
  const res = await off.inject({ method: 'POST', url: '/super-api/chat', payload: { messages: hello } })
  assert.equal(res.statusCode, 503)
  assert.match(res.json().message, /OPENROUTER_API_KEY/)
  await off.close()

  const offOpenAi = await build({ provider: 'openai', apiKey: 'key' })
  const res2 = await offOpenAi.inject({ method: 'POST', url: '/super-api/chat', payload: { messages: hello } })
  assert.equal(res2.statusCode, 503)
  assert.match(res2.json().message, /OPENAI_MODEL/)
  await offOpenAi.close()
})
