import { tool } from '@openai/agents'
import { resolveFilter, storeFilter } from '../filter.js'
import { largeList, listed } from '../results.js'

const MAX_STORES = 20 // more than this: count_stores and the filter are for that

export const searchStores = (db) => tool({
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
})
