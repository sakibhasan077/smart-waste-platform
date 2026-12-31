# Database Architecture & Entity Relationship Design

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed logical data design; not an accepted schema or implementation specification.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Related requirements:** [BUSINESS-REQUIREMENTS.md](../01-requirements/BUSINESS-REQUIREMENTS.md), [FUNCTIONAL-REQUIREMENTS.md](../01-requirements/FUNCTIONAL-REQUIREMENTS.md), [NON-FUNCTIONAL-REQUIREMENTS.md](../01-requirements/NON-FUNCTIONAL-REQUIREMENTS.md), [BUSINESS-RULES.md](../01-requirements/BUSINESS-RULES.md), [USE-CASE-SPECIFICATION.md](../01-requirements/USE-CASE-SPECIFICATION.md), [REQUIREMENTS-GAP-ANALYSIS.md](../01-requirements/REQUIREMENTS-GAP-ANALYSIS.md), [SYSTEM-ARCHITECTURE.md](../02-system-architecture/SYSTEM-ARCHITECTURE.md), [ARCHITECTURE-DECISION-RECORDS.md](../10-decisions/ARCHITECTURE-DECISION-RECORDS.md).

The requirements readiness assessment remains **Not Ready**. MongoDB is required by the assignment and Mongoose is the proposed data-access technology, but no collection layout or field-level schema has been approved. The field names and references below are a proposed logical model derived from documented behaviors. Items marked **TBD** need confirmation; this document does not settle business-rule gaps or constitute Mongoose schemas.

## 1. Design objectives and principles

- Support the documented customer request, operator collection, verified payment, recycling, administration, dashboard, and notification workflows.
- Keep request-level facts and price/category snapshots together so later edits to catalog data do not rewrite history.
- Keep payment transactions independently addressable for gateway verification, retries, and duplicate prevention.
- Embed data that is created, read, and retained as part of one collection request (request items, schedule/collection details, assignment history, and per-category recycling details); use references for independently managed or independently queried entities.
- Enforce identity, role, resource ownership, assignment, and business validation in the trusted backend. Database references do not replace authorization.
- Never accept a browser-supplied calculated fee as authoritative. The backend calculates from actual weight and the request's saved unit price.
- Avoid adding collections for service catalog, audit events, chat transcripts, or other features not required by the reviewed sources.

## 2. Proposed collections and modeling choices

“Assignment-backed” means the information/capability is explicitly required by the PDF. Field names and BSON types are illustrative proposals. `ObjectId`, `Date`, `Decimal128`, `Boolean`, and `String` below are MongoDB type suggestions, not final schema commitments. Monetary representation, numeric precision, and timestamp policy are **TBD**.

### 2.1 `users` — assignment-backed

**Purpose:** Platform user/profile information for the three registered roles and role-scoped access. Better Auth also requires MongoDB user information; whether this is one shared collection or Better Auth-owned collections plus an application profile reference is **TBD** (ADR-005).

| Proposed field | Type | Required? | Basis / validation |
|---|---|---|---|
| `_id` | ObjectId | Required | MongoDB document identity; proposed technical field. |
| `name` | String | Required for registered accounts | Full Name is collected for Customer registration and Operator creation. |
| `email` | String | Required | Customer registration and Operator creation; unique email explicitly required for public registration. Case normalization/uniqueness scope is **TBD**. |
| `phone` | String | Required for Customer/Operator | Phone Number is collected; format/verification rules are **TBD**. |
| `role` | String/enum | Required | Exactly `Admin`, `Operator`, or `Customer`; public registration creates Customer only, and users cannot change their own role. |
| `active` | Boolean | Required for Operator lifecycle; proposed generally | Admin can activate/deactivate Operators. Whether the same flag applies to all user roles is **TBD**. |
| `profileImage` | String (URL/provider reference) | Optional | Customer and Operator profile images are optional. Cloudinary/provider identifier format is **TBD**. |
| Auth-provider identity/credential fields | Provider-defined | TBD | Better Auth owns authentication behavior; password storage, Google identity, adapter collections, and ownership boundary must follow the selected Better Auth arrangement, not a parallel guessed credential model. |

**Relationships:** one user (Customer) may own many requests and notifications; one Operator may be assigned to many requests over time. Admin is represented by the `role`, not a separate collection. Do not store plaintext passwords or payment credentials here.

### 2.2 `wasteCategories` — assignment-backed

**Purpose:** Admin-managed category catalog and public collection-service display. The assignment explicitly says not to create a separate service-management system.

