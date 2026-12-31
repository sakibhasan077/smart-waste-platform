# API Architecture & Endpoint Planning

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed API contract; Category creation is implemented, while other endpoints remain proposed or **TBD**.
**Sources:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf), [FUNCTIONAL-REQUIREMENTS.md](../01-requirements/FUNCTIONAL-REQUIREMENTS.md), [USE-CASE-SPECIFICATION.md](../01-requirements/USE-CASE-SPECIFICATION.md), [BUSINESS-RULES.md](../01-requirements/BUSINESS-RULES.md), [DATABASE-ARCHITECTURE.md](../03-database/DATABASE-ARCHITECTURE.md), [SYSTEM-ARCHITECTURE.md](../02-system-architecture/SYSTEM-ARCHITECTURE.md), and [ARCHITECTURE-DECISION-RECORDS.md](../10-decisions/ARCHITECTURE-DECISION-RECORDS.md).

This document records endpoint boundaries. Except for the implemented Category creation endpoint, paths and response shapes below are proposed conventions, not assignment-mandated URLs or finalized implementation contracts. Each endpoint is linked to documented functional requirements and use cases. No endpoint grants behavior beyond those sources; details not fixed by them remain **TBD**.

## 1. Design principles and conventions

- Use resource-oriented REST over HTTPS, JSON request/response bodies, and explicit HTTP methods/status codes.
- Keep business validation, role/resource authorization, fee calculation, and gateway verification authoritative on the backend.
- Use `/api/v1` as a proposed URL version prefix. The assignment does not define versioning; adoption and compatibility policy are **TBD**.
- Use plural resource names and stable identifiers. Whether public-facing request numbers or internal IDs appear in paths is **TBD**; examples below use `{requestId}` as an opaque identifier.
- Use ISO 8601 timestamps and a consistent JSON field naming convention; timezone and naming convention are **TBD**.
- Do not return secrets, password material, gateway credentials, or unnecessary personal data.
- Do not promise that the suggested success payloads are exact schemas; they identify only the high-level result needed by the cited workflow.

## 2. Architecture, versioning, and access

The boundary is a Next.js application calling a Node.js/Express backend under `/api/v1`; MongoDB persists application records. Next.js owns Better Auth endpoints. Express uses an API-side Better Auth instance configured with the same secret, auth base URL, MongoDB auth database, role field, and official Bearer plugin. Protected Express operations require `Authorization: Bearer <session-token>` and live server-side verification with `auth.api.getSession()`; the token is an opaque Better Auth session token, not a JWT. Express does not expose Better Auth endpoints or read auth collections manually (ADR-005). Guest access is unauthenticated only for documented public capabilities.

Registered roles are represented canonically as `admin`, `operator`, and `customer`; Guest is an unauthenticated actor, not a role (BR-001). Apply backend RBAC and ownership checks on every protected operation. Customers may access only their records; Operators only assigned requests; Admin may access administrative records, subject to business restrictions. Role names in endpoint tables are allowed roles, not claims that a role may bypass workflow rules.

## 3. Endpoint groups

Notation: **Success** gives a high-level result; **Errors** are possible representative outcomes, not an exhaustive finalized error catalog. Common errors: `400` invalid input, `401` missing/invalid authentication, `403` role/ownership denied, `404` resource not found, `409` invalid lifecycle/conflicting duplicate, `500` unexpected failure. Gateway-specific errors and status mapping are **TBD**.

### 3.1 Authentication / Users

