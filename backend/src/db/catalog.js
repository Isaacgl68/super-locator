// Categories, their products, items and the search that joins an item to its place on the map.
import { plain, updateById, deleteById } from './connection.js'
import { toPlanItem } from './stores.js'

const str = (v) => (v === null || v === undefined ? null : String(v))

const toCategory = (r) =>
  r && {
    id: str(r.id),
    name: r.name,
    sectorId: r.sector_id,
    parentId: str(r.parent_id),
    childCount: r.child_count,
    productCount: r.product_count,
  }
const toProduct = (r) => ({ id: str(r.id), name: r.name, categoryId: str(r.category_id) })
const toItem = (r) =>
  r && { id: str(r.id), name: r.name, categoryId: str(r.category_id), planItemId: str(r.plan_item_id) }

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`)

// ---- categories ------------------------------------------------------------
// Each retail sector (store type) has its own category tree; a sub-category is
// in its parent's sector (DB triggers enforce it).

const COUNTS = `
  (SELECT COUNT(*) FROM categories k WHERE k.parent_id = c.id) AS child_count,
  (SELECT COUNT(*) FROM products pr WHERE pr.category_id = c.id) AS product_count`

const CATEGORY_SQL = `
  SELECT c.*, ${COUNTS}
  FROM categories c`

/** All categories (flat), optionally of one sector. */
export function listCategories(db, { sectorId } = {}) {
  return db
    .prepare(`${CATEGORY_SQL} WHERE :sectorId IS NULL OR c.sector_id = :sectorId ORDER BY c.name COLLATE NOCASE`)
    .all({ sectorId: sectorId ?? null })
    .map(toCategory)
}

/** The top-level categories of a sector. */
export function listRootCategories(db, sectorId) {
  return db
    .prepare(`${CATEGORY_SQL} WHERE c.sector_id = ? AND c.parent_id IS NULL ORDER BY c.name COLLATE NOCASE`)
    .all(sectorId)
    .map(toCategory)
}

/** The direct sub-categories of a category. */
export function listSubCategories(db, parentId) {
  return db
    .prepare(`${CATEGORY_SQL} WHERE c.parent_id = ? ORDER BY c.name COLLATE NOCASE`)
    .all(parentId)
    .map(toCategory)
}

/**
 * Categories and sub-categories of a sector whose name contains `q` (case
 * insensitive), names starting with it first. Each carries its parent
 * ({ id, name } or null) so a hit can be shown as "Dairy › Milk".
 */
export function searchCategories(db, { sectorId, q, limit = 50 }) {
  const text = q.trim()
  return db
    .prepare(
      `SELECT c.*, p.name AS parent_name, ${COUNTS}
       FROM categories c
       LEFT JOIN categories p ON p.id = c.parent_id
       WHERE c.sector_id = :sectorId AND c.name LIKE :pattern ESCAPE '\\'
       ORDER BY (c.name NOT LIKE :prefix ESCAPE '\\'), c.name COLLATE NOCASE
       LIMIT :limit`,
    )
    .all({ sectorId, pattern: `%${escapeLike(text)}%`, prefix: `${escapeLike(text)}%`, limit })
    .map((r) => ({
      ...toCategory(r),
      parent: r.parent_id === null ? null : { id: str(r.parent_id), name: r.parent_name },
    }))
}

export function getCategory(db, id) {
  return toCategory(plain(db.prepare(`${CATEGORY_SQL} WHERE c.id = ?`).get(id)))
}

/** sectorId may be left out when parentId is given: the parent's sector is used. */
export function createCategory(db, { name, sectorId, parentId }) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO categories (name, sector_id, parent_id)
       VALUES (:name, COALESCE(:sectorId, (SELECT sector_id FROM categories WHERE id = :parentId)), :parentId)`,
    )
    .run({ name, sectorId: sectorId ?? null, parentId: parentId ?? null })
  return getCategory(db, lastInsertRowid)
}

export function updateCategory(db, id, patch) {
  return updateById(db, 'categories', id, { name: 'name', parentId: 'parent_id' }, patch)
    ? getCategory(db, id)
    : null
}

export function deleteCategory(db, id) {
  return deleteById(db, 'categories', id)
}

// ---- products --------------------------------------------------------------
// The level under the sub-categories: brand products (Nutella, Bamba...), the
// same for every store. Not the same as items (what a store sells, on its plan).

/** The products directly in a category (not those of its sub-categories). */
export function listProducts(db, categoryId) {
  return db
    .prepare('SELECT * FROM products WHERE category_id = ? ORDER BY name COLLATE NOCASE')
    .all(categoryId)
    .map(toProduct)
}

/**
 * Products of a sector whose name contains `q` (case insensitive), names starting
 * with it first. Each carries its category ({ id, name }).
 */
export function searchProducts(db, { sectorId, q, limit = 50 }) {
  const text = q.trim()
  return db
    .prepare(
      `SELECT p.*, c.name AS category_name
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE c.sector_id = :sectorId AND p.name LIKE :pattern ESCAPE '\\'
       ORDER BY (p.name NOT LIKE :prefix ESCAPE '\\'), p.name COLLATE NOCASE
       LIMIT :limit`,
    )
    .all({ sectorId, pattern: `%${escapeLike(text)}%`, prefix: `${escapeLike(text)}%`, limit })
    .map((r) => ({ ...toProduct(r), category: { id: str(r.category_id), name: r.category_name } }))
}

/**
 * Search a sector's whole tree: categories and products by name, as one partial tree. For a page that loads
 * the tree level by level and so can't search it itself.
 * @returns {{ categories: object[], products: object[], truncated: boolean }} categories = the matching ones
 *   (match: true) and every category above a match, flat; truncated = more than `limit` categories or products match
 */
