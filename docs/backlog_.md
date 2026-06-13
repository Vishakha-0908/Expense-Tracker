# BACKLOG.md — Family Expense Tracker
## Product Backlog v1.0

> **Project:** Family Expense Tracker
> **Version:** 1.0.0
> **Status:** Ready for Sprint Planning
> **Last Updated:** 2026-06-05
> **Source:** PRD_FamilyExpenseTracker_v1.0 · FRAMING.md v1.0

---

## Backlog Summary

| Epic | Title | Stories | P0 | P1 | P2 |
|------|-------|---------|----|----|-----|
| EP-01 | Authentication & Authorization | 4 | 4 | 0 | 0 |
| EP-02 | User Management | 3 | 1 | 2 | 0 |
| EP-03 | Expense Management | 4 | 3 | 1 | 0 |
| EP-04 | Budget Management | 4 | 2 | 2 | 0 |
| EP-05 | Category Management | 3 | 1 | 2 | 0 |
| EP-06 | Dashboard & Analytics | 3 | 2 | 1 | 0 |
| EP-07 | Reports & Export | 3 | 1 | 2 | 0 |
| EP-08 | Admin Management | 3 | 1 | 1 | 1 |
| EP-09 | Profile Management | 2 | 0 | 1 | 1 |
| EP-10 | Notifications & Validation | 3 | 1 | 2 | 0 |
| EP-11 | UI/UX & Navigation | 3 | 1 | 1 | 1 |
| **Total** | | **35** | **17** | **14** | **3** |

---

## Priority Legend

| Tag | Meaning |
|-----|---------|
| **P0** | Critical core functionality. Product cannot ship without it. |
| **P1** | Important business functionality. Required for a complete release. |
| **P2** | Nice-to-have enhancements. Valuable but deferrable. |

---

---

## EP-01 · Authentication & Authorization

> Covers user registration, login, JWT issuance, token validation, and role-based access enforcement across all API endpoints.
> **PRD References:** FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, FR-07, FR-08

---

### US-01: User Registration

**Priority:** P0

As a new family member,
I want to register an account using my email address and a password,
So that I can access the Family Expense Tracker as a Member.

**Acceptance Criteria:**

- AC-01-1: A user who submits a valid, unique email and a non-empty password is successfully registered and receives a confirmation response.
- AC-01-2: Registration is rejected with a conflict error when the submitted email address already exists in the system.
- AC-01-3: Registration is rejected with a validation error when the email field is missing or not in valid email format.
- AC-01-4: Registration is rejected with a validation error when the password field is empty or missing.
- AC-01-5: The newly registered account is assigned the MEMBER role automatically. No user can self-assign the ADMIN role during registration.
- AC-01-6: A registered user's password is never returned in any API response at any point.

**Dependencies:** None

---

### US-02: User Login

**Priority:** P0

As a registered user,
I want to log in using my email and password,
So that I can securely access my personal expense dashboard.

**Acceptance Criteria:**

- AC-02-1: A user who submits correct credentials receives a signed JWT access token in the response.
- AC-02-2: The JWT token contains the user's ID and role as claims and expires after the configured TTL (default 60 minutes).
- AC-02-3: Login is rejected with an authentication error when the password is incorrect for the given email.
- AC-02-4: Login is rejected with an authentication error when the email does not exist in the system.
- AC-02-5: A deactivated account cannot log in and receives an access-denied error. The error message does not reveal that the account exists.
- AC-02-6: Login is rejected with a validation error when the request body is missing required fields or is malformed.

**Dependencies:** US-01

---

### US-03: Protected Route Access

**Priority:** P0

As an authenticated user,
I want my JWT token to be validated on every request I make,
So that only authorised users can access protected data.

**Acceptance Criteria:**

- AC-03-1: A request sent without a JWT token to any protected endpoint is rejected with an unauthorised error.
- AC-03-2: A request sent with a JWT token whose expiry timestamp has passed is rejected with an unauthorised error.
- AC-03-3: A request sent with a malformed or tampered JWT token is rejected with an unauthorised error.
- AC-03-4: A request carrying a valid, non-expired JWT token is permitted to proceed to the requested resource.
- AC-03-5: The public health-check endpoint responds successfully without requiring any token.

**Dependencies:** US-02

---

### US-04: Role-Based Access Control

