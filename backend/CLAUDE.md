# Backend

Fastify 5 + SQLite via built-in `node:sqlite` (Node >= 22.13). ESM, no build step. Database details
(schema, migrations, queries, seed) are in `src/db/CLAUDE.md`.

## Commands (`cd backend`)
- `npm run dev`: `node --watch src/server.js` (restarts on file changes and so runs new migrations on the dev DB)
- `npm start`
- `npm test`: `node:test` files in `test/`, each runs the whole app against an in-memory DB:
  `api.test.js` (API contract), `migrations.test.js` (each migration on old-shaped data), `static.test.js`
  (frontend serving). Tests in a file share one app and run in order.
- `npm run seed`: load demo data into an empty DB; `-- --reset` wipes all rows first (loses edits);
  `-- --chains` adds only retail sectors + chains from `seed/<lang>/chains.json` (existing ids skipped, other data kept);
  `-- --stores` does that and also adds the demo stores from `seed/<lang>/stores.json`; `-- --categories` adds sectors + chains,
  then the item categories from `seed/<lang>/categories.json` and their products from `seed/<lang>/products.json` (existing ids skipped); `-- --products` adds only those products and puts
  them in the demo floor plans' partitions that hold none.
  All of these work on the English database; add `--lang=he` for the Hebrew one (`npm run seed -- --reset --lang=he`).
- Env: `PORT` (default 3001), `HOST` (default 0.0.0.0), `DB_FILE` (English data, default `backend/data/super.sqlite`),
  `DB_FILE_HE` (Hebrew data, default `backend/data/super.he.sqlite`),
  `STATIC_DIR` (default `frontend/dist`, served if it exists). Resolved in `src/config.js`.

## App (`src/app.js`)
`buildApp({ dbFiles, staticDir, seedIfEmpty, logger })` registers cors, sensible, the `sqlite` plugin
(`plugins/sqlite.js`: `dbFiles` = language → file; decorates `fastify.dbs` = language → `DatabaseSync`, synchronous API; seeds each DB that has
no stores with its language's data), then `/live` (health + `dbs`: row counts + schema version per language) and the API routes, once per language: `/super-api` = English,
`/super-api/he` = Hebrew, the same route plugins with that language's `db` as an option. Languages: `LANGS` in `src/config.js`. The error handler turns
SQLite constraint errors (incl. trigger `RAISE(ABORT)`) into HTTP 409.

## Routes
Request validation is JSON schema on each route (`additionalProperties: false`, but Fastify's Ajv strips unknown
fields rather than rejecting them; patch bodies need at least one field).
- Public, `/super-api` (`src/routes/public/index.js`): `GET /chains` (with `sectorId`, `storeCount`),
  `/metadata/retailSectors`, `/stores` (with `chainId`, `sectorId`, `effectiveSectorId`, `address1/2`, `city`, `provisionStatus`), `/stores/:id[?floorId]` → `{ store, floors, floor, planItems, catalog }`
  (the shape the floor editor uses; `catalog` = `{ categories, products }` in the partitions, with the categories above them), `/metadata/floorItemTypes`, `/search?q&categoryId&storeId&limit`.
  Categories (one tree per retail sector; each has `sectorId`, `parentId`, `childCount`, `productCount`): `GET /categories[?sectorId]`
  (all, flat), `/categories/roots?sectorId` (top level), `/categories/:id/children` and `/categories/:id/products` (direct ones; 404 if no such category),
  `/categories/search?sectorId&q[&limit]` (name contains q, starts-with first; each hit has `parent` = { id, name } or null).
  `/categories/searchTree?sectorId&q[&limit]` → `{ categories, products, truncated }`: categories and products by name
  (max `limit` = 200 of each) with all the categories above them (flat, `match` = found by name).
- Admin, `/super-api/admin` (`src/routes/admin/index.js`, no auth yet): `PUT /floors/:id/plan` saves a floor +
  its whole plan item list in one transaction (with id = update, without = create, missing = delete);
  plan items carry `partitions` (`[{ id, name, order, width, categoryIds, productIds }]`, left to right, `width` relative, an
  integer 1–12, default 1; `categoryIds` = the item categories it holds, `productIds` = the products, ascending). POST / PATCH / PUT plan accept
  `partitions` as the item's full list (same id rules, order = list order, at least one, else 400; a partition's
  `categoryIds` / `productIds` left out = kept, unknown id = 409); `partitions` left out = a new item gets "Partition 1", an
  existing one keeps its partitions;
  create/patch/delete for chains (id = UUID, made by the server; `sectorId` must exist, else 409), stores
  (`chainId`/`sectorId` must exist, else 409; `provisionStatus` = `not-ready` (a new store's default) /
  `not-published` / `published`, else 400; a new store gets an empty "Floor 1"; deleting a store deletes its floors), floors,
  plan-items, floor-item-types, categories (POST needs `sectorId` or `parentId`, then takes the parent's sector;
  the sector can't be patched; the levels are fixed, category > sub-category > product, checked when a category is made or moved: a parent that is
  itself a sub-category or in another sector, moving a category with sub-categories under another, or one with products to
  the top level → 409), products (`name`, `categoryId` = a sub-category, else 409), items.

## Serving the frontend
If `STATIC_DIR` exists it is served from the same server, with a fallback for non-API GETs: `/admin...` →
`admin/index.html`, anything else → `index.html` (`test/static.test.js`).
