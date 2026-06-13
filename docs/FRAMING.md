# FRAMING.md — Family Expense Tracker

> **Project:** Family Expense Tracker
> **Version:** 1.0.0
> **Status:** Pre-Development | System Definition
> **Last Updated:** 2026-06-05

---

## 1. System Purpose

### Problem Statement

Families often struggle to maintain a clear, shared understanding of their collective spending habits. Expenses are recorded informally, inconsistently, or not at all — leading to budget overruns, lack of financial accountability, and poor household financial planning.

### What This System Solves

The **Family Expense Tracker** exists to help families track their expenses in a consistent, transparent, and reliable way. It provides each family member with a personal space to record and manage their own spending, while giving a designated administrator a complete view of the household's financial activity.

### Core Operational Principles

- **Multi-user by design:** Multiple family members can register, log in, and use the system independently and simultaneously without interfering with one another.
- **Role-separated access:** Each user operates within their own data boundary. A family member sees only their own expenses; only the Admin can see the full household picture.
- **Always-on availability:** The system is designed to support concurrent access, meaning several family members can interact with the application at the same time without degradation in data accuracy or experience.
- **Trustworthy data:** Expenses are never permanently erased. Deletions are soft, preserving an auditable record of all financial activity over time.

---

## 2. Scope Boundaries

### ✅ In Scope

1. **Authentication & Access Control** — User registration and login with email and password. Role-based access enforced for Admin and Member roles using JWT tokens.
2. **Expense Management** — Add, edit, soft delete, search, filter, and paginate personal expenses. Category-wise tracking is supported for all members.
3. **Budget Management** — Members can set monthly budgets per category and monitor spending against those limits through visual indicators and warnings.
4. **Dashboards & Analytics** — Personal dashboards for members (own data) and a global dashboard for Admin (all household data), including charts for category-wise and monthly spending trends.
5. **Data Export** — Members and Admin can export expense records to CSV and PDF formats.
6. **Responsive Frontend UI** — A clean, mobile-friendly interface with reusable components accessible from both desktop and mobile browsers.
7. **Secure RESTful APIs** — All data operations are performed through protected API endpoints with validation, error handling, and auto-generated Swagger documentation.
8. **Database Persistence** — All user, expense, budget, and category data is stored in a relational database with proper relationships, constraints, and migration support.
9. **Logging & Observability** — Application-level logging to support debugging and operational monitoring.
10. **Environment-based Configuration** — All secrets and environment-specific values are managed through environment variables, not hardcoded in source.

### ❌ Out of Scope

1. **Third-party Financial Integrations** — No integration with bank APIs, UPI platforms, credit card providers, or automatic transaction import/sync from external financial institutions.
2. **Advanced Authentication Mechanisms** — No OAuth (Google, Facebook, etc.), Multi-Factor Authentication (MFA), OTP verification via SMS/email, or biometric login.
3. **AI / Machine Learning Features** — No expense prediction, intelligent budgeting recommendations, anomaly detection, or fraud detection capabilities.
4. **Native Mobile Applications** — No iOS or Android apps. The system is a web application only. Offline mode, background sync, and push notifications are not supported.
5. **Enterprise Infrastructure** — No microservices architecture, Kubernetes orchestration, distributed caching layers, CI/CD pipeline automation, or multi-tenant isolation for separate households/organizations.

---

## 3. Target Users

### Primary Users

| Role | Description |
|------|-------------|
| **Admin** | A single designated family administrator who manages the system, oversees all family expenses, manages user accounts and categories, and accesses global analytics. There is one Admin per deployment. |
| **Member** | Individual family members who register to track their personal expenses. Each member operates independently and has visibility only into their own financial data. |

### User Characteristics

- **Admin** is expected to be a trusted, technically comfortable adult within the family — likely the household head or financial manager.
- **Members** may range in technical comfort level. The interface must be simple and intuitive enough for users with minimal digital literacy.
- **All users** access the system via a web browser on desktop or mobile devices.
- The system anticipates a **small-to-medium household** size (typically 2–10 members), though it is designed to handle a growing number of users without structural changes.

---

## 4. System Assumptions

The following assumptions define the conditions under which the system is designed to operate:

### User & Access Assumptions

- Each user registers with a unique email address. No two accounts share the same email.
- A user's identity is verified solely through their registered email and password. There is no secondary verification step.
- The Admin account is created at system initialization (seeded). There is no self-service path to become an Admin.
- A deactivated user cannot log in or access the system until reactivated by the Admin.
- Users remain logged in via a JWT token. Sessions expire after a defined inactivity period and require re-login.

### Data & Operational Assumptions

- All monetary amounts are stored and displayed in a single currency. The system does not support multi-currency tracking.
- Categories are managed centrally by the Admin and are shared across all members. Members cannot create custom categories independently.
- Each budget entry is scoped to a specific user, category, month, and year — making it possible to set different limits for different months.
- The system assumes accurate, manually entered data. There is no automated validation of whether a transaction actually occurred.
- Expenses deleted by a member are soft-deleted and remain in the database. They do not appear in standard views but are retained for audit and potential recovery.

### Deployment Assumptions

- The system is deployed as a single instance serving one family or household. It is not a multi-tenant SaaS platform.
- The environment has consistent access to a running PostgreSQL database instance.
- Secrets (database credentials, JWT secret keys) are injected via environment variables and are never stored in source code.
- The application is expected to run behind a secure HTTPS connection in production.

---

## 5. Data Lifecycle Assumptions

### How Data Behaves Over Time

