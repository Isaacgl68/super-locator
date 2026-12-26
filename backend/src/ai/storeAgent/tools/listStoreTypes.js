import { tool } from '@openai/agents'
import { z } from 'zod'
import * as stores from '../../../db/stores.js'
import { nameFilter } from '../filter.js'
import { listed } from '../results.js'

export const listStoreTypes = (db) => tool({
  name: 'list_store_types',
  description: 'List the store types that have stores (supermarket, pharmacy...): id and name.',
  parameters: z.object({ name: nameFilter }),
  execute: ({ name }) => listed(stores.listRetailSectors(db, { q: name, withStores: true })),
})
