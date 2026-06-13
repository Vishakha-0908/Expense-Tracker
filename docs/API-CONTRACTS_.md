# API-CONTRACTS.md — Family Expense Tracker
## REST API Contract Reference v1.0

> **Project:** Family Expense Tracker
> **Version:** 1.0.0
> **Status:** Approved for Development
> **Last Updated:** 2026-06-05
> **Source References:** PRD_FamilyExpenseTracker_v1.0 · ARCH.md v1.0 · DATA-MODEL.md v1.0 · BACKLOG.md v1.0

---

## Table of Contents

1. [Versioning Strategy](#1-versioning-strategy)
2. [Base URL Convention](#2-base-url-convention)
3. [Standard Response Envelope](#3-standard-response-envelope)
4. [Standard Error Envelope](#4-standard-error-envelope)
5. [Authentication APIs](#5-authentication-apis)
6. [User APIs](#6-user-apis)
7. [Category APIs](#7-category-apis)
8. [Expense APIs](#8-expense-apis)
9. [Budget APIs](#9-budget-apis)
10. [Dashboard APIs](#10-dashboard-apis)
11. [Report APIs](#11-report-apis)
12. [Validation Rules](#12-validation-rules)
13. [Pagination Contract](#13-pagination-contract)
14. [Authorization Rules Matrix](#14-authorization-rules-matrix)
15. [API Design Consistency Rules](#15-api-design-consistency-rules)

---

## 1. Versioning Strategy

All API endpoints are prefixed with a version segment. The current version is `v1`.

```
/api/v1/auth/login
/api/v1/auth/register
/api/v1/users
/api/v1/categories
/api/v1/expenses
/api/v1/budgets
/api/v1/dashboard
/api/v1/reports/export-csv
/api/v1/reports/export-pdf
/api/v1/health
```

### Version Evolution Rules

- **Additive changes** (new optional fields, new endpoints) may be introduced within `v1` without a version bump. All existing response contracts remain intact.
- **Breaking changes** (removing fields, changing field types, altering required parameters, changing error codes) require a new version prefix (`/api/v2/...`). The prior version is maintained in parallel for a documented deprecation window before removal.
- **Deprecated fields** are marked in this document and in the Swagger UI with a `deprecated: true` annotation. They remain in responses until the next major version.
- **Backward compatibility** is guaranteed within a version: a client written against `v1` must continue to function as new non-breaking additions are made.

---

## 2. Base URL Convention

### Base Path

```
/api/v1
```

All endpoint paths in this document are relative to this base. The fully qualified URL for a production deployment takes the form:

```
https://<host>/api/v1/<resource>
```

### Authentication Header

All protected endpoints require a valid JWT access token supplied as a Bearer token in the `Authorization` header:

```
Authorization: Bearer <jwt_access_token>
```

Requests missing this header, or supplying a malformed or expired token, receive `HTTP 401`.

### Content-Type Convention

- All request bodies must be sent with `Content-Type: application/json`.
- All responses are returned with `Content-Type: application/json`, except for export endpoints which return `text/csv` or `application/pdf` respectively.
- Requests to JSON endpoints that omit the `Content-Type` header or supply an unsupported media type receive `HTTP 422`.

### Request ID Header

Every response carries a `X-Request-ID` header populated by the middleware layer. This UUID uniquely identifies the request lifecycle and appears in all structured server logs. Clients may include their own `X-Request-ID` in the request; the server will reflect it unchanged if present, or generate one if absent.

---

## 3. Standard Response Envelope

All successful JSON responses conform to the following envelope structure. There are no bare response bodies.

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": {}
}
```

### Envelope Fields

| Field | Type | Always Present | Description |
|-------|------|---------------|-------------|
| `success` | `boolean` | Yes | `true` for all 2xx responses. |
| `message` | `string` | Yes | Human-readable confirmation of the action performed. Never contains internal identifiers or stack traces. |
| `data` | `object` or `array` | Yes | The primary payload. An empty object `{}` for operations that produce no payload (e.g., logout). An array `[]` for list endpoints. |
| `meta` | `object` | Conditional | Present on list endpoints with pagination. Omitted on single-resource and action endpoints. |

### Pagination `meta` Object

Present on all list endpoints that return paginated results.

```json
{
  "meta": {
    "page": 1,
    "page_size": 10,
    "total_records": 120,
    "total_pages": 12,
    "next_page": 2,
    "previous_page": null
  }
}
```

| Field | Type | Description |
|-------|------|-------------|
| `page` | `integer` | The current page number (1-indexed). |
| `page_size` | `integer` | The number of records returned in this response. |
| `total_records` | `integer` | Total matching records across all pages. |
| `total_pages` | `integer` | Total number of pages at the current `page_size`. |
| `next_page` | `integer` or `null` | Next page number, or `null` if on the last page. |
| `previous_page` | `integer` or `null` | Previous page number, or `null` if on the first page. |

---

## 4. Standard Error Envelope

All error responses — regardless of the HTTP status code — conform to the following structure.

```json
{
  "success": false,
  "message": "A human-readable description of the error",
  "errors": []
}
```

### Envelope Fields

| Field | Type | Always Present | Description |
|-------|------|---------------|-------------|
| `success` | `boolean` | Yes | Always `false` for error responses. |
| `message` | `string` | Yes | Top-level plain-language description of the error. |
| `errors` | `array` | Yes | An array of field-level error objects. Empty array `[]` for non-validation errors. |

### Field-Level Error Object

```json
{
  "field": "amount",
  "message": "Amount must be greater than zero"
}
```

| Field | Type | Description |
|-------|------|-------------|
| `field` | `string` | The name of the request field that failed validation. For non-field errors, this is omitted or set to `null`. |
| `message` | `string` | Plain-language description of what is wrong with this specific field. |

### HTTP Status Code Reference

| Code | Condition | `message` Convention |
|------|-----------|---------------------|
| `400` | Malformed request body (not parseable JSON, wrong content-type) | "Request body is invalid or malformed." |
| `401` | Missing, expired, or tampered JWT token | "Authentication required. Please log in." |
| `403` | Valid token present but role does not permit the action, or deactivated account | "You do not have permission to perform this action." |
| `404` | Requested resource does not exist, or has been soft-deleted | "The requested resource was not found." |
| `409` | Unique constraint violation (duplicate email, duplicate budget, in-use category deletion) | Specific conflict message — see per-endpoint documentation. |
| `422` | Request body is parseable but fails Pydantic schema validation | "Validation failed." + field-level `errors` array. |
| `500` | Unhandled server error | "An unexpected error occurred. Please try again later." |

#### Soft-Deleted Resource Handling

Attempts to read, edit, or delete a resource that has been soft-deleted return `HTTP 404` with the standard not-found message. The response does not distinguish between a resource that never existed and one that was soft-deleted. This prevents information disclosure about deleted records.

#### Deactivated Account Access

Login attempts for a deactivated account return `HTTP 403`. The error message does not reveal whether the account exists or the reason for the denial beyond "access denied."

---

## 5. Authentication APIs

### 5.1 Register

**`POST /api/v1/auth/register`**

#### Purpose
Creates a new MEMBER account. All self-registered accounts receive the MEMBER role. The ADMIN role cannot be assigned via this endpoint.

#### Authorization
Public — no token required.

#### Request Body

```json
{
  "name": "Ananya Sharma",
  "email": "ananya@example.com",
  "password": "SecurePass@123"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `name` | `string` | Yes | 1–150 characters. |
| `email` | `string` | Yes | Valid email format. Treated as case-insensitive; stored in lowercase. |
| `password` | `string` | Yes | Minimum 8 characters. |

#### Success Response — `201 Created`

```json
{
  "success": true,
  "message": "Account created successfully.",
  "data": {
    "id": 12,
    "name": "Ananya Sharma",
    "email": "ananya@example.com",
    "role": "MEMBER",
    "is_active": true,
    "created_at": "2026-05-01T09:00:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `409` | Email already registered | "An account with this email address already exists." |
| `422` | Missing or invalid fields | "Validation failed." + field-level errors |

---

### 5.2 Login

**`POST /api/v1/auth/login`**

#### Purpose
Authenticates a registered, active user and returns a signed JWT access token.

#### Authorization
Public — no token required.

#### Request Body

```json
{
  "email": "ananya@example.com",
  "password": "SecurePass@123"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `email` | `string` | Yes | Valid email format. |
| `password` | `string` | Yes | Non-empty. |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "access_token": "<jwt_string>",
    "token_type": "bearer",
    "expires_in": 3600
  },
  "meta": {}
}
```

| Field | Type | Description |
|-------|------|-------------|
| `access_token` | `string` | Signed JWT. Contains `user_id` and `role` claims. |
| `token_type` | `string` | Always `"bearer"`. |
| `expires_in` | `integer` | Token lifetime in seconds (default: 3600). |

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | Email not found or password incorrect | "Invalid email or password." |
| `403` | Account is deactivated | "Access denied." |
| `422` | Missing or malformed fields | "Validation failed." + field-level errors |

> The same `401` message is returned whether the email is unknown or the password is wrong. This prevents user enumeration.

---

### 5.3 Logout

**`POST /api/v1/auth/logout`**

#### Purpose
Signals client-side session termination. In v1.0 (no refresh token / server-side session), this is a client acknowledgment endpoint. The server returns success; the client is responsible for discarding the JWT from storage.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Request Body
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Logged out successfully.",
  "data": {},
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token supplied | "Authentication required. Please log in." |

---

### 5.4 Change Password

**`POST /api/v1/auth/change-password`**

#### Purpose
Allows an authenticated user to change their own account password.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Request Body

```json
{
  "current_password": "SecurePass@123",
  "new_password": "NewSecurePass@456"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `current_password` | `string` | Yes | Non-empty. |
| `new_password` | `string` | Yes | Minimum 8 characters. Must differ from `current_password`. |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Password changed successfully.",
  "data": {},
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | `current_password` does not match the stored hash | "Current password is incorrect." |
| `422` | Missing fields or new password too short | "Validation failed." + field-level errors |

---

## 6. User APIs

### 6.1 Get Current User Profile

**`GET /api/v1/users/me`**

#### Purpose
Returns the authenticated user's own profile record.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Request Body
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Profile retrieved successfully.",
  "data": {
    "id": 12,
    "name": "Ananya Sharma",
    "email": "ananya@example.com",
    "role": "MEMBER",
    "is_active": true,
    "created_at": "2026-05-01T09:00:00Z",
    "updated_at": "2026-05-10T14:30:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |

---

### 6.2 Update Current User Profile

**`PATCH /api/v1/users/me`**

#### Purpose
Allows an authenticated user to update their own display name.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Request Body

```json
{
  "name": "Ananya R. Sharma"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `name` | `string` | Yes | 1–150 characters. |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Profile updated successfully.",
  "data": {
    "id": 12,
    "name": "Ananya R. Sharma",
    "email": "ananya@example.com",
    "role": "MEMBER",
    "is_active": true,
    "created_at": "2026-05-01T09:00:00Z",
    "updated_at": "2026-06-01T10:00:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `422` | Missing or blank name | "Validation failed." + field-level errors |

---

### 6.3 List All Users (Admin)

**`GET /api/v1/users`**

#### Purpose
Returns a paginated list of all registered user accounts. Admin-only.

#### Authorization
Admin only.

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `page` | `integer` | No | `1` | Page number (1-indexed). |
| `page_size` | `integer` | No | `10` | Records per page. Maximum: 100. |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Users retrieved successfully.",
  "data": [
    {
      "id": 12,
      "name": "Ananya Sharma",
      "email": "ananya@example.com",
      "role": "MEMBER",
      "is_active": true,
      "created_at": "2026-05-01T09:00:00Z",
      "updated_at": "2026-05-10T14:30:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "page_size": 10,
    "total_records": 8,
    "total_pages": 1,
    "next_page": null,
    "previous_page": null
  }
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |

---

### 6.4 Deactivate User (Admin)

**`PATCH /api/v1/users/{user_id}/deactivate`**

#### Purpose
Sets a MEMBER account's `is_active` flag to `false`. The account cannot log in until reactivated. Historical data is preserved.

#### Authorization
Admin only.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | `integer` | Yes | ID of the user to deactivate. |

#### Request Body
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "User account deactivated successfully.",
  "data": {
    "id": 12,
    "name": "Ananya Sharma",
    "email": "ananya@example.com",
    "role": "MEMBER",
    "is_active": false,
    "created_at": "2026-05-01T09:00:00Z",
    "updated_at": "2026-06-05T08:00:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |
| `404` | `user_id` does not exist | "The requested resource was not found." |
| `409` | Account is already inactive | "This account is already deactivated." |

---

### 6.5 Reactivate User (Admin)

**`PATCH /api/v1/users/{user_id}/activate`**

#### Purpose
Sets a MEMBER account's `is_active` flag back to `true`, allowing the member to log in again.

#### Authorization
Admin only.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | `integer` | Yes | ID of the user to reactivate. |

#### Request Body
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "User account activated successfully.",
  "data": {
    "id": 12,
    "name": "Ananya Sharma",
    "email": "ananya@example.com",
    "role": "MEMBER",
    "is_active": true,
    "created_at": "2026-05-01T09:00:00Z",
    "updated_at": "2026-06-05T09:00:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |
| `404` | `user_id` does not exist | "The requested resource was not found." |
| `409` | Account is already active | "This account is already active." |

---

## 7. Category APIs

### 7.1 List Categories

**`GET /api/v1/categories`**

#### Purpose
Returns the full list of expense categories. Shared across all users. No pagination — the category list is expected to remain small (10–30 entries).

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Request Body
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Categories retrieved successfully.",
  "data": [
    {
      "id": 3,
      "name": "Groceries",
      "description": "Food and household consumables",
      "created_at": "2026-04-01T07:00:00Z",
      "updated_at": "2026-04-01T07:00:00Z"
    }
  ],
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |

---

### 7.2 Create Category (Admin)

**`POST /api/v1/categories`**

#### Purpose
Creates a new expense category, immediately available to all members.

#### Authorization
Admin only.

#### Request Body

```json
{
  "name": "Utilities",
  "description": "Electricity, water, internet, and gas bills"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `name` | `string` | Yes | 1–100 characters. Must be unique (case-insensitive). |
| `description` | `string` | No | Free text. `null` if omitted. |

#### Success Response — `201 Created`

```json
{
  "success": true,
  "message": "Category created successfully.",
  "data": {
    "id": 7,
    "name": "Utilities",
    "description": "Electricity, water, internet, and gas bills",
    "created_at": "2026-06-01T10:00:00Z",
    "updated_at": "2026-06-01T10:00:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |
| `409` | Category name already exists (case-insensitive) | "A category with this name already exists." |
| `422` | Missing or blank name | "Validation failed." + field-level errors |

---

### 7.3 Update Category (Admin)

**`PATCH /api/v1/categories/{category_id}`**

#### Purpose
Updates the name or description of an existing category.

#### Authorization
Admin only.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `category_id` | `integer` | Yes | ID of the category to update. |

#### Request Body

```json
{
  "name": "Bills & Utilities",
  "description": "All recurring monthly utility bills"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `name` | `string` | No | 1–100 characters. Must be unique if provided. |
| `description` | `string` | No | Free text. Pass `null` to clear. |

> At least one of `name` or `description` must be present.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Category updated successfully.",
  "data": {
    "id": 7,
    "name": "Bills & Utilities",
    "description": "All recurring monthly utility bills",
    "created_at": "2026-06-01T10:00:00Z",
    "updated_at": "2026-06-05T11:00:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |
| `404` | `category_id` does not exist | "The requested resource was not found." |
| `409` | New name conflicts with an existing category | "A category with this name already exists." |
| `422` | Validation failure | "Validation failed." + field-level errors |

---

### 7.4 Delete Category (Admin)

**`DELETE /api/v1/categories/{category_id}`**

#### Purpose
Permanently deletes a category. Deletion is blocked if any expense record references this category.

#### Authorization
Admin only.

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `category_id` | `integer` | Yes | ID of the category to delete. |

#### Request Body
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Category deleted successfully.",
  "data": {},
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |
| `404` | `category_id` does not exist | "The requested resource was not found." |
| `409` | Category is referenced by one or more expense records | "This category cannot be deleted because it is assigned to existing expenses." |

> The `409` check applies to **all** expenses that reference the category, including soft-deleted ones. A category referenced only by soft-deleted expenses is still considered in-use.

---

## 8. Expense APIs

### 8.1 Create Expense

**`POST /api/v1/expenses`**

#### Purpose
Logs a new expense for the authenticated member. The `user_id` is always derived from the JWT — it is not accepted from the request body.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Request Body

```json
{
  "category_id": 3,
  "amount": "450.00",
  "description": "Weekly groceries from supermarket",
  "expense_date": "2026-05-20"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `category_id` | `integer` | Yes | Must reference an existing category. |
| `amount` | `string` (decimal) | Yes | Must be `> 0`. Max 12 digits total, 2 decimal places. |
| `description` | `string` | Yes | 1–255 characters. |
| `expense_date` | `string` (ISO 8601 date) | Yes | Format: `YYYY-MM-DD`. Cannot be blank. |

#### Success Response — `201 Created`

```json
{
  "success": true,
  "message": "Expense created successfully.",
  "data": {
    "id": 88,
    "user_id": 12,
    "category_id": 3,
    "amount": "450.00",
    "description": "Weekly groceries from supermarket",
    "expense_date": "2026-05-20",
    "is_deleted": false,
    "created_at": "2026-05-20T10:15:00Z",
    "updated_at": "2026-05-20T10:15:00Z",
    "deleted_at": null
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `404` | `category_id` does not exist | "The selected category does not exist." |
| `422` | Amount ≤ 0, missing required field, description > 255 chars, invalid date format | "Validation failed." + field-level errors |

---

### 8.2 Get Expense by ID

**`GET /api/v1/expenses/{expense_id}`**

#### Purpose
Retrieves a single expense record by its ID. A MEMBER may only retrieve their own expenses. The Admin may retrieve any expense.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `expense_id` | `integer` | Yes | ID of the expense to retrieve. |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Expense retrieved successfully.",
  "data": {
    "id": 88,
    "user_id": 12,
    "category_id": 3,
    "amount": "450.00",
    "description": "Weekly groceries from supermarket",
    "expense_date": "2026-05-20",
    "is_deleted": false,
    "created_at": "2026-05-20T10:15:00Z",
    "updated_at": "2026-05-20T10:15:00Z",
    "deleted_at": null
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | MEMBER attempting to access another user's expense | "You do not have permission to perform this action." |
| `404` | `expense_id` does not exist or is soft-deleted | "The requested resource was not found." |

---

### 8.3 List Expenses

**`GET /api/v1/expenses`**

#### Purpose
Returns a paginated, filterable, searchable, and sortable list of expenses for the authenticated member. Members see only their own expenses. Use the Admin household expenses endpoint (`GET /api/v1/admin/expenses`) for cross-user listing.

#### Authorization
Authenticated users (ADMIN and MEMBER). MEMBERs receive only their own records.

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `page` | `integer` | No | `1` | Page number. |
| `page_size` | `integer` | No | `10` | Records per page. Max: 100. |
| `category_id` | `integer` | No | — | Filter by category. |
| `start_date` | `string` | No | — | Filter from this date (inclusive). Format: `YYYY-MM-DD`. |
| `end_date` | `string` | No | — | Filter to this date (inclusive). Format: `YYYY-MM-DD`. |
| `month` | `integer` | No | — | Filter by calendar month (1–12). |
| `year` | `integer` | No | — | Filter by calendar year (YYYY). |
| `search` | `string` | No | — | Case-insensitive substring match against `description`. |
| `sort_by` | `string` | No | `expense_date` | Sort field. Accepted values: `expense_date`, `amount`. |
| `sort_order` | `string` | No | `desc` | Sort direction. Accepted values: `asc`, `desc`. |

> `start_date` and `end_date` may be combined with `month`/`year` or used independently. If `start_date` is after `end_date`, a `422` is returned.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Expenses retrieved successfully.",
  "data": [
    {
      "id": 88,
      "user_id": 12,
      "category_id": 3,
      "amount": "450.00",
      "description": "Weekly groceries from supermarket",
      "expense_date": "2026-05-20",
      "is_deleted": false,
      "created_at": "2026-05-20T10:15:00Z",
      "updated_at": "2026-05-20T10:15:00Z",
      "deleted_at": null
    }
  ],
  "meta": {
    "page": 1,
    "page_size": 10,
    "total_records": 42,
    "total_pages": 5,
    "next_page": 2,
    "previous_page": null
  }
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `422` | `start_date` > `end_date`, invalid `sort_by` value, `page_size` > 100 | "Validation failed." + field-level errors |

---

### 8.4 Update Expense

**`PATCH /api/v1/expenses/{expense_id}`**

#### Purpose
Updates one or more fields of an existing expense record. A MEMBER may only update their own expenses.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `expense_id` | `integer` | Yes | ID of the expense to update. |

#### Request Body

All fields are optional. At least one must be provided.

```json
{
  "category_id": 5,
  "amount": "500.00",
  "description": "Monthly grocery restock",
  "expense_date": "2026-05-21"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `category_id` | `integer` | No | Must reference an existing category if provided. |
| `amount` | `string` (decimal) | No | Must be `> 0` if provided. |
| `description` | `string` | No | 1–255 characters if provided. |
| `expense_date` | `string` | No | Format: `YYYY-MM-DD` if provided. |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Expense updated successfully.",
  "data": {
    "id": 88,
    "user_id": 12,
    "category_id": 5,
    "amount": "500.00",
    "description": "Monthly grocery restock",
    "expense_date": "2026-05-21",
    "is_deleted": false,
    "created_at": "2026-05-20T10:15:00Z",
    "updated_at": "2026-05-21T08:00:00Z",
    "deleted_at": null
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | MEMBER attempting to update another user's expense | "You do not have permission to perform this action." |
| `404` | `expense_id` does not exist or is soft-deleted | "The requested resource was not found." |
| `404` | `category_id` in body does not exist | "The selected category does not exist." |
| `422` | Amount ≤ 0, description > 255 chars, invalid date | "Validation failed." + field-level errors |

---

### 8.5 Delete Expense (Soft Delete)

**`DELETE /api/v1/expenses/{expense_id}`**

#### Purpose
Soft-deletes an expense record. Sets `is_deleted = true` and records `deleted_at`. The record is permanently excluded from all subsequent list, search, dashboard, and export results. A MEMBER may only delete their own expenses.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `expense_id` | `integer` | Yes | ID of the expense to soft-delete. |

#### Request Body
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Expense deleted successfully.",
  "data": {
    "id": 88,
    "is_deleted": true,
    "deleted_at": "2026-05-21T09:00:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | MEMBER attempting to delete another user's expense | "You do not have permission to perform this action." |
| `404` | `expense_id` does not exist or is already soft-deleted | "The requested resource was not found." |

---

## 9. Budget APIs

### 9.1 Set Budget (Create or Update)

**`POST /api/v1/budgets`**

#### Purpose
Creates a monthly budget for a category, or updates the existing budget if one already exists for the same `(user_id, category_id, month, year)` combination. This is an upsert operation — the client does not need to distinguish between create and update.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Request Body

```json
{
  "category_id": 3,
  "month": 5,
  "year": 2026,
  "monthly_limit": "3000.00"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `category_id` | `integer` | Yes | Must reference an existing category. |
| `month` | `integer` | Yes | 1–12. |
| `year` | `integer` | Yes | 2000–2100. |
| `monthly_limit` | `string` (decimal) | Yes | Must be `> 0`. |

#### Success Response — `200 OK` (update) or `201 Created` (new entry)

```json
{
  "success": true,
  "message": "Budget saved successfully.",
  "data": {
    "id": 15,
    "user_id": 12,
    "category_id": 3,
    "monthly_limit": "3000.00",
    "month": 5,
    "year": 2026,
    "created_at": "2026-05-01T08:00:00Z",
    "updated_at": "2026-05-01T08:00:00Z"
  },
  "meta": {}
}
```

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `404` | `category_id` does not exist | "The selected category does not exist." |
| `422` | `monthly_limit` ≤ 0, month out of range, year out of range | "Validation failed." + field-level errors |

---

### 9.2 List Budgets

**`GET /api/v1/budgets`**

#### Purpose
Returns all budget entries for the authenticated member, with live spend summaries computed at request time. Optionally filtered by month and year.

#### Authorization
Authenticated users (ADMIN and MEMBER). Members see only their own budgets.

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `month` | `integer` | No | — | Filter by month (1–12). |
| `year` | `integer` | No | — | Filter by year (YYYY). |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Budgets retrieved successfully.",
  "data": [
    {
      "id": 15,
      "user_id": 12,
      "category_id": 3,
      "monthly_limit": "3000.00",
      "month": 5,
      "year": 2026,
      "total_spent": "2450.00",
      "remaining_balance": "550.00",
      "utilization_percentage": 81.67,
      "budget_status": "WARNING",
      "created_at": "2026-05-01T08:00:00Z",
      "updated_at": "2026-05-01T08:00:00Z"
    }
  ],
  "meta": {}
}
```

#### Computed Response Fields

These fields are calculated at request time and are not persisted in the database.

| Field | Type | Description |
|-------|------|-------------|
| `total_spent` | `string` (decimal) | Sum of all non-deleted expenses for this `(user_id, category_id, month, year)`. |
| `remaining_balance` | `string` (decimal) | `monthly_limit - total_spent`. May be negative if exceeded. |
| `utilization_percentage` | `number` | `(total_spent / monthly_limit) * 100`, rounded to two decimal places. |
| `budget_status` | `string` | `"OK"` when utilization < 80%. `"WARNING"` when ≥ 80% and < 100%. `"EXCEEDED"` when ≥ 100%. |

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `422` | Invalid month or year values | "Validation failed." + field-level errors |

---

### 9.3 Get Budget by ID

**`GET /api/v1/budgets/{budget_id}`**

#### Purpose
Retrieves a single budget entry with live spend summary. A MEMBER may only access their own budget entries.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `budget_id` | `integer` | Yes | ID of the budget entry. |

#### Success Response — `200 OK`

Same shape as a single object from the List Budgets response.

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | MEMBER accessing another user's budget | "You do not have permission to perform this action." |
| `404` | `budget_id` does not exist | "The requested resource was not found." |

---

### 9.4 Update Budget

**`PATCH /api/v1/budgets/{budget_id}`**

#### Purpose
Updates the `monthly_limit` of an existing budget entry.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `budget_id` | `integer` | Yes | ID of the budget entry to update. |

#### Request Body

```json
{
  "monthly_limit": "3500.00"
}
```

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `monthly_limit` | `string` (decimal) | Yes | Must be `> 0`. |

#### Success Response — `200 OK`

Same shape as Get Budget by ID, with updated `monthly_limit` and recalculated computed fields.

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | MEMBER accessing another user's budget | "You do not have permission to perform this action." |
| `404` | `budget_id` does not exist | "The requested resource was not found." |
| `422` | `monthly_limit` ≤ 0 | "Validation failed." + field-level errors |

---

## 10. Dashboard APIs

### 10.1 Member Dashboard Summary

**`GET /api/v1/dashboard`**

#### Purpose
Returns the authenticated member's spending summary for a specified month and year: total spend, category breakdown, and daily totals for the month.

#### Authorization
Authenticated users (ADMIN and MEMBER). Returns data scoped to the caller's `user_id`.

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `month` | `integer` | Yes | — | Month (1–12). |
| `year` | `integer` | Yes | — | Year (YYYY). |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Dashboard data retrieved successfully.",
  "data": {
    "user_id": 12,
    "month": 5,
    "year": 2026,
    "total_spend": "12450.00",
    "by_category": [
      {
        "category_id": 3,
        "category_name": "Groceries",
        "amount": "4500.00",
        "percentage": 36.14
      },
      {
        "category_id": 7,
        "category_name": "Bills & Utilities",
        "amount": "3200.00",
        "percentage": 25.70
      }
    ],
    "daily_totals": [
      { "date": "2026-05-01", "total": "800.00" },
      { "date": "2026-05-02", "total": "0.00" },
      { "date": "2026-05-03", "total": "1200.00" }
    ]
  },
  "meta": {}
}
```

> `daily_totals` contains one entry per calendar day in the specified month. Days with no spending have `total: "0.00"`. All figures exclude soft-deleted expenses.

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `422` | Missing or invalid `month` or `year` | "Validation failed." + field-level errors |

---

### 10.2 Member Spending Trend

**`GET /api/v1/dashboard/trend`**

#### Purpose
Returns the authenticated member's monthly spending totals for the trailing 12 months, suitable for rendering a bar chart.

#### Authorization
Authenticated users (ADMIN and MEMBER). Returns data scoped to the caller's `user_id`.

#### Query Parameters
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Spending trend retrieved successfully.",
  "data": {
    "user_id": 12,
    "monthly_trend": [
      { "month": 6, "year": 2025, "total": "10200.00" },
      { "month": 7, "year": 2025, "total": "11500.00" },
      { "month": 8, "year": 2025, "total": "9800.00" },
      { "month": 9, "year": 2025, "total": "0.00" },
      { "month": 10, "year": 2025, "total": "12300.00" },
      { "month": 11, "year": 2025, "total": "14000.00" },
      { "month": 12, "year": 2025, "total": "18500.00" },
      { "month": 1, "year": 2026, "total": "11200.00" },
      { "month": 2, "year": 2026, "total": "10800.00" },
      { "month": 3, "year": 2026, "total": "11900.00" },
      { "month": 4, "year": 2026, "total": "12100.00" },
      { "month": 5, "year": 2026, "total": "12450.00" }
    ]
  },
  "meta": {}
}
```

> Always returns exactly 12 entries. Months with zero spend are included with `total: "0.00"`. All figures exclude soft-deleted expenses.

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |

---

### 10.3 Admin Household Dashboard

**`GET /api/v1/admin/dashboard`**

#### Purpose
Returns a household-wide spending summary for a specified month and year: total household spend, breakdown by category, and breakdown by member. Admin-only.

#### Authorization
Admin only.

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `month` | `integer` | Yes | — | Month (1–12). |
| `year` | `integer` | Yes | — | Year (YYYY). |

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Admin dashboard data retrieved successfully.",
  "data": {
    "month": 5,
    "year": 2026,
    "total_household_spend": "58200.00",
    "by_category": [
      {
        "category_id": 3,
        "category_name": "Groceries",
        "amount": "18500.00",
        "percentage": 31.79
      }
    ],
    "by_member": [
      {
        "user_id": 12,
        "name": "Ananya Sharma",
        "amount": "12450.00",
        "percentage": 21.39
      }
    ]
  },
  "meta": {}
}
```

> All figures exclude soft-deleted expenses.

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |
| `422` | Missing or invalid `month` or `year` | "Validation failed." + field-level errors |

---

### 10.4 Admin Household Trend

**`GET /api/v1/admin/dashboard/trend`**

#### Purpose
Returns household-wide monthly spending totals for the trailing 12 months.

#### Authorization
Admin only.

#### Query Parameters
None.

#### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Household spending trend retrieved successfully.",
  "data": {
    "monthly_trend": [
      { "month": 6, "year": 2025, "total": "48200.00" },
      { "month": 7, "year": 2025, "total": "52300.00" }
    ]
  },
  "meta": {}
}
```

> Always returns exactly 12 entries. Months with zero household spend are included with `total: "0.00"`. All figures exclude soft-deleted expenses.

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |

---

### 10.5 Admin — List All Household Expenses

**`GET /api/v1/admin/expenses`**

#### Purpose
Returns a paginated, filterable, searchable, and sortable list of expenses across all members. Admin-only.

#### Authorization
Admin only.

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `page` | `integer` | No | `1` | Page number. |
| `page_size` | `integer` | No | `10` | Records per page. Max: 100. |
| `user_id` | `integer` | No | — | Filter by a specific member. |
| `category_id` | `integer` | No | — | Filter by category. |
| `start_date` | `string` | No | — | Filter from date (inclusive). Format: `YYYY-MM-DD`. |
| `end_date` | `string` | No | — | Filter to date (inclusive). Format: `YYYY-MM-DD`. |
| `month` | `integer` | No | — | Filter by calendar month (1–12). |
| `year` | `integer` | No | — | Filter by calendar year (YYYY). |
| `search` | `string` | No | — | Case-insensitive substring match on `description`. |
| `sort_by` | `string` | No | `expense_date` | Accepted: `expense_date`, `amount`. |
| `sort_order` | `string` | No | `desc` | Accepted: `asc`, `desc`. |

#### Success Response — `200 OK`

Same shape as the member expense list response, with `meta` pagination object.

#### Error Scenarios

| Status | Condition | `message` |
|--------|-----------|-----------|
| `401` | No valid token | "Authentication required. Please log in." |
| `403` | Caller is MEMBER role | "You do not have permission to perform this action." |
| `422` | `start_date` > `end_date`, invalid filter values | "Validation failed." + field-level errors |

---

## 11. Report APIs

Export endpoints return file downloads, not JSON. The standard response envelope does not apply to these endpoints.

### 11.1 Export Expenses as CSV

**`GET /api/v1/reports/export-csv`**

#### Purpose
Generates and streams a CSV file of expense records matching the supplied filters. The file is generated on-demand and is not persisted on the server. A MEMBER exports only their own records. The Admin may export all records or filter by a specific member.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `user_id` | `integer` | No | — | Admin-only filter. MEMBERs cannot supply this parameter. |
| `category_id` | `integer` | No | — | Filter by category. |
| `start_date` | `string` | No | — | Format: `YYYY-MM-DD`. |
| `end_date` | `string` | No | — | Format: `YYYY-MM-DD`. |
| `month` | `integer` | No | — | Filter by calendar month. |
| `year` | `integer` | No | — | Filter by calendar year. |

#### Success Response — `200 OK`

- **Content-Type:** `text/csv`
- **Content-Disposition:** `attachment; filename="expenses_member_12_2026_05.csv"`

The filename encodes the scope and applied period. Examples:
- Member-scoped: `expenses_member_12_2026_05.csv`
- Admin all-users: `expenses_all_2026_05.csv`
- Admin filtered by member: `expenses_member_12_2026.csv`

**CSV Column Order:**

```
id, user_id, category_id, category_name, amount, description, expense_date, created_at
```

#### Error Scenarios

| Status | Content-Type | Condition | Body |
|--------|-------------|-----------|------|
| `401` | `application/json` | No valid token | Standard error envelope |
| `403` | `application/json` | MEMBER supplies `user_id` parameter | Standard error envelope |
| `422` | `application/json` | Invalid filter parameter values | Standard error envelope with field errors |

---

### 11.2 Export Expenses as PDF

**`GET /api/v1/reports/export-pdf`**

#### Purpose
Generates and streams a formatted PDF report of expense records matching the supplied filters. The PDF is generated on-demand and is not persisted on the server. A MEMBER exports only their own records.

#### Authorization
Authenticated users (ADMIN and MEMBER).

#### Query Parameters

Same as the CSV export endpoint (§11.1).

#### Success Response — `200 OK`

- **Content-Type:** `application/pdf`
- **Content-Disposition:** `attachment; filename="expenses_member_12_2026_05.pdf"`

**PDF Structure:**

1. **Summary Section**
   - Export title
   - Scope (member name / all users)
   - Applied filters (date range, category, month/year)
   - Total record count
   - Total amount

2. **Expense Table**

   Columns: `#`, `Date`, `Category`, `Description`, `Amount`

   Rows are sorted by `expense_date` descending.

#### Error Scenarios

Same as CSV export (§11.1), with `application/json` error envelopes.

---

## 12. Validation Rules

The following table defines field-level validation rules applied at the Pydantic schema layer. All rules are also enforced by database constraints as a backstop layer.

### User Fields

| Field | Rule | Error Message |
|-------|------|---------------|
| `name` | 1–150 characters, non-blank | "Name must be between 1 and 150 characters." |
| `email` | Valid email format (RFC 5322). Treated case-insensitively. | "Please enter a valid email address." |
| `password` | Minimum 8 characters | "Password must be at least 8 characters long." |
| `role` | Must be `ADMIN` or `MEMBER`. Not user-settable via API. | N/A — enforced by system; not a user-facing error. |

### Expense Fields

| Field | Rule | Error Message |
|-------|------|---------------|
| `amount` | Decimal, must be > 0. Maximum 12 digits total with 2 decimal places. | "Amount must be greater than zero." |
| `description` | 1–255 characters, non-blank | "Description must be between 1 and 255 characters." |
| `expense_date` | ISO 8601 format `YYYY-MM-DD`. Cannot be empty. | "Please enter a valid date in YYYY-MM-DD format." |
| `category_id` | Must be a positive integer referencing an existing category | "Please select a valid category." |

### Budget Fields

| Field | Rule | Error Message |
|-------|------|---------------|
| `monthly_limit` | Decimal, must be > 0. Maximum 12 digits with 2 decimal places. | "Budget limit must be greater than zero." |
| `month` | Integer, 1–12 | "Month must be between 1 and 12." |
| `year` | Integer, 2000–2100 | "Year must be between 2000 and 2100." |
| `category_id` | Must reference an existing category | "Please select a valid category." |

### Category Fields

| Field | Rule | Error Message |
|-------|------|---------------|
| `name` | 1–100 characters, non-blank, globally unique (case-insensitive) | "Category name must be between 1 and 100 characters." / "A category with this name already exists." |
| `description` | Optional. No length restriction. | — |

### Filter / Query Parameters

| Parameter | Rule | Error Message |
|-----------|------|---------------|
| `start_date` | Must be `≤ end_date` when both are supplied | "Start date must not be after end date." |
| `end_date` | Must be `≥ start_date` when both are supplied | "End date must not be before start date." |
| `month` | Integer, 1–12 | "Month must be between 1 and 12." |
| `year` | Integer, 2000–2100 | "Year must be between 2000 and 2100." |
| `page` | Integer, ≥ 1 | "Page number must be 1 or greater." |
| `page_size` | Integer, 1–100 | "Page size must be between 1 and 100." |
| `sort_by` | One of: `expense_date`, `amount` | "Invalid sort field. Accepted values: expense_date, amount." |
| `sort_order` | One of: `asc`, `desc` | "Invalid sort order. Accepted values: asc, desc." |

---

## 13. Pagination Contract

All list endpoints that may return more than one page of results accept the following query parameters and include a `meta` object in the response envelope.

### Request Parameters

| Parameter | Type | Default | Max | Description |
|-----------|------|---------|-----|-------------|
| `page` | `integer` | `1` | — | 1-indexed page number. |
| `page_size` | `integer` | `10` | `100` | Number of records per page. |

### Response `meta` Object

```json
{
  "meta": {
    "page": 2,
    "page_size": 10,
    "total_records": 120,
    "total_pages": 12,
    "next_page": 3,
    "previous_page": 1
  }
}
```

| Field | Type | Description |
|-------|------|-------------|
| `page` | `integer` | Current page number (as requested). |
| `page_size` | `integer` | Number of records in this response (may be less than requested on the final page). |
| `total_records` | `integer` | Total matching records across all pages, respecting all active filters. |
| `total_pages` | `integer` | Computed as `ceil(total_records / page_size)`. Minimum `1`. |
| `next_page` | `integer` or `null` | `page + 1` when more pages exist; `null` on the last page. |
| `previous_page` | `integer` or `null` | `page - 1` when not on the first page; `null` on page 1. |

### Behaviour for Empty Results

When no records match the applied filters, the response is:

```json
{
  "success": true,
  "message": "No records found.",
  "data": [],
  "meta": {
    "page": 1,
    "page_size": 10,
    "total_records": 0,
    "total_pages": 1,
    "next_page": null,
    "previous_page": null
  }
}
```

This is a `200 OK` — an empty result set is not an error condition.

### Out-of-Range Page Requests

Requesting a `page` beyond `total_pages` returns an empty `data` array with the correct `meta` reflecting the actual totals. It does not return `HTTP 404`.

---

## 14. Authorization Rules Matrix

The following matrix documents which endpoints are accessible by each role. "Own" means the caller may only access resources they own (i.e., resources where `user_id` matches the JWT claim).

| Endpoint | Admin | Member |
|----------|-------|--------|
| `POST /auth/register` | Public | Public |
| `POST /auth/login` | Public | Public |
| `POST /auth/logout` | ✅ | ✅ |
| `POST /auth/change-password` | ✅ | ✅ |
| `GET /users/me` | ✅ | ✅ |
| `PATCH /users/me` | ✅ | ✅ |
| `GET /users` | ✅ | ❌ |
| `PATCH /users/{id}/deactivate` | ✅ | ❌ |
| `PATCH /users/{id}/activate` | ✅ | ❌ |
| `GET /categories` | ✅ | ✅ |
| `POST /categories` | ✅ | ❌ |
| `PATCH /categories/{id}` | ✅ | ❌ |
| `DELETE /categories/{id}` | ✅ | ❌ |
| `POST /expenses` | ✅ | ✅ |
| `GET /expenses` | ✅ (own) | ✅ (own) |
| `GET /expenses/{id}` | ✅ (any) | ✅ (own) |
| `PATCH /expenses/{id}` | ✅ (any) | ✅ (own) |
| `DELETE /expenses/{id}` | ✅ (any) | ✅ (own) |
| `GET /admin/expenses` | ✅ | ❌ |
| `POST /budgets` | ✅ | ✅ |
| `GET /budgets` | ✅ (own) | ✅ (own) |
| `GET /budgets/{id}` | ✅ (any) | ✅ (own) |
| `PATCH /budgets/{id}` | ✅ (any) | ✅ (own) |
| `GET /dashboard` | ✅ (own) | ✅ (own) |
| `GET /dashboard/trend` | ✅ (own) | ✅ (own) |
| `GET /admin/dashboard` | ✅ | ❌ |
| `GET /admin/dashboard/trend` | ✅ | ❌ |
| `GET /reports/export-csv` | ✅ | ✅ (own) |
| `GET /reports/export-pdf` | ✅ | ✅ (own) |
| `GET /health` | Public | Public |

### Notes

- **"own"** — the service layer enforces that the resource's `user_id` matches the `user_id` from the JWT claim. URL path parameters and body fields are not trusted for ownership resolution.
- **Admin on expense/budget "any"** — Admin can read or modify any user's expense or budget record via the admin-scoped endpoints. The standard member endpoints (`GET /expenses`, `GET /budgets`) also scope to the Admin's own records when the Admin calls them.
- A MEMBER who attempts any ❌ endpoint receives `HTTP 403`, regardless of token validity.
- A request with an invalid or missing token always receives `HTTP 401` before role checks are evaluated.

---

## 15. API Design Consistency Rules

### Naming Conventions

| Concern | Convention | Example |
|---------|-----------|---------|
| JSON field names | `snake_case` | `expense_date`, `category_id`, `is_deleted` |
| URL path segments | `kebab-case` | `/export-csv`, `/change-password`, `/admin/dashboard` |
| URL path resource names | Plural nouns | `/expenses`, `/categories`, `/budgets` |
| URL path ID parameters | `{resource_id}` | `{expense_id}`, `{category_id}`, `{user_id}` |
| Enum values in JSON | `SCREAMING_SNAKE_CASE` | `"ADMIN"`, `"MEMBER"`, `"OK"`, `"WARNING"`, `"EXCEEDED"` |

### Timestamp Format

All timestamps are returned as ISO 8601 strings in UTC with the `Z` suffix:

```
"2026-05-20T10:15:00Z"
```

All date-only fields (`expense_date`) are returned as `YYYY-MM-DD`:

```
"2026-05-20"
```

Clients that need to display times in a local timezone perform that conversion on the frontend. The API always deals in UTC.

### Amount / Decimal Format

All monetary amounts are serialised as strings with exactly two decimal places:

```json
"amount": "450.00"
"monthly_limit": "3000.00"
"total_spent": "2450.00"
```

Strings are used rather than JSON numbers to prevent floating-point precision loss in JavaScript clients. Clients parse these strings using a decimal-safe numeric library.

### Boolean Fields

Boolean values are JSON `true` / `false` — never `"true"` / `"false"` strings, and never `1` / `0` integers.

```json
"is_deleted": false,
"is_active": true
```

### HTTP Status Code Assignments

| Code | When Used |
|------|-----------|
| `200 OK` | Successful retrieval, update, or action with no new resource created. |
| `201 Created` | Successful creation of a new resource. |
| `400 Bad Request` | Request body is not valid JSON or has an incompatible `Content-Type`. |
| `401 Unauthorized` | Missing, malformed, or expired JWT token. |
| `403 Forbidden` | Valid token present but the caller lacks permission (wrong role, wrong ownership, deactivated account). |
| `404 Not Found` | Requested resource does not exist or has been soft-deleted. |
| `409 Conflict` | Unique constraint violation or blocked operation (duplicate email, duplicate budget, in-use category deletion). |
| `422 Unprocessable Entity` | Request body parses correctly but fails schema validation (field types, lengths, range constraints). |
| `500 Internal Server Error` | Unhandled exception. The response body is a generic error message. No stack trace is included. |

### Health Check Endpoint

**`GET /api/v1/health`**

Public. No authentication required.

```json
{
  "status": "ok",
  "database": "connected"
}
```

Returns `HTTP 200` when the application and its database connection are healthy. Returns `HTTP 503` if the database is unreachable, with `"database": "unreachable"`.

### Structured Logging Headers

Every response carries:

| Header | Value |
|--------|-------|
| `X-Request-ID` | UUID assigned to this request. Present in all server-side structured logs. |

---

*This document defines the authoritative API contract for Family Expense Tracker v1.0. Any change to request/response shapes, error codes, field names, or authorization behaviour requires a corresponding update to this document before the change is implemented. This document and DATA-MODEL.md are the joint source of truth for all data field definitions.*
