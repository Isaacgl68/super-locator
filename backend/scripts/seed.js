// Usage: npm run seed            (load demo data if the DB is empty)
//        npm run seed -- --reset (wipe all rows, then load demo data)
import { resolveDbFile } from '../src/config.js'
import { openDb } from '../src/db/connection.js'
import { clear, isEmpty, seed } from '../src/db/seed.js'

const file = resolveDbFile()
const db = openDb(file)
if (process.argv.includes('--reset')) clear(db)
if (isEmpty(db)) {
  seed(db)
  console.log(`seeded ${file}`)
} else {
  console.log(`${file} already has data (use --reset to replace it)`)
}
db.close()
