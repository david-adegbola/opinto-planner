# Implementation Plan — UEF Intelligent Course Planner

## Phase 0: Project Bootstrap & Documentation (Current)
- **Objectives:** Establish spec-driven `/docs`, permanent `AGENTS.md` & `CLAUDE.md`, and the 100% Dockerised development foundation (`compose.yaml`, `Makefile`, `.env.example`, `.dockerignore`).
- **Definition of Done:** All core docs authored, `AGENTS.md` in place, Docker Compose structure ready.

## Phase 1: UI/UX Exploration & Doop Design Prototype
- **Objectives:**
  - Phase A: Broad visual & UX research across **Mobbin** and **Pinterest** for a **Gen-Z lifestyle academic app** aesthetic; document findings in `docs/DESIGN_RESEARCH.md`.
  - Phase B–C: Build the full design system and all 7 core screens (+ auth, onboarding, empty/loading/error/modal states, desktop & mobile) in **Doop Design**.
  - Phase D–E: Review, refine, obtain user approval, and write `docs/DESIGN_SYSTEM.md` & `docs/DESIGN_IMPLEMENTATION.md`.
- **Gate:** **Do NOT write frontend UI code until the Doop Design prototype is approved.**

## Phase 2: Monorepo Scaffold, Database & Deterministic Scheduling Engine
- **Objectives:**
  - Initialise pnpm TypeScript monorepo (`apps/web`, `apps/api`, `apps/worker`, `packages/domain`, `packages/scheduling-engine`, `packages/uef-connectors`, `packages/db`) running inside Docker.
  - Implement PostgreSQL schema + Drizzle migrations + realistic SuFoBe + Data Science demo seed.
  - Build `packages/scheduling-engine` (session expansion, overlap detection, campus/building travel checks, severity classification, compromise generator, scenario comparator, workload analyser).
- **Acceptance Criteria:** All 8 required test scenarios pass in containerised Vitest with ≥ 90% branch coverage on the scheduling engine.

## Phase 3: Backend API, Multi-User Auth & UEF Ingestion Worker
- **Objectives:**
  - Implement multi-user auth (Argon2id + HTTP-only cookie sessions) and full REST API in `apps/api`.
  - Build `packages/uef-connectors` (Lukkarikone & Moodle `.ics` parser, `Europe/Helsinki` RRULE/EXDATE expansion, UEF building/campus matcher, deduplication, SSRF-guarded fetcher, AES-256-GCM URL encryption).
  - Build `apps/worker` (BullMQ scheduled polling, diff detection, automatic conflict re-check, notification generation).
- **Acceptance Criteria:** API integration tests and worker sync/diff tests pass inside Docker.

## Phase 4: Approved Frontend Implementation
- **Objectives:**
  - Implement design tokens and shared UI primitives matching the approved Doop Design prototype.
  - Build Auth/Onboarding + all 7 screens wired to `apps/api` with provenance badges and Demo Data mode.
- **Acceptance Criteria:** Visual parity with approved Doop Design prototype across desktop & mobile; all interactive flows work end-to-end.

## Phase 5: E2E Verification, QA Review & Hardening
- **Objectives:**
  - Containerised Playwright E2E tests covering major+minor conflicts, teaching-group swaps, scenario comparison, ICS import, and feed change notifications.
  - Reviewer-mode audit: security, accessibility (WCAG 2.1 AA), performance, Docker production build verification, and final documentation update.
