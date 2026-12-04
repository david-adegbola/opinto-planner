# Design System Specification — UEF Intelligent Course Planner

- **Figma Source of Truth:** [UEF Intelligent Course Planner — Prototype & Design System](https://www.figma.com/design/u5aZKwSuHxuovuLHkngcii)
- **Pages:**
  - `01 · Design System & Tokens` (Variable Collections, Styles, Specimen & Core Components)
  - `02 · Desktop Screens (1440px)` (Auth/Onboarding + all 7 core screens)
  - `03 · Mobile Screens (390px)` (Dashboard, Timetable, Conflict Centre, Scenario Compare)
- **Aesthetic Direction:** Gen-Z Lifestyle Academic App — Warm Oatmeal/Cream canvas paired with Joensuu Forest Bioeconomy (Deep Pine / Sage) and Data Science (Cobalt) accents.

---

## 1. Color Tokens (`Color` Variable Collection — Light & Dark Modes)

| Semantic Token | CSS Variable (`WEB` syntax) | Light Mode Hex | Dark Mode Hex | Usage |
|---|---|---|---|---|
| `bg/canvas` | `var(--color-bg-canvas)` | `#FAF8F3` | `#121815` | Main application canvas |
| `bg/surface` | `var(--color-bg-surface)` | `#FFFFFF` | `#1B2420` | Bento cards, modals, drawers |
| `bg/subtle` | `var(--color-bg-subtle)` | `#F3EFE6` | `#162F24` | Secondary pills, subtle inner blocks |
| `bg/sidebar` | `var(--color-bg-sidebar)` | `#1E3F31` | `#162F24` | Desktop navigation rail & mobile floating pill nav |
| `border/default` | `var(--color-border-default)` | `#EAE5DC` | `#2B3832` | 1px card borders & subtle dividers |
| `text/primary` | `var(--color-text-primary)` | `#18221D` | `#FAF8F3` | Headings & primary copy |
| `text/secondary` | `var(--color-text-secondary)` | `#68746D` | `#8C9790` | Captions, metadata, timestamps |
| `text/on-dark` | `var(--color-text-on-dark)` | `#FFFFFF` | `#FAF8F3` | Labels on Deep Pine rail & primary CTAs |
| `major/bg` | `var(--color-major-bg)` | `#E7F0EA` | `#162F24` | Major (*SuFoBe*) session block & pill fill |
| `major/accent` | `var(--color-major-accent)` | `#2D5F4A` | `#CBE0D2` | Major text, borders, active nav highlight |
| `minor/bg` | `var(--color-minor-bg)` | `#EBF1FF` | `#1B2420` | Minor (*Data Science*) session block & pill fill |
| `minor/accent` | `var(--color-minor-accent)` | `#2D5BFF` | `#D0DFFF` | Minor text & left-border accent |
| `conflict/critical-bg` | `var(--color-conflict-critical-bg)` | `#FFF0EC` | `#1B2420` | Critical overlap card/block fill |
| `conflict/critical` | `var(--color-conflict-critical)` | `#D94A2B` | `#FAD5CB` | Critical conflict text, borders, count badge |
| `conflict/warning-bg` | `var(--color-conflict-warning-bg)` | `#FFF7E6` | `#1B2420` | High/Moderate warning, travel risk, Demo badge fill |
| `conflict/warning` | `var(--color-conflict-warning)` | `#C97A10` | `#F7E0B0` | Warning & travel buffer text/accents |
| `status/resolved-bg` | `var(--color-status-resolved-bg)` | `#EAF7EE` | `#1B2420` | Resolved conflict, verified fact, synced pill fill |
| `status/resolved` | `var(--color-status-resolved)` | `#1F7A4C` | `#CBE0D2` | Verified/resolved text & recommended scenario border |

---

## 2. Typography Scale

| Text Style | Font Family | Weight / Style | Size / Line-Height | Usage |
|---|---|---|---|---|
| `Display/Hero` | `Fraunces` | SemiBold (`600`) | `34px / 42px` | Dashboard greetings, ECTS hero metric, Auth headline |
| `Heading/H1` | `Fraunces` | SemiBold (`600`) | `26px / 34px` | Page titles, mobile day headers, active conflict headline |
| `Heading/H2` | `Plus Jakarta Sans` | Bold (`700`) | `20px / 28px` | Bento card titles, section headings |
| `Heading/H3` | `Plus Jakarta Sans` | SemiBold (`600`) | `16px / 22px` | Course titles, conflict list items, option card headers |
| `Body/Default` | `Plus Jakarta Sans` | Regular (`400`) | `14px / 20px` | Descriptions, pros/cons, help copy |
| `Body/Medium` | `Plus Jakarta Sans` | Medium (`500`) | `14px / 20px` | Nav labels, buttons, primary list rows |
| `Caption/Meta` | `Plus Jakarta Sans` | Medium (`500`) | `12px / 16px` | Badges, room/building metadata, timestamps |
| `Mono/Metric` | `JetBrains Mono` | Medium (`500`) | `13px / 18px` | Times (`10:15–12:00`), ECTS (`28 / 30`), overlap minutes, masked URLs (`tabular-nums`) |

---

## 3. Spacing, Radii & Elevation

- **Spacing (`Spacing & Radius` collection):**
  - `--space-xs: 4px`, `--space-sm: 8px`, `--space-md: 16px`, `--space-lg: 24px`, `--space-xl: 32px`
- **Border Radii:**
  - `--radius-sm: 8px` (compact tags)
  - `--radius-md: 14px` (session blocks, inner list rows, buttons)
  - `--radius-lg: 20px` (bento cards)
  - `--radius-xl: 24px` (hero containers & modals)
  - `--radius-full: 999px` (pills, mobile floating bottom nav)
- **Elevation (`Effect Styles`):**
  - `Shadow/BentoCard`: `0 4px 16px 0 rgba(24, 34, 29, 0.06)`
  - `Shadow/FloatingNav`: `0 10px 28px -4px rgba(24, 34, 29, 0.14)`

---

## 4. Core Reusable Components (Page 1 Library)
- `Badge/Major` (`Major · SuFoBe`)
- `Badge/Minor` (`Minor · Data Science`)
- `Badge/Critical` (`● Critical Overlap`)
- `Badge/Warning` (`▲ Travel Risk`)
- `Badge/Resolved` (`✓ Resolved`)
- `Badge/DemoData` (`Demo Data · UEF Joensuu`)
- `Badge/UEFFeed` (`UEF Lukkarikone Feed`)
- `Button/Primary` (Deep Pine `#1E3F31`, white text, `12px` radius)
- `Button/Secondary` (White surface, `1.5px` warm stone border, `12px` radius)
