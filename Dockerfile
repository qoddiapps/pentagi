# PentAGI web UI (static build of frontend/) served on port 3000.
#
# The PentAGI backend (backend/cmd/pentagi) is intentionally NOT part of this
# image: it fatals at startup without a reachable Docker daemon
# (docker.NewDockerClient -> cli.Info) and it requires PostgreSQL with pgvector.
# Run the full stack with docker compose (see DEPLOYMENT.md).

FROM node:24-alpine AS build
RUN apk upgrade --no-cache
ENV PNPM_MANAGE_PACKAGE_MANAGER_VERSIONS=false
WORKDIR /app
RUN npm i -g pnpm@10.33.3
# pnpm-workspace.yaml carries the project's overrides; without it the frozen
# install aborts with ERR_PNPM_LOCKFILE_CONFIG_MISMATCH.
COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend/ ./
RUN ./node_modules/.bin/tsc -b && ./node_modules/.bin/vite build

FROM node:24-alpine
# The date keys the build cache so this layer installs today's OS fixes; AppJet keeps it current on deploy.
RUN echo "os-refresh 2026-12-02" && apk upgrade --no-cache
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY server.mjs ./
ENV PORT=3000
ENV HOME=/home/appjet
EXPOSE 3000
RUN mkdir -p /home/appjet && chown -R 10001:10001 /app /home/appjet
USER 10001:10001
CMD ["node", "server.mjs"]
