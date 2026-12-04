# User Flows — UEF Intelligent Course Planner

## Flow 1: Onboarding & First Timetable Setup
1. Student lands on sign-up / login screen and creates an account (email, password, name, home campus: Joensuu/Kuopio, Major: Sustainable Forest Bioeconomy, Minor: Data Science).
2. Post-signup onboarding offers three clear starting paths:
   - **Connect UEF Lukkarikone `.ics` feed** (with concise 3-step guide to copying the iCal URL from `lukkarit.uef.fi`).
   - **Upload `.ics` file / Add courses manually**.
   - **Explore with UEF Demo Data** (loads clearly badged SuFoBe + Data Science sample semester).
3. Student lands on the **Dashboard** seeing today's/this week's schedule, ECTS progress, and active conflicts.

## Flow 2: Adding a Minor Course & Discovering a Conflict
1. Student opens **My Courses** and clicks **Add Course** (manual form or `.ics` import).
2. Enters course details (e.g., *Introduction to Python Programming*, 5 ECTS, Minor, Period 1) and adds its Lecture + Exercise Groups 1, 2, 3.
3. On save, the deterministic scheduling engine runs automatically against the active semester.
4. A conflict alert banner appears: *"2 conflicts detected with Geoinformatics and Remote Sensing (SuFoBe Major)"* with a direct button to **Inspect in Conflict Centre**.

## Flow 3: Resolving a Conflict in the Conflict Centre
1. Student opens **Conflict Centre**, sees conflicts sorted by severity (`Critical` → `High` → `Moderate` → `Low`) with filter chips.
2. Selects a **High** conflict: *Geoinformatics GIS Lab (Group A)* overlaps *Python Exercise Group 1* every Tuesday 10:15–12:00 (6 occurrences).
3. Inspects the detail panel:
   - Exact dates, overlap duration (105 min, Complete), frequency (6/6 weeks).
   - Provenance badges showing what is verified vs. unverified.
   - Ranked deterministic recommendations:
     - **Option 1 (Recommended):** Switch Python Exercise from Group 1 (Tue 10:15) → Group 2 (Thu 14:15). *0 remaining conflicts, 0 missed sessions.*
     - **Option 2:** Switch Geoinformatics GIS Lab from Group A → Group B (Wed 12:15). *Creates 1 Moderate partial overlap.*
     - **Option 3:** Keep both & contact course coordinator.
4. Clicks **Compare in Scenario Planner** or **Apply Group Switch**.

## Flow 4: Side-by-Side Scenario Comparison
1. Student opens **Scenario Planner** with their current plan as baseline.
2. Creates **Scenario A** (*Switch Python to Group 2*) and **Scenario B** (*Move SQL course to Period 2*).
3. Compares scenarios side-by-side:
   - Conflicts: Baseline (4) vs. Scenario A (1 Low) vs. Scenario B (0).
   - Total ECTS: 28 vs. 28 vs. 23.
   - Peak Weekly Hours: 26h vs. 26h vs. 21h.
   - Visual mini-timetable diff showing shifted blocks.
4. Student clicks **Activate Scenario A**; active timetable and dashboard update immediately.

## Flow 5: Live Feed Sync & Mid-Semester Change Alert
1. Background worker polls the student's subscribed Lukkarikone `.ics` URL on schedule (or student clicks **Sync Now** in Settings).
2. Worker detects that *Forest Bioeconomy Analytics* moved from Monday 12:15 (Borealis B100) to Wednesday 10:15 (Metria M101), which now overlaps *Insights from Data*.
3. Worker records a `ChangeEvent` and creates a `Notification` ("Rescheduled lecture created a new High conflict").
4. Student sees the notification badge on the Dashboard, clicks it, reviews the before/after diff, and jumps straight to the Conflict Centre to resolve it.

## Flow 6: Semester Workload Review
1. Student opens **Semester Planner** for Autumn 2026.
2. Views Period 1 and Period 2 course bars, ECTS totals (e.g., 16 ECTS in P1 + 14 ECTS in P2 = 30 ECTS), and a weekly hours bar chart highlighting Week 42 (exam + lab cluster: 31 scheduled hours).
3. Adjusts course selection or launches a scenario directly from the planner.
