# One image, one server: the backend serves the API and the built frontend on port 3001.
# Run from the repo root (the build needs both projects; Dockerfile.dockerignore picks what is sent):
#   docker build -f docker/Dockerfile -t super-fe .
#   docker run --rm -p 8080:3001 super-fe
# Settings (AI keys...) are passed when it runs, never copied in: see docker/README.md.

# The same Alpine for all the stages: the last one takes the node program from the first
ARG ALPINE=3.25
FROM node:24-alpine${ALPINE} AS node

# --- The frontend's static files, without source maps (they are most of dist, and hold the source code)
FROM node AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build -- --sourcemap false

# --- The backend with its production dependencies, and the databases made from the seed data
FROM node AS backend
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
# Type declarations, TypeScript sources and source maps never run: about half of node_modules
RUN npm ci --omit=dev --no-audit --no-fund \
  && find node_modules -type f \( -name '*.map' -o -name '*.ts' -o -name '*.mts' -o -name '*.cts' \) -delete
COPY backend/ ./
RUN npm run seed && npm run seed -- --lang=he

# --- What runs: plain Alpine with only the node program, no npm or yarn
FROM alpine:${ALPINE}
# libstdc++: node needs it. tini: node as PID 1 ignores SIGTERM, so `docker stop` would wait 10 seconds and kill it
RUN apk add --no-cache libstdc++ tini \
  && addgroup -g 1000 node && adduser -u 1000 -G node -D node
COPY --from=node /usr/local/bin/node /usr/local/bin/node
ENV NODE_ENV=production
WORKDIR /app/backend
# The node user owns the data folder too: SQLite writes its -wal and -shm files there
COPY --from=backend --chown=node:node /app/backend ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT:-3001}/live" || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "src/server.js"]
