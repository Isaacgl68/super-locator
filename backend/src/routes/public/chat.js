import { MaxTurnsExceededError, OpenAIProvider, Runner, assistant } from '@openai/agents'
import { askStoreAgent, createStoreAgent } from '../../ai/storeAgent.js'
import { AI_PROVIDERS } from '../../config.js'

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

/**
 * AI chat: an agent of the OpenAI Agents SDK (src/ai/storeAgent.js), on a model from OpenRouter or OpenAI.
 * The server keeps no conversation: the client sends it each time.
 * @param {{ db: import('node:sqlite').DatabaseSync, ai: { provider?: 'openrouter'|'openai', apiKey?: string, model?: string, baseURL: string,
 *   tracing?: boolean, tracingApiKey?: string } }} options
 *   db = the language's database; ai: see resolveAi() in config.js
 */
export default async function chatRoutes(fastify, { db, ai }) {
  const { provider = 'openrouter' } = ai
  const configured = Boolean(ai.apiKey && ai.model)
  const agent = createStoreAgent({ db, model: ai.model, provider })
  const runner = new Runner({
    // OpenAI through its Responses API (the SDK's default), OpenRouter through Chat Completions
    modelProvider: new OpenAIProvider({ apiKey: ai.apiKey, baseURL: ai.baseURL, useResponses: provider === 'openai' }),
    // Traces go to OpenAI, with the whole conversation and the tool calls in them.
    tracingDisabled: !(ai.tracing && ai.tracingApiKey),
    tracing: { apiKey: ai.tracingApiKey },
    workflowName: 'Store chat',
  })

  // Answers { message, filter }: see askStoreAgent.
  fastify.post('/chat', {
    schema: {
      body: {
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
      },
    },
  }, async (req, reply) => {
    if (!configured) {
      const { keyEnv, modelEnv } = AI_PROVIDERS[provider]
      throw fastify.httpErrors.serviceUnavailable(
        `The AI chat is not set up: set ${keyEnv} and ${modelEnv} in backend/.env and restart the backend`,
      )
    }
    const messages = req.body.messages.map(({ role, content }) =>
      role === 'assistant' ? assistant(content.slice(0, MAX_ASSISTANT_CHARS)) : { role, content })
    // The user stopped the reply or left: stop generating (and paying for) it.
    const ctrl = new AbortController()
    reply.raw.on('close', () => ctrl.abort())

    let answer
    try {
      answer = await askStoreAgent(runner, agent, messages, { signal: ctrl.signal, maxTurns: MAX_TURNS })
    } catch (err) {
      if (ctrl.signal.aborted) return reply.code(499).send() // nobody is listening
      // Its details only go to the log.
      req.log.error({ err }, 'AI chat request failed')
      if (err instanceof MaxTurnsExceededError) throw fastify.httpErrors.badGateway('The AI service did not finish its answer')
      throw fastify.httpErrors.badGateway(`The AI service failed${err.status ? ` (status ${err.status})` : ''}`)
    }
    if (!answer.message) throw fastify.httpErrors.badGateway('The AI service sent an empty answer')
    return answer
  })
}
