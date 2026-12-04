# UEF Ecosystem Technical Research & Integration Report

## 1. Executive Summary
The University of Eastern Finland (UEF) runs on the **Peppi** student information system ecosystem across its **Joensuu** and **Kuopio** campuses. While Peppi defines a standardized institutional REST API, UEF does not expose public unauthenticated REST endpoints for student-specific schedules. The most reliable, compliant, and live programmatic integration path for a student-facing application is **personal iCal (`.ics`) subscription feeds** exported from **Lukkarikone** (`lukkarit.uef.fi`) and **Moodle / eLearn UEF** (`elearn.uef.fi`), combined with `.ics` file imports, structured manual entry for rich metadata, and a pluggable adapter architecture for future institutional Peppi Open Data API access.

## 2. UEF Systems Investigated

### A. Peppi (`peppi.uef.fi`)
- **Role:** Official student register for HOPS (personal study plan), course & exam registration (*ilmoittautuminen*), teaching group (*opetusryhmä*) selection, and study attainments.
- **Authentication:** UEF Haka / Microsoft Entra ID SSO.
- **API Reality:** The Peppi Consortium provides a `Rajapintasovellus` integration gateway exposing Open Data REST endpoints (e.g., `/integration/rest/{code}/opendata/reservation/v1/search`, `/realization/v1/search`, `/courseunit/v1/search`, `/programme/v1/search`). However, access requires institutional API keys/JWT provisioned by UEF IT (`peppituki@uef.fi`).
- **Compliance Boundary:** We will NOT scrape authenticated Peppi pages or ask users for their UEF SSO passwords.

### B. Peppi Study Guide (`opas.peppi.uef.fi`)
- **Role:** Publicly browsable course catalogue listing degree programmes, minor study modules (*sivuainekokonaisuudet*), course units (*opintojakso*: code, ECTS, description, prerequisites, assessment), and yearly implementations (*toteutus*: periods, campus, teaching modes, exam dates).
- **Limitation:** Rich policy details (such as whether lectures are recorded or whether seminar attendance is strictly mandatory) are often unstructured prose or only announced later in Moodle.

### C. Lukkarikone (`lukkarit.uef.fi`)
- **Role:** UEF's timetable tool synchronized automatically with Peppi implementations, rooms, and teaching groups.
- **Public Access:** Guest users can browse course implementations, student groups, and rooms via the web UI.
- **Live Student Integration (Primary Path):** Logged-in students can navigate to Calendar Admin (*Lukujärjestysten hallinta*) and generate a **personal iCal (`.ics`) subscription link** (and share links). This `.ics` feed dynamically reflects UEF timetable updates (reschedules, cancellations, room changes).

### D. Moodle / eLearn UEF (`elearn.uef.fi`)
- **Role:** Primary LMS for course materials, Zoom links, lecture recordings, assignment deadlines, and online quizzes.
- **Live Student Integration:** Students can copy their personal **Moodle Calendar iCal (`.ics`) export URL** (or download a static `.ics` snapshot) from the Moodle Calendar page to pull assignment deadlines and course events into the planner.

### E. EXAM (`exam.fi`)
- **Role:** National electronic examination system used in Joensuu and Kuopio campus EXAM rooms. Students self-book exam slots up to 30 days ahead after registering in Peppi.
- **Integration Reality:** No public student booking API. EXAM reservations are added via `.ics` upload or manual entry (activity type: `EXAM`).

## 3. UEF Academic Structure & Domain Nuances
- **Academic Year:** August 1 – July 31.
  - **Autumn Semester:** Early September – mid-December (commonly Periods 1 & 2).
  - **Spring Semester:** Early January – late May (commonly Periods 3 & 4).
  - **Summer Period:** June – August.
  - Exact period boundaries vary slightly by faculty/programme, so period definitions are configurable per semester.
- **Timezone:** `Europe/Helsinki` (EET UTC+2 in winter, EEST UTC+3 in summer; DST transitions in late March and late October fall directly inside Spring and Autumn teaching periods!).
- **Campuses & Buildings:**
  - **Joensuu Campus:** Borealis (Forest Sciences), Metria, Carelia, Aurora, Futura, Natura, Educa, Agora, Science Park / Louhela. Typical walking transition between buildings: 5–15 minutes.
  - **Kuopio Campus:** Snellmania, Canthia, Medistudia, Melania, Tietoteknia. Typical walking transition: 5–12 minutes.
  - **Cross-Campus (Joensuu ↔ Kuopio):** ~135 km (~1h 45m–2h travel). Consecutive in-person sessions on different campuses within < 150 minutes are flagged as a **Critical** travel conflict.
- **Reference Programmes for Demonstration Data:**
  - **Major:** *Bachelor's Degree Programme in Sustainable Forest Bioeconomy (SuFoBe)* — 180 ECTS, English-taught, Joensuu campus (School of Forest Sciences).
  - **Minor:** *Data Science, Basic Studies* — 25 ECTS, English-taught (School of Computing / Department of Statistics).

## 4. Recommended Integration Architecture
1. **Lukkarikone `.ics` Feed Connector (Live, Verified Source):** Polled by `apps/worker` via BullMQ; normalises `VEVENT`s, expands `RRULE`/`EXDATE` in `Europe/Helsinki`, extracts room/building/campus hints from `LOCATION`, and diffs changes.
2. **Moodle `.ics` Feed Connector (Live, External Source):** Ingests assignment deadlines and online exam events into the same unified timeline.
3. **Manual & `.ics` File Import:** Enables planning *before* Peppi registration (including adding alternative teaching groups to test "what-if" scenarios).
4. **`UniversityDataProvider` Interface:** Clean abstraction in `packages/uef-connectors` so an official `UefPeppiApiProvider` or another Finnish university provider can be added with zero changes to the scheduling engine or UI.
