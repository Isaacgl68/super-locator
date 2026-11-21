export default async function liveRoutes(fastify) {
  fastify.get('/live', async () => {
    const info = await fastify.db.info()
    return {
      status: 'live',
      db: {
        name: info.db_name,
        docCount: info.doc_count,
        updateSeq: info.update_seq,
      },
    }
  })
}