| Proposed field | Type | Required? | Basis / validation |
|---|---|---|---|
| `_id` | ObjectId | Required | Proposed document identity. |
| `name` | String | Required | Category name; format/uniqueness **TBD**. |
| `description` | String | Required | Required for category creation; length **TBD**. |
| `image` | String (URL/provider reference) | Required | Category creation uploads JPEG, PNG, or WebP to ImgBB; maximum size is 5 MB. |
| `pricePerKg` | Number | Required | Category creation requires a finite positive number; currency and precision remain **TBD**. |
| `isActive` | Boolean | Required | Defaults to `true` on category creation; only active categories are offered for new requests. |
| `acceptedExamples` | String or string list | TBD/optional | Public category page asks for examples of accepted waste; exact management/source requirements are unresolved. |

**Relationships:** referenced by request items for current-catalog identity, while request items retain the category name and price snapshot. Deactivate rather than delete after category use (BR-013, BR-058). Existing request details must not depend on the mutable catalog document.

Category creation currently persists only the fields above that are in scope for the POST endpoint; it does not write `acceptedExamples`.

### 2.3 `serviceAreas` — assignment-backed

**Purpose:** Admin-managed areas from which Customers may request collection.

| Proposed field | Type | Required? | Basis / validation |
|---|---|---|---|
| `_id` | ObjectId | Required | Proposed document identity. |
| `name` | String | Required | Area name. |
| `cityOrDistrict` | String | Required | City or district. |
| `description` | String | Required | Short description. |
| `active` | Boolean | Required | Active/inactive; new requests must select an active area. |

**Relationships:** a request refers to the selected area and should retain a name/city snapshot to preserve the address context if the area record later changes. Whether deletion of a referenced area is permitted and exact snapshot behavior are **TBD** (BR-016–BR-017, BR-060).

### 2.4 `collectionRequests` — assignment-backed; request subdocuments embedded

**Purpose:** Authoritative request lifecycle, pickup details, collected quantities, fee calculation inputs/output, and processing state. Embedded request items are preferred because the assignment reads/updates them as a unit with their parent request and requires historical category/pricing data to survive catalog changes.

| Proposed field | Type | Required? | Basis / validation |
|---|---|---|---|
| `_id` | ObjectId | Required | Proposed document identity. |
| `requestNumber` | String | Required | System-generated unique request number. Format is **TBD**. |
| `customerId` | ObjectId ref `users` | Required | Customer ownership and own-record scoping. |
| `customerSnapshot` | Embedded object | Required content; exact fields TBD | Assignment says save Customer information. Proposed snapshot avoids changing historic request context if profile changes; whether to store any/all name/email/phone is **TBD**. |
| `serviceAreaId` | ObjectId ref `serviceAreas` | Required | Selected active service area. |
| `serviceAreaSnapshot` | Embedded object | Proposed | Preserve area name/city/district used at request time; exact snapshot policy **TBD**. |
| `pickupAddress` | String | Required | Pickup address. |
| `cityOrArea` | String | Required | Pickup city or area. Relationship to selected service area label is **TBD**. |
| `preferredPickupDate` | Date | Required | Customer-preferred date. Time zone and date-only representation **TBD**. |
| `preferredTimeSlot` | String | Required | Preferred time slot; allowed values **TBD**. |
| `additionalInstructions` | String | Optional | Explicitly optional. |
| `items[]` | Embedded documents | At least one category implied | One selected category per item; estimated and actual values and saved catalog snapshot remain together. |
| `operatorId` | ObjectId ref `users` | Required by approval/assignment; otherwise absent | Current assigned active Operator. Assignment occurs with Admin approval; reassignment history treatment below. |
| `assignmentHistory[]` | Embedded documents | Proposed/optional | Candidate snapshots of Operator, assigning Admin, and assignment time to preserve reassignment history; assignment does not require an audit trail, so inclusion/retention is **TBD**. Current assignment must remain unambiguous. |
| `confirmedPickupDate`, `confirmedTimeSlot` | Date, String | Required after scheduling | Operator-confirmed schedule; time-zone and slot vocabulary **TBD**. |
| `collectionDate` | Date | Required after collection | Operator records collection date. |
| `collectionProofImage` | String (URL/provider reference) | Optional | Optional collection proof image. Provider reference/retention **TBD**. |
| `collectionNotes` | String | Optional | Optional collection notes. |
| `estimatedFee` | Decimal128 (proposed) | Required after estimate | Derived server-side from current unit prices and estimated weights; never trusted from client. Currency/rounding **TBD**. |
| `finalFee` | Decimal128 (proposed) | Required after actual-weight calculation | Backend-derived from actual item weights × saved prices; never trusted from client. Currency/rounding/confirmation event **TBD**. |
| `requestStatus` | String/enum | Required | Only named request statuses from BR-051; no additional values. Transition details retain documented TBDs. |
| `paymentStatus` | String/enum | Required | Only `UNPAID`, `PENDING`, `PAID`, `FAILED`; separate from request status. |
| `createdAt`, `updatedAt` | Date | Proposed | Useful operational timestamps; not explicitly specified as fields. Timestamp policy is **TBD**. |

