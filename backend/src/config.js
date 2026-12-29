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

/**
 * Search by meaning (vectorSearch/): USE_VECTOR_DB env = true to use it, default false. The query is embedded through OpenRouter, whatever
 * the AI_PROVIDER. After changing the model or its dimensions run `npm run embeddings`.
 */
export const resolveVectorSearch = () => ({
  enabled: process.env.USE_VECTOR_DB?.trim().toLowerCase() === 'true',
  embeddings: {
    apiKey: process.env.OPENROUTER_API_KEY?.trim(),
    baseURL: AI_PROVIDERS.openrouter.baseURL,
    // Good in Hebrew too, unlike OpenAI's (see "Vector search" in backend/CLAUDE.md)
    model: 'cohere/embed-5-pro',
    dimensions: 2048,
  },
})

// Fastest first
const SPEECH_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-3.8-flash-tts']
const SOUND_MODES = { '': 'off', off: 'off', false: 'off', on: 'on', true: 'on', full: 'full' }

/**
 * Text to speech of the chat's replies (HeyGen on OpenRouter, then Gemini). TTL_SOUND env = off (default; or false), on (a reply is heard by clicking its button) or
 * full (it is also read by itself when it arrives). Without a working key it is off too: see createSpeech() in ai/speech/index.js.
 */
export const resolveSpeech = () => ({
  mode: resolveSoundMode(),
  apiKey: process.env.GEMINI_API_KEY?.trim(),
  // GEMINI_TTS_MODEL first; the others when it can't answer: each has its own quota (free tier: 10 recordings a day in December 2026)
  models: [...new Set([process.env.GEMINI_TTS_MODEL?.trim() || SPEECH_MODELS[0], ...SPEECH_MODELS])],
  baseURL: 'https://generativelanguage.googleapis.com/v1beta',
  heygen: {
    apiKey: process.env.OPENROUTER_API_KEY?.trim(),
    baseURL: AI_PROVIDERS.openrouter.baseURL,
    freeModel: 'heygen/heygen-voice-1-turbo:free',
    // $4 per million characters in December 2026
    paidModel: process.env.SPEECH_PAID_FALLBACK?.trim().toLowerCase() === 'true' ? 'heygen/heygen-voice-1-turbo' : undefined,
  },
})

function resolveSoundMode() {
  const value = process.env.TTL_SOUND?.trim().toLowerCase() ?? ''
  if (!Object.hasOwn(SOUND_MODES, value)) throw new Error(`TTL_SOUND is "${value}", it can be: off, on, full`)
  return SOUND_MODES[value]
}

/** A whole number of at least 1 from an env variable. */
const countEnv = (name, byDefault) => {
  const value = process.env[name]?.trim()
  if (!value) return byDefault
  if (!/^[1-9]\d{0,8}$/.test(value)) throw new Error(`${name} is "${value}", it must be a whole number of at least 1`)
  return Number(value)
}

/** AI chat limits, in messages: a visitor's per minute and per day, and everyone's together per day. */
export const resolveChatLimits = () => ({
  perMinute: countEnv('CHAT_RATE_PER_MINUTE', 10),
  perDay: countEnv('CHAT_RATE_PER_DAY', 100),
  totalPerDay: countEnv('CHAT_TOTAL_PER_DAY', 1000),
})

/**
 * CLIENT_IP_HEADER env: the request header with the visitor's IP address, when the server is behind a proxy (else all visitors
 * have the proxy's address and share the limits). Only a header that the proxy sets itself, as a visitor can send any other.
 */
export const resolveClientIpHeader = () => process.env.CLIENT_IP_HEADER?.trim().toLowerCase() || undefined

/** Text to speech limits, in recordings, like those of the chat. */
export const resolveSpeechLimits = () => ({
  perMinute: countEnv('SPEECH_RATE_PER_MINUTE', 10),
  perDay: countEnv('SPEECH_RATE_PER_DAY', 100),
  totalPerDay: countEnv('SPEECH_TOTAL_PER_DAY', 1000),
})
