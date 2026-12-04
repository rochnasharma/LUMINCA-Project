# LUMINCA — Design Specification

## Visual Direction
LUMINCA uses a **midnight-blue & deep-navy academic workspace** aesthetic designed for focused late-evening and library study sessions. The interface prioritizes calm hierarchy, crisp typography, generous spacing, and high contrast rather than bright SaaS gradients or cluttered dashboard widgets.

## Colour Palette
| Role | Hex | Usage |
|---|---|---|
| Abyss Navy (Canvas) | `#050A18` | Primary application viewport background |
| Midnight Navy (Shell/Nav) | `#0A1328` | Sidebar navigation, top header, mobile bottom bar |
| Deep Slate Navy (Card) | `#0F1B36` | Primary cards, empty-state containers, form panels |
| Elevated Navy (Interactive) | `#16254A` | Hover states, nested topic rows, active tab pills |
| Hairline Border | `rgba(148, 163, 184, 0.16)` | Subtle 1px structural framing |
| Focus Ring / Accent | `#38BDF8` | Luminous sky-blue primary focus & active indicator |
| Primary Action Fill | `#2563EB` → `#1D4ED8` | High-contrast action buttons |
| Primary Text | `#F1F5F9` | Headings, task titles, key numbers |
| Secondary Text | `#94A3B8` | Labels, metadata, empty-state descriptions |
| Muted Text | `#64748B` | Captions, structural hints |
| Low Confidence / High Urgency | `#FB7185` (bg `rgba(244,63,94,0.14)`) | Low topic confidence & high-importance/overdue badges |
| Medium Confidence / Medium Importance | `#FBBF24` (bg `rgba(245,158,11,0.14)`) | Medium confidence & medium-importance badges |
| High Confidence / Ready State | `#34D399` (bg `rgba(16,185,129,0.14)`) | High topic confidence & schedule-fit confirmation |

## Typography
- **Display & UI Sans**: `Plus Jakarta Sans`, `Inter`, system sans-serif — clean geometric clarity for subject and task titles.
- **Numeric / Time Mono**: `JetBrains Mono`, monospace with `tabular-nums` for minute budgets, duration estimates, and dates.

## Layout & Responsive Breakpoints
1. **Desktop (`1440px`)**:
   - Persistent `248px` left navigation rail with brand identity, 4 primary views (`Dashboard`, `Subjects`, `Tasks`, `Daily Plan`), and a compact workspace readiness indicator.
   - Main content canvas (`max-w-5xl`, `px-10 py-8`) with breathable vertical rhythm and structured cards.
2. **Tablet (`768px`)**:
   - Collapses left rail into a compact top navigation header with segmented links across all 4 views.
   - Responsive 2-column summary grids (`grid-cols-1 md:grid-cols-2`).
3. **Mobile (`390px`)**:
   - Minimal top brand bar (`56px`) + fixed bottom 4-tab navigation bar (`Dashboard`, `Subjects`, `Tasks`, `Daily Plan`) with `44px+` touch targets and safe padding above the tab bar.

## Selective ReactDrops & shadcn/ui Usage
*(Informed by `/reference/tokens.md`, `/reference/animation-research.md`, and `/reference/component-shortlist.md`.)*
- **shadcn/ui**: Minimal core primitives only (`Button`, `Card`, `Badge`, `Input`, `Label`) styled onto dark navy CSS custom properties.
- **Typography & Microinteractions (`src/index.css`)**:
  - `.luminca-glass-card` and `.luminca-glass-card-interactive` provide consistent `16px` (`rounded-2xl`) section cards with subtle top-edge sky highlights and restrained `220ms` hover elevation.
  - `.luminca-input` standardizes dark `#081024` form controls and smooth `200ms` sky-blue focus rings (`#38BDF8`).
  - `.luminca-view-enter` (`220ms`, directional `±8px` horizontal slide) and `.luminca-reveal` (`200ms`) animate tab transitions, inline forms, alerts, and plan outputs cleanly while disabling motion automatically under `@media (prefers-reduced-motion: reduce)`.
- **ReactDrops (`reactdrops.dev`)**: Selective, restrained visual depth only:
  - `TopographicFlow`: Low-opacity (`0.22`), `hover={0}`, `grain={0}` ambient contour backdrop behind `AppShell`, fading smoothly into `#050A18` so text and cards stay crisp.
  - `ChromaticButton`: Reserved selectively for primary plan triggers (`Open Daily Plan`, `Generate Daily Plan`) with midnight-azure tones and `entrance="none"`.
  - `LiquidGlassLogo`: Full-screen pure-black (`#000000`) once-per-tab-session intro (`luminca.v1.introSeen` in `sessionStorage`) using custom LUMINCA brand SVG (`/logo.svg`), `ending="logo"`, native sphere-to-tile optical entrance (`1.75s` finish time), brief hold, and smooth dashboard transition (honouring `prefers-reduced-motion` and image fallback).
  - `LiquidGlassOrb`: `250px` monochrome glass orb positioned on the right of the Dashboard hero (`md:flex-row` on desktop/tablet, stacked vertically on mobile, `pointer-events-none`, `audioLevel={0}`), reflecting real deterministic planner states (`idle`, `thinking` during generation, `success`, `error`) without simulating an AI assistant or requesting microphone access.
  - `SoapBubble` (`Bubble UI`): Single shared `SoapBubbleMaterial` context on `AppShell` (`backdrop={pageRef}`, `data-theme="dark"`) driving WebGL soap-bubble surfaces and buttons exclusively across leftward UI elements (`LUMINCA` brand container, navigation pills with active/inactive states, `Local Browser Storage` panel, and left-column hero/form actions) while preserving midnight-navy `#0C162E` central content cards and avoiding unprompted dummy controls.