**Embedded `items[]` proposal:** `categoryId` (ObjectId reference), `categoryNameSnapshot` (String), `pricePerKgSnapshot` (Decimal128), `estimatedWeightKg` (number), optional `description` (String), optional `wasteImage` (provider reference), `actualWeightKg` (number, absent until collection), and optional `recycling` subdocument. Category name and saved unit price are explicitly required to persist for the request; copying the name as well as the price is a historical-data recommendation. Estimated/actual weight precision and range are **TBD**.

**Embedded `items[].recycling` proposal:** `recyclableWeightKg`, `nonRecyclableWeightKg`, optional `recyclingCenterId` reference, optional `processingNotes`, and `processingStatus` limited to `PENDING` or `PROCESSED`. The required reconciliation is exact as stated: recyclable weight + non-recyclable weight = actual collected weight. No tolerance/rounding exception is assumed. Field presence/timing and processing transition are **TBD** (BR-045–BR-050).

**Relationships:** many requests to one Customer; many requests may refer to one Operator over time; many request items may refer to category catalog records. The category/price snapshots preserve the transaction context independently from current catalog values. Recycling is embedded under each request item because its data is per-request/per-category and the lifecycle/completion gate is request-scoped. Request status and payment status are distinct fields.

**Current backend implementation:** the existing Mongoose model is authoritative over the illustrative proposal above. Better Auth user IDs (`customerId`, `operatorId`, assignment event IDs and rejection actor ID) are strings; `serviceAreaId` and category IDs are also stored as strings. `operatorId` defaults to `null`; `assignmentHistory[]` is append-only and stores `action`, `previousOperatorId`, `operatorId`, `changedBy`, `reason`, and `createdAt`. `rejection` is nullable (`reason`, `rejectedBy`, `rejectedAt`), and `collectionStartedAt` is nullable. Request deletion remains unavailable. The API does not currently define separate Collection or Payment record models; `paymentStatus` remains a request field.

### 2.5 `payments` — assignment-backed

**Purpose:** Independently retain gateway attempts/transaction records, including retries, with server verification and duplicate safeguards. A separate collection is preferred over one payment embedded in the request because the assignment permits retry after failed/cancelled payment and requires transaction records and payment history.

| Proposed field | Type | Required? | Basis / validation |
|---|---|---|---|
| `_id` | ObjectId | Required | Proposed document identity. |
| `requestId` | ObjectId ref `collectionRequests` | Required | Associates payment attempt with one request. |
| `customerId` | ObjectId ref `users` | Required | Customer payment-history ownership; assignment requires Customer-specific payment records. |
| `transactionId` | String | Required when gateway provides/creates it | Transaction ID is displayed; uniqueness/idempotency scope and pre-verification identifier semantics **TBD**. |
| `amount` | Decimal128 (proposed) | Required | Payment amount; must correspond to server-calculated final fee, not client-provided amount. Currency/precision **TBD**. |
| `paymentMethod` | String | Required for display after known | Payment method shown; exact gateway value vocabulary **TBD**. |
| `paymentDate` | Date | Required on completed transaction; otherwise TBD | Payment date shown; event definition and timezone **TBD**. |
| `status` | String/enum | Required | Candidate mapping to payment status values; assignment status belongs to request/payment summary, while attempt outcome mapping is unresolved. Do not invent attempt-specific statuses. |
| `gatewayReference` / verification evidence | Provider-defined string/object | TBD | Needed only to perform/record server-side verification; provider-specific fields depend on the selected gateway. Do not retain sensitive authentication data. |
| `createdAt`, `updatedAt` | Date | Proposed | Operational timestamps; not explicit requirements. |

One request may have multiple failed/cancelled attempts, but **no more than one successful payment**; repeated processing of one gateway transaction must be idempotently prevented (BR-037–BR-044). Exact cancellation, timeout, refund, `PENDING`, and attempt-status mapping remain **TBD**. Do not store card numbers, security codes, or gateway secrets.

