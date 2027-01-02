import { openStorePlan } from '../../db/storePlan.js'
import { askChatAgent, createChatAgent } from '../agent.js'
import { instructions } from './instructions.js'
import { createShelfSearch } from './shelfSearch.js'
import { tools } from './tools/index.js'

const MAX_SUGGESTED = 5

/** The shelves that fit the user's last message. What "how do I get there?" is about is in the message before it, so that is searched with both too. */
async function suggestShelves(searchShelves, messages) {
  const [last, before] = messages.filter((m) => m.role === 'user').map((m) => m.content).reverse()
  const [own, withBefore = []] = await searchShelves(before ? [last, `${before}\n${last}`] : [last], MAX_SUGGESTED) ?? [[]]
  const inTurn = own.flatMap((shelf, i) => [shelf, withBefore[i]]).filter(Boolean)
  return [...new Map(inTurn.map((shelf) => [JSON.stringify(shelf), shelf])).values()].slice(0, MAX_SUGGESTED)
}

/**
 * The floor plan page's agent: finds things in one store, given in the run's context: { store, plan, searchShelves, suggested }, where
 * searchShelves = see createShelfSearch, null without the search by meaning; suggested = see suggestShelves.
 */
export const createItemAgent = ({ lang, model, provider }) =>
  createChatAgent({ name: 'Item assistant', instructions: instructions(lang), model, provider, tools })

/**
 * Run the agent on a conversation about a store. With `vectorSearch`, the shelves that fit the user's last message are searched first and given to
 * the agent, which can then often answer without calling a tool. The findings in the reply are on that store's floor plans, so the UI can highlight them as is.
 * @param {import('@openai/agents').Runner} runner
 * @param {{ db: import('node:sqlite').DatabaseSync, store: object, lang: 'en'|'he', vectorSearch?: object|null, log?: object, signal?: AbortSignal,
 *   maxTurns?: number }} options vectorSearch = fastify.vectorSearch
 * @returns {Promise<{ message: string, findings: { type: 'category'|'product'|'item', id: string, name: string, above: { id, name }[],
 *   via: { id, name }|null, planItemId?: string, places: { name: string, floor: { id, name } }[] }[] }>}
 */
export async function askItemAgent(runner, agent, messages, { db, store, lang, vectorSearch, log, ...options }) {
  const plan = openStorePlan(db, store)
  const searchShelves = vectorSearch ? createShelfSearch({ vectorSearch, db, lang, store, plan, log, signal: options.signal }) : null
  const suggested = searchShelves && messages.some((m) => m.role === 'user') ? await suggestShelves(searchShelves, messages) : []
  return { findings: [], ...await askChatAgent(runner, agent, messages, { ...options, context: { store, plan, searchShelves, suggested } }) }
}
