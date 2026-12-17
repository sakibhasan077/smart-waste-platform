# Testing Strategy & Quality Assurance Plan

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed QA plan; no implementation or tests have been executed.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting sources:** [Functional Requirements](../01-requirements/FUNCTIONAL-REQUIREMENTS.md), [Non-Functional Requirements](../01-requirements/NON-FUNCTIONAL-REQUIREMENTS.md), [Business Rules](../01-requirements/BUSINESS-RULES.md), [Use Case Specification](../01-requirements/USE-CASE-SPECIFICATION.md), [Requirements Gap Analysis](../01-requirements/REQUIREMENTS-GAP-ANALYSIS.md), [System Architecture](../02-system-architecture/SYSTEM-ARCHITECTURE.md), [Frontend Architecture](../02-system-architecture/FRONTEND-ARCHITECTURE.md), [Backend Architecture](../02-system-architecture/BACKEND-ARCHITECTURE.md), [Database Architecture](../03-database/DATABASE-ARCHITECTURE.md), [API Architecture](../04-api/API-ARCHITECTURE.md), [UI/UX Design System](../05-ui-ux/UI-UX-DESIGN-SYSTEM.md), [Page Inventory and User Flows](../05-ui-ux/PAGE-INVENTORY-AND-USER-FLOWS.md), and [Implementation Roadmap](../06-implementation/IMPLEMENTATION-ROADMAP.md).

This document proposes how to verify documented requirements. It is not evidence of implementation, test execution, or approval of proposed technologies. Assignment requirements remain mandatory; tool and process recommendations below are proposals. Unspecified outcomes remain **TBD** and must not be encoded as expected behavior until clarified.

## 1. Testing Objectives and Scope

- Verify assignment-required public, authentication, role-specific, collection, payment, recycling, notification, chatbot, reporting, and responsive behavior.
- Prioritize authorization/ownership, server-controlled fee calculation, verified and idempotent payment, and the complete request lifecycle.
- Test required negative and boundary conditions as well as successful flows; confirm that failures do not create unauthorized access or invalid business state.
- Trace tests and defects to existing `FR-*`, `NFR-*`, `BR-*`, and `UC-*` identifiers. Use assignment terminology and exact status values.
- Cover unit through end-to-end checks, security checks, responsive behavior, and usability feedback. Do not treat recommendations (for example, performance targets in NFR-007) as approved acceptance requirements.

**Out of scope:** implementing features or test code in this document; penetration testing against a live third party; production load or availability certification without agreed targets; and acceptance of unresolved behaviors as though specified. Test execution must use authorized non-production systems and provider sandboxes/test credentials.

Requirements readiness remains **Not Ready** per the Gap Analysis. Testing can validate explicit rules, but cannot resolve client-dependent behavior such as payment recovery or the exact lifecycle transition guards.

## 2. Testing Levels

| Level | Purpose and coverage | Proposed approach |
|---|---|---|
| Unit | Fast, isolated checks of business rules and validation: role policies, allowed documented transitions, fee arithmetic using saved prices, recycling equality, and duplicate-payment/idempotency decision logic. | Test pure services/functions with controlled dependencies; include boundary and invalid-input cases. |
| Integration | Verify interactions among Express modules, Better Auth/JWT verification, Mongoose/MongoDB persistence, and provider adapters; verify persistence, ownership query scoping, atomic/conflicting updates, and recoverable failure paths. | Use a dedicated disposable test database or isolated test database deployment. Confirm MongoDB topology before relying on transaction tests. |
| API | Exercise documented API operations through HTTP with valid/invalid identities, roles, bodies, and resource identifiers; assert status, response shape, persisted outcome, and absence of sensitive leakage. | Use Supertest or equivalent HTTP client against an isolated server; use test doubles or provider sandboxes for external callbacks. |
| End-to-end | Verify complete user journeys across public UI, role dashboards, backend and controlled external-service boundaries. | Use Playwright (proposed) for browser workflows; keep payment provider in sandbox and verify server-side outcomes independently of browser return pages. |
| Security | Verify JWT rejection, role enforcement, resource ownership, privilege escalation resistance, safe errors/logging, upload validation, and payment callback verification/idempotency. | Combine targeted negative API tests, dependency/security scanning if approved, and manual authorization checks. OWASP ZAP is an optional recommendation for a non-production deployment, not a mandated requirement. |
| Responsive and usability | Verify mobile, tablet and desktop layouts, navigation, forms, loading/empty/error/success states, tables and dashboard interactions; check keyboard/focus and readable feedback. | Browser viewport checks using Playwright plus a manual keyboard/assistive-technology review. Supported browsers, formal accessibility standard, and exact viewports are TBD (NFR-013, NFR-014, NFR-026). |

