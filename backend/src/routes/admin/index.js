export default async function adminRoutes(fastify) {
  fastify.get('/', async () => ({ scope: 'admin' }))
}