**Priority:** P0

As the system,
I want to enforce role boundaries between Admin and Member users,
So that Members cannot access or modify Admin-only resources.

**Acceptance Criteria:**

- AC-04-1: An authenticated MEMBER who requests an Admin-only endpoint receives an access-denied error.
- AC-04-2: An authenticated ADMIN can access all Admin-only endpoints without restriction.
- AC-04-3: A MEMBER cannot elevate their own role to ADMIN through any available UI action or API call.
- AC-04-4: Role enforcement is applied consistently on every Admin-designated endpoint, not selectively.
- AC-04-5: An authenticated MEMBER can access all Member-designated endpoints without restriction.

**Dependencies:** US-02

---

---

## EP-02 · User Management

> Covers the Admin's ability to view, deactivate, and reactivate family member accounts. Deletion of user accounts is explicitly prohibited.
> **PRD References:** FR-09, FR-10, FR-11, FR-12

---

### US-05: View All Members

**Priority:** P0

As the Admin,
I want to view a paginated list of all registered family member accounts,
So that I can monitor who has access to the system.

**Acceptance Criteria:**

- AC-05-1: The Admin can retrieve a list of all registered users including their name, email, role, account status (active/inactive), and registration date.
- AC-05-2: The list is returned in pages. The Admin can specify a page number and page size. The response includes total member count and total pages.
- AC-05-3: A MEMBER who attempts to access the user list endpoint receives an access-denied error.
- AC-05-4: An unauthenticated request to the user list endpoint is rejected.

**Dependencies:** US-04

---

### US-06: Deactivate a Member Account

**Priority:** P1

As the Admin,
I want to deactivate a family member's account,
So that they can no longer log in or access the system without permanently losing their data.

**Acceptance Criteria:**

- AC-06-1: The Admin can deactivate an active MEMBER account. The account status changes to inactive.
- AC-06-2: A deactivated member cannot log in until reactivated. Their login attempt returns an access-denied error.
- AC-06-3: All expense and budget records belonging to the deactivated member are retained and remain intact.
- AC-06-4: The Admin cannot delete a user account through any available action. Only deactivation is supported.
- AC-06-5: Attempting to deactivate an account that is already inactive returns an appropriate error.
- AC-06-6: A MEMBER cannot deactivate any account, including their own.

**Dependencies:** US-05

---

### US-07: Reactivate a Member Account

**Priority:** P1

As the Admin,
I want to reactivate a previously deactivated family member account,
So that the member can log in again and resume using the application.

**Acceptance Criteria:**

- AC-07-1: The Admin can reactivate a deactivated MEMBER account. The account status changes to active.
- AC-07-2: After reactivation, the member can log in successfully using their original credentials.
- AC-07-3: All historical expense and budget data from before the deactivation is accessible to the member after reactivation.
- AC-07-4: Attempting to reactivate an account that is already active returns an appropriate error.
- AC-07-5: A MEMBER cannot reactivate any account.

**Dependencies:** US-06

---

---

## EP-03 · Expense Management

> Covers the full expense lifecycle for Members: creating, editing, soft-deleting, filtering, searching, sorting, and paginating personal expense records.
> **PRD References:** FR-18, FR-19, FR-20, FR-21, FR-22, FR-23, FR-24, FR-25, FR-26, FR-27

---

### US-08: Add an Expense

**Priority:** P0

As an authenticated Member,
I want to log a new expense with an amount, category, date, and description,
So that I have an accurate record of my personal spending.

**Acceptance Criteria:**

- AC-08-1: A Member can successfully create an expense by providing a positive decimal amount, a valid category ID, a date, and a description of up to 255 characters.
- AC-08-2: A description that exceeds 255 characters is rejected with a validation error.
- AC-08-3: An amount that is zero or negative is rejected with a validation error.
- AC-08-4: Submitting an expense with a category ID that does not exist is rejected with an error.
- AC-08-5: A missing required field (amount, category, date) is rejected with a field-level validation error identifying which field is missing.
- AC-08-6: The created expense record includes a creation timestamp and an update timestamp set automatically.
- AC-08-7: An unauthenticated request to create an expense is rejected.

**Dependencies:** US-03, US-17 (Category exists)

---

### US-09: Edit an Expense

**Priority:** P0