### Recommended tools (not finalized)

- **Vitest or Jest** for TypeScript unit tests; select one based on the approved project setup.
- **Supertest** for Express HTTP/API integration checks.
- **Playwright** for cross-role browser and responsive end-to-end coverage.
- **MongoDB test database** (disposable isolated deployment preferred); `mongodb-memory-server` may be evaluated for fast local tests, but must not substitute for testing deployment-topology-dependent transaction behavior.
- **Provider sandboxes/test modes** for the selected payment gateway and controlled test credentials; mock adapters for deterministic timeout/error cases. Gateway selection is TBD.
- **Manual security/accessibility review** and an optional non-production OWASP ZAP scan. Tool adoption and scan scope require project approval.

No framework, coverage threshold, browser matrix, or external test service is mandated by the assignment. Final tool choices and measurable thresholds are TBD (NFR-020).

## 3. Coverage Strategy for Critical Workflows

Each coverage area should include: (a) a successful documented path, (b) an unauthorized or invalid-input path where applicable, and (c) a boundary/concurrency or provider-failure case where the rule supports an expected result. Maintain links to the existing requirement IDs in test cases; do not create or rename requirement IDs.

| Coverage area | Key verification focus | Traceability |
|---|---|---|
| Authentication and RBAC | Customer registration only; unique email and required fields; email/password and Google login; role-specific redirects; protected dashboard/API; invalid/missing bearer JWT; no self-role change; Admin-only Operator creation and secure initial setup when clarified. | FR-013–FR-018; NFR-001–NFR-004; BR-001, BR-005–BR-009; UC-001–UC-002 |
| Resource ownership | Customer cannot read another Customer's request/payment/profile data; Operator cannot view or mutate another Operator's assignment; Admin access follows documented role; forged IDs do not grant access. | FR-018, FR-024–FR-027, FR-030, FR-036; NFR-003; BR-002–BR-004, BR-056; UC-003, UC-005, UC-014 |
| Categories and service areas | Admin create/read/update/activation; category image required; active-only public/new-request categories; active service-area eligibility; historical category/pricing snapshot preserved; deletion blocked/deactivation for used records. | FR-007, FR-038–FR-040; NFR-018; BR-011–BR-017, BR-058; UC-009, UC-013 |
| Request creation and lifecycle | Multi-category request; required pickup fields; active categories/area; estimate based on current prices; unique request number; saved price/category/pickup details; initial `REQUESTED` / `UNPAID`; documented Customer cancellation statuses; status sequence and rejection outcome. | FR-020–FR-026, FR-045–FR-047; BR-018–BR-026, BR-051–BR-055; UC-003–UC-004 |
| Admin approval and Operator assignment | Active Operator required for approval; status `APPROVED`; correct Customer/Operator notifications; rejection reason and `REJECTED`; authorized pre-collection reassignment; stale/concurrent conflicting assignment changes rejected safely. Do not assert unclear collection-start or overlap rules before clarification. | FR-041–FR-043; NFR-003; BR-025–BR-028; UC-004 |
| Scheduling and collection | Assigned Operator only; saved schedule yields `SCHEDULED`; actual weight and collection date per selected category; optional evidence/notes; successful submission yields `COLLECTED`; missing/invalid quantities rejected under confirmed field rules. | FR-030–FR-033; NFR-015–NFR-017; BR-029–BR-032; UC-005 |
| Backend fee calculation | Recompute using persisted actual weights and saved per-category prices; verify `Final Fee = Sum of (Actual Weight × Saved Price per KG)`; ignore/reject client-supplied fee or price manipulation; persist and show result. Currency/precision/rounding and confirmation actor/event are TBD and must not be guessed. | FR-033, FR-048, FR-052; BR-033–BR-036; UC-006–UC-007 |
| Payments and verification | Session initiated from backend for eligible owner/request; success, failure, cancellation and retry; valid server verification required; frontend success/forged callback alone never marks paid; valid verified success sets payment and request to `PAID`; transaction history and safe user feedback. | FR-027, FR-048–FR-052; NFR-005, NFR-010, NFR-025; BR-037–BR-044, BR-053–BR-055; UC-007, UC-014 |
| Duplicate payment prevention | Replay the same verified callback, retry a callback after success, submit concurrent attempts, and attempt a second success for one request. Assert one processing of a transaction and no more than one successful payment per request. Ambiguous provider outcomes follow TBD recovery policy. | FR-049–FR-051; NFR-010; BR-038–BR-044; UC-007 |
| Recycling and completion | Processing allowed only after verified payment; per-category equality `Recyclable Weight + Non-Recyclable Weight = Actual Collected Weight`; inactive center rejected where a center is selected; only `PENDING`/`PROCESSED`; completion blocked until every selected category is processed. Exact status update event is TBD. | FR-034–FR-035, FR-053–FR-055; NFR-017; BR-045–BR-050; UC-008 |
| Notifications | Required lifecycle event notification creation, correct user association, ordinary retrieval, owner scoping, and useful loading/error feedback. Assert recipients only where explicitly documented; other recipient, read-state, timing, retention, and delivery behavior are TBD. | FR-057–FR-058; BR-061–BR-064; UC-011 |
| AI chatbot | General documented topics, multiple messages, loading and provider-error state, backend mediation, no exposed provider key, and no invented request/payment/statistics information. Provider, context/retention, quotas and retry behavior are TBD. | FR-059–FR-062; NFR-009; UC-012 |
| Dashboards and reports | Required Admin/Operator/Customer summaries derive from actual records; Customer data restricted to own records and Operator data to assignments; verify counts/totals against controlled fixtures. Do not assert undefined periods, revenue semantics, status inclusion, or recycling-center performance formulas. | FR-019, FR-029, FR-037, FR-056, FR-066; NFR-019; UC-010 |

