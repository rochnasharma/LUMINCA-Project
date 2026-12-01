# ReactDrops Design & Token Research (`/reference/tokens.md`)

> **Sources Inspected**: Live stylesheet from `https://reactdrops.dev` (`root-Cv2qwc2E.css`, `index-D7CIcJmo.css`), `https://github.com/crisjavr/reactdrops` (`README.md`, `docs/soap-bubble.md`), and installed ReactDrops component sources (`chromatic-button.css`, `topographic-flow.css`, `topographic-presets.ts`, `liquid-glass-logo.css`, `liquid-glass-logo-renderer.ts`, `liquid-glass-orb.css`).
>
> **Intent**: Capture empirical design tokens and material properties for reference only. LUMINCA adapts structural precision and restrained glass depth onto its own **dark navy & midnight-blue** palette without cloning ReactDrops branding or monochrome themes.

---

## 1. Typography and Weights
- **Font Families (ReactDrops Site)**:
  - Primary UI / Body (`--font-sans`): `'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif` (variable weight `100–900`, `font-display: swap`).
  - Display Headings (`@font-face`): `'Plus Jakarta Sans'`, weights `600` (SemiBold) and `700` (Bold).
  - Monospace (`--font-mono`): `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`.
- **Measured Type Scale & Tracking**:
  - Hero Display Title (`h1`): `clamp(2.5rem, 4.1vw, 4.75rem)` (`hero-5`) / `clamp(33px, 3.11vw, 54px)` (`hero-6` / `.standout-section h2`), weight `600`, `line-height: 1.13`–`1.16`, tight tracking `letter-spacing: -0.0325em`.
  - Mobile Display Title (`<=1024px` / `<=700px`): `clamp(33px, 5.4vw, 38px)`, weight `600`, `line-height: 1.16`.
  - Section Body / Description: `clamp(15px, 1.2vw, 17px)` (`16px` / `line-height: 24px` in `.standout-copy > p`), `letter-spacing: 0.32px` or `normal`.
  - Button Label (`.chromatic-button`, `.standout-all-drops`): `14px`–`15px`, weight `400`, `line-height: 20px`, `letter-spacing: -0.13px`.
  - Liquid Glass Logo Default Wordmark: `fontSize: 64`, `fontWeight: 850`, `fontStretch: 'expanded'`, `letterSpacing: -0.01`.
- **LUMINCA Adaptation**: Keep `Plus Jakarta Sans` + `Inter`/system sans and `JetBrains Mono` (`tabular-nums`) for study minutes, due dates, and priority scores.

## 2. Background Colours
- **ReactDrops Light Theme (`:root`)**:
  - `--theme-background`: `#ffffff`
  - `--theme-surface-soft`: `#e5e5e5`
  - `--theme-section-dark`: `#171717`
  - `--theme-section-light`: `#d7d7d7`
- **ReactDrops Dark Theme (`:root[data-theme=dark]`)**:
  - `--canvas` / `--theme-background`: `#000000`
  - `--theme-surface-soft`: `#1d1d1d`
  - `--theme-section-light`: `#242424`
  - `--theme-surface-strong`: `#f2f2f2`
- **Component Dark Presets**:
  - `LiquidGlassLogo` dark theme: `background: '#000000'`, `tileColor: '#060c18'` (deep blue-black).
  - `TopographicFlow` `survey` preset: `backgroundColor: '#080909'`.
- **LUMINCA Midnight-Blue Mapping**: Avoid pure `#000000` void; use LUMINCA's layered dark navy canvas (`#050A18`), midnight shell (`#081024` / `#0A1328`), and deep slate-navy cards (`#0C162E`).

## 3. Accent Colours
- **ReactDrops Site**: Monochrome ink-first system (`--theme-ink: #171717` light / `#f2f2f2` dark; `--theme-ink-muted: #17171794` / `#f2f2f29e`; `--theme-ink-faint: #17171773` / `#f2f2f270`; focus outline `#126bdf` in carousel navigation).
- **ReactDrops Component Accents**:
  - `ChromaticButton` default fallback pigment: `#b126ff` (overridable via `color`, `color2`, `color3`).
  - `LiquidGlassOrb` cool presets: `azure` (`baseColor: '#3898ff'`, `colorA: '#5d027e'`, `colorB: '#fff0f0'`, `colorC: '#e0d7ea'`), `indigo` (`baseColor: '#386aff'`), `tide`, `monochrome`.
  - `TopographicFlow` presets: `ocean` (`#0d3c5d` → `#075778` → `#3088ae`, lines `#d9fff5`), `survey` (lines `#b9bcba`, accent `#eeeeeb`).
