function describe(db) {
  const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n
  return {
    engine: 'sqlite',
    schemaVersion: db.prepare('PRAGMA user_version').get().user_version,
    stores: count('stores'),
    planItems: count('plan_items'),
    partitions: count('plan_item_partitions'),
    items: count('items'),
  }
}

export default async function liveRoutes(fastify) {
  // dbs: one entry per data language
  fastify.get('/live', async () => ({
    status: 'live',
    dbs: Object.fromEntries(Object.entries(fastify.dbs).map(([lang, db]) => [lang, describe(db)])),
  }))
}