export function searchTree(db, { sectorId, q, limit = 200 }) {
  const found = searchCategories(db, { sectorId, q, limit: limit + 1 })
  const products = searchProducts(db, { sectorId, q, limit: limit + 1 })
  const truncated = found.length > limit || products.length > limit
  const matches = new Set(found.slice(0, limit).map((c) => c.id))
  const hits = products.slice(0, limit)
  const categories = withParents(db, [...matches, ...hits.map((p) => p.categoryId)])
  return { categories: categories.map((c) => ({ ...c, match: matches.has(c.id) })), products: hits, truncated }
}

/** The categories with these ids and every category above them, flat, by name. */
function withParents(db, ids) {
  return db
    .prepare(
      `WITH RECURSIVE up(id) AS (
         SELECT value FROM json_each(?)
         UNION
         SELECT c.parent_id FROM categories c JOIN up ON c.id = up.id WHERE c.parent_id IS NOT NULL
       )
       ${CATEGORY_SQL} WHERE c.id IN (SELECT id FROM up) ORDER BY c.name COLLATE NOCASE`,
    )
    .all(JSON.stringify(ids.map(Number)))
    .map(toCategory)
}

/**
 * The names behind the ids in plan items' partitions: the products and categories they hold, with every
 * category above those. So the floor editor doesn't need the store type's whole tree.
 */
export function catalogOf(db, planItems) {
  const partitions = planItems.flatMap((p) => p.partitions)
  const products = db
    .prepare('SELECT * FROM products WHERE id IN (SELECT value FROM json_each(?)) ORDER BY name COLLATE NOCASE')
    .all(JSON.stringify(partitions.flatMap((p) => p.productIds).map(Number)))
    .map(toProduct)
  const above = products.map((p) => p.categoryId).filter((id) => id !== null)
  return { categories: withParents(db, [...partitions.flatMap((p) => p.categoryIds), ...above]), products }
}

export function getProduct(db, id) {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id)
  return row ? toProduct(row) : null
}

export function createProduct(db, { name, categoryId }) {
  const { lastInsertRowid } = db.prepare('INSERT INTO products (name, category_id) VALUES (?, ?)').run(name, categoryId)
  return getProduct(db, lastInsertRowid)
}

export function updateProduct(db, id, patch) {
  return updateById(db, 'products', id, { name: 'name', categoryId: 'category_id' }, patch) ? getProduct(db, id) : null
}

export function deleteProduct(db, id) {
  return deleteById(db, 'products', id)
}

// ---- items -----------------------------------------------------------------

export function listItems(db) {
  return db.prepare('SELECT * FROM items ORDER BY name COLLATE NOCASE').all().map(toItem)
}

export function getItem(db, id) {
  return toItem(plain(db.prepare('SELECT * FROM items WHERE id = ?').get(id)))
}

export function createItem(db, { name, categoryId, planItemId }) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO items (name, category_id, plan_item_id) VALUES (?, ?, ?)')
    .run(name, categoryId ?? null, planItemId ?? null)
  return getItem(db, lastInsertRowid)
}

export function updateItem(db, id, patch) {
  const columns = { name: 'name', categoryId: 'category_id', planItemId: 'plan_item_id' }
  return updateById(db, 'items', id, columns, patch) ? getItem(db, id) : null
}

export function deleteItem(db, id) {
  return deleteById(db, 'items', id)
}

// ---- search ----------------------------------------------------------------

const SEARCH_SQL = `
  WITH RECURSIVE wanted(id) AS (
    SELECT :categoryId WHERE :categoryId IS NOT NULL
    UNION
    SELECT c.id FROM categories c JOIN wanted w ON c.parent_id = w.id
  )
  SELECT i.id, i.name,
         c.id AS category_id, c.name AS category_name,
         p.id AS p_id, p.name AS p_name, p.type_id, p.x, p.y, p.width, p.height, p.rotation,
         f.id AS floor_id, f.name AS floor_name, f.store_id
  FROM items i
  LEFT JOIN categories c ON c.id = i.category_id
  LEFT JOIN plan_items p ON p.id = i.plan_item_id
  LEFT JOIN floors f     ON f.id = p.floor_id
  WHERE (:pattern IS NULL
         OR i.name LIKE :pattern ESCAPE '\\'
         OR c.name LIKE :pattern ESCAPE '\\')
    AND (:categoryId IS NULL OR i.category_id IN (SELECT id FROM wanted))
    AND (:storeId IS NULL OR f.store_id = :storeId)
  ORDER BY (f.id IS NULL), i.name COLLATE NOCASE
  LIMIT :limit`

/**
 * Find items by name/category text and/or a category (including its
 * sub-categories), optionally limited to one store. Each hit carries its
 * location on the floor plan, or `location: null` if it hasn't been placed.
 */
export function searchItems(db, { q, categoryId, storeId, limit = 50 }) {
  const text = q?.trim()
  const rows = db.prepare(SEARCH_SQL).all({
    pattern: text ? `%${escapeLike(text)}%` : null,
    categoryId: categoryId ?? null,
    storeId: storeId ?? null,
    limit,
  })
  return rows.map((r) => ({
    id: str(r.id),
    name: r.name,
    category: r.category_id === null ? null : { id: str(r.category_id), name: r.category_name },
    location:
      r.p_id === null
        ? null
        : {
            storeId: str(r.store_id),
            floor: { id: str(r.floor_id), name: r.floor_name },
            planItem: toPlanItem({ ...r, id: r.p_id, name: r.p_name }),
          },
  }))
}
