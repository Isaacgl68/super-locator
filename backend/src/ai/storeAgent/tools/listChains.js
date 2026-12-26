import { tool } from '@openai/agents'
import { z } from 'zod'
import * as stores from '../../../db/stores.js'
import { nameFilter, sectorId } from '../filter.js'
import { listed } from '../results.js'

export const listChains = (db) => tool({
  name: 'list_chains',
  description: 'List the chains that have stores, optionally only stores of a type: id, name, store type id and number of stores.',
  parameters: z.object({ name: nameFilter, sectorId }),
  execute: ({ name, sectorId }) => listed(stores.listChains(db, { q: name, sectorId, withStores: true })),
})
