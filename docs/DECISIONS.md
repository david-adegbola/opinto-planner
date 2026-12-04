# Architectural Decision Records (ADRs)

## ADR-001: TypeScript Monorepo (Next.js + Fastify + PostgreSQL + Redis/BullMQ)
- **Status:** Accepted
- **Context:** The product requires an interactive timetable/scenario UI, multi-user relational storage, periodic `.ics` background polling, and a deterministic scheduling engine shared across backend validation and client-side previews.
- **Decision:** Use a pnpm TypeScript monorepo with `apps/web` (Next.js App Router), `apps/api` (Fastify + Zod), `apps/worker` (BullMQ), PostgreSQL 16 (Drizzle ORM), and Redis 7.
- **Consequences:** Single language across the entire stack, shared domain types in `packages/domain`, and zero logic duplication for `packages/scheduling-engine`.

## ADR-002: 100% Deterministic Core with Zero External AI API Dependency (MVP)
- **Status:** Accepted (User Confirmed)
- **Context:** Conflict detection, severity classification, compromise options, and scenario comparison must be reliable, auditable, fast, and free of hallucinations or API key dependencies.
- **Decision:** Implement all scheduling, conflict analysis, and recommendation logic deterministically in `packages/scheduling-engine`. Keep provenance enums extensible for optional future AI helpers, but introduce zero LLM API dependencies in MVP.
- **Consequences:** Predictable behavior, < 50 ms evaluation latency, full unit-testability, zero runtime API cost.

## ADR-003: Multi-User Accounts with Cookie Sessions & Encrypted ICS URLs
- **Status:** Accepted (User Confirmed)
- **Context:** Multiple UEF students should be able to register and manage their own schedules safely on a hosted instance, while personal Lukkarikone/Moodle `.ics` URLs contain sensitive bearer tokens.
- **Decision:** Implement multi-user email/password auth (Argon2id + server-side PostgreSQL sessions + HTTP-only cookies) and encrypt stored `.ics` URLs with AES-256-GCM plus SSRF guards on outbound fetches.
- **Consequences:** Safe multi-tenant isolation without requiring UEF institutional SSO credentials.

## ADR-004: 3-Tier UEF Data Integration (ICS Live Feeds + Manual + Future Peppi Adapter)
- **Status:** Accepted
- **Context:** UEF Peppi's official Open Data REST API requires institutional API keys, whereas Lukkarikone and Moodle natively provide personal `.ics` subscription feeds to every UEF student.
- **Decision:** Build `packages/uef-connectors` around live `.ics` subscription feeds (Lukkarikone & Moodle), `.ics` file upload, and structured manual entry, behind a `UniversityDataProvider` interface ready for future Peppi API credentials or other Finnish universities.
- **Consequences:** Immediate real-world usability for UEF students without violating UEF access controls or scraping authenticated portals.

## ADR-005: Doop Design as UI/UX Source of Truth + Gen-Z Lifestyle Aesthetic
- **Status:** Accepted (User Confirmed)
- **Context:** UI must be prototyped and approved before frontend code is written, and should feel like a modern Gen-Z lifestyle app rather than a legacy university ERP.
- **Decision:** Explore references broadly via Mobbin and Pinterest, prototype all screens and states in **Doop Design** (`doop.design`), obtain user approval, and hand off specs before implementing `apps/web`.
- **Consequences:** Cohesive, high-craft UI with clear visual parity and realistic SuFoBe + Data Science demo data.

## ADR-006: Git Workflow, Docker-First GitHub Actions CI & Approval-Gated CD
- **Status:** Accepted
- **Context:** Multiple AI agents and human developers need a reproducible, tamper-resistant verification and release pipeline where no unverified code reaches `main` or production and all checks run inside Docker.
- **Decision:** Use lightweight Git branching (`main`, `feature/*`, `fix/*`, `refactor/*`, `docs/*`), Conventional Commits, GitHub Actions CI (`.github/workflows/ci.yml`) executing all checks inside Docker containers, multi-stage production `Dockerfile` targets tagged by commit SHA, and staged CD (`.github/workflows/deploy.yml`) with mandatory manual approval for `production`.
- **Consequences:** Objective CI accountability, repeatable Docker builds, safe rollback via immutable SHA tags, and zero host-runtime drift.