| Method and path (proposed) | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `POST /api/v1/auth/register` | Register Customer account | Guest | Full name, unique email, password, phone | Account/registration result | 400 validation; 409 duplicate email; 500 | FR-013, UC-001, BR-007 |
| `POST /api/v1/auth/login` | Start email/password login | Guest | Email, password | Auth result/token as resolved by Better Auth integration | 400 invalid input; 401 invalid credentials; 500 | FR-014, FR-018, UC-002 |
| `POST /api/v1/auth/google` | Initiate/complete Google login | Guest | Provider callback/credential; exact protocol TBD | Auth result/token | 400/401 provider failure; 500 | FR-014, UC-002 |
| `POST /api/v1/auth/logout` | End authenticated session/token lifecycle | Customer, Operator, Admin | Auth context; body TBD | Logout result | 401; 500 | FR-009, FR-014, UC-002 |
| `POST /api/v1/admin/operators` | Admin creates Operator with temporary password | Admin | Full name, email, phone, temporary password | Created Operator summary | 400; 401/403; 409 duplicate email; 500 | FR-015, FR-039, UC-009 |
| `GET /api/v1/admin/operators` | List Operators with Better Auth and lifecycle status | Admin | Optional pagination/filter parameters; status values `active`, `banned`, `deactivating`, or `inactive` | Operator list and page metadata; `isActive` is false unless both auth and lifecycle permit assignments | 401/403; 400; 503 if lifecycle status lookup fails | FR-039, FR-065, UC-009, UC-015 |
| `GET /api/v1/admin/operators/{operatorId}` | View Operator details, assignments/statistics as documented | Admin | Path identifier | Operator detail summary | 401/403; 404; 500 | FR-039, UC-009 |
| `PATCH /api/v1/admin/operators/{operatorId}` | Update Operator information/activation | Admin | Allowed profile and activation fields; exact field rules TBD | Updated Operator summary | 400; 401/403; 404; 409 if lifecycle restriction; 500 | FR-039, BR-010, UC-009 |
| `PATCH /api/v1/admin/operators/{operatorId}/deactivate` | Deactivate an Operator and unassign eligible requests | Admin | Operator identifier | Inactive Operator after request unassignment is confirmed | 401/403; 404; 409 if a conflicting lifecycle operation is active; 503 if deactivation needs retry/reconciliation | FR-039, BR-010 |
| `DELETE /api/v1/admin/operators/{operatorId}` | Delete unused Operator only | Admin | Path identifier | Deletion result | 401/403; 404; 409 if existing collection records; 500 | FR-039, BR-010, UC-009 |

Operator creation is Admin-only; public registration cannot select privileged roles, and users cannot change their own role (FR-013, FR-015, BR-006–BR-009). Secure initial Admin setup route/procedure is **TBD** and is not specified here.

### 3.2 Customer Profile

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `GET /api/v1/me` | View current user's profile | Customer, Operator, Admin | Auth context | Own profile fields | 401; 500 | FR-028, UC-014 |
| `PATCH /api/v1/me` | Update permitted profile information | Customer | Profile fields; email change excluded from required scope | Updated own profile | 400; 401; 500 | FR-028, UC-014 |

Operator profile image capability is explicit (FR-036); Admin profile management behavior is not clearly specified. Whether profile update/image operations need separate role-specific endpoints is **TBD**. Do not permit role changes through this interface.

### 3.3 Waste Categories

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `GET /api/v1/categories` | List active categories for public/customer use | Guest, Customer | None | Active categories with `_id`, `name`, `description`, `image`, and `pricePerKg`; empty list when none exist | 500 | FR-004, FR-007, FR-038, UC-013 |
| `GET /api/v1/admin/categories` | List all categories, including active and inactive | Admin | None; no paging, filtering, sorting, or search | Category list; empty list when none exist | 401; 403; 500 | FR-038, UC-009 |
| `GET /api/v1/categories/{categoryId}` | View category details | Guest, Customer, Admin | Path identifier | Category details | 404; 500 | FR-007, FR-038, UC-013, UC-009 |
| `POST /api/v1/admin/categories` | Create category | Admin | Multipart `name`, `description`, positive `pricePerKg`, required `image`; `isActive` defaults to true | Created category | 400 validation/upload; 401/403; 413; 502/503; 500 | FR-038, FR-067, FR-068, UC-009 |
| `PATCH /api/v1/admin/categories/{categoryId}` | Update category and activation | Admin | Editable category fields | Updated summary | 400; 401/403; 404; 500 | FR-038, UC-009 |
| `DELETE /api/v1/admin/categories/{categoryId}` | Delete unused category only | Admin | Path identifier | Deletion result | 401/403; 404; 409 if used in collection records; 500 | FR-038, BR-013, UC-009 |

Admin category listing returns all categories without filtering or pagination, including inactive records. Results omit Mongoose's internal `__v` field and return an empty array when the collection is empty.

The public category list is unauthenticated and returns only records where `isActive` is `true`. Its response omits internal fields and contains only `_id`, `name`, `description`, `image`, and `pricePerKg`; an empty result is returned as an empty `data` array.

