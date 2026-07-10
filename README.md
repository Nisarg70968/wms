# WMS — Phases 1-5: Login Identity, Roles, Permissions, Warehouses, Transporters

Full-stack scaffold for your warehouse management system, built on five
layered SQL phases:
1. `01_login_identity.sql` — user_types, countries/states/cities, users, employees, importers, marketing_agents
2. `02_roles_management.sql` — roles, user_roles
3. `03_permissions_management.sql` — modules, permission_actions, permissions, role_permissions
4. `04_warehouse_management.sql` — warehouses, warehouse_user_roles
5. `05_transporters_management.sql` — vehicle_types, transporters, vehicles

```
wms/
  backend/     Node.js + Express + PostgreSQL (plain pg) API
  frontend/    React (Vite) admin UI
```

## Quick start

**1. Backend**
```bash
cd backend
npm install
cp .env.example .env      # set DATABASE_URL to your Neon/Postgres instance
npm run migrate             # runs sql/01_...05_*.sql in order
npm run seed                 # creates user_types, admin login, baseline roles/modules/actions
npm run dev                  # http://localhost:4000
```

## What's in each phase (admin UI)

- **Roles** (`/roles`) — CRUD for roles (GLOBAL or WAREHOUSE scope) plus a "Manage users" modal to assign/revoke roles on a user.
- **Permissions** (`/permissions`) — tabs for Modules, Actions, Permissions, and a Role Matrix screen to grant/revoke individual permissions per role.
- **Warehouses** (`/warehouses`) — CRUD with geography + manager picker, plus a "Manage access" modal to scope WAREHOUSE-role users to specific warehouses.
- **Transporters** (`/transporters`) — tabs for Transporters, Vehicle Types, and Vehicles (owned by a transporter).

All five new admin routes are gated behind `requireRole('Employee')`, matching the phase-1 auth model (the schema's finer-grained roles/permissions are data you manage here, but route access itself is still by `user_types.name` for now — wire `requireRole` to check `role_permissions` once you're ready to enforce it).


**2. Frontend** (in a second terminal)
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Log in with `admin@wms.local` / `Admin@12345` — you'll be prompted to
change it right away since `must_change_password` is set on the seeded
account.

## How it maps to your schema

- One `users` row per login, one `user_types` row selecting Employee /
  Importer / Marketing Agent — the API creates both the `users` row and the
  matching profile row (employees / importers / marketing_agents) in a
  single transaction whenever you add someone through the UI.
- Soft delete is respected everywhere (`deleted_at`/`deleted_by`); removing
  a record from the UI deactivates the login rather than hard-deleting it.
- Geography (countries → states → cities) is a shared cascading picker used
  wherever a profile has an address.

## Next phases

When you're ready to add phase 02+ of the schema, drop the new `.sql` file
into `backend/sql/` — `npm run migrate` runs files in filename order and
skips anything already applied, so you can keep building on this the same
way you did with Marigold.
