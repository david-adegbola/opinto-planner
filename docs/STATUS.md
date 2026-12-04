# Project Status — UEF Intelligent Course Planner

- **Last Updated:** 2026-12-04
- **Current Phase:** MVP Complete (Phases 0–5 Fully Implemented, Audited & Verified Inside Docker)

## Completed
- **Phase 0:** UEF ecosystem research, specification docs, `AGENTS.md` / `CLAUDE.md`, Docker-first dev environment (`compose.yaml`, `Makefile`), Git workflow, and GitHub Actions CI/CD.
- **Phase 1 (Approved):** Mobbin + Pinterest research (`docs/DESIGN_RESEARCH.md`), approved Figma Design System & 12-screen Desktop/Mobile prototype (`https://www.figma.com/design/u5aZKwSuHxuovuLHkngcii`, ADR-007), `better-ui` visual polish pass, `docs/DESIGN_SYSTEM.md`, and `docs/DESIGN_IMPLEMENTATION.md`.
- **Phase 2:** pnpm monorepo scaffold, `packages/domain`, `packages/db` (11-table Drizzle schema, `0000_initial.sql`, idempotent UEF SuFoBe + Data Science demo seed), and 100% deterministic `packages/scheduling-engine` (all 8 mandatory UEF scenarios tested).
- **Phase 3:** `packages/uef-connectors` (RFC 5545 `.ics` parser with `Europe/Helsinki` EET/EEST DST RRULE/EXDATE, UEF room extraction, HTTPS-only SSRF guard, AES-256-GCM encryption & masking), `apps/api` (Fastify + Zod + Argon2id + HTTP-only cookie sessions + tenant-scoped REST endpoints), and `apps/worker` (BullMQ feed-sync polling & diff notifications).
- **Phase 4:** `apps/web` (Next.js App Router + React + Tailwind CSS matching approved Figma design system across all 10 routes, Light & Dark modes, desktop Deep Pine rail + mobile floating pill bottom nav).
- **Phase 5 (Verification, QA & Hardening):**
  - Containerised Playwright E2E test suite (`apps/web/e2e/planner.spec.ts`, `make test-e2e`) — **5/5 passing** across Desktop (`1440×900`) and Mobile (`390×844`) with zero `pageerror` or hydration errors.
  - Security & accessibility audit: verified zero XSS sinks, SSRF + AES-256-GCM + masked feed URLs + `httpOnly`/`sameSite: lax` cookies, `<html lang="en">`, and `<main>` landmarks on every route.
  - Production multi-stage Docker builds (`Dockerfile` targets `api`, `worker`, `web`) — all 3 verified passing (fixed `next/font/google` Docker build timeout by loading Google Fonts via `<link>` + CSS variables).

## Verification Summary (All Passing Inside Docker)
- `make typecheck` — **PASS** (7/7 packages, including `apps/web/e2e`)
- `make lint` — **PASS** (7/7 packages, 0 errors/warnings)
- `make test` — **PASS** (**25/25** Vitest unit & integration tests)
- `make test-e2e` — **PASS** (**5/5** containerised Playwright E2E tests)
- `docker build --target api / worker / web` — **PASS** (all 3 production images)