Category creation accepts `multipart/form-data`; it trims the required name and description, requires a finite positive `pricePerKg`, and sets `isActive` to true. The existing upload middleware validates JPEG, PNG, or WebP signatures and limits images to 5 MB. Express uploads the image to ImgBB and persists only the returned direct image URL. Successful responses use the standard `{ "success": true, "message": "...", "data": ... }` envelope with status 201. The ImgBB API key and provider response details are not returned. Existing request price/category history must remain intact; price snapshotting is server-controlled.

### 3.4 Service Areas

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `GET /api/v1/service-areas` | List active areas for request creation; Admin may view all | Guest, Customer, Admin | Optional pagination; inactive visibility for Admin only | Service-area summaries | 400; 500 | FR-021, FR-040, UC-003, UC-009 |
| `POST /api/v1/admin/service-areas` | Create service area | Admin | Area name, city/district, short description, status | Created area | 400; 401/403; 500 | FR-040, UC-009 |
| `GET /api/v1/admin/service-areas` | List all areas | Admin | Optional pagination/filter | Area list | 401/403; 400; 500 | FR-040, FR-065, UC-009, UC-015 |
| `PATCH /api/v1/admin/service-areas/{areaId}` | Update/activate/deactivate area | Admin | Area fields/status | Updated area | 400; 401/403; 404; 500 | FR-040, BR-014, UC-009 |
| `DELETE /api/v1/admin/service-areas/{areaId}` | Delete unused area | Admin | Path identifier | Deletion result | 401/403; 404; 409 if referenced/used (exact rule TBD); 500 | FR-040, BR-016–BR-017, UC-009 |

Only active areas are eligible for new requests (BR-015). Treatment of existing requests when an area is changed/deactivated and precise “unused” semantics remain **TBD**.

### 3.5 Collection Requests

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `POST /api/v1/collection-requests` | Create Customer request with item estimates and pickup information | Customer | Active category IDs, estimated kg/item, optional descriptions/images, pickup address/area/date/time, optional instructions | Unique request number; request status `REQUESTED`, payment status `UNPAID`, estimated fee and saved price data | 400 validation/inactive area or category; 401; 409 lifecycle conflict; 500 | FR-020–FR-023, FR-068, UC-003, BR-018–BR-021 |
| `GET /api/v1/collection-requests` | List current Customer's own requests (newest first) | Customer | Optional `page` (default 1), `limit` (default 10, max 100), `search` (request number, case-insensitive partial match), `requestStatus` (one of `REQUESTED`,`APPROVED`,`REJECTED`,`SCHEDULED`,`COLLECTED`,`AWAITING_PAYMENT`,`PAID`,`COMPLETED`,`CANCELLED`). Unknown query fields are rejected. | `{ requests, pagination: { page, limit, total, totalPages } }`; each summary includes request number, service area snapshot, preferred pickup date/time, request/payment status, estimated fee, currency, item count, timestamps | 400 invalid/unsupported query; 401; 403 non-customer; 500 | FR-024, FR-063, UC-014, UC-015 |
| `GET /api/v1/collection-requests/{requestId}` | View own request detail | Customer | Path `requestId` (MongoDB ObjectId) | Request detail with service area, items (saved category/price/weight/image refs), pickup/instructions, request/payment status, estimated fee, rejection details (if any), `collectionStartedAt`, timestamps | 400 invalid request ID; 401; 403 non-customer; 404 missing or not owned by authenticated Customer; 500 | FR-025, UC-003 |
| `POST /api/v1/collection-requests/{requestId}/cancellation` | Customer cancellation when allowed | Customer | Optional reason/body TBD | Updated status `CANCELLED` | 401; 403 ownership; 404; 409 if status outside `REQUESTED`, `APPROVED`, `SCHEDULED`; 500 | FR-026, FR-045–FR-046, UC-003, BR-022–BR-024 |
| `GET /api/v1/admin/collection-requests` | List/search/filter all requests | Admin | Request number/Customer name search; request/payment status filters; paging/sort TBD | Matching request list | 400; 401/403; 500 | FR-041, FR-064–FR-065, UC-004, UC-015 |
| `GET /api/v1/admin/collection-requests/{requestId}` | View any request details | Admin | Path identifier | Request detail | 401/403; 404; 500 | FR-041, UC-004 |
| `POST /api/v1/admin/collection-requests/{requestId}/approve` | Atomically approve and make the first assignment | Admin | `{ "operatorId": "..." }` | `APPROVED`, current Operator and appended assignment history | 400 invalid body; 401/403; 404; 409 inactive Operator or lifecycle conflict; 503 Operator verification unavailable | FR-042, FR-045–FR-046, UC-004, BR-025–BR-028 |
| `POST /api/v1/admin/collection-requests/{requestId}/schedule` | Schedule an approved request without changing its assigned Operator or pickup preferences | Admin | No fields | `SCHEDULED`; updated Admin request details | 400 unexpected body fields; 401/403; 404; 409 invalid lifecycle/assignment/Operator state; 503 if transaction support is unavailable | FR-042, UC-004 |
| `POST /api/v1/admin/collection-requests/{requestId}/reject` | Reject a `REQUESTED` request and save reason | Admin | `{ "reason": "..." }` (trimmed, required, max 500 characters) | `REJECTED`, rejection details | 400 invalid reason; 401/403; 404; 409 lifecycle conflict | FR-043, FR-045–FR-046, UC-004, BR-029–BR-030 |
| `POST /api/v1/admin/collection-requests/{requestId}/reassign` | Reassign before collection starts | Admin | `{ "operatorId": "...", "reason": "..." }` (reason max 500 characters) | Existing request status, updated Operator and appended history | 400 invalid body; 401/403; 404; 409 inactive Operator, collection started, or lifecycle conflict; 503 Operator verification unavailable | FR-043, UC-004, BR-028–BR-030 |
| `POST /api/v1/admin/collection-requests/{requestId}/notifications/retry` | Retry pending persisted in-app notification events for this request | Admin | Request identifier | Number of notification events persisted | 401/403; 404; 503 retry failed | FR-057–FR-058 |