**Current backend implementation:** no Payment model or payment-attempt collection exists yet; this section remains a planned design, not a description of persisted API records.

### 2.6 `notifications` — assignment-backed

**Purpose:** Persist basic in-app notifications retrievable by ordinary fetching and associated with the correct user.

| Proposed field | Type | Required? | Basis / validation |
|---|---|---|---|
| `_id` | ObjectId | Required | Proposed document identity. |
| `userId` | ObjectId ref `users` | Required | Correct recipient association. |
| `eventType` | String | Proposed | Lifecycle event category; exact enum is not specified. |
| `message` | String | Required content | In-app notification content; exact templates are not specified. |
| `requestId` | ObjectId ref `collectionRequests` | Optional/proposed | Link to relevant request where applicable; not every event linkage is specified. |
| `createdAt` | Date | Proposed | Timestamp useful for retrieval/order; not explicit. |
| `readAt` | Date/null | TBD/optional | Read/unread semantics and retention are unresolved (BR-064); do not require it absent approval. |

Store only the notification data needed for the in-app experience. Recipient mapping is partly unresolved (BR-063); notification writes must use the documented event-recipient rules and leave unspecified recipients TBD.

**Current backend implementation:** notifications use `recipientId` (string), `type`, `title`, `message`, `requestId`, `isRead`, `eventKey`, and `createdAt`, with a unique `{ recipientId, eventKey }` index. Approval/rejection/reassignment notification intents are embedded in the CollectionRequest outbox so request mutation and intent are atomic on one document. Each event records attempts, retry eligibility, and an expiring claim; delivery to `notifications` is idempotent and runs from a bounded periodic server worker, with the Admin endpoint as a fallback. Only in-app persistence is provided; email, SMS, and push are not sent.

**Operator lifecycle coordination:** `operatorLifecycle` stores status, a per-acquisition token, monotonic fencing counter, and lease expiration. Lease takeover uses one atomic conditional update and is allowed only when the lease has expired. Every protected CollectionRequest mutation and lifecycle status change runs in a MongoDB transaction that verifies and renews the current token/fence/lease in the same transaction. The Better Auth ban is a separate, idempotent monotonic operation and is issued only after a fresh lock-ownership renewal; the surrounding `DEACTIVATING` lifecycle blocks new assignments and the next deactivation retry reconciles partial completion. This transaction requirement is intentional: a standalone MongoDB deployment cannot safely fence a stale process across the separate lifecycle and request documents; such writes fail with `503 OPERATOR_LIFECYCLE_TRANSACTIONS_REQUIRED`. Configure a replica set or sharded cluster before enabling these operations.

**Lock recovery procedure:** New expired leases are taken over automatically by the next lifecycle operation; never clear a live lease manually. If an old record has a lock token but no lease expiration (created before lease support), drain and stop every API instance first, verify no old operation can still run, inspect the Operator status and all assigned request histories/statuses, then reconcile any `DEACTIVATING` operation by retrying the Admin deactivation after clearing only that specific legacy lock's `lockToken`, `lockStartedAt`, and `lockExpiresAt` fields while preserving `status` and `lockFence`. If those checks cannot establish a safe state, keep the lock and escalate rather than forcing takeover.

### 2.7 `recyclingCenters` — conditional directory

**Purpose:** Resolve the assignment's optional selection of an **active** recycling center where applicable. The assignment explicitly says no external recycling-center integration is required. A local directory is proposed only if center selection is implemented; administration/management requirements for this directory are not stated.

| Proposed field | Type | Required? | Basis / validation |
|---|---|---|---|
| `_id` | ObjectId | Required if collection is adopted | Proposed identity. |
| `name` | String | TBD | No required center fields or source/creation process are defined. |
| `active` | Boolean | Required if selectable | A selected center must be active. |
| other details | TBD | TBD | Do not invent address, contact, ownership, or integration data. |

This is the only conditional collection. Confirm whether centers are a platform-managed directory, preconfigured reference data, or merely a conceptual optional value before adopting it. If there is no selectable center directory, omit the collection and do not manufacture center records.

## 3. Relationships and embedding rationale

