# LUMINCA — New Design Template Tokens (`Warm Cream & Soft Pastel`)

> **Authoritative Visual Reference**: Extracted directly from the user-supplied Lumica light workspace template (`media_1796404729597_4fa3930a.jpg`). Replaces the earlier `#050A18` dark-navy theme site-wide across Landing, Sign-In, Sidebar, Dashboard, Subjects, Tasks, Daily Plan, cards, forms, and Bubble UI integration (`data-theme="light"`).

---

## 1. Colour Palette

| Role | Hex / Value | Usage |
|---|---|---|
| **Primary Background (Canvas)** | `#FAF8F4` | Main viewport background, Landing canvas, Sign-In backdrop |
| **Sidebar / Muted Surface** | `#F4F1EA` | Left navigation rail, top mobile bar, inset utility panels |
| **Elevated Card / Popover Surface** | `#FFFFFF` | Forms, workflow cards, dashboard widgets, sign-in card |
| **Subtle Inner Surface** | `#F8F6F0` | Inner list rows, stat tiles, segmented control tracks, empty states |
| **Active Navigation Surface** | `#EAE7DF` | Selected sidebar tab & highlighted neutral controls |
| **Hairline Border** | `#EAE4D9` | Primary `1px` card & sidebar divider borders |
| **Input Border** | `#DFD8CA` | Text inputs, selects, date & number controls (`#8FB2E6` on focus) |
| **Primary Ink** | `#252A36` | Headings, primary labels, active nav text, dark primary CTA ink |
| **Secondary Ink** | `#5B6273` | Supporting copy, descriptions, nav subtitles |
| **Muted Ink** | `#8A909E` | Placeholders, section eyebrows, subtle metadata |
| **Primary Pastel Blue CTA** | `#D6E4F8` (hover `#C4D9F6`, border `#B8CEF0`) | Soft sky-periwinkle primary/quick action buttons (`#1E2D47` ink) |
| **Rich Slate Accent CTA** | `#252A36` / `#31456A` | High-contrast dark ink CTA pills (`Get Started`, active filter pills, submit) |
| **Pastel Mint Sage** | `#D8EBE0` (`bg #EAF5EE`, border `#C3DFCE`, ink `#226042`) | Subjects & Confidence highlight, Low urgency/High confidence status |
| **Pastel Lavender** | `#E5DFF8` (`bg #F1EEFC`, border `#D3C9F2`, ink `#43356E`) | Academic Tasks / Study Timer highlight, Quiz badges |
| **Pastel Sky Periwinkle** | `#C9DDF6` (`bg #EBF3FD`, border `#B4CEF0`, ink `#1F3E68`) | Daily Plan highlight, focus rings, scheduled rank #1 accent |
| **Pastel Buttercream** | `#FAF2CC` (`bg #FCF7DF`, border `#EADFA6`, ink `#635116`) | Weekly overview / Time budget summary tiles & Medium-confidence warmth |
| **Status Coral (High Urgency / Low Confidence)** | `#FCDAD7` (`border #F4BCB7`, ink `#B4362B`) | High importance, Overdue warnings, Low topic confidence |
| **Status Amber (Medium)** | `#FDE6C4` (`border #F6D09B`, ink `#965710`) | Medium importance, Due today/soon, Medium topic confidence |

---

## 2. Typography, Radii & Elevation
- **UI Sans**: `"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif` (`500` nav/labels, `600` headings & card titles).
- **Mono**: `"JetBrains Mono", ui-monospace, monospace` with `font-variant-numeric: tabular-nums` for study minutes, due dates, KPI counts, and scores.
- **Corner Radii**:
  - Primary section cards & hero containers: `16px`–`20px` (`rounded-2xl`)
  - Inner tiles, rows & inputs: `10px`–`12px` (`rounded-xl` / `rounded-lg`)
  - Filter tabs & status badges: `9999px` (`rounded-full`) or `10px` pills
- **Shadows**:
  - Soft warm diffused card shadow: `0 10px 28px rgba(37, 42, 54, 0.055), inset 0 1px 0 rgba(255, 255, 255, 0.85)`
  - Hover elevation: `0 16px 36px rgba(37, 42, 54, 0.085)` with restrained `-1px` Y translation (`220ms cubic-bezier(0.22, 1, 0.36, 1)`)

---

## 3. ReactDrops & Bubble UI Compatibility
- **Bubble UI (`SoapBubbleMaterial`)**: Root `AppShell` uses `data-theme="light"` and `resolveBubbleMaterial('light', { tint: 'rgba(255, 255, 255, 0.62)' })`, enabling approved `LIGHT_BUBBLE_MATERIAL` (`iridescence: 0.5`, `oilCoverage: 0.73`, `oilEdgeFade: 2.33`, `clearCenter: 0.57`, `environment: 'soft'`, and `glintIntensity: 0`, `windowTwin: false`) without modifying official shaders or component code.
- **LiquidGlassLogo**: Uses `theme="light"`, `background="#FAF8F4"`, `tileColor="#EFECE4"`, `logoColor="#252A36"` with dark-ink `public/logo-mark.svg` fallback for clean light-surface rendering.
- **LiquidGlassOrb**: Uses light frosted glass palette (`baseColor="#faf8f4"`, `colorA="#252a36"`, `colorB="#6e92c9"`, `colorC="#b6a8e8"`) with `audioLevel={0}` and real deterministic planner states.
