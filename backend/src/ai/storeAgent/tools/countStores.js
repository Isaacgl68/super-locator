import { tool } from '@openai/agents'
import { resolveFilter, storeFilter } from '../filter.js'
import { largeList } from '../results.js'

export const countStores = (db) => tool({
  name: 'count_stores',
  description: 'Count the stores that match all the given filters (at least one).',
  parameters: storeFilter,
  execute: (ids) => {
    const result = resolveFilter(db, ids)
    return result.error ? { error: result.error } : { count: result.count, ...largeList(db, result) }
  },
})
