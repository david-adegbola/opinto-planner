# Design Implementation & Frontend Handoff — UEF Intelligent Course Planner

- **Status:** Ready for User Review & Approval (Do **not** implement `apps/web` screens until the Figma prototype is approved)
- **Figma Prototype:** [UEF Intelligent Course Planner — Prototype & Design System](https://www.figma.com/design/u5aZKwSuHxuovuLHkngcii)
- **Token Reference:** [`docs/DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md)

---

## 1. Layout Architecture & Responsive Breakpoints

### Desktop (`>= 1024px`, prototyped at `1440px`)
- **Persistent Left Navigation Rail (`248px` fixed width):** Deep Pine (`var(--color-bg-sidebar)`), brand mark (`UEF Planner` / `Joensuu · SuFoBe + DS`), 7 primary navigation items with live Conflict Centre count badge (`conflict/critical`), and persistent bottom `DEMO MODE ACTIVE` card whenever demo data is enabled.
- **Main Content Canvas (`1fr`):** Warm Cream (`var(--color-bg-canvas)`), `32px 36px` padding, asymmetric bento grid (`gap: 20px`) using `20px`-rounded white cards with `1px solid var(--color-border-default)` and `Shadow/BentoCard`.

### Mobile (`< 768px`, prototyped at `390px`)
- **Top Bar:** Compact greeting/title + unmistakable `Demo Data · Joensuu` pill when active.
- **Content Stack:** Single-column bento stack (`14px` gap, `18px` horizontal padding).
- **Floating Bottom Pill Navigation:** Fixed `bottom: 16px`, `border-radius: 999px`, Deep Pine (`var(--color-bg-sidebar)`) with `Shadow/FloatingNav` and 4 primary tabs (`Today`, `Schedule`, `Conflicts`, `Scenarios`).

---

## 2. Fonts & CSS Custom Properties (`apps/web`)
Load fonts via `next/font/google`:
- `Fraunces` (`weight: ["400", "600", "700"]`, variable `--font-display`)
- `Plus_Jakarta_Sans` (`weight: ["400", "500", "600", "700"]`, variable `--font-sans`)
- `JetBrains_Mono` (`weight: ["500", "700"]`, variable `--font-mono`)

Enforce `font-variant-numeric: tabular-nums` on all time ranges, ECTS counters, overlap minutes, and travel buffers.

---

## 3. Screen-by-Screen Implementation Checklist (Phase 4)
1. **Auth & Onboarding (`/login`, `/register`, `/onboarding`):** Split editorial card on desktop, stacked on mobile; 3-step onboarding wizard; explicit note that UEF SSO passwords are never requested.
2. **Dashboard (`/`):** Greeting + Period Pill + Scenario Switcher + `Demo Data` pill; Conflict Spotlight (terracotta border when critical > 0); Semester Load (`28 / 30 ECTS` split by Major/Minor + peak-week warning); Today's Flow with Joensuu building pills; Recent Feed Changes strip.
3. **My Courses (`/courses`):** Filter pill bar (`All`, `Major: SuFoBe`, `Minor: Data Science`, `Has Conflicts`), 2-column course cards with provenance chips (`UEF Lukkarikone`, `Manual + Moodle`, `Demo Data`), slide-over Teaching Group & Policy editor.
4. **Timetable (`/timetable`):** `Week | Month | Agenda` switcher, `Synced Xm ago · EET` status pill, colour-coded Major (Sage) vs. Minor (Cobalt) blocks, Terracotta overlap blocks, Amber travel-risk blocks, Green suggested alternative-group slot, click-to-inspect popover linking to `/conflicts`.
5. **Conflict Centre (`/conflicts`):** Split pane (left `390px` severity-sorted conflict list, right Conflict Analysis & Compromise Deck) with mandatory **Evidence & Provenance Box** separating verified UEF facts from unverified assumptions, plus ranked deterministic option cards (`Preview in Scenario`, `Apply Change`).
6. **Scenario Planner (`/scenarios`):** 3-column side-by-side comparison cards (`Baseline`, `Scenario A`, `Scenario B`) highlighting the recommended 0-critical scenario in Matcha green, showing Conflicts, Peak Weekly Hours, Free Study Days, and explicit Group Diffs.
7. **Semester Planner (`/semester`):** Period P1–P4 Gantt-style course bars, ECTS progress per period, peak-week overload warning, and EXAM / Moodle deadlines strip.
8. **Settings & Integrations (`/settings`):** Connected `.ics` feeds with masked URLs (`••••••••`), `Sync Now` action, `.ics` drag-and-drop upload preview, Demo Data toggle/reset, and Joensuu/Kuopio travel buffer controls.

---

## 4. Non-Negotiable UI Integrity Rules
- **Provenance Visibility:** Never hide `source_type` (`UEF_FEED`, `MANUAL`, `DEMO`) or `last_synced_at`.
- **Unmistakable Demo Badge:** Whenever demo data is active, display both the persistent sidebar `DEMO MODE ACTIVE` card and header `Demo Data` pill.
- **No Fabricated Policies:** In the Conflict Centre Evidence Box, mark any missing attendance/recording rule explicitly as `? Unverified` — never invent a policy.
