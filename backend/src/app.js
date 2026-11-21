import Fastify from 'fastify'
import cors from '@fastify/cors'
import sensible from '@fastify/sensible'
import pouchPlugin from './plugins/pouch.js'
import liveRoutes from './routes/live.js'
import publicRoutes from './routes/public/index.js'
import adminRoutes from './routes/admin/index.js'

export async function buildApp() {
  const app = Fastify({
    logger: true,
  })

  await app.register(cors, { origin: true })
  await app.register(sensible)
  await app.register(pouchPlugin, { dbName: process.env.POUCH_DB_NAME ?? 'super' })
  await app.register(liveRoutes)
  await app.register(publicRoutes, { prefix: '/public' })
  await app.register(adminRoutes, { prefix: '/admin' })

  return app
}
