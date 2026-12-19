// Usage: npm run seed            (load demo data if the DB is empty)
//        npm run seed -- --reset (wipe all rows, then load demo data)
//        npm run seed -- --categories (add sectors + chains, then the item categories from
//                                    seed/categories.json; keeps other data)
//        npm run seed -- --chains (add sectors + chains from seed/chains.json; keeps other data)
//        npm run seed -- --stores (add sectors + chains, then the demo stores from seed/stores.json
//                                    and the demo floor plans, e.g. seed/store-1004.json; keeps other data)
import { resolveDbFile } from '../src/config.js'
import { openDb, tx } from '../src/db/connection.js'
import { clear, isEmpty, seed, seedCategories, seedChains, seedFloorPlans, seedStores } from '../src/db/seed.js'

const file = resolveDbFile()
const db = openDb(file)
const withStores = process.argv.includes('--stores')
if (process.argv.includes('--categories')) {
  // the sectors first: categories belong to one
  const added = tx(db, () => ({ ...seedChains(db), categories: seedCategories(db) }))
  console.log(`${file}: added ${added.sectors} retail sector(s), ${added.chains} chain(s) and ${added.categories} categories`)
} else if (withStores || process.argv.includes('--chains')) {
  const added = tx(db, () => {
    const counts = { ...seedChains(db), stores: withStores ? seedStores(db) : 0 }
    return { ...counts, plans: withStores ? seedFloorPlans(db) : 0 }
  })
  console.log(
    `${file}: added ${added.sectors} retail sector(s), ${added.chains} chain(s), ${added.stores} store(s) and ${added.plans} floor plan(s)`,
  )
} else {
  if (process.argv.includes('--reset')) clear(db)
  if (isEmpty(db)) {
    seed(db)
    console.log(`seeded ${file}`)
  } else {
    console.log(`${file} already has data (use --reset to replace it)`)
  }
}
db.close()
