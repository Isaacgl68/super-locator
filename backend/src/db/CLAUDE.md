# Database (`backend/src/db/`)

One SQLite file per data language (`super.sqlite` = English, `super.he.sqlite` = Hebrew; same schema, independent data;
`node:sqlite` `DatabaseSync`). Foreign keys are ON per connection; WAL mode for files.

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
  its items are placed, else `supermarket`, added if missing) + the same-sector triggers;
  7 = `plan_item_partitions` (one "Partition 1" per existing plan item) + the trigger giving new plan items one;
  8 = `partition_categories`; 9 = `stores.provision_status` (existing stores with any plan item → `published`);
  10 = `products`; 11 = `partition_products`.

## Tables
- `retail_sectors` (id = short code like `supermarket`, `pharmacy`; the main kind of store a chain runs)
  ← `chains` (id = UUID text; `sector_id`, SET NULL on delete)
  ← `stores` (`chain_id`, NULL = no chain; deleting a chain keeps its stores; `sector_id` = the store's own
  sector, NULL = inherit the chain's, set it for a store with no chain or to override; `address1`, `address2`,
  `city`, all nullable; `provision_status` NOT NULL, CHECK `not-ready` (default) / `not-published` / `published`,
  API `provisionStatus`). The API gives `sectorId` (own) and `effectiveSectorId` = COALESCE(own, chain's).
  ← `floors` (CASCADE) ← `plan_items` (CASCADE; grid units, x/y REAL = unrotated top-left, `rotation` REAL
  degrees 0–360 around the center, `type_id` → `floor_item_types`)
  ← `plan_item_partitions` (CASCADE; `name`, `sort_order` 1..n, `width` INTEGER 1–12 = relative: a partition's share
  of the plan item's width is width / sum of widths; side by side along the item's width). Every plan item has at
  least one: the AFTER INSERT trigger `plan_items_first_partition` adds "Partition 1", and `setPartitions` never
  leaves none (400). Catalog items are still placed on the plan item, not on a partition.
  ← `partition_categories` (partition_id, category_id; both CASCADE): the item categories (top-level or
  sub-categories, 0..n) a partition holds. Not checked against the store's sector.
  `partition_products` (partition_id, product_id; both CASCADE): the products it holds, independent of its categories.
- `categories` (`sector_id` NOT NULL → `retail_sectors`, no delete action: a sector with categories can't be
  deleted; `parent_id` self-reference, SET NULL on delete = the sub-categories become top-level). Each retail sector
  has its own tree, even where names repeat (supermarket and pharmacy both have "Health & Beauty"). Triggers
  (`RAISE(ABORT)`, errcode 1811 → 409) keep a sub-category in its parent's sector; that there are only two
  levels (a parent is top level) is checked by the admin API, not the DB. + `items` (`category_id`, `plan_item_id` = where the item
  is, NULL = not placed). An item's category is not checked against its store's sector.
- `products` (`name`, `category_id`, SET NULL on delete): the level under the sub-categories, brand products like Nutella
  or Bamba, the same for all stores; not linked to `items` (what a store sells). That they are put in
  sub-categories only is checked by the admin API, not the DB (a category can become top level later).
  Deleting a plan item/category un-places/un-categorises its items rather than deleting them.

## Modules
- `connection.js`: `openDb` (opens + migrates), `migrate`/`runMigration`, `tx()` (manual BEGIN/COMMIT, not
  re-entrant), `plain` (null-prototype row → object), `updateById` (whitelisted partial UPDATE, field → column
  map) and `deleteById`.
- `stores.js` (retail sectors, chains, stores and their cities (`listCities`), with optional filters; floors, floor item types, plan items with their `partitions`,
  `setPartitions` = make an item's partitions exactly a list: with id = update, without = create, missing = delete,
  order = list order, `categoryIds` / `productIds` given = replace the links, left out = keep; `saveFloorPlan`) and
  `catalog.js` (categories: all/roots/sub-categories/`searchCategories` by sector, with `childCount` + `productCount`; products: `listProducts` of a category, `searchProducts` by sector, `searchTree` = matching categories + products + the categories above them; `catalogOf` = the names behind plan items' partitions; create/update/delete; items, `searchItems` = the "where is it?" query: item/category text match,
  category incl. sub-categories, joined to plan item + floor). `storePlan.js` (`openStorePlan`): what is where in one store, for the AI chat. They map rows to the API shape (ids as
  strings, camelCase). `createChain` generates the UUID (`node:crypto`).

## Seed (`seed.js` + `backend/seed/<lang>/*.json`)
- Two full sets, `seed/en` and `seed/he`, with the same files, ids and links; only names, addresses and comments differ
  (`test/api.test.js` compares them). Every seed function takes `lang` (default `en`) after `db`. Hebrew floor plans name
  every partition (`מחיצה 1`), as the DB trigger's default name is the English "Partition 1"; the same goes for the
  "Floor 1" of a store added in the app.
- `chains.json`: 10 retail sectors + 25 Israeli chains with fixed UUIDs (so reseeding keeps ids). Written from
  memory, not verified.
- The demo store (id 1000, `store` in `store-1000.json`): "Sonya Superstore", Ahuza St 116, Ra'anana; independent (no
  chain), so it has its own type (`supermarket`). Published; it shares the floor plan `floor-supermarket-4.json`
  (`store-1000.json` has only the store and its floor's fixed id 10000).
- `stores.json`: 25 Shufersal + 25 Super-Pharm + 20 Victory stores (ids 1001–1070, chain by name, made-up addresses);
  `seedStores(db)` adds them with `INSERT OR IGNORE` + one empty floor each (needs the chains first); they start
  `not-ready` unless they have a `provisionStatus`, and `seedFloorPlans` publishes the ones it gives a floor plan: all of them.
  A new store in `stores.json` needs a floor plan too: add its id to the `storeIds` of one, in both languages (a test checks it).
- `floorItemTypes.json` (copied from the old frontend mocks).
- `categories.json`: the item categories, per retail sector: 20–25 top-level categories, each with its sub-categories
  (two levels; 500 sub-categories for supermarket and for pharmacy, 150–200 for the other sectors; ~2,450 in all, made up). Ids 100–349 are the first demo set, used
  by the items (supermarket 100–220, pharmacy 300–340); newer ones are per sector: supermarket 10001+, pharmacy
  20001+, … toys 100001+ (the sector's order in `chains.json` × 10000). `seedCategories(db)` adds them with
  `INSERT OR IGNORE` (sectors that don't exist are skipped, and the sub-categories of a top-level category that
  exists in another sector, e.g. after migration 6); used by `seed`, `seedFloorPlans` and `npm run seed -- --categories`.
- `products.json`: 655 products, mostly brands (ids 1–655; supermarket and pharmacy) linked to sub-categories by id, written from memory.
  `seedProducts(db)` adds them with `INSERT OR IGNORE`, skipping missing categories; used by `seed`, `seedFloorPlans` and `npm run seed -- --categories` / `--products`.
- `store-1004.json`: demo floor plan of a made-up small supermarket for store 1004 (1 grid unit = 0.5 m,
  60 x 40 = 30 m x 20 m; 55 plan items, 94 catalog items linked by plan item `key`). `seedFloorPlans(db)` fills the
  first floor of each store in `FLOOR_PLANS` if it has no plan items yet (also adds missing
  categories); run by `seed` and `npm run seed -- --stores`. A seed plan item may have
  `partitions` (`[{ name, width?, categoryIds?, productIds? }]`, left to right); without it, it gets the default "Partition 1".
  The demo shelves, fridges and counters have them, each linked to
  its categories and products of the store's sector (the products by `seedPartitionProducts(db)`, matched by plan item +
  partition name, only where a partition holds none, so it also works on a DB that has data: `npm run seed -- --products`). Most stores use the supermarket
  categories, so tests that count search hits scope them with `storeId`. `api.test.js` replaces store 1000's plan in the English test DB with
  `test/fixtures/small-floor.json` (2 plan items with fixed ids).
- `store-1006.json`: same format, a made-up pharmacy / drugstore for store 1006 (0.5 m units, 40 x 30 = 20 m x 15 m;
  35 plan items, 72 catalog items). Middle gondolas are two 1-deep shelves back to back,
  each named by the aisle (walkway) it faces. New floor plans: add the file to `FLOOR_PLANS` in `seed.js`.
- `floor-supermarket-1..6.json` (30 x 20 up to 120 x 70 units) and `floor-pharmacy-1..4.json` (24 x 18 up to 64 x 44): same format, but
  `storeIds` (a list) instead of `storeId`: 5–9 stores share each (1000 is in `floor-supermarket-4`). A floor belongs to one store in the DB, so every store gets its
  own copy (editing one doesn't change the others). Every plan item names its partitions in both languages. So the same catalog item is in many
  stores: tests that search items scope them with `storeId`.
- `embeddings.json`: not loaded into SQLite; the vectors of the seed data for the search by meaning (see "Vector search" in `backend/CLAUDE.md`).
  After changing seed data run `npm run embeddings` and commit it (a test checks that it is complete).
- `seed(db)` loads everything into an empty DB; `seedChains(db)` adds sectors + chains with `INSERT OR IGNORE`
  (used by `seed` and `npm run seed -- --chains`); `seed` then calls `seedStores` and `seedFloorPlans`; `clear(db)`
  deletes all rows, children first; `isEmpty(db)` = no stores.
