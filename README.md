# SE Project – Frontend

React frontend for the [SE Project Rule Engine backend](https://github.com/GiovanniCasella99/SE_project_Gruppo11).

---

## Overview

A web UI for managing automation rules on a local Windows machine.
Two sections are exposed to the user:

| Section | Description |
|---|---|
| **Alarms** | TIME-triggered rules that show a popup message or play a sound |
| **Programs** | TIME-triggered rules that launch an installed application |

Rule firing events are pushed from the backend via **Server-Sent Events** so the alarm popup appears in real time without polling.

---

## Requirements

- **Node.js 18+**
- **Backend running** at `http://localhost:8080` — see [SE_project_Gruppo11](https://github.com/GiovanniCasella99/SE_project_Gruppo11)

---

## Getting started

```bash
cd frontend
npm install
npm run dev
```

The app is available at **`http://localhost:5173`**.

The Vite dev server proxies all `/api` requests to `http://localhost:8080`, so no CORS configuration is needed during development.

---

## Tech stack

| | |
|---|---|
| Framework | React 19 + TypeScript |
| Build tool | Vite 8 |
| Styling | Tailwind CSS v4 |
| Components | shadcn/ui (Radix UI primitives) |
| Data fetching | TanStack Query v5 |
| Forms | React Hook Form + Zod |
| Routing | React Router v7 |
| Icons | Lucide React |

---

## Project structure

```
frontend/
├── public/
└── src/
    ├── api/
    │   ├── rulesApi.ts          CRUD calls to /api/rules
    │   └── fsApi.ts             Program list from /api/fs/programs
    ├── components/
    │   ├── ui/                  shadcn/ui primitives (Button, Input, Dialog, …)
    │   ├── AlarmPopup.tsx       Modal shown when a MESSAGE alarm fires (SSE-driven)
    │   └── FileBrowserDialog.tsx Searchable list of installed apps for program picker
    ├── hooks/
    │   └── useRuleFiredEvents.ts EventSource hook – subscribes to /api/events
    ├── lib/
    │   ├── alarmPresets.ts      Built-in Windows audio presets (Chimes, Ding, Chord)
    │   └── utils.ts             cn() helper (clsx + tailwind-merge)
    ├── pages/
    │   ├── AlarmList.tsx        Card grid of alarm rules
    │   ├── AlarmForm.tsx        Create / edit an alarm
    │   ├── ProgramList.tsx      Card grid of scheduled program rules
    │   └── ProgramForm.tsx      Create / edit a scheduled program
    ├── types.ts                 Shared TypeScript types (Rule, Trigger, Action, …)
    └── App.tsx                  Router, QueryClientProvider, SSE subscription, nav
```

---

## Backend API summary

All requests go through the Vite proxy — use `/api` paths directly.

| Path | Description |
|---|---|
| `GET /api/rules` | List all rules |
| `POST /api/rules` | Create a rule |
| `PUT /api/rules/:id` | Update a rule |
| `DELETE /api/rules/:id` | Delete a rule |
| `PATCH /api/rules/:id/toggle` | Toggle active/inactive |
| `GET /api/events` | SSE stream of rule-fired events |
| `GET /api/fs/programs` | List of installed Microsoft Store apps |

Full API documentation is in the backend repository.

---

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server at `http://localhost:5173` |
| `npm run build` | Type-check and build to `frontend/dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
