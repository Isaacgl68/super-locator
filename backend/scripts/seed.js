// Add --lang=he to any of these for the Hebrew database (seed/he -> super.he.sqlite); default: en.
// Usage: npm run seed            (load demo data if the DB is empty)
//        npm run seed -- --reset (wipe all rows, then load demo data)
//        npm run seed -- --categories (add sectors + chains, then the item categories and their
//                                    products from seed/<lang>/categories.json + products.json; keeps other data)
//        npm run seed -- --products (add the products of seed/<lang>/products.json and put them in the demo floor
//                                    plans' partitions that hold none; keeps other data)
//        npm run seed -- --chains (add sectors + chains from seed/<lang>/chains.json; keeps other data)
//        npm run seed -- --stores (add sectors + chains, then the demo stores from seed/<lang>/stores.json
//                                    and the demo floor plans, e.g. store-1004.json; keeps other data)
import { DEFAULT_LANG, LANGS, resolveDbFile } from '../src/config.js'
import { openDb, tx } from '../src/db/connection.js'
import {
  clear, isEmpty, seed, seedCategories, seedChains, seedFloorPlans, seedPartitionProducts, seedProducts, seedStores,
} from '../src/db/seed.js'

const lang = process.argv.find((a) => a.startsWith('--lang='))?.slice('--lang='.length) ?? DEFAULT_LANG
if (!LANGS.includes(lang)) {
  console.error(`unknown language "${lang}" (use ${LANGS.join(' or ')})`)
  process.exit(1)
}
const file = resolveDbFile(lang)
const db = openDb(file)
const withStores = process.argv.includes('--stores')
if (process.argv.includes('--categories')) {
  // the sectors first: categories belong to one
  const added = tx(db, () => ({ ...seedChains(db, lang), categories: seedCategories(db, lang), products: seedProducts(db, lang) }))
  console.log(`${file}: added ${added.sectors} retail sector(s), ${added.chains} chain(s), ${added.categories} categories and ${added.products} products`)
} else if (process.argv.includes('--products')) {
  const added = tx(db, () => ({ products: seedProducts(db, lang), links: seedPartitionProducts(db, lang) }))
  console.log(`${file}: added ${added.products} products and put products in partitions ${added.links} time(s)`)
} else if (withStores || process.argv.includes('--chains')) {
  const added = tx(db, () => {
    const counts = { ...seedChains(db, lang), stores: withStores ? seedStores(db, lang) : 0 }
    return { ...counts, plans: withStores ? seedFloorPlans(db, lang) : 0 }
  })
  console.log(
    `${file}: added ${added.sectors} retail sector(s), ${added.chains} chain(s), ${added.stores} store(s) and ${added.plans} floor plan(s)`,
  )
} else {
  if (process.argv.includes('--reset')) clear(db)
  if (isEmpty(db)) {
    seed(db, lang)
    console.log(`seeded ${file}`)
  } else {
    console.log(`${file} already has data (use --reset to replace it)`)
  }
}
db.close()
