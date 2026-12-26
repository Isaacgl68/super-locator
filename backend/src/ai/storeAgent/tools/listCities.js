import { tool } from '@openai/agents'
import { z } from 'zod'
import * as stores from '../../../db/stores.js'
import { chainId, nameFilter, sectorId } from '../filter.js'
import { listed } from '../results.js'

export const listCities = (db) => tool({
  name: 'list_cities',
  description: 'List the names of cities that have stores, optionally only stores of a type and / or chain.',
  parameters: z.object({ name: nameFilter, sectorId, chainId }),
  execute: ({ name, sectorId, chainId }) => listed(stores.listCities(db, { q: name, sectorId, chainId })),
})