Admin details include current Operator ID, assignment history, rejection details and collection-start timestamp. Request deletion is intentionally unavailable.

Customer cancellation conditions and assignment/rejection constraints follow the documented statuses; what precisely constitutes “collection starts,” Admin cancellation, and cancellation-reason behavior remain **TBD**.

### 3.6 Operator Assignments

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `GET /api/v1/operator/assignments` | List requests currently assigned to the authenticated Operator (newest first) | Operator | Optional `page` (default 1), `limit` (default 10, max 100), `search` (request number, case-insensitive partial match), `requestStatus` (one of `REQUESTED`,`APPROVED`,`REJECTED`,`SCHEDULED`,`COLLECTED`,`AWAITING_PAYMENT`,`PAID`,`COMPLETED`,`CANCELLED`). Unknown query fields are rejected. | `{ requests, pagination: { page, limit, total, totalPages } }`; each summary includes request number, customer snapshot, service area snapshot, pickup address/date/time, request/payment status, estimated fee, currency, item count, `collectionStartedAt`, timestamps | 400 invalid/unsupported query; 401; 403 non-operator/deactivated; 500 | FR-030, FR-065, UC-005, UC-015 |
| `GET /api/v1/operator/assignments/{requestId}` | View currently assigned request information | Operator | Path `requestId` (MongoDB ObjectId) | Request and pickup details: request number, customer snapshot, service area, items (saved category/price/weight/image refs), pickup address/date/time/instructions, request/payment status, estimated fee, `collectionStartedAt`, timestamps | 400 invalid request ID; 401; 403 non-operator/deactivated; 404 missing or not currently assigned to authenticated Operator; 500 | FR-030–FR-031, UC-005 |
| `POST /api/v1/operator/collection-requests/{requestId}/start` | Mark collection as started for the currently assigned Operator | Operator | Request identifier | Set-once `collectionStartedAt`; request status remains `SCHEDULED` | 401/403; 404; 409 if not assigned, already started, or lifecycle is not `SCHEDULED` | FR-031, BR-031 |

The assignment states assignment management is by Admin, while Operator handles only assigned requests; explicit Admin assignment actions are in the Collection Requests group above. These read endpoints do not grant an Operator access to another Operator's records.

### 3.7 Collection and Actual Weights

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `PUT /api/v1/operator/assignments/{requestId}/schedule` | Save confirmed pickup date/time | Assigned Operator | Confirmed date and time slot | Saved schedule; status `SCHEDULED` | 400 invalid schedule; 401/403 ownership; 404; 409 invalid lifecycle; 500 | FR-031, FR-045–FR-046, UC-005, BR-031 |
| `POST /api/v1/operator/assignments/{requestId}/collection` | Record actual weight per selected category, collection date, optional proof image and notes | Assigned Operator | Actual weights by selected category, date, optional image/notes | Saved collection; status `COLLECTED` | 400 invalid/missing quantities or upload; 401/403; 404; 409 invalid lifecycle; 500 | FR-032, FR-067–FR-068, UC-005, BR-032 |
| `POST /api/v1/operator/assignments/{requestId}/final-fee/confirmation` | Confirm calculated final fee and advance to payable state | Confirming actor TBD; proposed access not finalized | No client-supplied trusted amount; optional confirmation input TBD | Server-calculated amount; after confirmation status `AWAITING_PAYMENT` | 401/403; 404; 409 if weights/status not ready; 500 | FR-033, FR-045–FR-046, UC-006, BR-033–BR-036 |

