import * as stores from '../../db/stores.js'
import * as catalog from '../../db/catalog.js'
import { tx } from '../../db/connection.js'

// A new store gets one empty floor, so the floor editor can open it.
const FIRST_FLOOR = { name: 'Floor 1', width: 45, height: 30 }

const id = { type: 'integer', minimum: 0 }
const nullableId = { type: ['integer', 'null'], minimum: 0 }
const name = { type: 'string', minLength: 1, maxLength: 200 }
const size = { type: 'integer', minimum: 1, maximum: 1000 }
const coord = { type: 'number', minimum: -1000, maximum: 1000 }
const degrees = { type: 'number', minimum: 0, exclusiveMaximum: 360 }

const idParams = { type: 'object', properties: { id }, required: ['id'] }
const body = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const patchOf = (properties) => ({ ...body(properties), minProperties: 1 })

const uuid = { type: 'string', format: 'uuid' }
const sectorId = { type: ['string', 'null'], pattern: '^[a-z][a-z0-9-]{0,49}$' }
const chainProps = { name, sectorId }
const chainParams = { type: 'object', properties: { id: uuid }, required: ['id'] }
const text = { type: ['string', 'null'], maxLength: 200 }
// sectorId null = inherit the chain's sector; a new store without provisionStatus is 'not-ready'
const provisionStatus = { type: 'string', enum: ['not-ready', 'not-published', 'published'] }
const storeProps = {
  name, chainId: { type: ['string', 'null'], format: 'uuid' }, sectorId, address1: text, address2: text, city: text,
  provisionStatus,
}
const floorProps = { name, width: size, height: size }
// Partitions side by side along the plan item's width, in list order; width is relative (default 1).
// With id = update that partition, without = create, the item's partitions not listed = delete.
const partition = body({
  id,
  name: { type: 'string', maxLength: 200 },
  width: { type: 'integer', minimum: 1, maximum: 12 }, // relative, whole numbers 1-12
  // the item categories (any level) it holds; left out = keep (a new partition: none)
  categoryIds: { type: 'array', maxItems: 500, items: id },
  productIds: { type: 'array', maxItems: 2000, items: id }, // the products it holds, same rules
})
const partitions = { type: 'array', minItems: 1, maxItems: 200, items: partition }
const planItemProps = {
  type: id, name: { type: 'string', maxLength: 200 }, x: coord, y: coord, width: size, height: size, rotation: degrees,
  partitions,
}
// A category's sector is set when it is made (or taken from its parent) and not changed.
const categoryProps = { name, parentId: nullableId }
const newCategoryProps = { ...categoryProps, sectorId: { type: 'string', pattern: sectorId.pattern } }
const productProps = { name, categoryId: id }
const itemProps = { name, categoryId: nullableId, planItemId: nullableId }
const typeProps = { name, color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } }

