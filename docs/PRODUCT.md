# Product Vision — UEF Intelligent Course Planner

## 1. Vision
An intelligent academic scheduling and decision-support application built for students at the **University of Eastern Finland (UEF)** who combine courses across a **major degree programme** and **minor studies** (or cross-faculty electives).

Instead of functioning as a passive calendar viewer, the application analyses individual teaching sessions, detects exact overlaps and campus transition issues, classifies conflict severity with transparent evidence, and lets students compare concrete scheduling scenarios before committing to teaching groups or course selections.

## 2. Problem Statement
UEF students combining a major (e.g., *Bachelor's Degree Programme in Sustainable Forest Bioeconomy — SuFoBe*) with a minor from another school (e.g., *Data Science, Basic Studies* from the School of Computing) regularly face:
- **Cross-school timetable collisions:** Major and minor schedules are not coordinated across departments, leading to overlapping lectures, GIS/programming labs, seminars, and exams.
- **Hidden teaching-group solutions:** A conflict may vanish by switching from Lab Group A to Lab Group B, but Lukkarikone and Peppi do not automatically compute optimal group swaps across multiple courses.
- **Opaque trade-offs:** Students struggle to see how dropping or deferring a course, switching a group, or attending a recorded/remote session impacts their total ECTS, peak workload weeks, and degree progress.
- **Fragmented data sources:** Teaching times live in Lukkarikone, course metadata in Peppi Study Guide (`opas.peppi.uef.fi`), assignment deadlines in Moodle (`elearn.uef.fi`), and electronic exam bookings in EXAM (`exam.fi`).
- **Silent timetable drift:** Rescheduled lectures, cancelled sessions, or room changes in Lukkarikone can introduce new conflicts mid-period without alerting the student.

## 3. Target Users
- **Primary Persona — Cross-Programme UEF Student:** An undergraduate or master's student at UEF (Joensuu or Kuopio campus) taking 25–35 ECTS per semester across a major and one or more minors. Needs fast, trustworthy conflict resolution and a delightful, calm, modern student productivity experience.
- **Secondary Persona — Exchange / International UEF Student:** Navigating unfamiliar UEF campus buildings (Borealis, Metria, Carelia, Aurora, Snellmania, Canthia), Finnish teaching periods, and English-taught course implementations across faculties.

## 4. Product Principles
1. **Decision-support first, calendar second:** Conflict analysis, compromise options, and scenario comparison are first-class experiences, not afterthoughts.
2. **Evidence over guesswork:** Every piece of data carries a traceable source (`UEF Verified`, `ICS Import`, `Manual`, `Unverified Assumption`). Never fabricate attendance rules, recordings, or alternative groups.
3. **Never auto-decide:** The student always chooses which course or session to prioritise. Recommendations explain pros, cons, and academic consequences transparently.
4. **100% Deterministic Core:** All conflict detection, severity classification, compromise generation, and workload calculations are deterministic and reproducible with zero external AI API dependency.
5. **Gen-Z Lifestyle App Craft:** Information-dense without feeling like a legacy university ERP. Expressive typography, warm tactile surfaces, clean bento hierarchy, fast interactions, and responsive mobile support.
6. **UEF-First, Finland-Ready:** Tailored deeply to UEF's campuses, periods, and Peppi/Lukkarikone ecosystem, while architected with pluggable university adapters for future Finnish Peppi universities.
