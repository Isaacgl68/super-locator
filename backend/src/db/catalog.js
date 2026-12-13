// Categories, items and the search that joins an item to its place on the map.
import { plain, updateById, deleteById } from './connection.js'
import { toPlanItem } from './stores.js'

const str = (v) => (v === null || v === undefined ? null : String(v))

const toCategory = (r) => r && { id: str(r.id), name: r.name, parentId: str(r.parent_id) }
const toItem = (r) =>
  r && { id: str(r.id), name: r.name, categoryId: str(r.category_id), planItemId: str(r.plan_item_id) }

// ---- categories ------------------------------------------------------------

export function listCategories(db) {
  return db.prepare('SELECT * FROM categories ORDER BY name COLLATE NOCASE').all().map(toCategory)
}

export function getCategory(db, id) {
  return toCategory(plain(db.prepare('SELECT * FROM categories WHERE id = ?').get(id)))
}

export function createCategory(db, { name, parentId }) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO categories (name, parent_id) VALUES (?, ?)')
    .run(name, parentId ?? null)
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

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`)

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
