# Technology Stack & Rationale

## 1. Selected Stack

| Layer | Technology | Version Target | Why Selected |
| :--- | :--- | :--- | :--- |
| **Runtime & Monorepo** | Node.js + pnpm workspaces | Node 22 LTS, pnpm 9+ | Fast workspace linking, strict dependency isolation, single language across frontend, backend, worker, and scheduling engine. |
| **Language** | TypeScript (`strict: true`) | 5.x | Compile-time guarantees across complex scheduling intervals, provenance types, and API contracts. |
| **Frontend** | Next.js (App Router) + React + Tailwind CSS | Next 15, React 19, Tailwind 4 | Desktop-first responsive web app, clean routing for the 7 core screens, fast styling aligned to design tokens. |
| **Backend API** | Fastify + Zod | Fastify 5, Zod 3 | High-performance, minimal boilerplate, first-class TypeScript schema validation and plugin encapsulation. |
| **Database** | PostgreSQL + Drizzle ORM | Postgres 16, Drizzle | Strong relational integrity, JSONB for flexible provenance/metadata, lightweight type-safe SQL migrations. |
| **Queue & Worker** | Redis + BullMQ | Redis 7, BullMQ 5 | Reliable scheduled `.ics` feed polling, retries with backoff, and decoupled diff/notification processing. |
| **Auth & Crypto** | Argon2 (`@node-rs/argon2`) + signed HTTP-only session cookies + AES-256-GCM | — | Industry-standard password hashing; AES-256-GCM encrypts stored personal `.ics` feed URLs at rest. |
| **Calendar & Time** | `ical.js` + `rrule` + `luxon` | — | Full RFC 5545 parsing, `RRULE`/`EXDATE` expansion, and IANA `Europe/Helsinki` DST-safe datetime math. |
| **Testing** | Vitest + Playwright | — | Fast unit/integration tests for the scheduling engine and API; containerised browser E2E verification. |
| **Containerisation** | Docker + Docker Compose | Compose v2 | 100% containerised dev, test, lint, migration, and production workflows. |

## 2. Explicit Non-Dependencies (MVP)
- **No external LLM / AI APIs:** Confirmed requirement for MVP. All conflict analysis, severity scoring, and compromise recommendations are 100% deterministic TypeScript.
- **No native host runtimes:** Every command runs inside Docker containers.

## 3. Alternatives Considered & Rejected
- **Python (FastAPI) backend + TypeScript frontend:** Rejected because duplicating scheduling/scenario types across Python and TypeScript would slow down interactive scenario comparison and increase maintenance drift for AI agents.
- **SQLite:** Rejected because multi-user accounts + concurrent background feed polling from `apps/worker` benefit from PostgreSQL's transactional concurrency and relational constraints.
- **Next.js API routes only (no separate API/worker):** Rejected because long-running scheduled `.ics` feed polling and clean separation of backend vs. frontend concerns require dedicated `api` and `worker` containers.
