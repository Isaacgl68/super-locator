# Backend

Fastify 5 + SQLite via built-in `node:sqlite` (Node >= 22.13). ESM, no build step. Database details
(schema, migrations, queries, seed) are in `src/db/CLAUDE.md`.

## Commands (`cd backend`)
- `npm run dev`: `node --watch src/server.js` (restarts on file changes and so runs new migrations on the dev DB)
- `npm start`
- `npm test`: `node:test` files in `test/`, each runs the whole app against an in-memory DB:
  `api.test.js` (API contract), `migrations.test.js` (each migration on old-shaped data), `static.test.js`
  (frontend serving), `chat.test.js` (AI chat against a fake OpenRouter / OpenAI), `speech.test.js` (text to speech against a fake Gemini and OpenRouter), `vectorSearch.test.js` (search by meaning against a fake OpenRouter), `shelfSearch.test.js` (the store chat using it). Tests in a file share one app and run in order.
- `npm run seed`: load demo data into an empty DB; `-- --reset` wipes all rows first (loses edits);
  `-- --chains` adds only retail sectors + chains from `seed/<lang>/chains.json` (existing ids skipped, other data kept);
  `-- --stores` does that and also adds the demo stores from `seed/<lang>/stores.json`; `-- --categories` adds sectors + chains,
  then the item categories from `seed/<lang>/categories.json` and their products from `seed/<lang>/products.json` (existing ids skipped); `-- --products` adds only those products and puts
  them in the demo floor plans' partitions that hold none.
  All of these work on the English database; add `--lang=he` for the Hebrew one (`npm run seed -- --reset --lang=he`).
- `npm run embeddings`: make the missing vectors of the seed data, in `seed/<lang>/embeddings.json` (needs `OPENROUTER_API_KEY`); `-- --reset` makes them all again.
- Env: `PORT` (default 3001), `HOST` (default 0.0.0.0), `DB_FILE` (English data, default `backend/data/super.sqlite`),
  `DB_FILE_HE` (Hebrew data, default `backend/data/super.he.sqlite`),
  `USE_VECTOR_DB` (default false; `true` = search by meaning, needs `OPENROUTER_API_KEY`), `STATIC_DIR` (default `frontend/dist`, served if it exists), AI chat: `AI_PROVIDER` (`openrouter`, the default, needs
  `OPENROUTER_API_KEY` + `SELECTED_MODEL`; `openai` needs `OPENAI_API_KEY` + `OPENAI_MODEL`),
  `OPENAI_TRACING` (default false; `true` = trace the chat to OpenAI, with either provider, needs `OPENAI_API_KEY`),
  `CHAT_RATE_PER_MINUTE` (10), `CHAT_RATE_PER_DAY` (100), `CHAT_TOTAL_PER_DAY` (1000), `CLIENT_IP_HEADER` (none; for the limits per visitor behind a proxy),
  text to speech: `SPEECH_PAID_FALLBACK` (false), `TTL_SOUND` (`off`, the default, or `false`; `on` = by a button; `full` = also by itself), `GEMINI_API_KEY`, `GEMINI_TTS_MODEL` (`gemini-3.8-flash-lite-tts`, tried first), `SPEECH_RATE_PER_MINUTE` (10), `SPEECH_RATE_PER_DAY` (100), `SPEECH_TOTAL_PER_DAY` (1000).
  Resolved in `src/config.js`. `src/server.js` loads `backend/.env` (template: `.env_example`) before that; `node --watch` doesn't
  notice changes to it, so restart.

