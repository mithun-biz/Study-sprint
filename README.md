<div align="center">

# Study Sprint

<div align="center">

[![Live Demo](https://img.shields.io/badge/Live_App-Open_Study_Sprint-4f46e5?style=for-the-badge)](https://mithun-biz.github.io/Study-sprint/)
[![IAIB 2026](https://img.shields.io/badge/IAIB_2026-StudySprint-0ea5e9?style=for-the-badge)](https://github.com/mithun-biz/Study-sprint)
[![Offline First](https://img.shields.io/badge/Storage-100%25_LocalStorage-10b981?style=for-the-badge)](#iaib-2026-rules--privacy-compliance)

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Bundler-646CFF?logo=vite&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)

**[Launch Live App](https://mithun-biz.github.io/Study-sprint/)** · **[Source Code](https://github.com/mithun-biz/Study-sprint)** · **[2–3 Min Walkthrough Video](ADD_YOUR_VIDEO_LINK_HERE)**

*No login. No backend. No API keys. Works on desktop (`1440px`) and mobile (`390px`), including Incognito mode.*

</div>

---

## Overview

**Study Sprint** turns daily study logs into immediate, actionable revision feedback. Students often lose track of where their study hours go, which subjects have been neglected, and which topics still carry low confidence.

Study Sprint solves this completely offline in the browser with strict input validation, timezone-safe local-calendar math, dynamic date-aware Smart Alerts, interactive Recharts analytics, a drift-free flip-clock timer with built-in Focus Soundscapes, an Exam Countdown tracker, an onboarding tour bot (**Studo**), and a deterministic offline **StudyBot**.

---

## Screenshots

### Desktop & Tablet Workspace (*Warm Paper — Sunlit Archival Library*)

| Dashboard, KPIs & Smart Alerts | Study Time per Subject & Activity Trend Charts |
| :---: | :---: |
| <img src="screenshots/Screenshot_2026-12-19-21-30-50-94_bf4e3515e0f5b7143d28533a71ccd2ab.jpg" alt="Desktop Dashboard" width="100%" /> | <img src="screenshots/Screenshot_2026-12-19-22-30-29-53_bf4e3515e0f5b7143d28533a71ccd2ab.jpg" alt="Desktop Analytics Charts" width="100%" /> |
| **Study History & Multi-Criteria Filters** | **Flip-Clock Focus Timer & Focus Soundscapes** |
| <img src="screenshots/Screenshot_2026-12-19-21-30-53-26_bf4e3515e0f5b7143d28533a71ccd2ab.jpg" alt="Desktop Study History" width="100%" /> | <img src="screenshots/Screenshot_2026-12-19-21-30-55-56_bf4e3515e0f5b7143d28533a71ccd2ab.jpg" alt="Desktop Focus Timer" width="100%" /> |
| **Exam Countdown & Daily Revision Pace** | **Floating Offline StudyBot Assistant** |
| <img src="screenshots/Screenshot_2026-12-19-21-30-59-61_bf4e3515e0f5b7143d28533a71ccd2ab.jpg" alt="Desktop Exam Countdown" width="100%" /> | <img src="screenshots/Screenshot_2026-12-19-22-30-03-24_bf4e3515e0f5b7143d28533a71ccd2ab.jpg" alt="Desktop Floating StudyBot" width="100%" /> |

### Mobile Experience (*Observatory Indigo — Responsive `390px` Layout*)

| First-Time Tour (`Studo`) | Mobile Dashboard | Floating Offline `StudyBot` |
| :---: | :---: | :---: |
| <img src="screenshots/IMG_20261219_224754.jpg" alt="Studo First-Time Guide Bot" width="220" /> | <img src="screenshots/IMG_20261219_224913.jpg" alt="Mobile Dashboard" width="220" /> | <img src="screenshots/IMG_20261219_224930.jpg" alt="Mobile StudyBot" width="220" /> |

| Filterable History Cards | Mobile Flip-Clock Timer | Mobile Exam Countdown |
| :---: | :---: | :---: |
| <img src="screenshots/IMG_20261219_224856.jpg" alt="Mobile Study History" width="220" /> | <img src="screenshots/IMG_20261219_224834.jpg" alt="Mobile Focus Timer" width="220" /> | <img src="screenshots/IMG_20261219_224811.jpg" alt="Mobile Exam Countdown" width="220" /> |


| Filterable History Cards | Mobile Flip-Clock Timer | Mobile Exam Countdown |
| :---: | :---: | :---: |
| <img src="screenshots/IMG-20261219-WA0003.jpg" alt="Mobile Study History" width="220" /> | <img src="screenshots/IMG-20261219-WA0004.jpg" alt="Mobile Focus Timer" width="220" /> | <img src="screenshots/IMG-20261219-WA0005.jpg" alt="Mobile Exam Countdown" width="220" /> |

---

## Core Requirements Coverage (F1–F6)

Every mandatory feature from the **IAIB 2026 StudySprint Problem Statement** is implemented and verified on both desktop and mobile:

| Req | Feature | Implementation in Study Sprint |
| :---: | :--- | :--- |
| **F1** | **Add Study Session & Validation** | Hybrid `YYYY-MM-DD` + Calendar Date Picker (blocks future dates, supports full-year backlogging), AM/PM Clock Selector, Subject picker with inline custom subjects, optional Topic, touch-safe CSS `scroll-snap` Minutes Picker + presets + direct numeric input, and required `1–5` Confidence selector (`Shaky` → `Confident`). |
| **F2** | **Persistent Saved History** | Persisted in browser `localStorage` (`study_sprint_v1_state`) with schema sanitization and safe fallback. Deterministically sorted newest-first (`date DESC`, `startTime DESC`, `createdAt DESC`). Renders as a structured table on desktop and stacked action cards on mobile. |
| **F3** | **Edit & Delete with Live Updates** | In-place editing via the validated session modal; Delete triggers a **5-second Undo toast** that restores the exact record (`id` and `createdAt`). All KPIs, charts, weekly progress, Smart Alerts, Exam Countdown bars, and StudyBot rankings recalculate immediately. |
| **F4** | **Filter & Search** | Simultaneous (`AND`) filtering across live Subject/Topic search, Subject dropdown, Confidence (`1–5`), and Date Range presets (`All Time`, `Last 7 Days`, `Last 30 Days`, `This Year`, `Custom` with `From > To` inline warning), plus one-click **Clear Filters** and live total summary (e.g., `Showing 22 sessions · 20:35 total`). |
| **F5** | **Weekly Goal & Dashboard** | Clean 0-session empty state with **Log First Session** CTA and one-click sample data (**Riya**). Features 4 tabular-numeral KPI cards (**Studied (Last 7 Days)**, **Weekly Goal Progress** with inline **Edit Goal**, **Weakest Subject** by lowest recorded confidence, **Study Streak** with 7-day flame strip) and 2 interactive Recharts visualizations (**Study Time per Subject** across `Last 7 Days` / `Last 30 Days` / `Full Year` / `All Time` + **Activity Trend** across `7-Day` / `30-Day` / `12-Month`). |
| **F6** | **Dynamic Date-Aware Smart Alerts** | Live Dashboard alert cards + top-bar Notifications Bell popover: **Neglected Subject** alerts (`>=` configurable threshold days, e.g., *"You haven't studied Science for 4 days. Time to revise it!"*) with one-tap **Log {Subject}**, **Weekly Target Gap** alerts with **Start Focus**, **Protect Your Streak**, and **Exam Pace** reminders—configurable between *Playful* and *Direct & Minimal* tones. |

---

## Calculation Accuracy & Validation Rules

| Area | Guarantee |
| :--- | :--- |
| **Rolling 7-Day Week ("This Week")** | Strictly calculates today + the 6 preceding local calendar days (`new Date(year, month - 1, day)` + integer calendar-day arithmetic) to eliminate UTC timezone off-by-one bugs. |
| **Minutes Validation** | Strictly rejects blank input, `0`, negative numbers, decimals, non-numeric text, and values `> 1440`. |
| **Date Validation** | Blocks future/impossible dates on session logging and flags invalid custom filter ranges (`From > To`) inline. |
| **Confidence Rating** | Enforces required integer ratings from `1` to `5`; Weakest Subject surfaces the subject with the lowest recorded confidence. |
| **Instant Reactivity** | Adding, editing, or deleting any session immediately updates or dismisses Smart Alerts, recalculates weekly remaining hours, and updates exam pacing. |

---

## Optional Bonus Features

All four optional bonus categories from the problem statement are implemented, plus onboarding and workspace personalization:

* **Exam Countdown Tracker** — Add, edit, and delete upcoming exams with live days remaining, target vs. logged subject hours, required daily pace (e.g., `~0:46/day needed`), and one-tap **+ Log {Subject}** actions synced with Smart Alerts and StudyBot.
* **Flip-Clock Focus Timer, Soundscapes & Strict Focus Mode** — Split-flap study clock supporting **Pomodoro** (`25m / 5m`), **Timer**, and **Stopwatch** anchored to `Date.now()` deltas (zero drift), built-in **Focus Soundscapes** (`Off`, `Rain`, `Brown`, `Hearth`, `Waves`, `Calm`), Web Audio chimes, one-click pre-filled **Log Session**, and optional **Strict Focus Mode** (Fullscreen API with viewport lock fallback) tracking tab switches via `document.visibilitychange` (`0 / 3 switches`).
* **Study Streak & 3-Layer Reminders** — Daily streak counter (`Lit today` + personal best + 7-day strip), live In-App Smart Alerts, opt-in browser Web Notification API (with test trigger), and synthesized Web Audio chimes.
* **Offline Math StudyBot (Study Coach)** — Floating 100% deterministic TypeScript assistant using live dashboard data to compute a **Revision Priority Panel** (`(6 - avgConfidence) * 2 + min(daysSinceLastStudied, 14) + examUrgencyWeight`), highlight `#1 Focus` topics with `+ Log`, and answer quick prompts (`Plan a 60 min session`, `Which subject is my weakest?`) or free-text questions.
* **Studo (First-Time Guide Bot)** — Friendly offline onboarding robot on first launch that walks new users or judges through every core view in under a minute and optionally preloads **Riya's** sample study data.
* **Four Adaptive Study Environments (Light & Dark)** — **Observatory Indigo**, **Warm Paper**, **Slate Studio**, and **Botanical Sage**, each shifting color triads, card geometry, icons, chart palettes, and an adaptive HTML5 `AmbientCanvas` (respects `prefers-reduced-motion`, pauses when hidden, configurable `Off` / `Subtle` / `Vivid`).
* **Data Portability** — Lossless JSON Export/Import (**Merge** or **Replace** with schema validation), RFC 4180 CSV Export, Load Demo Data (**Riya**), and Clear All Data with confirmation.

---

## 60-Second Judge Walkthrough

1. **Open [https://mithun-biz.github.io/Study-sprint/](https://mithun-biz.github.io/Study-sprint/)** in a private/incognito window on laptop or phone (no login required).
2. **Start with Studo:** Keep **"Load sample study data (Riya)"** checked and click **Show Me Around →** (or **Skip Tour**) to populate the dashboard, charts, exams, and Smart Alerts immediately.
3. **Test Validation & Persistence (F1/F2):** Open **Log Session**, try entering `0`, `-15`, or a future date to verify strict rejection, then log a valid session and refresh the page to confirm `localStorage` persistence.
4. **Verify Live Recalculation (F3/F5/F6):** Tap **→ Log Science** on the neglected-subject Smart Alert and watch the alert clear, weekly hours update, and charts recalculate immediately; delete a session in **History** to test the **5-second Undo** toast.
5. **Explore Filters & Bonus Tools (F4 + Extras):** Filter history by subject, confidence, and date range, then open the **Focus Timer** (with Focus Soundscapes), **Exam Countdown**, and floating **StudyBot**.

---

## Tools, AI Assistants & Libraries Used

| Category | Tool / Library | Purpose |
| :--- | :--- | :--- |
| **AI App Builder / Assistant** | **Google AI Studio** (`aistudio-repository-template`) | AI-assisted scaffolding, UI iteration, and development *(add any other AI assistants used, e.g., Gemini, so this matches your submission form)* |
| **Frontend Framework** | **React 19** & **TypeScript** | Component architecture and strict type safety |
| **Build Tool** | **Vite** | Local development server and production bundler |
| **Styling** | **Tailwind CSS v4** | Utility-first styling wired to semantic CSS theme variables |
| **Data Visualization** | **Recharts** | Responsive, theme-aware bar and area analytics charts |
| **Icons** | **Tabler Icons (`@tabler/icons-react`)** | Consistent vector iconography across all themes and views |
| **Hosting & CI/CD** | **GitHub Pages & GitHub Actions** | Automated static deployment (`.github/workflows`) |

---

## Local Setup & Build

```bash
# 1. Clone the repository
git clone https://github.com/mithun-biz/Study-sprint.git
cd Study-sprint

# 2. Install dependencies
npm install

# 3. Run local development server
npm run dev

# 4. Build production bundle
npm run build
```

---

## Project Structure

```text
Study-sprint/
├── .github/workflows/   # Automated GitHub Pages build & deployment
├── screenshots/         # Desktop (Warm Paper) & Mobile (Observatory Indigo) UI captures
├── src/                 # React + TypeScript views, analytics, alerts, StudyBot & themes
├── index.html           # Application entry point
├── package.json         # Dependencies and build scripts
├── vite.config.ts       # Vite configuration
├── tsconfig.json        # TypeScript configuration
└── metadata.json        # App metadata
```

---

## IAIB 2026 Rules & Privacy Compliance

- [x] **Works on Laptop & Phone:** Responsive desktop sidebar layout and mobile bottom-tab navigation (`390px` verified).
- [x] **No Login or Sign-Up:** Opens straight into the app via the live URL, including in Incognito windows.
- [x] **100% Browser Storage:** Persists all data locally in `localStorage` with zero backend servers.
- [x] **Zero Secrets or API Keys:** No external API calls, passwords, or `.env` secrets anywhere in the repository.
- [x] **Fictional Data Only:** Optional demo data belongs solely to fictional student **Riya**.
- [x] **Rolling 7-Day Week:** "This week" strictly equals today plus the previous 6 local calendar days.
- [x] **Complete Tool Disclosure:** All libraries, frameworks, and AI tools used are listed above.
