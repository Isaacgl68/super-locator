# Super FE

Demo app for finding where an item is on a visual store floor plan. End users search for an item or category and see its location on the floor map. Admins edit floor plans, items and categories. There is no login yet.

- `frontend/` — React 18, Vite, Fluent UI v9, MobX
- `backend/` — Fastify 5 + SQLite (`node:sqlite`, needs Node >= 22.13)

## Quick start (dev)

From the repo root:

```sh
node scripts/dev.mjs
```

This starts both servers with prefixed, colour-coded output:

| Server   | URL                     | Notes                                      |
|----------|-------------------------|--------------------------------------------|
| backend  | http://localhost:3001   | seeds demo data into an empty DB on start  |
| frontend | http://localhost:5173   | Vite proxies `/super-api` to the backend   |

The script installs missing `node_modules` on first run. Ctrl+C stops both servers, and if one of them exits the other is stopped too.

To run them separately, use `npm run dev` inside `backend/` and `frontend/`.

## Single-server deployment

```sh
cd frontend && npm run build
cd ../backend && npm start
```

The backend serves `frontend/dist` (override with `STATIC_DIR`) alongside the API.

## Docker

One container with one server (backend + built frontend) and the demo data. With Docker Desktop running, from the repo root:

```sh
docker compose -f docker/compose.yaml up -d --build
```

Then open http://localhost:8080 (user app) or http://localhost:8080/admin/ (admin app).
Settings, stopping and starting, resetting the data and common problems: [docker/README.md](docker/README.md).

## Backend configuration

| Env var      | Default                    |
|--------------|----------------------------|
| `PORT`       | `3001`                     |
| `HOST`       | `0.0.0.0`                  |
| `DB_FILE`    | `backend/data/super.sqlite`|
| `STATIC_DIR` | `frontend/dist`            |

The user app's AI chat needs `OPENROUTER_API_KEY` and `SELECTED_MODEL` (an [OpenRouter](https://openrouter.ai/models) model id):
copy `backend/.env_example` to `backend/.env`, fill them in and restart the backend.
To use OpenAI instead, set `AI_PROVIDER=openai`, `OPENAI_API_KEY` and `OPENAI_MODEL`.
The chat is limited to 10 messages a minute and 100 a day per visitor (IP address), 1000 a day in total: `CHAT_RATE_PER_MINUTE`,
`CHAT_RATE_PER_DAY`, `CHAT_TOTAL_PER_DAY`. Behind a reverse proxy, set `CLIENT_IP_HEADER` to the header with the
visitor's address (`cf-connecting-ip` on Render), or all visitors count as one.
To debug the chat, set `OPENAI_TRACING=true` and `OPENAI_API_KEY`: its runs, including the conversations, are then sent to
[OpenAI's traces page](https://platform.openai.com/traces). Off by default.

Search by meaning is off unless `USE_VECTOR_DB=true` (needs `OPENROUTER_API_KEY`); the AI chat about a store then uses it to find shelves that fit what the user wrote. Its vectors are in git:
after changing the seed data run `npm run embeddings` and commit `backend/seed/<lang>/embeddings.json`.

Other backend commands (in `backend/`): `npm test`, `npm run seed`, `npm run seed -- --reset`.
