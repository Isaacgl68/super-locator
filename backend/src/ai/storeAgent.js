import { Agent, tool } from '@openai/agents'
import { z } from 'zod'
import * as stores from '../db/stores.js'

const LARGE_LIST = 25 // more stores than this: ask to narrow the search (StoreFinderStore.js has it as well)

const INSTRUCTIONS = `You are the assistant of a web app that helps shoppers find a store.

Finding stores: a store search has up to four filters: store type, chain, city, and text (words of the store's name or address).
- Get the ids and exact names of the filters from the tools list_store_types, list_chains and list_cities; never guess them.
  Names in the data may be spelled differently or be in another language than the user's: if a name isn't found, list again without it
  and look for the one the user means.
- Prefer the store type, chain and city filters. Use "q" only for a particular store or street ("the Sonya store", "on Ahuza street"):
  look for it with search_stores, and use words as they are spelled in the results. For one store, "q" is its full name.
  Then you may tell the user its name and address.
- Use only the filters the user asked for: with a chain, add the store type only if the user asked for it too.
- Then call count_stores with the filters. If it finds none, say so and suggest a wider search that you checked.
- A result with "large" is a long list for the user (more than ${LARGE_LIST} stores). Say how many there are and ask one short question that
  narrows it, by a filter in "narrowBy", with two or three of its options as examples (prefer city, then chain). Still give the
  "filter", so the user can also see them all. If the user already said they want them all, don't ask.
- In answer_user give the number of stores and the filters in "message", and the same filters in "filter": the app shows the user a
  button that lists these stores. Don't list several stores yourself, and don't mention ids or tools.
- Set "filter" to null when the answer is not about a store search, nothing was found, or you need to ask the user something before you can search.

Every reply to the user, of any kind, is one call of answer_user, after you have everything you need: the user sees nothing else.

You can't see anything else in the app (floor plans, items, stock, prices, opening hours): never make up such details, say you don't have them.
You can also help with general shopping questions: what to buy, shopping lists, recipes, in what kind of department an item usually is.
Keep every message very short: one to three short sentences, or a list of at most 6 short lines.
Write it in the language of the user's last message, as plain text without Markdown.`

const MAX_LISTED = 100
const MAX_STORES = 20 // more than this: count_stores and the filter are for that
const MAX_TEXT = 100 // as in GET /stores?q

// Every field is required (strict schemas), null = not used
const nameFilter = z.string().nullable().describe('Only names that contain this text (any case); null = all')
const sectorId = z.string().nullable().describe('Store type id from list_store_types; null = any')
const chainId = z.string().nullable().describe('Chain id from list_chains; null = any')
const city = z.string().nullable().describe('Exact city name from list_cities; null = any')
const q = z.string().nullable().describe('Words that are all in the store\'s name or address, any case and order; null = any')
const storeFilter = z.object({ sectorId, chainId, city, q })

const listed = (rows, max = MAX_LISTED) => ({ total: rows.length, results: rows.slice(0, max) })

/**
 * A model's filter checked against the database, with the names the UI shows.
 * @returns {{ filter: { sector: { id, name }|null, chain: { id, name }|null, city: string|null, q: string|null }, stores: object[], count: number }
 *   | { error: string }}
 */
function resolveFilter(db, ids) {
  const [sectorId, chainId, city, q] = [ids.sectorId, ids.chainId, ids.city, ids.q].map((v) => v?.trim() || null)
  if (!sectorId && !chainId && !city && !q) return { error: 'Use at least one filter' }
  if (q?.length > MAX_TEXT) return { error: `q is longer than ${MAX_TEXT} characters, use fewer words` }
  const sector = sectorId && stores.listRetailSectors(db).find((s) => s.id === sectorId)
  if (sectorId && !sector) return { error: 'No such sectorId, get it from list_store_types' }
  const chain = chainId && stores.getChain(db, chainId)
  if (chainId && !chain) return { error: 'No such chainId, get it from list_chains' }
  const found = stores.listStores(db, { sectorId, chainId, city, q })
  return {
    filter: { sector: sector || null, chain: chain ? { id: chain.id, name: chain.name } : null, city: city && (found[0]?.city ?? city), q },
    stores: found,
    count: found.length,
  }
}

/**
 * For more than LARGE_LIST stores: `large` and `narrowBy`, the filters not used yet that would split them, each with its
 * most common options (how many stores). Otherwise nothing.
 */
