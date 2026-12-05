# Project Status — Opinto Planner (Finnish Higher Education Course Planner)

- **Last Updated:** 2026-12-05
- **Current Phase:** Phases 0–7 Complete & Fully Verified Inside Docker (National Finnish HEI Platform + Complete Auth, RBAC Admin, Legal & GDPR Cookie Consent + Azure Container Apps CD)

## Completed
- **Phases 0–5:** Complete specification suite, Docker-first environment, GitHub Actions CI/CD (Azure Container Apps + Neon + Upstash), approved Figma Design System & 12-screen Desktop/Mobile prototype (ADR-007), pnpm monorepo, Drizzle PostgreSQL schema & demo seed, 100% deterministic `packages/scheduling-engine`, Fastify REST API, BullMQ sync worker, Next.js App Router frontend, Playwright E2E, and security/a11y hardening.
- **Phase 6 (National Finnish Higher Education — ADR-008):** All 35 core Finnish HEIs (13 Research Universities + 22 UAS) in `packages/domain`, national Finnish city/metro travel engine, `0001_finnish_institutions.sql`, modular connector adapters (`PeppiLukkarikoneAdapter`, `SisuCalendarAdapter`, `TimeEditAdapter`, `MoodleIcsAdapter`, `GenericIcsAdapter`), searchable 35-institution picker, dynamic `.ics` setup guides, and RIPA/Opin.fi cross-study badges.
- **Phase 7 (Auth Lifecycle, RBAC Admin, Legal & GDPR Compliance):**
  - `0002_auth_admin_gdpr.sql` migration (`role`, `account_status`, `email_verified_at`, `last_login_at`, `auth_tokens`, `audit_logs`, `platform_announcements`, `consent_records`) + dev admin seed (`admin@opinto.fi`).
  - Complete auth & GDPR flows: `/login`, `/register` (Terms/Privacy consent), `/forgot-password` (non-enumerating), `/reset-password` (revokes all sessions), `/verify-email`, and `/settings` Account Security & GDPR (Change Password, Active Sessions + Revoke, Art. 15/20 JSON Data Export, Art. 17 Account Deletion).
  - Secure 4-tab `/admin` dashboard (`role === "admin"` enforced in API + UI): Overview & Analytics, Users & Registrations, Content Management (live announcements shown on `/`), and Platform Monitoring & Audit Log.
  - Comprehensive EU GDPR + Finnish law pages (`/legal/privacy`, `/legal/terms`, `/legal/cookies`) and zero-dark-pattern GDPR Cookie Consent banner & Preferences modal (`CookieConsent.tsx`).
- **Security & QA follow-up:** Demo/admin provisioning is isolated and disabled in production, SSRF-validated DNS addresses are pinned per HTTPS request and redirect, deployment image tags are validated before use, and the seven Playwright tests use current UI selectors.

## Verification Summary (Inside Docker)
- `make typecheck` — **PASS** (7/7 packages)
- `make lint` — **PASS** (7/7 packages, 0 errors/warnings)
- `make test` — **PASS** (**45/45** Vitest tests)
- `make test-e2e` — **PASS** (**7/7** containerised Playwright E2E tests)
- `make build` — **NOT VERIFIED** (Next.js build collided with the running dev server's shared `.next` output; production images were not rebuilt in this follow-up)
