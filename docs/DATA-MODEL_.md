# DATA-MODEL.md — Family Expense Tracker
## Database Design & Data Modeling Reference v1.0

> **Project:** Family Expense Tracker
> **Version:** 1.0.0
> **Status:** Approved for Development
> **Last Updated:** 2026-06-05
> **Source References:** PRD_FamilyExpenseTracker_v1.0 · ARCH.md v1.0 · FRAMING.md v1.0

---

## Table of Contents

1. [Entity List](#1-entity-list)
2. [Entity Schemas](#2-entity-schemas)
3. [Relationships](#3-relationships)
4. [Indexing Decisions](#4-indexing-decisions)
5. [Constraint Decisions](#5-constraint-decisions)
6. [Soft Delete Strategy](#6-soft-delete-strategy)
7. [Audit Columns](#7-audit-columns)
8. [Data Integrity & Validation Decisions](#8-data-integrity--validation-decisions)
9. [Scalability Considerations](#9-scalability-considerations)

---

## 1. Entity List

The system comprises four core entities and two optional future-ready entities. Core entities are required for v1.0. Optional entities are documented to preserve forward-compatibility decisions in the schema design.

### Core Entities

| # | Entity | Purpose | Owned By |
|---|--------|---------|----------|
| 1 | **users** | Stores all registered accounts — Admin and Member. The single source of truth for identity, role, and account status across the system. | System (Admin-seeded for ADMIN role; self-registered for MEMBER role) |
| 2 | **categories** | The shared, Admin-managed taxonomy of spending types available to all Members for expense and budget assignment. | Admin |
| 3 | **expenses** | The primary transactional record of the system. Each row represents one spending event logged by a Member. Subject to soft delete. | Member (user_id FK) |
| 4 | **budgets** | Monthly per-category spending limits set by Members. Scoped to a `(user_id, category_id, month, year)` composite key. | Member (user_id FK) |

### Optional Future-Ready Entities

| # | Entity | Purpose | Justification |
|---|--------|---------|---------------|
| 5 | **refresh_tokens** | Stores long-lived refresh tokens mapped to user sessions, enabling token rotation without re-authentication. | Not required in v1.0 (60-minute access token TTL is acceptable at household scale), but the schema slot should be reserved to avoid a breaking migration if mobile clients are added (see ARCH.md §6.4). |
| 6 | **audit_logs** | An append-only ledger of high-significance system events: logins, role changes, deactivations, deletions. | Not required in v1.0 (structured application-level logs cover this use case). Introduced here as a forward-compatibility anchor for future compliance or forensic requirements. The users, expenses, and budgets tables already carry sufficient temporal metadata to reconstruct history without this table in v1.0. |

---

## 2. Entity Schemas

### 2.1 users

Holds all user accounts in the system. The `role` column is an application-level enum enforced at both the application and database layers. There is exactly one `ADMIN` account per deployment, created via seed script. All other accounts are `MEMBER` role, self-registered.

| Column | Type | Nullable | Default | Constraints | Description |
|--------|------|----------|---------|-------------|-------------|
| `id` | `SERIAL` | NOT NULL | auto | PK | Surrogate primary key. SERIAL chosen over UUID for compact FK storage in high-volume join columns (`expenses.user_id`, `budgets.user_id`). |
| `name` | `VARCHAR(150)` | NOT NULL | — | — | Display name. 150-character ceiling accommodates long names without unbounded storage. |
| `email` | `VARCHAR(255)` | NOT NULL | — | UNIQUE, lowercase-normalised at application layer | Login identifier. UNIQUE constraint enforced at DB level. Application normalises to lowercase before insert to prevent case-variant duplicates that the constraint alone would not catch. |
| `password_hash` | `VARCHAR(255)` | NOT NULL | — | — | bcrypt hash (prefixed `$2b$`). 255 characters accommodates current bcrypt output length with room for future algorithm migration. Plain-text passwords are never stored. |
| `role` | `VARCHAR(10)` | NOT NULL | `'MEMBER'` | CHECK (`role IN ('ADMIN', 'MEMBER')`) | Role assignment. Defaulting to MEMBER at the DB level ensures that even a direct INSERT without an explicit role value cannot accidentally create an ADMIN account. |
| `is_active` | `BOOLEAN` | NOT NULL | `TRUE` | — | Account status. Deactivated accounts cannot authenticate. Preferred over deletion to preserve historical expense associations (see FRAMING.md §4). |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | — | UTC timestamp of account creation. |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | Updated via application layer on every write | UTC timestamp of last profile modification. |
| `deleted_at` | `TIMESTAMPTZ` | NULL | `NULL` | — | Reserved for future Admin account deactivation audit. Not used in v1.0 core flows (deactivation uses `is_active`), but included for audit completeness. |

**Design note on `id` type:** SERIAL (integer sequence) is preferred over UUID for the `users` table because `user_id` appears as a foreign key on every row in the `expenses` and `budgets` tables. Integer FKs require less storage per row, produce smaller composite indexes, and result in faster join operations at scale. The trade-off — predictable sequential IDs — is acceptable for a single-household deployment with no public enumeration risk beyond the authentication layer.

---

### 2.2 categories

The Admin-managed reference table of spending categories. Shared across all Members. Low write volume; primarily read by every expense and budget operation. Category names must be globally unique (case-insensitive uniqueness enforced at the application layer; DB UNIQUE constraint on the stored value enforces physical uniqueness after normalisation).

| Column | Type | Nullable | Default | Constraints | Description |
|--------|------|----------|---------|-------------|-------------|
| `id` | `SERIAL` | NOT NULL | auto | PK | Surrogate primary key. |
| `name` | `VARCHAR(100)` | NOT NULL | — | UNIQUE | Category label displayed across all views. Stored as-entered; application normalises to lowercase before uniqueness check. 100-character ceiling is sufficient for descriptive category names. |
| `description` | `TEXT` | NULL | `NULL` | — | Optional Admin-provided clarification. TEXT type to allow flexible length without a hard ceiling on descriptions. |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | — | UTC timestamp of category creation. |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | Updated via application layer on every write | UTC timestamp of last category edit. |

**Design note:** Categories do not carry a soft-delete flag. Instead, deletion is prevented at the application layer if any expense references the category (FR-15). This preserves referential integrity without the complexity of cascading soft-delete semantics across the expenses table. A category that becomes obsolete can be left in place; it will no longer be assigned to new expenses if the Admin removes it from the active UI list (a future `is_active` flag extension, if needed, does not require a schema change — the column can be added via migration).

---

### 2.3 expenses

The highest-volume table in the system. Each row represents one spending event. This table is the primary target of all filter, search, sort, pagination, dashboard aggregation, and export queries. Indexing strategy is accordingly the most detailed in the system.

| Column | Type | Nullable | Default | Constraints | Description |
|--------|------|----------|---------|-------------|-------------|
| `id` | `SERIAL` | NOT NULL | auto | PK | Surrogate primary key. |
| `user_id` | `INTEGER` | NOT NULL | — | FK → users(id) ON DELETE RESTRICT | Owner of the expense. Set from the JWT claim at service layer — never from the request body. RESTRICT prevents user deletion while expenses exist (user deactivation is used instead). |
| `category_id` | `INTEGER` | NOT NULL | — | FK → categories(id) ON DELETE RESTRICT | Category assigned to the expense. RESTRICT prevents deleting a category that is in use (FR-15). |
| `amount` | `NUMERIC(12, 2)` | NOT NULL | — | CHECK (`amount > 0`) | Expense value. `NUMERIC(12, 2)` supports amounts up to 9,999,999,999.99 — sufficient for any household transaction in any single currency. CHECK constraint enforces positive-only values at the DB level as a backstop to application-layer validation. |
| `description` | `VARCHAR(255)` | NOT NULL | — | — | User-provided expense note. 255-character ceiling enforced at DB level matches the application validation rule (FR-18). |
| `expense_date` | `DATE` | NOT NULL | — | — | The calendar date on which the expense occurred. `DATE` type (not `TIMESTAMPTZ`) is used because users enter a date, not a precise time. This also simplifies month/year extraction in analytics queries without timezone conversion ambiguity. |
| `is_deleted` | `BOOLEAN` | NOT NULL | `FALSE` | — | Soft-delete flag. Non-null default ensures that any INSERT without an explicit value is correctly recorded as not-deleted. All queries must filter `WHERE is_deleted = FALSE`. |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | — | UTC timestamp of expense creation. |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | Updated via application layer on every write | UTC timestamp of last edit. |
| `deleted_at` | `TIMESTAMPTZ` | NULL | `NULL` | — | UTC timestamp set when `is_deleted` is flipped to `TRUE`. Provides an auditable record of when the deletion occurred (NFR-17). |

**Design note on `amount` precision:** `NUMERIC(12, 2)` stores exact decimal values, avoiding the floating-point rounding errors that `FLOAT` or `DOUBLE PRECISION` would introduce for financial sums. Aggregation queries (`SUM(amount)`) using NUMERIC produce deterministic, correct totals regardless of how many records are accumulated.

---

### 2.4 budgets

Monthly spending limits set by Members. One row per `(user_id, category_id, month, year)` combination. The UNIQUE constraint on this composite key is the authoritative guard against duplicates; the application uses upsert semantics so that submitting a budget for an existing period updates the amount rather than creating a second row (ADR-004).

| Column | Type | Nullable | Default | Constraints | Description |
|--------|------|----------|---------|-------------|-------------|
| `id` | `SERIAL` | NOT NULL | auto | PK | Surrogate primary key. A natural key on `(user_id, category_id, month, year)` could theoretically serve as PK, but a surrogate key is preferred to simplify FK references if this table is joined in future analytics. |
| `user_id` | `INTEGER` | NOT NULL | — | FK → users(id) ON DELETE RESTRICT | Budget owner. RESTRICT prevents user deletion while budget records exist. |
| `category_id` | `INTEGER` | NOT NULL | — | FK → categories(id) ON DELETE RESTRICT | Category the budget applies to. RESTRICT prevents deleting a category that has associated budgets. |
| `monthly_limit` | `NUMERIC(12, 2)` | NOT NULL | — | CHECK (`monthly_limit > 0`) | The spending ceiling for the given category/month/year. Uses the same NUMERIC precision as `expenses.amount` for consistent aggregation arithmetic. |
| `month` | `SMALLINT` | NOT NULL | — | CHECK (`month BETWEEN 1 AND 12`) | Calendar month (1 = January, 12 = December). SMALLINT is sufficient; CHECK ensures only valid month values are stored. |
| `year` | `SMALLINT` | NOT NULL | — | CHECK (`year BETWEEN 2000 AND 2100`) | Four-digit calendar year. SMALLINT covers the operational range; the CHECK constraint prevents pathological inputs (year = 0, year = 9999). |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | — | UTC timestamp of budget creation. |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | Updated via application layer on every upsert | UTC timestamp of last update. Important for distinguishing initial creation from revision in audit contexts. |

**UNIQUE constraint:** `UNIQUE (user_id, category_id, month, year)` — this is the table-level constraint that makes the upsert target unambiguous. It is enforced at the database level, not solely in application code (NFR-18).

---

### 2.5 refresh_tokens (Optional — Future-Ready)

Not implemented in v1.0. Schema is documented here to preserve the design decision for the first migration that introduces mobile client support.

| Column | Type | Nullable | Default | Constraints | Description |
|--------|------|----------|---------|-------------|-------------|
| `id` | `SERIAL` | NOT NULL | auto | PK | Surrogate primary key. |
| `user_id` | `INTEGER` | NOT NULL | — | FK → users(id) ON DELETE CASCADE | Owning user. CASCADE delete is appropriate here: if a user is deleted, their refresh tokens are no longer meaningful. (Note: v1.0 does not hard-delete users, but the cascade is set defensively.) |
| `token_hash` | `VARCHAR(255)` | NOT NULL | — | UNIQUE | Hash of the refresh token (never the raw value). UNIQUE ensures one-to-one lookup. |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL | — | — | Expiry of the refresh token. Application validates this before issuing a new access token. |
| `revoked_at` | `TIMESTAMPTZ` | NULL | `NULL` | — | Set when the token is explicitly revoked (logout, password change). |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | — | Issuance timestamp. |

---

### 2.6 audit_logs (Optional — Future-Ready)

Not implemented in v1.0. Structured application-level logs (NFR-24, NFR-25) cover the v1.0 observability requirement. This table is documented as the migration target if compliance-grade, queryable audit history is required.

| Column | Type | Nullable | Default | Constraints | Description |
|--------|------|----------|---------|-------------|-------------|
| `id` | `BIGSERIAL` | NOT NULL | auto | PK | BIGSERIAL (64-bit) to accommodate high-volume append-only growth without sequence exhaustion. |
| `event_type` | `VARCHAR(50)` | NOT NULL | — | — | Categorised event label (e.g., `USER_DEACTIVATED`, `EXPENSE_DELETED`, `LOGIN_FAILURE`). |
| `actor_user_id` | `INTEGER` | NULL | `NULL` | FK → users(id) ON DELETE SET NULL | The user who triggered the event. NULL for system-initiated events. SET NULL on user deletion to retain the audit record without a dangling FK. |
| `target_user_id` | `INTEGER` | NULL | `NULL` | FK → users(id) ON DELETE SET NULL | The user whose record was affected (may differ from actor in Admin operations). |
| `target_entity` | `VARCHAR(50)` | NULL | `NULL` | — | The table or resource type affected (e.g., `expenses`, `users`). |
| `target_entity_id`| `INTEGER` | NULL | `NULL` | — | The ID of the affected record. Not a typed FK to avoid coupling this table to every entity. |
| `metadata` | `JSONB` | NULL | `NULL` | — | Arbitrary structured context (e.g., changed fields, filter parameters applied at export time). JSONB allows flexible schema evolution without table alterations. |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `NOW()` | — | Immutable event timestamp. This column should never be updated; audit_logs rows are append-only. |

---

## 3. Relationships

### 3.1 Relationship Summary

| Relationship | Cardinality | FK Column | Cascade Rule | Notes |
|-------------|-------------|-----------|--------------|-------|
| users → expenses | One-to-Many | `expenses.user_id` | RESTRICT on delete | A user can have zero or many expenses; each expense belongs to exactly one user. |
| users → budgets | One-to-Many | `budgets.user_id` | RESTRICT on delete | A user can have zero or many budget entries; each budget entry belongs to exactly one user. |
| categories → expenses | One-to-Many | `expenses.category_id` | RESTRICT on delete | A category can be referenced by zero or many expenses; each expense has exactly one category. RESTRICT prevents deleting in-use categories. |
| categories → budgets | One-to-Many | `budgets.category_id` | RESTRICT on delete | A category can be referenced by zero or many budget entries; each budget entry has exactly one category. |

### 3.2 Cascade Rule Rationale

**RESTRICT is used exclusively.** No CASCADE DELETE is applied to core data entities. This is a deliberate data integrity decision:

- User deactivation (not deletion) is the Admin's only account removal path. No application code path deletes a user row in v1.0. RESTRICT is a safety net against future accidental hard-deletes at the database layer.
- Category deletion is blocked at the application layer if expenses reference the category. RESTRICT at the FK level is the final backstop, consistent with this rule.
- Soft-deleted expenses remain in the database permanently. A cascade that could remove them would violate the audit preservation principle (FRAMING.md §5).

### 3.3 Entity Relationship Diagram

```
+------------------+          +---------------------+
|      users       |          |      categories     |
+------------------+          +---------------------+
| PK id            |          | PK id               |
|    name          |          |    name (UNIQUE)     |
|    email (UNIQUE)|          |    description      |
|    password_hash |          |    created_at        |
|    role          |          |    updated_at        |
|    is_active     |          +----------+----------+
|    created_at    |                     |
|    updated_at    |                     |
|    deleted_at    |                     |
+--------+---------+                     |
         |                               |
         | 1                             | 1
         |                               |
         | N                             | N
         |                               |
+--------+---------+          +----------+----------+
|     expenses     |          |       budgets       |
+------------------+          +---------------------+
| PK id            |          | PK id               |
| FK user_id       +----------+ FK user_id          |
| FK category_id   +----------+ FK category_id      |
|    amount        |          |    monthly_limit    |
|    description   |          |    month            |
|    expense_date  |          |    year             |
|    is_deleted    |          |    created_at       |
|    created_at    |          |    updated_at       |
|    updated_at    |          +---------------------+
|    deleted_at    |          | UNIQUE              |
+------------------+          | (user_id,           |
                               |  category_id,       |
                               |  month, year)       |
                               +---------------------+
```

**Reading the diagram:**
- `users` is the root entity; all transactional data (expenses, budgets) is owned by a user.
- `categories` is a shared reference table; it has no owner and is referenced by both `expenses` and `budgets`.
- The UNIQUE constraint box on `budgets` represents the composite key — the enforcement point for upsert semantics.
- No direct relationship exists between `expenses` and `budgets`. Budget utilization (the comparison of budget amount against total spend) is computed at query time by the service layer — it is not stored as a derived column.

---

## 4. Indexing Decisions

### 4.1 Strategy Overview

Indexes are defined to serve three query profiles:

1. **Authentication and identity lookups** — point queries by email or user ID.
2. **Member expense queries** — paginated, filtered, sorted reads by a single user.
3. **Admin and dashboard analytics** — cross-user aggregation queries scoped by date range, category, or month/year.

All index definitions are enforced via Alembic migration files. No index is created directly in the database outside migrations.

---

### IDX_USERS_EMAIL

- **Table:** `users`
- **Columns:** `(email)`
- **Type:** UNIQUE index (implicit from UNIQUE constraint)
- **Purpose:** Login credential lookup — `SELECT * FROM users WHERE email = $1`. This query executes on every login attempt and must resolve in constant time regardless of user count.
- **Tradeoff:** Minimal write overhead (user registrations are infrequent). The uniqueness guarantee is the primary benefit.

---

### IDX_EXPENSES_USER_DATE

- **Table:** `expenses`
- **Columns:** `(user_id, expense_date DESC)`
- **Type:** Composite B-tree index
- **Purpose:** Serves the primary member expense list query: `WHERE user_id = $1 AND is_deleted = FALSE ORDER BY expense_date DESC`. The leftmost column (`user_id`) enables index range scans for a specific user; the trailing sort direction (`DESC`) aligns with the default sort order, eliminating a sort step for the common case.
- **Tradeoff:** Moderate write overhead on every expense insert. Acceptable given that reads (browsing, filtering, dashboard) significantly outnumber writes in typical household usage.

---

### IDX_EXPENSES_USER_CATEGORY

- **Table:** `expenses`
- **Columns:** `(user_id, category_id)`
- **Type:** Composite B-tree index
- **Purpose:** Serves category-filtered expense queries (`WHERE user_id = $1 AND category_id = $2 AND is_deleted = FALSE`) and budget utilization calculations (`SUM(amount) WHERE user_id = $1 AND category_id = $2 AND month AND year`). This index is the primary accelerator for dashboard category-breakdown queries.
- **Tradeoff:** Additional write overhead per insert. Worth the cost given that category-filtered queries are the backbone of both the member dashboard and budget progress calculation.

---

### IDX_EXPENSES_USER_MONTH_YEAR

- **Table:** `expenses`
- **Columns:** `(user_id, EXTRACT(YEAR FROM expense_date), EXTRACT(MONTH FROM expense_date))`
- **Type:** Composite functional index
- **Purpose:** Serves monthly dashboard aggregation queries without a full table scan on `expense_date`. Queries of the form `WHERE user_id = $1 AND EXTRACT(YEAR FROM expense_date) = $2 AND EXTRACT(MONTH FROM expense_date) = $3` — which power the monthly spending summary and budget utilization calculation — benefit directly from this index.
- **Tradeoff:** Functional indexes carry slightly higher maintenance cost than plain column indexes. The dashboard is queried frequently (especially at month-end); the cost is justified.

---

### IDX_EXPENSES_IS_DELETED

- **Table:** `expenses`
- **Columns:** `(is_deleted)`
- **Type:** Partial B-tree index (`WHERE is_deleted = FALSE`)
- **Purpose:** All standard expense queries filter `WHERE is_deleted = FALSE`. A partial index covering only non-deleted rows means the index contains only the active record population — dramatically smaller than a full-table index as soft-deleted records accumulate over time.
- **Tradeoff:** Queries that specifically target deleted records (e.g., future admin audit tools) cannot use this index. This is an acceptable tradeoff: such queries are rare and operational, not on the hot path.

---

### IDX_EXPENSES_DATE_RANGE

- **Table:** `expenses`
- **Columns:** `(expense_date)`
- **Type:** B-tree index
- **Purpose:** Serves date-range filter queries (`WHERE expense_date BETWEEN $1 AND $2`) used in export and filtered list endpoints. Also supports the 12-month trend query (`WHERE expense_date >= NOW() - INTERVAL '12 months'`).
- **Tradeoff:** Overlaps partially with `IDX_EXPENSES_USER_DATE` for user-scoped queries. Retained as a standalone index because Admin-scoped cross-user date-range queries (which do not have a `user_id` predicate) require a date-only index to avoid full table scans.

---

### IDX_BUDGETS_USER_MONTH_YEAR

- **Table:** `budgets`
- **Columns:** `(user_id, month, year)`
- **Type:** Composite B-tree index (partially covered by the UNIQUE constraint index)
- **Purpose:** Serves the primary budget list query (`WHERE user_id = $1 AND month = $2 AND year = $3`). The UNIQUE constraint on `(user_id, category_id, month, year)` already creates a composite index; the question is whether a narrower index on `(user_id, month, year)` — without `category_id` — is beneficial. Given the low cardinality of this table (one row per user per category per month), the UNIQUE index is sufficient and no additional index is needed.
- **Note:** The UNIQUE constraint index (`UNIQUE (user_id, category_id, month, year)`) serves double duty as the primary access path for this table. No additional budget-specific index is required in v1.0.

---

### IDX_CATEGORIES_NAME

- **Table:** `categories`
- **Columns:** `(name)`
- **Type:** UNIQUE index (implicit from UNIQUE constraint)
- **Purpose:** Uniqueness enforcement and name-based lookup for conflict checks during create and edit operations.
- **Tradeoff:** Negligible — category writes are rare.

---

### Index Summary Table

| Index Name | Table | Columns | Type | Primary Use Case |
|------------|-------|---------|------|-----------------|
| `IDX_USERS_EMAIL` | users | (email) | UNIQUE | Login lookup |
| `IDX_EXPENSES_USER_DATE` | expenses | (user_id, expense_date DESC) | Composite | Member expense list, default sort |
| `IDX_EXPENSES_USER_CATEGORY` | expenses | (user_id, category_id) | Composite | Category filter, budget utilization |
| `IDX_EXPENSES_USER_MONTH_YEAR` | expenses | (user_id, YEAR(date), MONTH(date)) | Composite functional | Monthly dashboard aggregation |
| `IDX_EXPENSES_IS_DELETED` | expenses | (is_deleted) WHERE FALSE | Partial | Soft-delete filter acceleration |
| `IDX_EXPENSES_DATE_RANGE` | expenses | (expense_date) | B-tree | Date-range queries, exports, trend chart |
| `IDX_BUDGETS_UNIQUE` | budgets | (user_id, category_id, month, year) | UNIQUE | Upsert target, budget lookup |
| `IDX_CATEGORIES_NAME` | categories | (name) | UNIQUE | Uniqueness enforcement |

---

## 5. Constraint Decisions

### 5.1 Primary Keys

All tables use `SERIAL` (auto-incrementing integer) surrogate primary keys. This is consistent with the integer FK design decision documented in §2.1. All PKs carry an implicit NOT NULL and UNIQUE constraint.

### 5.2 Foreign Keys

| FK Column | References | ON DELETE | Rationale |
|-----------|-----------|-----------|-----------|
| `expenses.user_id` | `users(id)` | RESTRICT | No code path hard-deletes users. RESTRICT is a safety net. |
| `expenses.category_id` | `categories(id)` | RESTRICT | Application enforces FR-15 (no deletion of in-use categories); RESTRICT is the DB backstop. |
| `budgets.user_id` | `users(id)` | RESTRICT | Same as expenses.user_id. |
| `budgets.category_id` | `categories(id)` | RESTRICT | Same rationale as expenses.category_id. Budget rows that reference a category count as "in use." |

All foreign key relationships use `ON UPDATE NO ACTION` (the default). User IDs and category IDs are stable surrogate keys that are never modified after creation, making ON UPDATE behavior irrelevant.

### 5.3 Unique Constraints

| Table | Unique Constraint | Scope | Rationale |
|-------|-----------------|-------|-----------|
| `users` | `(email)` | Global | FR-01 — one account per email address. |
| `categories` | `(name)` | Global | FR-13 — category names must be unique. Case-insensitive uniqueness is enforced at the application layer before this constraint is evaluated. |
| `budgets` | `(user_id, category_id, month, year)` | Per user | FR-29 / ADR-004 — one budget entry per user/category/period. Upsert target. |

### 5.4 NOT NULL Constraints

Every column that carries business meaning is NOT NULL. NULL is reserved for columns that represent explicitly optional or absent data:

- `categories.description` — an Admin may not provide a description; NULL is a valid semantic state.
- `expenses.deleted_at` — NULL means not deleted; non-NULL means deleted. This is intentional.
- `users.deleted_at` — reserved; NULL in all v1.0 records.

### 5.5 CHECK Constraints

| Table | Column | CHECK Expression | Rationale |
|-------|--------|-----------------|-----------|
| `users` | `role` | `role IN ('ADMIN', 'MEMBER')` | Prevents any role value outside the defined enum, even via direct DB writes. |
| `expenses` | `amount` | `amount > 0` | FR-18 — amounts must be positive. Application validation is the first line of defence; this is the DB backstop. |
| `budgets` | `monthly_limit` | `monthly_limit > 0` | FR-28 — budget amounts must be positive. |
| `budgets` | `month` | `month BETWEEN 1 AND 12` | FR-28 — valid calendar month range. |
| `budgets` | `year` | `year BETWEEN 2000 AND 2100` | Operational range guard. Prevents erroneous values (year = 0, year = 20260 typo) from being stored. |

---

## 6. Soft Delete Strategy

### 6.1 Scope

Soft delete is applied exclusively to the `expenses` table. The `users` table uses an `is_active` flag for deactivation (not soft delete). The `categories` table uses referential integrity enforcement to prevent deletion of in-use records rather than soft delete. The `budgets` table does not support deletion at all in v1.0.

| Table | Mechanism | Hard Delete Available? |
|-------|-----------|----------------------|
| `expenses` | `is_deleted` flag + `deleted_at` timestamp | No |
| `users` | `is_active` flag (deactivation, not deletion) | No |
| `categories` | RESTRICT FK — deletion blocked if in use | Only if no FKs reference the record |
| `budgets` | No deletion path in v1.0 | No |

### 6.2 Why Soft Delete for Expenses

Financial records must be auditable. A Member who "deletes" an expense is expressing that they no longer want to see it in their active view — not that they want the financial fact destroyed. Hard deletion would:

- Break dashboard historical accuracy (a deleted expense would vanish from month totals it was once part of).
- Eliminate the audit trail that FRAMING.md §5 explicitly requires.
- Prevent any future recovery or dispute resolution capability.

### 6.3 Implementation Invariants

The following rules are non-negotiable and must be enforced at every level of the stack:

1. **No query that returns expense data to a user may omit `WHERE is_deleted = FALSE`.** This filter is applied in the Repository layer (not in the Service or Router layer) so that it is structurally impossible to write a new query path that forgets it.
2. **`deleted_at` is set at the same time as `is_deleted = TRUE`.** These two values are always consistent; there is no valid state where one is set and the other is not.
3. **Soft-deleted records are excluded from all aggregations** — dashboard totals, budget utilization calculations, export contents, and search results.
4. **The Admin's household-wide views also apply the soft-delete filter.** Soft-deleted expenses are invisible to the Admin in standard views, consistent with the Member experience.

### 6.4 Recovery Considerations

Soft-deleted records remain physically present in the database. A future administrative recovery path (not in v1.0 scope) could be implemented by:

- Adding an admin-only endpoint that fetches records where `is_deleted = TRUE` for a given user.
- Allowing the Admin to flip `is_deleted = FALSE` and clear `deleted_at` for a specific record.

No schema change is required to support this. The columns exist; only the application logic and API surface need to be added.

### 6.5 Storage Growth

The `expenses` table grows indefinitely because soft-deleted records are never removed. At the projected volume of 150–1,000 records per month for a 10-member household, the table will reach approximately 100,000–1,000,000 rows after 10 years. This is well within PostgreSQL's operational range with proper indexing. See §9 for archival strategy discussion.

---

## 7. Audit Columns

### 7.1 Standard Audit Fields

Every table in the system (except `audit_logs`, which is append-only) carries the following temporal tracking columns:

| Column | Type | Tables Present | Behaviour |
|--------|------|---------------|-----------|
| `created_at` | `TIMESTAMPTZ` | users, expenses, categories, budgets | Set to `NOW()` at insert via DB default. Never updated. |
| `updated_at` | `TIMESTAMPTZ` | users, expenses, budgets | Set to `NOW()` at insert. Updated via application layer on every write operation. |
| `deleted_at` | `TIMESTAMPTZ` | users, expenses | NULL until deletion/deactivation event. Set by application, not DB trigger, to preserve the application layer as the authoritative write path. |

### 7.2 UTC Handling

All timestamps are stored as `TIMESTAMPTZ` (timestamp with time zone). PostgreSQL stores `TIMESTAMPTZ` values internally as UTC. All application writes supply UTC values. Display conversion to a user's local timezone (if required in a future UI update) is the responsibility of the frontend — the database always holds UTC.

This design prevents the class of bugs where daylight-saving-time transitions corrupt month-boundary calculations in analytics queries. A query of the form `WHERE EXTRACT(MONTH FROM expense_date) = 5` operates on a `DATE` column (not TIMESTAMPTZ), which is timezone-neutral. Dashboard aggregations are safe.

### 7.3 `updated_at` Update Mechanism

`updated_at` is maintained by the application layer (ORM event listener or explicit assignment in the repository on every UPDATE call), not by a PostgreSQL trigger. This decision preserves the four-layer architecture: schema changes (adding a trigger) would bypass the application layer and make the update behaviour invisible to service-layer logic. Trigger-based updates are documented as an alternative if the ORM layer proves unreliable in edge cases — the column schema supports either approach without change.

### 7.4 Future Audit Extensibility

The current audit column set answers: *when* was this record created, modified, or deleted? It does not answer: *who* performed the action (beyond the implicit ownership conveyed by `user_id` FKs). If actor-level audit trails are required (e.g., the Admin edits a category — who made the change?), the `audit_logs` optional entity in §2.6 is the correct migration path. Adding `created_by` and `updated_by` columns to individual tables is deliberately avoided in v1.0 to prevent schema proliferation for a requirement not yet confirmed.

---

## 8. Data Integrity & Validation Decisions

### 8.1 Defence-in-Depth Validation Model

Validation is enforced at three independent layers, with the database as the final backstop. No single layer is trusted to be the only guard.

| Layer | Mechanism | Catches |
|-------|-----------|---------|
| **Frontend** | React form validation (inline, pre-submit) | User input errors before an HTTP request is made |
| **Application (Pydantic)** | Schema validation on every request body | Malformed inputs, missing fields, type mismatches, string length violations |
| **Database** | CHECK constraints, NOT NULL, UNIQUE, FK | Violations that bypass the application layer (direct DB writes, concurrent race conditions, application bugs) |

### 8.2 Preventing Orphan Records

Foreign key RESTRICT constraints ensure that:

- An expense cannot exist without a valid `user_id` and `category_id`.
- A budget cannot exist without a valid `user_id` and `category_id`.
- No orphan expenses or budgets can persist after their parent user or category record is removed (which itself is prevented by RESTRICT — a circular protection).

### 8.3 Preventing Duplicate Budgets

Duplicate budget prevention operates at two levels:

1. **Application layer (upsert semantics):** The service layer issues `INSERT ... ON CONFLICT DO UPDATE`, meaning a second submission for the same `(user_id, category_id, month, year)` updates the existing row rather than inserting a new one.
2. **Database layer (UNIQUE constraint):** The `UNIQUE (user_id, category_id, month, year)` constraint on the `budgets` table rejects any INSERT that would create a duplicate, even if the application layer's conflict detection fails due to a concurrent write.

This two-layer defence ensures correctness under concurrent requests from the same user (e.g., double-submit on a slow network).

### 8.4 Expense Amount Validation

The `CHECK (amount > 0)` constraint on `expenses.amount` and `CHECK (monthly_limit > 0)` on `budgets.monthly_limit` are the database-level enforcement of FR-18 and FR-28. They operate independently of the Pydantic validators in the API layer. A zero or negative amount can never be persisted, regardless of how the write reaches the database.

### 8.5 Referential Integrity for Categories

The RESTRICT constraint on `expenses.category_id → categories(id)` ensures that:

- An expense cannot reference a category that does not exist (FK check on insert).
- A category that is referenced by one or more non-deleted expenses cannot be deleted (RESTRICT on delete). The application returns HTTP 409 for this case (FR-15); the database RESTRICT is the backstop.

This constraint applies equally to soft-deleted expenses. A category referenced only by soft-deleted expenses cannot be deleted via the application-level check (which queries all expenses, not just active ones), and the database FK would independently prevent hard-deletion of such a category.

### 8.6 Transaction Consistency

Write operations that span multiple tables (e.g., creating an expense and updating a derived audit record) must execute within a single database transaction. The Service layer opens and commits transactions; repositories operate within the session they receive and do not manage transaction boundaries independently. A failure at any step in a multi-table write causes a full rollback — no partial records are written (NFR-14).

Read operations (dashboard queries, budget utilization calculations) that aggregate across multiple repository calls do not require explicit transactions. They operate within a single SQLAlchemy session (read consistency within the session) without locking rows.

### 8.7 ACID Considerations

PostgreSQL provides full ACID guarantees. The application relies on:

- **Atomicity:** Multi-table writes are wrapped in transactions by the service layer.
- **Consistency:** CHECK constraints, UNIQUE constraints, and FK constraints are enforced atomically with each write.
- **Isolation:** The default `READ COMMITTED` isolation level is sufficient for v1.0. The primary concurrency risk (duplicate budget inserts) is handled by the UNIQUE constraint upsert pattern rather than requiring SERIALIZABLE isolation.
- **Durability:** PostgreSQL's WAL (Write-Ahead Logging) ensures committed transactions survive crashes. No additional configuration is required.

---

## 9. Scalability Considerations

### 9.1 Concurrent User Capacity

The data model is stateless with respect to user sessions — no session state is stored in the database. Each request is an independent read or write against indexed tables. Concurrent user growth affects:

- **Connection pool pressure:** SQLAlchemy's async connection pool must be sized for peak concurrent users. At household scale (≤ 10 simultaneous users), default pool settings are sufficient.
- **Write contention:** The only realistic write contention scenario is two users submitting a budget upsert for the same `(user_id, category_id, month, year)` key simultaneously (same user, two browser tabs). The UNIQUE constraint handles this: one upsert succeeds; the other retries against the updated row.

### 9.2 Large Expense Datasets

The composite indexes on `expenses` (`IDX_EXPENSES_USER_DATE`, `IDX_EXPENSES_USER_CATEGORY`, `IDX_EXPENSES_USER_MONTH_YEAR`) ensure that per-user queries remain O(log n) as the table grows, regardless of how many other users' records are in the table. The partial index on `is_deleted = FALSE` keeps the active-record index small even as the full table grows with historical deleted records.

At 1,000 records/month across 10 members, the table reaches ~1.2 million rows after 10 years. PostgreSQL handles this volume efficiently with the defined indexes.

### 9.3 Dashboard Aggregation Queries

Dashboard queries perform `SUM(amount)` and `COUNT(*)` aggregations across potentially thousands of rows per user per query. Performance mitigations in the current model:

- **Functional index on month/year extraction** avoids full scans when filtering by month and year.
- **Composite index on `(user_id, category_id)`** allows category-breakdown aggregations to use index range scans rather than table scans.
- **`DATE` type for `expense_date`** (not TIMESTAMPTZ) eliminates timezone conversion overhead during EXTRACT operations.

If dashboard queries become a bottleneck at scale (>100,000 expenses per user), a **materialised view** refreshed nightly on the `expenses` table can serve monthly aggregate data without re-scanning raw records. The current schema supports this: monthly totals by `(user_id, category_id, month, year)` can be pre-computed and indexed.

### 9.4 Table Partitioning (Future)

The `expenses` table is a natural candidate for range partitioning by `expense_date` (by year or by quarter) once it reaches tens of millions of rows. The current schema uses `DATE` for `expense_date`, which is the correct partition key type. A future migration could introduce declarative partitioning (`PARTITION BY RANGE (expense_date)`) without changing the column schema.

Partitioning by year would mean each annual partition is scanned for year-scoped dashboard and export queries — reducing I/O by one to two orders of magnitude for long-lived deployments.

### 9.5 Archival Strategy

Soft-deleted expense records accumulate indefinitely. A two-tier archival strategy is recommended once the table exceeds a defined row threshold (suggested: 5 million rows):

1. **Cold-tier archival table** (`expenses_archive`): Soft-deleted records older than a defined retention window (e.g., 2 years) are moved to an archive table with identical schema. The active `expenses` table remains lean.
2. **Archive index relaxation:** The archive table retains only `(user_id, expense_date)` as an index. The full composite index suite from the active table is not replicated on the archive, reducing storage overhead.

The current schema supports this migration without structural changes to the `expenses` table — archival is an operational process, not a schema change.

### 9.6 Analytics Expansion

The current schema supports the following analytics expansions without schema changes:

- **Rolling 12-month trend by category:** Query against `(user_id, category_id, expense_date)` using existing composite indexes.
- **Year-over-year comparison:** Date-range queries on the indexed `expense_date` column.
- **Per-member household share over time:** Aggregation on `user_id` grouped by `EXTRACT(YEAR FROM expense_date), EXTRACT(MONTH FROM expense_date)` — served by `IDX_EXPENSES_USER_DATE`.

Analytics that would require schema changes or new tables (e.g., tagging expenses with custom labels, tracking expense recurrence patterns, budget forecasting) are explicitly out of v1.0 scope and would require a formal schema design review before introduction.

---

*This document defines the authoritative data model for Family Expense Tracker v1.0. Schema deviations, new entities, or index changes require a formal review and an updated version of this document before the corresponding Alembic migration is authored.*
