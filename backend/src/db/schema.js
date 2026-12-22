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
  /* 6 */ {
    // Rebuilds categories, which items (and categories) point at: run with foreign keys off.
    foreignKeysOff: true,
    sql: `
  -- Categories belong to one retail sector (store type): each sector has its own
  -- tree, even where names repeat. A sub-category is in its parent's sector.
  -- Existing trees go to the sector of the stores where most of their items are
  -- placed (a tie goes to the first sector id), else to 'supermarket'.
  INSERT OR IGNORE INTO retail_sectors (id, name)
    SELECT 'supermarket', 'Supermarket' WHERE EXISTS (SELECT 1 FROM categories);

  CREATE TEMP TABLE _cat_root AS
    WITH RECURSIVE r(id, root) AS (
      SELECT id, id FROM categories WHERE parent_id IS NULL
      UNION
      SELECT c.id, r.root FROM categories c JOIN r ON c.parent_id = r.id
    )
    SELECT id, root FROM r;

  CREATE TEMP TABLE _root_sector AS
    WITH counts AS (
      SELECT cr.root, COALESCE(s.sector_id, ch.sector_id) AS sector_id, COUNT(*) AS n
      FROM items i
      JOIN _cat_root cr ON cr.id = i.category_id
      JOIN plan_items p ON p.id = i.plan_item_id
      JOIN floors f     ON f.id = p.floor_id
      JOIN stores s     ON s.id = f.store_id
      LEFT JOIN chains ch ON ch.id = s.chain_id
      WHERE COALESCE(s.sector_id, ch.sector_id) IS NOT NULL
      GROUP BY cr.root, COALESCE(s.sector_id, ch.sector_id)
    )
    SELECT root, sector_id FROM counts a
    WHERE NOT EXISTS (
      SELECT 1 FROM counts b
      WHERE b.root = a.root AND (b.n > a.n OR (b.n = a.n AND b.sector_id < a.sector_id))
    );

  CREATE TABLE categories_new (
    id        INTEGER PRIMARY KEY,
    sector_id TEXT    NOT NULL REFERENCES retail_sectors(id),
    name      TEXT    NOT NULL,
    parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL
  );
  INSERT INTO categories_new (id, sector_id, name, parent_id)
    SELECT c.id, COALESCE(rs.sector_id, 'supermarket'), c.name, c.parent_id
    FROM categories c
    LEFT JOIN _cat_root cr    ON cr.id = c.id
    LEFT JOIN _root_sector rs ON rs.root = cr.root;

  DROP TABLE categories;
  ALTER TABLE categories_new RENAME TO categories;
  CREATE INDEX idx_categories_parent ON categories(parent_id);
  CREATE INDEX idx_categories_sector ON categories(sector_id, parent_id);
  DROP TABLE _cat_root;
  DROP TABLE _root_sector;

  -- A sub-category must be in its parent's sector (and so its children in its own).
  -- Cycles (a category under its own descendant) are checked by the API: WITH is not allowed in triggers.
  CREATE TRIGGER categories_parent_sector_insert BEFORE INSERT ON categories
  WHEN NEW.parent_id IS NOT NULL
  BEGIN
    SELECT RAISE(ABORT, 'parent category is in another retail sector')
    WHERE EXISTS (SELECT 1 FROM categories WHERE id = NEW.parent_id AND sector_id IS NOT NEW.sector_id);
  END;
  CREATE TRIGGER categories_parent_sector_update BEFORE UPDATE OF parent_id, sector_id ON categories
  BEGIN
    SELECT RAISE(ABORT, 'parent category is in another retail sector')
    WHERE EXISTS (SELECT 1 FROM categories WHERE id = NEW.parent_id AND sector_id IS NOT NEW.sector_id);
    SELECT RAISE(ABORT, 'sub-categories are in another retail sector')
    WHERE EXISTS (SELECT 1 FROM categories WHERE parent_id = NEW.id AND sector_id IS NOT NEW.sector_id);
  END;
  `,
  },
  /* 7 */ `
  -- Partitions of a plan item, side by side along its width, in sort_order.
  -- width is relative: a partition's share of the item's width is its width
  -- divided by the sum of the item's partition widths (a whole number 1-12, default 1 = equal parts).
  -- Every plan item has at least one: a new plan item gets "Partition 1" (trigger),
  -- and the API never removes the last one.
  CREATE TABLE plan_item_partitions (
    id           INTEGER PRIMARY KEY,
    plan_item_id INTEGER NOT NULL REFERENCES plan_items(id) ON DELETE CASCADE,
    name         TEXT    NOT NULL DEFAULT '',
    sort_order   INTEGER NOT NULL DEFAULT 0,
    width        INTEGER NOT NULL DEFAULT 1 CHECK (width BETWEEN 1 AND 12)
  );
  CREATE INDEX idx_partitions_plan_item ON plan_item_partitions(plan_item_id, sort_order);

  INSERT INTO plan_item_partitions (plan_item_id, name, sort_order, width)
    SELECT id, 'Partition 1', 1, 1 FROM plan_items;

  CREATE TRIGGER plan_items_first_partition AFTER INSERT ON plan_items
  BEGIN
    INSERT INTO plan_item_partitions (plan_item_id, name, sort_order, width) VALUES (NEW.id, 'Partition 1', 1, 1);
  END;
  `,
  /* 8 */ `
  -- The item categories (top-level or sub-categories) a partition holds: 0..n per partition.
  -- Deleting a partition or a category removes its links.
  CREATE TABLE partition_categories (
    partition_id INTEGER NOT NULL REFERENCES plan_item_partitions(id) ON DELETE CASCADE,
    category_id  INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    PRIMARY KEY (partition_id, category_id)
  ) WITHOUT ROWID;
  CREATE INDEX idx_partition_categories_category ON partition_categories(category_id);
  `,
  /* 9 */ `
  -- A store's provision status: 'not-ready' (being set up), 'not-published' (ready, not shown
  -- yet) or 'published'. New stores start not ready; existing stores with a floor plan
  -- (any plan item) are published.
  ALTER TABLE stores ADD COLUMN provision_status TEXT NOT NULL DEFAULT 'not-ready'
    CHECK (provision_status IN ('not-ready', 'not-published', 'published'));
  UPDATE stores SET provision_status = 'published'
    WHERE id IN (SELECT f.store_id FROM floors f JOIN plan_items p ON p.floor_id = f.id);
  `,
  /* 10 */ `
  -- Products: the level under the sub-categories, brand products like Nutella or Bamba.
  -- They belong to the catalog, not to a store (items are what a store sells, placed on its plan).
  -- Deleting a category keeps its products, without a category.
  CREATE TABLE products (
    id          INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL
  );
  CREATE INDEX idx_products_category ON products(category_id);
  `,
  /* 11 */ `
  -- The products a partition holds, next to its categories: 0..n per partition.
  -- Deleting a partition or a product removes its links.
  CREATE TABLE partition_products (
    partition_id INTEGER NOT NULL REFERENCES plan_item_partitions(id) ON DELETE CASCADE,
    product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    PRIMARY KEY (partition_id, product_id)
  ) WITHOUT ROWID;
  CREATE INDEX idx_partition_products_product ON partition_products(product_id);
  `,
]
