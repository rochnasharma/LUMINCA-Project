# ReactDrops Component Shortlist & Evaluation (`/reference/component-shortlist.md`)

> **Evaluation Criteria**:
> 1. Strict alignment with `LUMINCA-Rochna.pdf` (3 Must-have groups only: Subjects/Topics/Confidence, Academic Tasks, Available Time & Daily Plan).
> 2. Zero fake AI or AI-chatbot cues (`LUMINCA-Rochna.pdf` explicit exclusion).
> 3. Minimal dependencies and Karpathy simplicity (no speculative bloat or heavy DOM capture).
> 4. Uncompromised legibility on dark navy (`#050A18`) & midnight-blue (`#0C162E`) surfaces.

---

## Evaluation Matrix

| Component | Registry Status | Dependencies | Verdict for LUMINCA | Target Placement (If Used) |
|---|---|---|---|---|
| **Topographic Flow** | Installed (`src/components/topographic-flow.tsx`) | None | **USE (Selective Backdrop)** | Subtle ambient header/top backdrop in `AppShell` (`opacity: 0.22`, `hover: 0`, `grain: 0`), fading into `#050A18` |
| **Chromatic Button** | Installed (`src/components/chromatic-button.tsx`) | None | **USE (Selective Primary CTA)** | Primary plan CTA only (`Open Daily Plan` on Dashboard, `Generate Daily Plan` on Daily Plan screen) with midnight-azure palette |
| **Liquid Glass Logo** | Installed (`src/components/liquid-glass-logo.tsx`) | None | **HOLD / OPTIONAL BRAND SLOT ONLY** | Do **not** place in compact sidebar (`248px`) or mobile header (`56px`) due to `min-height: 16rem` and `3.3s` splash pacing; use only if a dedicated custom-sized brand showcase slot is desired later |
| **Liquid Glass Orb** | Installed (`src/components/liquid-glass-orb.tsx`) | `gsap` | **DO NOT INTEGRATE IN UI** | Built specifically for AI assistant voice/agent states (`idle`/`listening`/`thinking`/`speaking`); conflicts with LUMINCA's strict **no fake AI / no AI chatbot** rule |
| **Bubble UI** | **Not Installed** (Evaluated via docs/registry) | `html-to-image` | **DO NOT INSTALL / SKIP** | Heavy `html-to-image` DOM re-capture during CRUD updates + rainbow soap-film wobble reduces readability for dense academic tasks and forms |

---

## Detailed Recommendations

### 1. Topographic Flow — **Keep (Already Integrated in Shell)**
- **Why it fits**: Calm, cartographic survey lines in deep cobalt/sky (`#1e3a8a` / `#38bdf8`) reinforce LUMINCA's "navigation through competing academic priorities" metaphor without competing with text.
- **Guardrails**: Keep `pointer-events: none`, `hover={0}`, `animateEntrance={false}`, and a smooth gradient mask into `#050A18`.

### 2. Chromatic Button — **Keep (Selective Primary CTA)**
- **Why it fits**: Adds subtle optical depth to the single most important action in the student journey ("Generate Daily Plan" / "Open Daily Plan") while remaining an accessible native `<button>`.
- **Guardrails**: Never use on secondary actions, table/row buttons, or edit/delete controls (those remain clean shadcn/ui `Button` components). Use `entrance="none"` so primary actions respond immediately.

### 3. Liquid Glass Logo — **Keep Installed, Evaluate Sparingly**
- **Why caution is needed**: Out of the box, `.liquid-glass-logo` enforces `min-height: 16rem` (`256px`) and runs a `3.3s` droplet-to-wordmark reveal tuned for marketing landing intros. Putting a `256px`-tall animated logo into a daily planner sidebar or above-the-fold task workspace would push core controls down on `768px` and `390px` screens.
- **If used later**: Only mount with a custom LUMINCA emblem SVG, dark navy `tileColor="#0C162E"`, transparent/matched background, and an explicit compact wrapper only if it does not push primary workflow cards off-screen. Otherwise, leave unused to keep the planner crisp and fast.

### 4. Liquid Glass Orb — **Do Not Use in MVP UI**
- **Why it does not fit**: Even though the registry files are installed per the prior step, `LiquidGlassOrb` (`FluidAgentOrb`) encodes AI-assistant voice states (`listening`, `thinking`, `speaking`, `searching`) and defaults its accessible label to `"AI assistant: ..."`. Using it in LUMINCA would imply an AI tutor/chatbot, which `LUMINCA-Rochna.pdf` explicitly excludes (`Won't have: AI chatbot or automatic subject tutoring`) and the engineering rules prohibit (`Do not use fake AI functionality`).
- **Recommendation**: Keep unmounted from MVP screens (or remove if you later decide to prune unused `gsap` bundle weight).

### 5. Bubble UI — **Skip Installation**
- **Why it does not fit**: Requires `html-to-image` DOM rasterization and applies dynamic soap-film wobble/refraction across buttons, inputs, and switches. Standard shadcn/ui primitives (`Button`, `Card`, `Badge`, clean form controls) give higher legibility, faster interaction, and zero DOM-capture jitter for academic forms and priority lists.

---

## Recommended Next Step (For User Review)
- Keep **Topographic Flow** + **Chromatic Button** as LUMINCA's selective ReactDrops accents.
- Leave **Bubble UI** uninstalled.
- Confirm whether you want **Liquid Glass Logo** omitted from the compact sidebar/header (recommended for usability on `390px`/`768px`), and confirm leaving **Liquid Glass Orb** unmounted (since LUMINCA has no AI assistant/chat).
- Once Chrome remote debugging (`chrome://inspect/#remote-debugging`) is enabled, capture the reference screenshots into `/reference/screenshots/` and proceed to **Milestone 2** when ready.
