/** Each service's voice for each choice; each speaks all its languages. */
const HEYGEN_VOICES = { female: 'nadine', male: 'lucian' } // Bar Code, Shimi
const GEMINI_VOICES = { female: 'Sulafat', male: 'Achird' }
export const GENDERS = ['female', 'male']

// Samples a second of what each sends: raw 16-bit little-endian mono, as the frontend's PcmPlayer.js plays
const HEYGEN_RATE = 44100
const GEMINI_RATE = 24000

/** The text as it should be spoken: without Markdown marks and links, and without <...> and [...], which the models take as sounds to make. */
const spoken = (text) => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#<>[\]]+/g, ' ').trim()

/** A failure of the speech service; `status` = its HTTP status, if it answered. */
export class SpeechError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

/** @param {number[]} keyStatuses the statuses with which the service rejects the key */
async function failure(res, keyStatuses) {
  const text = await res.text()
  const error = new SpeechError(`${new URL(res.url).host}: ${res.status} ${text.slice(0, 1000)}`, res.status)
  error.retryAfter = Number(res.headers.get('retry-after'))
  error.badKey = keyStatuses.includes(res.status) || text.includes('API_KEY_INVALID')
  return error
}

const CHECK_TIMEOUT = 10_000
const START_TIMEOUT = 5_000 // without a sound by then, the next model is tried
const REST = 60_000 // of a model that failed

const HEYGEN_KEY_STATUSES = [401] // OpenRouter's 403 is about the text, not the key
const GEMINI_KEY_STATUSES = [401, 403]

/**
 * The app's text to speech, shared by its languages: HeyGen's free model on OpenRouter, then the Gemini models, then HeyGen's paid one if
 * that is allowed. It is off when it is turned off, or no service has a key that it accepts.
 * @param {{ mode?: 'off'|'on'|'full', startTimeout?: number, apiKey?: string, models?: string[], baseURL?: string,
 *   heygen?: { apiKey?: string, baseURL: string, freeModel: string, paidModel?: string } }} settings see resolveSpeech() in config.js;
 *   apiKey, models and baseURL = Gemini's
 * @param {{ warn: Function }} log
 */
