# Database (`backend/src/db/`)

One SQLite file (`node:sqlite` `DatabaseSync`). Foreign keys are ON per connection; WAL mode for files.

## Migrations (`schema.js`)
- Ordered, append-only `MIGRATIONS`; the version is kept in `PRAGMA user_version`. Never edit a migration
  that has shipped: add a new entry. Add a test for each in `test/migrations.test.js` (old-shaped data in, check it after).
- An entry is a SQL string, or `{ sql, foreignKeysOff: true }` for rebuilding a table that others point at.
  `runMigration` (`connection.js`) then turns keys off outside the transaction and runs `foreign_key_check`
  before COMMIT. With keys on, dropping the old table would cascade (e.g. dropping `stores` deletes all floors)
  or SET NULL the children (migration 2 saved items' placements in a temp table for that reason).
- History: 1 = base tables; 2 = plan item rotation in degrees, fractional x/y; 3 = chains + `stores.chain_id`;
  4 = `retail_sectors`, chain ids as UUID text with `sector_id` (rebuilds chains + stores);
  5 = store details: `stores.sector_id`, `address1`, `address2`, `city` (plain ADD COLUMNs);
  6 = `categories.sector_id` (rebuilds categories; each existing tree gets the sector of the stores where most of
  its items are placed, else `supermarket`, added if missing) + the same-sector triggers.

## Tables
- `retail_sectors` (id = short code like `supermarket`, `pharmacy`; the main kind of store a chain runs)
  ← `chains` (id = UUID text; `sector_id`, SET NULL on delete)
  ← `stores` (`chain_id`, NULL = no chain; deleting a chain keeps its stores; `sector_id` = the store's own
  sector, NULL = inherit the chain's, set it for a store with no chain or to override; `address1`, `address2`,
  `city`, all nullable). The API gives `sectorId` (own) and `effectiveSectorId` = COALESCE(own, chain's).
  ← `floors` (CASCADE) ← `plan_items` (CASCADE; grid units, x/y REAL = unrotated top-left, `rotation` REAL
  degrees 0–360 around the center, `type_id` → `floor_item_types`).
- `categories` (`sector_id` NOT NULL → `retail_sectors`, no delete action: a sector with categories can't be
  deleted; `parent_id` self-reference, SET NULL on delete = the sub-categories become top-level). Each retail sector
  has its own tree, even where names repeat (supermarket and pharmacy both have "Health & Beauty"). Triggers
  (`RAISE(ABORT)`, errcode 1811 → 409) keep a sub-category in its parent's sector; cycles are checked by the
  API (`wouldMakeCycle`), since triggers can't use WITH. + `items` (`category_id`, `plan_item_id` = where the item
  is, NULL = not placed). An item's category is not checked against its store's sector.
  Deleting a plan item/category un-places/un-categorises its items rather than deleting them.

## Modules
- `connection.js`: `openDb` (opens + migrates), `migrate`/`runMigration`, `tx()` (manual BEGIN/COMMIT, not
  re-entrant), `plain` (null-prototype row → object), `updateById` (whitelisted partial UPDATE, field → column
  map) and `deleteById`.
- `stores.js` (retail sectors, chains, stores, floors, floor item types, plan items, `saveFloorPlan`) and
  `catalog.js` (categories: all/roots/sub-categories/`searchCategories` by sector, with `childCount`; items, `searchItems` = the "where is it?" query: item/category text match,
  category incl. sub-categories, joined to plan item + floor). They map rows to the API shape (ids as
  strings, camelCase). `createChain` generates the UUID (`node:crypto`).

## Seed (`seed.js` + `backend/seed/*.json`)
- `chains.json`: 10 retail sectors + 25 Israeli chains with fixed UUIDs (so reseeding keeps ids). Written from
  memory, not verified.
- The demo store (id 1000, `STORE` in `seed.js`): "Sonya Superstore", Ahuza St 116, Ra'anana; independent (no
  chain), so it has its own type (`supermarket`).
- `stores.json`: 5 Shufersal + 5 Super-Pharm stores (ids 1001–1010, chain by name, made-up addresses);
  `seedStores(db)` adds them with `INSERT OR IGNORE` + one empty floor each (needs the chains first).
- `floorItemTypes.json`, `store-1000.json` (copied from the old frontend mocks), `catalog.json` (store 1000's items).
- `categories.json`: the item categories, per retail sector: 20–25 top-level categories, each with its sub-categories
  (two levels, 150–200 sub-categories per sector; ~1,770 in all, made up). Ids 100–349 are the first demo set, used
  by the items (supermarket 100–220, pharmacy 300–340); newer ones are per sector: supermarket 10001+, pharmacy
  20001+, … toys 100001+ (the sector's order in `chains.json` × 10000). `seedCategories(db)` adds them with
  `INSERT OR IGNORE` (sectors that don't exist are skipped, and the sub-categories of a top-level category that
  exists in another sector, e.g. after migration 6); used by `seed`, `seedFloorPlans` and `npm run seed -- --categories`.
- `store-1004.json`: demo floor plan of a made-up small supermarket for store 1004 (1 grid unit = 0.5 m,
  60 x 40 = 30 m x 20 m; 55 plan items, 94 catalog items linked by plan item `key`). `seedFloorPlans(db)` fills the
  first floor of each store in `FLOOR_PLANS` if it has no plan items yet (also adds missing
  categories); run by `seed` and `npm run seed -- --stores`. Store 1000 and 1004 both use the supermarket
  categories, so tests that count search hits scope them with `storeId=1000`.
- `store-1006.json`: same format, a made-up pharmacy / drugstore for store 1006 (0.5 m units, 40 x 30 = 20 m x 15 m;
  35 plan items, 72 catalog items). Middle gondolas are two 1-deep shelves back to back,
  each named by the aisle (walkway) it faces. New floor plans: add the file to `FLOOR_PLANS` in `seed.js`.
- `seed(db)` loads everything into an empty DB; `seedChains(db)` adds sectors + chains with `INSERT OR IGNORE`
  (used by `seed` and `npm run seed -- --chains`); `seed` then calls `seedStores` and `seedFloorPlans`; `clear(db)`
  deletes all rows, children first; `isEmpty(db)` = no stores.
