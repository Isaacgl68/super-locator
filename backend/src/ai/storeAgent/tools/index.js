import { answerUser } from './answerUser.js'
import { countStores } from './countStores.js'
import { listChains } from './listChains.js'
import { listCities } from './listCities.js'
import { listStoreTypes } from './listStoreTypes.js'
import { searchStores } from './searchStores.js'

/** The store finder agent's tools, reading one language's database. */
export const createTools = (db) => [listStoreTypes, listChains, listCities, countStores, searchStores, answerUser].map((create) => create(db))
