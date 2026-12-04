# Design Brief — UEF Intelligent Course Planner

## 1. Aesthetic & Brand Direction: Gen-Z Lifestyle Academic App
This application must **not** look like a legacy university ERP (Peppi/WebOodi) or a sterile enterprise calendar clone. It should feel like a **modern Gen-Z lifestyle & personal productivity app**—the kind of tool a UEF student genuinely enjoys opening every morning alongside Spotify, Notion, Amie, Tiimo, or Arc.

### Visual & Emotional Tone
- **Warm, expressive, and calm-energetic:** Crisp off-white / soft cream canvas surfaces (with optional dark mode tokens), tactile rounded bento cards, subtle borders, and vibrant yet tasteful nature-meets-tech accent pops inspired by **Joensuu's forest bioeconomy + data science** (e.g., pine/moss sage, electric matcha/lime, soft sky/cobalt, warm coral/terracotta for conflicts, sunlit amber for warnings).
- **Editorial yet scannable typography:** Expressive modern geometric/humanist display headings paired with ultra-clean tabular numerals for times (`10:15–12:00`), ECTS counters (`28 / 30 ECTS`), and conflict overlap minutes (`45m overlap`).
- **Tactile & playful clarity:** Pill badges for Major (`SuFoBe`) vs. Minor (`Data Science`), subtle provenance chips (`UEF Feed`, `Manual`, `Demo`), crisp status dots, and smooth visual diffing when comparing scenarios.
- **Information-dense without clutter:** Generous breathing room, clear visual hierarchy, progressive disclosure (summary cards → slide-over detail drawers / split panes).
- **Desktop-first, mobile-native feel:** Desktop uses a sleek sidebar + spacious canvas/split view; mobile adapts smoothly to a bottom tab bar + swipeable day/week cards.

## 2. Prototyping & Inspiration Workflow
- **Source of Truth:** **Doop Design** (`doop.design`) is the approved prototyping application. **No frontend UI code is written before the Doop Design prototype is reviewed and approved.**
- **Research Sources:** Deep visual & interaction exploration across **Mobbin** and **Pinterest**, pulling broad references for:
  - Gen-Z lifestyle & daily planner dashboards (bento cards, greeting headers, progress rings/pills, vibrant micro-widgets).
  - Modern calendar & weekly timetable UIs (colour-coded time blocks, overlap stacks, quick filters).
  - Decision/comparison interfaces (side-by-side scenario cards, clear diffs, pros/cons breakdowns).
  - Alert & resolution flows (severity pills, actionable option cards, before/after change notifications).

## 3. Realistic Demonstration Data (Always Badged)
All prototype screens and demo seeds use realistic UEF Joensuu data for a student in:
- **Major:** *Sustainable Forest Bioeconomy (SuFoBe)* — e.g., `Geoinformatics and Remote Sensing (5 ECTS)`, `Forest Bioeconomy Analytics (5 ECTS)`, `Life Cycle Assessment of Energy Systems (5 ECTS)`, `Field Course: Sustainable Forest Bioeconomy (3 ECTS)`.
- **Minor:** *Data Science, Basic Studies* — e.g., `Introduction to Python Programming (5 ECTS)`, `Introduction to Algorithmic Data Analysis (4 ECTS)`, `Data Management and SQL (5 ECTS)`, `Insights from Data (4 ECTS)`.
- **Locations:** Real UEF Joensuu buildings (`Borealis B100`, `Metria M101`, `Carelia C2`, `Aurora AU100`, `Louhela / Science Park`, `Online / Zoom`), plus a realistic Kuopio cross-campus edge case in testing.
- Every demo view displays a subtle, unmistakable **Demo Data** pill so students never mistake sample schedules for live Peppi data.
