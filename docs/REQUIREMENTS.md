# Requirements — UEF Intelligent Course Planner

## 1. Functional Requirements

### FR-1: Multi-User Accounts & Authentication
- Users can register with email and password, sign in, sign out, and manage their profile (display name, home campus: Joensuu / Kuopio, major programme, minor programme).
- All courses, timetables, ICS feed URLs, scenarios, and notifications are strictly scoped to the authenticated user.
- Passwords hashed with Argon2id; HTTP-only, `SameSite=Lax`, `Secure` (in production) session cookies.

### FR-2: Course & Teaching-Group Management
- Search and browse courses in the user's workspace and imported catalogue.
- Add courses manually or via `.ics` feed/file import.
- Tag courses by role (`Major`, `Minor`, `Elective`, `Language/General`), academic year, semester (`Autumn`, `Spring`, `Summer`), and UEF teaching period (`Period 1`–`Period 4`, `Full Semester`).
- Store ECTS credits, course code, description, assessment method, coordinator contact, campus, and optional verified flags (`attendanceRequired`, `recordingsAvailable`, `remoteAvailable`)—each with a provenance badge.
- Support multiple implementations (*toteutukset*) and multiple teaching groups (*opetusryhmät*, e.g., Lecture, Lab Group A, Lab Group B, Seminar 1/2) per course.

### FR-3: Consolidated Intelligent Timetable
- Render lectures, seminars, workshops, labs, field courses, exams, and Moodle deadlines in **Weekly**, **Monthly**, and **Semester** views.
- Filter by programme role (Major/Minor), specific course, activity type, or conflict status.
- Display course colour coding, building/room, campus, exact start/end times (`Europe/Helsinki`), activity type, and provenance indicator.
- Highlight overlapping sessions directly on the timetable grid with click-through to the Conflict Centre.

### FR-4: Deterministic Session-Level Conflict Detection
- Analyse individual session instances (after expanding recurrences and applying exceptions/cancellations), never just course date ranges.
- Detect:
  1. **Complete overlap** (100% of one session overlaps another).
  2. **Partial overlap** (minutes overlapping, exact overlap window).
  3. **Multi-way collision** (3+ sessions competing for the same slot).
  4. **Exam vs. teaching conflict** (exams overlapping lectures, labs, or another exam).
  5. **Teaching-group conflict** (selected group clashes while another group in the same course may not).
  6. **Location / Campus transition warning** (e.g., Joensuu ↔ Kuopio cross-campus gap < 150 min; Joensuu building-to-building gap < 15 min when buildings differ and neither session is online).

### FR-5: Conflict Analysis & Severity Classification
- For every conflict, report: conflicting courses, exact dates/times, overlap duration, complete vs. partial status, recurrence frequency (how many weeks/sessions affected), affected activity types, and whether alternative teaching groups exist.
- Deterministic severity classification:
  - **Critical:** Exam conflict, cross-campus impossible transition, or both activities verified compulsory with no alternative teaching group.
  - **High:** Recurring full overlap or major lab/seminar clash affecting multiple weeks.
  - **Moderate:** Partial overlap or occasional single-instance overlap, or overlap where an alternative group exists.
  - **Low:** Minor edge overlap (≤ 15 min), tight same-campus building transition, or overlap involving a verified flexible/recorded session.

### FR-6: Deterministic Compromise & Recommendation Engine
- Generate ranked, evidence-based resolution options for each conflict:
  - Switch to a conflict-free (or lower-conflict) alternative teaching group.
  - Split attendance (e.g., morning lecture of Course A + afternoon group of Course B).
  - Use verified recorded/remote access (only when explicitly marked as verified).
  - Prioritise Major or Minor course and show exact missed sessions.
  - Suggest contacting the course coordinator when no scheduling alternative exists.
- Every recommendation includes: **Reasoning**, **Benefits**, **Disadvantages**, **Academic Consequences**, and **Evidence Basis** (verified facts vs. assumptions).

### FR-7: Scenario Planner
- Create, name, and compare multiple scheduling scenarios (e.g., *Current Plan*, *Scenario A: Prioritise SuFoBe Major*, *Scenario B: Switch Data Science Lab Group*, *Scenario C: Defer Course to Period 3*).
- Side-by-side comparison of: total ECTS, conflict count by severity, weekly peak hours, and exact diff of added/dropped/switched groups.
- One-click "Apply Scenario" to make a scenario the active timetable (with confirmation).

### FR-8: Semester & Workload Planner
- Track total ECTS per semester and per teaching period against student targets (e.g., 30 ECTS/semester).
- Compute weekly scheduled hours and identify unusually demanding weeks (workload spikes & exam clusters).
- Visualise courses across teaching periods (Periods 1–4) in a timeline view.

### FR-9: Data Ingestion, Monitoring & Notifications
- Subscribe to personal **Lukkarikone `.ics` URLs** and **Moodle `.ics` URLs**, or upload `.ics` files.
- Background worker polls active feeds periodically, deduplicates events by stable UID/hash, and diffs against stored sessions.
- Detect and notify the user about: rescheduled sessions, cancelled sessions, newly added sessions, room/location changes, and newly introduced conflicts.

### FR-10: Realistic Demonstration Data Mode
- Provide a one-click seed/toggle of realistic **UEF Sustainable Forest Bioeconomy (SuFoBe) + Data Science minor** demo data, prominently badged as **Demonstration Data** so it is never confused with live UEF records.

## 2. Non-Functional Requirements
- **Zero External AI API Dependency:** All MVP intelligence is deterministic TypeScript.
- **Timezone Correctness:** All schedule calculations operate in IANA `Europe/Helsinki` with accurate EET/EEST DST handling.
- **Performance:** Conflict analysis for a full 10-course semester (≤ 500 sessions) completes in < 50 ms.
- **Accessibility:** WCAG 2.1 AA contrast, keyboard navigation, semantic HTML, clear colour + icon/text encoding for conflict severities (never colour alone).
- **Containerisation:** 100% of services, databases, workers, builds, linters, and tests run inside Docker containers.
- **Security & Privacy:** Encrypted/protected storage of personal `.ics` subscription URLs (which contain secret tokens), strict input validation (Zod), SSRF protection on feed URL fetching.
