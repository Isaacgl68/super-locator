// Stores, floors, floor item types and plan items.
// The API exposes ids as strings and `rotation` as a boolean (the frontend's
// existing contract); the DB uses integers.
import { plain, updateById, deleteById } from './connection.js'

const str = (v) => (v === null || v === undefined ? null : String(v))

const toStore = (r) => r && { id: str(r.id), name: r.name }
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
    rotation: r.rotation === 1,
  }

// ---- stores / floors -------------------------------------------------------

export function listStores(db) {
  return db.prepare('SELECT * FROM stores ORDER BY id').all().map(toStore)
}

export function getStore(db, id) {
  return toStore(plain(db.prepare('SELECT * FROM stores WHERE id = ?').get(id)))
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
    .run(floorId, p.type, p.name ?? '', p.x, p.y, p.width, p.height, p.rotation ? 1 : 0)
  return getPlanItem(db, lastInsertRowid)
}

export function updatePlanItem(db, id, patch) {
  const p = { ...patch }
  if (p.rotation !== undefined) p.rotation = p.rotation ? 1 : 0
  const columns = {
    type: 'type_id', name: 'name', x: 'x', y: 'y', width: 'width', height: 'height', rotation: 'rotation',
  }
  return updateById(db, 'plan_items', id, columns, p) ? getPlanItem(db, id) : null
}

export function deletePlanItem(db, id) {
  return deleteById(db, 'plan_items', id)
}
