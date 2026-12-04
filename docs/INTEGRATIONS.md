# External Integrations — UEF Data Sources

## 1. Pluggable Provider Interface
All university data sources implement a clean contract in `packages/uef-connectors`:
- `UniversityDataProvider`: normalises external feeds/files into `NormalizedCourseInput` and `NormalizedSessionInput` with explicit provenance tags (`uef_verified`, `ics_import`, `manual`).
- UEF is the first-class implementation (`uef`), with room to add other Finnish Peppi universities later.

## 2. Active MVP Integrations

### A. UEF Lukkarikone `.ics` Subscription Feed (`provider: uef_lukkarikone`)
- **How students connect:** Copy personal iCal URL from `lukkarit.uef.fi` → Calendar Admin (*Lukujärjestysten hallinta*) → paste into **Settings & Integrations**.
- **Parsing & Normalisation:**
  - Parses `VEVENT` entries via `ical.js`.
  - Expands `RRULE` and honours `EXDATE` / `RECURRENCE-ID` overrides in `Europe/Helsinki`.
  - Extracts UEF course codes (numeric/alphanumeric patterns in `SUMMARY` or `DESCRIPTION`) and maps room/building strings in `LOCATION` (e.g., `Borealis B100`, `Metria M101`, `Carelia C2`, `Snellmania SN200`, `Zoom/Online`) to UEF campus & building identifiers.
  - Infers activity type (`lecture`, `lab`, `seminar`, `exam`) from Finnish/English keywords (`luento`/`lecture`, `harjoitus`/`exercise`, `labra`/`lab`, `seminaari`/`seminar`, `tentti`/`exam`) while keeping provenance transparent.
- **Deduplication & Diffing:**
  - Stable key: `(feed_id, external_uid, recurrence_instance_start)`.
  - Compares `content_hash` (title, start, end, location, status) on each poll to emit precise `session_rescheduled`, `session_cancelled`, `location_changed`, and `new_conflict` notifications.

### B. UEF Moodle / eLearn `.ics` Feed (`provider: uef_moodle`)
- **How students connect:** Copy personal calendar export URL from `elearn.uef.fi` → Calendar → Export calendar.
- **Normalisation:** Maps Moodle events primarily to `deadline` or `exam` activity types so assignment due dates and online quizzes appear alongside lectures in the Semester Workload & Timetable views.

### C. Manual `.ics` File Upload & Structured Entry
- Allows students to upload `.ics` snapshots exported from Lukkarikone, Moodle, or EXAM, or enter courses and alternative teaching groups manually before official Peppi registration opens.

## 3. Future Integration (Post-MVP Stub)
- **UEF Peppi Open Data REST API (`UefPeppiApiProvider`):** Prepared as a stub adapter targeting Peppi's standardized `/opendata/realization/v1/search` and `/opendata/reservation/v1/search` endpoints. Requires official institutional API credentials from UEF IT (`peppituki@uef.fi`). Never scrapes authenticated Peppi pages.
