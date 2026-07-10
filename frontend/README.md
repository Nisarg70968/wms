# WMS Directory — React UI (Phase 1: Login Identity)

Vite + React + react-router-dom. Talks to the `wms-backend` API.

## Setup

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173, proxies /api -> http://localhost:4000
```

No `.env` needed for local dev — Vite's dev proxy (see `vite.config.js`)
forwards `/api/*` to the backend on port 4000. For a production build
pointing at a deployed API, copy `.env.example` to `.env` and set
`VITE_API_URL`.

## What's included

- **Login** — split-screen login styled around the "manifest" theme.
- **Dashboard** — role-aware stat cards (Employee sees totals across all
  tables; Importer sees their own agent count; Marketing Agent sees their
  own code).
- **Employees / Importers / Marketing Agents** — searchable, paginated
  directories with create/edit modals. Creating a record creates both the
  `users` login row and the profile row via one API call.
- **Geography** — tabbed countries / states / cities management with
  cascading filters.
- **User Types** — simple lookup table CRUD.
- **Change password** — self-service, also nudges anyone whose
  `must_change_password` flag is set (e.g. freshly seeded accounts).

## Design

Palette and type system live in `src/styles/global.css` as CSS variables —
ink/steel/linen/amber/rust/moss, Space Grotesk for display type, Inter for
body, IBM Plex Mono for codes. The signature element is the "manifest tag"
(`.manifest-tag`) — a shipping-tag-styled badge used for employee/agent
codes throughout the directory, echoing the warehouse subject matter.

Sidebar zones are numbered (01–06) like a warehouse floor directory and
show/hide based on the signed-in user's role.
