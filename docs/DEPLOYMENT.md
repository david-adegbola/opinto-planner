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
- **Database Migrations:** Always run additive, backwards-compatible Drizzle SQL migrations before switching traffic to new containers; back up PostgreSQL before destructive schema changes.
- **Health Checks & Verification:** Post-deployment health checks verify `api` (`/health`) and `web` availability before marking a release successful.
- **Rollback Strategy:** Re-run `.github/workflows/deploy.yml` via `workflow_dispatch` with `image_tag` set to the last known good `sha-<commit>` tag (and restore DB snapshot only if a migration was non-backwards-compatible).
- **Secrets Management:** Store all staging/production secrets (`DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `FEED_ENCRYPTION_KEY`) exclusively in GitHub Environment Secrets / host secret manager—never in Git.
