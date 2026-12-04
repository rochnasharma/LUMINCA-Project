# LUMINCA — Design Specification

## Visual Direction
LUMINCA uses a **warm cream & soft pastel academic workspace** aesthetic (informed by `/reference/new-theme-tokens.md` and `/reference/studysync-analysis.md`) designed for calm daytime and late-evening study clarity. Elevated crisp-white glass cards sit over a soft `#FAF8F4` paper canvas and `#F4F1EA` left sidebar with soft Mint, Lavender, Sky Periwinkle, and Buttercream semantic highlights.

## Colour Palette
| Role | Hex | Usage |
|---|---|---|
| Warm Paper (Canvas) | `#FAF8F4` | Primary viewport background across Landing, Sign-In, and Workspace |
| Soft Alabaster (Shell/Nav) | `#F4F1EA` | Sidebar navigation, tablet/mobile headers, bottom mobile bar |
| Crisp White (Card Surface) | `#FFFFFF` | Forms, workflow cards, sign-in card, task rows |
| Active Nav / Warm Track | `#EAE7DF` / `#F8F6F0` | Active sidebar highlight, inner rows, filter tracks, empty states |
| Hairline Border | `#EAE4D9` / `#DFD8CA` | `1px` warm borders across cards, inputs, and dividers |
| Focus Ring / Accent | `#6B95D6` | Periwinkle blue keyboard focus & selected highlight |
| Primary Action Fill | `#252A36` / `#D6E4F8` | Charcoal ink CTAs & soft sky-periwinkle secondary triggers |
| Pastel Mint / Lavender / Sky / Cream | `#EAF5EE`, `#F1EEFC`, `#EBF3FD`, `#FCF7DF` | Feature highlights, summary KPI strip, and overview cards |
| Primary / Secondary / Muted Text | `#252A36` / `#5B6273` / `#8A909E` | High-contrast readable charcoal typography hierarchy |
| Low Confidence / High Urgency | `#FCDAD7` (text `#B4362B`) | Low topic confidence & High-importance / Overdue pills |
| Medium Confidence / Importance | `#FDE6C4` (text `#965710`) | Medium confidence & Medium-importance / Due-soon pills |
| High Confidence / Low Urgency | `#D8EBE0` (text `#226042`) | High topic confidence & schedule-fit confirmation |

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
  - `.luminca-glass-card` and `.luminca-glass-card-interactive` provide uniform `16px`–`20px` crisp white elevated cards (`#FFFFFF`, warm border `#EAE4D9`, diffused shadow) with restrained `220ms` hover elevation.
  - `.luminca-input` standardizes warm `#F8F6F0` form controls transitioning cleanly to `#FFFFFF` with a `3px` periwinkle focus ring (`#6B95D6`).
  - `.luminca-view-enter` (`220ms`, directional `±8px` horizontal slide) and `.luminca-reveal` (`200ms`) animate tab transitions, inline forms, alerts, and plan outputs cleanly while disabling motion automatically under `@media (prefers-reduced-motion: reduce)`.
- **ReactDrops (`reactdrops.dev`)**: Selective, restrained visual depth only:
  - `TopographicFlow`: Subtle warm `paper` preset backdrop (`#FAF8F4`, `hover={0}`, `grain={0}`) fading smoothly into canvas behind Landing, Sign-In, and `AppShell`.
  - `ChromaticButton`: Reserved selectively for primary plan triggers (`Open Daily Plan`, `Generate Daily Plan`) with charcoal-periwinkle tones and `entrance="none"`.
  - `LiquidGlassLogo`: Integrated in the Landing page Hero showcase using dark-ink mark (`public/logo-mark.svg`), `theme="light"`, `background="#F4F1EA"`, `tileColor="#FFFFFF"`, `logoColor="#252A36"`, and `ending="logo"` (honouring `prefers-reduced-motion` and image fallback).
  - `LiquidGlassOrb`: `250px` light frosted glass orb positioned on the right of the Dashboard hero (`baseColor="#faf8f4"`, `colorA="#252a36"`, `colorB="#5f86c2"`, `colorC="#b6a8e8"`, `pointer-events-none`, `audioLevel={0}`), reflecting real deterministic planner states (`idle`, `thinking` during generation, `success`, `error`) without simulating an AI assistant or requesting microphone access.
  - `SoapBubble` (`Bubble UI`): Single shared `SoapBubbleMaterial` context on `AppShell` (`backdrop={pageRef}`, `data-theme="light"`, `LIGHT_BUBBLE_MATERIAL` with `environment="soft"`, `glintIntensity={0}`, `windowTwin={false}`) driving WebGL soap-bubble surfaces and buttons exclusively across leftward UI elements (`LUMINCA` brand container, navigation pills with active/inactive states, `Local Browser Storage` panel, and left-column hero/form actions) while keeping central cards clean `#FFFFFF` surfaces.
