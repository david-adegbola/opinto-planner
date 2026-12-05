# Development Tasks — UEF Intelligent Course Planner

## Phase 0: Project Bootstrap & Documentation
- [x] Research UEF ecosystem (Peppi, Opas, Lukkarikone, Moodle, EXAM, campuses, SuFoBe + Data Science)
- [x] Create `/docs` specification suite (`PRODUCT.md`, `REQUIREMENTS.md`, `USER_FLOWS.md`, `FEATURES.md`, `UEF_RESEARCH.md`, `ARCHITECTURE.md`, `TECH_STACK.md`, `DATABASE.md`, `INTEGRATIONS.md`, `SECURITY.md`, `DESIGN_BRIEF.md`, `SCREENS.md`, `IMPLEMENTATION_PLAN.md`, `TASKS.md`, `TESTING.md`, `DEPLOYMENT.md`, `DECISIONS.md`, `STATUS.md`)
- [x] Create permanent AI agent instructions (`AGENTS.md`, `CLAUDE.md`)
- [x] Create Docker-first development environment files (`compose.yaml`, `Makefile`, `.env.example`, `.dockerignore`, `.gitignore`)
- [x] Configure Git workflow, `CONTRIBUTING.md`, production `Dockerfile`, PR template, and GitHub Actions CI/CD (`.github/workflows/ci.yml`, `.github/workflows/deploy.yml`)

## Phase 1: UI/UX Exploration & Figma Prototype (ADR-007)
- [x] Explore Mobbin references (dashboards, calendars, conflict/alert flows, comparison cards)
- [x] Explore Pinterest references (Gen-Z lifestyle apps, bento planners, warm expressive UI palettes)
- [x] Document visual exploration & design direction in `docs/DESIGN_RESEARCH.md`
- [x] Create Figma file (`UEF Intelligent Course Planner — Prototype & Design System`) and build design system tokens (Light/Dark modes, CSS `var()` syntax), text/effect styles & core components
- [x] Prototype all 7 core screens + auth/onboarding + key states (Desktop `1440px` & Mobile `390px`) in Figma
- [x] Conduct design review and obtain user approval
- [x] Produce `docs/DESIGN_SYSTEM.md` and `docs/DESIGN_IMPLEMENTATION.md` handoff specs

## Phase 2: Monorepo Scaffold, Database & Scheduling Engine
- [x] Scaffold pnpm workspaces + Dockerfiles (`web`, `api`, `worker`) and verify `make up`
- [x] Implement `packages/domain` types, Zod schemas, provenance & severity enums
- [x] Implement `packages/db` Drizzle schema, initial migration, and UEF SuFoBe + Data Science demo seed
- [x] Implement `packages/scheduling-engine` (overlap detection, travel-time checks, severity, compromises, scenario diff, workload)
- [x] Write and verify Vitest test suite covering all 8 required UEF scheduling scenarios

## Phase 3: Backend API, Auth & UEF Ingestion Worker
- [x] Implement multi-user auth (register, login, logout, session middleware, Argon2id)
- [x] Implement REST endpoints for semesters, courses, teaching groups, sessions, conflicts, scenarios, notifications
- [x] Implement `packages/uef-connectors` (Lukkarikone/Moodle `.ics` parser, `Europe/Helsinki` RRULE/EXDATE, deduplication, UEF buildings, SSRF guard, AES-256-GCM encryption)
- [x] Implement `apps/worker` BullMQ scheduled feed polling, change diffing, and notification creation
- [x] Run containerised API & worker integration tests

## Phase 4: Approved Frontend Implementation
- [x] Implement approved design tokens, typography, and reusable components in `apps/web`
- [x] Implement Auth & Onboarding screens
- [x] Implement Dashboard & My Courses screens
- [x] Implement Timetable (Weekly/Monthly/Semester) screen
- [x] Implement Conflict Centre & Scenario Planner screens
- [x] Implement Semester Planner & Settings/Integrations screens
- [x] Verify mobile responsiveness & provenance/demo badges across all screens

## Phase 5: Verification, QA Review & Hardening
- [x] Run containerised Playwright E2E test suite
- [x] Perform reviewer-mode security, accessibility, and design-parity audit
- [x] Verify production Docker builds and update `docs/STATUS.md`

## Phase 6: National Finnish Higher Education Expansion (ADR-008)
- [x] Research all 35 Finnish Universities (13) & UAS (22) systems (Sisu, Peppi/Lukkarikone, TimeEdit, Moodle, RIPA/Opin.fi) in `docs/FINLAND_HEI_RESEARCH.md`
- [x] Build 35-institution registry & national Finnish city/metro travel-time engine in `packages/domain`
- [x] Add `0001_finnish_institutions.sql` migration in `packages/db` (`home_institution_id`, per-course `institution_id` for RIPA cross-study)
- [x] Implement modular connector adapters (`PeppiLukkarikoneAdapter`, `SisuCalendarAdapter`, `TimeEditAdapter`, `MoodleIcsAdapter`, `GenericIcsAdapter`) + URL auto-detection in `packages/uef-connectors`
- [x] Add `GET /api/institutions`, `PATCH /api/auth/profile`, and cross-institutional course/feed support in `apps/api` & `apps/worker`
- [x] Rebrand `apps/web` to **Opinto Planner** with searchable 35-institution picker, dynamic `.ics` guides, and `Cross-Study` badges + Playwright E2E test

## Phase 7: Complete Auth Lifecycle, Admin Dashboard, Legal Pages & GDPR Cookie Consent
- [x] Add `0002_auth_admin_gdpr.sql` migration (`role`, `account_status`, `email_verified_at`, `last_login_at`, `auth_tokens`, `audit_logs`, `platform_announcements`, `consent_records`) + dev admin seed (`admin@opinto.fi`)
- [x] Implement email verification, non-enumerating password reset, password change, active session revocation, GDPR Art. 15/20 JSON export, GDPR Art. 17 account deletion, and GDPR Art. 7 consent APIs
- [x] Implement RBAC-protected Admin API & 4-tab `/admin` dashboard (Overview & Analytics, Users & Registrations, Content Management, Platform Monitoring & Audit Log)
- [x] Implement comprehensive EU GDPR + Finnish law pages (`/legal/privacy`, `/legal/terms`, `/legal/cookies`)
- [x] Implement zero-dark-pattern GDPR Cookie Consent banner & Preferences modal (`CookieConsent.tsx`) + Playwright E2E Test #7 & production Docker verification
- [x] Harden demo/admin provisioning, disable demo endpoints in production, pin SSRF-validated DNS addresses, validate deployment image tags, and refresh Playwright locators
