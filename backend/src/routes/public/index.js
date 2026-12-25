import * as stores from '../../db/stores.js'
import * as catalog from '../../db/catalog.js'

const id = { type: 'integer', minimum: 0 }

// End-user (read-only) API, mounted at /super-api (and /super-api/<lang>);
// db = that language's database
export default async function publicRoutes(fastify, { db }) {
  // Optional list filters: q = name contains (any case), the others = exactly that sector / chain / city
  const q = { type: 'string', maxLength: 100 }
  const sectorId = { type: 'string', pattern: '^[a-z][a-z0-9-]{0,49}$' }
  const chainId = { type: 'string', format: 'uuid' }
  const withStores = { type: 'boolean' } // true = only those that have stores (the store finder); the admin app needs them all
  const filters = (properties) => ({ schema: { querystring: { type: 'object', properties } } })

  fastify.get('/chains', filters({ q, sectorId, withStores }), async (req) => stores.listChains(db, req.query))

  // q = words of the store's name or address; sectorId = its effective sector
  fastify.get('/stores', filters({ q, sectorId, chainId, city: { type: 'string', minLength: 1, maxLength: 200 } }),
    async (req) => stores.listStores(db, req.query))

  // names of the cities that have stores
  fastify.get('/cities', filters({ q, sectorId, chainId }), async (req) => stores.listCities(db, req.query))

  // Shape consumed by the frontend: { floor, planItems } plus store/floors, and catalog = the
  // categories and products in the partitions (with the categories above them).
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
      const planItems = stores.listPlanItems(db, floor.id)
      return { store, floors, floor, planItems, catalog: catalog.catalogOf(db, planItems) }
    },
  )

  fastify.get('/metadata/floorItemTypes', async () => stores.listFloorItemTypes(db))

  fastify.get('/metadata/retailSectors', filters({ q, withStores }), async (req) => stores.listRetailSectors(db, req.query))

  // Categories: each retail sector (store type, e.g. a store's effectiveSectorId) has its own tree.
  // all categories (flat), optionally of one sector
  fastify.get('/categories', {
    schema: { querystring: { type: 'object', properties: { sectorId } } },
  }, async (req) => catalog.listCategories(db, req.query))
  // top-level categories of a sector
  fastify.get('/categories/roots', {
    schema: { querystring: { type: 'object', properties: { sectorId }, required: ['sectorId'] } },
  }, async (req) => catalog.listRootCategories(db, req.query.sectorId))
  // categories and sub-categories of a sector by name
  fastify.get('/categories/search', {
    schema: {
      querystring: {
        type: 'object',
        properties: {
          sectorId,
          q: { type: 'string', minLength: 1, maxLength: 100 },
          limit: { type: 'integer', minimum: 1, maximum: 200, default: 50 },
        },
        required: ['sectorId', 'q'],
      },
    },
  }, async (req) => catalog.searchCategories(db, req.query))
  // direct sub-categories of a category
  fastify.get('/categories/:id/children', {
    schema: { params: { type: 'object', properties: { id }, required: ['id'] } },
  }, async (req) => {
    if (!catalog.getCategory(db, req.params.id)) throw fastify.httpErrors.notFound('category not found')
    return catalog.listSubCategories(db, req.params.id)
  })
  // products directly in a category (loaded when it is expanded)
  fastify.get('/categories/:id/products', {
    schema: { params: { type: 'object', properties: { id }, required: ['id'] } },
  }, async (req) => {
    if (!catalog.getCategory(db, req.params.id)) throw fastify.httpErrors.notFound('category not found')
    return catalog.listProducts(db, req.params.id)
  })

  // categories and products of a sector by name, with the categories above them
  fastify.get('/categories/searchTree', {
    schema: {
      querystring: {
        type: 'object',
        properties: {
          sectorId,
          q: { type: 'string', minLength: 1, maxLength: 200 },
          limit: { type: 'integer', minimum: 1, maximum: 200, default: 200 },
        },
        required: ['sectorId', 'q'],
      },
    },
  }, async (req) => catalog.searchTree(db, req.query))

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
