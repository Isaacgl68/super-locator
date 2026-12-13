export default async function liveRoutes(fastify) {
  fastify.get('/live', async () => {
    const { db } = fastify
    const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n
    return {
      status: 'live',
      db: {
        engine: 'sqlite',
        schemaVersion: db.prepare('PRAGMA user_version').get().user_version,
        stores: count('stores'),
        planItems: count('plan_items'),
        items: count('items'),
      },
    }
  })
}
