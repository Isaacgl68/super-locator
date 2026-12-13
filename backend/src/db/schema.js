// Ordered, append-only list of migrations. The index + 1 is stored in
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
]