As an authenticated Member,
I want to edit the details of one of my own expenses,
So that I can correct mistakes or update incomplete entries.

**Acceptance Criteria:**

- AC-09-1: A Member can update the amount, category, date, or description of an expense they own.
- AC-09-2: After a successful edit, the expense's update timestamp reflects the time of the change.
- AC-09-3: A Member who attempts to edit an expense belonging to another user receives an access-denied error.
- AC-09-4: Editing an expense with an invalid amount (zero or negative) is rejected with a validation error.
- AC-09-5: Editing an expense with a description longer than 255 characters is rejected with a validation error.
- AC-09-6: Attempting to edit a soft-deleted expense returns a not-found error.

**Dependencies:** US-08

---

### US-10: Delete an Expense

**Priority:** P0

As an authenticated Member,
I want to delete one of my own expenses,
So that I can remove entries I logged by mistake.

**Acceptance Criteria:**

- AC-10-1: A Member can soft-delete one of their own expenses. The record is marked as deleted and no longer appears in any list, filter, search, dashboard, or export result.
- AC-10-2: After soft-deletion, the expense record carries a deletion timestamp.
- AC-10-3: A Member who attempts to delete an expense belonging to another user receives an access-denied error.
- AC-10-4: Attempting to delete an expense that has already been soft-deleted returns a not-found error.
- AC-10-5: The soft-deleted record is retained in the database and does not result in permanent data loss.

**Dependencies:** US-08

---

### US-11: Search, Filter, Sort, and Paginate Expenses

**Priority:** P1

As an authenticated Member,
I want to search, filter, sort, and paginate my expense list,
So that I can quickly find specific records and review my spending by category or time period.

**Acceptance Criteria:**

- AC-11-1: A Member can filter their expense list by category, date range (start and end date), month, or year — individually or in any combination.
- AC-11-2: A Member can search expenses by keyword against the description field. The search is case-insensitive and matches partial words.
- AC-11-3: A Member can sort results by date (ascending or descending) or by amount (ascending or descending). The default sort order is date descending.
- AC-11-4: Results are returned in pages. The caller specifies a page number and a page size up to a maximum of 100. The response includes the total number of matching records and the total number of pages.
- AC-11-5: Soft-deleted expenses never appear in any filtered, searched, or sorted result set.
- AC-11-6: Filtering with a date range where the end date is before the start date returns a validation error.

**Dependencies:** US-08

---

---

## EP-04 · Budget Management

> Covers Members setting monthly per-category budgets, viewing spend progress against those budgets, and receiving status indicators when limits are approached or exceeded.
> **PRD References:** FR-28, FR-29, FR-30, FR-31, FR-32, FR-33, FR-34

---

### US-12: Set a Monthly Budget

**Priority:** P0

As an authenticated Member,
I want to set a spending budget for a specific category in a given month and year,
So that I can manage my personal spending limits.

**Acceptance Criteria:**

- AC-12-1: A Member can create a budget entry by specifying a category, a month (1–12), a year (four digits), and a positive budget amount.
- AC-12-2: Submitting a budget for the same category, month, and year combination that already exists updates the existing entry rather than creating a duplicate.
- AC-12-3: A budget amount that is zero or negative is rejected with a validation error.
- AC-12-4: A month value outside the range 1–12 is rejected with a validation error.
- AC-12-5: A Member cannot create or modify budget entries belonging to another user. Such an attempt returns an access-denied error.
- AC-12-6: A budget entry submitted for a category that does not exist is rejected with an error.

**Dependencies:** US-03, US-17

---

### US-13: View Budget Progress

**Priority:** P0

As an authenticated Member,
I want to view my budget entries for a given month with a live spend summary,
So that I know how much of each budget I have used and how much remains.

**Acceptance Criteria:**

- AC-13-1: A Member can retrieve all of their budget entries, optionally filtered by month and year.
- AC-13-2: Each budget entry in the response includes: the budget amount, total amount spent in that category for that month, remaining balance, and a utilization percentage.
- AC-13-3: The utilization percentage is calculated only from non-deleted expenses belonging to the requesting Member.
- AC-13-4: Each budget entry includes a status field: OK when utilization is below 80%, WARNING when utilization is 80% or above but below 100%, and EXCEEDED when utilization is 100% or above.
- AC-13-5: Budget entries from past months are retrievable. Prior months' budgets do not carry over or auto-populate into new months.
- AC-13-6: A Member cannot view budget entries belonging to another user.

