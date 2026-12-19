# Study Sprint
***Live app url*** : https://mithun-biz.github.io/Study-sprint/

**Study Sprint** is a 100% offline, browser-based smart study planner built for the **IAIB 2026 StudySprint Screening Project**. It helps students log study blocks accurately, spot neglected subjects and weak topics early, track rolling 7-day goals, stay focused with a drift-free flip-clock timer, and plan exam revision pace—without requiring an account, backend server, or internet connection.

---
#Live app url : https://mithun-biz.github.io/Study-sprint/
---
## How Study Sprint Addresses the IAIB 2026 StudySprint Problem Statement

Students frequently lose visibility over which subjects they have neglected, which topics carry low confidence, and whether their rolling weekly study volume keeps pace with upcoming exams. **Study Sprint** solves this with:

- **Zero-friction offline logging & strict validation** so bad dates or malformed durations never corrupt analytics.
- **Strict local-calendar date math** (`new Date(year, month - 1, day)` + integer calendar-day arithmetic) eliminating UTC timezone off-by-one bugs across rolling 7-day, 30-day, and 12-month windows.
- **Immediate date-aware Smart Alerts** highlighting neglected subjects (`>=` configurable threshold days), weekly target gaps, active streaks at risk, and required daily minutes for upcoming exams.
- **Immersive physical study environments** that shift the entire workspace (Primary/Secondary/Tertiary color triads, card geometry, dynamic Tabler icons, charts, and subtle adaptive HTML5 particle motion) across Light and Dark modes.

---

## Complete Feature List

### Core Features (F1–F6)
- **F1 — Add Study Session Modal & Strict Validation**: Hybrid direct `YYYY-MM-DD` input + interactive Calendar Date Picker (disables future dates, supports full-year backlogging), Clock Time Selector (AM/PM), Subject selector with inline custom subject creation, optional Topic, touch-safe CSS `scroll-snap` Minutes Picker + quick presets + direct numeric input (strictly rejecting blank, `0`, negatives, decimals, non-numeric text, or `> 1440`), and required 1–5 Confidence segmented control.
- **F2 — Persistent Saved History (Newest First)**: Stored in `localStorage` under versioned key `study_sprint_v1_state` with schema sanitization and graceful fallback; deterministically sorted by `date DESC`, `startTime DESC`, `createdAt DESC`. Responsive table on desktop (`1440px`) and stacked cards on mobile (`390px`).
- **F3 — Edit & Delete with Instant Recalculation**: Edit any session in-place using the F1 modal; Delete includes a 5-second **Undo** toast restoring the exact record (`id` and `createdAt`). All Dashboard KPIs, charts, Smart Alerts, and StudyBot answers recalculate immediately.
- **F4 — Filter & Search Full-Year History**: Simultaneous (AND) filtering across live Subject/Topic search, Subject dropdown, Confidence level (`1–5`), and Date Range presets (`All Time`, `Last 7 Days`, `Last 30 Days`, `This Year`, `Custom` with `From > To` inline validation warning), plus Clear Filters and live matching summary.
- **F5 — Weekly Goal & Dashboard Analytics**: Clean 0-session empty state with **Log First Session** CTA and muted **Load sample data** link (fictional student **Riya**), personalized time-of-day greeting, toggleable Daily Motivation bar, 4 tabular-numeral KPI cards (7-Day Total, Weekly Goal Progress with inline **Edit Goal**, Weakest Subject by lowest recorded confidence, Study Streak with 7-day strip), and 2 theme-aware Recharts charts (Study Time per Subject + 7-Day / 30-Day / 12-Month Activity Trend).
- **F6 — Dynamic Date-Aware Smart Alerts**: Live Dashboard cards + top-bar Notifications Bell popover showing Neglected Subject alerts with one-tap **Log {Subject}**, Weekly Target Gap alerts with **Start Focus**, Streak Guardian, and Exam Pace reminders—configurable between *Playful* and *Direct & Minimal* tones.

### Bonus Features & Immersive Environments
- **Four Distinct Study Environments (Light & Dark Modes)**:
  - **Observatory Indigo** (*Deep Focus Space* — starlight dust motes with subtle proximity links)
  - **Warm Paper** (*Sunlit Archival Library* — golden motes drifting across diagonal window beams)
  - **Slate Studio** (*Architectural Blueprint Lab* — micro-grid glints and geometric diamond/crosshair particles)
  - **Botanical Sage** (*Quiet Greenhouse Sanctuary* — rising bioluminescent pollen wisps with sinusoidal sway)
  - Adaptive `AmbientCanvas` pauses when hidden, respects `prefers-reduced-motion`, and can be set to `Off` / `Subtle` / `Vivid`.
- **Flip-Clock Focus Timer & Strict Focus Mode**: Split-flap styled clock supporting **Pomodoro**, **Timer**, and **Stopwatch** anchored to `Date.now()` deltas, optional **Strict Focus Mode** (Fullscreen API with automatic viewport lock fallback) tracking tab switches strictly via `document.visibilitychange` (`0 / 3 switches`), Web Audio chimes, and one-click pre-filled **Log Session**.
- **Offline Math StudyBot**: 100% deterministic TypeScript engine featuring an auto-computed **Revision Priority Panel** (`(6 - avgConfidence) * 2 + min(daysSinceLastStudied, 14) + examUrgencyWeight`) and interactive Q&A chat with quick prompts and free-text questions.
- **Exam Countdown Tracker**: Add, edit, and delete exams with countdown days, logged subject hours, and daily minutes pace.
- **Settings & Data Management**: Profile name, environment switcher, 3-layer browser-native notifications (In-App Alerts, opt-in Web Notification API + test notification, synthesized Web Audio chimes), lossless JSON Export/Import (**Merge** or **Replace** with schema validation), RFC 4180 CSV Export, Load Demo Data (**Riya**), and Clear All Data with confirmation.

---

## Setup & Build Instructions

```bash
# Install dependencies
npm install

# Run local development server
npm run dev

# Build production bundle
npm run build
```

---

## Tools, AI Assistants & Libraries Used

- **React 19** & **TypeScript** — UI architecture and strict type safety
- **Vite** — Fast development server and production bundler
- **Tailwind CSS v4** — Utility-first styling wired to semantic CSS variables
- **Recharts** — Responsive, theme-aware bar and area analytics charts
- **Tabler Icons (`@tabler/icons-react`)** — Consistent vector iconography across all views
- **AI App Builder / Assistant**: Built with Google AI Studio.

---

## Privacy & Offline Architecture Confirmation

- **Zero Login / Zero Accounts**: Opens directly into the workspace with no authentication gates.
- **Zero Backend Server**: All logic, analytics, charts, Study bot queries, and timers execute locally in the browser.
- **Zero API Keys / Zero Secrets**: No external API calls, credentials, or `.env` secrets are required at runtime.
- **Fictional Sample Data Only**: All optional demo records belong to fictional student **Riya** and contain no real personal information.