## 4. Critical Positive, Negative, and Edge Scenarios

### Positive scenarios

1. Guest browses public content and active categories; Customer registers/logs in and lands on the correct role dashboard (FR-001–FR-018).
2. Customer submits one request with multiple active categories, valid estimates and pickup details; system saves snapshots and exposes it to Admin as `REQUESTED` / `UNPAID` (FR-020–FR-023; BR-018–BR-021).
3. Admin approves and assigns an active Operator; Operator schedules, collects, records per-category actual weights, and the backend calculates the fee from saved prices (FR-031–FR-033; BR-025, BR-029–BR-035).
4. Customer pays in gateway test mode; independently verified success sets both statuses to `PAID`; Operator records balanced recycling data for each category and completes only after all are processed (FR-034–FR-055; BR-038, BR-045–BR-054).
5. Required dashboard values and event notifications correspond to a controlled set of persisted records; role-specific lists expose only authorized records (FR-019, FR-029, FR-037, FR-056–FR-058, FR-066).

### Negative and edge scenarios

- Duplicate email, missing required registration fields, invalid credentials, tampered role, absent/malformed/expired/invalid JWT, and cross-role route/API access.
- Customer or Operator requests a different user's resource; Operator attempts an unassigned request; unauthorized profile, payment, or notification access.
- Inactive category or service area used in a new request; attempt to delete a category/Operator with existing records; attempt to delete a request with collection/payment records.
- Request submission with missing categories/pickup data, duplicate request-number collision, or stale category price between form review and submission. Expected server handling must be aligned with confirmed validation and price-refresh behavior; do not assume client estimate is authoritative.
- Customer cancellation outside `REQUESTED`, `APPROVED`, `SCHEDULED`; Admin cancellation, the exact “collection starts” boundary, and rejection/reassignment eligibility at ambiguous states remain TBD—test only clarified outcomes.
- Assignment to inactive Operator; two conflicting concurrent assignment/schedule/collection updates; stale state transitions. Assert no unauthorized or duplicate mutation; exact Operator overlap policy is TBD.
- Client submits a forged unit price/final fee or incorrect estimated fee; assert backend-controlled calculation and persisted price snapshots. Numeric bounds and rounding remain TBD.
- Payment: forged success-page navigation; invalid signature/verification response; wrong request/amount/transaction identity; gateway failure/cancellation; duplicate/replayed callback; parallel successful attempts; provider timeout or ambiguous result. Verify explicit safeguards; expected mapping/recovery for timeout/ambiguous/cancelled states is TBD.
- Recycling: record before verified payment; missing category record; recyclable plus non-recyclable totals below/above actual weight; inactive selected center; mark completed while a category is not `PROCESSED`. Reject outcomes follow explicit rules; numeric precision/tolerance and exact processing-state trigger remain TBD.
- Notification provider/event failure, unauthorized retrieval, or AI provider unavailable/slow/returns error. Exact retry/delivery guarantees are TBD; user feedback must remain safe.
- Dashboard/report empty datasets, mixed statuses, date-boundary records and role-scoped fixtures. Expected treatment of incomplete/cancelled records and reporting timezone/period is TBD.
- Upload disallowed type, oversized file, missing required category image, optional image omitted, and upload provider failure. Allowed formats/limits remain TBD.
- Narrow/mobile viewport, keyboard-only navigation, long names/addresses, large tables and empty/error/loading states; exact browser matrix and formal accessibility conformance are TBD.

