import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { MIGRATIONS } from './schema.js'

/**
 * Open (and migrate) a SQLite database. Pass ':memory:' for tests.
 */
export function openDb(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  // foreign_keys is a per-connection setting and is OFF by default in SQLite
  db.exec('PRAGMA foreign_keys = ON')
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL')
  migrate(db)
  return db
}

function migrate(db) {
  const current = db.prepare('PRAGMA user_version').get().user_version
  for (let v = current; v < MIGRATIONS.length; v++) {
    tx(db, () => {
      db.exec(MIGRATIONS[v])
      db.exec(`PRAGMA user_version = ${v + 1}`)
    })
  }
}

/** Run fn inside a transaction; rolls back if it throws. Not re-entrant. */
export function tx(db, fn) {
  db.exec('BEGIN')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

/** Rows come back with a null prototype; make them ordinary objects. */
export const plain = (row) => (row ? { ...row } : null)

/**
 * Partial UPDATE from a patch object. `columns` maps API field -> DB column
 * (a whitelist, so the SQL text never contains caller-supplied names).
 * Returns true if a row with that id exists.
 */
export function updateById(db, table, id, columns, patch) {
  const sets = []
  const params = { id }
  for (const [field, column] of Object.entries(columns)) {
    if (patch[field] === undefined) continue
    sets.push(`${column} = :${column}`)
    params[column] = patch[field]
  }
  if (sets.length === 0) {
    return db.prepare(`SELECT 1 FROM ${table} WHERE id = :id`).get({ id }) !== undefined
  }
  const { changes } = db.prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = :id`).run(params)
  return changes > 0
}

export function deleteById(db, table, id) {
  return db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id).changes > 0
}
