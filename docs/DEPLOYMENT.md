# Docker-First Development, CI/CD & Deployment Guide

## 1. Absolute Rule
All services, databases, workers, builds, migrations, linters, and tests run **exclusively inside Docker containers**. Do not install Node.js, pnpm, PostgreSQL, or Redis natively on the host machine.

## 2. Container Architecture (`compose.yaml` & `Dockerfile`)
- **Development (`docker/Dockerfile.dev` + `compose.yaml`):**
  - `postgres`: PostgreSQL 16 Alpine, persistent named volume `pg_data`, healthcheck via `pg_isready`.
  - `redis`: Redis 7 Alpine, persistent named volume `redis_data`, healthcheck via `redis-cli ping`.
  - `api`: Fastify API server (Node 22 Alpine), port `4000`, depends on healthy `postgres` & `redis`.
  - `worker`: BullMQ background `.ics` feed poller & notification worker (Node 22 Alpine).
  - `web`: Next.js frontend (Node 22 Alpine), port `3000`, communicates with `api`.
  - `playwright` (profile `e2e`): Containerised browser runner for E2E tests.
- **Production (`Dockerfile` — multi-stage targets `api`, `worker`, `web`):**
  - Runs as non-root `node` user with `TZ=Europe/Helsinki`.
  - Includes container `HEALTHCHECK` definitions for `api` (`/health`) and `web` (`/`).

## 3. Local Environment Setup
1. Copy `.env.example` to `.env`:
   ```sh
   cp .env.example .env
   ```
2. Generate strong local secrets (`SESSION_SECRET`, `FEED_ENCRYPTION_KEY` — 32-byte hex).
3. Start the full stack:
   ```sh
   make up
   ```

## 4. Standard Docker Command Interface (`Makefile`)
- `make up` — Start all development containers (builds if needed).
- `make down` — Stop containers (preserves volumes).
- `make logs` — Tail logs across all services.
- `make migrate` — Run Drizzle SQL migrations inside the `api` container.
- `make seed` — Seed realistic UEF SuFoBe + Data Science demonstration data inside Docker.
- `make test` — Run Vitest unit & integration suites inside Docker.
- `make test-e2e` — Run containerised Playwright E2E suite.
- `make lint` — Run ESLint & Prettier checks inside Docker.
- `make typecheck` — Run TypeScript `tsc --noEmit` across all workspaces inside Docker.
- `make build` — Verify production builds for `web`, `api`, and `worker` inside Docker.
- `make shell-api` / `make shell-web` — Open an interactive shell inside a container.

## 5. Automated CI Pipeline (`.github/workflows/ci.yml`)
Every push (`main`, `feature/**`, `fix/**`, `refactor/**`, `docs/**`) and Pull Request to `main` triggers GitHub Actions:
1. **Repo & Config Validation:** Rejects committed `.env` files, validates `compose.yaml`, and enforces Conventional Commit PR titles.
2. **Containerised Verification (`docker-ci`):** Builds `docker/Dockerfile.dev` and runs all project checks inside Docker containers (never host runtimes):
   - Lockfile integrity (`pnpm install --frozen-lockfile`)
   - Formatting (`format:check`), linting (`lint`), static type checking (`typecheck`)
   - Database migration validation against live containerised PostgreSQL 16
   - Unit & integration tests (`pnpm -r test`)
   - Dependency vulnerability scan (`pnpm audit --audit-level=high`)
   - Multi-stage production Docker image builds (`api`, `worker`, `web`)

## 6. Continuous Delivery Pipeline (`.github/workflows/deploy.yml`)
Deployment follows: **Development → CI Verification → Staging → Acceptance → Production**.

