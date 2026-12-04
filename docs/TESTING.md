# Testing Strategy & Acceptance Criteria

## 1. Execution Rule
**All tests, type checks, and linters run exclusively inside Docker containers** via `Makefile` commands (`make test`, `make test-e2e`, `make lint`, `make typecheck`).

## 2. Test Layers
1. **Unit Tests (Vitest — `packages/scheduling-engine`, `packages/uef-connectors`):**
   - Pure, fast, deterministic tests with zero external network or database calls.
   - Must cover `Europe/Helsinki` DST transitions (March & October), `RRULE` expansion, `EXDATE` cancellations, deduplication, and UEF campus/building travel checks.
2. **Integration Tests (Vitest — `apps/api`, `apps/worker`, `packages/db`):**
   - Run against an ephemeral containerised PostgreSQL + Redis instance.
   - Verify multi-user tenant isolation, auth cookies, SSRF rejection on malicious feed URLs, ICS feed diffing, and notification creation.
3. **End-to-End Tests (Playwright — containerised):**
   - Full browser verification of user registration, demo data loading, conflict inspection, teaching-group swap, scenario comparison, and mobile responsive layout.

## 3. Mandatory UEF Scheduling Test Scenarios
Every release must pass automated tests for all 8 required scenarios:

| # | Scenario | Expected Engine Behaviour |
| :-: | :--- | :--- |
| 1 | **Major + Minor combination** (SuFoBe + Data Science) | Correctly computes ECTS split, period allocation, and cross-school timetable without false positives. |
| 2 | **Complete overlap** (two sessions identical window) | Flags `complete` overlap, exact overlap minutes, recurrence frequency, and `High`/`Critical` severity. |
| 3 | **Partial overlap** (e.g., 30-min overlap at boundary) | Flags `partial` overlap, exact overlapping interval, and classifies `Moderate`/`Low` appropriately. |
| 4 | **Multiple teaching groups** (e.g., Python Exercise Groups 1, 2, 3) | Evaluates alternative groups in the same `component_slot` and recommends the conflict-free group with 0 missed sessions. |
| 5 | **Exam conflicting with a lecture** | Classifies as `Critical` severity regardless of duration; never suggests skipping the exam automatically. |
| 6 | **Timetable change creating a new conflict** | Feed diff detects moved session, creates `session_rescheduled` + `new_conflict` notifications, and updates Conflict Centre. |
| 7 | **Incomplete timetable information** | Handles courses with 0 sessions or unknown attendance/recording policies gracefully; flags missing data without fabricating assumptions. |
| 8 | **Student changing selected courses / scenarios** | Recomputes conflicts, ECTS, and peak weekly hours deterministically; baseline vs. scenario diff reflects exact changes. |
