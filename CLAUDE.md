# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Status

This project is in **pre-development**. The `docs/` directory contains the full specification. No application code exists yet. All architecture, data model, and API contracts are defined and approved for implementation.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI (Python), SQLAlchemy async, Alembic |
| Frontend | React.js, plain CSS (Tailwind permitted; no CSS-in-JS; no Next.js/SSR) |
| Database | PostgreSQL 13+ |
| Auth | JWT HS256 via `python-jose`, passwords via `passlib[bcrypt]` (work factor ≥ 12) |
| Exports | CSV (stdlib), PDF (library TBD) |

## Expected Commands

Once code is scaffolded, the standard commands will be:

```bash
# Backend
pip install -r requirements.txt
alembic upgrade head          # apply all migrations
python seed.py                # seed Admin account (idempotent)
uvicorn app.main:app --reload # run dev server

# Frontend
npm install
npm run dev                   # start dev server
npm run build                 # production build

# API docs (after backend is running)
# http://localhost:8000/docs    Swagger UI
# http://localhost:8000/api/v1/health  health check (no auth required)
```

All secrets must be in a `.env` file (never committed). See `.env.example` for required keys, including `DATABASE_URL` and the JWT secret (≥ 256-bit).

## Architecture: Strict Four-Layer System

```
Router → Service → Repository → Database
```

**Layer rules (enforced — never bypass):**
- **Routers** validate Pydantic schemas and delegate immediately to Services. No DB access, no business logic.
- **Services** own all business logic, cross-entity rules, ownership checks, transaction management.
- **Repositories** own all SQLAlchemy queries and ORM interaction. Apply `WHERE is_deleted = FALSE` to every expense query — unconditionally, at this layer, not configurable by callers.
- **Database** enforces CHECK constraints, UNIQUE constraints, FKs as the final backstop.

**Forbidden patterns:**
- Router → Repository (skips business logic)
- Service → Pydantic request schemas (couples services to HTTP)
- Repository → Repository direct calls (transaction boundary belongs to Service)

## Authentication & Authorization

- JWT tokens carry `user_id` and `role` (`ADMIN` or `MEMBER`) claims; TTL default 60 minutes.
- Auth is a FastAPI dependency (`current_user`), not middleware — allows per-route control.
- `require_admin` is a composable dependency built on `current_user`.
- `/api/v1/health` is the only unauthenticated endpoint.
- **Cross-user isolation is enforced in the Service layer** using the JWT `user_id` claim, never URL/body parameters alone. Admin operations that legitimately access other users' data must be distinct service methods with explicit admin-role preconditions.

## Data Model (4 core entities)

| Table | Key columns | Notes |
|-------|-------------|-------|
| `users` | `id`, `email` (UNIQUE), `role` (ADMIN/MEMBER), `is_active`, `password_hash` | Role defaults to MEMBER at DB level |
| `categories` | `id`, `name` (UNIQUE) | Admin-managed, shared by all Members |
| `expenses` | `id`, `user_id`, `category_id`, `amount` NUMERIC(12,2), `expense_date` DATE, `is_deleted`, `deleted_at` | Soft-delete only; `amount > 0` CHECK |
| `budgets` | `id`, `user_id`, `category_id`, `monthly_limit`, `month`, `year` | UNIQUE `(user_id, category_id, month, year)`; upsert semantics |

**Soft delete invariants:**
- `is_deleted` and `deleted_at` are always set together.
- All expense queries must filter `WHERE is_deleted = FALSE` — including dashboard aggregations and exports.
- No hard delete of expenses exists anywhere in the codebase.

**Budget upsert:** `INSERT ... ON CONFLICT (user_id, category_id, month, year) DO UPDATE SET amount = excluded.amount`. The client sends one "set budget" call regardless of whether a row already exists.

## API Conventions

All endpoints are versioned under `/api/v1/`. Key routes:

```
POST   /api/v1/auth/login          # returns JWT
POST   /api/v1/auth/register
GET    /api/v1/users               # ADMIN only
GET    /api/v1/categories          # all authenticated users
POST   /api/v1/expenses
GET    /api/v1/expenses            # filters: category_id, start_date, end_date, month, year; search on description
PUT    /api/v1/budgets             # upsert semantics
GET    /api/v1/dashboard           # member-scoped; ?month=&year=
GET    /api/v1/admin/dashboard     # ADMIN only
GET    /api/v1/reports/export-csv
GET    /api/v1/reports/export-pdf
GET    /api/v1/health              # no auth
```

Paginated list responses include `total`, `page`, `page_size`, `total_pages`. Max `page_size` is 100. Default expense sort is `expense_date DESC`.

Budget responses include computed fields: `total_spent`, `remaining`, `utilization_pct`, and `budget_status` (`OK` < 80%, `WARNING` 80–99%, `EXCEEDED` ≥ 100%).

Exports are streamed directly — no server-side file storage. Export filenames encode filter context (e.g. `expenses_member_42_2026_05.csv`).

## Key Design Decisions

- **Exports are synchronous** and streamed to the HTTP response. No background jobs in v1.0.
- **No token revocation** in v1.0. Role/deactivation changes take effect at token expiry.
- **`expense_date` is `DATE` not `TIMESTAMPTZ`** — users enter a date, not a time; avoids timezone issues in month/year aggregations.
- **`updated_at` is set by the application layer**, not a DB trigger, to keep write behaviour visible to the service layer.
- **Caching integration point is the Service layer** (if added later), not repositories.
- All schema changes go through Alembic migrations. No direct schema mutation outside migrations.

## Reference Documents

All specs are in `docs/`:
- `FRAMING.md` — scope boundaries and system purpose
- `PRD_FamilyExpenseTracker_v1.0.md` — full functional and non-functional requirements (FR-01–FR-46, NFR-01–NFR-26)
- `arch_.md` — layer responsibilities, request flow traces, ADRs
- `DATA-MODEL_.md` — full schema, indexing decisions, soft-delete strategy
- `API-CONTRACTS_.md` — complete REST contract, request/response schemas, error envelopes
- `backlog_.md` — implementation backlog
