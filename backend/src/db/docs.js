export function docId(kind, id) {
  return `${kind}:${id}`
}

export function toPayload(doc) {
  if (!doc) return null
  const { _rev, ...rest } = doc
  return rest
}

export async function getByKind(db, kind, id) {
  try {
    return await db.get(docId(kind, id))
  } catch (err) {
    if (err.status === 404) return null
    throw err
  }
}

export async function listByKind(db, kind) {
  const result = await db.allDocs({ include_docs: true })
  return result.rows
    .map((row) => row.doc)
    .filter((doc) => doc && doc.type === kind)
}

export async function putByKind(db, kind, data) {
  const id = String(data.id)
  const _id = docId(kind, id)
  let existing
  try {
    existing = await db.get(_id)
  } catch (err) {
    if (err.status !== 404) throw err
  }

  const doc = {
    ...data,
    _id,
    type: kind,
    id,
  }
  if (existing) {
    doc._rev = existing._rev
  }

  const result = await db.put(doc)
  return { ...doc, _rev: result.rev }
}