## App (`src/app.js`)
`buildApp({ dbFiles, staticDir, seedIfEmpty, logger })` registers cors, sensible, the `sqlite` plugin
(`plugins/sqlite.js`: `dbFiles` = language → file; decorates `fastify.dbs` = language → `DatabaseSync`, synchronous API; seeds each DB that has
no stores with its language's data), then `/live` (health + `dbs`: row counts + schema version per language) and the API routes, once per language: `/super-api` = English,
`/super-api/he` = Hebrew, the same route plugins with that language's `db` as an option. Languages: `LANGS` in `src/config.js`. The error handler turns
SQLite constraint errors (incl. trigger `RAISE(ABORT)`) into HTTP 409.

## AI code (`src/ai/`)
- `agent.js`: what all chat agents share (`createChatAgent`, `askChatAgent`); `persona.js`: `speakAs` (character, slightly humorous tone with its limits, reply language); `runner.js`: the AI service and tracing.
- `storeAgent/`, `itemAgent/`: one folder per agent. `index.js` = `create...Agent` + `ask...Agent`, all that other code imports; `instructions.js` = the prompt
  and character; `tools/` = one file per tool, listed in `tools/index.js` (a new tool: add its file there, and mention it in the prompt); `results.js` = how results are
  shown to the model; `storeAgent/filter.js` = the filter's schema and check. A limit that one tool uses is in that tool's file.
  The store agent's tools are made for a database (`(db) => tool(...)`); the item agent's read the run's context.
- `speech/`: `index.js` = `createSpeech` (which model speaks, resting, on / off), `heygen.js` and `gemini.js` = a service each, `errors.js`.

## Vector search (`src/vectorSearch/`)
Search by meaning ("something for a headache"). `fastify.vectorSearch` = `{ searchPartitions, searchStores }`, or null when `USE_VECTOR_DB` isn't true or there is
no key: code that uses it must work without it. Both functions take `queries` (one request for all) and give a list for each. The chat about a store uses it, see Routes.
- No vector database (Chroma was tried: 200 MB, 20 seconds to make, no build for Alpine): the vectors are in `seed/<lang>/embeddings.json` (1.9 MB each), read by the
  first search, and compared in JS. `searchPartitions` reads one store's partitions (about 115) from SQLite, so it can't find those of another store.
- `documents.js` = the texts (a partition's floor, unit, categories, products and the items on the unit; a store's name, type, chain, address), always from the current
  data. `embeddings.js` = the service and the file: vectors by a hash of the text, one byte per number. A partition's text doesn't name the store, so stores with
  the same floor plan share the vectors (622 different texts for 8,094 partitions).
- Each search sends the query to OpenRouter, and beside it the texts that have no vector (admin edits; then kept in memory). `input_type` tells the model which is which.
- After changing the seed data, the texts in `documents.js` or the model (`resolveVectorSearch()`): `npm run embeddings` and commit the files (a test checks them).
- Model: `cohere/embed-5-pro`, for its Hebrew. Of 40 made-up shopper searches a right shelf came first in 35 in Hebrew and 36 in English (December 2026);
  with `openai/text-embedding-3-small` in 11 and 36, `google/gemini-embedding-001` 36 and 38 but twice as slow.

## Routes
Request validation is JSON schema on each route (`additionalProperties: false`, but Fastify's Ajv strips unknown
fields rather than rejecting them; patch bodies need at least one field).
- Public, `/super-api` (`src/routes/public/index.js`): `GET /chains[?q&sectorId&withStores]` (with `sectorId`, `storeCount`),
  `/metadata/retailSectors[?q&withStores]` (`withStores=true` = only those that have stores: the store finder and its AI agent; the admin app lists all), `/cities[?q&sectorId&chainId]` (names of the cities that have such stores), `/stores[?q&sectorId&chainId&city]` (with `chainId`, `sectorId`, `effectiveSectorId`, `address1/2`, `city`, `provisionStatus`), `/stores/:id[?floorId]` → `{ store, floors, floor, planItems, catalog }`
  (the shape the floor editor uses; `catalog` = `{ categories, products }` in the partitions, with the categories above them), `/metadata/floorItemTypes`, `/search?q&categoryId&storeId&limit`.
  In these lists `q` = name contains, any case; a store's `sectorId` filter is on its effective sector; a chain matches a sector that is its own or one of its stores'; `city` = the whole name;
  for `/stores`, `q` = every word is in the store's name or address.
  Categories (one tree per retail sector; each has `sectorId`, `parentId`, `childCount`, `productCount`): `GET /categories[?sectorId]`
  (all, flat), `/categories/roots?sectorId` (top level), `/categories/:id/children` and `/categories/:id/products` (direct ones; 404 if no such category),
  `/categories/search?sectorId&q[&limit]` (name contains q, starts-with first; each hit has `parent` = { id, name } or null).
  `/categories/searchTree?sectorId&q[&limit]` → `{ categories, products, truncated }`: categories and products by name
  (max `limit` = 200 of each) with all the categories above them (flat, `match` = found by name).
- AI chat, `POST /super-api/chat` (`src/routes/public/chat.js`): `{ messages: [{ role: user|assistant, content }] }` →
  `{ message, filter }`; `filter` = `{ sector: { id, name }|null, chain: { id, name }|null, city|null, q|null, count }` for the store finder, or null.
  The agent is in `src/ai/storeAgent/`: OpenAI Agents SDK (`@openai/agents`; don't call the low-level `openai` client), on OpenRouter
  (Chat Completions) or OpenAI (Responses API). One agent per data language, which always replies in that language, as its character (`speakAs`: Bar Code a woman, Shimi a man; in Hebrew the user is addressed in the plural, as their gender is unknown); its tools read that database: `list_store_types`,
  `list_chains`, `list_cities`, `count_stores`, `search_stores` (by name / address), and `answer_user`, which ends the run. The answer is a tool with `toolChoice: 'required'`, not
  an `outputType`: with a JSON response format the model answered without calling the tools. Filters are checked against the
  database (`resolveFilter`); a wrong or empty one goes back to the model as an error. No conversation is stored.
  More than 25 stores (`LARGE_LIST`): the tools add `large` + `narrowBy` (unused filters with their most common options), and the prompt
  makes the agent ask the user to narrow the search; the reply still has the filter.
- AI chat about one store, `POST /super-api/stores/:id/chat` (same body; 404 unless the store is `published`) → `{ message, findings }`;
  `findings` = 0–5 of `{ type: category|product|item, id, name, above, via, planItemId (of an item), places: [{ name, floor }] }` to highlight on the
  floor plan; `places` is from the data, the message is the model's own wording (not checked).
  Its own agent, `src/ai/itemAgent/`, with the tools `search_items` (several texts at once), `list_departments`, `list_category` and
  `answer_user`. They read `src/db/storePlan.js`, opened for each request: where things are on all the store's floors, with the same rules as the
  frontend's `floorEditor/model/locate.js` (change both). A finding that isn't in the store goes back to the model as an error.
  The prompt keeps it to this store and general shopping questions. It also says what the button under a reply does in the user app (marks the place and draws the way to it):
  without that the agent told users that it has no route.
  With the vector search (`itemAgent/shelfSearch.js`): before the run, the user's last message is searched (a follow-up also together with the message before it: "how do I get there?" alone gave replies without a button) and the 5 best shelves go at the end of the prompt, with
  their categories, products and items (`shelf()` in `storePlan.js`), so that one model call can answer; `search_items` adds 3 shelves (`shelvesByMeaning`) for a text that
  no name has (several things in a message, follow-ups). It never fails the chat: after 2 seconds or an error it goes on without it. Off = nothing of it in the prompt or the tools.
  The rules for looking things up differ with and without these shelves (`instructions.js`): with "look up everything with the tools" beside them the model searched
  again half of the time. Don't call them "closest": the model told users a checkout was close to them.
  Measured with `deepseek/deepseek-v4.1-flash-1214` (January 2027, 47 questions in each language, without → with): right answers 91 and 91 of 94 (86 → 91 before the prompt said what the button does), model calls 2.3 → 1.2, input
  tokens 6,600 → 4,500, but slower: 2.2 → 3.0 s on average (0.4 s for the search, and more thinking). It is better at places without products: "where do I pay".
- Both chats (`src/routes/public/chat.js`):
  Limits: 10 messages, 300 characters per user message, earlier replies shortened to 4000, 8 model calls per reply (`MAX_TURNS`).
  No token limit on replies; only the prompt keeps them short (1–3 sentences).
  503 = no key/model, 502 = the AI service failed or no answer; a client that leaves aborts the request. No auth yet.
  Rate limits (429 + `Retry-After`; `src/plugins/chatLimits.js`, `@fastify/rate-limit`): per IP a minute and a day, and a total a day,
  shared by both chats and both languages, in memory. Behind a reverse proxy all visitors have its IP: `CLIENT_IP_HEADER` names the header with theirs
  (Render: `cf-connecting-ip`, which Cloudflare sets and refuses from visitors; not `x-forwarded-for`, which they can fake). An IPv6 /64 counts as one visitor.
  The tests use a fake model, so after changing the prompt or tools also try real questions.
- Text to speech, `POST /super-api/speech` (`src/routes/public/speech.js`, `src/ai/speech/`): `{ text (max 2000), gender: female|male }` → raw samples
  (`audio/l16;rate=...`), streamed as they are made, by the first model that can: HeyGen Voice Turbo free on OpenRouter (`OPENROUTER_API_KEY`), Gemini's (Interactions API), HeyGen paid (only with
  `SPEECH_PAID_FALLBACK=true`). All plain `fetch`. Voices: `VOICES` in each service's file. When a model is over its quota, fails or gives no sound in 5 seconds, the next one speaks and
  it rests (Google's `Retry-After`, else a minute). Its own limits, like the chat's.
  `GET /super-api/speech` → `{ mode: off|on|full }` = `TTL_SOUND`, but `off` without a key or when neither service accepts its key (checked once, by the first call;
  a network failure is checked again). 503 = off, 429 = our limit or the services' quotas (then without `Retry-After`), 502 = they failed.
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
