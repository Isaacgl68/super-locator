# Running Super FE in Docker

One container with one server: the backend, serving the API and the built frontend. The English and Hebrew databases
are made from `backend/seed` when the image is built.

Run all the commands from the **repo root**, not from this folder.

## First time

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and start it. Node isn't needed.
2. Optional, for the AI chat: copy `backend/.env_example` to `backend/.env` and fill in the keys
   (see "Backend configuration" in the [main README](../README.md)). Without the file everything else works.
3. Build and start:

   ```sh
   docker compose -f docker/compose.yaml up -d --build
   ```

4. Open http://localhost:8080 (user app) or http://localhost:8080/admin/ (admin app).

## Day to day

| To do this | Run |
|---|---|
| Stop, keeping everything | `docker compose -f docker/compose.yaml stop` |
| Start again | `docker compose -f docker/compose.yaml start` |
| Apply a change to the code or to `backend/.env` | `docker compose -f docker/compose.yaml up -d --build` |
| See the server's log (Ctrl+C to leave) | `docker compose -f docker/compose.yaml logs -f` |
| See if it runs and is healthy | `docker compose -f docker/compose.yaml ps` |
| Start over with new seed data (**deletes the admin app's edits**) | `docker compose -f docker/compose.yaml down -v`, then `up -d --build` as above |

The container also comes back by itself when Docker restarts, unless you stopped it.

## What is kept

- **Settings** come from `backend/.env` and are never copied into the image. `start` and `restart` don't read the file again; `up` does.
- **The admin app's edits** are in the `super-fe-data` volume. They stay when the container is stopped or the image is rebuilt,
  so changed seed data shows only after starting over.

## What is in the image

Plain Alpine with the `node` program (no npm), the backend with its production dependencies, the frontend's `dist` and the seeded databases.
To keep it small, type declarations and source maps are deleted from `node_modules`, and the frontend is built without source maps:
for debugging in the browser use the dev server.

## Problems

- **"port is already allocated"** or **"ports are not available"**: something else uses port 8080. Stop it, or
  change the first number of `'8080:3001'` in `compose.yaml` and open that port instead.
- **"failed to connect to the docker API"**: Docker Desktop isn't running, or is still starting.
- **An old version shows**: check the port. 8080 is Docker; 3001 is the dev backend, which serves the last local `frontend/dist`.
  For Docker, run `up -d --build` after each code change.
- **The AI chat doesn't answer**: check the keys in `backend/.env`, run `up -d --build` again, and look at the log.