Fee formula is exactly `Sum of (Actual Weight × Saved Price per KG)`. The server derives the amount; a client-provided amount is never authoritative. The confirmation actor/event and whether this needs a separate endpoint are **TBD**; endpoint shown is a placeholder proposal, not a settled workflow.

### 3.8 Payments

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `POST /api/v1/collection-requests/{requestId}/payments` | Create gateway payment session for the final fee | Customer (owner) | Request identifier; no trusted amount or payment outcome from client | Gateway redirect/session information; payment status handling TBD | 400 invalid/ineligible request; 401/403 ownership; 404; 409 already paid/conflicting attempt; 502/503 provider unavailable; 500 | FR-048–FR-052, UC-007, BR-037–BR-044 |
| `POST /api/v1/payments/{gateway}/callbacks/{outcome}` | Receive provider success/failure/cancellation response | Payment gateway (authenticated/verified callback) | Gateway-defined callback fields; exact payload and signature verification TBD | Acknowledgement/result after server-side verification; verified success sets payment and request statuses `PAID` | 400 invalid callback; 401/403 invalid provider proof; 404 unknown transaction; 409 duplicate/conflicting processing; 5xx transient internal/provider failure | FR-049–FR-051, UC-007, BR-039–BR-044 |
| `GET /api/v1/payments` | List authenticated Customer's payment history | Customer | Paging/sort TBD | Own transactions with request number, transaction ID, amount, method, date and status | 400; 401; 500 | FR-027, UC-007, UC-014, BR-002 |
| `GET /api/v1/payments/{paymentId}` | View own transaction details | Customer | Path identifier | Own transaction detail | 401; 403/404 for non-owned record; 500 | FR-027, UC-014, BR-002 |

Exactly one gateway (SSLCommerz or Stripe) must be selected; `{gateway}` is a planning placeholder and must become a fixed provider-specific route/protocol after ADR-006 is resolved. Verify transaction details server-side, prevent duplicate processing and multiple successful payments per request, and allow retries after failed/cancelled payment. Callback authentication, idempotency key mechanism, amount/currency rules, timeout and ambiguous-outcome recovery are **TBD**. Never treat a browser return/redirect as proof of payment.

### 3.9 Recycling Records

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `POST /api/v1/operator/assignments/{requestId}/recycling-records` | Record per-category processing after successful payment | Assigned Operator | Actual collected, recyclable and non-recyclable weights; optional active center; notes | Saved record; processing status using `PENDING` or `PROCESSED` | 400 quantity reconciliation/center invalid; 401/403; 404; 409 unpaid or invalid lifecycle; 500 | FR-034, FR-053–FR-054, UC-008, BR-045–BR-049 |
| `PATCH /api/v1/operator/assignments/{requestId}/recycling-records/{recordId}` | Update documented processing information/status | Assigned Operator | Record fields permitted by lifecycle; exact mutability TBD | Updated processing record | 400; 401/403; 404; 409 lifecycle conflict; 500 | FR-034–FR-035, FR-054–FR-055, UC-008, BR-047–BR-050 |
| `GET /api/v1/collection-requests/{requestId}/recycling-records` | View recycling details | Customer (owner), Admin, assigned Operator | Request identifier | Per-category recycling summary | 401; 403/404 ownership/assignment; 500 | FR-035, FR-053–FR-055, UC-008 |

Validate `Recyclable Weight + Non-Recyclable Weight = Actual Collected Weight` for each category. Center directory management is not included: whether a recycling-center collection/API is needed is unresolved and its use is optional/applicable only if configured. Completion action and exact processing status transition semantics beyond the stated values require clarification; no additional status is proposed.