## 5. Test Data and Environment Strategy

- Keep development, test, provider sandbox, and production data/configuration separate. Never use real payment credentials or production personal/payment data in automated tests.
- Seed deterministic synthetic users for all three registered roles, including distinct Customers and Operators; Guest tests use no authenticated identity. Include active/inactive categories and areas and requests at documented statuses.
- Use varied per-category saved prices, estimates, actual weights, payment attempts, recycling balances and notification records. Include exact equality and mismatched reconciliation fixtures, plus empty and multi-record dashboards.
- Use synthetic email addresses, phone numbers, addresses, image fixtures and payment test tokens. Do not log passwords, bearer tokens, provider secrets, or unnecessary personal data.
- Reset isolated test data between runs or use unique test namespaces. Tests must not depend on execution order or shared mutable accounts.
- Use mocks/fakes for deterministic unit and failure tests; verify a smaller set of real integration paths against MongoDB and selected payment sandbox. Test transaction/concurrency behavior on a topology representative of the eventual deployment before claiming it works.
- AI tests should use controlled responses for deterministic checks, then perform a limited provider sandbox/smoke check if credentials and approval are available. Never send private user/request/payment records as test prompts.
- Record environment, provider sandbox, test data version, test run, and evidence for release checks. Deployment/credential availability is TBD.

## 6. Defect Severity and Priority

This is a proposed QA triage convention, not an assignment requirement. **Severity** measures impact; **priority** determines fix order. Stakeholders may adjust it.

| Severity | Definition and examples |
|---|---|
| Critical | Security breach or privilege escalation; unauthorized cross-user data access; unverified/duplicate payment success; material fee corruption; unrecoverable corruption of core request/payment lifecycle. Blocks release. |
| High | Core documented workflow cannot complete, role-specific operations fail, required status/weight/recycling rules are violated, or required data is lost. Blocks release of affected scope. |
| Medium | A required page, filter, notification, report, responsive state, or error feedback is materially defective but a safe workaround exists. Fix before final acceptance where feasible. |
| Low | Cosmetic or minor usability inconsistency that does not impede a documented operation or compromise integrity/security. Track for correction; may be deferred with approval. |

Suggested priority: **P0** Critical; **P1** High; **P2** Medium; **P3** Low. A defect's priority may be raised by deadline or release impact; document rationale and approval for any deferral. Do not downgrade a security or payment-integrity defect merely to meet the deadline.

## 7. Regression Strategy

- Run relevant unit tests on each business-rule change and API integration checks on each module change.
- On every integrated workflow change, run a regression slice across authentication/ownership, request lifecycle/statuses, fee calculation, payments/idempotency, recycling reconciliation/completion, and associated notifications.
- Before a release candidate, run the end-to-end Customer → Admin → Operator → Customer payment → Operator recycling path, plus rejection/cancellation and payment-failure/retry alternatives whose outcomes are explicitly defined.
- Re-run security/ownership and duplicate-payment checks after changes to auth, roles, request lookup, assignment, payment callbacks, or query filters.
- Re-run responsive and role-navigation smoke checks after shared layout/design changes; run the supported browser matrix once it is agreed.
- Maintain a traceable test inventory by requirement ID and mark each case as pass/fail/blocked/not run with evidence. TBD-dependent tests must be labeled blocked pending clarification, not failed or passed by assumption.

