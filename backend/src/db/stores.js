// Chains, stores, floors, floor item types and plan items.
// The API exposes ids as strings; the DB uses integers. Plan items: x/y = the
// unrotated top-left (grid units, may be fractional), `rotation` = degrees
// clockwise around the item's center.
import { randomUUID } from 'node:crypto'
import { plain, updateById, deleteById, escapeLike, tx } from './connection.js'

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 })
const str = (v) => (v === null || v === undefined ? null : String(v))

// "name contains q" parameter (case-insensitive LIKE); null = no filter
const containsPattern = (q) => (q?.trim() ? `%${escapeLike(q.trim())}%` : null)

const toSector = (r) => r && { id: r.id, name: r.name }
const toChain = (r) => r && { id: r.id, name: r.name, sectorId: r.sector_id, storeCount: r.store_count ?? 0 }
// sectorId = the store's own sector (null = inherits the chain's);
// effectiveSectorId = its own, else its chain's (null if neither).
const toStore = (r) =>
  r && {
    id: str(r.id),
    name: r.name,
    chainId: str(r.chain_id),
    sectorId: r.sector_id,
    effectiveSectorId: r.effective_sector_id ?? null,
    address1: r.address1,
    address2: r.address2,
    city: r.city,
    provisionStatus: r.provision_status, // 'not-ready' | 'not-published' | 'published'
  }
const toFloor = (r) => r && { id: str(r.id), storeId: str(r.store_id), name: r.name, width: r.width, height: r.height }
const toType = (r) => r && { id: str(r.id), name: r.name, color: r.color }
export const toPlanItem = (r) =>
  r && {
    id: str(r.id),
    name: r.name,
    type: str(r.type_id),
    x: r.x,
    y: r.y,
    width: r.width,
    height: r.height,
    rotation: r.rotation,
  }

// ---- retail sectors / chains -------------------------------------------------

/** Retail sectors: the main kind of store a chain runs (supermarket, pharmacy...); q = name contains; withStores = only those that have stores. */
export function listRetailSectors(db, { q, withStores = false } = {}) {
  return db
    .prepare(
      `SELECT * FROM retail_sectors WHERE (:pattern IS NULL OR name LIKE :pattern ESCAPE '\\')
         AND (NOT :withStores OR id IN (SELECT COALESCE(s.sector_id, c.sector_id) FROM stores s LEFT JOIN chains c ON c.id = s.chain_id))
       ORDER BY name COLLATE NOCASE`,
    )
    .all({ pattern: containsPattern(q), withStores: Number(withStores) })
    .map(toSector)
}

// Chain ids are UUID strings.

const CHAIN_SELECT = `SELECT c.*, (SELECT COUNT(*) FROM stores s WHERE s.chain_id = c.id) AS store_count FROM chains c`

/**
 * Chains by name. q = name contains; sectorId = chains of that sector, or with a store of that effective sector;
 * withStores = only those that have stores (of that effective sector).
 */
export function listChains(db, { q, sectorId = null, withStores = false } = {}) {
  return db
    .prepare(
      `${CHAIN_SELECT}
       WHERE (:pattern IS NULL OR c.name LIKE :pattern ESCAPE '\\')
         AND (:sectorId IS NULL OR c.sector_id = :sectorId
              OR EXISTS (SELECT 1 FROM stores s WHERE s.chain_id = c.id AND s.sector_id = :sectorId))
         AND (NOT :withStores OR EXISTS (SELECT 1 FROM stores s WHERE s.chain_id = c.id
              AND (:sectorId IS NULL OR COALESCE(s.sector_id, c.sector_id) = :sectorId)))
       ORDER BY c.name COLLATE NOCASE, c.id`,
    )
    .all({ pattern: containsPattern(q), sectorId, withStores: Number(withStores) })
    .map(toChain)
}

export function getChain(db, id) {
  return toChain(plain(db.prepare(`${CHAIN_SELECT} WHERE c.id = ?`).get(id)))
}