// Admin API, mounted at /super-api[/<lang>]/admin on that language's db (no auth yet: demo stage)
export default async function adminRoutes(fastify, { db }) {
  const { notFound } = fastify.httpErrors
  const found = (value, what) => {
    if (value === null || value === undefined) throw notFound(`${what} not found`)
    return value
  }
  const gone = (deleted, what, reply) => {
    if (!deleted) throw notFound(`${what} not found`)
    return reply.code(204).send()
  }

  // chains
  fastify.post('/chains', { schema: { body: body({ id: uuid, ...chainProps }, ['name']) } },
    async (req, reply) => reply.code(201).send(stores.createChain(db, req.body)))
  fastify.patch('/chains/:id', { schema: { params: chainParams, body: patchOf(chainProps) } },
    async (req) => found(stores.updateChain(db, req.params.id, req.body), 'chain'))
  fastify.delete('/chains/:id', { schema: { params: chainParams } },
    async (req, reply) => gone(stores.deleteChain(db, req.params.id), 'chain', reply))

  // stores (chainId / sectorId must exist, else 409)
  fastify.post('/stores', { schema: { body: body({ id, ...storeProps }, ['name']) } }, async (req, reply) => {
    const store = tx(db, () => {
      const created = stores.createStore(db, req.body)
      stores.createFloor(db, created.id, FIRST_FLOOR)
      return created
    })
    return reply.code(201).send(store)
  })
  fastify.patch('/stores/:id', { schema: { params: idParams, body: patchOf(storeProps) } },
    async (req) => found(stores.updateStore(db, req.params.id, req.body), 'store'))
  fastify.delete('/stores/:id', { schema: { params: idParams } },
    async (req, reply) => gone(stores.deleteStore(db, req.params.id), 'store', reply))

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
    return reply.code(201).send(tx(db, () => stores.createPlanItem(db, req.params.id, req.body)))
  })
  fastify.patch('/plan-items/:id', { schema: { params: idParams, body: patchOf(planItemProps) } },
    async (req) => found(tx(db, () => stores.updatePlanItem(db, req.params.id, req.body)), 'plan item'))
  // Save the whole floor plan at once: floor props + its complete plan item list
  // (listed with id = update, without = create, missing = delete).
  fastify.put('/floors/:id/plan', {
    schema: {
      params: idParams,
      body: body({
        ...floorProps,
        planItems: {
          type: 'array',
          maxItems: 5000,
          items: body({ id, ...planItemProps }, ['type', 'x', 'y', 'width', 'height']),
        },
      }, ['planItems']),
    },
  }, async (req) => found(stores.saveFloorPlan(db, req.params.id, req.body), 'floor'))
  fastify.delete('/plan-items/:id', { schema: { params: idParams } },
    async (req, reply) => gone(stores.deletePlanItem(db, req.params.id), 'plan item', reply))

  // floor item types (metadata)
  fastify.post('/floor-item-types', { schema: { body: body({ id, ...typeProps }, ['name', 'color']) } },
    async (req, reply) => reply.code(201).send(stores.createFloorItemType(db, req.body)))
  fastify.patch('/floor-item-types/:id', { schema: { params: idParams, body: patchOf(typeProps) } },
    async (req) => found(stores.updateFloorItemType(db, req.params.id, req.body), 'floor item type'))
  fastify.delete('/floor-item-types/:id', { schema: { params: idParams } },
    async (req, reply) => gone(stores.deleteFloorItemType(db, req.params.id), 'floor item type', reply))

  // categories: one tree per retail sector; a sub-category is in its parent's
  // sector (else 409), a new one without sectorId takes its parent's. The levels are
  // fixed: category > sub-category > product, so a parent is always a top-level one.
  const checkParent = (parentId) => {
    const parent = catalog.getCategory(db, parentId)
    if (!parent) throw fastify.httpErrors.conflict('parent category not found')
    if (parent.parentId !== null) throw fastify.httpErrors.conflict('a sub-category cannot have sub-categories, only products')
  }
  fastify.post('/categories', { schema: { body: body(newCategoryProps, ['name']) } }, async (req, reply) => {
    const { sectorId: sector, parentId } = req.body
    if (parentId == null && !sector) throw fastify.httpErrors.badRequest('sectorId or parentId is required')
    if (parentId != null) checkParent(parentId)
    return reply.code(201).send(catalog.createCategory(db, req.body))
  })
  fastify.patch('/categories/:id', { schema: { params: idParams, body: patchOf(categoryProps) } }, async (req) => {
    const { conflict } = fastify.httpErrors
    const category = found(catalog.getCategory(db, req.params.id), 'category')
    const { parentId } = req.body
    // only when it moves: older data may not follow the rules, but can still be renamed
    if (parentId !== undefined && (parentId === null ? null : String(parentId)) !== category.parentId) {
      if (parentId === null) {
        if (category.productCount > 0) throw conflict('a category with products cannot be top level')
      } else {
        if (String(parentId) === category.id) throw conflict('a category cannot be under itself')
        if (category.childCount > 0) throw conflict('a category with sub-categories cannot be under another one')
        checkParent(parentId)
      }
    }
    return catalog.updateCategory(db, req.params.id, req.body)
  })
  fastify.delete('/categories/:id', { schema: { params: idParams } },
    async (req, reply) => gone(catalog.deleteCategory(db, req.params.id), 'category', reply))

  // products: put in a sub-category (else 409)
  const checkProductCategory = (categoryId) => {
    const category = catalog.getCategory(db, categoryId)
    if (!category) throw fastify.httpErrors.conflict('category not found')
    if (category.parentId === null) throw fastify.httpErrors.conflict('a product must be in a sub-category')
  }
  fastify.post('/products', { schema: { body: body(productProps, ['name', 'categoryId']) } }, async (req, reply) => {
    checkProductCategory(req.body.categoryId)
    return reply.code(201).send(catalog.createProduct(db, req.body))
  })
  fastify.patch('/products/:id', { schema: { params: idParams, body: patchOf(productProps) } }, async (req) => {
    const product = found(catalog.getProduct(db, req.params.id), 'product')
    const { categoryId } = req.body
    // only when it moves: its own category may have become top level (parent deleted)
    if (categoryId !== undefined && String(categoryId) !== product.categoryId) checkProductCategory(categoryId)
    return catalog.updateProduct(db, req.params.id, req.body)
  })
  fastify.delete('/products/:id', { schema: { params: idParams } },
    async (req, reply) => gone(catalog.deleteProduct(db, req.params.id), 'product', reply))

  // items
  fastify.get('/items', async () => catalog.listItems(db))
  fastify.post('/items', { schema: { body: body(itemProps, ['name']) } },
    async (req, reply) => reply.code(201).send(catalog.createItem(db, req.body)))
  fastify.patch('/items/:id', { schema: { params: idParams, body: patchOf(itemProps) } },
    async (req) => found(catalog.updateItem(db, req.params.id, req.body), 'item'))
  fastify.delete('/items/:id', { schema: { params: idParams } },
    async (req, reply) => gone(catalog.deleteItem(db, req.params.id), 'item', reply))
}
