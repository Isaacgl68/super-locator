import { getByKind, listByKind, putByKind, toPayload } from './docs.js'

const KIND = 'metadata'

export async function get(db, id) {
  const doc = await getByKind(db, KIND, id)
  return toPayload(doc)
}

export async function list(db) {
  const docs = await listByKind(db, KIND)
  return docs.map(toPayload)
}

export async function put(db, data) {
  const doc = await putByKind(db, KIND, data)
  return toPayload(doc)
}
