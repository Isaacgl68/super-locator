import { isIP } from 'node:net'
import fp from 'fastify-plugin'
import rateLimit from '@fastify/rate-limit'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`
const duration = (ms) => {
  if (ms <= MINUTE) return plural(Math.max(1, Math.ceil(ms / 1000)), 'second')
  if (ms <= 60 * MINUTE) return plural(Math.ceil(ms / MINUTE), 'minute')
  return plural(Math.ceil(ms / (60 * MINUTE)), 'hour')
}

/** An IPv6 visitor usually has a whole /64 network of addresses: they count as one. */
function networkOf(ip) {
  if (isIP(ip) !== 6 || ip.toLowerCase().startsWith('::ffff:')) return ip
  const [head, tail = ''] = new URL(`http://[${ip}]`).hostname.slice(1, -1).split('::').map((part) => part.split(':').filter(Boolean))
  const zeros = Array(8 - head.length - tail.length).fill('0')
  return `${[...head, ...zeros, ...tail].slice(0, 4).join(':')}::/64`
}

/** Who a request is counted for: the address in `header`, else (not set, or no address in it) that of the connection. */
const visitorOf = (req, header) => {
  const ip = header && req.headers[header]
  return networkOf(isIP(ip) ? ip : req.ip)
}

/**
 * Limits of the AI chat and of text to speech, which cost money, counted apart: per visitor (IP address) a minute and a day, and for everyone together a day.
 * The counters are in memory (a restart clears them); a window starts with the first message counted in it.
 * Decorates the app with `checkChatLimits(req, reply)` and `checkSpeechLimits(req, reply)`: count the request, or throw a 429 with a
 * Retry-After header.
 * @typedef {{ perMinute: number, perDay: number, totalPerDay: number }} Limits
 * @param {{ limits: Limits, speechLimits: Limits, clientIpHeader?: string }} options see resolveChatLimits(), resolveSpeechLimits() and
 *   resolveClientIpHeader() in config.js
 */
async function chatLimits(fastify, { limits, speechLimits, clientIpHeader }) {
  const visitor = (req) => visitorOf(req, clientIpHeader)
  await fastify.register(rateLimit, { global: false })
  fastify.decorate('checkChatLimits', createCheck(fastify, visitor, limits, 'messages', 'The AI chat'))
  fastify.decorate('checkSpeechLimits', createCheck(fastify, visitor, speechLimits, 'recordings', 'Text to speech'))
}

function createCheck(fastify, visitor, limits, what, service) {
  // In this order: a request stopped by one limit isn't counted by the next ones, so one visitor can't use up the total.
  const checks = [
    [fastify.createRateLimit({ max: limits.perMinute, timeWindow: MINUTE, keyGenerator: visitor }), `Too many ${what}`],
    [fastify.createRateLimit({ max: limits.perDay, timeWindow: DAY, keyGenerator: visitor }), `You reached the daily limit of ${what}`],
    [fastify.createRateLimit({ max: limits.totalPerDay, timeWindow: DAY, keyGenerator: () => 'all' }), `${service} reached its daily limit`],
  ]
  return async (req, reply) => {
    for (const [check, message] of checks) {
      const { isExceeded, ttl, ttlInSeconds, max } = await check(req)
      if (!isExceeded) continue
      req.log.warn({ max, visitor: visitor(req) }, `${service} limit: ${message}`)
      reply.header('Retry-After', ttlInSeconds)
      throw fastify.httpErrors.tooManyRequests(`${message}, try again in ${duration(ttl)}`)
    }
  }
}

export default fp(chatLimits, { name: 'chat-limits', dependencies: ['@fastify/sensible'] })