- **LUMINCA Mapping**: Use luminous sky/cyan (`#38BDF8`), royal cobalt (`#1D4ED8` / `#2563EB`), and semantic status accents (`#FB7185` Low confidence/urgent, `#FBBF24` Medium, `#34D399` High).

## 4. Spacing
- **Base Unit**: `--spacing: 0.25rem` (`4px`).
- **Page & Section Gutters (Fluid `clamp`)**:
  - `--surface-padding`: `clamp(1.25rem, 2.8vw, 2.75rem)` (`20px` to `44px`).
  - `--mobile-page-gutter`: `clamp(1.25rem, 5vw, 2rem)` (`20px` to `32px`).
  - `--hero-5-gutter`: `max(clamp(2rem, 8vw, 9.5rem), calc((100vw - 82rem) / 2))`.
  - Section vertical rhythm: `.rd-section` `padding-block: 4.5rem` on mobile (`<=600px`), `.standout-section` `padding: 160px 36px 20px` on wide desktop.
  - Grid / Action gaps: `--hero-5-gap: clamp(1rem, 1.25vw, 1.5rem)`, `.bento-tile` padding `1.6rem` (tablet) / `1rem` (mobile), `feature-bento` mobile gap `9px`, button stack gap `14px`–`18px`.

## 5. Card Surfaces
- **Bento & Frame Surfaces**:
  - `.hero-5-frame`: `background: var(--theme-surface-soft)`, `border-radius: clamp(0.65rem, 0.9vw, 0.75rem)` (`10.4px`–`12px`), `aspect-ratio: 16/9`, `isolation: isolate`, `overflow: hidden`.
  - `.hero-6-ticker-item`: `border-radius: 12px`, `background: var(--theme-surface-soft)`.
  - `.standout-interface`: `border-radius: 16px`.
  - `.bento-tile`: `border-radius: 9px` on mobile (`<=600px`).
  - `.hero-card-shell`: `fill: var(--theme-background)`, `stroke: var(--theme-border-strong)`, `stroke-width: 1.35px`.

## 6. Borders and Shadows
- **Borders**:
  - Hairline border tokens: `--theme-border: #1717171f` (light) / `#f2f2f224` (dark); `--theme-border-strong: #1717172e` / `#f2f2f233`; `--guide: #48484821` / `#f2f2f22e`.
  - Button borders: `1px solid transparent` on pill triggers (`.standout-all-drops`), `border: 0` on WebGL `.chromatic-button`.
- **Shadows**:
  - Soft elevation: `box-shadow: 0 4px 12px #00000012` on interactive focus states.
  - Luminous focus shadow: `0 0 20px #ffffff61, 0 3px 10px #0003`.
  - Chromatic fallback depth: `inset 0 -2px 7px color-mix(in srgb, var(--chromatic-button-color) 40%, transparent)` and `inset 2px 0 6px color-mix(...)`.

## 7. Glass Material Properties
- **Chromatic Button (`chromatic-button.tsx`)**:
  - WebGL2 spherical projection (`projectionScale: 174.7`, `feather: 100`, `intensity: 1.4`, `grain: 0.105`) with CSS `radial-gradient` + `color-mix` fallback when WebGL is inactive.
- **Liquid Glass Logo (`liquid-glass-logo-renderer.ts`)**:
  - Spectral integration over `BANDS = 32` wavelengths (`400–700nm`), physical glass dispersion (`glassIor`), optical `depth: 1.2`, `dispersion: 1`, `relief: 1`, `caustics: 1`, `highlights: 1`, `bloom: 0.55`, `echoTint: 0.5`, `tileColor: '#060c18'` (dark theme).
- **Liquid Glass Orb (`liquid-glass-orb.tsx`)**:
  - `FluidGlassGradient` base: `refraction: 0.65`, `reflection: 1.3`, `dispersion: 1`, `relief: 2.94`, `softness: 0.31`, `grain: 0.3`, `distortion: 0.8`.
- **Bubble UI (`docs/soap-bubble.md`, reference only)**:
  - Thin-film Airy reflectance (`n = 1.333`, 16 wavelengths `385–715nm`), `glass: 0.95` (Rainbow glass on dark), `iridescence: 2`, `filmScale: 4.85`, `refraction: 0.55`, `seeThrough: 0.3`; requires `html-to-image` DOM backdrop rasterization unless using `surface="liquid-glass"`.

