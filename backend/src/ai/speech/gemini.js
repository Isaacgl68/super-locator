import { SpeechError, failure } from './errors.js'

const VOICES = { female: 'Sulafat', male: 'Achird' }
const RATE = 24000 // samples a second
const KEY_STATUSES = [401, 403]

/**
 * Gemini's voices, as a service of createSpeech().
 * @param {{ apiKey: string, baseURL: string, models: string[] }} settings
 */
export const createGemini = ({ apiKey, baseURL, models }) => ({
  name: 'Gemini (GEMINI_API_KEY, GEMINI_TTS_MODEL)',
  rate: RATE,
  keyStatuses: KEY_STATUSES,
  check: (signal) => fetch(`${baseURL}/models/${models[0]}`, { headers: { 'x-goog-api-key': apiKey }, signal }),
  speak: (model, what, signal) => speak({ apiKey, model, baseURL }, what, signal),
})

/** Gemini, which finds the text's language by itself. Streamed: the first chunk comes long before the whole recording. */
async function* speak({ apiKey, model, baseURL }, { text, gender }, signal) {
  const res = await fetch(`${baseURL}/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      model,
      stream: true,
      input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: VOICES[gender] }] },
      store: false, // don't keep it at Google for later calls
    }),
    signal,
  })
  if (!res.ok) throw await failure(res, KEY_STATUSES)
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
