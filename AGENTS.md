# AGENTS.md — Universal AI Agent Instructions

## 1. What This Application Does
**UEF Intelligent Course Planner** is a multi-user academic scheduling and decision-support web application for University of Eastern Finland (UEF) students combining major and minor courses (e.g., *Sustainable Forest Bioeconomy (SuFoBe)* + *Data Science*). It ingests UEF timetables (Lukkarikone/Moodle `.ics` feeds + manual entry), runs a **100% deterministic** session-level conflict detection and compromise engine, compares scheduling scenarios side-by-side, tracks semester ECTS/workload, and monitors feeds for schedule changes.

## 2. Mandatory Reading Before Making Changes
Before modifying code or architecture, read:
1. `docs/STATUS.md` — Current project state and blockers.
2. `docs/ARCHITECTURE.md` & `docs/TECH_STACK.md` — Module boundaries and stack.
3. `docs/TASKS.md` & `docs/IMPLEMENTATION_PLAN.md` — Active phase and tasks.
4. `docs/DECISIONS.md` — Architectural Decision Records (do not reverse without approval).
5. `docs/DESIGN_BRIEF.md`, `docs/DESIGN_SYSTEM.md`, `docs/DESIGN_IMPLEMENTATION.md` — Before touching `apps/web`.

Never assume a task is complete just because a checkbox is ticked—verify the actual code and tests.

## 3. Repository Layout
- `docs/` — Product, technical, UEF research, design, and planning specs.
- `apps/web/` — Next.js (App Router) + React + Tailwind CSS frontend (UI only; no direct DB access).
- `apps/api/` — Fastify + Zod REST API & multi-user cookie-session auth.
- `apps/worker/` — BullMQ background worker for `.ics` feed polling, diffing, and notifications.
- `packages/domain/` — Shared TypeScript types, Zod schemas, provenance & severity enums.
- `packages/scheduling-engine/` — Pure, deterministic overlap, travel-time, severity, compromise, scenario, and workload engine (zero DB, network, or LLM dependencies).
- `packages/uef-connectors/` — `UniversityDataProvider` interface, Lukkarikone/Moodle `.ics` parser, `Europe/Helsinki` RRULE/EXDATE expansion, UEF building/campus registry.
- `packages/db/` — Drizzle ORM PostgreSQL schema, SQL migrations, and realistic SuFoBe + Data Science demo seed.

## 4. Non-Negotiable Engineering Rules
1. **Docker-Only Execution:** ALL services, databases, workers, builds, migrations, linters, and tests MUST run inside Docker containers via `compose.yaml` and `Makefile`. Never require or rely on host-installed Node.js, pnpm, PostgreSQL, or Redis.
2. **Design-First UI:** **Doop Design** (`doop.design`) is the UI/UX source of truth. Do not design or invent UI screens directly in `apps/web` before the prototype is approved. Implement approved tokens and screens faithfully.
3. **Zero External AI API Dependency (MVP):** Do not add LLM/OpenAI/Gemini SDK calls to the scheduling or recommendation engine. All conflict analysis and compromises must remain deterministic and unit-tested.
4. **Data Integrity & Provenance:** Every course, session, and policy flag (`attendance`, `recordings`, `remote`) must preserve its `source_type` and `last_synced_at`. Never fabricate attendance rules, recordings, or alternative groups. Always badge demonstration data clearly.
5. **Timezone Discipline:** All schedule logic operates in `Europe/Helsinki` (IANA) with proper EET/EEST DST handling. Store UTC `timestamptz` in PostgreSQL.
6. **Security:**
   - Scope every DB query to the authenticated `user_id`.
   - Hash passwords with Argon2id; encrypt stored `.ics` feed URLs with AES-256-GCM; never return raw feed tokens in API responses.
   - Enforce HTTPS-only + SSRF IP-range blocking on all outbound `.ics` fetches.
   - Never scrape authenticated UEF Peppi/Moodle pages or request UEF SSO passwords.

## 5. Verification & Documentation Updates
- Run `make typecheck`, `make lint`, and `make test` inside Docker before marking any task complete.
- Never conceal failing tests or incomplete work.
- After completing any milestone or architectural change, update `docs/TASKS.md`, `docs/STATUS.md`, and `docs/DECISIONS.md` (if an ADR was added/changed).

## 6. Git, CI/CD & Regression Protection
- Follow `CONTRIBUTING.md`: use `feature/*`, `fix/*`, `refactor/*`, or `docs/*` branches and **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `ci:`, `chore:`).
- Never commit secrets, `.env` files, or unverified/broken code. Never force-push, rewrite shared history, or discard user changes without explicit approval.
- **Bug fixes:** Always reproduce the bug, add a regression test first, fix the root cause, and run the full test suite inside Docker before committing.
- **CI accountability:** Treat `.github/workflows/ci.yml` as an objective gate—never bypass failing checks or disable tests to force a green pipeline. Update `docs/DEPLOYMENT.md` whenever CI/CD changes.
- **Production releases:** Always go through `Staging → Acceptance → Production` with explicit approval; never report a deployment successful without verifying health checks.
