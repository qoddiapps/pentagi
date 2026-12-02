# Deployment

## What runs on AppJet

The image built from `Dockerfile` serves the **PentAGI web UI** — the production
Vite build of `frontend/` — from a small Node static server (`server.mjs`) on
port `3000`, with SPA fallback so client routes resolve to `index.html`.

## Why the backend is not in this image

`backend/cmd/pentagi` cannot run in a single hosted container:

- It calls `docker.NewDockerClient(...)` at startup, which performs
  `cli.Info(ctx)` and `logrus.Fatal`s if no Docker daemon answers. PentAGI runs
  every agent/tool execution as a Docker worker container.
- It requires PostgreSQL with the `pgvector` extension and applies the
  migrations in `backend/migrations` before serving.
- `docker-compose.yml` additionally provisions pgvector, a scraper, and
  (optionally) Ollama/Langfuse/observability services on the same host.

AppJet hosting is one unprivileged container per app, so there is no Docker
daemon, no nested containers and no Postgres sidecar. The deployed UI therefore
loads and renders, but API calls (auth, GraphQL, `/api/v1`) have no backend to
answer them.

## Running the full stack yourself

On a host with Docker (2+ GB RAM recommended):

```bash
cp .env.example .env
# edit .env: set at least one LLM provider key
docker compose up -d
```

Useful variables from `.env.example`:

| Variable | Purpose |
| --- | --- |
| `OPEN_AI_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` | at least one LLM provider |
| `LLM_SERVER_URL` | self-hosted OpenAI-compatible endpoint |
| `SERVER_PORT` | backend port (default `8443`, TLS) |
| `COOKIE_SIGNING_SALT` | session cookie signing salt |

Then open `https://localhost:8443`. TLS certificates are generated on first
start.

## Building locally

```bash
# UI
cd frontend
PNPM_MANAGE_PACKAGE_MANAGER_VERSIONS=false pnpm install --frozen-lockfile
./node_modules/.bin/tsc -b && ./node_modules/.bin/vite build   # -> frontend/dist

# Backend
cd ../backend
GOCACHE=/tmp/gocache go build -o /tmp/pentagi-server ./cmd/pentagi
```

The Go module requires Go `1.26.5`; `GOTOOLCHAIN=auto` downloads it. Node is
pinned to the latest patched 24 LTS in `frontend/.nvmrc`.
