# Project Status — UEF Intelligent Course Planner

- **Last Updated:** 2026-12-04
- **Current Phase:** Phases 0–4 Complete & Verified Inside Docker → Ready for Phase 5 (Playwright E2E, Security/A11y Audit & Production Build Verification)

## Completed
- **Phase 0:** UEF ecosystem research, 18+ specification docs, `AGENTS.md` / `CLAUDE.md`, Docker-first dev environment (`compose.yaml`, `Makefile`), Git workflow, and GitHub Actions CI/CD.
- **Phase 1 (Approved):** Mobbin + Pinterest research (`docs/DESIGN_RESEARCH.md`), approved Figma Design System & 12-screen Desktop/Mobile prototype (`https://www.figma.com/design/u5aZKwSuHxuovuLHkngcii`, ADR-007), `better-ui` visual polish pass, `docs/DESIGN_SYSTEM.md`, and `docs/DESIGN_IMPLEMENTATION.md`.
- **Phase 2:** pnpm monorepo scaffold, `packages/domain`, `packages/db` (11-table Drizzle schema, `0000_initial.sql`, idempotent UEF SuFoBe + Data Science demo seed), and 100% deterministic `packages/scheduling-engine` (all 8 mandatory UEF scenarios tested).
- **Phase 3:**
  - `packages/uef-connectors`: RFC 5545 `.ics` parser (`ical.js` + `luxon`) with `Europe/Helsinki` EET/EEST RRULE/EXDATE expansion, UEF Joensuu/Kuopio room extraction, HTTPS-only SSRF guard, AES-256-GCM URL encryption & masking (`6/6` tests passing).
  - `apps/api`: Fastify + Zod REST API with `@node-rs/argon2` + HTTP-only cookie sessions, strict `user_id` scoping, demo login/reset, live deterministic evaluation, and masked feed responses (`4/4` integration tests passing).
  - `apps/worker`: BullMQ `feed-sync` worker + repeatable polling scheduler with `diffTimetableChange` notifications (`1/1` integration test passing).
- **Phase 4:**
  - `apps/web`: Next.js App Router + React + Tailwind CSS implementing the approved Figma design system (`Fraunces` + `Plus Jakarta Sans` + `JetBrains Mono`, Light & Dark modes, Deep Pine sidebar + mobile floating pill nav) across all 10 routes (`/login`, `/register`, `/onboarding`, `/`, `/courses`, `/timetable`, `/conflicts`, `/scenarios`, `/semester`, `/settings`).
- **Full Monorepo Docker Verification (All Passing):**
  - `make typecheck` (7/7 packages) — PASS
  - `make lint` (7/7 packages) — PASS
  - `make test` (`25/25` Vitest tests across `domain`, `scheduling-engine`, `uef-connectors`, `api`, `worker`) — PASS
  - `apps/web` production build (`13/13` routes) — PASS
  - `docker compose up -d` — All 5 containers (`postgres`, `redis`, `api`, `worker`, `web`) healthy & running (`http://localhost:3000` & `http://localhost:4000`).

## Recommended Next Action
- **Phase 5:** Run containerised Playwright E2E tests, perform security/accessibility/design-parity audit, and verify multi-stage production Docker builds (`Dockerfile`).
