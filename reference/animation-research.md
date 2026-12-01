# ReactDrops Animation & Interaction Research (`/reference/animation-research.md`)

> **Scope**: Technical analysis of animation mechanisms, rendering architecture, GPU/CPU constraints, fallbacks, and accessibility compliance across the five evaluated ReactDrops components.

---

## 1. Architecture Summary by Component

| Component | Rendering Engine | Extra Runtime Deps | Entrance / Loop Motion | Pointer Interaction | Reduced Motion Behaviour |
|---|---|---|---|---|---|
| **Topographic Flow** | Canvas 2D contour engine | None | `800ms` fade-in (`cubic-bezier(0.22, 1, 0.36, 1)`); continuous slow field morph (`speed`) | 5 optional hover modes: `rings`, `spread`, `swirl`, `ripple`, `drag` (disableable with `hover={0}`) | Skips entrance animation; respects `paused` / `prefers-reduced-motion` |
| **Chromatic Button** | WebGL surface + CSS fallback | None | `blur-up` (`700ms`, `blur(10px)`) or `zoom` (`600ms`, `scale(0.65)`); subtle continuous pigment flow | `brighten` (`translateY(-2px)` on `@media (hover: hover)`), `spotlight` pointer tilt, `flow`, `none` | Disables CSS transitions, entrance animations, and lift/spotlight transforms |
| **Liquid Glass Logo** | WebGL2 (GLSL ES 3.00, 32 spectral bands) + fallback | None | Scripted `3.3s` Catmull-Rom timeline: droplet morphs to lens plate (`1.8s`), reveals wordmark, clears | None (playback API: `play`, `pause`, `seek`, `replay`) | Freezes / pauses synced video and respects reduced motion |
| **Liquid Glass Orb** | WebGL height-field shader + GSAP entrance | `gsap` | `1.2s` GSAP scale (`0.08 → 1`) + opacity reveal (`power4.out`, `0.15s` delay); 7 agent state profiles | `interactive={false}` forced by `FluidAgentOrb`; responds to `audioLevel` (`0–1`) | Immediately reveals without GSAP entrance; resets `scale: 1; translate: none` |
| **Bubble UI** | Shared WebGL2 context + `html-to-image` DOM rasterizer | `html-to-image` | `20fps` film drift when idle; `500ms` menu open / `340ms` close; spring thumb & `1.36x` button press swell | Rayleigh–Lamb outline wobble (`l=2, l=3`) on enter/move/leave; nearby buttons bridge via liquid neck | Static frosted surface (`prefers-reduced-transparency`); disables wobble, press swell & morph |

---

## 2. Detailed Behavioural Findings

### A. Topographic Flow (`topographic-flow.tsx`, `topographic-flow.css`)
- **Canvas Isolation**: Uses `isolation: isolate` with `.topographic-flow-canvas` (`pointer-events: none`, `z-index: 1`) beneath `.topographic-flow-content` (`z-index: 3`).
- **Performance & Readability**: Because contours run on Canvas 2D with `pointer-events: none` and configurable `opacity`, `speed`, `density`, and `grain`, it does not block scrolling or intercept clicks. Setting `animateEntrance={false}`, `grain={0}`, `hover={0}`, and low opacity (`0.18–0.22`) eliminates visual jitter behind study lists.

### B. Chromatic Button (`chromatic-button.tsx`, `chromatic-button.css`)
- **Native Control Semantics**: Renders a genuine `<button>` (`ButtonHTMLAttributes<HTMLButtonElement>`), preserving keyboard focus, `disabled` (`opacity: 0.45`, `cursor: not-allowed`), and form submission behaviour.
- **Fallback Resilience**: When WebGL is unavailable (`:not(:has([data-renderer='webgl']))`), falls back to a multi-stop CSS `radial-gradient` with `color-mix` inset highlights.
- **Focus Safety**: Always renders a clear `2px solid` `:focus-visible` ring with `5px` offset.

### C. Liquid Glass Logo (`liquid-glass-logo.tsx`, `liquid-glass-logo-renderer.ts`)
- **Container Sizing Constraint**: `.liquid-glass-logo` sets `min-height: 16rem` (`256px`) in CSS by default, tuned for full hero logo reveals rather than compact `40px` sidebar/mobile nav emblems.
- **Optical Pipeline**: Samples 32 wavelengths across `400–700nm` with `maxDpr` capped at `2`. Includes a clean HTML fallback container (`.liquid-glass-logo-fallback`) if WebGL2 context creation fails.

### D. Liquid Glass Orb (`liquid-glass-orb.tsx`, `liquid-glass-orb.css`)
- **Domain Coupling**: Exports `FluidAgentOrb` aliased as `LiquidGlassOrb`. Its `agentOrbStates` (`idle`, `listening`, `thinking`, `searching`, `speaking`, `success`, `error`) and default `aria-label` (`"AI assistant: ..."`) are specifically engineered for conversational voice/AI agents, coupled with GSAP `IntersectionObserver` + `MutationObserver` entrance choreography.

### E. Bubble UI (`docs/soap-bubble.md` — Reference Inspection Only)
- **DOM Capture Overhead**: With `backdrop`, uses `html-to-image` to re-rasterize the captured subtree whenever DOM nodes or element dimensions change. In a productivity CRUD app where subjects, topics, tasks, and plan blocks are frequently added, edited, and reordered, DOM-capture triggers repeated rasterization work.
- **Visual Deformability**: Default press swell (`1.36x`) and iridescent thin-film bands are expressive for showcase controls, but reduce typographic stillness and contrast for dense academic metadata (due dates, minute durations, confidence badges).

---

## 3. Accessibility & Motion Rules Adopted for LUMINCA
1. **No text on moving refraction**: Never place task titles, due dates, or confidence badges directly over refracting/warping shaders.
2. **Respect `prefers-reduced-motion`**: Keep ambient backgrounds slow (`speed <= 0.4`) and avoid `blur-up` entrance delays (`entrance="none"`) on core action buttons so primary actions feel instant.
3. **Preserve high contrast on `#050A18` / `#0C162E`**: Pair any ReactDrops depth element with solid or high-opacity midnight surfaces (`#0C162E`) and crisp `#F1F5F9` / `#94A3B8` text.
