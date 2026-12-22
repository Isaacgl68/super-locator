import fp from 'fastify-plugin'
import { openDb } from '../db/connection.js'
import { isEmpty, seed } from '../db/seed.js'

/**
 * Opens one SQLite database per data language and decorates fastify with `dbs`
 * (language -> node:sqlite DatabaseSync). The API is synchronous, so handlers can use it directly.
 * Options: files (language -> path or ':memory:'), seedIfEmpty (default true: an
 * empty database gets its language's demo data).
 */
async function sqlitePlugin(fastify, { files, seedIfEmpty = true }) {
  const dbs = {}
  fastify.addHook('onClose', async () => Object.values(dbs).forEach((db) => db.close()))
  for (const [lang, file] of Object.entries(files)) {
    const db = openDb(file)
    dbs[lang] = db
    if (seedIfEmpty && isEmpty(db)) {
      seed(db, lang)
      fastify.log.info(`${lang} database was empty: loaded demo seed data`)
    }
  }
  fastify.decorate('dbs', dbs)
}

export default fp(sqlitePlugin, { name: 'sqlite' })
