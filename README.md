<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/air-horizontal-dark.svg" />
  <img src="docs/assets/air-horizontal-light.svg" alt="AIR logo" width="320" />
</picture>

# All in Rubik

**A speedcubing timer and a Rubik's cube learning app, in one monorepo.**

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev)
[![PWA](https://img.shields.io/badge/PWA-offline_ready-5A0FC8?logo=pwa&logoColor=white)](#)
[![Deployed on Vercel](https://img.shields.io/badge/deployed_on-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)

<a href="https://air-cubelap.vercel.app"><img src="https://img.shields.io/badge/⏱️_Open_CubeLap-air--cubelap.vercel.app-2563EB?style=for-the-badge" alt="Open CubeLap" /></a>
<a href="https://air-cubelore.vercel.app"><img src="https://img.shields.io/badge/📚_Open_CubeLore-air--cubelore.vercel.app-16A34A?style=for-the-badge" alt="Open CubeLore" /></a>

[Apps](#-apps) · [Screenshots](#-screenshots) · [Quick start](#-quick-start) · [Scripts](#-scripts) · [Project structure](#-project-structure) · [Tech stack](#-tech-stack)

</div>

---

## 📦 Apps

<table>
<tr>
<td width="50%" valign="top">

### ⏱️ CubeLap — timer

A csTimer-style timer for daily practice.

- **Four input methods:** keyboard, smart cube, smart timer, typing
- **Smart hardware:** GAN smart cubes over Bluetooth, GAN and Stackmat timers
- **WCA scrambles** for every official event, with a 2D/3D preview
- **WCA inspection** with voice alerts at 8s and 12s
- **Stats:** ao5, ao12, ao100, best, mean, with editable stat cards
- **Charts:** time graph, time distribution, 14-day consistency
- **Solve replay** and CFOP step analysis for smart-cube solves
- **Drag-and-drop cards** into left, bottom, or right zones around the timer
- Sessions, penalties (+2 / DNF), notes, import and export

</td>
<td width="50%" valign="top">

### 📚 CubeLore — learning

Learn methods and drill algorithms.

- **Academy:** step-by-step lessons with an interactive 3D cube
- **Beginner method** and a **notation** guide
- **CFOP catalog:** F2L, OLL, PLL with case diagrams
- **Search** across all algorithm sets
- **Trainer** with per-case progress tracking
- **PLL recognition** drills
- Optional **CubeLore API** that serves the catalog

</td>
</tr>
</table>

Both apps install as PWAs and keep all data in the browser (IndexedDB). No account is needed.

## 📸 Screenshots

<p align="center">
  <img src="docs/assets/screenshots/drag.gif" alt="Dragging timer cards between the left, right and bottom zones" width="860" />
  <br />
  <sub><b>Drag and drop layout</b> · grab a card by its grip and drop it in the left, right or bottom zone. Empty zones show a drop target while you drag.</sub>
</p>

<table>
<tr>
<td width="50%"><img src="docs/assets/screenshots/timer.gif" alt="CubeLap timer: hold space, release to start, press to stop" /></td>
<td width="50%"><img src="docs/assets/screenshots/cards.gif" alt="Card menu with move, add and remove options" /></td>
</tr>
<tr>
<td align="center"><sub><b>Timer</b> · hold <kbd>Space</kbd>, release to start, press to stop. The interface hides while timing.</sub></td>
<td align="center"><sub><b>Card menu</b> · move a card to another zone, add a card or remove one.</sub></td>
</tr>
<tr>
<td colspan="2" align="center"><img src="docs/assets/screenshots/cubelore.gif" alt="Browsing CubeLore from the home page into 3x3 algorithm sets" width="860" /></td>
</tr>
<tr>
<td colspan="2" align="center"><sub><b>CubeLore</b> · pick a puzzle and browse its algorithm sets (CFOP, Roux, ZBLL and more).</sub></td>
</tr>
</table>

## 🚀 Quick start

> **Requirements:** Node.js `22.18+` or `24.2+` (the API runs TypeScript directly with Node), npm 10+.

```bash
git clone https://github.com/quangcaa/all-in-rubik.git
cd all-in-rubik
npm install
npm run dev
```

| App             | Dev server            | Preview               |
| --------------- | --------------------- | --------------------- |
| ⏱️ CubeLap      | http://localhost:5173 | http://localhost:4173 |
| 📚 CubeLore     | http://localhost:5174 | http://localhost:4174 |
| 🔌 CubeLore API | http://127.0.0.1:5175 | —                     |

To run CubeLore together with its API:

```bash
npm run dev:cubelore:full
```

> [!TIP]
> Smart cube and smart timer connections use Web Bluetooth. Use a Chromium-based browser on `localhost` or HTTPS.

## 📜 Scripts

| Command                     | What it does                                   |
| --------------------------- | ---------------------------------------------- |
| `npm run dev`               | Start CubeLap and CubeLore                     |
| `npm run dev:cubelap`       | Start CubeLap only                             |
| `npm run dev:cubelore`      | Start CubeLore only                            |
| `npm run dev:cubelore:api`  | Start the CubeLore API only                    |
| `npm run dev:cubelore:full` | Start CubeLore and its API                     |
| `npm run build`             | Type-check `shared`, then build every app      |
| `npm run build:cubelap`     | Build CubeLap                                  |
| `npm run build:cubelore`    | Build CubeLore                                 |
| `npm test`                  | Run tests in every workspace                   |
| `npm run test:<name>`       | Run one workspace: `cubelap`, `cubelore`, `cubelore:api`, `shared` |
| `npm run lint`              | Lint with oxlint                               |
| `npm run preview`           | Serve the production builds                    |

## 📁 Project structure

```text
all-in-rubik/
├── apps/
│   ├── cubelap/          # Timer app
│   │   └── src/
│   │       ├── features/
│   │       │   ├── timer/      # Timer, scrambles, cards, charts, hardware timers
│   │       │   ├── bluetooth/  # Smart cube and smart timer connections
│   │       │   ├── trainer/    # Algorithm trainer
│   │       │   ├── stats/      # Average calculations
│   │       │   └── settings/   # Settings dialog, data import/export
│   │       ├── store/          # Zustand stores (settings, card layout)
│   │       └── db/             # Dexie (IndexedDB) storage
│   ├── cubelore/         # Learning app
│   │   └── src/features/
│   │       ├── learn/          # Academy, beginner, notation, CFOP catalog
│   │       └── trainer/        # Practice, PLL recognition
│   └── cubelore-api/     # Node HTTP server for the catalog
├── packages/
│   └── shared/           # UI components, algorithm data, formula tools, global CSS
└── docs/                 # Design notes
```

## 🧰 Tech stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=react,ts,vite,tailwind,nodejs,vitest,pwa&theme=dark" alt="Tech stack icons" />
</p>

| Area             | Tools                                                                                |
| ---------------- | ------------------------------------------------------------------------------------ |
| 🎨 UI            | React 19, React Router 7, Tailwind CSS 4, Radix UI, lucide icons                     |
| 💾 State         | Zustand (persisted settings), Dexie (IndexedDB)                                      |
| 🧊 Cube          | [cubing.js](https://js.cubing.net/cubing/) for scrambles and 3D, `gan-web-bluetooth` |
| 📊 Charts        | Recharts                                                                             |
| 🖐️ Drag and drop | dnd-kit                                                                              |
| ⚡ Build         | Vite 8, vite-plugin-pwa, TypeScript 7                                                |
| ✅ Quality       | Vitest, happy-dom, oxlint                                                            |

## 📖 Documentation

Design notes live in [`docs/`](docs):

- [Timer display](docs/timer-display.md)
- [UI dialogs](docs/ui-dialogs.md)
- [Rubik Academy](docs/rubik-academy.md)
- [Formula player evaluation](docs/formula-player-evaluation.md)

## 🤝 Contributing

1. Create a branch from `main`.
2. Make your change and add tests where it makes sense.
3. Run `npm run lint`, `npm test`, and `npm run build` before opening a pull request.
4. Use [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `refactor:`, ...).

## 🙏 Acknowledgements

- [csTimer](https://cstimer.net) for the timer layout ideas
- [cubing.js](https://github.com/cubing/cubing.js) for scrambles and the 3D cube
- [gan-web-bluetooth](https://github.com/afedotov/gan-web-bluetooth) for GAN device support
- [DSEG](https://www.keshikan.net/fonts-e.html) for the 7-segment timer font
