# Project: UEF Intelligent Course Planner

Act as a senior product engineer, product designer, and software architect. I want you to research, design, and build an intelligent course timetable management application specifically for students at the **University of Eastern Finland (UEF)**.

## 1. Understand the problem

I am a UEF student taking courses from my main degree programme as well as minor studies. Managing multiple courses across different programmes creates scheduling complications, particularly when lectures, seminars, exams, and other teaching activities overlap.

I want an application that brings all my courses into one place, analyses their schedules, identifies conflicts, and helps me make informed decisions about which courses to prioritise and how to resolve scheduling problems.

This should be more than a timetable viewer. Think of it as an **intelligent academic scheduling assistant**.

## 2. Research UEF's ecosystem first

Before writing code, investigate how UEF manages courses and teaching schedules.

Explore:

- UEF Peppi and its course/study planning functionality.
- UEF Lukkarikone and available timetable data.
- UEF course catalogues and course unit information.
- UEF Moodle where relevant to course information.
- Available APIs, public endpoints, calendar feeds, exports (ICS), and other integration possibilities.
- How UEF represents teaching groups, implementations, periods, examination dates, and alternative teaching sessions.
- How students register for courses and select teaching groups.

Determine which information can be accessed programmatically, which requires authentication, and which needs manual input.

**Do not assume APIs exist.** Investigate the actual integration possibilities and document limitations. Do not scrape authenticated systems or bypass access controls.

Produce a short technical research document explaining the findings and recommending the most reliable data integration approach.

## 3. Core application features

### A. Course management

Allow students to:

- Search for UEF courses.
- Add courses from their major and minor programmes.
- Add courses manually when they cannot be imported.
- Import courses using available UEF data sources.
- Organise courses by programme, minor, semester, and study period.
- See credits (ECTS), course descriptions, teaching periods, and assessment information.
- Add multiple implementations or teaching groups where available.

### B. Intelligent timetable

Create a consolidated timetable that displays:

- Lectures.
- Seminars.
- Workshops.
- Laboratory sessions.
- Exams.
- Other scheduled teaching activities.

Support weekly and monthly views, semester navigation, and filtering by programme or course.

The timetable should clearly distinguish different courses and show locations, dates, times, and teaching activity types.

### C. Conflict detection

This is one of the application's most important features.

Automatically detect:

- Two courses scheduled at the same time.
- Partial timetable overlaps.
- Multiple activities competing for the same time slot.
- Conflicts between exams and teaching activities.
- Conflicts arising from different teaching groups.
- Travel or transition difficulties between teaching locations, where relevant.

Do not simply compare course start and end dates. Analyse individual teaching sessions.

### D. Intelligent conflict analysis

When a conflict is detected, explain:

- Which courses are conflicting.
- The exact dates and times involved.
- Whether the overlap is complete or partial.
- How frequently the conflict occurs.
- Which teaching activities are affected.
- Whether alternative sessions exist.

Provide a conflict severity classification:

- Critical: Both activities appear compulsory or have no known alternative.
- High: Significant overlap affecting important teaching activities.
- Moderate: Partial overlap or occasional scheduling conflict.
- Low: Minor conflict with a potentially manageable compromise.

Do not assume attendance requirements, recordings, or alternative arrangements. Clearly distinguish verified information from assumptions.

### E. Compromise and recommendation engine

This is what should make the application particularly useful.

When courses overlap, analyse the available information and recommend practical compromises.

Examples:

- Attend one course's morning lecture and another course's afternoon session.
- Switch to an alternative teaching group.
- Identify recorded or remotely accessible lectures.
- Identify whether a lecture has alternative sessions.
- Highlight activities that may have flexible attendance requirements, but only when verified.
- Suggest contacting the course coordinator when no reasonable alternative exists.

For every recommendation, explain the reasoning, benefits, disadvantages, and potential academic consequences.

Allow students to compare different scheduling scenarios.

For example:

**Scenario A:** Prioritise the major programme course.

**Scenario B:** Prioritise the minor course.

**Scenario C:** Switch teaching groups to avoid the conflict.

Show how each decision affects the overall semester timetable.

Never automatically decide which course a student should miss.

### F. Semester planning

Allow students to:

- Build a semester plan.
- Track selected courses and total ECTS.
- View courses across different teaching periods.
- Identify unusually demanding weeks.
- See examination periods and assessment deadlines when available.
- Compare alternative course combinations.
- Identify timetable changes that create new conflicts.

