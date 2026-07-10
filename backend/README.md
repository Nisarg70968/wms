# WMS API — Phase 1: Login Identity

Node.js + Express + PostgreSQL (plain `pg`, no ORM) — matches the style used
in your Marigold and Janani projects.

## Setup

```bash
cd backend
npm install
cp .env.example .env
# edit .env with your Neon/Postgres DATABASE_URL and a real JWT_SECRET
npm run migrate   # runs sql/01_login_identity.sql
npm run seed       # creates user_types + an admin login
npm run dev        # starts on http://localhost:4000
```

Default admin login after seeding: `admin@wms.local` / `Admin@12345`
(`must_change_password` is set to true — the UI forces a password change).

## Structure

```
sql/                     Schema files, run in filename order by npm run migrate
src/
  config/env.js          Loads and validates environment variables
  db/pool.js             pg Pool + query()/withTransaction() helpers
  db/migrate.js           Simple migration runner (tracks applied files)
  db/seed.js              Seeds user_types + one admin employee
  middleware/auth.js      requireAuth (JWT) + requireRole (user_type check)
  middleware/errorHandler.js  Central error handler incl. Postgres error codes
  controllers/            One file per resource
  routes/                 One file per resource, mounted in app.js
  utils/                  AppError, asyncHandler, jwt, password, pagination
```

## API summary

| Method | Path | Notes |
|---|---|---|
| POST | /api/auth/login | email + password -> JWT |
| GET | /api/auth/me | current user + profile |
| POST | /api/auth/change-password | |
| GET/POST | /api/user-types | lookup table |
| GET/POST | /api/geo/countries, /states, /states?country_id=, /cities?state_id= | |
| GET/POST/PUT/DELETE | /api/employees | Employee role only |
| GET/POST/PUT/DELETE | /api/importers | Employee manages; Importer can update own |
| GET/POST/PUT/DELETE | /api/marketing-agents | Employee + Importer |

All routes except `/api/auth/login` require `Authorization: Bearer <token>`.

Creating an employee/importer/marketing agent creates the `users` login row
and the profile row in a single transaction (matches the ISA structure in
your schema — one login, one profile, one user_type).

## Next phases

Drop `02_*.sql`, `03_*.sql` etc. into `sql/` as you build them out — `npm run
migrate` will pick them up in order and skip anything already applied.
