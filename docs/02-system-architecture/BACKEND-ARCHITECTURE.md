# Backend Architecture & Module Planning

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed logical architecture; not an implementation specification.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting documents:** [Business Rules](../01-requirements/BUSINESS-RULES.md), [API Architecture](../04-api/API-ARCHITECTURE.md), [Database Architecture](../03-database/DATABASE-ARCHITECTURE.md), [System Architecture](./SYSTEM-ARCHITECTURE.md), [Frontend Architecture](./FRONTEND-ARCHITECTURE.md), [Architecture Decision Records](../10-decisions/ARCHITECTURE-DECISION-RECORDS.md)

## 1. Backend Architecture Overview

The proposed backend is a modular Node.js and Express.js application written in TypeScript. It exposes the documented REST API, enforces identity, role, ownership and business rules, coordinates Mongoose persistence, and provides controlled adapters to payment, image-hosting, and AI providers. A modular monolith is recommended for assignment-scale delivery: modules have explicit responsibilities while sharing one deployment/runtime and MongoDB connection. This avoids distributed-service complexity without preventing later extraction.

This is a proposed organization, not an accepted deployment or code structure. Business-critical decisions—especially fees, status transitions, payment verification, ownership, assignment conflicts, and recycling reconciliation—must be enforced on the server. The browser is not a trusted source for roles, prices, final fees, payment outcome, or other protected state.

## 2. Express.js and TypeScript Application Structure

The HTTP application should be a thin composition layer: initialize configuration and dependencies, install cross-cutting middleware, mount versioned API routers, and centralize errors. Routes map HTTP methods and paths to middleware/controller chains; controllers translate HTTP input/output; services implement use cases and business rules; repositories isolate Mongoose queries; provider adapters isolate external services.

Keep the API version convention aligned with the API architecture (proposed `/api/v1`). Avoid putting business logic in routes/controllers or allowing provider-specific payloads to become internal domain contracts. Do not create extra microservices, queues, caches, or event infrastructure unless documented requirements later justify them.

## 3. Proposed Backend Folder Structure

Illustrative only; do not create these folders as part of this design task.

```text
backend/
├── src/
│   ├── app.ts                 # Express configuration and middleware composition
│   ├── server.ts              # Process startup and graceful shutdown
│   ├── config/                # Environment parsing, database and provider settings
│   ├── middleware/            # Authentication, RBAC, ownership, validation, errors, request context
│   ├── shared/                # Common types, errors, pagination, logging and utilities
│   ├── integrations/
│   │   ├── auth/              # Better Auth live-session verification boundary
│   │   ├── payments/          # Gateway-neutral contract and selected gateway adapter
│   │   ├── cloudinary/        # Image hosting adapter
│   │   └── ai/                # Gemini/selected AI provider adapter
│   ├── modules/
│   │   ├── auth-users/
│   │   ├── waste-categories/
│   │   ├── service-areas/
│   │   ├── collection-requests/
│   │   ├── operator-assignments/
│   │   ├── waste-collection/
│   │   ├── payments/
│   │   ├── recycling/
│   │   ├── notifications/
│   │   ├── dashboards-reports/
│   │   └── ai-chatbot/
│   └── routes/                # API version/root router and health route, if required
└── tests/                     # Unit, integration and API-level tests
```

