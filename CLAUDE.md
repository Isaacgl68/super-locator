# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## project propose 
the propse of this application is to provide a ui for searching a location of item on visual floor plan of a store. We have 2 types of user for the application with different ui options. end user can run a search for item/category and see the floor map and the location of the item. Admin may edit floor plans of the stores. edit the items/categuries ect.
First stage is demo app so it not include login (only end points to admin and end user) and it will include limitad list of item/categories

## Repository layout

Two independent npm projects (no root package.json, no workspace tooling). Run npm commands from inside each directory:

- `frontend/` — React 18 + Vite 7 floor-plan editor (Fluent UI v9 `@fluentui/react-components` + `@fluentui/react-icons`, MobX, `konva` + `react-konva` (canvas) for the floor plan, Sass).
- `backend/` — Fastify 5 + SQLite via the built-in `node:sqlite` (needs Node >= 22.13; no native build). ESM, no build step.

for dev and same of production configurations we want 2 servers running but for simple deployment we may want the frontend distrbution to be served from the same server as the backend. 

Only the backend has tests (`node:test`, see below); the frontend has no test runner.

## Commands

Both servers: `node scripts/dev.mjs` from the repo root starts backend (`:3001`) and the Vite dev server together with prefixed output, installs missing `node_modules` first, and Ctrl+C (or either server exiting) stops both.

Frontend (`cd frontend`):
- `npm run dev` — Vite dev server
- `npm run build` / `npm run preview`
- `npm run lint` — ESLint (flat config in `eslint.config.js`)

Backend (`cd backend`):
- `npm run dev` — `node --watch src/server.js`
- `npm start`
- `npm test` — integration tests (`test/api.test.js`) run the whole app against an in-memory DB
- `npm run seed` — load demo data into an empty DB; `npm run seed -- --reset` wipes all rows first
- Env: `PORT` (default 3001), `HOST` (default 0.0.0.0), `DB_FILE` (default `backend/data/super.sqlite`), `STATIC_DIR` (default `frontend/dist`, served if it exists).

## Architecture

### Frontend
- `App.jsx` fetches store `1000` via `model/api.js` on mount and pushes the result into the MobX singleton in `model/Store.js` (`setFloorData`, `setPlanItems`). Components read from this singleton directly (wrapped in `observer`) rather than receiving props or using context.
- Layout is four panels in `src/layout/` (Header, Toolbar, Main, Properties). `MainPanel` sizes a Konva `Stage` to the panel (`components/FloorCanvas.jsx`); 1 grid unit = `GRID_UNIT_SIZE` (50px, `model/constants.js`) in stage coordinates. Viewport lives in the store: `zoomLevel` (0.2–4), `stagePos`, `viewSize`; `zoomTo(level, point)` zooms around a screen point (wheel, toolbar), dragging empty space pans, `fitFloor()` fits (and `autoFit` re-fits on resize until the user zooms/pans).
- UI/styling: `main.jsx` wraps the app in `FluentProvider` (`webLightTheme`). Header/Toolbar/Properties panels use Fluent components and Griffel `makeStyles` with `tokens` (no Sass); `MainPanel.scss` (canvas container) and `App.scss` (root/layout) remain Sass. Don't add global `button`/element CSS to `index.css`, it would override Fluent styling.
- Plan items (`components/PlanItemShape.jsx`, one Konva `Group` each) are, in grid units, a `width` x `height` rect with unrotated top-left `x`, `y`, rotated `rotation` degrees around its center (group positioned at the center with offset = half size). The API still sends a boolean `rotation`; `model/geometry.js` `fromApiPlanItem` converts it on load (persisting degrees needs a backend migration). Drag/resize/rotate snap via `snapCenter` (bounding box on grid lines, kept inside the floor); a single Konva `Transformer` is attached to `store.selectedItemId`. `type` ids refer to `store.floorItemTypes` (colors).
- `model/api.js` calls `/super-api/stores/{id}` and `/super-api/metadata/floorItemTypes`, and unwraps a `{ code, data, message }` envelope (code `0` = success) if present, otherwise uses the raw JSON (which is what the backend returns). In dev, `vite.config.js` proxies `/super-api` to the backend on `localhost:3001`, so run both servers.

### Mock API wiring (legacy, unused)
The frontend no longer needs mocks: the backend serves the same data. `vite-plugin-mock` is still enabled with an empty `frontend/mock/`, and `frontend/MockApis.js` plus `frontend/data/` are leftovers (the seed data in `backend/seed/` was copied from `frontend/data/`) and can be removed.

### Backend
- Storage is one SQLite file. Schema = ordered migrations in `src/db/schema.js` (version kept in `PRAGMA user_version`; append new entries, never edit shipped ones). Tables: `stores` → `floors` → `plan_items` (grid units, `rotation` 0/1, `type_id` → `floor_item_types`), and `categories` (self-parent) + `items` (`category_id`, `plan_item_id` = where the item is; NULL = not placed yet). Foreign keys are ON per connection; deleting a plan item/category un-places/un-categorises its items rather than deleting them.
- `src/db/connection.js` opens + migrates the DB and has `tx()` (manual BEGIN/COMMIT, not re-entrant), `updateById` (whitelisted partial UPDATE) and `deleteById`. `src/db/stores.js` and `src/db/catalog.js` are the query modules; they map DB rows to the API shape (ids as strings, `rotation` as boolean, camelCase). `catalog.searchItems` is the "where is it?" query (item/category text match, category incl. sub-categories, joined to plan item + floor).
- `src/db/seed.js` + `backend/seed/*.json`: demo data (floor item types and store 1000 copied from the old frontend mocks; a small made-up catalog). The `sqlite` plugin (`plugins/sqlite.js`) seeds automatically when the DB has no stores.
- `app.js` `buildApp({ dbFile, staticDir, seedIfEmpty, logger })` registers cors, sensible, the `sqlite` plugin (decorates `fastify.db` with a `DatabaseSync`; the API is synchronous), then: `/live` (health), public routes at `/super-api` (`GET /stores`, `/stores/:id[?floorId]` → `{ store, floors, floor, planItems }`, `/metadata/floorItemTypes`, `/categories`, `/search?q&categoryId&storeId&limit`) and admin routes at `/super-api/admin` (create/patch/delete for floors, plan-items, floor-item-types, categories, items; no auth yet). SQLite constraint errors become HTTP 409 via the error handler.
- If `STATIC_DIR` exists the built frontend is served from the same server, with an `index.html` fallback for non-API GETs (single-server deployment: `cd frontend && npm run build`, then `cd backend && npm start`).

