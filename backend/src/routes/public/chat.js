import { MaxTurnsExceededError, OpenAIProvider, Runner, assistant } from '@openai/agents'
import { askItemAgent, createItemAgent } from '../../ai/itemAgent.js'
import { askStoreAgent, createStoreAgent } from '../../ai/storeAgent.js'
import { AI_PROVIDERS } from '../../config.js'
import { getStore } from '../../db/stores.js'

// Limits on what is sent. A reply has no token limit (it would also cut tool calls and a model's thinking):
// the prompt keeps it short. The frontend's ChatStore.js has the first two as well.
const MAX_MESSAGES = 10
const MAX_USER_CHARS = 300
const MAX_ASSISTANT_CHARS = 4000 // an earlier reply longer than this is shortened, not rejected
// Model calls per reply: each round of tool calls is one, and so is the answer.
const MAX_TURNS = 8

const message = (role, maxLength) => ({
  type: 'object',
  properties: { role: { const: role }, content: { type: 'string', minLength: 1, ...(maxLength && { maxLength }) } },
  required: ['role', 'content'],
})

const body = {
  type: 'object',
  properties: {
    messages: {
      type: 'array',
      minItems: 1,
      maxItems: MAX_MESSAGES,
      items: { anyOf: [message('user', MAX_USER_CHARS), message('assistant')] },
    },
  },
  required: ['messages'],
}

/**
 * AI chat: agents of the OpenAI Agents SDK, on a model from OpenRouter or OpenAI. One finds stores (src/ai/storeAgent.js), one finds
 * things in a store (src/ai/itemAgent.js); they have the same limits, counted together.
 * The server keeps no conversation: the client sends it each time.
 * @param {{ db: import('node:sqlite').DatabaseSync, lang: 'en'|'he', ai: { provider?: 'openrouter'|'openai', apiKey?: string, model?: string, baseURL: string,
 *   tracing?: boolean, tracingApiKey?: string } }} options
 *   db = the database of the language `lang`, which the replies are in; ai: see resolveAi() in config.js
 */
export default async function chatRoutes(fastify, { db, lang, ai }) {
  const { provider = 'openrouter' } = ai
  const configured = Boolean(ai.apiKey && ai.model)
  const storeAgent = createStoreAgent({ db, lang, model: ai.model, provider })
  const itemAgent = createItemAgent({ lang, model: ai.model, provider })
  const createRunner = (workflowName) => new Runner({
    // OpenAI through its Responses API (the SDK's default), OpenRouter through Chat Completions
    modelProvider: new OpenAIProvider({ apiKey: ai.apiKey, baseURL: ai.baseURL, useResponses: provider === 'openai' }),
    // Traces go to OpenAI, with the whole conversation and the tool calls in them.
    tracingDisabled: !(ai.tracing && ai.tracingApiKey),
    tracing: { apiKey: ai.tracingApiKey },
    workflowName,
  })
  const storeRunner = createRunner('Store chat')
  const itemRunner = createRunner('Item chat')

  // Answers { message, filter }: see askStoreAgent.
  fastify.post('/chat', { schema: { body } }, (req, reply) =>
    answerChat(req, reply, (messages, options) => askStoreAgent(storeRunner, storeAgent, messages, options)))

  // Answers { message, findings }: see askItemAgent. Only for a store whose floor plan users can see.
  fastify.post('/stores/:storeId/chat', {
    schema: {
      params: { type: 'object', properties: { storeId: { type: 'integer', minimum: 0 } }, required: ['storeId'] },
      body,
    },
  }, async (req, reply) => {
    const store = getStore(db, req.params.storeId)
    if (store?.provisionStatus !== 'published') throw fastify.httpErrors.notFound('This store has no published floor plan')
    return answerChat(req, reply, (messages, options) => askItemAgent(itemRunner, itemAgent, messages, { ...options, db, store }))
  })

  /** Check the limits and answer with what `ask(messages, { signal, maxTurns })` gives; its failures are a 502. */
  async function answerChat(req, reply, ask) {
    if (!configured) {
      const { keyEnv, modelEnv } = AI_PROVIDERS[provider]
      throw fastify.httpErrors.serviceUnavailable(
        `The AI chat is not set up: set ${keyEnv} and ${modelEnv} in backend/.env and restart the backend`,
      )
    }
    await fastify.checkChatLimits(req, reply)
    const messages = req.body.messages.map(({ role, content }) =>
      role === 'assistant' ? assistant(content.slice(0, MAX_ASSISTANT_CHARS)) : { role, content })
    // The user stopped the reply or left: stop generating (and paying for) it.
    const ctrl = new AbortController()
    reply.raw.on('close', () => ctrl.abort())

    let answer
    try {
      answer = await ask(messages, { signal: ctrl.signal, maxTurns: MAX_TURNS })
    } catch (err) {
      if (ctrl.signal.aborted) return reply.code(499).send() // nobody is listening
      // Its details only go to the log.
      req.log.error({ err }, 'AI chat request failed')
      if (err instanceof MaxTurnsExceededError) throw fastify.httpErrors.badGateway('The AI service did not finish its answer')
      throw fastify.httpErrors.badGateway(`The AI service failed${err.status ? ` (status ${err.status})` : ''}`)
    }
    if (!answer.message) throw fastify.httpErrors.badGateway('The AI service sent an empty answer')
    return answer
  }
}
