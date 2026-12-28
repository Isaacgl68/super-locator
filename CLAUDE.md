# CLAUDE.md

Guidance for Claude Code in this repository. This root file is always loaded; more detailed
`CLAUDE.md` files sit next to the code they describe and load when you work there (see the map below).

## Project purpose
A UI to find where an item is on a store's visual floor plan. Two kinds of user, each with its own app:
- **End user**: searches for an item or category and sees the floor map with the item's location.
- **Admin**: edits stores' floor plans, the items/categories, chains, etc.

First stage is a demo: no login (just separate end user and admin entry points) and a limited list of items/categories.

## Repository layout
Two independent npm projects (no root package.json, no workspaces); run npm commands inside each:
- `frontend/`: React 18 + Vite 7, Fluent UI v9, MobX, Konva (floor plan canvas), React Three Fiber (3D floor map), Sass.
- `backend/`: Fastify 5 + SQLite via built-in `node:sqlite` (Node >= 22.13, no native build). ESM, no build step.
- `scripts/dev.mjs`: dev runner for both servers.
- `docker/`: the image of the single-server deployment, with the databases seeded at build. Build from the repo root:
  `docker build -f docker/Dockerfile -t super-fe .` (`Dockerfile.dockerignore` lists what is sent: add new top-level folders the build needs).
  `docker/compose.yaml` builds and runs it with `backend/.env` and a volume for the databases, on port 8080 (3001 is the dev backend).

Dev runs two servers (Vite proxies `/super-api` to the backend). For simple deployment the backend also serves
the built frontend from the same server (`cd frontend && npm run build`, then `cd backend && npm start`).

Only the backend has tests (`node:test`); the frontend has no test runner (use lint + build + a browser check).

## Running
`node scripts/dev.mjs` from the repo root starts the backend (`:3001`) and the Vite dev server together with
prefixed output, installs missing `node_modules` first; Ctrl+C (or either server exiting) stops both.
URLs: `/` = end user app, `/admin/` = admin app. Per-project commands are in each project's `CLAUDE.md`.

## Cross-cutting conventions
- Two data languages, each with its own SQLite file and seed folder: English (`/super-api`) and Hebrew (the same API under
  `/super-api/he`). The flags in the header switch. The user app's own texts follow the language
  (i18next, `frontend/src/i18n/`; Hebrew = right to left), the admin app's are always English. Seeds have the same ids and
  structure in both languages: change both sets together (a test compares them).
- API under `/super-api` (public, read-only) and `/super-api/admin` (editing, no auth yet). JSON in the API
  shape: ids as strings, camelCase fields. The frontend and backend must agree on it; backend tests pin it.
- Domain: chain (retail chain, UUID id, has a retail sector = its main store type) → store (chain optional;
  sector inherited from the chain unless the store sets its own; address) → floors →
  plan items (shelves, fridges... on the grid) ← items (what is sold, placed on a plan item) + categories
  (a tree of categories / sub-categories per retail sector, even where sectors have similar ones) ← products
  (brand products like Nutella, under a sub-category; not tied to a store).

## Where the details are
| File | Covers |
|---|---|
| `frontend/CLAUDE.md` | frontend commands, entry points (user/admin apps), modules, `shared/`, styling, API client, lint quirks |
| `frontend/src/state/CLAUDE.md` | global MobX root store + per-module sub-stores: shape, conventions, what stays local React state |
| `frontend/src/modules/floorEditor/CLAUDE.md` | floor plan editor: MobX store, Konva canvas, zoom/pan, grid, mini map, plan item geometry, saving |
| `frontend/src/modules/chains/CLAUDE.md` | chains page: table or cards, filters/sort, add/edit/delete dialogs |
| `frontend/src/modules/stores/CLAUDE.md` | stores page: table grouped by chain or cards, filters/sort, add/edit/delete dialogs, type inheritance in the UI |
| `frontend/src/modules/categories/CLAUDE.md` | categories page: one store type at a time, tree loaded level by level (sub-categories, products), table or cards, server search, dialogs |
| `frontend/src/modules/storeFinder/CLAUDE.md` | user app: find stores by type, chain, city (server-filtered selects), name or address |
| `frontend/src/modules/floorPlan/CLAUDE.md` | user app: read-only floor plan of a published store, tree drop-down to find a category / product, highlight |
| `frontend/src/modules/floorPlan3d/CLAUDE.md` | user app: the 3D view of that floor plan: scene, furniture builders, camera, quality levels |
| `frontend/src/modules/walk/CLAUDE.md` | user app: the yellow figure (where the user is) and the dotted way to what was found, in 2D and 3D |
| `frontend/src/modules/game/CLAUDE.md` | user app: the mini game: a shopping list in a random store, driving the cart in first person against the clock |
| `frontend/src/modules/chat/CLAUDE.md` | user app: the two floating AI chats (find stores, find things in a store), limits, stop / retry, buttons under a reply |
| `backend/CLAUDE.md` | backend commands/env, app setup, routes, static serving, tests |
| `backend/src/db/CLAUDE.md` | SQLite schema + migrations, query modules, seed data |

Keep these files current when you change what they describe, and put new details in the file closest to the code.
