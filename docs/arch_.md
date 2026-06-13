# ARCH.md — Family Expense Tracker
## Software Architecture Document v1.0

> **Project:** Family Expense Tracker
> **Version:** 1.0.0
> **Status:** Approved for Development
> **Last Updated:** 2026-06-05
> **Source References:** PRD_FamilyExpenseTracker_v1.0 · FRAMING.md v1.0 · BACKLOG.md v1.0

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Component Responsibilities](#2-component-responsibilities)
3. [Request Flow Traces](#3-request-flow-traces)
4. [Dependency Map](#4-dependency-map)
5. [Architectural Decisions (ADRs)](#5-architectural-decisions-adrs)
6. [Future Extensibility](#6-future-extensibility)

---

## 1. Architecture Overview

The Family Expense Tracker follows a **strict four-layer architecture**: Presentation → API → Service → Data. Each layer has a single, well-defined responsibility and communicates exclusively with its immediate neighbour. No layer reaches across to a non-adjacent layer.

The system is deployed as a single-instance application serving one household. The frontend is a JavaScript SPA served as static assets. The backend is a FastAPI application. Both share a single PostgreSQL database, connected via SQLAlchemy with Alembic for migrations.

```
╔══════════════════════════════════════════════════════════════════════╗
║                         BROWSER (Client)                            ║
║                                                                      ║
║   ┌──────────────────────────────────────────────────────────────┐  ║
║   │                   FRONTEND LAYER (SPA)                       │  ║
║   │                                                              │  ║
║   │   ┌─────────────┐  ┌─────────────┐  ┌──────────────────┐   │  ║
║   │   │  Auth Views  │  │ Member Views │  │   Admin Views    │   │  ║
║   │   │  Login/Reg   │  │ Expenses     │  │ Household Dash   │   │  ║
║   │   │              │  │ Budgets      │  │ User Management  │   │  ║
║   │   │              │  │ Dashboard    │  │ Analytics        │   │  ║
║   │   └─────────────┘  └─────────────┘  └──────────────────┘   │  ║
║   │                                                              │  ║
║   │   ┌─────────────────────────────────────────────────────┐   │  ║
║   │   │         API Client / HTTP Interceptor Layer          │   │  ║
║   │   │   JWT attachment · 401/403 handling · Error display  │   │  ║
║   │   └─────────────────────────────────────────────────────┘   │  ║
║   └──────────────────────────────────────────────────────────────┘  ║
╚══════════════════════════════════════════════════════════════════════╝
                              │  HTTPS / REST (JSON)
                              ▼
╔══════════════════════════════════════════════════════════════════════╗
║                         FASTAPI BACKEND                             ║
║                                                                      ║
║   ┌──────────────────────────────────────────────────────────────┐  ║
║   │                   MIDDLEWARE LAYER                           │  ║
║   │   Request ID injection · CORS · Security headers · Logging  │  ║
║   └──────────────────────────────────────────────────────────────┘  ║
║                              │                                       ║
║                              ▼                                       ║
║   ┌──────────────────────────────────────────────────────────────┐  ║
║   │               AUTHENTICATION LAYER                          │  ║
║   │        JWT validation · Role extraction · Dependency DI     │  ║
║   └──────────────────────────────────────────────────────────────┘  ║
║                              │                                       ║
║                              ▼                                       ║
║   ┌──────────────────────────────────────────────────────────────┐  ║
║   │                  ROUTER / API LAYER                         │  ║
║   │                                                              │  ║
║   │  /auth      /users     /categories    /expenses             │  ║
║   │  /budgets   /dashboard  /export        /health              │  ║
║   │                                                              │  ║
║   │   Pydantic schema validation · HTTP status mapping          │  ║
║   │   Route-level role guards via FastAPI dependencies          │  ║
║   └──────────────────────────────────────────────────────────────┘  ║
║                              │                                       ║
║                              ▼                                       ║
║   ┌──────────────────────────────────────────────────────────────┐  ║
║   │                   SERVICE LAYER                             │  ║
║   │                                                              │  ║
║   │  AuthService    UserService      CategoryService            │  ║
║   │  ExpenseService BudgetService    DashboardService           │  ║
║   │  ExportService                                              │  ║
║   │                                                              │  ║
║   │   Business logic · Cross-entity rules · Budget calculations │  ║
║   │   Soft-delete enforcement · Role-based data scoping         │  ║
║   └──────────────────────────────────────────────────────────────┘  ║
║                              │                                       ║
║                              ▼                                       ║
║   ┌──────────────────────────────────────────────────────────────┐  ║
║   │              REPOSITORY / DATA ACCESS LAYER                 │  ║
║   │                                                              │  ║
║   │  UserRepository    ExpenseRepository   BudgetRepository     │  ║
║   │  CategoryRepository                                         │  ║
║   │                                                              │  ║
║   │   SQLAlchemy ORM queries · is_deleted filters               │  ║
║   │   Pagination · Sorting · Composite filter construction      │  ║
║   └──────────────────────────────────────────────────────────────┘  ║
║                              │                                       ║
╚══════════════════════════════════════════════════════════════════════╝
                              │  SQLAlchemy async session
                              ▼
╔══════════════════════════════════════════════════════════════════════╗
║                         POSTGRESQL DATABASE                         ║
║                                                                      ║
║   users · expenses · budgets · categories                           ║
║   Indexes · UNIQUE constraints · Soft-delete columns                ║
║   Alembic-managed migrations                                        ║
╚══════════════════════════════════════════════════════════════════════╝
```

### Role Boundary Summary

| Concern | Enforced By |
|---------|-------------|
| JWT validity | Authentication Layer (FastAPI dependency) |
| Role access (ADMIN/MEMBER) | Router guards via injected `current_user` dependency |
| Cross-user data isolation | Service Layer — checks `user_id` from JWT claim, not URL |
| Soft-delete filtering | Repository Layer — applied to all queries at construction time |
| Input schema validation | Pydantic models at the Router Layer |
| Business rule validation | Service Layer |

---

## 2. Component Responsibilities

### 2.1 Frontend Layer

**Owns:**
- Rendering all views for both ADMIN and MEMBER roles
- Local form state and inline validation (on-blur, pre-submit)
- JWT storage (memory or `sessionStorage`) and attachment to outgoing requests
- Routing: protecting authenticated routes, redirecting unauthenticated users to login
- Intercepting 401 responses to trigger session expiry handling
- Rendering dashboard charts, budget status colour indicators, and paginated expense tables
- Initiating file downloads for CSV and PDF exports

**Does not own:**
- Any business logic (budget calculations, role permissions)
- Any direct database access
- Server-side validation — frontend validation is UX convenience only; the backend is the authoritative validator

**Why this boundary matters:** Keeping business logic out of the frontend prevents rules from diverging between client and server over time, and ensures that API consumers other than the browser (future mobile clients, integrations) get the same enforced behaviour.

---

### 2.2 Middleware Layer

**Owns:**
- Assigning a unique `request_id` (UUID) to every incoming request and attaching it to both the response header (`X-Request-ID`) and the structured log context
- Emitting structured JSON log entries for each request lifecycle (start, end, status code)
- Enforcing CORS policy for browser clients
- Injecting security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`)

**Does not own:**
- Authentication decisions (delegated to the Auth Layer)
- Business logic or data access

**Why middleware is separate from routers:** Middleware concerns apply uniformly across all routes. Embedding them in individual routers would require duplication and risks inconsistency. A single middleware stack ensures every request, including health checks and error responses, carries the correct headers and log context.

---

### 2.3 Authentication Layer

**Owns:**
- Decoding and verifying incoming JWT tokens on every protected request
- Extracting the `user_id` and `role` claims from valid tokens
- Producing a `current_user` dependency that routers inject into handler functions
- Rejecting requests with missing, expired, or tampered tokens with HTTP 401

**Does not own:**
- Generating JWTs (that is AuthService's responsibility)
- Role-based routing decisions (routers use the injected `current_user` to make those decisions)
- Password verification

**Why authentication is a FastAPI dependency, not middleware:** FastAPI's dependency injection system allows authentication to be applied per-route with granular control. The `/health` endpoint is exempted without special-casing the middleware. Role guards (`require_admin`) are composable dependencies that build on `current_user`, allowing clean per-route RBAC without conditional logic in handler bodies.

---

### 2.4 Router / API Layer

**Owns:**
- Mapping HTTP verbs and URL paths to handler functions
- Declaring Pydantic request and response schemas (the contract surface of the API)
- Applying role guards by injecting the appropriate dependency (`current_user`, `require_admin`)
- Returning correct HTTP status codes for success and handled error cases
- Delegating all logic to the Service layer immediately — routers contain no business logic

**Does not own:**
- Any database access (even read-only)
- Business rule evaluation
- Cross-entity calculations (budget utilization, dashboard aggregations)

**Why routers must not reach the database:** A router that bypasses the service layer removes the system's ability to enforce business rules uniformly. Any future cross-cutting concern (audit logging, caching, multi-tenancy) added to the service layer would be silently skipped by routes that query directly. The router's job is routing, not deciding.

---

### 2.5 Service Layer

**Owns:**
- All business logic: budget upsert semantics, cross-user access enforcement, dashboard aggregation, export generation
- Enforcing data ownership rules using the `user_id` from the JWT — not from URL parameters alone
- Coordinating multi-repository interactions within a single database transaction
- Applying the `is_deleted = false` filter requirement at the service boundary before passing queries to repositories
- Raising domain-specific exceptions that routers translate into appropriate HTTP responses

**Does not own:**
- SQL construction or ORM session management (repositories own this)
- HTTP concerns (status codes, response schemas)
- JWT decoding (authentication layer owns this)

**Why the service layer is the business logic boundary:** Services are the only layer that can safely coordinate across multiple repositories within a transaction. Moving business rules into routers would couple HTTP concerns to domain logic; moving them into repositories would make persistence concerns carry business semantics. The service layer is the correct and only home for rules like "a member cannot see another member's expenses."

---

### 2.6 Repository / Data Access Layer

**Owns:**
- All SQLAlchemy query construction
- Applying `WHERE is_deleted = false` to every expense query (this is not optional and not caller-configurable)
- Pagination: computing offsets, limits, total counts
- Composite filter construction for category, date range, month, year, and `user_id` parameters
- Upsert logic for budget entries (`INSERT ... ON CONFLICT DO UPDATE`)
- Index-aware query patterns (queries that leverage `user_id`, `category_id`, `date`, `is_deleted` indexes)

**Does not own:**
- Business rules or ownership validation
- Transaction management (the service layer opens and commits transactions; repositories operate within the session they receive)
- HTTP or response formatting concerns

**Why repositories exist as a separate layer from services:** Repositories create a stable, testable interface over the persistence layer. Services can be tested with mock repositories without standing up a database. The persistence technology (PostgreSQL + SQLAlchemy) can evolve without touching service logic. The soft-delete filter is applied here rather than in services because it is a persistence-layer invariant, not a business rule — it must be true for every query, unconditionally.

---

### 2.7 Utility and Common Modules

**Owns:**
- JWT generation and claim construction (`AuthService` uses this)
- Password hashing and verification (bcrypt via `passlib`)
- Structured logging configuration and logger factory
- Pydantic settings and environment variable binding
- Shared exception types and error response schemas
- CSV generation helpers
- PDF generation helpers (layout, summary section, tabular rendering)

**Does not own:**
- Any database interaction
- HTTP handler logic

---

## 3. Request Flow Traces

### 3.1 User Login Flow

**Trigger:** User submits the login form with email and password.

```
1.  [Frontend]
    Form validation passes (non-empty email, non-empty password).
    POST /api/auth/login  { email, password }

2.  [Middleware]
    Request ID assigned: X-Request-ID: uuid-abc123
    Request logged: { event: "request_start", path: "/api/auth/login", request_id: "..." }

3.  [Router — /auth/login]
    Pydantic schema validates request body.
    Missing or malformed fields → HTTP 422 with field-level errors.
    Delegates to AuthService.login(email, password).

4.  [AuthService]
    Calls UserRepository.get_by_email(email).

5.  [UserRepository]
    SELECT * FROM users WHERE email = $1
    Returns user row or None.

6.  [AuthService]
    If user not found → raise AuthenticationError (mapped to HTTP 401).
    If user.is_active = false → raise DeactivatedAccountError (mapped to HTTP 403).
    Calls password_hash_util.verify(password, user.password_hash).
    If mismatch → raise AuthenticationError (mapped to HTTP 401).
    Calls jwt_util.generate_token({ user_id: user.id, role: user.role }).
    Logs: { event: "login_success", user_id: user.id, request_id: "..." }

7.  [Router]
    Returns HTTP 200: { access_token: "...", token_type: "bearer" }

8.  [Frontend]
    Stores JWT (memory / sessionStorage).
    Attaches token to all subsequent requests via Authorization header.
    Redirects to dashboard.
```

**Error path:** Steps 6 authentication errors → HTTP 401 response with generic "Invalid credentials" message. The same message is used whether the email is unknown or the password is wrong, to prevent user enumeration.

---

### 3.2 Member Adds an Expense

**Trigger:** Authenticated member submits the "Add Expense" form.

```
1.  [Frontend]
    Inline validation: amount > 0, category selected, date not empty,
    description ≤ 255 chars. Submit blocked until valid.
    POST /api/expenses  { amount, category_id, date, description }
    Authorization: Bearer <jwt>

2.  [Middleware]
    Request ID assigned. Request logged.

3.  [Authentication Layer]
    JWT decoded. Signature verified. Expiry checked.
    Expired/malformed → HTTP 401.
    Extracts: { user_id: 42, role: "MEMBER" }
    Injects current_user into handler.

4.  [Router — POST /expenses]
    Pydantic validates body: positive decimal, valid date format,
    description length, category_id is integer.
    Invalid → HTTP 422.
    Delegates to ExpenseService.create_expense(current_user, payload).

5.  [ExpenseService]
    Verifies category_id exists:
      calls CategoryRepository.get_by_id(category_id).
      Not found → raise NotFoundError (mapped to HTTP 404).
    Constructs expense record:
      user_id = current_user.user_id  ← from JWT, never from request body
      is_deleted = false
      created_at / updated_at set by DB default
    Opens transaction.
    Calls ExpenseRepository.create(expense_data).
    Commits transaction.
    Logs: { event: "expense_created", user_id: 42, expense_id: ..., request_id: "..." }

6.  [ExpenseRepository]
    INSERT INTO expenses (...) VALUES (...) RETURNING *

7.  [Router]
    Returns HTTP 201: serialised expense response schema.

8.  [Frontend]
    Appends new expense to local list. Clears form. Shows success toast.
```

**Error path:** If the database transaction fails mid-write, the transaction rolls back. No partial record is written. HTTP 500 with generic message is returned; the full error is captured in structured logs with the `request_id`.

---

### 3.3 Admin Views Household Dashboard

**Trigger:** Admin navigates to the Household Dashboard for a specific month/year.

```
1.  [Frontend]
    GET /api/admin/dashboard?month=5&year=2026
    Authorization: Bearer <admin-jwt>

2.  [Middleware]
    Request ID assigned. Request logged.

3.  [Authentication Layer]
    JWT decoded. Extracts: { user_id: 1, role: "ADMIN" }

4.  [Router — GET /admin/dashboard]
    require_admin dependency checks role = "ADMIN".
    MEMBER role → HTTP 403 immediately, no service call made.
    Query params validated: month in [1-12], year is four-digit integer.
    Delegates to DashboardService.get_admin_dashboard(month, year).

5.  [DashboardService]
    Calls ExpenseRepository.get_household_monthly_summary(month, year).
    Calls ExpenseRepository.get_household_category_breakdown(month, year).
    Calls ExpenseRepository.get_household_member_breakdown(month, year).
    Calls ExpenseRepository.get_household_12month_trend().
    All four calls happen within the same DB session (no transaction needed
    for read-only aggregation).

6.  [ExpenseRepository — each query]
    All queries apply: WHERE is_deleted = false AND
    EXTRACT(MONTH FROM date) = $month AND EXTRACT(YEAR FROM date) = $year
    Aggregations use indexed columns (user_id, category_id, date, is_deleted).
    12-month trend query uses a date-range filter on the indexed `date` column.

7.  [DashboardService]
    Assembles composite response object:
    {
      total_household_spend,
      by_category: [...],
      by_member: [...],
      monthly_trend: [12 entries, zero-filled for months with no spend]
    }

8.  [Router]
    Returns HTTP 200: serialised admin dashboard response schema.

9.  [Frontend]
    Renders household total, category pie chart, member bar chart,
    and 12-month trend chart using the returned data.
```

---

## 4. Dependency Map

Dependencies flow strictly downward. No layer imports from a layer above it.

```
┌──────────────┐
│   Frontend   │   No import of backend modules.
│   (Browser)  │   Communicates via HTTP only.
└──────┬───────┘
       │  HTTP
       ▼
┌──────────────┐
│  Middleware  │   Imports: logging utils, settings.
│              │   Does not import: routers, services, repositories.
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  Auth Layer  │   Imports: jwt_util, UserRepository (active status check).
│              │   Does not import: services, other repositories.
└──────┬───────┘
       │
       ▼
┌──────────────┐
│   Routers    │   Imports: services, auth dependencies, Pydantic schemas.
│              │   Does not import: repositories, ORM models, DB session.
└──────┬───────┘
       │
       ▼
┌──────────────┐
│   Services   │   Imports: repositories, domain exceptions, utility modules.
│              │   Does not import: routers, HTTP concerns, Pydantic request schemas.
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Repositories │   Imports: SQLAlchemy models, DB session, filter utilities.
│              │   Does not import: services, routers, auth, Pydantic schemas.
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  PostgreSQL  │
└──────────────┘
```

### Forbidden Dependency Patterns

| Pattern | Why It Is Forbidden |
|---------|---------------------|
| Router → Repository (bypassing Service) | Skips business logic and cross-entity rules. Any future rule added to the service would be silently bypassed. |
| Service → Router | Creates a circular dependency and couples business logic to HTTP semantics. |
| Repository → Service | Repositories must remain pure persistence concerns. Pulling service logic into them contaminates the persistence layer with business rules. |
| Repository → Repository (direct) | Cross-repository coordination belongs in the service layer, which manages the transaction. Direct repo-to-repo calls make transaction boundaries ambiguous. |
| Service → Pydantic request schemas | Services should receive domain objects or primitive parameters, not HTTP schemas. This keeps services independently testable without constructing HTTP request payloads. |

---

## 5. Architectural Decisions (ADRs)

---

### ADR-001: Four-Layer Architecture (Router → Service → Repository → Database)

**Status:** Accepted

**Context:**
The application spans multiple domains (auth, expenses, budgets, categories, analytics) with distinct business rules, role-based access boundaries, and shared persistence concerns. Without enforced layering, business logic, query construction, and HTTP concerns tend to collapse together as complexity grows.

**Decision:**
Enforce a strict four-layer separation. Each layer communicates only with its immediate neighbour. No layer bypasses an intermediate layer.

**Rationale:**
- Business rules live in exactly one place (Service layer), making them auditable and testable without HTTP infrastructure.
- Persistence concerns live in exactly one place (Repository layer), making query optimisations and ORM changes non-disruptive to business logic.
- New API endpoints (e.g., a future mobile API or batch-processing route) can reuse service logic without duplicating it.
- Testing is cleanly stratified: repositories can be tested against a real DB; services can be tested with mocked repositories; routers can be tested with mocked services.

**Consequences:**
- More files and more indirection than a flat structure.
- Developers must resist the temptation to "shortcut" by querying the DB from a router for small lookups. This discipline must be enforced in code review.

---

### ADR-002: JWT Authentication with Role Claims

**Status:** Accepted

**Context:**
The system supports two roles (ADMIN, MEMBER) with strict data visibility boundaries. Authentication must work across a stateless REST API without server-side session storage.

**Decision:**
Issue signed JWTs (HS256) at login containing `user_id` and `role` claims. All protected endpoints validate the token via a FastAPI dependency. Role enforcement is a composable dependency (`require_admin`) built on top of the base `current_user` dependency.

**Rationale:**
- Stateless token validation eliminates session storage infrastructure and simplifies horizontal scaling if needed.
- Embedding `role` in the token avoids a DB round-trip on every request to look up the user's role.
- FastAPI's dependency injection system makes role guards declarative and per-route, which is more maintainable and auditable than middleware-based role checks that must parse routes dynamically.

**Consequences:**
- Role changes (e.g., deactivating a user) do not take effect until the current token expires. The 60-minute TTL must be chosen to balance usability against this window.
- The JWT signing secret is a critical operational secret. Rotation requires coordinated deployment.
- Token revocation is not supported in v1.0. This is an accepted limitation given the household scale and short TTL.

---

### ADR-003: Soft Delete for Expense Records

**Status:** Accepted

**Context:**
Expenses are the core financial record of the system. Permanent deletion would destroy the audit trail and make historical dashboard and export data unreliable. FRAMING.md defines this as a non-negotiable data integrity requirement.

**Decision:**
Expense records are never hard-deleted. A soft-delete sets `is_deleted = true` and records a `deleted_at` timestamp. All queries that return expense data apply `WHERE is_deleted = false` unconditionally at the Repository layer.

**Rationale:**
- Preserves financial history for audit and recovery purposes.
- Keeps the data model simple: no separate archive table, no complex restore logic.
- Applying the filter at the Repository layer (not the Service or Router layer) ensures it cannot be accidentally omitted by a new query path.

**Consequences:**
- The `expenses` table grows without bound over time. Periodic archival of old soft-deleted records may be needed at scale (flagged as a future extensibility concern).
- All repository methods that return expense data must be written and reviewed with the `is_deleted` filter applied. This must be a code review checklist item.
- Dashboard and export queries that join or aggregate expenses must also be validated to confirm they exclude soft-deleted records.

---

### ADR-004: Upsert Semantics for Budget Entries

**Status:** Accepted

**Context:**
Budget entries are scoped to `(user_id, category_id, month, year)`. A user may submit a budget for the same period multiple times — either correcting an earlier entry or adjusting their plan mid-month. The system must not accumulate duplicate entries.

**Decision:**
Budget creation uses upsert (`INSERT ... ON CONFLICT (user_id, category_id, month, year) DO UPDATE SET amount = excluded.amount`). A UNIQUE constraint is enforced at the database level on the composite key. The API presents a single "set budget" operation to the client — no separate "create" vs "update" distinction is exposed.

**Rationale:**
- The UNIQUE constraint at the DB level is the authoritative guard against duplicates. Application-level checks alone are insufficient under concurrent requests.
- Upsert semantics simplify the client: the frontend does not need to know whether a budget exists before submitting. One call handles both cases.
- Aligns with how users mentally model budgets: "my food budget for May is ₹5,000" — not "create a new budget row for May food."

**Consequences:**
- The Repository layer must implement the upsert path rather than a simple INSERT. The pattern is well-supported by PostgreSQL and SQLAlchemy.
- PUT vs POST semantics for this endpoint diverge from pure REST conventions (a POST that behaves idempotently). This is documented and accepted.

---

### ADR-005: Service Layer Owns Cross-User Data Isolation

**Status:** Accepted

**Context:**
Members must never access other members' expense or budget records. This isolation is a security requirement, not a UI courtesy. URL parameters (e.g., `/expenses/99`) are attacker-controlled and cannot be trusted as the sole authority on ownership.

**Decision:**
Every service method that reads, modifies, or deletes a resource owned by a user validates ownership by comparing the resource's `user_id` against the `user_id` extracted from the JWT token — not against any URL or body parameter. Ownership mismatch raises an access-denied error that maps to HTTP 403.

**Rationale:**
- URL parameters are input and must be treated as untrusted. The JWT claim is the authoritative identity.
- Placing this check in the service layer means it is enforced regardless of which router path triggered the call. A future admin helper route that calls the same service method cannot accidentally bypass the check without an explicit admin override path.
- Repositories do not make ownership decisions — they execute the query they are given. The service is responsible for constructing ownership-safe queries.

**Consequences:**
- Admin operations that legitimately access other users' data (e.g., `ExpenseService.get_all_for_admin`) must be distinct service methods with explicit admin-role preconditions, not the same member-scoped methods called with a different user ID.
- Every service method that touches a user-owned resource must be reviewed for ownership check coverage.

---

### ADR-006: On-Demand Export with No Server-Side Persistence

**Status:** Accepted

**Context:**
Members and Admin can export expense data as CSV and PDF. Storing generated files on the server would require storage management, cleanup jobs, access controls on stored files, and introduces a data retention risk if files are not purged.

**Decision:**
Exports are generated synchronously on request and streamed directly to the HTTP response. No file is written to disk or object storage. The export reflects the filtered state of the database at request time.

**Rationale:**
- Eliminates server-side storage management for generated files.
- Removes the risk of stale exports being served after the underlying data has changed.
- At the expected data volumes (≤ 5,000 records for CSV, ≤ 500 records for PDF), synchronous generation meets the performance targets defined in NFR-03.

**Consequences:**
- Large exports may hold an HTTP connection open for several seconds. The performance targets must be monitored in production.
- If export sizes grow significantly, this decision will need revisiting. Background job generation with a polling or webhook notification model is the identified migration path (see Section 6).

---

### ADR-007: Modular Frontend with Centralised API Client

**Status:** Accepted

**Context:**
The frontend must handle JWT management, 401/403 responses uniformly, error display, and route protection across all views without duplicating these concerns in every page component.

**Decision:**
All HTTP communication is routed through a single API client module that handles JWT attachment, response error normalisation, and 401 session-expiry detection. Views and components call this module; they do not construct raw `fetch` calls directly.

**Rationale:**
- A centralised client guarantees that authentication headers are attached to every request without per-component logic.
- Session expiry handling (detecting 401 and redirecting to login) is implemented once and applies everywhere.
- Error responses from the API are normalised into a consistent frontend error shape, decoupling view components from API error schema details.
- Simplifies future changes to authentication (e.g., token refresh) to a single location.

**Consequences:**
- The API client module becomes a critical shared dependency. Changes to its interface affect all views.
- The module must be thoroughly tested, as a bug here affects the entire application's authentication behaviour.

---

## 6. Future Extensibility

The architecture is designed with the current household scale as the primary constraint. The following section documents where growth would require targeted changes and where the existing design scales without modification.

---

### 6.1 10× User Growth

**What scales without change:**
The four-layer architecture is stateless at the application level. Additional users increase database load, not application server load. PostgreSQL with properly defined composite indexes (`user_id`, `category_id`, `date`, `is_deleted`) handles the projected data volumes for tens of thousands of records without schema changes.

**What requires attention:**
Connection pool sizing (SQLAlchemy's `pool_size` and `max_overflow` settings) must be tuned as concurrent user count grows. The `expenses` table will accumulate soft-deleted records indefinitely. A periodic archival job (moving old deleted records to a cold storage table) should be introduced before the table reaches tens of millions of rows.

---

### 6.2 High Concurrent Usage

**What scales without change:**
FastAPI's async support means I/O-bound operations (DB queries) do not block the event loop. The current architecture is async-ready at the application layer.

**What requires change:**
A read replica for PostgreSQL would offload dashboard and analytics queries (which are read-heavy and expensive) from the primary write path. A caching layer (Redis) for dashboard aggregation results would reduce repeated equivalent queries during peak periods (month-end reviews). The dashboard service layer is the correct integration point — repositories would remain unchanged; services would check cache before calling repositories.

---

### 6.3 Real-Time Dashboards

**What requires change:**
The current architecture is request-response only. Real-time updates would require WebSocket connections or Server-Sent Events (SSE). FastAPI supports both natively. A dashboard notification service that pushes budget-exceeded events or new expense notifications could be added as a new router and service module without changing existing layers. A message broker (Redis Pub/Sub) between the expense write path and the notification service would decouple the two concerns.

---

### 6.4 Mobile Applications

**What scales without change:**
The REST API is already mobile-friendly: JSON responses, JWT authentication, stateless design. A React Native or Flutter client could consume the existing API without any backend changes.

**What requires change:**
Token refresh: mobile sessions are longer-lived than browser sessions. A refresh token mechanism (short-lived access token + long-lived refresh token) would need to be added to the Auth layer. Push notifications would require a device token registry and integration with FCM/APNs — a new module, not a modification of existing layers.

---

### 6.5 Microservices Migration

**What the current design enables:**
The service layer boundaries already map cleanly to potential microservice boundaries: AuthService, ExpenseService, BudgetService, DashboardService, ExportService. The layered design prevents the tight coupling that makes microservices extraction painful.

**What would need to change:**
Repositories would need to communicate via API calls or an event bus rather than direct SQLAlchemy queries, as each service would own its own database. Synchronous service-to-service calls (e.g., DashboardService calling ExpenseRepository) would become inter-service HTTP calls or event-driven aggregations. The export service, which currently queries the database directly, would need to subscribe to expense events or query a dedicated reporting replica.

---

### 6.6 Caching Strategy

The correct caching integration point is the **Service layer**, not the Repository layer. Repositories should always return live data; services decide whether to serve from cache.

```
DashboardService.get_member_dashboard(user_id, month, year):
    cache_key = f"dashboard:{user_id}:{year}:{month}"
    cached = cache.get(cache_key)
    if cached:
        return cached
    result = build_from_repositories(...)
    cache.set(cache_key, result, ttl=300)
    return result
```

Cache invalidation is triggered by expense write operations in ExpenseService, which would call `cache.invalidate(f"dashboard:{user_id}:*")` after a successful write. Dashboard data is the primary caching candidate; expense list queries should not be cached due to their filter variability.

---

### 6.7 Background Job Processing

Export generation is the primary candidate for background job offloading. The migration path is:

1. Export request creates a job record and returns a `job_id` immediately (HTTP 202 Accepted).
2. A worker process (Celery + Redis, or similar) picks up the job, generates the file, and stores it temporarily in object storage (S3 or equivalent).
3. Client polls `GET /exports/{job_id}/status`. When complete, the response includes a pre-signed download URL.

The ExportService is the correct integration point. The Router would change from streaming a response to submitting a job. No other layer requires modification.

---

*This document defines the authoritative architecture for Family Expense Tracker v1.0. Deviations from the layer responsibilities, dependency rules, or ADR decisions documented here require a formal architecture review and an updated version of this document before implementation proceeds.*
