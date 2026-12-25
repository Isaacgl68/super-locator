import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { buildApp } from '../src/app.js'
import { resolveSpeech } from '../src/config.js'

// Text to speech against a fake Gemini and OpenRouter (no network, no key).
const NO_LIMITS = { perMinute: 1000, perDay: 1000, totalPerDay: 1000 }
let fake, app, requests, status, answer, events, failures = {}
const build = (speech, speechLimits = NO_LIMITS) => buildApp({
  dbFiles: { en: ':memory:', he: ':memory:' }, staticDir: '/nonexistent', logger: false, ai: {}, limits: NO_LIMITS, speech, speechLimits,
})
const settings = () => ({ mode: 'on', apiKey: 'test-key', models: ['test-tts'], baseURL: `http://127.0.0.1:${fake.address().port}/v1beta` })
const say = (payload, { to = app, lang = '' } = {}) => to.inject({ method: 'POST', url: `/super-api${lang}/speech`, payload })
const sound = (text) => ({ event_type: 'step.delta', delta: { type: 'audio', data: Buffer.from(text).toString('base64') } })

before(async () => {
  fake = createServer(async (req, res) => {
    let body = ''
    for await (const c of req) body += c
    requests.push({ url: req.url, key: req.headers['x-goog-api-key'] ?? req.headers.authorization, body: body && JSON.parse(body) })
    const failing = failures[requests.at(-1).body?.model]
    if (failing === 'slow') return
    if (failing) return res.writeHead(failing, { 'Content-Type': 'application/json', 'Retry-After': '3600' }).end('{}')
    if (req.url === '/or/audio/speech') return res.writeHead(200, { 'Content-Type': 'audio/pcm;rate=44100;channels=1' }).end('heygen')
    if (status !== 200 || req.method === 'GET') return res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer))
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    const sse = Buffer.from(events.map((e) => `event: x\ndata: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n')
    res.write(sse.subarray(0, 50)) // cut inside an event
    setTimeout(() => res.end(sse.subarray(50)), 20)
  }).listen(0, '127.0.0.1')
  await once(fake, 'listening')
  app = await build(settings())
})
after(async () => {
  await app.close()
  fake.closeAllConnections()
  fake.close()
})
beforeEach(() => {
  requests = []
  status = 200
  failures = {}
  answer = {}
  events = [{ event_type: 'interaction.created' }, sound('one '), sound('two'), { event_type: 'interaction.completed' }]
})

test('reads a text in a male or female voice, in English and Hebrew', async () => {
  const res = await say({ text: 'The **milk** is in <Aisle 3>', gender: 'male' })
  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['content-type'], 'audio/l16;rate=24000;channels=1')
  assert.equal(res.payload, 'one two')
  assert.equal((await say({ text: 'החלב במעבר 3', gender: 'female' }, { lang: '/he' })).statusCode, 200)
  const [en, he] = requests
  assert.equal(en.url, '/v1beta/interactions')
  assert.equal(en.key, 'test-key')
  assert.equal(en.body.model, 'test-tts')
  assert.equal(en.body.stream, true)
  assert.doesNotMatch(en.body.input[0].content[0].text, /[*<>]/)
  assert.equal(he.body.input[0].content[0].text, 'החלב במעבר 3')
  assert.notEqual(en.body.generation_config.speech_config[0].voice, he.body.generation_config.speech_config[0].voice)
})

test('a bad request never reaches Gemini', async () => {
  for (const bad of [{ text: 'Hi' }, { text: 'Hi', gender: 'x' }, { text: ' **', gender: 'male' }, { text: 'x'.repeat(2001), gender: 'male' }]) {
    assert.equal((await say(bad)).statusCode, 400)
  }
  assert.equal(requests.length, 0)
})

test('failures: over the quota, an error, no audio', async () => {
  const failed = async () => {
    const it = await build(settings()) // a new one: a model that failed rests
    const { statusCode } = await say({ text: 'Hi', gender: 'female' }, { to: it })
    await it.close()
    return statusCode
  }
  status = 429
  assert.equal(await failed(), 429)
  status = 500
  assert.equal(await failed(), 502)
  status = 200
  for (events of [[], [{ event_type: 'error', error: { message: 'no' } }]]) assert.equal(await failed(), 502)
})

const modeOf = async (to, lang = '') => (await to.inject(`/super-api${lang}/speech`)).json().mode
const badKey = { error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] } }

test('the mode: as set, once the key and model are checked', async (t) => {
  for (const mode of ['on', 'full']) {
    const it = await build({ ...settings(), mode })
    t.after(() => it.close())
    requests = []
    assert.deepEqual([await modeOf(it), await modeOf(it, '/he')], [mode, mode])
    assert.deepEqual(requests.map((r) => [r.url, r.key]), [['/v1beta/models/test-tts', 'test-key']]) // once
  }
})

test('off: turned off, no key, a rejected key or model', async (t) => {
  const hi = { text: 'Hi', gender: 'female' }
  const isOff = async (speech, asked) => {
    const it = await build({ ...settings(), ...speech })
    t.after(() => it.close())
    requests = []
    assert.equal(await modeOf(it), 'off')
    assert.equal((await say(hi, { to: it })).statusCode, 503)
    assert.equal(requests.length, asked)
  }
  await isOff({ mode: 'off' }, 0)
  await isOff({ mode: undefined }, 0)
  await isOff({ apiKey: undefined }, 0)
  status = 400
  answer = badKey
  await isOff({}, 1)
  status = 404
  await isOff({}, 1)
})

test('a key rejected later turns it off; a passing failure of the check does not', async (t) => {
  const it = await build(settings())
  t.after(() => it.close())
  status = 500
  assert.equal(await modeOf(it), 'off')
  status = 200
  assert.equal(await modeOf(it), 'on')
  status = 400
  answer = badKey
  assert.equal((await say({ text: 'Hi', gender: 'male' }, { to: it })).statusCode, 503)
  assert.equal(await modeOf(it), 'off')
})

test('TTL_SOUND', (t) => {
  const before = process.env.TTL_SOUND
  t.after(() => { if (before === undefined) delete process.env.TTL_SOUND; else process.env.TTL_SOUND = before })
  delete process.env.TTL_SOUND
  assert.equal(resolveSpeech().mode, 'off')
  for (const [value, mode] of [['', 'off'], ['off', 'off'], ['false', 'off'], ['on', 'on'], ['true', 'on'], ['FULL', 'full']]) {
    process.env.TTL_SOUND = value
    assert.equal(resolveSpeech().mode, mode, value)
  }
  process.env.TTL_SOUND = 'loud'
  assert.throws(resolveSpeech, /off, on, full/)
})

test('another model speaks when one is over its quota or fails', async (t) => {
  const it = await build({ ...settings(), models: ['a', 'b', 'c', 'd'], startTimeout: 200 })
  t.after(() => it.close())
  const hi = { text: 'Hi', gender: 'female' }
  const asked = () => requests.splice(0).map((r) => r.body.model)
  failures = { a: 429, b: 503, c: 'slow' }
  const res = await say(hi, { to: it })
  assert.deepEqual([res.statusCode, res.payload, asked()], [200, 'one two', ['a', 'b', 'c', 'd']])
  failures = {}
  assert.equal((await say(hi, { to: it })).statusCode, 200)
  assert.deepEqual(asked(), ['d']) // the others rest
  failures = { d: 429 }
  assert.equal((await say(hi, { to: it })).statusCode, 429)
  assert.deepEqual(asked(), ['d'])
  assert.equal((await say(hi, { to: it })).statusCode, 429)
  assert.deepEqual(asked(), [])
})

const heygen = (rest) => ({ heygen: { apiKey: 'or-key', baseURL: `http://127.0.0.1:${fake.address().port}/or`, freeModel: 'hey:free', ...rest } })

test('HeyGen speaks first, with its own voices, in the language of the app', async (t) => {
  const it = await build({ ...settings(), ...heygen() })
  t.after(() => it.close())
  assert.equal(await modeOf(it), 'on')
  const res = await say({ text: 'שלום [laughs]', gender: 'male' }, { to: it, lang: '/he' })
  assert.deepEqual([res.statusCode, res.payload, res.headers['content-type']], [200, 'heygen', 'audio/l16;rate=44100;channels=1'])
  await say({ text: 'Hi', gender: 'female' }, { to: it })
  assert.deepEqual(requests.map((r) => [r.url, r.key]), [['/or/key', 'Bearer or-key'], ['/or/audio/speech', 'Bearer or-key'], ['/or/audio/speech', 'Bearer or-key']])
  assert.deepEqual(requests[1].body, {
    model: 'hey:free', input: 'שלום  laughs', voice: 'lucian', response_format: 'pcm', provider: { options: { heygen: { language: 'he' } } },
  })
  assert.deepEqual([requests[2].body.voice, requests[2].body.provider.options.heygen.language], ['nadine', 'en'])
})

test('after HeyGen comes Gemini, and the paid HeyGen only if it is allowed', async (t) => {
  const hi = { text: 'Hi', gender: 'female' }
  const ask = async (speech) => {
    const it = await build({ ...settings(), ...speech })
    t.after(() => it.close())
    requests = []
    const res = await say(hi, { to: it })
    return [res.statusCode, requests.map((r) => r.body.model)]
  }
  failures = { 'hey:free': 429 }
  assert.deepEqual(await ask(heygen()), [200, ['hey:free', 'test-tts']])
  failures = { 'hey:free': 429, 'test-tts': 429 }
  assert.deepEqual(await ask(heygen()), [429, ['hey:free', 'test-tts']])
  assert.deepEqual(await ask(heygen({ paidModel: 'hey' })), [200, ['hey:free', 'test-tts', 'hey']])
  failures = { 'hey:free': 401 } // a rejected key: not asked with it again
  assert.deepEqual(await ask(heygen({ paidModel: 'hey' })), [200, ['hey:free', 'test-tts']])
  assert.deepEqual(await ask({ ...heygen(), apiKey: undefined }), [503, ['hey:free']])
})

test('recordings are limited', async () => {
  const limited = await build(settings(), { ...NO_LIMITS, perMinute: 1 })
  const hi = { text: 'Hi', gender: 'female' }
  assert.equal((await say(hi, { to: limited })).statusCode, 200)
  const res = await say(hi, { to: limited })
  assert.equal(res.statusCode, 429)
  assert.match(res.json().message, /Too many recordings/)
  assert.ok(res.headers['retry-after'])
  await limited.close()
})
