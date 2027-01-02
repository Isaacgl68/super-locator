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

  /** For each query: the `limit` documents closest to it, best first, each with its `score` (cosine similarity). */
  async function rank(documents, { lang, queries, limit = 5, signal }) {
    if (!vectorsByLang.has(lang)) vectorsByLang.set(lang, readVectors(embeddingsFile(seedDir, lang), embeddings))
    const vectors = vectorsByLang.get(lang)
    const missing = [...new Set(documents.map((d) => d.text))].filter((text) => !vectors.has(hashOf(text)))
    const [wanted, made] = await Promise.all([
      embed(queries, embeddings, { ...PATIENCE, signal, type: 'search_query' }),
      missing.length ? embed(missing, embeddings, { ...PATIENCE, signal, type: 'search_document' }) : [],
    ])
    missing.forEach((text, i) => vectors.set(hashOf(text), encodeVector(made[i])))
    const decoded = documents.map((d) => decodeVector(vectors.get(hashOf(d.text))))
    return wanted.map((vector) => documents
      .map((d, i) => ({ ...d, score: similarity(vector, decoded[i]) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit))
  }

  return {
    /**
     * The partitions of one store (never of another) that fit texts such as "something for a headache": a list for each query, in one request.
     * @param {{ db: import('node:sqlite').DatabaseSync, lang: 'en'|'he', storeId: string, queries: string[], limit?: number, signal?: AbortSignal }} options
     */
    searchPartitions: ({ db, storeId, ...options }) => rank(partitionDocuments(db, options.lang, storeId), options),
    /** The stores (published or not) whose name, type, chain or address fit: a list for each query. */
    searchStores: ({ db, ...options }) => rank(storeDocuments(db, options.lang), options),
  }
}
