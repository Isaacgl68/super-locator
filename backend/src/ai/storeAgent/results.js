import * as stores from '../../db/stores.js'

export const LARGE_LIST = 25 // more stores than this: ask to narrow the search (StoreFinderStore.js has it as well)
const MAX_LISTED = 100

/** A list for the model: how many there are, and the first `max`. */
export const listed = (rows, max = MAX_LISTED) => ({ total: rows.length, results: rows.slice(0, max) })

/**
 * For more than LARGE_LIST stores: `large` and `narrowBy`, the filters not used yet that would split them, each with its
 * most common options (how many stores). Otherwise nothing.
 */
export function largeList(db, { filter, stores: found }) {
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
