# Screen Inventory & State Requirements

Every screen below must be designed in **Doop Design** across Desktop (1440px) and Mobile (390px) viewports before frontend implementation.

## 0. Auth & Onboarding (`/login`, `/register`, `/onboarding`)
- **Login / Register:** Clean Gen-Z editorial split card, email/password form, inline validation, error state.
- **Onboarding Wizard (3 steps):** Profile basics (campus, major, minor) → Connect Lukkarikone `.ics` / Upload `.ics` / Load UEF Demo Data → Ready!

## 1. Dashboard (`/`)
- **Purpose:** Daily & weekly academic pulse + immediate visibility into conflicts and semester progress.
- **Bento Modules:**
  - Greeting + current UEF teaching period pill (`Autumn 2026 · Period 1 · Week 40`) + active scenario switcher.
  - **Conflict Spotlight Card:** Count by severity (`1 Critical`, `2 High`, `1 Moderate`) with top urgent conflict preview & CTA to Conflict Centre.
  - **Up Next / Today's Flow:** Chronological cards with time, building/room, campus travel indicator, and Major/Minor pill.
  - **Semester Progress Ring / Bar:** `28 / 30 ECTS`, Major vs. Minor credit split, peak-week alert.
  - **Recent Feed Changes:** Latest Lukkarikone/Moodle updates & last-synced timestamp.
- **States:** Populated (with Demo badge when active), Empty (new user, no courses yet), Loading skeleton, Sync error banner.

## 2. My Courses (`/courses`)
- **Purpose:** Manage all major, minor, and elective courses, their teaching groups, and verified policies.
- **Features:** Search bar, filter pills (`All`, `Major: SuFoBe`, `Minor: Data Science`, `Period 1–4`, `Has Conflicts`), course cards showing ECTS, role pill, selected teaching groups, provenance badge, and conflict indicator.
- **Slide-over / Modal:** Course detail & editor (add/edit multiple teaching groups per component slot, set verified attendance/recording/remote flags with provenance, coordinator email).
- **States:** Populated, Empty, Add/Edit Course Modal, Delete Confirmation, Incomplete Timetable warning badge.

## 3. Timetable (`/timetable`)
- **Purpose:** Consolidated interactive weekly, monthly, and semester schedule.
- **Features:** View switcher (`Week` | `Month` | `Agenda`), week/period navigation, filter chips (Major/Minor, activity type, conflicts only), colour-coded session blocks with room/building and activity icon, stacked visual indicators on overlapping slots, click-to-inspect popover with direct link to Conflict Centre.
- **States:** Populated with overlapping sessions, Exam vs. Lecture overlap highlight, Cancelled session strikethrough, Empty week, Mobile day-strip view.

## 4. Conflict Centre (`/conflicts`)
- **Purpose:** The signature decision-making workspace.
- **Layout:** Left column = severity-sorted conflict list (`Critical`, `High`, `Moderate`, `Low`) with filter chips; Right column = deep Conflict Analysis & Compromise Deck.
- **Analysis Panel:**
  - Conflicting courses, exact dates/times, overlap type (`Complete` / `Partial` / `Travel`), frequency (`6 of 6 weeks`), affected activities.
  - **Evidence & Provenance Box:** Clearly separates verified UEF facts from unverified assumptions.
  - **Deterministic Recommendations:** Ranked option cards (e.g., *Switch Python Exercise to Group 2*, *Attend recorded lecture — Verified*, *Contact Coordinator*), each showing **Reasoning**, **Pros**, **Cons**, **Academic Impact**, and actions (`Preview in Scenario`, `Apply Change`).
- **States:** Active conflicts, Conflict resolved success state, Zero-conflict celebration empty state.

## 5. Scenario Planner (`/scenarios`)
- **Purpose:** Side-by-side "what-if" comparison of course & teaching-group combinations.
- **Features:** Scenario tabs/cards (`Baseline`, `Scenario A`, `Scenario B`, `+ New Scenario`), comparison KPI matrix (Total ECTS, Conflicts by severity, Peak Weekly Hours, Free Days), visual diff of changed/added/dropped groups, mini weekly timetable overlay, and `Activate Scenario` button.
- **States:** Comparing 2–3 scenarios, Creating a new scenario from a conflict recommendation, Single-scenario empty comparison prompt.

## 6. Semester Planner (`/semester`)
- **Purpose:** Macro view of ECTS, UEF teaching periods (P1–P4), exam clusters, and workload balance.
- **Features:** Period timeline Gantt-style bars for each course (colour-coded by Major/Minor), ECTS progress bar per period & semester, weekly scheduled hours chart highlighting unusually demanding weeks, upcoming exams & Moodle deadlines strip.
- **States:** Balanced semester, Overloaded week warning state, Empty semester.

## 7. Settings & Integrations (`/settings`)
- **Purpose:** Manage UEF `.ics` feeds, manual uploads, demo data toggle, notifications, and student profile.
- **Sections:**
  - **Connected Calendar Feeds:** Add Lukkarikone `.ics` URL / Moodle `.ics` URL (with masked URL display, status pill, last-synced timestamp, `Sync Now`, pause/delete, and step-by-step copy guide).
  - **Import `.ics` File:** Drag-and-drop file upload with preview before committing.
  - **Demonstration Data:** Toggle/Reset UEF SuFoBe + Data Science sample semester.
  - **Notifications & Preferences:** Travel-time buffer thresholds (same-campus / cross-campus), home campus, account profile & password.
- **States:** Active feeds, Syncing spinner, Feed error state (invalid/unreachable URL), Upload preview modal.
