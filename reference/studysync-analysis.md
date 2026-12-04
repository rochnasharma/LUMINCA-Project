# StudySync Reference Analysis (`sepia-tidy-28582245.figma.site/#/assignments`)

> **Inspection Source**: User-provided screenshot of StudySync (`media_1796404729560_7ef72fc0.jpg` at `http://sepia-tidy-28582245.figma.site/#/assignments`). Only directly observed sections, widgets, and interactions are documented below; unseen routes are noted rather than guessed.

---

## 1. Left Sidebar Structure Observed
- **Brand Header**: App icon mark + `StudySync` wordmark.
- **Student Identity Card**: Initials badge (`RK`), name (`Rochna Sharma`), academic subtitle (`Computer Science · Sem 4`).
- **Sidebar Sections**:
  1. `Dashboard`
  2. `My Schedule`
  3. `Assignments` *(active row rendered with dark pill background & crisp white text)*
  4. `Study Goals`
  5. `Rewards`
  6. `Analytics`
  7. `Notifications` *(badge `3`)*
  8. `Profile`
- **Bottom Sidebar Module**:
  - `Smart scheduler is active` summary card (`"Your week is optimized through Friday."`, `"View schedule →"` shortcut)
  - `Preferences` link + version label (`v2.4`).

---

## 2. Main Screen Inspected: `Assignments` (`Assignment Manager`)
- **Top Header Bar**:
  - Eyebrow (`STUDYSYNC`) + Page label (`Assignments`)
  - Global search input (`Search tasks, subjects..` with `⌘ K` indicator), notification icon, and avatar pill (`RK`).
- **Section Header & Primary Action**:
  - Title: `Assignment Manager`
  - Subtitle: `"StudySync protects your deadlines and schedules work before it becomes urgent."`
  - Right CTA: `+ Add assignment` button.
- **Summary KPI Strip (3 cards)**:
  1. `ACTIVE ASSIGNMENTS`: numeric count (`4`) + context (`Across 5 subjects`)
  2. `DUE THIS WEEK`: numeric count (`3`) + urgency count (`1 critical priority`)
  3. `DEADLINE PROTECTION`: status (`✓ Active`) + rule summary (`All tasks finish 24h early`)
- **Task List Toolbar**:
  - Filter tabs: `All` (active), `Critical`, `Important`, `Regular`
  - Inline filter search: `Search assignments`
- **Assignment Row Anatomy**:
  - Left accent stripe, subject/task icon container, title + priority pill (`CRITICAL`, `IMPORTANT`, `REGULAR`)
  - Subtitle metadata: Subject name · Estimated duration (`Mathematics · Estimated 1h 30m`) + subtle horizontal progress indicator
  - Right metadata: `SUBMISSION` deadline & countdown (`Tomorrow, 11:59 PM` / `Due tomorrow`, `3 days remaining`, etc.), secondary scheduled slot note, and overflow action button (`...`).

---

## 3. Adaptation Mapping into LUMINCA

| StudySync Pattern | Adaptation Decision for LUMINCA | Target LUMINCA Section |
|---|---|---|
| Top KPI Strip (3 summary cards) | **Adapted**: Show genuine `Active Tasks` (across X subjects), `Due This Week` (with High-priority count), and `Total Study Load` (`Xh Ym` sum of durations) using real saved tasks | `Academic Tasks` |
| Priority Filter Pills (`All` + levels) | **Adapted**: Filter saved tasks by `All`, `High`, `Medium`, `Low` importance | `Academic Tasks` |
| Inline Search (`Search assignments`) | **Adapted**: Real-time filter across task title and subject name | `Academic Tasks` |
| Dense Scannable Task Row + Countdown | **Adapted**: Left importance accent stripe, type + importance pills, subject + duration metadata, deadline countdown badge, inline Edit & Delete | `Academic Tasks` |
| Sidebar quick overview + next action shortcut | **Adapted**: Preserved `Dashboard`, `Subjects & Topics`, `Academic Tasks`, `Daily Plan` navigation + `Local Browser Storage` panel with quick shortcuts | `Dashboard` & `AppShell` |
| `Rewards`, `Analytics`, `Notifications (3)` | **Excluded**: Outside LUMINCA's 3 Must-have MVP groups (`LUMINCA-Rochna.pdf`) | — |
| `Study Goals`, `Profile`, `Preferences` | **Excluded**: Non-MVP scope; LUMINCA retains Subjects/Topics, Tasks, and Daily Plan + optional Sign-In screen | — |
| Synthetic `"24h early"` auto-protection claims | **Excluded**: Replaced with transparent, deterministic `40/25/25/10` scoring & explicit time-cap math | `Daily Plan` |