**Dependencies:** US-12, US-08

---

### US-14: Edit an Existing Budget

**Priority:** P1

As an authenticated Member,
I want to update the budget amount for a category in a specific month,
So that I can adjust my spending plan as my household needs change.

**Acceptance Criteria:**

- AC-14-1: A Member can update the budget amount of an existing budget entry.
- AC-14-2: After a successful update, the budget progress and status are recalculated immediately and reflected in the next request.
- AC-14-3: Updating a budget amount to zero or a negative value is rejected with a validation error.
- AC-14-4: A Member cannot edit budget entries owned by another user. Such an attempt returns an access-denied error.
- AC-14-5: Attempting to edit a budget entry that does not exist returns a not-found error.

**Dependencies:** US-12

---

### US-15: View Historical Budgets

**Priority:** P1

As an authenticated Member,
I want to view my budget entries from previous months,
So that I can review past financial plans and compare them against my actual spending history.

**Acceptance Criteria:**

- AC-15-1: A Member can retrieve budget entries for any past month and year by supplying those values as filters.
- AC-15-2: Historical budget entries display the original budget amount and the actual spend recorded for that period.
- AC-15-3: Historical budgets are read-only in this view and are not auto-updated or rolled over.
- AC-15-4: A Member only sees their own historical budget entries, never those of other members.

**Dependencies:** US-13

---

---

## EP-05 · Category Management

> Covers the Admin's ability to create, edit, and delete shared expense categories available to all Members.
> **PRD References:** FR-13, FR-14, FR-15, FR-16, FR-17

---

### US-16: Create a Category

**Priority:** P1

As the Admin,
I want to create a new expense category with a name and an optional description,
So that family members have meaningful categories to assign to their expenses.

**Acceptance Criteria:**

- AC-16-1: The Admin can create a category by providing a unique name and an optional description.
- AC-16-2: A category name that already exists (case-insensitive) is rejected with a conflict error.
- AC-16-3: Submitting a category with a missing or blank name is rejected with a validation error.
- AC-16-4: A MEMBER who attempts to create a category receives an access-denied error.
- AC-16-5: After creation, the new category is immediately available to all authenticated users.

**Dependencies:** US-04

---

### US-17: View and Edit Categories

**Priority:** P1

As an authenticated user,
I want to view the full list of available expense categories,
So that I can select the right category when logging expenses or setting budgets.

**Acceptance Criteria:**

- AC-17-1: All authenticated users (Admin and Member) can retrieve the full list of active categories.
- AC-17-2: The category list is accessible with any valid JWT token. Unauthenticated requests are rejected.
- AC-17-3: The Admin can edit the name or description of an existing category.
- AC-17-4: Editing a category name to a value that already exists for another category (case-insensitive) is rejected with a conflict error.
- AC-17-5: A MEMBER cannot edit any category. Such an attempt returns an access-denied error.

**Dependencies:** US-03, US-16

---

### US-18: Delete a Category

**Priority:** P1

As the Admin,
I want to delete a category that is no longer needed,
So that the category list stays clean and relevant for the household.

**Acceptance Criteria:**

- AC-18-1: The Admin can delete a category that has no expense records associated with it.
- AC-18-2: Attempting to delete a category that is referenced by one or more expense records returns a conflict error. The category is not deleted.
- AC-18-3: After successful deletion, the removed category no longer appears in the category list for any user.
- AC-18-4: A MEMBER cannot delete a category. Such an attempt returns an access-denied error.
- AC-18-5: Attempting to delete a category that does not exist returns a not-found error.

**Dependencies:** US-16, US-17

---

---

## EP-06 · Dashboard & Analytics

> Covers the Member's personal spending dashboard and the Admin's household-wide analytics view, including category breakdowns and 12-month trend data.
> **PRD References:** FR-35, FR-36, FR-37, FR-38, FR-39, FR-40

---

### US-19: Member Personal Dashboard

**Priority:** P0

As an authenticated Member,
I want to view a summary of my spending for a selected month,
So that I can understand how much I have spent in total and across each category.

**Acceptance Criteria:**