export function createSpeech(settings, log) {
  const { mode = 'off', heygen } = settings
  const heygenService = heygen?.apiKey && {
    name: 'OpenRouter (OPENROUTER_API_KEY)',
    check: () => fetch(`${heygen.baseURL}/key`, { headers: { Authorization: `Bearer ${heygen.apiKey}` }, signal: AbortSignal.timeout(CHECK_TIMEOUT) }),
    keyStatuses: HEYGEN_KEY_STATUSES,
  }
  const geminiService = settings.apiKey && {
    name: 'Gemini (GEMINI_API_KEY, GEMINI_TTS_MODEL)',
    check: () => fetch(`${settings.baseURL}/models/${settings.models[0]}`, {
      headers: { 'x-goog-api-key': settings.apiKey }, signal: AbortSignal.timeout(CHECK_TIMEOUT),
    }),
    keyStatuses: GEMINI_KEY_STATUSES,
  }
  const services = [heygenService, geminiService].filter(Boolean)
  const heygenModel = (model) => ({
    name: model, service: heygenService, rate: HEYGEN_RATE, speak: (what, signal) => speakHeygen({ ...heygen, model }, what, signal),
  })
  const models = [
    ...(heygenService ? [heygenModel(heygen.freeModel)] : []),
    ...(geminiService ? settings.models : []).map((model) => ({
      name: model, service: geminiService, rate: GEMINI_RATE, speak: (what, signal) => speakGemini({ ...settings, model }, what, signal),
    })),
    ...(heygenService && heygen.paidModel ? [heygenModel(heygen.paidModel)] : []),
  ]
  if (mode !== 'off' && !services.length) log.warn('TTL_SOUND is on but there is no OPENROUTER_API_KEY or GEMINI_API_KEY: the AI chat has no sound')

  const rejected = new Set() // services that don't accept the key (or model): until a restart
  const pausedUntil = new Map() // model name -> when to try it again
  const isOff = () => mode === 'off' || rejected.size === services.length
  let checking = null

  /** Is there a service that works? The questions are free and need a good key. */
  async function check() {
    for (const service of services) {
      if (rejected.has(service)) continue
      try {
        const res = await service.check()
        if (!res.ok && res.status !== 429) throw await failure(res, service.keyStatuses) // over the quota = the key is good
        await res.body?.cancel()
        return true
      } catch (err) {
        log.warn({ err }, `Text to speech: the check of ${service.name} failed`)
        if (err.badKey || err.status === 404) rejected.add(service)
      }
    }
    checking = null // maybe only for now: the next call asks again
    return false
  }

  return {
    get isOff() { return isOff() },
    /** What the UI can offer now. @returns {Promise<'off'|'on'|'full'>} */
    async mode() {
      if (isOff()) return 'off'
      checking ??= check()
      return (await checking) && !isOff() ? mode : 'off'
    },
    /**
     * Read a text aloud; resolves when the sound starts. Tries the next model when one is over its quota or fails before that.
     * @param {{ text: string, gender: 'female'|'male', lang: 'en'|'he' }} what
     * @param {AbortSignal} signal
     * @returns {Promise<{ rate: number, chunks: AsyncGenerator<Buffer> }>} raw 16-bit little-endian mono, `rate` samples a second
     */
    async speak(what, signal) {
      let error = new SpeechError('All the speech models are over their quota or failed', 429)
      for (const model of models) {
        const { name, service, rate } = model
        if (rejected.has(service) || pausedUntil.get(name) > Date.now()) continue
        const slow = new AbortController()
        const timer = model === models.at(-1) ? null
          : setTimeout(() => slow.abort(new SpeechError(`${name} is too slow`)), settings.startTimeout ?? START_TIMEOUT)
        try {
          const rest = model.speak({ ...what, text: spoken(what.text) }, AbortSignal.any([signal, slow.signal]))
          const { value: first } = await rest.next()
          if (!first) throw new SpeechError(`${name} sent no audio`)
          return { rate, chunks: (async function* () {
            yield first
            yield* rest
          })() }
        } catch (err) {
          if (signal.aborted) throw err
          if (err.badKey) rejected.add(service)
          else pausedUntil.set(name, Date.now() + (err.retryAfter * 1000 || REST))
          log.warn({ err }, `Text to speech: ${name} failed`)
          error = err
        } finally {
          clearTimeout(timer)
        }
      }
      throw error
    },
  }
}

/** HeyGen Voice through OpenRouter. Streamed. */
async function* speakHeygen({ apiKey, model, baseURL }, { text, gender, lang }, signal) {
  const res = await fetch(`${baseURL}/audio/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      input: text,
      voice: HEYGEN_VOICES[gender],
      response_format: 'pcm',
      provider: { options: { heygen: { language: lang } } }, // else it guesses it from the text
    }),
    signal,
  })
  if (!res.ok) throw await failure(res, HEYGEN_KEY_STATUSES)
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes(`rate=${HEYGEN_RATE}`)) throw new SpeechError(`${model} sent ${type}`)
  for await (const chunk of res.body) yield Buffer.from(chunk)
}

/** Gemini, which finds the text's language by itself. Streamed: the first chunk comes long before the whole recording. */
async function* speakGemini({ apiKey, model, baseURL }, { text, gender }, signal) {
  const res = await fetch(`${baseURL}/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      model,
      stream: true,
      input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: GEMINI_VOICES[gender] }] },
      store: false, // don't keep it at Google for later calls
    }),
    signal,
  })
  if (!res.ok) throw await failure(res, GEMINI_KEY_STATUSES)
  for await (const event of readEvents(res.body)) {
    if (event.event_type === 'error') throw new SpeechError(`Gemini: ${JSON.stringify(event).slice(0, 1000)}`)
    if (event.delta?.type !== 'audio' || !event.delta.data) continue
    yield Buffer.from(event.delta.data, 'base64')
  }
}

/** The JSON events of a server-sent events stream. */
async function* readEvents(body) {
  const decoder = new TextDecoder()
  let text = ''
  for await (const chunk of body) {
    text += decoder.decode(chunk, { stream: true })
    const lines = text.split('\n')
    text = lines.pop()
    for (const line of lines) {
      const data = line.startsWith('data:') ? line.slice(5).trim() : ''
      if (data.startsWith('{')) yield JSON.parse(data) // not the closing [DONE]
    }
  }
}
