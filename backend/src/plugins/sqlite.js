import fp from 'fastify-plugin'
import { openDb } from '../db/connection.js'
import { isEmpty, seed } from '../db/seed.js'

/**
 * Opens the SQLite database and decorates fastify with `db` (a node:sqlite
 * DatabaseSync). The API is synchronous, so handlers can use it directly.
 * Options: file (path or ':memory:'), seedIfEmpty (default true).
 */
async function sqlitePlugin(fastify, { file, seedIfEmpty = true }) {
  const db = openDb(file)
  if (seedIfEmpty && isEmpty(db)) {
    seed(db)
    fastify.log.info('database was empty: loaded demo seed data')
  }
  fastify.decorate('db', db)
  fastify.addHook('onClose', async () => db.close())
}

export default fp(sqlitePlugin, { name: 'sqlite' })
