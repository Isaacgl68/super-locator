// Embeddings: made by OpenRouter; those of the seed data are kept in seed/<lang>/embeddings.json (in git).
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const BATCH = 96 // texts per request: the most that Cohere accepts

export const embeddingsFile = (seedDir, lang) => resolve(seedDir, lang, 'embeddings.json')
export const hashOf = (text) => createHash('sha256').update(text).digest('hex').slice(0, 24)

/** A vector as base64 of one byte per number: a quarter of the size, with practically the same direction (all that `similarity` uses). */
export function encodeVector(vector) {
  const max = vector.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1
  return Buffer.from(Int8Array.from(vector, (v) => Math.round((v / max) * 127)).buffer).toString('base64')
}
export const decodeVector = (text) => new Int8Array(Buffer.from(text, 'base64'))

/** Cosine similarity: 1 = the same meaning, around 0 = unrelated. */
export function similarity(a, b) {
  let dot = 0
  let aa = 0
  let bb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    aa += a[i] * a[i]
    bb += b[i] * b[i]
  }
  return dot / (Math.sqrt(aa * bb) || 1)
}

/**
 * Embed texts.
 * @param {string[]} texts
 * @param {{ apiKey?: string, baseURL: string, model: string, dimensions: number }} service see resolveVectorSearch() in config.js
 * @param {{ type: 'search_query'|'search_document', tries?: number, timeoutMs?: number, signal?: AbortSignal }} options type = what the texts
 *   are: something to search for, or something to find; tries = when the service is busy or fails
 * @returns {Promise<number[][]>} in the order of the texts
 */
export async function embed(texts, service, options) {
  if (!service.apiKey) throw new Error('Set OPENROUTER_API_KEY in backend/.env to make embeddings')
  const vectors = []
  for (let i = 0; i < texts.length; i += BATCH) vectors.push(...await embedBatch(texts.slice(i, i + BATCH), service, options))
  return vectors
}

async function embedBatch(texts, { apiKey, baseURL, model, dimensions }, { type, tries = 4, timeoutMs = 60_000, signal }) {
  for (let attempt = 1; ; attempt++) {
    let error
    try {
      const timeout = AbortSignal.timeout(timeoutMs)
      const res = await fetch(`${baseURL}/embeddings`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, dimensions, input_type: type, input: texts }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      })
      const body = await res.json().catch(() => null)
      if (res.ok && body?.data?.length === texts.length) {
        return body.data.toSorted((a, b) => a.index - b.index).map((d) => d.embedding)
      }
      error = new Error(`Embeddings failed (${res.status}): ${body?.error?.message ?? 'unexpected answer'}`)
      error.final = !res.ok && res.status !== 408 && res.status !== 429 && res.status < 500
    } catch (err) {
      error = err
    }
    if (error.final || signal?.aborted || attempt === tries) throw error
    await sleep(1000 * 2 ** (attempt - 1), undefined, { signal })
  }
}

/** @returns {Map<string, string>} hash of a text -> its encoded vector; empty if there is no file, or it is of another model */
export function readVectors(file, { model, dimensions }) {
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf-8')) : null
  return new Map(saved?.model === model && saved.dimensions === dimensions ? Object.entries(saved.vectors) : [])
}

/** One vector per line, sorted, so that git stores and shows only the changed ones. */
export function writeVectors(file, { model, dimensions }, vectors) {
  const rows = [...vectors.keys()].sort().map((hash) => `    "${hash}": "${vectors.get(hash)}"`)
  writeFileSync(file, `{\n  "model": ${JSON.stringify(model)},\n  "dimensions": ${dimensions},\n  "vectors": {\n${rows.join(',\n')}\n  }\n}\n`)
}
