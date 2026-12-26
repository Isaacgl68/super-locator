import { Readable } from 'node:stream'
import { GENDERS } from '../../ai/speech/index.js'

const MAX_CHARS = 2000 // a chat reply is 1-3 sentences
const TIMEOUT = 60_000

const body = {
  type: 'object',
  properties: {
    text: { type: 'string', maxLength: MAX_CHARS, pattern: '[\\p{L}\\p{N}]' }, // something to say
    gender: { enum: GENDERS },
  },
  required: ['text', 'gender'],
}

/**
 * Text to speech, for the replies of the AI chats.
 * @param {{ speech: ReturnType<typeof import('../../ai/speech/index.js').createSpeech>, lang: 'en'|'he' }} options lang = the language of the texts
 */
export default async function speechRoutes(fastify, { speech, lang }) {
  const isOff = () => fastify.httpErrors.serviceUnavailable('Text to speech is off: see TTL_SOUND, OPENROUTER_API_KEY and GEMINI_API_KEY in backend/.env')

  // What the UI offers: no sound, a button, or also reading each reply by itself.
  fastify.get('/speech', async () => ({ mode: await speech.mode() }))

  // Answers the sound as it is made: raw samples, their rate in the content type.
  fastify.post('/speech', { schema: { body } }, async (req, reply) => {
    if (speech.isOff) throw isOff()
    await fastify.checkSpeechLimits(req, reply)
    // The user stopped it or left
    const ctrl = new AbortController()
    reply.raw.on('close', () => ctrl.abort())
    try {
      // A failure before any sound gets its status; a later one cuts the response.
      const { rate, chunks } = await speech.speak({ ...req.body, lang }, AbortSignal.any([ctrl.signal, AbortSignal.timeout(TIMEOUT)]))
      return reply.type(`audio/l16;rate=${rate};channels=1`).send(Readable.from(chunks, { objectMode: false }))
    } catch (err) {
      if (ctrl.signal.aborted) return reply.code(499).send() // nobody is listening
      req.log.error({ err }, 'Text to speech failed')
      if (speech.isOff) throw isOff()
      if (err.status === 429) throw fastify.httpErrors.tooManyRequests('The speech service is over its limit, try again later')
      throw fastify.httpErrors.badGateway(`The speech service failed${err.status ? ` (status ${err.status})` : ''}`)
    }
  })
}
