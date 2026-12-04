# Design Research & Visual Direction — UEF Intelligent Course Planner

- **Date:** 2026-12-04
- **Phase:** Phase 1 — UI/UX Exploration & Pre-Prototype Synthesis
- **Target Prototyping Tool:** Doop Design (`doop.design`)
- **Brand Persona:** Gen-Z lifestyle academic planner for University of Eastern Finland (UEF) students combining **Sustainable Forest Bioeconomy (SuFoBe)** and **Data Science** in Joensuu.

---

## 1. Mobbin UI & Interaction Research

All references below were visually inspected via Mobbin MCP across Desktop (`web`) and Mobile (`ios`) patterns matching the 7 core screens in [`docs/SCREENS.md`](./SCREENS.md).

### 1.1 Lifestyle Planner & Bento Dashboards
| App | Platform | Reference Link | Key Patterns to Adopt |
|---|---|---|---|
| **Tiimo** | iOS | [Tiimo Today Screen](https://mobbin.com/screens/39db7491-b25a-400e-9e46-d15901520672?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Expressive editorial serif day heading (`Thursday`) paired with crisp sans-serif date, soft off-white canvas, tactile rounded white cards with circular pastel icon chips, compact progress pill (`0 / 8`), and a floating pill bottom nav bar for mobile (`390px`). |
| **Todoist** | iOS | [Todoist Bento Home](https://mobbin.com/screens/fd6d1d04-fc19-4e7f-b43c-7a9f970aedf6?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Warm oatmeal/stone canvas, 24px-rounded white bento cards, clean tabular numerals (`2/5`, `2/30`), and warm terracotta/coral progress bars & circular action button. |
| **Aboard** | Web | [Aboard Home + Drawer](https://mobbin.com/screens/cb9fecf9-7bac-4677-9510-0125393cce8a?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Friendly greeting header with quick-action pills directly underneath, airy bento cards with soft pastel icon circles, warm sticky-note accent card, and a right slide-over Notifications drawer with inline action buttons & status chips (`Declined`, `Cancelled`). |
| **Evernote** | Web | [Evernote Home](https://mobbin.com/screens/a64e314a-658c-4b1b-8ea3-8e99be80feda?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Soft sidebar surface, subtle pastel card tinting for scratchpad/notes, horizontal scannable card strip for recent items. |
| **Finch** | iOS | [Finch Home](https://mobbin.com/screens/1111b645-1b13-4849-b9e4-e642b37b4954?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Pine/forest green colour harmony and friendly rounded progress bar (reference for warm nature tones without over-gamification). |

### 1.2 Weekly Timetables & Schedule Grids
| App | Platform | Reference Link | Key Patterns to Adopt |
|---|---|---|---|
| **Clockwise** | Web | [Clockwise Weekly View](https://mobbin.com/screens/c30d9ec3-2afd-46f9-9841-8e1001d91dc4?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Deep pine-forest green navigation rail paired with a clean white schedule canvas, left "Today" summary panel, crisp time blocks with strong left accent borders, and a clear red current-time indicator line. |
| **Motion** | Web | [Motion Weekly Calendar](https://mobbin.com/screens/020b3622-f2b2-4b20-b236-843d75b49147?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | 3-pane desktop layout: left mini-month + colour-coded filter checkboxes, central weekly timetable grid with soft pastel session blocks, and right chronological "Up Next" agenda rail. |
| **Rise** | Web | [Rise Dark Schedule](https://mobbin.com/screens/1a65375b-f0f7-45a6-8ec3-f3c74762b84f?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Optional dark-mode token reference: deep charcoal canvas, muted teal/cobalt blocks with vibrant left edge strips, and a compact top `Syncing` status pill (ideal for Lukkarikone/Moodle `.ics` sync status). |

### 1.3 Side-by-Side Scenario Comparison
| App | Platform | Reference Link | Key Patterns to Adopt |
|---|---|---|---|
| **Lovable** | Web | [Lovable Comparison Cards](https://mobbin.com/screens/36300829-87ab-4506-ac59-d094e05e89a3?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Warm cream card highlight for the recommended/active option vs. crisp white secondary option, clean key-metric header, inline feature pills (`New` → `0 Critical`), and clear primary CTA. |
| **Linear** | Web | [Linear Comparison Matrix](https://mobbin.com/screens/881e0a06-83c5-437d-90ea-fa58c5f69c6a?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Scannable row-by-row comparison matrix with subtle vertical highlight on the recommended column—ideal for comparing `Baseline` vs. `Scenario A` vs. `Scenario B` across ECTS, Conflicts, Peak Hours, and Free Days. |

### 1.4 Conflict Triage & Notification Feeds
| App | Platform | Reference Link | Key Patterns to Adopt |
|---|---|---|---|
| **ClickUp** | Web | [ClickUp Triage Inbox](https://mobbin.com/screens/f1374e47-4168-46b0-baab-445916244ac6?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Clean top triage tabs with unread counters (`All`, `Critical`, `High`, `Resolved`) and inline hover actions so students can resolve or dismiss conflicts rapidly. |
| **Remote** | Web | [Remote Notification Drawer](https://mobbin.com/screens/5e916e4a-4c86-4c06-a455-9a8d1785603d?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Timestamped notification cards with soft icon badges and contextual `Mark as read` / `Dismiss` menus—great for Lukkarikone/Moodle feed diff alerts. |

---

## 2. Pinterest Aesthetic & Mood Research

> **Note:** Live Chrome browsing of Pinterest is currently blocked by macOS `EPERM` on Chrome's `DevToolsActivePort`. Pinterest aesthetic research was synthesized from web design references and curated Pinterest query boards below (ready to open directly in Pinterest once Chrome access is granted):
> - `Gen Z lifestyle planner bento dashboard UI`
> - `Sage green and cream aesthetic dashboard UI design`
> - `student calendar app ui design minimal colorful`
> - `aesthetic school timetable mobile app ui`

### Aesthetic Pillars Synthesized
1. **Warm Editorial Canvas (Anti-ERP):** Replace sterile `#FFFFFF` / cool-grey university portal chrome with a warm oatmeal/cream canvas (`#FAF8F3`), crisp `#FFFFFF` floating bento cards (`20–24px` radius), and subtle warm stone hairlines (`#EAE5DC`).
2. **Joensuu Nature-Meets-Tech Palette:**
   - **SuFoBe (Major — Forest Bioeconomy):** Deep Pine (`#1E3F31`) for primary navigation/anchors + Soft Sage (`#E7F0EA` fill / `#2D5F4A` text) for Major course blocks and pills.
   - **Data Science (Minor):** Crisp Cobalt/Periwinkle (`#EBF1FF` fill / `#2D5BFF` text & left-border accent) for Minor course blocks and pills.
   - **Critical Conflicts:** Warm Terracotta/Coral (`#FFF0EC` fill / `#D94A2B` accent & pill) — urgent yet editorial, never harsh neon red.
   - **Moderate / Travel-Time Warnings:** Sunlit Amber (`#FFF7E6` fill / `#C97A10` accent).
   - **Resolved / Verified Facts:** Matcha/Mint (`#EAF7EE` fill / `#1F7A4C` accent).
   - **Demo Data & Provenance Chips:** Soft Lavender/Warm Taupe neutral pills (`#F3EFE6` / `#6E675F`) so `Demo Data`, `UEF Feed`, and `Manual` provenance badges remain unmistakable without competing with conflict severity.
3. **Typography Pairing:**
   - **Display / Editorial Headings:** Modern high-contrast serif or expressive humanist display (e.g., *Instrument Serif* or *Fraunces* for greetings/day headers, or *Plus Jakarta Sans* Bold for compact UI headings).
   - **UI Body & Controls:** *Plus Jakarta Sans* or *Inter* for crisp legibility at dense timetable sizes.
   - **Tabular Numerals:** `font-variant-numeric: tabular-nums` enforced on all times (`10:15–12:00`), ECTS (`28 / 30 ECTS`), overlap durations (`45m overlap`), and travel buffers (`12 min walk`).

---

## 3. Screen-by-Screen Pattern Mapping (For Doop Design Prototype)

| Screen | Primary Reference Blend | Layout Blueprint (Desktop 1440px → Mobile 390px) |
|---|---|---|
| **0. Auth & Onboarding** | Tiimo + Lovable | Editorial split card (warm pine/cream illustration panel + clean auth form); 3-step onboarding pill stepper (`Profile → Connect .ics / Demo → Ready`). |
| **1. Dashboard (`/`)** | Aboard + Todoist + Tiimo | Deep Pine slim sidebar + warm cream bento canvas: Greeting + Period Pill + Scenario Switcher; **Conflict Spotlight** terracotta-bordered card; **Up Next** timeline cards with Joensuu building pills; **Semester ECTS Ring** (`28/30 ECTS`); **Recent Feed Changes** strip. Mobile: floating pill bottom nav + vertical bento stack. |
| **2. My Courses (`/courses`)** | Evernote + Aboard | Filter pill bar (`All`, `Major: SuFoBe`, `Minor: Data Science`, `P1–P4`, `Has Conflicts`), 2–3 column rounded course cards with Major/Minor tint, ECTS pill, provenance chip, and slide-over Course & Teaching Group editor. |
| **3. Timetable (`/timetable`)** | Clockwise + Motion + Rise | Top view switcher (`Week \| Month \| Agenda`) + `Syncing / Last synced` pill; central colour-coded time grid with strong left accent borders, stacked overlap badges on colliding slots, and click-to-inspect popover linking directly to Conflict Centre. Mobile: horizontal day-strip + vertical time blocks. |
| **4. Conflict Centre (`/conflicts`)** | ClickUp + Aboard + Remote | Split workspace: Left severity-sorted list (`Critical`, `High`, `Moderate`, `Low`) with triage tabs; Right **Conflict Analysis & Compromise Deck** with **Evidence & Provenance Box** (verified facts vs. assumptions) and ranked deterministic option cards (`Reasoning`, `Pros`, `Cons`, `Preview in Scenario`, `Apply Change`). |
| **5. Scenario Planner (`/scenarios`)** | Lovable + Linear | Top scenario selector cards (`Baseline`, `Scenario A`, `Scenario B`) + Linear-style KPI comparison matrix (ECTS, Conflicts by severity, Peak Weekly Hours, Free Days), visual group-diff chips, mini weekly timetable overlay, and `Activate Scenario` CTA. |
| **6. Semester Planner (`/semester`)** | Todoist + Linear | Period P1–P4 Gantt-style course bars (Sage for SuFoBe, Cobalt for Data Science), ECTS progress bar per period, weekly scheduled hours bar chart highlighting peak overload weeks, and upcoming exams/Moodle deadlines strip. |
| **7. Settings & Integrations (`/settings`)** | Remote + Rise | Clean grouped bento sections: Connected `.ics` Feeds (masked URL, status pill, `Sync Now`), Drag-and-Drop `.ics` Upload, Demo Data Reset toggle, and Campus Travel-Time Buffer sliders. |

---

## 4. Next Step: Prototyping in Doop Design
Once **Doop Design MCP** is connected (or upon user confirmation of an alternate prototyping tool), we will:
1. Build the design tokens & core component library (Bento Card, Course Pill, Provenance Chip, Severity Badge, Timetable Block, Compromise Option Card).
2. Prototype all 7 core screens + Auth/Onboarding across Desktop (`1440px`) and Mobile (`390px`) with realistic **UEF Joensuu SuFoBe + Data Science** demo data (badged `Demo Data`).
3. Review with the user, obtain approval, and produce `docs/DESIGN_SYSTEM.md` and `docs/DESIGN_IMPLEMENTATION.md`.