export function createChain(db, { id = randomUUID(), name, sectorId = null }) {
  db.prepare('INSERT INTO chains (id, name, sector_id) VALUES (?, ?, ?)').run(id, name, sectorId)
  return getChain(db, id)
}

export function updateChain(db, id, patch) {
  return updateById(db, 'chains', id, { name: 'name', sectorId: 'sector_id' }, patch) ? getChain(db, id) : null
}

/** Deleting a chain keeps its stores (they get no chain). */
export function deleteChain(db, id) {
  return deleteById(db, 'chains', id)
}

// ---- stores / floors -------------------------------------------------------

const STORE_SELECT = `SELECT s.*, COALESCE(s.sector_id, c.sector_id) AS effective_sector_id
  FROM stores s LEFT JOIN chains c ON c.id = s.chain_id`
const STORE_COLUMNS = {
  name: 'name', chainId: 'chain_id', sectorId: 'sector_id', address1: 'address1', address2: 'address2', city: 'city',
  provisionStatus: 'provision_status',
}

// Optional filters of a store query: effective sector and chain (NULL = any).
const STORE_FILTER = `(:sectorId IS NULL OR COALESCE(s.sector_id, c.sector_id) = :sectorId)
  AND (:chainId IS NULL OR s.chain_id = :chainId)`

/**
 * Stores, optionally of an effective sector, a chain and/or a city (whole name, any case);
 * q = each of its words is in the store's name or address (any case).
 */
export function listStores(db, { q, sectorId = null, chainId = null, city = null } = {}) {
  const words = (q ?? '').split(/\s+/).filter(Boolean).map(containsPattern)
  return db
    .prepare(
      `${STORE_SELECT} WHERE ${STORE_FILTER} AND (:city IS NULL OR s.city = :city COLLATE NOCASE)
         AND NOT EXISTS (SELECT 1 FROM json_each(:words) w
           WHERE concat_ws(' ', s.name, s.address1, s.address2) NOT LIKE w.value ESCAPE '\\')
       ORDER BY s.id`,
    )
    .all({ sectorId, chainId, city, words: JSON.stringify(words) })
    .map(toStore)
}

/** Names of the cities that have stores (of a sector / chain), by name; q = name contains. */
export function listCities(db, { q, sectorId = null, chainId = null } = {}) {
  return db
    .prepare(
      `SELECT MIN(s.city) AS city FROM stores s LEFT JOIN chains c ON c.id = s.chain_id
       WHERE s.city <> '' AND ${STORE_FILTER} AND (:pattern IS NULL OR s.city LIKE :pattern ESCAPE '\\')
       GROUP BY s.city COLLATE NOCASE ORDER BY s.city COLLATE NOCASE`,
    )
    .all({ pattern: containsPattern(q), sectorId, chainId })
    .map((r) => r.city)
}

export function getStore(db, id) {
  return toStore(plain(db.prepare(`${STORE_SELECT} WHERE s.id = ?`).get(id)))
}

export function createStore(db, s) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO stores (id, name, chain_id, sector_id, address1, address2, city, provision_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      s.id ?? null, s.name, s.chainId ?? null, s.sectorId ?? null, s.address1 ?? null, s.address2 ?? null, s.city ?? null,
      s.provisionStatus ?? 'not-ready',
    )
  return getStore(db, lastInsertRowid)
}

export function updateStore(db, id, patch) {
  return updateById(db, 'stores', id, STORE_COLUMNS, patch) ? getStore(db, id) : null
}

/** Deleting a store deletes its floors and their plan items. */
export function deleteStore(db, id) {
  return deleteById(db, 'stores', id)
}

export function listFloors(db, storeId) {
  return db
    .prepare('SELECT * FROM floors WHERE store_id = ? ORDER BY sort_order, id')
    .all(storeId)
    .map(toFloor)
}

export function getFloor(db, id) {
  return toFloor(plain(db.prepare('SELECT * FROM floors WHERE id = ?').get(id)))
}

