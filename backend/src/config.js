import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

/** SQLite file: DB_FILE env, default backend/data/super.sqlite */
export const resolveDbFile = () => resolve(process.env.DB_FILE ?? resolve(here, '../data/super.sqlite'))

/** Built frontend to serve (STATIC_DIR env, default ../frontend/dist). */
export const resolveStaticDir = () => resolve(process.env.STATIC_DIR ?? resolve(here, '../../frontend/dist'))
