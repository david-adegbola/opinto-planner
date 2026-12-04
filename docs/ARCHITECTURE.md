# System Architecture — UEF Intelligent Course Planner

## 1. High-Level Overview
The application is a **containerised TypeScript monorepo** separated into three runtime services (`web`, `api`, `worker`), two infrastructure services (`postgres`, `redis`), and four shared internal packages (`domain`, `scheduling-engine`, `uef-connectors`, `db`).

```mermaid
flowchart LR
    Browser["Student Browser (Desktop & Mobile)"] --> Web["apps/web (Next.js App Router)"]
    Web -->|"REST JSON + HTTP-only Cookie"| API["apps/api (Fastify)"]
    API --> Engine["packages/scheduling-engine (Pure Deterministic TS)"]
    API --> DB["PostgreSQL 16 (Drizzle ORM)"]
    API --> Redis["Redis 7 (BullMQ Queue)"]
    Worker["apps/worker (BullMQ Consumer)"] --> Redis
    Worker --> Connectors["packages/uef-connectors (ICS & UEF Normaliser)"]
    Worker --> Engine
    Worker --> DB
    Connectors -->|"HTTPS GET (SSRF-guarded)"| Lukkari["UEF Lukkarikone / Moodle ICS Feeds"]
```

## 2. Package & Service Responsibilities

| Module | Responsibility | Forbidden Dependencies |
| :--- | :--- | :--- |
| `packages/domain` | Shared TypeScript types, Zod schemas, provenance enums, severity enums, UEF period/campus constants. | No DB, no HTTP, no React. |
| `packages/scheduling-engine` | Deterministic overlap detection, travel-time checks, severity classification, compromise/recommendation generator, scenario diffing & comparison, weekly workload analysis. | No DB, no network, no LLM/AI calls, no React. |
| `packages/uef-connectors` | `UniversityDataProvider` interface, RFC 5545 `.ics` parser & normaliser, `Europe/Helsinki` recurrence expansion, deduplication hashing, UEF campus/building registry (Joensuu & Kuopio), future Peppi adapter stub. | No DB, no React. |
| `packages/db` | Drizzle ORM PostgreSQL schema, SQL migrations, typed query helpers, realistic SuFoBe + Data Science demo seed script. | No React, no HTTP server. |
| `apps/api` | Multi-user authentication (Argon2id + cookie sessions), CRUD endpoints for semesters/courses/groups/sessions/scenarios/feeds/notifications, synchronous conflict evaluation, job enqueueing. | No UI components. |
| `apps/worker` | Scheduled & on-demand `.ics` feed polling via BullMQ, event diffing (added/rescheduled/cancelled/room-changed), automatic conflict re-evaluation, notification creation. | No UI components. |
| `apps/web` | Approved UI implementation (7 core screens + auth/onboarding), client state & instant scenario preview using `packages/scheduling-engine` where appropriate, provenance badges. | No direct DB access. |

## 3. Core Scheduling Engine Pipeline
1. **Expand & Normalise:** Convert recurring rules (`RRULE`) and exceptions (`EXDATE`/cancelled overrides) into concrete `SessionInstance` intervals in `Europe/Helsinki` UTC-epoch timestamps.
2. **Filter Active Selection:** Select sessions belonging to the active scenario's enrolled courses and chosen teaching groups.
3. **Sweep-Line Interval Overlap:** Sort sessions by `startAt` and detect all pairwise overlaps and multi-way clusters in $O(n \log n + k)$ time.
4. **Transition Check:** For consecutive non-overlapping in-person sessions on the same day, look up campus/building pair in the UEF travel matrix (Joensuu ↔ Kuopio = 150 min threshold; different Joensuu/Kuopio buildings = 15 min threshold).
5. **Group & Aggregate:** Group recurring conflicts between the same course/teaching-group pair into a unified `ConflictGroup` (tracking frequency, e.g., `6/6 weeks`, total overlap minutes, and exact session pairs).
6. **Classify Severity:** Apply deterministic rules (`Critical`, `High`, `Moderate`, `Low`) with explicit reason codes and verified-vs-assumption flags.
7. **Generate Compromises:** Test every alternative teaching group of both conflicting courses against the rest of the student's active schedule; score options by remaining conflicts and missed sessions; surface verified recording/remote options or coordinator-contact guidance.
8. **Scenario Diffing:** Evaluate two or more `Scenario` snapshots through the exact same pipeline and emit structured diffs (ECTS delta, conflict delta by severity, peak-week delta, changed sessions).