- **Immutable Tagging:** Production images for `api`, `worker`, and `web` are published to GHCR tagged with `sha-<7-char-commit-sha>` (never mutable `:latest` in production).
- **Staging Environment:** Automatically deploys verified `main` builds to the `staging` GitHub Environment and verifies `STAGING_API_HEALTH_URL`.
- **Production Environment (Manual Approval Required):** Triggered via `workflow_dispatch` (`target_environment: production`) and gated by GitHub Environment `production` required reviewers. Never deploys unverified code.
- **Safe Image Promotion:** The optional `image_tag` input accepts only `sha-` followed by 7–40 lowercase hexadecimal characters. Workflow inputs and environment values are passed through environment variables rather than interpolated into shell scripts.
- **Demo/Admin Isolation:** Production disables demo login/reset endpoints and both demo/admin seed functions. The local seed command creates demo data and a separate local administrator; it never grants admin role to an existing account.
- **Database Migrations:** Always run additive, backwards-compatible Drizzle SQL migrations before switching traffic to new containers; back up PostgreSQL before destructive schema changes.
- **Health Checks & Verification:** Post-deployment health checks verify `api` (`/health`) and `web` availability before marking a release successful.
- **Rollback Strategy:** Re-run `.github/workflows/deploy.yml` via `workflow_dispatch` with `image_tag` set to the last known good `sha-<commit>` tag (and restore DB snapshot only if a migration was non-backwards-compatible).
- **Secrets Management:** Store all staging/production secrets (`DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `FEED_ENCRYPTION_KEY`) exclusively in GitHub Environment Secrets / host secret manager—never in Git.

## 7. Hosting Setup Guide: Azure Container Apps + Neon + Upstash (~€0/mo on Azure for Students)

This is the recommended low-cost production setup for Finland (~15 ms latency from `swedencentral`, zero VM maintenance, automatic HTTPS, and comfortably within the \$100/year **Azure for Students** credit).

### Step 1: Create Free Managed Postgres (Neon) & Redis (Upstash)
1. **PostgreSQL 16 (Neon — `neon.tech`):** Create a project in EU (`eu-central-1` / Frankfurt), create two branches (`staging` and `production`), and copy each pooled connection string (`postgresql://...?sslmode=require`) as `DATABASE_URL`.
2. **Redis 7 (Upstash — `upstash.com`):** Create a regional Redis database in EU (`eu-central-1` or `eu-north-1`) and copy the TLS URL (`rediss://default:<password>@<host>:6379`) as `REDIS_URL`.

### Step 2: Generate Production Secrets
```sh
openssl rand -hex 32   # Use as SESSION_SECRET
openssl rand -hex 32   # Use as FEED_ENCRYPTION_KEY (exact 64-char hex = 32 bytes for AES-256-GCM)
```

### Step 3: One-Time Azure Container Apps Provisioning (`swedencentral`)
Install Azure CLI locally (or open Azure Cloud Shell at `shell.azure.com`) and run:
```sh
az login
az group create --name opinto-rg --location swedencentral
az containerapp env create --name opinto-env --resource-group opinto-rg --location swedencentral

# Replace <OWNER>/<REPO> with your lowercase GitHub repo (e.g. davidade/course-planner)
# and <TAG> with your first published sha-<commit> tag after pushing to GitHub.
REGISTRY="ghcr.io/<OWNER>/<REPO>"

# 1. API Container App (internal ingress inside the Container Apps environment + external HTTPS for healthcheck)
az containerapp create \
  --name opinto-api-prod \
  --resource-group opinto-rg \
  --environment opinto-env \
  --image "${REGISTRY}-api:<TAG>" \
  --target-port 4000 \
  --ingress external \
  --min-replicas 1 --max-replicas 2 \
  --cpu 0.25 --memory 0.5Gi \
  --secrets database-url="<NEON_DATABASE_URL>" redis-url="<UPSTASH_REDIS_URL>" session-secret="<SESSION_SECRET>" feed-key="<FEED_ENCRYPTION_KEY>" \
  --env-vars NODE_ENV=production TZ=Europe/Helsinki API_PORT=4000 COOKIE_SECURE=true \
    DATABASE_URL=secretref:database-url REDIS_URL=secretref:redis-url \
    SESSION_SECRET=secretref:session-secret FEED_ENCRYPTION_KEY=secretref:feed-key

# 2. BullMQ Worker Container App (no HTTP ingress; 1 replica for scheduled .ics feed polling)
az containerapp create \
  --name opinto-worker-prod \
  --resource-group opinto-rg \
  --environment opinto-env \
  --image "${REGISTRY}-worker:<TAG>" \
  --min-replicas 1 --max-replicas 1 \
  --cpu 0.25 --memory 0.5Gi \
  --secrets database-url="<NEON_DATABASE_URL>" redis-url="<UPSTASH_REDIS_URL>" feed-key="<FEED_ENCRYPTION_KEY>" \
  --env-vars NODE_ENV=production TZ=Europe/Helsinki \
    DATABASE_URL=secretref:database-url REDIS_URL=secretref:redis-url FEED_ENCRYPTION_KEY=secretref:feed-key

# 3. Web Container App (Next.js frontend proxying /api/* to the API Container App FQDN)
API_FQDN=$(az containerapp show --name opinto-api-prod --resource-group opinto-rg --query properties.configuration.ingress.fqdn -o tsv)
az containerapp create \
  --name opinto-web-prod \
  --resource-group opinto-rg \
  --environment opinto-env \
  --image "${REGISTRY}-web:<TAG>" \
  --target-port 3000 \
  --ingress external \
  --min-replicas 1 --max-replicas 3 \
  --cpu 0.5 --memory 1.0Gi \
  --env-vars NODE_ENV=production TZ=Europe/Helsinki API_INTERNAL_URL="https://${API_FQDN}"
```
*(If your GitHub repository is private, also set `--registry-server ghcr.io --registry-username <GH_USER> --registry-password <GH_PAT_READ_PACKAGES>` on each `az containerapp create`.)*

### Step 4: Connect GitHub Actions (`staging` & `production` Environments)
1. Create a scoped Azure Service Principal for GitHub Actions:
   ```sh
   SUB_ID=$(az account show --query id -o tsv)
   az ad sp create-for-rbac --name "opinto-github-deploy" --role contributor \
     --scopes "/subscriptions/${SUB_ID}/resourceGroups/opinto-rg" --sdk-auth
   ```
2. In GitHub → **Settings → Environments**, create `staging` and `production` (add yourself as a **Required Reviewer** on `production`) and configure:
   - **Secrets:** `AZURE_CREDENTIALS` (JSON output above), `DATABASE_URL` (Neon connection string for that environment)
   - **Variables:** `AZURE_RESOURCE_GROUP` (`opinto-rg`), `AZURE_API_APP_NAME`, `AZURE_WORKER_APP_NAME`, `AZURE_WEB_APP_NAME`, `STAGING_APP_URL` / `PRODUCTION_APP_URL`, `STAGING_API_HEALTH_URL` / `PRODUCTION_API_HEALTH_URL` (`https://<api-fqdn>/health`)
3. Push to `main` to build images & auto-deploy **Staging**; run **Actions → Deploy → Run workflow (`production`)** to promote a verified build to **Production**!
