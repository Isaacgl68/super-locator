import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

/** The data languages. Each has its own database and its own seed data (seed/<lang>). */
export const LANGS = ['en', 'he']
export const DEFAULT_LANG = 'en'

const DB_FILES = {
  en: { env: 'DB_FILE', file: '../data/super.sqlite' },
  he: { env: 'DB_FILE_HE', file: '../data/super.he.sqlite' },
}

/** A language's SQLite file: DB_FILE env (en, default backend/data/super.sqlite) / DB_FILE_HE (he, super.he.sqlite). */
export const resolveDbFile = (lang = DEFAULT_LANG) =>
  resolve(process.env[DB_FILES[lang].env] ?? resolve(here, DB_FILES[lang].file))

/** @returns {Record<string, string>} language -> SQLite file */
export const resolveDbFiles = () => Object.fromEntries(LANGS.map((lang) => [lang, resolveDbFile(lang)]))

/** Built frontend to serve (STATIC_DIR env, default ../frontend/dist). */
export const resolveStaticDir = () => resolve(process.env.STATIC_DIR ?? resolve(here, '../../frontend/dist'))