- **Users:** User accounts persist indefinitely unless explicitly removed by an Admin. Deactivation is preferred over deletion to preserve historical expense associations.
- **Expenses:** Expenses are immutable once created, except through explicit edit actions by the owning member. Deleted expenses are soft-deleted — they are flagged as removed but retained in storage permanently.
- **Categories:** Categories are created and managed by the Admin. Deleting a category may affect associated expenses; this dependency must be handled gracefully by the system (e.g., preventing deletion of in-use categories).
- **Budgets:** Budget entries are created per month/year cycle. Past budgets are retained for historical reporting and trend analysis. They are not automatically rolled over to the next month.
- **Audit Fields:** All major entities (users, expenses, budgets) carry creation and update timestamps. Soft-deleted records also carry a deletion timestamp, establishing a clear audit trail.
- **Exports:** CSV and PDF exports are generated on-demand and are not persisted on the server. Each export reflects the current state of filtered data at the time of the request.

---

## 6. Key Risks

The following risks have been identified that may impact the successful delivery or operation of the system:

| # | Risk | Likelihood | Impact | Notes |
|---|------|------------|--------|-------|
| 1 | **Data entry accuracy** — The system relies entirely on manual input. Inaccurate or inconsistent entries will produce unreliable dashboards and reports. | High | Medium | User training and clear UI validation are the primary mitigations. |
| 2 | **Single Admin bottleneck** — All user and category management flows through one Admin. If the Admin account is inaccessible, user management halts. | Medium | High | A documented recovery procedure for Admin access should be defined before production deployment. |
| 3 | **Scope creep** — Stakeholders may request out-of-scope features (bank sync, mobile apps) after development begins. | Medium | High | This FRAMING document serves as the agreed boundary. Change requests must be formally scoped. |
| 4 | **Concurrent write conflicts** — Multiple users updating related records simultaneously could produce inconsistent data without proper database-level constraints. | Low | Medium | Database transactions and constraints must be enforced at the persistence layer. |
| 5 | **JWT token security** — Compromised or leaked JWT tokens could allow unauthorized access until the token expires. | Low | High | Short token expiry windows and HTTPS enforcement are critical. Token revocation strategy should be defined. |
| 6 | **Soft delete visibility leakage** — Bugs in query filters could accidentally surface soft-deleted records in standard views. | Low | Medium | All data queries must explicitly filter by `is_deleted = false` at the service layer. |
| 7 | **Export performance** — Large datasets exported to PDF or CSV may cause slow response times for users with long expense histories. | Medium | Low | Pagination and date-range filters should be encouraged for exports. Background job support may be needed in future. |

---

## 7. System Usage Characteristics

### Typical Usage Patterns

- **Daily light usage:** Family members add 1–5 expenses per day, typically after meals, shopping, or bill payments.
- **Monthly usage peaks:** Budget reviews, dashboard checks, and CSV/PDF exports are most frequent at the start or end of each month.
- **Admin usage:** The Admin performs periodic user management and category updates — not a daily workflow, but expected at least weekly.
- **Concurrent sessions:** The system should gracefully support all family members (up to ~10) being active simultaneously, particularly during peak periods like month-end reviews.
- **Session length:** Average user sessions are expected to be short (3–10 minutes) for routine expense entry, and longer (15–30 minutes) for dashboard review or export tasks.

### Data Volume Expectations

- **Per user:** Approximately 30–100 expense records per month.
- **Total household:** For a family of 5–10 members, expect 150–1,000 records per month, scaling to tens of thousands of records over a multi-year usage period.
- **Budget records:** Low volume — one record per user per category per month. Expected to remain a small table.
- **Categories:** Expected to be a stable, low-count reference table (10–30 entries managed by Admin).

---

## 8. Definition of Done

The Family Expense Tracker project is considered **complete** when all of the following conditions are met:

### Functional Completeness

- [ ] Admin can register the system, log in, manage users (activate/deactivate), manage categories, and view all family expenses and analytics.
- [ ] Members can register, log in, add/edit/soft-delete their own expenses, set monthly budgets per category, and view their personal dashboard.
- [ ] All expense filtering (by category, date range, month/year), search, sorting, and pagination work correctly.
- [ ] Dashboard charts (category-wise pie chart, monthly bar chart, expense trend graph) display accurate, real-time data.
- [ ] Budget progress indicators and over-limit warnings display correctly on the budget management screen.
- [ ] CSV and PDF export functions generate accurate, downloadable files for both members (own data) and Admin (all data).

### Security & Access Control

- [ ] All API endpoints require valid JWT authentication. Unauthenticated requests are rejected.
- [ ] Member users cannot access, view, or modify another member's expenses or budgets under any circumstance.
- [ ] Admin-only endpoints are inaccessible to Member-role users.
- [ ] Passwords are stored as secure hashes. Plain-text passwords are never stored or logged.
- [ ] Soft-deleted records do not appear in any standard user-facing view or export.

### Quality & Stability

- [ ] All user-facing forms include real-time validation with clear, descriptive error messages.
- [ ] The application handles invalid inputs, missing fields, and edge cases gracefully without crashing.
- [ ] The application is tested across desktop and mobile browsers and is fully responsive.
- [ ] Application logs capture key events (login attempts, errors, data operations) in a structured, readable format.

### Documentation & Deployment Readiness

- [ ] All API endpoints are documented and accessible via Swagger/OpenAPI UI.
- [ ] A `.env.example` file documents all required environment variables.
- [ ] Database migrations are managed through Alembic and can be applied cleanly to a fresh database.
- [ ] A `README.md` provides clear setup, installation, and run instructions for local and production environments.
- [ ] This `FRAMING.md` is reviewed, agreed upon, and committed to the repository before development begins.

---

*This document defines the agreed-upon boundaries for the Family Expense Tracker v1.0. Any feature requests or changes beyond this scope must be evaluated, formally agreed upon, and reflected in an updated version of this document before implementation begins.*
