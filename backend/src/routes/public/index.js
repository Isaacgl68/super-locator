import * as stores from '../../db/stores.js'
import * as catalog from '../../db/catalog.js'

const id = { type: 'integer', minimum: 0 }

// End-user (read-only) API, mounted at /super-api
export default async function publicRoutes(fastify) {
  const { db } = fastify

  fastify.get('/chains', async () => stores.listChains(db))

  fastify.get('/stores', async () => stores.listStores(db))

  // Shape consumed by the frontend: { floor, planItems } plus store/floors.
  // The floor defaults to the store's first one; ?floorId= picks another.
  fastify.get(
    '/stores/:storeId',
    {
      schema: {
        params: { type: 'object', properties: { storeId: id }, required: ['storeId'] },
        querystring: { type: 'object', properties: { floorId: id } },
      },
    },
    async (req) => {
      const store = stores.getStore(db, req.params.storeId)
      if (!store) throw fastify.httpErrors.notFound('store not found')
      const floors = stores.listFloors(db, store.id)
      const floor = req.query.floorId === undefined ? floors[0] : floors.find((f) => f.id === String(req.query.floorId))
      if (!floor) throw fastify.httpErrors.notFound('floor not found')
      return { store, floors, floor, planItems: stores.listPlanItems(db, floor.id) }
    },
  )

  fastify.get('/metadata/floorItemTypes', async () => stores.listFloorItemTypes(db))

  fastify.get('/metadata/retailSectors', async () => stores.listRetailSectors(db))

  fastify.get('/categories', async () => catalog.listCategories(db))

  // Where is it? Text matches item or category name; categoryId includes sub-categories.
  fastify.get(
    '/search',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            q: { type: 'string', maxLength: 100 },
            categoryId: id,
            storeId: id,
            limit: { type: 'integer', minimum: 1, maximum: 200, default: 50 },
          },
        },
      },
    },
    async (req) => catalog.searchItems(db, req.query),
  )
}
