// Makes seed/<lang>/embeddings.json: the vectors of the seed data's stores and partitions, for the vector search. Commit them.
// Usage: npm run embeddings            (only texts without a vector are sent to OpenRouter; vectors no longer used are dropped)
//        npm run embeddings -- --reset (make them all again)
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { LANGS, resolveVectorSearch } from '../src/config.js'
import { openDb } from '../src/db/connection.js'
import { listStores } from '../src/db/stores.js'
import { seed, SEED_DIR } from '../src/db/seed.js'
import { partitionDocuments, storeDocuments } from '../src/vectorSearch/documents.js'
import { embed, embeddingsFile, encodeVector, hashOf, readVectors, writeVectors } from '../src/vectorSearch/embeddings.js'

const envFile = fileURLToPath(new URL('../.env', import.meta.url))
if (existsSync(envFile)) process.loadEnvFile(envFile)

const { embeddings } = resolveVectorSearch()
try {
  for (const lang of LANGS) {
    const db = openDb(':memory:') // the seed data itself, without the edits in the local database
    seed(db, lang)
    const documents = [...storeDocuments(db, lang), ...listStores(db).flatMap((s) => partitionDocuments(db, lang, s.id))]
    db.close()
    const texts = new Map(documents.map(({ text }) => [hashOf(text), text]))
    const file = embeddingsFile(SEED_DIR, lang)
    const saved = process.argv.includes('--reset') ? new Map() : readVectors(file, embeddings)
    const missing = [...texts.keys()].filter((hash) => !saved.has(hash))
    if (missing.length) {
      const made = await embed(missing.map((hash) => texts.get(hash)), embeddings, { type: 'search_document' })
      missing.forEach((hash, i) => saved.set(hash, encodeVector(made[i])))
    }
    const vectors = new Map([...texts.keys()].map((hash) => [hash, saved.get(hash)]))
    writeVectors(file, embeddings, vectors)
    console.log(`${file}: ${vectors.size} vectors, ${missing.length} of them new`)
  }
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
}
