import { setTimeout as sleep } from 'node:timers/promises'
import { describeShelf } from './results.js'

const PATIENCE_MS = 2000 // it usually takes about 300 ms

/**
 * Search one store's shelves by meaning, for the model.
 * @returns {(texts: string[], limit: number) => Promise<object[][]|null>} for each text its closest shelves, best first. Never throws: null = the
 *   search failed or is too slow, and the chat goes on without it.
 */
export const createShelfSearch = ({ vectorSearch, db, lang, store, plan, log, signal }) => async (texts, limit) => {
  const ctrl = new AbortController() // of the timer
  try {
    const found = await Promise.race([
      // Goes on after the time is up: the vectors it makes for edited shelves are there for the next search
      vectorSearch.searchPartitions({ db, lang, storeId: store.id, queries: texts, limit, signal }),
      sleep(PATIENCE_MS, null, { signal: ctrl.signal }),
    ])
    if (!found) log?.warn('The search by meaning is too slow, the chat goes on without it')
    // A shelf that was added since the plan was read isn't in it
    return found && found.map((hits) => hits.map((hit) => plan.shelf(hit.partition.id)).filter(Boolean).map((shelf) => describeShelf(plan, shelf)))
  } catch (err) {
    if (!signal?.aborted) log?.warn({ err }, 'The search by meaning failed, the chat goes on without it')
    return null
  } finally {
    ctrl.abort()
  }
}
