import { z } from 'zod'
import * as stores from '../../db/stores.js'

const MAX_TEXT = 100 // as in GET /stores?q

// Every field is required (strict schemas), null = not used
export const nameFilter = z.string().nullable().describe('Only names that contain this text (any case); null = all')
export const sectorId = z.string().nullable().describe('Store type id from list_store_types; null = any')
export const chainId = z.string().nullable().describe('Chain id from list_chains; null = any')
const city = z.string().nullable().describe('Exact city name from list_cities; null = any')
const q = z.string().nullable().describe('Words that are all in the store\'s name or address, any case and order; null = any')
export const storeFilter = z.object({ sectorId, chainId, city, q })

/**
 * A model's filter checked against the database, with the names the UI shows.
 * @returns {{ filter: { sector: { id, name }|null, chain: { id, name }|null, city: string|null, q: string|null }, stores: object[], count: number }
 *   | { error: string }}
 */
export function resolveFilter(db, ids) {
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