```mermaid
erDiagram
    USERS ||--o{ COLLECTION_REQUESTS : customer_owns
    USERS o|--o{ COLLECTION_REQUESTS : operator_assigned
    SERVICE_AREAS ||--o{ COLLECTION_REQUESTS : selected_for
    COLLECTION_REQUESTS ||--|{ REQUEST_ITEMS : embeds
    WASTE_CATEGORIES o|--o{ REQUEST_ITEMS : catalog_source
    COLLECTION_REQUESTS ||--o{ PAYMENTS : has_attempts
    USERS ||--o{ PAYMENTS : customer_history
    REQUEST_ITEMS ||--o| RECYCLING_DETAILS : embeds
    RECYCLING_CENTERS o|--o{ RECYCLING_DETAILS : optional_center
    USERS ||--o{ NOTIFICATIONS : recipient
    COLLECTION_REQUESTS o|--o{ NOTIFICATIONS : related_request
```

`REQUEST_ITEMS` and `RECYCLING_DETAILS` in the diagram are logical embedded subdocuments, **not separate MongoDB collections**. `OPERATOR_ASSIGNMENTS` is also not a separate collection in this proposal: the current Operator reference belongs on the request, with an optional embedded assignment history if the project owner wants reassignment history. Payments and notifications are separate because they have independent attempt/recipient history and retrieval needs. No separate Services or RecyclingOperations collection is proposed.

## 4. Indexes (proposed)

Index choices are recommendations for documented lookup/uniqueness needs. Validate query patterns and data volume before implementation; no performance targets or production-scale assumptions are made.

| Collection | Proposed index | Reason |
|---|---|---|
| `users` | Unique normalized `email` | Public registration explicitly requires unique email. Normalization policy is **TBD**; ensure compatibility with Better Auth ownership. |
| `users` | `{ role: 1, active: 1 }` | Admin role/Operator management and active-Operator selection. Whether all user roles use `active` is **TBD**. |
| `wasteCategories` | `{ active: 1 }` | Public pages and new requests display/select active categories. |
| `serviceAreas` | `{ active: 1 }` | New requests must select active service areas. |
| `collectionRequests` | Unique `{ requestNumber: 1 }` | Enforce unique generated request number. |
| `collectionRequests` | `{ customerId: 1, createdAt: -1 }` | Customer's own request list/history and recent dashboard. |
| `collectionRequests` | `{ operatorId: 1, requestStatus: 1 }` | Operator's assigned-request views and lifecycle work queue. |
| `collectionRequests` | `{ requestStatus: 1, paymentStatus: 1 }` | Admin filtering by request/payment status. |
| `collectionRequests` | `{ serviceAreaId: 1 }` | Area-wise views/aggregation; validate reporting query needs. |
| `payments` | Unique `{ transactionId: 1 }` where present | Prevent duplicate transaction processing, subject to provider-specific identifier semantics. |
| `payments` | `{ requestId: 1, status: 1 }` | Check attempts/successes for a request and enforce one successful payment at application level or with a suitable supported constraint. Exact status mapping is **TBD**. |
| `payments` | `{ customerId: 1, paymentDate: -1 }` | Customer payment history. |
| `notifications` | `{ userId: 1, createdAt: -1 }` | Retrieve notifications for the associated user in recent-first order. |
| `recyclingCenters` | `{ active: 1 }` | Select only active centers if the conditional directory is adopted. |

Unique/partial index semantics, collation, timestamps and whether MongoDB deployment supports any chosen constraint behavior must be confirmed. An index is not a substitute for authorization or idempotent workflow logic.

## 5. Data integrity and consistency rules

1. Public registration creates only `Customer`; role assignment is controlled by authorized server operations. Admin alone creates Operators. Enforce role and ownership rules on every protected operation (BR-001–BR-008, BR-056).
2. Request creation stores a unique request number, Customer/area context, selected category identifiers and snapshots, estimated weights, saved unit prices, pickup details, `REQUESTED`, and `UNPAID` (BR-018–BR-021).
3. The backend calculates estimated and final amounts. The final amount is `Sum(actualWeight × savedPricePerKg)`; never trust a calculated client amount. Price/currency precision, rounding and confirmation trigger remain **TBD** (BR-033–BR-036).
4. Preserve the separate request and payment status fields and the exact allowed values. Do not add database enum values to encode unresolved transitions (BR-051–BR-055).
5. Only server-verified gateway success may produce `PAID`; ensure transaction processing is idempotent and one request cannot have multiple successful payment records. Coordinate the payment record and request status update so partial persistence cannot falsely report payment success (BR-037–BR-044). Exact transactional mechanism depends on deployment and remains **TBD**.
6. Recycling quantities must satisfy `recyclableWeight + nonRecyclableWeight = actualCollectedWeight` for each category. Completion is gated on all categories being processed; the precise state-change event remains **TBD** (BR-045–BR-050).
7. Deactivate used categories rather than delete; historical requests retain saved category information. Do not cascade-delete collection/payment history when a user, category, area, or Operator changes (BR-010, BR-013, BR-016, BR-057–BR-060). Customer/account and service-area retention policy requires clarification.
8. Validate required fields, allowed active catalog references, numeric values and upload constraints on the backend. Unspecified numeric bounds, precision, zero-weight behavior, image type/size, and `null` versus absent semantics remain **TBD** (GAP-09).