### 3.10 Notifications

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `GET /api/v1/notifications` | Retrieve current user's in-app notifications, newest first | Customer, Operator, Admin | Optional `page` and `limit` (default 1 and 20; max limit 100) | Own notifications and pagination metadata | 400; 401; 500 | FR-057–FR-058, UC-011 |
| `PATCH /api/v1/notifications/{notificationId}/read` | Mark one owned notification as read | Customer, Operator, Admin | Notification identifier | Updated notification | 400; 401; 404 for missing/non-owned notification; 500 | FR-058, UC-011 |
| `PATCH /api/v1/notifications/read-all` | Mark all of the authenticated user's notifications as read | Customer, Operator, Admin | No body | Modified count | 401; 500 | FR-058, UC-011 |

Notifications are persisted in-app only; no email, SMS, or push delivery is performed. Request mutation and notification intent are stored together in the request document. A server-started periodic worker claims a bounded batch of due outbox events, with expiring claims, capped exponential retry delay, and the unique recipient/event index providing idempotency; the Admin retry endpoint remains a request-scoped fallback. Shutdown waits for the active batch.

### 3.11 Admin Dashboard and Reports

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `GET /api/v1/admin/dashboard` | Retrieve Admin dashboard totals/charts | Admin | Reporting period/filter parameters TBD | Statistics from actual records | 400 invalid filters; 401/403; 500 | FR-037, FR-056, FR-066, UC-010 |
| `GET /api/v1/operator/dashboard` | Retrieve Operator dashboard totals/charts | Operator | Reporting period/filter parameters TBD | Statistics limited to Operator's assignments/collections | 400; 401/403; 500 | FR-029, FR-066, UC-010 |
| `GET /api/v1/customer/dashboard` | Retrieve Customer dashboard totals/recent requests | Customer | Auth context; optional period TBD | Statistics restricted to own records | 400; 401; 500 | FR-019, FR-066, UC-010 |
| `GET /api/v1/admin/reports/collections` | Retrieve documented collection/recycling/area/category reporting | Admin | Report filters/periods TBD | Aggregate from actual records | 400; 401/403; 500 | FR-037, FR-056, UC-010 |

Report metrics include only those described in FR-037 and FR-056. Exact time periods, aggregation boundaries, incomplete-record treatment, and definition of revenue are **TBD**. Do not create unsupported export/report types.

### 3.12 AI Chatbot

| Method and path | Purpose | Allowed roles | High-level input | Success | Possible errors | Trace |
|---|---|---|---|---|---|---|
| `POST /api/v1/ai/chat` | Send a general waste-management/recycling question to the assistant | Guest, Customer, Operator, Admin | Message and conversational context needed for multiple messages; exact context contract TBD | Assistant response text | 400 invalid/empty request; 429 rate limit; 502/503 AI provider failure; 500 | FR-059–FR-062, UC-012 |

The backend calls the selected AI provider and keeps its key server-side. Provider choice (Gemini or another suitable service), request size/turn limits, context retention, and rate thresholds are **TBD**. The assistant must not fabricate platform collection, payment, or statistics data; a general assistant is sufficient.

## 4. Query conventions

Proposed list-query conventions: `page` and `pageSize` (or cursor-based alternative), `sortBy`, `sortOrder`, and documented resource filters/search terms. Customer requests support request-number search, request-status filter, and request-date sorting; Admin requests support request-number/Customer-name search and request/payment-status filters. Relevant Admin/Operator pages require advanced search, sort, filter, pagination, but exact pages and fields remain **TBD** (FR-063–FR-065). Enforce ownership and role scopes before applying client filters. Invalid/unsupported query values return a validation error; maximum page size, default sort, case sensitivity, search matching, and cursor-vs-offset are **TBD**.

## 5. Response and error convention

Proposed JSON success envelope:

```json
{
  "data": {},
  "meta": {}
}
```