Each feature module may contain `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, request/response validation and module-specific types. This is a convention, not a required file layout. Mongoose models belong with the persistence implementation for their owning module; this document does not specify schemas.

## 4. Module Boundaries and Responsibilities

| Module | Responsibility and boundary |
| --- | --- |
| Authentication and Users | Consume verified identity from the chosen Better Auth arrangement; maintain application role/profile and account-management operations as agreed. Public registration creates Customers only; Admin creates Operators. Never implement a competing password/session authority in Express. |
| Waste Categories | Admin category CRUD/activation and public active-category reads. Preserve category snapshots and prices already captured by requests; prevent deletion where existing-use rules require deactivation. |
| Service Areas | Admin area management and active-area lookup for request eligibility. |
| Collection Requests | Customer request creation, request-number generation, estimate from current server-side prices, request ownership, status/lifecycle orchestration, cancellation eligibility, and request read/search operations. |
| Operator Assignments | Admin approval with active Operator selection, assignment and pre-collection reassignment. Enforce one unambiguous current assignment and prevent conflicting updates under concurrent requests. |
| Waste Collection | Assigned Operator schedule confirmation, actual collected weights, collection date/notes/proof reference, and backend final-fee calculation using saved per-category prices. Operator cannot supply an authoritative final fee or price. |
| Payments | Create gateway sessions, record payment attempts, process callbacks/return flows, verify transaction with gateway server-to-server, and apply payment/request status changes idempotently. Provider choice is TBD. |
| Recycling | After verified payment, record per-category recyclable/non-recyclable weights, processing status and applicable center/notes; validate reconciliation against collected weight and enforce completion only when all selected categories are processed. |
| Notifications | Persist and list in-app notifications for the correct recipient and documented lifecycle events. Ordinary API retrieval is sufficient; WebSockets are not required. |
| Dashboard and Reports | Return role-scoped summaries and aggregations from actual database records, including the assignment’s collection, revenue, area, category, status and recycling statistics. Do not fabricate or expose cross-customer/operator data. |
| AI Chatbot | Provide the dedicated assistant operation for general waste/recycling and platform guidance through a provider adapter. Keep credentials server-side, handle provider errors, and do not present model output as authoritative user, payment, or platform-record data. |

Cross-module writes should be coordinated by the relevant use-case service (for example, payment verification updates payment and request state and creates a notification). Avoid circular imports; share stable contracts through narrow interfaces rather than calling another module’s repository directly.

## 5. Layer Responsibilities

- **Routes:** Declare method/path and compose authentication, role, ownership, validation, and controller middleware. No business rules or database writes.
- **Controllers:** Read validated request data and authenticated principal; call one use-case service; map the result to the API response contract. Do not trust role/identity fields supplied in body or query.
- **Services:** Enforce business rules and coordinate repositories/integrations. This is the authoritative layer for fees, allowed transitions, assignment eligibility, payment application, and recycling checks.
- **Repositories:** Encapsulate Mongoose reads/writes and query construction. Apply ownership predicates in sensitive lookups as defense-in-depth, while authorization policy remains explicit in services/middleware.
- **Middleware:** Establish request context; verify the Bearer session through Better Auth; authorize role; validate input; apply request-size/rate limits and security headers; normalize errors and log request correlation data. Middleware must not infer authorization from client-provided identifiers.

## 6. Validation and Error Handling

Validate request parameters, query strings, and bodies at the HTTP boundary with schemas consistent with the API contract. The assignment requires frontend and backend validation; optional validation-library choices are not finalized. Reject malformed or unsupported input before mutation, and repeat business-critical validation in services because boundary validation alone cannot protect state transitions or concurrent writes. Never accept a client-calculated fee or client-declared successful payment as authoritative.

Use a centralized error handler and a consistent API error shape as defined by the API architecture. Map validation, authentication, authorization/ownership, missing resource, conflict/state-transition, provider, persistence, and unexpected failures to appropriate non-sensitive responses. Do not return stack traces, secrets, raw provider credentials, or internal database details. Preserve the original cause in protected server logs with a correlation/request identifier. Exact error codes and status mapping follow the API contract; unspecified cases remain TBD.

## 7. Better Auth Live Session Verification

Next.js owns Better Auth endpoints and session issuance. Express creates a non-endpoint Better Auth instance using the same secret, canonical auth URL, MongoDB connection/database, server-managed role field, and official Bearer plugin. The API does not mount a Better Auth HTTP handler.

1. The Next.js server obtains the current Better Auth session token and forwards it as `Authorization: Bearer <token>` to Express. Keep this credential server-side where possible; never put it in local storage or logs.
2. Express requires the Bearer scheme and calls `auth.api.getSession({ headers, query: { disableCookieCache: true } })`. It passes only the Authorization header so a cookie cannot substitute for the required Bearer credential.
3. Better Auth resolves the live session and user through its MongoDB adapter. Express never decodes the token or queries Better Auth collections directly. Missing, malformed, invalid, expired, or revoked sessions fail closed.
4. The request principal is built only from the returned session. Enforce the canonical roles `admin`, `operator`, and `customer`; reject absent or unknown roles. Role and ownership guards remain backend responsibilities.
5. The current user configuration does not define a blocked-account field; do not assume one. Changes to the Better Auth user schema must be deliberate and shared by both instances.

Use the exact same `BETTER_AUTH_SECRET`, auth base URL, and MongoDB database configuration in both server runtimes. Session verification uses the shared database, so revocation is observed on the next request. Do not configure JWT/JWKS verification for this integration.

## 8. RBAC and Resource Ownership

Apply least-privilege authorization at each protected operation, with the three authenticated roles Admin, Operator, and Customer. Guest is public/unauthenticated, not a persisted role. Role middleware handles broad capability; services enforce operation-specific preconditions. Ownership must be checked on the requested resource, not only on route visibility:

- Customers may access only their own requests, payment records, profile, and notifications.
- Operators may read/change only requests currently assigned to them and only through permitted lifecycle operations.
- Admin-only management/reporting functions require Admin authorization.
- A request ID, user ID, Operator ID, category ID, or area ID supplied by the client never establishes permission by itself.
- Admin-created Operators and assignment to active Operators follow the documented business rules. Reassignment is allowed only before collection starts; the precise boundary is documented as TBD in requirements.

Return a consistent not-found/forbidden policy that does not leak whether another user’s resource exists; exact outward behavior is TBD in the API contract.

## 9. Database Access, Transactions, and Concurrency

Use Mongoose repositories against MongoDB as the proposed persistence boundary. Preserve the logical database design’s embedded request history/pricing snapshots, separate transaction records, and references to independently managed users/categories/areas as applicable; the database document remains proposed and does not finalize field or schema choices.

MongoDB transaction availability depends on deployment topology and is **TBD**. Do not assume a standalone MongoDB deployment supports multi-document transactions. Prefer atomic conditional updates for single-document lifecycle changes where they can enforce expected prior status/version. Where a workflow spans documents (such as payment record, request status, and notification), define a transaction or recoverable/idempotent sequence after deployment topology is confirmed. Failure recovery and notification timing must not create a false successful payment.

Concurrency/data-integrity controls:

- Gate status changes on the expected current status and actor authorization; reject stale or conflicting updates.
- Prevent conflicting current Operator assignments using atomic conditional writes and, if supported by the finalized model, an appropriate uniqueness/constraint strategy. Exact overlap policy (whether one Operator may hold multiple scheduled requests at the same time) is TBD; do not invent a scheduling rule.
- Treat payment callbacks/retries as at-least-once inputs: make verification/application idempotent using the provider transaction identity and request relationship; ensure a request cannot acquire more than one successful payment.
- Recalculate fees from persisted actual weights and saved unit-price snapshots on the server. Validate nonnegative/allowed quantities according to confirmed numeric constraints; numeric bounds/precision remain TBD.
- Enforce recyclable plus non-recyclable weight equals actual collected weight and completion only after all selected categories have `PROCESSED` status.
- Avoid destructive deletion of requests with collection/payment records and preserve historical category/price information.

The exact transaction, index, versioning, audit, and retry/outbox strategy is TBD and must align with the approved database design and deployment topology.

## 10. Payment Gateway Integration and Secure Verification

Keep payment-provider calls behind a gateway-neutral interface. SSLCommerz or Stripe must be selected as the single gateway before implementation; neither is selected by this document. The Payments service, not the frontend, creates payment sessions and retains the relationship between request, amount, and provider transaction reference. Do not store card secrets or treat a browser redirect as proof of payment.

On callback/return, validate the callback shape, retrieve/verify the transaction through the selected provider’s server-side mechanism, confirm amount/currency/request and transaction identity against the pending attempt, then apply the result once. Only verified success sets payment status `PAID` and request status `PAID`; failures/cancellations must not. Duplicate callback processing and multiple successful payments for a request must be prevented. Signature rules, amount/currency precision, idempotency key, timeout/retry mapping, refunds and provider-specific callback contracts remain TBD pending gateway choice and clarification.

## 11. Cloudinary and Gemini Integrations

- **Image hosting:** Cloudinary is a proposed candidate, not accepted. Route uploads through an authorization-controlled flow; validate file type and size on the server, preserve the assignment’s required category-image and optional other-image distinctions, and persist only safe provider references/metadata needed by documented features. Upload limits, direct versus server-mediated upload, deletion/retention and provider choice are TBD. Never expose privileged provider credentials to clients.
- **AI:** Gemini is a proposed candidate; the assignment permits another suitable provider. Call the AI provider from the backend through a dedicated module, keep the API key in environment configuration, handle timeout/provider errors, and constrain responses to general recycling/platform guidance. Do not send private request, payment, or user records unless a future approved requirement explicitly establishes that data flow. Provider, quotas, prompt policy, retention, and user-data handling are TBD.

## 12. Logging, Configuration, and Environment Management

Parse and validate required configuration once at startup; fail startup clearly for missing or invalid required settings rather than silently using unsafe defaults. Keep secrets (Better Auth secret, database credentials, payment credentials, Cloudinary credentials, and AI key) outside source control and never return them in API responses or logs. Separate local/development and deployment configuration; the exact secret-management facility is TBD.

Use structured operational logs for request correlation, relevant lifecycle outcomes, provider failures, and unexpected errors. Exclude passwords, bearer tokens, payment credentials, and unnecessary personal data. Define log retention, access, audit coverage, and monitoring/alerting expectations as TBD; the assignment does not set operational targets.

## 13. Backend Security Considerations

- Require TLS at the deployed service boundary; deployment termination/trust-proxy configuration is TBD.
- Apply security headers, restrictive CORS allow-list for the deployed frontend, request/body size limits, and rate limiting on authentication, payment initiation/callback, uploads, and AI endpoints. Exact origins, thresholds, and policy are TBD rather than invented here.
- Verify live Better Auth sessions and enforce RBAC/resource ownership on every protected backend operation; fail closed on auth/database verification errors.
- Validate and normalize inputs; prevent mass assignment by allowing only explicitly supported fields per operation.
- Use parameterized/structured Mongoose queries and avoid accepting client-supplied Mongo operators or raw aggregation stages.
- Keep payment, AI, image, database, and auth secrets server-side; verify payment with the gateway and never trust client redirects.
- Restrict upload content/size and provider actions; do not expose private image URLs or provider credentials beyond the intended use.
- Avoid returning sensitive user/payment data beyond the role’s documented needs. Encryption-at-rest, retention/deletion policy, privacy jurisdiction and incident response are not specified and remain TBD.

## 14. High-Level Backend Testing Strategy

Testing follows the levels below. The Better Auth middleware contract is covered by [auth.test.ts](../../api/src/middleware/auth.test.ts); the remaining module test coverage is planned:

- **Unit:** Services and policy logic for role/ownership checks, request-state transitions, saved-price fee calculation, duplicate payment handling, and recycling-weight reconciliation.
- **Integration:** Repositories and MongoDB behavior, including atomic conditional updates, indexes/uniqueness once approved, and transaction/recovery behavior on the selected deployment topology.
- **API/integration:** Authentication and role boundaries, Customer/Operator ownership isolation, validation/error responses, pagination/filtering, payment provider verification (using controlled test doubles or provider test facilities), and upload/AI adapter error handling.
- **Workflow:** End-to-end lifecycle from request through assignment, collection, verified payment, recycling, completion, and user notifications, including rejected, cancelled, failed-payment, duplicate-callback, and conflicting-update cases.

Coverage thresholds, test framework, deployment test environment, and provider test-account availability are TBD. These are recommendations for implementation validation, not new product requirements.

## 15. Unresolved Backend Decisions

1. Production secret management, auth URL configuration, and shared MongoDB connectivity for live-session verification (ADR-005).
2. Payment gateway selection (SSLCommerz or Stripe), currency/precision, callback contract, retries/timeouts, and refund/cancel semantics (ADR-006 and requirements TBDs).
3. MongoDB deployment topology and transaction capability; atomic update, recovery, and audit approach.
4. Precise assignment conflict policy, including concurrent assignment and Operator schedule overlap; “collection starts” boundary for reassignment/rejection/cancellation.
5. Cloudinary/provider selection, upload flow, file limits and retention; Gemini/AI provider and data-handling/quotas.
6. API error-code mapping, rate-limit thresholds, allowed origins, secret-management platform, logging/retention/monitoring and operational targets.
7. Numeric validation bounds, monetary precision/rounding, date/time-zone conventions, and notification consistency/retry policy.

Resolve these through the relevant requirements clarifications and ADR updates before implementation; this document does not silently settle them.