- AC-19-1: A Member can view their dashboard scoped to a specific month and year of their choosing.
- AC-19-2: The dashboard displays the total amount spent for the selected month.
- AC-19-3: The dashboard breaks down spending by category, showing the amount spent and the percentage of total spend for each category.
- AC-19-4: The dashboard displays a list of daily spending totals for every day in the selected month.
- AC-19-5: All figures exclude soft-deleted expenses.
- AC-19-6: Dashboard data reflects the current state of the database at the time of the request. No stale cached data is returned.
- AC-19-7: A Member only sees their own spending data on their dashboard.

**Dependencies:** US-08, US-17

---

### US-20: Member Spending Trend Chart

**Priority:** P0

As an authenticated Member,
I want to see my monthly spending totals for the past 12 months,
So that I can identify spending trends and changes in my habits over time.

**Acceptance Criteria:**

- AC-20-1: The dashboard returns monthly spending totals for the 12 months preceding the current date, suitable for rendering a bar chart.
- AC-20-2: Each monthly entry in the trend data includes the month, year, and total amount spent.
- AC-20-3: Months with zero spending are included in the response with a total of zero, ensuring a complete 12-month data set.
- AC-20-4: Soft-deleted expenses are excluded from all trend calculations.
- AC-20-5: A Member can only see their own 12-month trend data.

**Dependencies:** US-19

---

### US-21: Admin Household Dashboard

**Priority:** P1

As the Admin,
I want to view a household-wide spending summary for a selected month,
So that I can monitor the family's overall financial activity.

**Acceptance Criteria:**

- AC-21-1: The Admin can view a household dashboard scoped to a specific month and year.
- AC-21-2: The dashboard displays total household spend for the selected month, aggregated across all Members.
- AC-21-3: The dashboard breaks down household spending by category, showing amounts and percentages.
- AC-21-4: The dashboard breaks down household spending by individual Member, showing each Member's total contribution.
- AC-21-5: The Admin dashboard returns household monthly totals for the trailing 12 months, suitable for a trend chart.
- AC-21-6: All figures exclude soft-deleted expenses.
- AC-21-7: A MEMBER cannot access the Admin household dashboard. Such an attempt returns an access-denied error.

**Dependencies:** US-04, US-19, US-20

---

---

## EP-07 · Reports & Export

> Covers on-demand CSV and PDF export of expense records for both Members (own data) and Admin (all data), with filter support and encoded filenames.
> **PRD References:** FR-41, FR-42, FR-43, FR-44, FR-45, FR-46

---

### US-22: Export Expenses as CSV

**Priority:** P1

As an authenticated user,
I want to download my expense records as a CSV file,
So that I can review or analyse my spending in a spreadsheet application.

**Acceptance Criteria:**

- AC-22-1: A Member can download a CSV file containing all of their non-deleted expense records.
- AC-22-2: The CSV export respects any active filters (category, date range, month, year) applied at the time of the request.
- AC-22-3: The exported filename encodes the filter context (e.g., the member ID and the month/year range applied).
- AC-22-4: Soft-deleted expenses are never included in the CSV export.
- AC-22-5: The Admin can export expenses for all Members, with the same filter options plus an optional filter by a specific Member.
- AC-22-6: The export is returned as a file download. No export file is stored on the server.
- AC-22-7: A MEMBER cannot export another Member's expense data.

**Dependencies:** US-11, US-04

---

### US-23: Export Expenses as PDF

**Priority:** P1

As an authenticated user,
I want to download my expense records as a formatted PDF report,
So that I have a professional document suitable for record-keeping or sharing.

**Acceptance Criteria:**

- AC-23-1: A Member can download a PDF report containing their non-deleted expense records.
- AC-23-2: The PDF includes a summary section showing total amount, total number of records, and any filters applied.
- AC-23-3: The PDF includes a tabular listing of all matching expense records below the summary section.
- AC-23-4: The PDF export respects any active filters (category, date range, month, year) applied at the time of the request.
- AC-23-5: Soft-deleted expenses are never included in the PDF export.
- AC-23-6: The Admin can generate a PDF export covering all Members, with the same filter options plus an optional filter by Member.
- AC-23-7: The export is returned as a file download. No PDF file is stored on the server.

**Dependencies:** US-22

---

### US-24: Export Filename Encoding

**Priority:** P1