`meta` is omitted when pagination or other metadata is not applicable. Proposed error envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request could not be processed.",
    "details": []
  }
}
```

These envelopes and exact error codes are recommendations, not approved requirements. Error responses should be actionable without leaking secrets or internal stack traces (NFR-008). Validation details should not expose sensitive values. Standard pagination response shape and localization are **TBD**.

## 6. Validation, ownership, and lifecycle enforcement

- Validate request bodies, parameters, and query values on both frontend and backend as required by FR-068/NFR-015; backend validation is authoritative.
- Resolve user identity and role from a verified bearer token; never trust a role, owner identifier, assignment identifier, fee, payment outcome, or processing status supplied solely by the client.
- Scope Customer reads/updates to their own profile, requests, payments, and notifications; scope Operator operations to assigned requests; apply Admin access only where documented (FR-017–FR-018; NFR-002–NFR-003; BR-002–BR-006).
- Enforce active category and service-area rules at request creation; preserve request-time category/pricing information for existing requests (FR-023, FR-038, FR-040; BR-013, BR-015).
- Enforce documented request statuses exactly: `REQUESTED`, `APPROVED`, `REJECTED`, `SCHEDULED`, `COLLECTED`, `AWAITING_PAYMENT`, `PAID`, `COMPLETED`, `CANCELLED`; payment statuses are separate: `UNPAID`, `PENDING`, `PAID`, `FAILED`. Unknown transitions remain **TBD** (FR-045–FR-047).
- Calculate estimated/final fee on the backend using the saved category prices; final formula is `Sum of (Actual Weight × Saved Price per KG)` (FR-022–FR-023, FR-033; BR-020–BR-021, BR-033–BR-036).
- Do not allow request deletion when collection or payment records exist; apply category/operator/service-area deletion restrictions (FR-038–FR-044; BR-010, BR-013, BR-016).
- Validate recycling quantities against actual collected quantity per category and restrict processing to `PENDING` and `PROCESSED`; only permit completion after all selected categories have been processed (FR-034–FR-035, FR-053–FR-055).

## 7. Payment callback and verification flow

1. An owning Customer requests payment for a request whose final fee is ready; the backend reads the saved final fee and creates a session with the one selected gateway.
2. The Customer is redirected to the gateway. A browser return is informational only and is not authoritative.
3. The selected provider sends/permits a callback or verification response to the backend. The backend validates provider authenticity and verifies transaction status/details using the provider's server-side mechanism.
4. The backend applies duplicate-processing protection. Only verified success updates payment status and request status to `PAID` and saves the transaction record; failure/cancellation does not mark the request paid. Customer retry is supported for failed/cancelled attempts.
5. Report the outcome through the documented payment result/history capability and relevant in-app notification where applicable.

Provider-specific signature/authentication scheme, callback URL format, amount/currency comparison, callback retry semantics, and timeout/ambiguous-result recovery are **TBD** pending provider selection (FR-048–FR-052; ADR-006).

## 8. Security and rate-limiting considerations

- HTTPS is required for API and callback transport; do not log bearer tokens, provider secrets, passwords, or payment authentication data.
- Verify the live Better Auth session before protected backend work, bypassing any cookie cache for authoritative checks. Invalid, expired, and revoked sessions are rejected; never trust identity or role supplied in request data (NFR-001; ADR-005).
- Enforce RBAC and ownership in the backend independently of frontend route guards.
- Validate and constrain uploads server-side; provider/upload authorization flow and specific format/size limits are **TBD** (FR-067; NFR-016, NFR-021–NFR-023; ADR-008).
- Protect payment session and callback flows with provider verification and idempotent duplicate handling. Do not accept payment truth or fee amounts from the client (FR-033, FR-049–FR-051; NFR-005, NFR-010).
- Rate limiting is a recommended operational safeguard, particularly for login, registration, chatbot, payment-session creation, and callbacks. The assignment does not define limits, policy, or throttling responses; configuration is **TBD**, not a new numeric requirement.
- Apply request-size limits and safe error handling as implementation safeguards; specific values are **TBD**.

## 9. Unresolved API decisions

1. Production deployment of the accepted Better Auth integration: HTTPS origins, secret management, and API access to the shared MongoDB auth database (ADR-005).
2. Whether `/api/v1` is adopted, exact success/error envelope, naming/date conventions, pagination mechanism and page-size bounds.
3. Final resource path identifiers, role-specific profile/image operations, and initial Admin setup flow.
4. Final payment provider (exactly SSLCommerz or Stripe), provider callback contract, transaction identity/idempotency, currency/amount validation, and timeout/recovery outcomes (ADR-006).
5. Final-fee confirmation actor/event and exact endpoint; definition of “collection starts”; Admin cancellation and other unspecified request transitions.
6. Exact advanced search/filter/sort/pagination coverage for Admin and Operator pages.
7. Notification read/unread endpoint behavior, chatbot context/retention/limits, upload flow and constraints, dashboard report filters/periods, and rate-limiting values.
8. Whether a recycling-center directory needs any API. Assignment makes center selection optional/applicable where appropriate and does not require external center integration.

This plan is a proposed contract for review, not an approved API specification and not implementation code.
