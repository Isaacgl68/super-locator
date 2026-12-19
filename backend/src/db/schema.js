// Ordered, append-only list of migrations (SQL strings, or { sql, foreignKeysOff }
// for table rebuilds: see runMigration in connection.js). The index + 1 is stored in
// PRAGMA user_version, so never edit a migration that has already shipped:
// add a new entry instead.
export const MIGRATIONS = [
  /* 1 */ `
  CREATE TABLE stores (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL
  );

  CREATE TABLE floors (
    id         INTEGER PRIMARY KEY,
    store_id   INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    name       TEXT    NOT NULL,
    width      INTEGER NOT NULL CHECK (width > 0),   -- grid units
    height     INTEGER NOT NULL CHECK (height > 0),  -- grid units
    sort_order INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_floors_store ON floors(store_id, sort_order);

  -- Metadata: kinds of things that can be placed on a floor (shelf, freezer...)
  CREATE TABLE floor_item_types (
    id    INTEGER PRIMARY KEY,
    name  TEXT NOT NULL,
    color TEXT NOT NULL
  );

  -- Things drawn on the floor plan (grid units, rotation is a boolean)
  CREATE TABLE plan_items (
    id       INTEGER PRIMARY KEY,
    floor_id INTEGER NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    type_id  INTEGER NOT NULL REFERENCES floor_item_types(id),
    name     TEXT    NOT NULL DEFAULT '',
    x        INTEGER NOT NULL,
    y        INTEGER NOT NULL,
    width    INTEGER NOT NULL CHECK (width > 0),
    height   INTEGER NOT NULL CHECK (height > 0),
    rotation INTEGER NOT NULL DEFAULT 0 CHECK (rotation IN (0, 1))
  );
  CREATE INDEX idx_plan_items_floor ON plan_items(floor_id);

  CREATE TABLE categories (
    id        INTEGER PRIMARY KEY,
    name      TEXT NOT NULL,
    parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL
  );
  CREATE INDEX idx_categories_parent ON categories(parent_id);

  -- A sellable item and where it is: the plan item (shelf, fridge...) holding it.
  -- plan_item_id is NULL while an item has not been placed yet.
  CREATE TABLE items (
    id           INTEGER PRIMARY KEY,
    name         TEXT NOT NULL,
    category_id  INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    plan_item_id INTEGER REFERENCES plan_items(id) ON DELETE SET NULL
  );
  CREATE INDEX idx_items_name     ON items(name COLLATE NOCASE);
  CREATE INDEX idx_items_category ON items(category_id);
  CREATE INDEX idx_items_plan     ON items(plan_item_id);
  `,
  /* 2 */ `
  -- Plan items: rotation in degrees (was a 0/1 "turned 90°" flag) around the
  -- item's center, and x/y = the unrotated top-left, which may be fractional.
  -- Rebuild the table (SQLite can't change a CHECK); keep items' placements.
  CREATE TEMP TABLE _item_places AS
    SELECT id, plan_item_id FROM items WHERE plan_item_id IS NOT NULL;

  CREATE TABLE plan_items_new (
    id       INTEGER PRIMARY KEY,
    floor_id INTEGER NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    type_id  INTEGER NOT NULL REFERENCES floor_item_types(id),
    name     TEXT    NOT NULL DEFAULT '',
    x        REAL    NOT NULL,
    y        REAL    NOT NULL,
    width    INTEGER NOT NULL CHECK (width > 0),
    height   INTEGER NOT NULL CHECK (height > 0),
    rotation REAL    NOT NULL DEFAULT 0 CHECK (rotation >= 0 AND rotation < 360)
  );
  INSERT INTO plan_items_new (id, floor_id, type_id, name, x, y, width, height, rotation)
    SELECT id, floor_id, type_id, name,
           CASE WHEN rotation = 1 THEN x + (height - width) / 2.0 ELSE x END,
           CASE WHEN rotation = 1 THEN y + (width - height) / 2.0 ELSE y END,
           width, height, rotation * 90
    FROM plan_items;

  DROP TABLE plan_items;
  ALTER TABLE plan_items_new RENAME TO plan_items;
  CREATE INDEX idx_plan_items_floor ON plan_items(floor_id);

  UPDATE items SET plan_item_id = (SELECT plan_item_id FROM _item_places p WHERE p.id = items.id)
    WHERE id IN (SELECT id FROM _item_places);
  DROP TABLE _item_places;
  `,
  /* 3 */ `
  -- Retail chains (Target, Costco...) owning stores. A store may have no chain.
  CREATE TABLE chains (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL
  );
  ALTER TABLE stores ADD COLUMN chain_id INTEGER REFERENCES chains(id) ON DELETE SET NULL;
  CREATE INDEX idx_stores_chain ON stores(chain_id);
  `,
  /* 4 */ {
    // Rebuilds stores, which floors point at: run with foreign keys off.
    foreignKeysOff: true,
    sql: `
  -- Retail sectors: the main kind of store a chain runs (supermarket, pharmacy...).
  CREATE TABLE retail_sectors (
    id   TEXT PRIMARY KEY,            -- short code, e.g. 'supermarket'
    name TEXT NOT NULL
  );

  -- Chains get UUID ids (TEXT) and a sector. Existing integer ids are kept as text.
  CREATE TABLE chains_new (
    id        TEXT PRIMARY KEY,
    name      TEXT NOT NULL,
    sector_id TEXT REFERENCES retail_sectors(id) ON DELETE SET NULL
  );
  INSERT INTO chains_new (id, name) SELECT CAST(id AS TEXT), name FROM chains;
  CREATE INDEX idx_chains_sector ON chains_new(sector_id);

  CREATE TABLE stores_new (
    id       INTEGER PRIMARY KEY,
    name     TEXT NOT NULL,
    chain_id TEXT REFERENCES chains(id) ON DELETE SET NULL
  );
  INSERT INTO stores_new (id, name, chain_id) SELECT id, name, CAST(chain_id AS TEXT) FROM stores;

  DROP TABLE stores;
  ALTER TABLE stores_new RENAME TO stores;
  CREATE INDEX idx_stores_chain ON stores(chain_id);
  DROP TABLE chains;
  ALTER TABLE chains_new RENAME TO chains;
  `,
  },
  /* 5 */ `
  -- Store details. sector_id: the store's own retail sector, NULL = inherit the
  -- chain's (set it for a store with no chain, or to override the chain's).
  ALTER TABLE stores ADD COLUMN sector_id TEXT REFERENCES retail_sectors(id) ON DELETE SET NULL;
  ALTER TABLE stores ADD COLUMN address1  TEXT;
  ALTER TABLE stores ADD COLUMN address2  TEXT;
  ALTER TABLE stores ADD COLUMN city      TEXT;
  CREATE INDEX idx_stores_sector ON stores(sector_id);
  `,
]
