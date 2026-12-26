import { askChatAgent, createChatAgent } from '../agent.js'
import { instructions } from './instructions.js'
import { createTools } from './tools/index.js'

/** The store finder's agent, with tools that read one language's database. */
export const createStoreAgent = ({ db, lang, model, provider }) =>
  createChatAgent({ name: 'Store assistant', instructions: instructions(lang), model, provider, tools: createTools(db) })

/**
 * Run the agent on a conversation. The filter in the reply exists and finds stores, so the UI can apply it as is.
 * @param {import('@openai/agents').Runner} runner
 * @param {{ signal?: AbortSignal, maxTurns?: number }} options
 * @returns {Promise<{ message: string, filter: { sector: { id, name }|null, chain: { id, name }|null, city: string|null, q: string|null, count: number }|null }>}
 */
export const askStoreAgent = async (runner, agent, messages, options) => ({
  filter: null, ...await askChatAgent(runner, agent, messages, options),
})
