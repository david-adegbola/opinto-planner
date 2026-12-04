# Feature Inventory & Scope — UEF Intelligent Course Planner

## MVP Scope (Phases 0–5)

| Area | Feature | Priority | Notes |
| :--- | :--- | :--- | :--- |
| **Auth** | Multi-user email/password registration, login, logout, profile settings | Must | HTTP-only cookie sessions, Argon2id |
| **Courses** | Full CRUD for courses, implementations, and multiple teaching groups | Must | Major/Minor/Elective tags, ECTS, periods |
| **Courses** | Provenance badges (`UEF Verified`, `ICS Import`, `Manual`, `Unverified`) | Must | Tracked per course, session, and policy flag |
| **Courses** | Realistic UEF Demo Data (SuFoBe Major + Data Science Minor) | Must | One-click load/reset, clearly marked as Demo |
| **Timetable** | Consolidated Weekly, Monthly, and Semester calendar views | Must | `Europe/Helsinki`, filters, conflict overlays |
| **Conflicts** | Session-level overlap detection (complete, partial, multi-way, exam, group) | Must | Pure deterministic engine |
| **Conflicts** | Campus & building transition warnings (Joensuu ↔ Kuopio, tight switches) | Must | Configurable travel-time table |
| **Conflicts** | Severity classification (`Critical`, `High`, `Moderate`, `Low`) | Must | Transparent rule explanations |
| **Intelligence** | Deterministic compromise & recommendation engine | Must | Zero external AI API dependency |
| **Scenarios** | Multi-scenario creation, side-by-side comparison, diff, and activation | Must | Compare ECTS, conflicts, peak hours |
| **Semester** | Period timeline (P1–P4), ECTS tracker, weekly workload spike chart | Must | Highlights demanding weeks & exam clusters |
| **Integrations** | Lukkarikone & Moodle `.ics` URL subscription + `.ics` file upload | Must | RFC 5545 + RRULE/EXDATE + deduplication |
| **Monitoring** | Scheduled background `.ics` polling, diffing, and in-app notifications | Must | Detects reschedules, cancellations, room changes, new conflicts |

## Post-MVP / Future Scope (Explicitly Deferred)
- **Official Peppi Open Data API Integration:** Plug into `packages/uef-connectors` once institutional API keys are obtained from UEF IT (`peppituki@uef.fi`).
- **Additional Finnish Peppi Universities:** University of Vaasa, University of Lapland, JAMK, Metropolia via the `UniversityDataProvider` adapter interface.
- **Optional AI Course Description Parser:** Opt-in LLM helper to extract suggested metadata from pasted Peppi study guide text (always flagged as `AI Suggestion` / unverified).
- **Email / Web Push Notifications:** Extending in-app notifications to external delivery channels.
- **Export Resolved Schedule to `.ics`:** Generating a clean outbound `.ics` feed of the student's chosen active scenario.
