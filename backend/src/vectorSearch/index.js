import { SEED_DIR } from '../db/seed.js'
import { partitionDocuments, storeDocuments } from './documents.js'
import { decodeVector, embed, embeddingsFile, encodeVector, hashOf, readVectors, similarity } from './embeddings.js'

// Somebody waits for a search: give up sooner than when the files are made
const PATIENCE = { tries: 2, timeoutMs: 10_000 }

/**
 * Search by meaning, over the data that is in SQLite now, with the vectors of seed/<lang>/embeddings.json. They are read by the first search.
 * Texts without a vector (edited in the admin app) are embedded at the same time as the query, and kept in memory.
 * @param {{ embeddings: object, seedDir?: string }} options embeddings = the service, see resolveVectorSearch() in config.js
 */
export function createVectorSearch({ embeddings, seedDir = SEED_DIR }) {
  const vectorsByLang = new Map()

  /** The `limit` documents closest to the query, best first, each with its `score` (cosine similarity). */
  async function rank(documents, { lang, query, limit, signal }) {
    if (!vectorsByLang.has(lang)) vectorsByLang.set(lang, readVectors(embeddingsFile(seedDir, lang), embeddings))
    const vectors = vectorsByLang.get(lang)
    const missing = [...new Set(documents.map((d) => d.text))].filter((text) => !vectors.has(hashOf(text)))
    const [[wanted], made] = await Promise.all([
      embed([query], embeddings, { ...PATIENCE, signal, type: 'search_query' }),
      missing.length ? embed(missing, embeddings, { ...PATIENCE, signal, type: 'search_document' }) : [],
    ])
    missing.forEach((text, i) => vectors.set(hashOf(text), encodeVector(made[i])))
    return documents
      .map((d) => ({ ...d, score: similarity(wanted, decodeVector(vectors.get(hashOf(d.text)))) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
  }

  return {
    /**
     * The partitions of one store (never of another) that fit a text such as "something for a headache".
     * @param {{ db: import('node:sqlite').DatabaseSync, lang: 'en'|'he', storeId: string, query: string, limit?: number, signal?: AbortSignal }} options
     */
    searchPartitions: ({ db, storeId, limit = 5, ...options }) => rank(partitionDocuments(db, options.lang, storeId), { ...options, limit }),
    /** The stores (published or not) whose name, type, chain or address fit a text. */
    searchStores: ({ db, limit = 5, ...options }) => rank(storeDocuments(db, options.lang), { ...options, limit }),
  }
}