## 8. Acceptance Criteria and Release Readiness Checklist

### Acceptance criteria

- Every implemented assignment requirement in the release scope maps to at least one verification case using the existing ID; no requirement is silently dropped because it is late or unresolved.
- Must-level security, ownership, lifecycle, fee, payment verification/idempotency, recycling reconciliation, status, validation, responsive, and feedback requirements pass their defined tests (FR/NFR/BR references above).
- Critical positive paths pass; negative tests confirm unauthorized, invalid, duplicate, or inconsistent operations do not produce a forbidden state.
- No known Critical or High defect remains in mandatory scope. Any exception requires explicit stakeholder acceptance and a documented impact; this plan does not grant a waiver.
- Payment sandbox evidence proves server-side verification and replay/duplicate handling; browser return alone is not evidence of payment success.
- Results are repeatable in an isolated environment, test data is synthetic, and secrets/sensitive values are absent from test output and logs.
- Unresolved behavior is listed as TBD with an owner/question; affected acceptance tests are blocked until clarified. Requirements readiness is not upgraded solely because tests pass against assumptions.

### Release readiness checklist

- [ ] Requirements and approved decisions used as test oracle; exact statuses and role names preserved.
- [ ] Role-based authentication, backend JWT verification, authorization and resource ownership checks pass.
- [ ] Core request-to-completion lifecycle and documented alternate outcomes verified end to end.
- [ ] Fee calculated server-side from actual weights and saved unit-price snapshots.
- [ ] Payment provider sandbox verification, failure/cancellation handling, retry support, idempotency, and one-success-per-request controls verified; unresolved state mapping disclosed.
- [ ] Recycling equality and all-category completion gate verified.
- [ ] Required notifications, dashboard/report scoping, chatbot loading/error behavior and upload validation checked.
- [ ] Responsive public and role-based screens, loading/error/empty/success feedback, and accessibility/usability review completed to agreed criteria.
- [ ] Regression suite run; results and defect disposition recorded; no unresolved Critical/High defects without explicit acceptance.
- [ ] Deployment environment, provider credentials, supported browser matrix and any performance/accessibility targets are confirmed or explicitly reported TBD.
- [ ] Assignment-required live frontend/backend URLs, repository URL and demo credentials are prepared securely (FR-069); do not place secrets in this document or test logs.

## 9. Unresolved Testing Decisions (TBD)

1. **Lifecycle oracle:** Admin cancellation authority and eligible states; precise “collection starts” boundary; rejection/reassignment transition guards; fee confirmation actor/event; and the event that sets recycling status `PROCESSED` (FR-026, FR-033–FR-035, FR-043, BR-023–BR-028, BR-035, BR-050).
2. **Payment oracle:** gateway choice; mapping for `PENDING`, cancellation, timeout and ambiguous verification; recovery/reconciliation behavior; currency and rounding; payment-data boundary (FR-048–FR-052, BR-037, BR-043–BR-044, BR-055, GAP-02–GAP-03).
3. **Numeric/upload validation:** estimated/actual/recycling weight bounds, precision, zero behavior and any equality tolerance; currency precision; accepted image formats and size limits (FR-032, FR-034, FR-052, FR-067–FR-068, NFR-015–NFR-017, NFR-022; BR-032, BR-036).
4. **Search/report expectations:** pages/fields/options for Admin and Operator advanced search, filters, sorting, pagination; reporting periods/time zone and treatment of incomplete/cancelled data; definition of recycling-center “performance” (FR-056, FR-065–FR-066; GAP-06–GAP-07).
5. **Notifications and AI:** exact recipients, read state, delivery timing/retention/retry guarantees; AI provider, quotas, privacy/context, and retry expectations (FR-057–FR-062; BR-063–BR-064).
6. **Quality targets and environment:** response-time/concurrency/availability targets, accessibility conformance target, maintainability/coverage thresholds, browser/OS/version matrix, test framework/provider accounts and deployment/test topology (NFR-007, NFR-013, NFR-020, NFR-026).

Until these are approved, verify only explicit requirements, label affected cases **Blocked—TBD**, and report assumptions/questions rather than declaring conformance.