function largeList(db, { filter, stores: found }) {
  if (found.length <= LARGE_LIST) return {}
  const names = (rows) => new Map(rows.map((r) => [r.id, r.name]))
  const chains = names(stores.listChains(db))
  const sectors = names(stores.listRetailSectors(db))
  const narrowBy = {}
  for (const [key, used, valueOf] of [
    ['city', filter.city, (s) => s.city],
    ['chain', filter.chain, (s) => chains.get(s.chainId)],
    ['storeType', filter.sector, (s) => sectors.get(s.effectiveSectorId)],
  ]) {
    if (used) continue
    const counts = new Map()
    for (const value of found.map(valueOf)) if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
    if (counts.size > 1) {
      narrowBy[key] = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count }))
    }
  }
  return { large: true, narrowBy }
}

/**
 * The chat's agent, with tools that read one language's database. It answers by calling answer_user, which puts the reply in the
 * run's context. (Not an `outputType`: with a JSON response format models answer at once instead of calling the tools.)
 */
export function createStoreAgent({ db, model, provider }) {
  return new Agent({
    name: 'Store assistant',
    instructions: INSTRUCTIONS,
    model,
    modelSettings: {
      timeoutMs: 120_000,
      toolChoice: 'required',
      // OpenRouter: only hosts of the model that support all we send (such as the tool choice)
      ...(provider === 'openrouter' && { providerData: { provider: { require_parameters: true } } }),
    },
    resetToolChoice: false, // required for every model call, not only the first
    toolUseBehavior: ({ context }) =>
      context.reply ? { isFinalOutput: true, isInterrupted: undefined, finalOutput: context.reply.message } : { isFinalOutput: false, isInterrupted: undefined },
    tools: [
      tool({
        name: 'list_store_types',
        description: 'List store types (supermarket, pharmacy...): id and name.',
        parameters: z.object({ name: nameFilter }),
        execute: ({ name }) => listed(stores.listRetailSectors(db, { q: name })),
      }),
      tool({
        name: 'list_chains',
        description: 'List store chains: id, name, store type id and number of stores.',
        parameters: z.object({ name: nameFilter, sectorId }),
        execute: ({ name, sectorId }) => listed(stores.listChains(db, { q: name, sectorId })),
      }),
      tool({
        name: 'list_cities',
        description: 'List the names of cities that have stores, optionally only stores of a type and / or chain.',
        parameters: z.object({ name: nameFilter, sectorId, chainId }),
        execute: ({ name, sectorId, chainId }) => listed(stores.listCities(db, { q: name, sectorId, chainId })),
      }),
      tool({
        name: 'count_stores',
        description: 'Count the stores that match all the given filters (at least one).',
        parameters: storeFilter,
        execute: (ids) => {
          const result = resolveFilter(db, ids)
          return result.error ? { error: result.error } : { count: result.count, ...largeList(db, result) }
        },
      }),
      tool({
        name: 'search_stores',
        description: `Look up particular stores by name or address: their name, address and city (the first ${MAX_STORES}).`,
        parameters: storeFilter,
        execute: (ids) => {
          const result = resolveFilter(db, ids)
          if (result.error) return { error: result.error }
          const rows = result.stores.map((s) => ({
            name: s.name, address: [s.address1, s.address2].filter(Boolean).join(', '), city: s.city,
          }))
          return { ...listed(rows, MAX_STORES), ...largeList(db, result) }
        },
      }),
      tool({
        name: 'answer_user',
        description: 'Send the reply to the user. This ends your work.',
        parameters: z.object({
          message: z.string().describe('The answer to show to the user'),
          filter: storeFilter.nullable().describe('The store search the answer is about; null = none'),
        }),
        execute: ({ message, filter }, { context }) => {
          if (!message.trim()) return { error: 'The message is empty' }
          const { error, filter: resolved, count } = filter ? resolveFilter(db, filter) : {}
          if (error) return { error }
          if (filter && !count) return { error: 'No store matches this filter: set it to null and tell the user' }
          context.reply = { message: message.trim(), filter: filter && { ...resolved, count } }
          return 'sent'
        },
      }),
    ],
  })
}

/**
 * Run the agent on a conversation. The filter in the reply exists and finds stores, so the UI can apply it as is.
 * @param {import('@openai/agents').Runner} runner
 * @param {{ signal?: AbortSignal, maxTurns?: number }} options
 * @returns {Promise<{ message: string, filter: { sector: { id, name }|null, chain: { id, name }|null, city: string|null, q: string|null, count: number }|null }>}
 */
export async function askStoreAgent(runner, agent, messages, options) {
  const context = {}
  const { finalOutput } = await runner.run(agent, messages, { ...options, context })
  return context.reply ?? { message: finalOutput?.trim() ?? '', filter: null } // a model that answered with plain text anyway
}