## 6. Historical data and price snapshots

- At request submission, copy the applicable `pricePerKg` into each embedded request item as `pricePerKgSnapshot`; do not calculate a historical request from the mutable catalog price. The assignment explicitly requires saving applicable unit prices and calculating the final fee using the saved price.
- Preserve enough category identity/content on each item (at minimum the stable `categoryId` and saved price; a name snapshot is recommended) so deactivation, edits, or deletion of an unused category do not erase the request's historical view. Snapshot field scope is **TBD** beyond the explicit saved category information requirement.
- Preserve estimated weight separately from actual collected weight; actual weight is recorded by the Operator after collection.
- Keep transaction attempts as separate payment records, linked to request and Customer. Do not overwrite a failed/cancelled attempt with a later attempt. The exact cancellation/status mapping is **TBD**.
- Keep service-area/customer snapshots only to the extent approved by the project owner; they are proposed history-preservation measures, not explicit assignment field mandates.
- No retention period, archival strategy, or legal deletion policy is specified. Define these before production use; do not silently purge operational/financial records.

## 7. Sensitive data and protection considerations

- Authentication credentials, password hashes, Better Auth tokens/session material, JWT signing/verification material, and provider secrets are sensitive. Keep credentials under Better Auth's supported secure handling; never store plaintext passwords or expose secrets in application documents/logs.
- User email, phone, profile image references, pickup address, Customer identity snapshots, and collection instructions are personal data. Restrict access by role and resource ownership and avoid unnecessary duplication of personal data.
- Payment amounts and provider transaction references are sensitive operational/financial data. Use the gateway for payment credential capture; do not store card PAN/CVV or other payment authentication credentials. Exact compliance, retention and redaction requirements are **TBD**.
- Uploaded image references can expose personal or location information. Enforce the documented optionality and category-image requirement, validate uploads server-side, restrict access where applicable, and confirm retention/deletion behavior and provider upload security (NFR-021–NFR-023; ADR-008).
- Encrypt transport and use the deployment/database provider's supported access controls and encryption capabilities as applicable; exact environment, key management, backups, retention, and privacy jurisdiction are **TBD**, not specified by the assignment.

## 8. Unresolved database decisions

1. **Better Auth data boundary:** Which collections/fields are Better Auth-owned, how MongoDB adapter data coexists with application profiles, and which identifier links them (ADR-005).
2. **Exact field contracts:** Name/email normalization, phone validation, category description/example requirements, area snapshot and deletion behavior, request-number format, date/time-zone representation, and timestamps.
3. **Numeric and money policy:** BSON representation, currency, decimal precision, rounding, nonnegative bounds, zero-weight validity, tolerance for the exact recycling equality, and fee confirmation trigger (BR-032, BR-035–BR-036; GAP-03/GAP-09).
4. **Request lifecycle edge cases:** Admin cancellation/cutoff, rejection/reassignment boundaries, `PENDING` and payment cancellation/timeout mapping, refund scope, retry recovery, and processing transition events (BR-023–BR-027, BR-043–BR-055; GAP-01–GAP-04).
5. **Payment records:** Gateway choice (SSLCommerz or Stripe), provider transaction/reference fields, uniqueness scope, status mapping and reconciliation rules (ADR-006; GAP-02).
6. **Recycling centers:** Whether a local directory is needed, who supplies/manages it, required center fields, and whether a center reference must remain after deactivation. No external center integration is required.
7. **Deletion and retention:** Policy for user/service-area deletion, transaction/notification retention, image retention, backups, and any privacy/compliance obligations (BR-060; GAP-09).
8. **Conditional denormalization:** Confirm whether `customerSnapshot`, `serviceAreaSnapshot`, and `assignmentHistory` are needed, and the minimal data/retention scope; these are proposed history-preservation techniques, not newly asserted requirements.

This design is for review only. It does not create or approve implementation schemas, migrations, models, seed data, or API contracts.
