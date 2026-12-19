// Chains, stores, floors, floor item types and plan items.
// The API exposes ids as strings; the DB uses integers. Plan items: x/y = the
// unrotated top-left (grid units, may be fractional), `rotation` = degrees
// clockwise around the item's center.
import { randomUUID } from 'node:crypto'
import { plain, updateById, deleteById, tx } from './connection.js'

const str = (v) => (v === null || v === undefined ? null : String(v))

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

/** Retail sectors: the main kind of store a chain runs (supermarket, pharmacy...). */
export function listRetailSectors(db) {
  return db.prepare('SELECT * FROM retail_sectors ORDER BY name COLLATE NOCASE').all().map(toSector)
}

// Chain ids are UUID strings.

const CHAIN_SELECT = `SELECT c.*, (SELECT COUNT(*) FROM stores s WHERE s.chain_id = c.id) AS store_count FROM chains c`

export function listChains(db) {
  return db.prepare(`${CHAIN_SELECT} ORDER BY c.name COLLATE NOCASE, c.id`).all().map(toChain)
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
}

export function listStores(db) {
  return db.prepare(`${STORE_SELECT} ORDER BY s.id`).all().map(toStore)
}

export function getStore(db, id) {
  return toStore(plain(db.prepare(`${STORE_SELECT} WHERE s.id = ?`).get(id)))
}

export function createStore(db, s) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO stores (id, name, chain_id, sector_id, address1, address2, city)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(s.id ?? null, s.name, s.chainId ?? null, s.sectorId ?? null, s.address1 ?? null, s.address2 ?? null, s.city ?? null)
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

export function listPlanItems(db, floorId) {
  return db
    .prepare('SELECT * FROM plan_items WHERE floor_id = ? ORDER BY id')
    .all(floorId)
    .map(toPlanItem)
}

export function getPlanItem(db, id) {
  return toPlanItem(plain(db.prepare('SELECT * FROM plan_items WHERE id = ?').get(id)))
}

/** The floor a plan item lives on (needed to look up its store), or null. */
export function getPlanItemFloorId(db, id) {
  return db.prepare('SELECT floor_id FROM plan_items WHERE id = ?').get(id)?.floor_id ?? null
}

export function createPlanItem(db, floorId, p) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO plan_items (floor_id, type_id, name, x, y, width, height, rotation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(floorId, p.type, p.name ?? '', p.x, p.y, p.width, p.height, p.rotation ?? 0)
  return getPlanItem(db, lastInsertRowid)
}

export function updatePlanItem(db, id, patch) {
  const columns = {
    type: 'type_id', name: 'name', x: 'x', y: 'y', width: 'width', height: 'height', rotation: 'rotation',
  }
  return updateById(db, 'plan_items', id, columns, patch) ? getPlanItem(db, id) : null
}

export function deletePlanItem(db, id) {
  return deleteById(db, 'plan_items', id)
}

const badRequest = (message) => Object.assign(new Error(message), { statusCode: 400 })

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
