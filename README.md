# Opinto Planner — Intelligent Academic Scheduling for Finnish Higher Education

[![Live Demo](https://img.shields.io/badge/Live-useopinto.tech-1E3F31?style=flat-square)](https://www.useopinto.tech)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-2D5BFF?style=flat-square)](https://www.typescriptlang.org/)
[![Docker-First](https://img.shields.io/badge/Execution-Docker--First-0db7ed?style=flat-square)](./compose.yaml)

**Opinto Planner** is a full-stack, university-agnostic academic scheduling and decision-support platform built for students across **all 35 Finnish Higher Education Institutions** (13 Research Universities + 22 Universities of Applied Sciences / *Ammattikorkeakoulut*).

Students combining a major, minor, or **RIPA / Opin.fi / FITech** cross-institutional courses can import live `.ics` timetable feeds (**Peppi Lukkarikone**, **Funidata Sisu**, **TimeEdit**, **Moodle**), run a **100% deterministic** session-level conflict and campus travel-time engine, compare what-if scheduling scenarios side-by-side, and monitor timetable changes automatically.

- **Live Production App:** [https://www.useopinto.tech](https://www.useopinto.tech) *(click **Try Live Demo** on the landing screen for an instant zero-signup walkthrough)*
- **Figma Design System & Prototype:** [12-Screen Desktop & Mobile Design System](https://www.figma.com/design/u5aZKwSuHxuovuLHkngcii)

---

## Core Capabilities

- **All 35 Finnish HEIs & Modular Connectors:** Searchable registry covering all 13 Finnish Universities and 22 UAS with platform-accurate `.ics` guides and modular adapters (`PeppiLukkarikoneAdapter`, `SisuCalendarAdapter`, `TimeEditAdapter`, `MoodleIcsAdapter`, `GenericIcsAdapter`) + hostname auto-detection.
- **100% Deterministic Scheduling Engine (Zero LLM Dependency):**
  - Sweep-line $O(n \log n + k)$ pairwise & 3-way overlap detection in `Europe/Helsinki` (with EET/EEST DST handling).
  - National Finnish travel-time checks (same-campus buildings `15m`, Capital Region / intra-city cross-campus `25–40m`, inter-city rail/bus pairs like `Joensuu ↔ Kuopio 150m`, `Helsinki ↔ Tampere 120m`, `Helsinki ↔ Oulu 360m`).
  - Transparent severity scoring (`CRITICAL`, `HIGH`, `MODERATE`, `LOW`) and deterministic compromise generator simulating alternative teaching groups without ever fabricating unverified attendance or recording policies.
- **Side-by-Side Scenario Planner & Semester Workload:** Clone baseline plans, compare ECTS, conflicts by severity, peak weekly hours, free weekdays, and exact group-switch diffs before activating.
- **Background `.ics` Sync & Change Notifications:** BullMQ + Redis worker polls encrypted `.ics` feeds, diffs rescheduled/cancelled/moved sessions, and alerts students when a room or time change introduces a new conflict.
- **Production Auth, Security, GDPR & RBAC Admin:**
  - Multi-user accounts with Argon2id password hashing, SHA-256 server-side sessions (`HttpOnly`, `SameSite=Lax`, `Secure`), email verification, non-enumerating password reset (revoking all existing sessions), active session revocation, GDPR Art. 15/20 JSON export, and GDPR Art. 17 cascade deletion.
  - Outbound `.ics` fetches enforce HTTPS-only + DNS-resolved SSRF IP blocking; stored feed URLs are encrypted at rest with **AES-256-GCM** and masked in all API responses.
  - RBAC-protected 4-tab `/admin` control centre (Overview & Analytics, Users & Registrations, Content Management announcements, Platform Monitoring & Audit Log) and zero-dark-pattern GDPR cookie consent management.

---

## Engineering Process & Methodology

This project was designed and built end-to-end with production engineering discipline rather than ad-hoc prototyping:

1. **Domain & Ecosystem Research First:** Mapped all 35 Finnish Universities and UAS ([docs/FINLAND_HEI_RESEARCH.md](./docs/FINLAND_HEI_RESEARCH.md)) to verify their actual SIS (`Sisu` vs `Peppi`), timetable platforms (`Lukkarikone`, `Sisu Calendar`, `TimeEdit`), and API access realities—avoiding unverified assumptions or fragile SSO scraping.
2. **Design-First UI Workflow:** Conducted structured UI/UX exploration across Mobbin and Pinterest ([docs/DESIGN_RESEARCH.md](./docs/DESIGN_RESEARCH.md)), built a full Light/Dark variable token system and 12-screen Desktop (`1440px`) + Mobile (`390px`) prototype in **Figma** ([docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)), audited alignment/spacing/concentric radii, and locked visual approval before writing a single line of frontend code.
3. **Architecture & ADRs:** Documented system boundaries, security controls, database schema, and 8 Architectural Decision Records ([docs/DECISIONS.md](./docs/DECISIONS.md)) before implementation.
4. **Pure Core + Modular Adapters:** Isolated the scheduling engine (`packages/scheduling-engine`) as pure, deterministic TypeScript with zero database, network, or external AI dependencies so every scheduling edge case is fast (<50 ms) and unit-testable.
5. **100% Docker-First Development & Testing:** Every build, migration, lint, typecheck, Vitest suite (**38 unit & integration tests**), and containerised Playwright E2E suite (**7 end-to-end tests** across desktop & mobile) runs inside Docker containers to eliminate host runtime drift.
6. **Reproducible Multi-Stage CI/CD:** Immutable `sha-<commit>` Docker images (`api`, `worker`, `web`) published via GitHub Actions to GHCR, automated Drizzle SQL migrations before rollout, approval-gated Production releases to **Azure Container Apps (`swedencentral`)** backed by **Neon PostgreSQL (EU)**, **Upstash Redis (TLS)**, and **Cloudflare** custom-domain edge routing.

---

## Monorepo Architecture

```text
├── apps/
│   ├── web/                  # Next.js 15 App Router + React 19 + Tailwind CSS + runtime /api proxy
│   ├── api/                  # Fastify 5 + Zod REST API, Argon2id auth, GDPR & RBAC Admin routes
│   └── worker/               # BullMQ + Redis background .ics feed poller & change-diff notifier
├── packages/
│   ├── domain/               # Shared Zod schemas, 35-institution Finnish HEI registry, travel matrix
│   ├── scheduling-engine/    # Pure deterministic overlap, travel, severity, compromise & scenario engine
│   ├── uef-connectors/       # Modular Finnish .ics adapters (Peppi, Sisu, TimeEdit, Moodle) + SSRF/AES
│   └── db/                   # Drizzle ORM PostgreSQL schema, SQL migrations & idempotent demo seed
├── docs/                     # Architecture, Finnish HEI research, ADRs, design specs & deployment guide
├── Dockerfile                # Multi-stage production builds (--target api | worker | web)
├── compose.yaml              # Local Docker Compose stack (postgres, redis, api, worker, web, playwright)
└── Makefile                  # Standardised containerised dev & verification commands
```

---

## Quick Start (Local Docker Development)

**Prerequisite:** Docker Desktop (or Docker Engine + Compose). No host Node.js, pnpm, PostgreSQL, or Redis installation is required.

```sh
# 1. Clone and configure local environment
git clone https://github.com/david-adegbola/opinto-planner.git
cd opinto-planner
cp .env.example .env

# 2. Start PostgreSQL 16, Redis 7, API, Worker, and Next.js Web inside Docker
make up

# 3. Apply Drizzle SQL migrations and seed realistic demo data + dev admin
make migrate
make seed
```

- **Web App:** http://localhost:3000 *(click **Try Live Demo**, or sign into the local-only dev admin `admin@opinto.fi` / `OpintoAdmin2026!`; these demo/admin controls are disabled in production)*
- **API Health:** http://localhost:4000/health

### Verification Commands (All Inside Docker)
```sh
make typecheck   # TypeScript check across all 7 workspace packages
make lint        # ESLint across all 7 workspace packages
make test        # Vitest unit & integration tests (domain, engine, connectors, api, worker)
make test-e2e    # 7 containerised Playwright E2E tests (Desktop 1440px + Mobile 390px)
```

---

## Self-Hosting & Production Deployment

The repository ships with a multi-stage [Dockerfile](./Dockerfile) (`api`, `worker`, `web` non-root Node 22 Alpine targets with `HEALTHCHECK`s and `TZ=Europe/Helsinki`) and automated GitHub Actions workflows ([ci.yml](./.github/workflows/ci.yml), [deploy.yml](./.github/workflows/deploy.yml)).

### Required Production Environment Variables
| Variable | Service(s) | Description |
|---|---|---|
| `DATABASE_URL` | `api`, `worker`, migrations | PostgreSQL 16 connection string (e.g. Neon `?sslmode=require`) |
| `REDIS_URL` | `api`, `worker` | Native Redis TCP/TLS URL (`rediss://...` for Upstash / Redis 7 — required by BullMQ) |
| `SESSION_SECRET` | `api` | Random 64-char hex secret (`openssl rand -hex 32`) |
| `FEED_ENCRYPTION_KEY` | `api`, `worker` | Exact 64-char hex (32-byte) key for AES-256-GCM `.ics` URL encryption |
| `COOKIE_SECURE` | `api` | Set `true` behind HTTPS |
| `API_INTERNAL_URL` | `web` | Runtime upstream API URL read by `src/app/api/[...path]/route.ts` |

See **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)** for the complete step-by-step **Azure Container Apps (`swedencentral`) + Neon + Upstash** deployment guide and rollback workflow.

---

## Documentation Index
- [Architecture & Module Boundaries](./docs/ARCHITECTURE.md)
- [Finnish Higher Education (35 HEIs) Research](./docs/FINLAND_HEI_RESEARCH.md)
- [Architectural Decision Records (ADR-001 – ADR-008)](./docs/DECISIONS.md)
- [Design System & Tokens](./docs/DESIGN_SYSTEM.md)
- [Deployment & CI/CD Guide](./docs/DEPLOYMENT.md)
- [Contributing & Git Workflow](./CONTRIBUTING.md)
