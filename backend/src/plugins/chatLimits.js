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

/**
 * Limits of the AI chat, which costs money: per visitor (IP address) a minute and a day, and for everyone together a day.
 * The counters are in memory (a restart clears them); a window starts with the first message counted in it.
 * Decorates the app with `checkChatLimits(req, reply)`: counts the message, or throws a 429 with a Retry-After header.
 * @param {{ limits: { perMinute: number, perDay: number, totalPerDay: number } }} options see resolveChatLimits() in config.js
 */
async function chatLimits(fastify, { limits }) {
  await fastify.register(rateLimit, { global: false })
  // In this order: a message stopped by one limit isn't counted by the next ones, so one visitor can't use up the total.
  const checks = [
    [fastify.createRateLimit({ max: limits.perMinute, timeWindow: MINUTE }), 'Too many messages'],
    [fastify.createRateLimit({ max: limits.perDay, timeWindow: DAY }), 'You reached the daily limit of messages'],
    [fastify.createRateLimit({ max: limits.totalPerDay, timeWindow: DAY, keyGenerator: () => 'all' }), 'The AI chat reached its daily limit'],
  ]
  fastify.decorate('checkChatLimits', async (req, reply) => {
    for (const [check, message] of checks) {
      const { isExceeded, ttl, ttlInSeconds, max } = await check(req)
      if (!isExceeded) continue
      req.log.warn({ max }, `AI chat limit: ${message}`)
      reply.header('Retry-After', ttlInSeconds)
      throw fastify.httpErrors.tooManyRequests(`${message}, try again in ${duration(ttl)}`)
    }
  })
}

export default fp(chatLimits, { name: 'chat-limits', dependencies: ['@fastify/sensible'] })