### G. Notifications and monitoring

Monitor available timetable data for:

- Rescheduled lectures.
- Cancelled sessions.
- Newly added teaching activities.
- Changes in teaching locations.
- New timetable conflicts.

Notify students when an update affects their personal schedule.

## 4. User experience and product design

Design this as a modern, polished student productivity application.

The experience should be:

- Minimalist and intuitive.
- Desktop-first but fully responsive on mobile.
- Fast and easy to navigate.
- Information-dense without feeling cluttered.
- Designed around the student's actual academic workflow.

Important screens:

1. Dashboard – Overview of upcoming classes, conflicts, and semester progress.
2. My Courses – All selected courses and their details.
3. Timetable – Consolidated weekly and semester calendar.
4. Conflict Centre – Detailed conflict analysis and recommended compromises.
5. Scenario Planner – Compare different course and teaching-group combinations.
6. Semester Planner – Credits, teaching periods, and academic workload.
7. Settings and Integrations – Data sources, imports, and notifications.

Use realistic UEF-related sample data when designing the initial interface. Clearly mark sample data as demonstration data.

Avoid building a generic calendar clone. The conflict analysis and decision-making experience should be central to the product.

## 5. Technical architecture

First inspect the existing repository and understand its architecture, conventions, and tooling.

Do not introduce a new framework or replace existing infrastructure without a good reason.

Develop a modular architecture separating:

- Course catalogue and course management.
- External UEF data integrations.
- Timetable ingestion and normalisation.
- Scheduling and conflict detection.
- Recommendation and scenario analysis.
- Notifications.
- Frontend presentation.

The scheduling engine should be deterministic and testable. AI can assist with interpreting course information and explaining recommendations, but basic conflict detection must not depend on an LLM.

Ensure proper handling of:

- Time zones (Finland).
- Recurring teaching sessions.
- Exceptions and cancelled sessions.
- Multiple teaching groups.
- Different academic periods.
- Missing or outdated timetable information.
- Duplicate imported events.

Build an architecture that can support additional Finnish universities in the future, but prioritise UEF.

## 6. Data integrity and reliability

Every course and timetable entry should have a traceable source.

Display when timetable information was last updated.

Distinguish between:

- Verified information from UEF.
- Information imported from external sources.
- Manually entered information.
- AI-generated suggestions.
- Unverified assumptions.

Never fabricate course availability, attendance requirements, recordings, or alternative teaching sessions.

## 7. Development workflow

Work in phases.

**Phase 1 – Research and discovery**
- Inspect the repository.
- Research UEF systems and integrations.
- Identify technical limitations.
- Document the proposed architecture.
- Define the MVP.

**Phase 2 – Product design**
- Define the application structure and navigation.
- Design all core screens.
- Establish a consistent design system.
- Map the complete student workflow.

**Phase 3 – Core development**
- Implement course management.
- Implement timetable ingestion and normalisation.
- Build the scheduling engine.
- Implement overlap detection.
- Build the personal timetable.

**Phase 4 – Intelligence**
- Implement conflict explanations.
- Build the compromise recommendation engine.
- Implement scenario comparison.
- Add semester workload analysis.

**Phase 5 – Integrations and refinement**
- Connect available UEF data sources.
- Implement imports and updates.
- Add notifications.
- Test edge cases and refine the interface.

## 8. Testing requirements

Test with realistic scenarios, including:

- A student taking major and minor courses.
- Two courses overlapping completely.
- Two courses overlapping partially.
- One course offering multiple teaching groups.
- An examination conflicting with a lecture.
- A timetable change creating a new conflict.
- A course with incomplete timetable information.
- A student changing their selected courses.

Ensure that the scheduling engine correctly handles these situations.

## 9. Expected deliverables

Produce:

1. UEF ecosystem research and integration report.
2. Technical architecture document.
3. Product and UX design.
4. Working application.
5. Scheduling and conflict detection engine.
6. Recommendation and scenario planning functionality.
7. Automated tests.
8. Setup and deployment documentation.

## Final instruction

Think critically about the problem before implementing it.

Do not rush into building a dashboard with dummy data and calling it complete.

The most important question is:

**Can a UEF student combine courses from different programmes, understand exactly where their schedules conflict, and receive useful, evidence-based recommendations for resolving those conflicts?**

Build the application around solving that problem exceptionally well.

Start with research and repository inspection. Present your findings, proposed MVP, architecture, and implementation plan before proceeding with major implementation decisions.