## 8. Animation Durations
- **Theme transition**: `--theme-transition-duration: 0.42s` (`420ms`).
- **Default UI transition**: `--default-transition-duration: 0.15s` (`150ms`).
- **Chromatic Button**: `transform` / `background-position` hover `220ms`, `blur-up` entrance `700ms`, `zoom` entrance `600ms`.
- **Topographic Flow**: canvas entrance fade `800ms`.
- **Liquid Glass Orb**: GSAP scale/opacity entrance `duration: 1.2s`, `delay: 0.15s`.
- **Liquid Glass Logo**: scripted sequence `liquidGlassLogoDuration = 3.3s` (logo settles by `1.8s`).
- **Bubble UI (documented)**: Menu open `500ms`, close `340ms`, label sharpen `65–240ms`.

## 9. Easing and Transitions
- `--ease-out`: `cubic-bezier(0, 0, 0.2, 1)`
- `--ease-in-out` / `--theme-transition-ease`: `cubic-bezier(0.4, 0, 0.2, 1)`
- **Decelerating Reveals**:
  - `cubic-bezier(0.22, 1, 0.36, 1)` (Topographic Flow entrance `800ms`; `.standout-all-drops` `700ms` pill transitions)
  - `cubic-bezier(0.16, 1, 0.3, 1)` (Chromatic Button `blur-up` / `zoom` entrances; `.hero-scroll-wheel-visual` `650ms`)
  - GSAP `power4.out` (Liquid Glass Orb mount reveal)
  - Catmull-Rom keyframe spline + smoothstep (`LiquidGlassLogo` droplet/lens timeline)

## 10. Hover and Focus States
- **Keyboard Focus (`:focus-visible`)**:
  - Consistent `2px solid` outline (`var(--theme-ink)` on site, `#d8b8ff` on default ChromaticButton, `#126bdf` on carousel buttons) with `outline-offset: 4px`–`6px`.
  - Interactive pills/cards use surface elevation (`var(--theme-surface-soft)`) + subtle shadow (`0 4px 12px #00000012`) on `:hover` / `:focus-visible`.
- **Pointer-Gated Hover**:
  - `@media (hover: hover)` guards lift transforms (e.g., `translateY(-2px)` on `ChromaticButton` `brighten` mode) so touch devices do not get stuck hover states.
  - `@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)` gates precision pointer animations.

## 11. Responsive Behaviour & Breakpoints
- **Observed CSS Breakpoints (`root-Cv2qwc2E.css` & `index-D7CIcJmo.css`)**:
  - Tailwind standard breakpoints: `40rem` (`640px`), `48rem` (`768px`), `64rem` (`1024px`), `80rem` (`1280px`), `96rem` (`1536px`).
  - Custom layout breakpoints: `<=1024px` (or `<=1366px` coarse pointer) switches hero 2-column split to stacked column; `<=1000px` collapses multi-area bento grid to 2 columns; `<=760px` / `<=700px` / `<=640px` / `<=600px` switch to single-column mobile grids, hide secondary labels (`span` inside compact nav items), and clamp padding/headings cleanly.
- **LUMINCA Target Viewports**:
  - `1440px` (Desktop): Persistent left sidebar + single clean workspace canvas.
  - `768px` (Tablet): Top navigation bar + 2–3 column responsive cards.
  - `390px` (Mobile): Compact top bar + fixed bottom 4-tab bar + single-column cards (`min-h-[44px]` targets).

---

## 12. Visual Observations from Reference Screenshots (`/reference/screenshots/`)
- `reactdrops-bubble-ui-desktop.jpg`: Desktop catalog layout uses a quiet, airy 3-zone structure (category rail left, clean rounded stage center with subtle `1px` border, page index right), generous whitespace, and small top-right pill controls (`Pause`, expand).
- `reactdrops-bubble-ui-elements-grid.png`: Element selection cards use rounded `12px` frames, muted gray preview backgrounds, crisp `1px` active borders on the selected card (`Showcase`), and restrained labels below each tile.
- `reactdrops-fluid-typing-controls.jpg`: Preview stage includes inline `Preview / Code / Prompt` tabs and compact desktop/tablet/mobile viewport toggles cleanly separated from the `Controls` section below.
- `reactdrops-liquid-glass-orb.jpg`: Demonstrates high-frequency grain (`0.3`), specular rim caustics, and prismatic dispersion on a spherical surface—visually rich as an atmospheric focal accent, though semantically tied to AI voice states.
- `reactdrops-fan-gallery.jpg` & `reactdrops-depth-field-hero.jpg`: Illustrate how ReactDrops separates high-motion showcase stages from clean editorial typography (`Plus Jakarta Sans` weight `600`, tight display tracking, pill CTAs).

