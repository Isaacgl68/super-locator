import fp from 'fastify-plugin'
import PouchDB from 'pouchdb'
import { mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

async function pouchPlugin(fastify, options) {
  const dbName = options.dbName ?? 'super'
  const dataDir = resolve(__dirname, '../../data')
  await mkdir(dataDir, { recursive: true })

  const db = new PouchDB(resolve(dataDir, dbName))

  fastify.decorate('db', db)
  fastify.addHook('onClose', async () => {
    await db.close()
  })
}

export default fp(pouchPlugin, { name: 'pouch' })
