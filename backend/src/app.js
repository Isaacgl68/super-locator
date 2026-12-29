import Fastify from 'fastify'
import cors from '@fastify/cors'
import sensible from '@fastify/sensible'
import fastifyStatic from '@fastify/static'
import { existsSync } from 'node:fs'
import sqlitePlugin from './plugins/sqlite.js'
import chatLimits from './plugins/chatLimits.js'
import liveRoutes from './routes/live.js'
import publicRoutes from './routes/public/index.js'
import { createSpeech } from './ai/speech/index.js'
import chatRoutes from './routes/public/chat.js'
import speechRoutes from './routes/public/speech.js'
import adminRoutes from './routes/admin/index.js'
import { createVectorSearch } from './vectorSearch/index.js'
import { DEFAULT_LANG, resolveAi, resolveChatLimits, resolveClientIpHeader, resolveDbFiles, resolveSpeech, resolveSpeechLimits, resolveStaticDir, resolveVectorSearch } from './config.js'

const API_PREFIX = '/super-api'

// SQLite extended result codes for constraint failures
const SQLITE_CONSTRAINT = { 275: 'check', 787: 'foreign key', 1299: 'not null', 1555: 'primary key', 1811: 'trigger', 2067: 'unique' }

export async function buildApp({
  dbFiles = resolveDbFiles(), staticDir = resolveStaticDir(), seedIfEmpty = true, logger = true,
  ai = resolveAi(), limits = resolveChatLimits(),
  speech = resolveSpeech(), speechLimits = resolveSpeechLimits(),
  clientIpHeader = resolveClientIpHeader(), vectorSearch = resolveVectorSearch(),
} = {}) {
  const app = Fastify({ logger })

  await app.register(cors, { origin: true })
  await app.register(sensible)
  await app.register(chatLimits, { limits, speechLimits, clientIpHeader }) // here, so the languages share the counters
  await app.register(sqlitePlugin, { files: dbFiles, seedIfEmpty })

  app.setErrorHandler((err, req, reply) => {
    const kind = SQLITE_CONSTRAINT[err.errcode]
    if (kind) {
      return reply.code(409).send({ statusCode: 409, error: 'Conflict', message: `${kind} constraint failed: ${err.message}` })
    }
    return reply.send(err)
  })

  if (ai.tracing && !ai.tracingApiKey) app.log.warn('OPENAI_TRACING is on but OPENAI_API_KEY is not set: the AI chat is not traced')

  if (vectorSearch.enabled && !vectorSearch.embeddings.apiKey) app.log.warn('USE_VECTOR_DB is on but OPENROUTER_API_KEY is not set: no vector search')
  // null = off: whoever searches with it has to work without it too
  app.decorate('vectorSearch', vectorSearch.enabled && vectorSearch.embeddings.apiKey ? createVectorSearch(vectorSearch) : null)

  const appSpeech = createSpeech(speech, app.log)

  await app.register(liveRoutes)
  // The same API once per data language, each on its own database:
  // /super-api = the default language, /super-api/he = Hebrew.
  for (const [lang, db] of Object.entries(app.dbs)) {
    await app.register(
      async (api) => {
        await api.register(publicRoutes, { db })
        await api.register(chatRoutes, { db, lang, ai })
        await api.register(speechRoutes, { speech: appSpeech, lang })
        await api.register(adminRoutes, { prefix: '/admin', db })
      },
      { prefix: lang === DEFAULT_LANG ? API_PREFIX : `${API_PREFIX}/${lang}` },
    )
  }

  // Single-server deployment: serve the built frontend if it exists.
  if (existsSync(staticDir)) {
    await app.register(fastifyStatic, { root: staticDir })
    app.setNotFoundHandler((req, reply) => {
      const isApi = req.url.startsWith(API_PREFIX) || req.url === '/live'
      // Two frontend entry points: /admin... = admin app, anything else = end user app.
      const isAdmin = req.url === '/admin' || req.url.startsWith('/admin/') || req.url.startsWith('/admin?')
      if (req.method === 'GET' && !isApi) return reply.sendFile(isAdmin ? 'admin/index.html' : 'index.html')
      return reply.code(404).send({ statusCode: 404, error: 'Not Found', message: `Route ${req.method}:${req.url} not found` })
    })
  }

  return app
}
