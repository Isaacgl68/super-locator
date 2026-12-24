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

/** The services the AI chat can use, each with its own env variables for the key and the model. */
export const AI_PROVIDERS = {
  openrouter: { keyEnv: 'OPENROUTER_API_KEY', modelEnv: 'SELECTED_MODEL', baseURL: 'https://openrouter.ai/api/v1' },
  openai: { keyEnv: 'OPENAI_API_KEY', modelEnv: 'OPENAI_MODEL', baseURL: 'https://api.openai.com/v1' },
}

/**
 * AI chat (backend/.env): AI_PROVIDER env = openrouter (default) or openai; without that provider's key and model
 * the chat answers 503. OPENAI_TRACING=true sends traces of the chat's runs to OpenAI, with OPENAI_API_KEY.
 */
export const resolveAi = () => {
  const provider = process.env.AI_PROVIDER?.trim().toLowerCase() || 'openrouter'
  if (!Object.hasOwn(AI_PROVIDERS, provider)) {
    throw new Error(`AI_PROVIDER is "${provider}", it can be: ${Object.keys(AI_PROVIDERS).join(', ')}`)
  }
  const { keyEnv, modelEnv, baseURL } = AI_PROVIDERS[provider]
  return {
    provider,
    apiKey: process.env[keyEnv],
    model: process.env[modelEnv],
    baseURL,
    tracing: process.env.OPENAI_TRACING?.trim().toLowerCase() === 'true',
    tracingApiKey: process.env.OPENAI_API_KEY,
  }
}