As an authenticated user,
I want the exported file to have a descriptive filename that reflects the data it contains,
So that I can identify and organise downloaded files without opening them.

**Acceptance Criteria:**

- AC-24-1: The filename of a CSV or PDF export encodes identifiable context such as the user scope and the date range or month/year applied.
- AC-24-2: A Member-scoped export filename includes a reference to the Member's identifier and the applied period (e.g., `expenses_member_42_2026_05.csv`).
- AC-24-3: An Admin-scoped export filename reflects that it covers all users or the specific Member filtered, along with the period applied.
- AC-24-4: Filenames do not contain raw database identifiers or internal system paths.

**Dependencies:** US-22, US-23

---

---

## EP-08 · Admin Management

> Covers Admin-specific capabilities: viewing and searching household expense records across all Members, and accessing the full suite of household analytics.
> **PRD References:** FR-27, FR-37, FR-38, FR-09

---

### US-25: View All Household Expenses

**Priority:** P0

As the Admin,
I want to view expense records across all family Members from a single view,
So that I have a complete picture of household spending activity.

**Acceptance Criteria:**

- AC-25-1: The Admin can retrieve a combined expense list covering all Members.
- AC-25-2: The Admin can filter the household expense list by category, date range, month, year, or a specific Member's ID, individually or in combination.
- AC-25-3: The Admin can search the household expense list by keyword against the description field.
- AC-25-4: The Admin can sort results by date or amount in ascending or descending order.
- AC-25-5: Results are paginated. The Admin specifies a page number and page size up to 100. The response includes total count and total pages.
- AC-25-6: Soft-deleted expenses are never included in the Admin's household expense list.
- AC-25-7: A MEMBER who attempts to access the household expense list endpoint receives an access-denied error.

**Dependencies:** US-04, US-08, US-11

---

### US-26: Admin Household Trend Analytics

**Priority:** P1

As the Admin,
I want to view household spending trends over the past 12 months,
So that I can identify patterns and plan household finances accordingly.

**Acceptance Criteria:**

- AC-26-1: The Admin can retrieve monthly household spending totals for the 12 months preceding the current date.
- AC-26-2: Each monthly entry includes the month, year, and total household spend aggregated across all Members.
- AC-26-3: Months with zero household spending are included with a total of zero, ensuring a complete 12-month dataset.
- AC-26-4: Soft-deleted expenses are excluded from all trend totals.
- AC-26-5: A MEMBER cannot access household trend data. Such an attempt returns an access-denied error.

**Dependencies:** US-21, US-04

---

### US-27: Admin Account Overview

**Priority:** P2

As the Admin,
I want a summary view of all registered Members including their account status,
So that I can quickly audit who is active in the system without needing to paginate through the full list.

**Acceptance Criteria:**

- AC-27-1: The Admin can view a summary of all registered Members, including their name, email, status, and registration date.
- AC-27-2: The summary clearly distinguishes active accounts from deactivated accounts.
- AC-27-3: The Admin can identify the total number of active and inactive Members at a glance.
- AC-27-4: A MEMBER cannot access the account overview. Such an attempt returns an access-denied error.

**Dependencies:** US-05

---

---

## EP-09 · Profile Management

> Covers an authenticated user's ability to view and update their own account information and change their password.
> **PRD References:** NFR-21, NFR-23 (FR-01 context)

---

### US-28: View and Update Profile

**Priority:** P1

As an authenticated Member,
I want to view and update my own account details such as my name,
So that my profile information is accurate and up to date.

**Acceptance Criteria:**

- AC-28-1: An authenticated user can view their own profile information including name, email, role, and registration date.
- AC-28-2: A user can update their display name. The change is reflected immediately on subsequent profile requests.
- AC-28-3: A user cannot change their own role through the profile update action.
- AC-28-4: A user cannot change their email address to one already registered by another account.
- AC-28-5: Submitting a blank or invalid value for the name field is rejected with a validation error.
- AC-28-6: A user cannot view or edit another user's profile. Such an attempt returns an access-denied error.

**Dependencies:** US-03

---

### US-29: Change Password

**Priority:** P2

As an authenticated user,
I want to change my account password,
So that I can maintain the security of my account over time.

**Acceptance Criteria:**