export function createFloor(db, storeId, { name, width, height }) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO floors (store_id, name, width, height, sort_order)
       VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM floors WHERE store_id = ?))`,
    )
    .run(storeId, name, width, height, storeId)
  return getFloor(db, lastInsertRowid)
}

export function updateFloor(db, id, patch) {
  return updateById(db, 'floors', id, { name: 'name', width: 'width', height: 'height' }, patch)
    ? getFloor(db, id)
    : null
}

export function deleteFloor(db, id) {
  return deleteById(db, 'floors', id)
}

// ---- floor item types ------------------------------------------------------

export function listFloorItemTypes(db) {
  return db.prepare('SELECT * FROM floor_item_types ORDER BY id').all().map(toType)
}

export function getFloorItemType(db, id) {
  return toType(plain(db.prepare('SELECT * FROM floor_item_types WHERE id = ?').get(id)))
}

export function createFloorItemType(db, { id, name, color }) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO floor_item_types (id, name, color) VALUES (?, ?, ?)')
    .run(id ?? null, name, color)
  return getFloorItemType(db, lastInsertRowid)
}

export function updateFloorItemType(db, id, patch) {
  return updateById(db, 'floor_item_types', id, { name: 'name', color: 'color' }, patch)
    ? getFloorItemType(db, id)
    : null
}

export function deleteFloorItemType(db, id) {
  return deleteById(db, 'floor_item_types', id)
}

// ---- plan items ------------------------------------------------------------

// Partitions: side by side along the plan item's width, in `order` (1, 2, ...).
// `width` is relative (a whole number 1-12): the share of the item's width is width / sum of widths.
// `categoryIds` / `productIds`: the item categories (any level) and products the partition holds, ascending id.
const idList = (ids) => (ids ? ids.split(',').map(Number).sort((a, b) => a - b).map(String) : [])
const toPartition = (r) => ({
  id: str(r.id), name: r.name, order: r.sort_order, width: r.width,
  categoryIds: idList(r.category_ids), productIds: idList(r.product_ids),
})
const PARTITION_SELECT = `SELECT pp.*,
  (SELECT GROUP_CONCAT(category_id) FROM partition_categories pc WHERE pc.partition_id = pp.id) AS category_ids,
  (SELECT GROUP_CONCAT(product_id) FROM partition_products pr WHERE pr.partition_id = pp.id) AS product_ids
  FROM plan_item_partitions pp`

/** Plan item rows → API plan items, each with its `partitions` (in order). */
function withPartitions(db, rows, where, param) {
  const byItem = new Map()
  for (const r of db.prepare(`${PARTITION_SELECT} WHERE ${where} ORDER BY sort_order, id`).all(param)) {
    if (!byItem.has(r.plan_item_id)) byItem.set(r.plan_item_id, [])
    byItem.get(r.plan_item_id).push(toPartition(r))
  }
  return rows.map((r) => ({ ...toPlanItem(r), partitions: byItem.get(r.id) ?? [] }))
}

export function listPlanItems(db, floorId) {
  const rows = db.prepare('SELECT * FROM plan_items WHERE floor_id = ? ORDER BY id').all(floorId)
  return withPartitions(db, rows, 'plan_item_id IN (SELECT id FROM plan_items WHERE floor_id = ?)', floorId)
}

export function getPlanItem(db, id) {
  const row = plain(db.prepare('SELECT * FROM plan_items WHERE id = ?').get(id))
  return row && withPartitions(db, [row], 'plan_item_id = ?', id)[0]
}

/**
 * Make a plan item's partitions exactly `partitions` (at least one; with `id` = update that
 * partition, without = create, the item's partitions not listed = delete). Their order is the
 * list order. Call inside a transaction.
 */
export function setPartitions(db, planItemId, partitions) {
  if (!partitions?.length) throw badRequest('a plan item needs at least one partition')
  const existing = new Set(
    db.prepare('SELECT id FROM plan_item_partitions WHERE plan_item_id = ?').all(planItemId).map((r) => r.id),
  )
  const kept = new Set()
  const insert = db.prepare(
    'INSERT INTO plan_item_partitions (plan_item_id, name, sort_order, width) VALUES (?, ?, ?, ?)',
  )
  const update = db.prepare('UPDATE plan_item_partitions SET name = ?, sort_order = ?, width = ? WHERE id = ?')
  partitions.forEach(({ id, name = '', width = 1, categoryIds, productIds }, i) => {
    let partitionId = id
    if (id === undefined) {
      partitionId = insert.run(planItemId, name, i + 1, width).lastInsertRowid
    } else {
      if (!existing.has(id)) throw badRequest(`partition ${id} is not in plan item ${planItemId}`)
      if (kept.has(id)) throw badRequest(`partition ${id} is listed twice`)
      kept.add(id)
      update.run(name, i + 1, width, id)
    }
    if (categoryIds) setPartitionLinks(db, 'partition_categories', 'category_id', partitionId, categoryIds)
    if (productIds) setPartitionLinks(db, 'partition_products', 'product_id', partitionId, productIds)
  })
  const del = db.prepare('DELETE FROM plan_item_partitions WHERE id = ?')
  for (const id of existing) if (!kept.has(id)) del.run(id)
}

/**
 * Make a partition's categories / products (a link table and its column) exactly `ids` (one that doesn't
 * exist → FOREIGN KEY error = 409). Their sector is not checked against the store's.
 */
function setPartitionLinks(db, table, column, partitionId, ids) {
  db.prepare(`DELETE FROM ${table} WHERE partition_id = ?`).run(partitionId)
  const add = db.prepare(`INSERT OR IGNORE INTO ${table} (partition_id, ${column}) VALUES (?, ?)`)
  for (const id of ids) add.run(partitionId, Number(id))
}

/** The floor a plan item lives on (needed to look up its store), or null. */
export function getPlanItemFloorId(db, id) {
  return db.prepare('SELECT floor_id FROM plan_items WHERE id = ?').get(id)?.floor_id ?? null
}

/** A new plan item gets "Partition 1" (DB trigger) unless `p.partitions` is given. */
export function createPlanItem(db, floorId, p) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO plan_items (floor_id, type_id, name, x, y, width, height, rotation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(floorId, p.type, p.name ?? '', p.x, p.y, p.width, p.height, p.rotation ?? 0)
  if (p.partitions) setPartitions(db, lastInsertRowid, p.partitions)
  return getPlanItem(db, lastInsertRowid)
}

export function updatePlanItem(db, id, patch) {
  const columns = {
    type: 'type_id', name: 'name', x: 'x', y: 'y', width: 'width', height: 'height', rotation: 'rotation',
  }
  if (!updateById(db, 'plan_items', id, columns, patch)) return null
  if (patch.partitions) setPartitions(db, id, patch.partitions)
  return getPlanItem(db, id)
}

export function deletePlanItem(db, id) {
  return deleteById(db, 'plan_items', id)
}

/**
 * Save a whole floor plan in one transaction: patch the floor's name/size and
 * make its plan items exactly `planItems` (with `id` = update that item,
 * without = create, the floor's plan items not listed = delete). Returns
 * { floor, planItems } with planItems in request order, or null if the floor
 * doesn't exist.
 */
export function saveFloorPlan(db, floorId, { planItems, ...floorPatch }) {
  return tx(db, () => {
    if (!updateFloor(db, floorId, floorPatch)) return null
    const existing = new Set(
      db.prepare('SELECT id FROM plan_items WHERE floor_id = ?').all(floorId).map((r) => r.id),
    )
    const kept = new Set()
    const ids = planItems.map(({ id, ...p }) => {
      if (id === undefined) return Number(createPlanItem(db, floorId, p).id)
      if (!existing.has(id)) throw badRequest(`plan item ${id} is not on floor ${floorId}`)
      if (kept.has(id)) throw badRequest(`plan item ${id} is listed twice`)
      kept.add(id)
      updatePlanItem(db, id, p)
      return id
    })
    for (const id of existing) if (!kept.has(id)) deletePlanItem(db, id)
    return { floor: getFloor(db, floorId), planItems: ids.map((id) => getPlanItem(db, id)) }
  })
}
