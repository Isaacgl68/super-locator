export default async function publicRoutes(fastify) {
  fastify.get('/', async () => ({ scope: 'public' }))
}
