import * as stores from '../../db/stores.js'
import * as catalog from '../../db/catalog.js'

const id = { type: 'integer', minimum: 0 }
const nullableId = { type: ['integer', 'null'], minimum: 0 }
const name = { type: 'string', minLength: 1, maxLength: 200 }
const size = { type: 'integer', minimum: 1, maximum: 1000 }
const coord = { type: 'integer', minimum: -1000, maximum: 1000 }

const idParams = { type: 'object', properties: { id }, required: ['id'] }
const body = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const patchOf = (properties) => ({ ...body(properties), minProperties: 1 })

const floorProps = { name, width: size, height: size }
const planItemProps = { type: id, name: { type: 'string', maxLength: 200 }, x: coord, y: coord, width: size, height: size, rotation: { type: 'boolean' } }
const categoryProps = { name, parentId: nullableId }
const itemProps = { name, categoryId: nullableId, planItemId: nullableId }
const typeProps = { name, color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } }

// Admin API, mounted at /super-api/admin (no auth yet: demo stage)
export default async function adminRoutes(fastify) {
  const { db } = fastify
  const { notFound } = fastify.httpErrors
  const found = (value, what) => {
    if (value === null || value === undefined) throw notFound(`${what} not found`)
    return value
  }
  const gone = (deleted, what, reply) => {
    if (!deleted) throw notFound(`${what} not found`)
    return reply.code(204).send()
  }

  // floors
  fastify.post('/stores/:storeId/floors', {
    schema: { params: { type: 'object', properties: { storeId: id }, required: ['storeId'] }, body: body(floorProps, ['name', 'width', 'height']) },
  }, async (req, reply) => {
    found(stores.getStore(db, req.params.storeId), 'store')
    return reply.code(201).send(stores.createFloor(db, req.params.storeId, req.body))
  })
  fastify.patch('/floors/:id', { schema: { params: idParams, body: patchOf(floorProps) } },
    async (req) => found(stores.updateFloor(db, req.params.id, req.body), 'floor'))
  fastify.delete('/floors/:id', { schema: { params: idParams } },
    async (req, reply) => gone(stores.deleteFloor(db, req.params.id), 'floor', reply))

  // plan items (the floor-plan editor)
  fastify.post('/floors/:id/plan-items', {
    schema: { params: idParams, body: body(planItemProps, ['type', 'x', 'y', 'width', 'height']) },
  }, async (req, reply) => {
    found(stores.getFloor(db, req.params.id), 'floor')
    return reply.code(201).send(stores.createPlanItem(db, req.params.id, req.body))
  })
  fastify.patch('/plan-items/:id', { schema: { params: idParams, body: patchOf(planItemProps) } },
    async (req) => found(stores.updatePlanItem(db, req.params.id, req.body), 'plan item'))
  fastify.delete('/plan-items/:id', { schema: { params: idParams } },
    async (req, reply) => gone(stores.deletePlanItem(db, req.params.id), 'plan item', reply))

  // floor item types (metadata)
  fastify.post('/floor-item-types', { schema: { body: body({ id, ...typeProps }, ['name', 'color']) } },
    async (req, reply) => reply.code(201).send(stores.createFloorItemType(db, req.body)))
  fastify.patch('/floor-item-types/:id', { schema: { params: idParams, body: patchOf(typeProps) } },
    async (req) => found(stores.updateFloorItemType(db, req.params.id, req.body), 'floor item type'))
  fastify.delete('/floor-item-types/:id', { schema: { params: idParams } },
    async (req, reply) => gone(stores.deleteFloorItemType(db, req.params.id), 'floor item type', reply))

  // categories
  fastify.post('/categories', { schema: { body: body(categoryProps, ['name']) } },
    async (req, reply) => reply.code(201).send(catalog.createCategory(db, req.body)))
  fastify.patch('/categories/:id', { schema: { params: idParams, body: patchOf(categoryProps) } },
    async (req) => found(catalog.updateCategory(db, req.params.id, req.body), 'category'))
  fastify.delete('/categories/:id', { schema: { params: idParams } },
    async (req, reply) => gone(catalog.deleteCategory(db, req.params.id), 'category', reply))

  // items
  fastify.get('/items', async () => catalog.listItems(db))
  fastify.post('/items', { schema: { body: body(itemProps, ['name']) } },
    async (req, reply) => reply.code(201).send(catalog.createItem(db, req.body)))
  fastify.patch('/items/:id', { schema: { params: idParams, body: patchOf(itemProps) } },
    async (req) => found(catalog.updateItem(db, req.params.id, req.body), 'item'))
  fastify.delete('/items/:id', { schema: { params: idParams } },
    async (req, reply) => gone(catalog.deleteItem(db, req.params.id), 'item', reply))
}