- AC-29-1: An authenticated user can change their password by providing their current password and a new password.
- AC-29-2: The change is rejected if the current password provided does not match the one on record.
- AC-29-3: The change is rejected if the new password is empty or missing.
- AC-29-4: After a successful password change, the old password no longer grants access to the account.
- AC-29-5: The new password is stored as a secure hash. The plain-text value is never stored or returned.

**Dependencies:** US-28

---

---

## EP-10 · Notifications & Validation

> Covers inline form validation, budget status alerts, and human-readable error messaging across the application.
> **PRD References:** FR-32, NFR-21, NFR-22, NFR-23

---

### US-30: Inline Form Validation

**Priority:** P0

As a user filling in a form,
I want to see a clear error message next to a field as soon as I leave it with invalid or missing data,
So that I can correct mistakes before attempting to submit.

**Acceptance Criteria:**

- AC-30-1: Each required form field displays a validation error message when the user leaves the field without entering a value.
- AC-30-2: The form submission button is disabled while any required field is empty or contains an invalid value.
- AC-30-3: Validation errors appear inline, next to the relevant field, without a full page reload.
- AC-30-4: Error messages are written in plain language that describes what is wrong and how to fix it (e.g., "Amount must be greater than zero"). No technical codes or system identifiers appear in error text.
- AC-30-5: A field that passes validation clears its error state immediately when valid input is entered.

**Dependencies:** US-01, US-08, US-12

---

### US-31: Budget Status Alerts

**Priority:** P1

As an authenticated Member,
I want to see a visual alert when my spending approaches or exceeds a category budget,
So that I am warned in time to adjust my spending behaviour.

**Acceptance Criteria:**

- AC-31-1: A budget entry displaying a utilization below 80% shows a green status indicator labelled OK.
- AC-31-2: A budget entry displaying a utilization of 80% or above but below 100% shows an amber status indicator labelled WARNING.
- AC-31-3: A budget entry displaying a utilization of 100% or above shows a red status indicator labelled EXCEEDED.
- AC-31-4: The status indicator and colour update in real time whenever the budget progress data is refreshed.
- AC-31-5: The status colouring is consistent across all views where budget utilization is displayed (budget list, dashboard).

**Dependencies:** US-13, US-19

---

### US-32: Human-Readable API Error Messages

**Priority:** P1

As a user,
I want all error messages displayed to me to be written in clear, plain language,
So that I can understand what went wrong without needing technical knowledge.

**Acceptance Criteria:**

- AC-32-1: Every error response displayed to the user contains a plain-language message that describes the problem in terms of the action the user was attempting.
- AC-32-2: No error message shown to the user contains a database identifier, internal field name, Python exception type, or stack trace.
- AC-32-3: Validation errors identify which specific field failed and describe what a valid value looks like.
- AC-32-4: An unhandled system error displays a generic message indicating that something went wrong, without exposing any internal details.
- AC-32-5: Access-denied errors clearly indicate that the user does not have permission for the action, without revealing whether the target resource exists.

**Dependencies:** US-03, US-08, US-12

---

---

## EP-11 · UI/UX & Navigation

> Covers responsive layout, consistent navigation, and the overall user experience across desktop and mobile viewports.
> **PRD References:** NFR-20, NFR-21, NFR-22, NFR-23

---

### US-33: Responsive Layout

**Priority:** P0

As a user accessing the application from a mobile phone or desktop browser,
I want the interface to adapt to my screen size,
So that I can use all features comfortably on any device.

**Acceptance Criteria:**

- AC-33-1: All pages render without horizontal scrolling on viewports of 375 px (mobile), 768 px (tablet), and 1440 px (desktop) width.
- AC-33-2: No interactive elements (buttons, form fields, navigation items) overlap each other at any supported viewport width.
- AC-33-3: Text remains legible and no content is clipped or hidden at any supported viewport width.
- AC-33-4: Navigation items are accessible at all viewport widths, either directly or through a collapsed menu.

**Dependencies:** US-01

---

### US-34: Application Navigation

**Priority:** P1

As an authenticated user,
I want a clear, consistent navigation structure throughout the application,
So that I can move between the dashboard, expenses, budgets, and other sections without confusion.

**Acceptance Criteria:**

