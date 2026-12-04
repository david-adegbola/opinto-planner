# Project Status — Opinto Planner (Finnish Higher Education Course Planner)

- **Last Updated:** 2026-12-04
- **Current Phase:** Phase 6 Complete — National Finnish Higher Education Platform (All 35 Universities & UAS) Fully Verified Inside Docker

## Completed
- **Phase 0–5 (MVP Complete):** Specification suite, Docker-first environment, GitHub Actions CI/CD, Mobbin + Pinterest research, approved Figma Design System & 12-screen Desktop/Mobile prototype (ADR-007), pnpm monorepo, Drizzle PostgreSQL schema & demo seed, 100% deterministic `packages/scheduling-engine`, Fastify + Argon2id + HTTP-only cookie REST API, BullMQ sync worker, Next.js App Router frontend, containerised Playwright E2E, security/a11y hardening, and production multi-stage Docker builds.
- **Phase 6 (National Finnish Higher Education Expansion — ADR-008):**
  - Researched all **35 core Finnish HEIs** (13 Research Universities + 22 UAS / *Ammattikorkeakoulut*) plus RIPA / Opin.fi / FITech in `docs/FINLAND_HEI_RESEARCH.md`.
  - Built `FINNISH_INSTITUTIONS` registry & national Finnish city/metro travel-time matrix (`packages/domain/src/institutions.ts`, `finland-travel.ts`).
  - Applied non-breaking DB migration `0001_finnish_institutions.sql` adding `home_institution_id` and per-course/feed `institution_id` for cross-institutional (RIPA / Opin.fi) study.
  - Built modular institution adapters (`PeppiLukkarikoneAdapter`, `SisuCalendarAdapter`, `TimeEditAdapter`, `MoodleIcsAdapter`, `GenericIcsAdapter`) + `detectInstitutionFromUrl` / `resolveAdapter` in `packages/uef-connectors`.
  - Added `GET /api/institutions`, `GET /api/institutions/:id`, `PATCH /api/auth/profile`, and cross-institutional course/feed support in `apps/api` & `apps/worker`.
  - Upgraded `apps/web` to **Opinto Planner** with searchable 35-institution picker (`InstitutionPicker`), dynamic platform-specific `.ics` guides (`Lukkarikone` / `Sisu Calendar` / `TimeEdit`), and `Cross-Study` badges on courses.

## Verification Summary (All Passing Inside Docker)
- `make typecheck` — **PASS** (7/7 packages)
- `make lint` — **PASS** (7/7 packages, 0 errors/warnings)
- `make test` — **PASS** (**34/34** Vitest tests: `domain` 6, `scheduling-engine` 11, `uef-connectors` 10, `api` 6, `worker` 1)
- `make test-e2e` — **PASS** (**6/6** containerised Playwright E2E tests)
- `docker build --target api / worker / web` — **PASS** (all 3 production images)
