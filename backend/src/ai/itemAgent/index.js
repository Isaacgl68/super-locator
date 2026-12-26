import { openStorePlan } from '../../db/storePlan.js'
import { askChatAgent, createChatAgent } from '../agent.js'
import { instructions } from './instructions.js'
import { tools } from './tools/index.js'

/** The floor plan page's agent: finds things in one store, given in the run's context ({ store, plan }). */
export const createItemAgent = ({ lang, model, provider }) =>
  createChatAgent({ name: 'Item assistant', instructions: instructions(lang), model, provider, tools })

/**
 * Run the agent on a conversation about a store. The findings in the reply are on that store's floor plans, so the UI can highlight them as is.
 * @param {import('@openai/agents').Runner} runner
 * @param {{ db: import('node:sqlite').DatabaseSync, store: object, signal?: AbortSignal, maxTurns?: number }} options
 * @returns {Promise<{ message: string, findings: { type: 'category'|'product'|'item', id: string, name: string, above: { id, name }[],
 *   via: { id, name }|null, planItemId?: string, places: { name: string, floor: { id, name } }[] }[] }>}
 */
export const askItemAgent = async (runner, agent, messages, { db, store, ...options }) => ({
  findings: [], ...await askChatAgent(runner, agent, messages, { ...options, context: { store, plan: openStorePlan(db, store) } }),
})