- AC-34-1: An authenticated Member can navigate to their dashboard, expense list, budget list, category list, and profile from the main navigation.
- AC-34-2: The Admin navigation includes all Member sections plus User Management and the Admin Dashboard.
- AC-34-3: Navigation items relevant only to the Admin role are not visible to Member users.
- AC-34-4: The currently active page is visually indicated in the navigation.
- AC-34-5: Unauthenticated users are redirected to the login page when they attempt to access any protected route.

**Dependencies:** US-04

---

### US-35: Session Expiry Handling

**Priority:** P2

As an authenticated user,
I want to be redirected to the login page when my session expires,
So that I am not left in a broken application state when my JWT token has timed out.

**Acceptance Criteria:**

- AC-35-1: When the application detects that the current JWT token has expired, the user is automatically redirected to the login page.
- AC-35-2: The user sees a clear message indicating that their session has expired and they need to log in again.
- AC-35-3: After logging in again, the user is directed to the page they were attempting to access before the session expired.
- AC-35-4: No authenticated user data from the expired session is displayed or accessible after redirection to the login page.

**Dependencies:** US-02, US-34

---

---

## Backlog Index

| Story ID | Title | Epic | Priority | Depends On |
|----------|-------|------|----------|-----------|
| US-01 | User Registration | EP-01 | P0 | None |
| US-02 | User Login | EP-01 | P0 | US-01 |
| US-03 | Protected Route Access | EP-01 | P0 | US-02 |
| US-04 | Role-Based Access Control | EP-01 | P0 | US-02 |
| US-05 | View All Members | EP-02 | P0 | US-04 |
| US-06 | Deactivate a Member Account | EP-02 | P1 | US-05 |
| US-07 | Reactivate a Member Account | EP-02 | P1 | US-06 |
| US-08 | Add an Expense | EP-03 | P0 | US-03, US-17 |
| US-09 | Edit an Expense | EP-03 | P0 | US-08 |
| US-10 | Delete an Expense | EP-03 | P0 | US-08 |
| US-11 | Search, Filter, Sort, and Paginate Expenses | EP-03 | P1 | US-08 |
| US-12 | Set a Monthly Budget | EP-04 | P0 | US-03, US-17 |
| US-13 | View Budget Progress | EP-04 | P0 | US-12, US-08 |
| US-14 | Edit an Existing Budget | EP-04 | P1 | US-12 |
| US-15 | View Historical Budgets | EP-04 | P1 | US-13 |
| US-16 | Create a Category | EP-05 | P1 | US-04 |
| US-17 | View and Edit Categories | EP-05 | P1 | US-03, US-16 |
| US-18 | Delete a Category | EP-05 | P1 | US-16, US-17 |
| US-19 | Member Personal Dashboard | EP-06 | P0 | US-08, US-17 |
| US-20 | Member Spending Trend Chart | EP-06 | P0 | US-19 |
| US-21 | Admin Household Dashboard | EP-06 | P1 | US-04, US-19, US-20 |
| US-22 | Export Expenses as CSV | EP-07 | P1 | US-11, US-04 |
| US-23 | Export Expenses as PDF | EP-07 | P1 | US-22 |
| US-24 | Export Filename Encoding | EP-07 | P1 | US-22, US-23 |
| US-25 | View All Household Expenses | EP-08 | P0 | US-04, US-08, US-11 |
| US-26 | Admin Household Trend Analytics | EP-08 | P1 | US-21, US-04 |
| US-27 | Admin Account Overview | EP-08 | P2 | US-05 |
| US-28 | View and Update Profile | EP-09 | P1 | US-03 |
| US-29 | Change Password | EP-09 | P2 | US-28 |
| US-30 | Inline Form Validation | EP-10 | P0 | US-01, US-08, US-12 |
| US-31 | Budget Status Alerts | EP-10 | P1 | US-13, US-19 |
| US-32 | Human-Readable API Error Messages | EP-10 | P1 | US-03, US-08, US-12 |
| US-33 | Responsive Layout | EP-11 | P0 | US-01 |
| US-34 | Application Navigation | EP-11 | P1 | US-04 |
| US-35 | Session Expiry Handling | EP-11 | P2 | US-02, US-34 |

---

*This backlog is derived from PRD_FamilyExpenseTracker_v1.0 and governed by FRAMING.md v1.0. Any new story or epic that introduces scope not covered by the PRD requires a formal scope review before it enters sprint planning.*
