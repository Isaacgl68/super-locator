import { SpeechError, failure } from './errors.js'

const VOICES = { female: 'nadine', male: 'lucian' } // Bar Code, Shimi
const RATE = 44100 // samples a second
const KEY_STATUSES = [401] // OpenRouter's 403 is about the text, not the key

/**
 * HeyGen's voices on OpenRouter, as a service of createSpeech().
 * @param {{ apiKey: string, baseURL: string }} settings
 */
export const createHeygen = ({ apiKey, baseURL }) => ({
  name: 'OpenRouter (OPENROUTER_API_KEY)',
  rate: RATE,
  keyStatuses: KEY_STATUSES,
  check: (signal) => fetch(`${baseURL}/key`, { headers: { Authorization: `Bearer ${apiKey}` }, signal }),
  speak: (model, what, signal) => speak({ apiKey, model, baseURL }, what, signal),
})

/** HeyGen Voice through OpenRouter. Streamed. */
async function* speak({ apiKey, model, baseURL }, { text, gender, lang }, signal) {
  const res = await fetch(`${baseURL}/audio/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      input: text,
      voice: VOICES[gender],
      response_format: 'pcm',
      provider: { options: { heygen: { language: lang } } }, // else it guesses it from the text
    }),
    signal,
  })
  if (!res.ok) throw await failure(res, KEY_STATUSES)
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes(`rate=${RATE}`)) throw new SpeechError(`${model} sent ${type}`)
  for await (const chunk of res.body) yield Buffer.from(chunk)
}
