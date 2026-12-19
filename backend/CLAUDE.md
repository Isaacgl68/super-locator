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
  `-- --chains` adds only retail sectors + chains from `seed/chains.json` (existing ids skipped, other data kept);
  `-- --stores` does that and also adds the demo stores from `seed/stores.json`.
- Env: `PORT` (default 3001), `HOST` (default 0.0.0.0), `DB_FILE` (default `backend/data/super.sqlite`),
  `STATIC_DIR` (default `frontend/dist`, served if it exists). Resolved in `src/config.js`.

## App (`src/app.js`)
`buildApp({ dbFile, staticDir, seedIfEmpty, logger })` registers cors, sensible, the `sqlite` plugin
(`plugins/sqlite.js`: decorates `fastify.db` with a `DatabaseSync`, synchronous API; seeds when the DB has
no stores), then `/live` (health + row counts + schema version) and the API routes. The error handler turns
SQLite constraint errors into HTTP 409.

## Routes
Request validation is JSON schema on each route (`additionalProperties: false`; patch bodies need at least one field).
- Public, `/super-api` (`src/routes/public/index.js`): `GET /chains` (with `sectorId`, `storeCount`),
  `/metadata/retailSectors`, `/stores` (with `chainId`, `sectorId`, `effectiveSectorId`, `address1/2`, `city`), `/stores/:id[?floorId]` → `{ store, floors, floor, planItems }`
  (the shape the floor editor uses), `/metadata/floorItemTypes`, `/categories`, `/search?q&categoryId&storeId&limit`.
- Admin, `/super-api/admin` (`src/routes/admin/index.js`, no auth yet): `PUT /floors/:id/plan` saves a floor +
  its whole plan item list in one transaction (with id = update, without = create, missing = delete);
  create/patch/delete for chains (id = UUID, made by the server; `sectorId` must exist, else 409), stores
  (`chainId`/`sectorId` must exist, else 409; a new store gets an empty "Floor 1"; deleting a store deletes its floors), floors,
  plan-items, floor-item-types, categories, items.

## Serving the frontend
If `STATIC_DIR` exists it is served from the same server, with a fallback for non-API GETs: `/admin...` →
`admin/index.html`, anything else → `index.html` (`test/static.test.js`).
