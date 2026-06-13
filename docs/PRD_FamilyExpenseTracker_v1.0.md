# Product Requirements Document
# Family Expense Tracker — v1.0

> **Status:** Draft for Review
> **Version:** 1.0.0
> **Date:** 2026-06-05
> **Source References:** FRAMING.md v1.0, OVERVIEW.md v1.0

---

## Table of Contents

1. [Functional Requirements](#1-functional-requirements)
   - 1.1 Authentication & Access Control
   - 1.2 User Management (Admin)
   - 1.3 Category Management (Admin)
   - 1.4 Expense Management (Member)
   - 1.5 Budget Management (Member)
   - 1.6 Dashboards & Analytics
   - 1.7 Data Export
2. [Non-Functional Requirements](#2-non-functional-requirements)
   - 2.1 Performance
   - 2.2 Security
   - 2.3 Reliability & Consistency
   - 2.4 Usability
   - 2.5 Observability
3. [Constraints](#3-constraints)
4. [Out of Scope](#4-out-of-scope)
5. [Success Metrics](#5-success-metrics)

---

## 1. Functional Requirements

### 1.1 Authentication & Access Control

| ID | Requirement |
|----|-------------|
| FR-01 | The system shall allow a new user to self-register with a unique email address and a password. Registration fails with HTTP 409 if the email already exists. |
| FR-02 | The system shall authenticate a registered user via email and password, and return a signed JWT access token on success. |
| FR-03 | The system shall reject login attempts for deactivated accounts with HTTP 403, without revealing the account's existence. |
| FR-04 | The system shall assign one of two roles — `ADMIN` or `MEMBER` — to every user account. Role is set at account creation and is not user-editable. |
| FR-05 | JWT tokens shall carry the user's ID and role as claims. The token shall expire after a configurable TTL (default: 60 minutes). |
| FR-06 | Every protected API endpoint shall validate the JWT on each request. Requests with missing, malformed, or expired tokens shall receive HTTP 401. |
| FR-07 | Endpoints designated `ADMIN`-only shall return HTTP 403 for authenticated `MEMBER` role users. |
| FR-08 | The Admin account shall be created via a database seed script at first deployment. No UI path to self-assign the ADMIN role shall exist. |

---

### 1.2 User Management (Admin)

| ID | Requirement |
|----|-------------|
| FR-09 | The Admin shall be able to retrieve a paginated list of all registered user accounts, including name, email, role, status (active/inactive), and creation date. |
| FR-10 | The Admin shall be able to deactivate any MEMBER account. A deactivated account's historical expense and budget data is preserved in full. |
| FR-11 | The Admin shall be able to reactivate any previously deactivated MEMBER account. |
| FR-12 | The Admin shall not be able to delete a user account via any API endpoint. Deactivation is the only removal action available. |

---

### 1.3 Category Management (Admin)

| ID | Requirement |
|----|-------------|
| FR-13 | The Admin shall be able to create a new expense category with a name and optional description. Category names must be unique (case-insensitive). |
| FR-14 | The Admin shall be able to edit the name or description of an existing category. |
| FR-15 | The Admin shall be able to delete a category only if no expense records reference it. The API shall return HTTP 409 if deletion is attempted on an in-use category. |
| FR-16 | All MEMBER users shall share the same set of categories. Members shall have no ability to create, edit, or delete categories. |
| FR-17 | The categories list shall be accessible to all authenticated users (ADMIN and MEMBER) via a read-only endpoint. |

---

### 1.4 Expense Management (Member)

| ID | Requirement |
|----|-------------|
| FR-18 | An authenticated MEMBER shall be able to create an expense record containing: amount (positive decimal), category ID, date, and a description (max 255 characters). |
| FR-19 | An authenticated MEMBER shall be able to edit the amount, category, date, or description of any of their own expenses. Members cannot edit expenses belonging to other users. |
| FR-20 | An authenticated MEMBER shall be able to soft-delete any of their own expenses. A soft-deleted record shall have `is_deleted = true` and a `deleted_at` timestamp set. It shall not appear in any list, filter, search, or export result. |
| FR-21 | Attempts by a MEMBER to read, edit, or delete an expense owned by another user shall return HTTP 403. |
| FR-22 | The expense list endpoint shall support the following filters, individually and in combination: category ID, date range (start_date / end_date), month, year. |
| FR-23 | The expense list endpoint shall support keyword search against the description field (case-insensitive, substring match). |
| FR-24 | The expense list endpoint shall support sorting by date (asc/desc) and amount (asc/desc). Default sort shall be date descending. |
| FR-25 | The expense list endpoint shall return paginated results. The caller shall specify `page` and `page_size` (max 100). The response shall include total record count and total pages. |
| FR-26 | All expense records shall carry `created_at` and `updated_at` timestamps, maintained automatically by the database. |
| FR-27 | The Admin shall be able to retrieve expenses for all users via a separate admin-scoped endpoint, with the same filter, search, sort, and pagination parameters as FR-22 through FR-25, plus an optional `user_id` filter. |

---

### 1.5 Budget Management (Member)

| ID | Requirement |
|----|-------------|
| FR-28 | An authenticated MEMBER shall be able to create a monthly budget entry specifying: category ID, month (1–12), year (YYYY), and budget amount (positive decimal). |
| FR-29 | Each budget entry shall be unique per `(user_id, category_id, month, year)` tuple. A duplicate submission shall update the existing record, not create a second one (upsert). |
| FR-30 | An authenticated MEMBER shall be able to retrieve all of their budget entries, optionally filtered by month and year. |
| FR-31 | The budget list response shall include, for each entry: budget amount, total spent (sum of non-deleted expenses for that user, category, month, and year), remaining balance, and a utilization percentage. |
| FR-32 | The API shall include a `budget_status` field on the budget response: `OK` when utilization < 80%, `WARNING` when utilization is >= 80% and < 100%, and `EXCEEDED` when utilization >= 100%. |
| FR-33 | Budget records from prior months shall be retained and retrievable. They shall not roll over to the current month automatically. |
| FR-34 | A MEMBER shall not be able to read or modify budget entries belonging to another user. Such attempts shall return HTTP 403. |

---

### 1.6 Dashboards & Analytics

| ID | Requirement |
|----|-------------|
| FR-35 | The Member dashboard endpoint shall return, for the authenticated user, scoped to a caller-specified month and year: total spend, spend per category (amount + percentage of total), and a list of daily totals for the month. |
| FR-36 | The Member dashboard endpoint shall return, for the authenticated user, monthly totals for the trailing 12 months relative to the current date — suitable for rendering a monthly trend bar chart. |
| FR-37 | The Admin dashboard endpoint shall return, for all users combined, scoped to a caller-specified month and year: total household spend, spend per category, and spend per user. |
| FR-38 | The Admin dashboard endpoint shall return household monthly totals for the trailing 12 months — suitable for rendering a household-wide monthly trend chart. |
| FR-39 | All dashboard calculations shall exclude soft-deleted expenses. |
| FR-40 | Dashboard data shall reflect the current state of the database at request time, with no caching layer that could return stale figures. |

---

### 1.7 Data Export

| ID | Requirement |
|----|-------------|
| FR-41 | An authenticated MEMBER shall be able to request a CSV export of their own expenses. The export shall honour all active filter parameters (category, date range, month, year). |
| FR-42 | An authenticated MEMBER shall be able to request a PDF export of their own expenses. The PDF shall include a summary section (total amount, record count, applied filters) followed by a tabular expense listing. |
| FR-43 | The Admin shall be able to request CSV and PDF exports covering all users' expenses, with the same filter parameters plus an optional `user_id` filter. |
| FR-44 | Exports shall reflect only non-deleted expense records at the time of the request. |
| FR-45 | Exports shall be generated on-demand and returned as file downloads. No export file shall be persisted on the server. |
| FR-46 | The export filename shall encode the filter context, e.g. `expenses_member_42_2026_05.csv`. |

---

## 2. Non-Functional Requirements

### 2.1 Performance

| ID | Requirement |
|----|-------------|
| NFR-01 | API endpoints for expense list, budget list, and dashboard data shall respond in ≤ 500 ms at p95 under a load of 10 concurrent authenticated users. |
| NFR-02 | Authentication (login) and expense creation endpoints shall respond in ≤ 300 ms at p95 under normal load. |
| NFR-03 | CSV export for up to 5,000 records shall complete in ≤ 3 seconds. PDF export for up to 500 records shall complete in ≤ 5 seconds. |
| NFR-04 | Database queries on the `expenses` table shall use indexed columns for all filter conditions: `user_id`, `category_id`, `date`, `is_deleted`. Composite indexes shall be defined in migrations. |
| NFR-05 | The application shall support 10 concurrent user sessions without degradation in response times exceeding 20% above single-user baseline. |

---

### 2.2 Security

| ID | Requirement |
|----|-------------|
| NFR-06 | Passwords shall be stored as bcrypt hashes with a minimum work factor of 12. Plain-text passwords shall never appear in logs, database fields, or API responses. |
| NFR-07 | JWT signing shall use HS256 with a secret of ≥ 256 bits, sourced from an environment variable. The secret shall not be present in any source file or version-controlled config. |
| NFR-08 | All API responses shall include the following security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security` (in production). |
| NFR-09 | All user-supplied input shall be validated server-side using Pydantic schema validation before reaching business logic or database layer. Invalid inputs shall return HTTP 422 with field-level error details. |
| NFR-10 | SQL queries shall use parameterized statements exclusively. String interpolation into query bodies is prohibited. |
| NFR-11 | The `is_deleted` filter (`WHERE is_deleted = false`) shall be applied at the SQLAlchemy service layer — not in the route layer — for every query that returns expense records. |
| NFR-12 | Cross-user data access enforcement shall occur at the service layer using the JWT's `user_id` claim, not solely via URL parameter validation. |
| NFR-13 | The application shall run over HTTPS in production. HTTP-only deployments are not acceptable for production use. |

---

### 2.3 Reliability & Consistency

| ID | Requirement |
|----|-------------|
| NFR-14 | All write operations that span multiple tables (e.g., expense creation with audit record) shall execute within a single database transaction. A failure in any step shall roll back the entire operation. |
| NFR-15 | Database schema changes shall be managed exclusively through Alembic migration files. Direct schema mutation outside migrations is prohibited. |
| NFR-16 | The `expenses`, `users`, and `budgets` tables shall carry `created_at` and `updated_at` columns with database-level default and on-update triggers. |
| NFR-17 | Soft-deleted expense records shall carry a `deleted_at` timestamp. The `is_deleted` column shall have a non-null constraint with a default of `false`. |
| NFR-18 | The `(user_id, category_id, month, year)` constraint on the `budgets` table shall be enforced at the database level (UNIQUE constraint), not solely in application code. |
| NFR-19 | The system shall return deterministic, schema-consistent error responses (HTTP status code + `detail` field) for all handled error conditions. Unhandled exceptions shall return HTTP 500 with a generic message — not a stack trace. |

---

### 2.4 Usability

| ID | Requirement |
|----|-------------|
| NFR-20 | The React frontend shall render correctly on viewport widths from 375 px (mobile) to 1440 px (desktop) without horizontal scrolling or overlapping elements. |
| NFR-21 | All form fields shall display inline validation errors on blur. Submission shall be blocked while any required field is empty or fails format validation. |
| NFR-22 | Budget utilization indicators shall use colour coding consistent with the `budget_status` field: green for OK, amber for WARNING, red for EXCEEDED. |
| NFR-23 | API error messages returned to the frontend shall be human-readable (e.g., "Amount must be a positive number") and shall not expose internal stack traces or database identifiers. |

---

### 2.5 Observability

| ID | Requirement |
|----|-------------|
| NFR-24 | The application shall emit structured JSON logs for the following events: user login (success and failure), expense created/edited/deleted, export requested, and unhandled exceptions. Each log entry shall include `timestamp`, `level`, `event`, `user_id` (where applicable), and `request_id`. |
| NFR-25 | Each incoming HTTP request shall be assigned a unique `request_id` (UUID). This ID shall appear in the response header (`X-Request-ID`) and in all log entries generated during that request's lifecycle. |
| NFR-26 | The application shall expose a `GET /health` endpoint that returns HTTP 200 and database connectivity status. No authentication shall be required for this endpoint. |

---

## 3. Constraints

### Technology Mandates

| Constraint | Specification |
|------------|---------------|
| **Backend framework** | FastAPI (Python). No other backend framework is permitted. |
| **Frontend framework** | React.js with plain CSS. No CSS-in-JS libraries (styled-components, Emotion). Tailwind is permitted. No Next.js or SSR framework. |
| **Database** | PostgreSQL (version 13 or above). SQLite, MySQL, and other engines are not permitted. |
| **ORM / Query layer** | SQLAlchemy (async preferred). Raw SQL is permitted only for performance-critical queries where ORM overhead is documented and justified. |
| **Migrations** | Alembic. All schema changes must be versioned migration files. |
| **API style** | RESTful HTTP API. All data exchange in JSON. No GraphQL, gRPC, or WebSocket endpoints. |
| **API documentation** | Auto-generated Swagger/OpenAPI UI via FastAPI's built-in `/docs` endpoint. All routes, request schemas, and response schemas must be documented. |
| **Authentication mechanism** | JWT (HS256). No session cookies, no OAuth flows. |
| **Password hashing** | bcrypt via `passlib`. No MD5, SHA-1, or unsalted hashes. |

### Infrastructure & Deployment Constraints

| Constraint | Specification |
|------------|---------------|
| **Deployment model** | Single-instance deployment serving one household. Multi-tenant architecture is out of scope. |
| **Secret management** | All secrets (DB credentials, JWT secret, environment flags) sourced from environment variables. A `.env.example` file shall document all required keys. No secrets in source code or committed `.env` files. |
| **Database host** | The application expects a PostgreSQL instance reachable via the `DATABASE_URL` environment variable. Database provisioning is outside this project's scope. |
| **Production transport** | HTTPS only. HTTP must redirect to HTTPS or be disabled in production. |

### Development Constraints

| Constraint | Specification |
|------------|---------------|
| **Environment file** | A `.env.example` must be committed, listing every required variable with placeholder values and descriptions. |
| **README** | A `README.md` must document: local setup, environment variable configuration, database migration steps, and how to seed the Admin account. |
| **Admin seeding** | A repeatable seed script (or Alembic data migration) shall create the Admin account on first run. Running it again on an existing database shall be idempotent. |

---

## 4. Out of Scope

The following are explicitly excluded from v1.0. Implementation of any item below requires a formal scope change and an updated FRAMING.md.

| # | Excluded Feature | Notes |
|---|-----------------|-------|
| 1 | **Bank / payment integrations** | No connection to bank APIs, UPI, credit card feeds, or any external financial service. All data is manually entered. |
| 2 | **OAuth / social login** | No login via Google, Facebook, Apple, or any third-party identity provider. |
| 3 | **Multi-factor authentication (MFA)** | No OTP, TOTP, SMS verification, or biometric authentication. |
| 4 | **AI / ML features** | No expense prediction, anomaly detection, smart categorisation, or automated insights of any kind. |
| 5 | **Native mobile apps** | No iOS or Android application. No offline mode, service worker, or push notifications. |
| 6 | **Multi-currency support** | All amounts are stored and displayed in a single, configured currency. No conversion, exchange rates, or currency selection. |
| 7 | **Multi-tenant / multi-household** | One deployment serves exactly one household. Tenant isolation, sub-accounts, and household switching are out of scope. |
| 8 | **Microservices / distributed architecture** | Single deployable backend service only. No message queues, service mesh, or event-driven architecture. |
| 9 | **CI/CD pipelines** | Build, test, and deployment automation are not delivered as part of this project. |
| 10 | **Background job processing** | No task queues (Celery, RQ, etc.). All operations are synchronous request-response. |
| 11 | **Server-persisted exports** | Export files are generated on-demand and streamed to the client. No server-side storage of generated files. |
| 12 | **Hard delete of any record** | Users, expenses, and categories are never hard-deleted through the application layer. Only soft-delete and deactivation are supported. |

---

## 5. Success Metrics

The following metrics define measurable outcomes that confirm the system is functioning correctly in production. Each metric specifies how it is measured and its acceptance threshold.

### Functional Completeness

| Metric | Measurement Method | Target |
|--------|--------------------|--------|
| **FR coverage** | All FR-01 through FR-46 have at least one passing integration test against a test database. | 100% of functional requirements covered |
| **Role enforcement** | Automated test suite sends MEMBER-role JWT to every ADMIN-only endpoint and verifies HTTP 403 response. | 100% of admin endpoints return 403 for MEMBER token |
| **Soft-delete containment** | Automated query after soft-delete verifies the record does not appear in list, search, dashboard, or export responses. | 0 soft-deleted records surfaced in any response |
| **Budget upsert correctness** | Submitting the same `(user_id, category_id, month, year)` tuple twice results in exactly 1 row in the budgets table. | 0 duplicate budget rows in production database |

### Performance

| Metric | Measurement Method | Target |
|--------|--------------------|--------|
| **Expense list latency** | Load test with 10 concurrent users, 30-second run, fetching paginated expense lists. Measure p95 response time. | p95 ≤ 500 ms |
| **Login latency** | Load test: 10 concurrent login requests. Measure p95 response time. | p95 ≤ 300 ms |
| **CSV export speed** | Timed export request for a user with 5,000 expense records. | Completes in ≤ 3 seconds |
| **PDF export speed** | Timed export request for a user with 500 expense records. | Completes in ≤ 5 seconds |

### Security

| Metric | Measurement Method | Target |
|--------|--------------------|--------|
| **No plain-text passwords** | Database audit: `SELECT` on `users.password_hash` column must return bcrypt-hashed values (prefixed `$2b$`) for all rows. | 0 plain-text passwords in database |
| **Expired token rejection** | Send a request with a JWT whose `exp` claim is in the past. Verify HTTP 401 is returned. | 100% rejection rate for expired tokens |
| **Cross-user access rejection** | Authenticated as User A, attempt to read/edit/delete User B's expense by ID. Verify HTTP 403. | 100% rejection rate for cross-user access attempts |
| **No secrets in source** | Static analysis scan (e.g., `trufflehog` or `gitleaks`) on the repository. | 0 secrets found in committed code |

### Reliability

| Metric | Measurement Method | Target |
|--------|--------------------|--------|
| **Uptime** | HTTP health check polling (`GET /health`) at 1-minute intervals during active use period. | ≥ 99.5% availability during peak usage windows |
| **Transaction rollback correctness** | Inject a forced failure mid-transaction during integration tests. Verify no partial writes exist in the database. | 0 partial write records after simulated failures |
| **Migration idempotency** | Run `alembic upgrade head` twice on a clean database. Verify no errors and schema matches expected state. | 0 errors on repeated migration runs |

### User Experience

| Metric | Measurement Method | Target |
|--------|--------------------|--------|
| **Mobile responsiveness** | Manual and automated rendering check (e.g., Playwright) at 375 px, 768 px, and 1440 px viewport widths. | 0 layout overflow or element overlap issues across all three viewports |
| **Form validation coverage** | For each user-facing form, submit with each required field blank. Verify inline error appears without page reload. | 100% of required form fields display inline errors on invalid submission |
| **API error legibility** | Review all 4xx error response bodies. Verify each `detail` field is a human-readable sentence, not a Python exception name or SQL fragment. | 100% of error responses contain user-readable messages |

---

*This PRD is derived from and governed by FRAMING.md v1.0. Any requirement change that contradicts or extends beyond the scope boundaries defined in FRAMING.md requires a formal scope review before implementation.*
