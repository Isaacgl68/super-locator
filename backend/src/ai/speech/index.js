import { SpeechError, failure } from './errors.js'
import { createGemini } from './gemini.js'
import { createHeygen } from './heygen.js'

export const GENDERS = ['female', 'male']

const CHECK_TIMEOUT = 10_000
const START_TIMEOUT = 5_000 // without a sound by then, the next model is tried
const REST = 60_000 // of a model that failed

/** The text as it should be spoken: without Markdown marks and links, and without <...> and [...], which the models take as sounds to make. */
const spoken = (text) => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#<>[\]]+/g, ' ').trim()

// A service (heygen.js, gemini.js) = { name, rate, keyStatuses, check(signal), speak(model, what, signal) }: check asks it something free that
// needs a good key; speak yields raw 16-bit little-endian mono, as the frontend's PcmPlayer.js plays, `rate` samples a second.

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
  const heygenService = heygen?.apiKey && createHeygen(heygen)
  const geminiService = settings.apiKey && createGemini(settings)
  const services = [heygenService, geminiService].filter(Boolean)
  // In the order they are tried
  const models = [
    ...(heygenService ? [{ name: heygen.freeModel, service: heygenService }] : []),
    ...(geminiService ? settings.models : []).map((name) => ({ name, service: geminiService })),
    ...(heygenService && heygen.paidModel ? [{ name: heygen.paidModel, service: heygenService }] : []),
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
        const res = await service.check(AbortSignal.timeout(CHECK_TIMEOUT))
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
        const { name, service } = model
        if (rejected.has(service) || pausedUntil.get(name) > Date.now()) continue
        const slow = new AbortController()
        const timer = model === models.at(-1) ? null
          : setTimeout(() => slow.abort(new SpeechError(`${name} is too slow`)), settings.startTimeout ?? START_TIMEOUT)
        try {
          const rest = service.speak(name, { ...what, text: spoken(what.text) }, AbortSignal.any([signal, slow.signal]))
          const { value: first } = await rest.next()
          if (!first) throw new SpeechError(`${name} sent no audio`)
          return { rate: service.rate, chunks: (async function* () {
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
