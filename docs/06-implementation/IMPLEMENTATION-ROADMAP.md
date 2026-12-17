# Implementation Planning & Development Roadmap

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed execution plan; the requirements set is still marked **Not Ready**, and architecture/technology choices remain proposed or TBD where noted. This roadmap does not constitute approval of those decisions.  
**Target assignment deadline:** 22 December 2026  
**Planning date:** 17 December 2026  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Planning basis:** Requirements, architecture, database, API, UX, and ADR documents listed in [docs/README.md](../README.md).

## 1. Development Objectives and Scope

Deliver the assignment-required Smart Waste Collection & Recycling Platform for exactly three registered roles—Customer, Operator, and Admin—with Guest access limited to public capabilities. Prioritize a complete, secure vertical workflow: Customer request → Admin review/assignment → Operator schedule/collection and actual weights → backend final-fee calculation → verified payment → recycling records → completion. The deliverable also includes the required public site, role-specific dashboards and administration, search/list behavior, notifications, AI waste-management assistant, responsive states, and documented assignment submission materials.

This plan sequences the assignment scope; it does not authorize additional product scope. “P1” means required but sequenced after the P0 critical path, not optional or removed. “P2” is limited to optional polish or improvements not needed for assignment acceptance. Optional libraries and user-provided design preferences do not become mandatory solely because they appear in planning documents.

### Baseline constraints and readiness

- The current workspace inspection found documentation but no application source tree or initialized app. Project initialization is therefore a real prerequisite, not assumed complete.
- [REQUIREMENTS-GAP-ANALYSIS.md](../01-requirements/REQUIREMENTS-GAP-ANALYSIS.md) assesses requirements readiness as **Not Ready**. In particular, cancellation authority/cutoff, payment transitions and recovery, final-fee confirmation, and recycling-processing transitions remain unresolved. Clarify before implementing those specific behaviors; preserve documented rules and mark unsupported details TBD.
- ADRs and architecture documents are proposed, not all Accepted. Confirm a minimal implementation baseline before depending on disputed selections. Better Auth/JWT integration is an especially important compatibility gate; payment provider must be exactly one of SSLCommerz or Stripe before provider-specific work.
- There are five calendar days from the planning date to the target deadline (18–22 December). The sequence below is a compressed, risk-aware plan, not a guarantee of delivery. Feasibility depends on team capacity, decision turnaround, provider accounts/credentials, and successful integration.

## 2. Phased Implementation Plan

The schedule assumes a small team and immediate access to required decisions and provider accounts. Phase dates are suggested windows, not contractual estimates. All P0/P1 assignment scope remains in the completion baseline.

### Phase 1 — Project Initialization

**Suggested window:** 18 Dec  
**Priority:** P0

- **Objectives:** Establish a runnable client/server workspace and a reproducible local development baseline.
- **Tasks and deliverables:** Confirm approved stack choices and supported versions; initialize the Next.js/TypeScript/Tailwind/shadcn client and Node.js/Express/TypeScript server as approved; establish shared development conventions, scripts, environment-example documentation, ignore rules, and a basic health check. Do not place secrets in source control. Resolve Better Auth/JWT hosting and verification contract before protected API implementation.
- **Dependencies:** Owner confirmation of proposed baseline; available runtime/toolchain; ADR-005 resolution sufficient to choose an integration path.
- **Acceptance criteria:** Client and server start locally from documented instructions; server health check responds; configuration validation rejects missing required settings without exposing secrets; no real credentials are committed; initial boundaries agree with approved ADRs.

### Phase 2 — Backend Foundation

**Suggested window:** 18–19 Dec  
**Priority:** P0

- **Objectives:** Build the trusted API foundation on which business workflows depend.
- **Tasks and deliverables:** Compose Express middleware and versioned API boundary; connect MongoDB through Mongoose; define shared validation/error handling, configuration, structured safe logging, and module boundaries; add repository/service/controller patterns; establish request context and server-side validation. Keep all business-critical decisions server-controlled.
- **Dependencies:** Phase 1; database access/configuration; agreement on the proposed API conventions and minimum data model.
- **Acceptance criteria:** The API starts and connects to the intended non-production database; malformed requests and unexpected failures receive consistent safe responses; secrets and tokens are not logged; module skeleton supports the documented API without implementing undocumented behavior.

### Phase 3 — Frontend Foundation

**Suggested window:** 18–19 Dec, in parallel with Phase 2  
**Priority:** P0

- **Objectives:** Establish public and authenticated UI shells and responsive shared patterns.
- **Tasks and deliverables:** Implement public navbar/footer and route/layout shells; dashboard shells for Customer, Operator, and Admin; shared loading, error, empty, success, confirmation, form, table, status-badge, and notification presentation primitives; apply the documented responsive design system and user-provided initial preferences if approved. Use the page inventory without treating TBD route choices as fixed requirements.
- **Dependencies:** Phase 1; UI design and page inventory; API contract alignment for data-dependent screens.
- **Acceptance criteria:** Required page shells are navigable and responsive on mobile/tablet/desktop without broken layouts; role-specific navigation is distinct; placeholders do not misrepresent unimplemented business state; required loading and error states have reusable presentation.

### Phase 4 — Authentication and Role-Based Access

**Suggested window:** 19 Dec  
**Priority:** P0

- **Objectives:** Deliver the mandated authentication and server-enforced access boundary.
- **Tasks and deliverables:** Integrate Better Auth with the approved MongoDB/JWT arrangement; support Customer email/password and Google login; constrain public registration to Customer; provide Admin-only Operator creation path; implement dashboard redirects and Express bearer-token verification, RBAC, Customer ownership, and Operator assignment ownership. Resolve secure initial Admin setup. Do not duplicate Better Auth responsibilities in Express.
- **Dependencies:** Phase 1 and backend/frontend foundations; ADR-005 integration decision; Google/provider credentials; secure initial Admin setup clarification.
- **Acceptance criteria:** Valid sessions map to the documented role dashboards; invalid/expired tokens are rejected; cross-role and cross-owner/assignment access attempts are denied server-side; public registration cannot grant privileged roles; users cannot change their own roles; login failures show safe feedback.

### Phase 5 — Admin Modules

**Suggested window:** 19–20 Dec  
**Priority:** P0

- **Objectives:** Enable platform setup and request triage so customer and operator workflows can proceed.
- **Tasks and deliverables:** Implement Admin management for waste categories, service areas, and Operator accounts; Admin request list/detail, request-number/Customer-name search, request/payment-status filters, review/approve/reject with reason, active Operator assignment, and permitted reassignment. Preserve category and price snapshots in existing requests. Enforce unused-record deletion/deactivation rules and avoid deleting requests with collection/payment records.
- **Dependencies:** Phases 2 and 4; category, service-area, user and request persistence; open definition of “unused” and “collection starts” must be clarified where it affects behavior.
- **Acceptance criteria:** Admin-only actions are protected; only active categories/areas are offered for new requests; approval assigns an active Operator and sets `APPROVED`; rejection records a reason and sets `REJECTED`; no unsupported transition or deletion behavior is introduced; notifications to Customer/Operator are produced for specified approval/rejection events.

### Phase 6 — Customer Modules

**Suggested window:** 19–20 Dec, in parallel with Phase 5 after shared contracts are stable  
**Priority:** P0

- **Objectives:** Deliver public discovery and the Customer request/tracking surface.
- **Tasks and deliverables:** Implement the required public Home, About Us, Services, and Waste Categories content/navigation and footer; display active managed categories dynamically; implement Customer profile, request form/review/submission, request list/details/status timeline, and payment history. Request submission uses current active category pricing, active service areas, generated request number, saved price/category information, status `REQUESTED`, and payment status `UNPAID`.
- **Dependencies:** Phases 2–4; category/service-area APIs and approved API contract; source for required contact, policy, terms, social, and two additional homepage-section content remains to be supplied/confirmed.
- **Acceptance criteria:** A Customer can submit multiple active categories with estimated quantities and required pickup information; invalid/missing required fields are rejected; estimated fee is server-recomputed/validated against current prices; Customer sees only own requests and transactions; cancellation is exposed only in the documented Customer statuses unless the client resolves otherwise; all required public information is represented without hardcoded managed category data.

### Phase 7 — Operator Modules

**Suggested window:** 20–21 Dec  
**Priority:** P0

- **Objectives:** Complete the assigned collection and actual-weight workflow.
- **Tasks and deliverables:** Implement Operator dashboard summary, assigned-request list/details, confirmed pickup schedule, collection date, per-category actual weights, optional proof image/notes, and backend final-fee calculation from actual weights and saved price/kg. Preserve request statuses `SCHEDULED`, `COLLECTED`, and, after the unresolved confirmation event, `AWAITING_PAYMENT`.
- **Dependencies:** Phases 2, 4–6; approved workflow/API/data contracts; final-fee confirmation actor/event clarification for the transition to `AWAITING_PAYMENT`.
- **Acceptance criteria:** Operator can act only on assigned requests; schedule save sets `SCHEDULED`; collection save records actual weights/date and sets `COLLECTED`; fee is calculated by the backend using `Sum of (Actual Weight × Saved Price per KG)` and cannot be overridden by client/Operator input; final-fee confirmation behavior is implemented only per clarification.

### Phase 8 — Payment Integration

**Suggested window:** 20–21 Dec (start provider setup as soon as a decision is made)  
**Priority:** P0

- **Objectives:** Complete secure payment for the final collection fee.
- **Tasks and deliverables:** Select exactly one gateway (SSLCommerz or Stripe) with owner/client approval; configure sandbox credentials; create payment sessions in Express, redirect Customer, receive provider response/callback, perform server-side verification, persist transaction data, expose Customer result/history, notify on verified success, support failed/cancelled retries, and make callback processing idempotent. Keep payment status separate from request status.
- **Dependencies:** Phases 2 and 4–7; gateway selection, account readiness, callback configuration, currency/payment-state clarification, and final-fee availability.
- **Acceptance criteria:** Browser return alone never proves payment; only verified success sets payment and request statuses to `PAID`; failed/cancelled attempts never mark paid; duplicate/replayed callbacks cannot create duplicate successful transactions; no request can have multiple successful payments; retry is available for failed/cancelled attempts using only documented status values and clarified recovery behavior.

### Phase 9 — Recycling Workflow

**Suggested window:** 21 Dec  
**Priority:** P0

- **Objectives:** Record category-level processing and complete paid requests.
- **Tasks and deliverables:** Allow assigned Operator to record per-category recyclable and non-recyclable weights, optional active recycling center where applicable, and processing notes after verified payment; validate exact reconciliation; expose processing information to Admin and Customer; allow request completion only after all selected categories are processed.
- **Dependencies:** Phases 4, 7, and 8; clarification of what event/actor changes processing status to `PROCESSED` and whether every category must explicitly be so marked.
- **Acceptance criteria:** Recycling is blocked before successful payment; `Recyclable Weight + Non-Recyclable Weight = Actual Collected Weight` is enforced; only `PENDING`/`PROCESSED` processing statuses are used; request becomes `COMPLETED` only when the clarified all-category processing condition is met; information is visible to the relevant roles.

### Phase 10 — AI Chatbot and Notifications

**Suggested window:** 20–21 Dec, can proceed in parallel with Phases 7–9 after API boundary and credentials are available  
**Priority:** P1 (assignment-required capability; not optional scope)

- **Objectives:** Deliver basic in-app event notifications and the general waste-management assistant.
- **Tasks and deliverables:** Implement in-app notification creation/retrieval for specified events using ordinary fetching; implement multi-message chatbot UI and Express-side provider adapter; keep provider keys server-side; provide assistant instructions, loading/error feedback, and prevent the assistant from fabricating request/payment/statistics records. Gemini is a candidate only; provider choice is TBD pending confirmation.
- **Dependencies:** Phases 2–4; event-producing workflows; AI provider selection/account/credentials; unresolved notification recipients/read-state/retention and AI context/privacy/limits decisions.
- **Acceptance criteria:** Required specified events create user-associated notifications; users can retrieve only their notifications; no unsupported read-state or delivery guarantee is implied; chatbot covers documented general category/recycling/process/waste-reduction questions, supports multiple messages, handles errors, and does not expose private system records or provider secrets.

### Phase 11 — Dashboard Analytics and Reports

**Suggested window:** 21–22 Dec; basic required summaries can be developed alongside preceding modules  
**Priority:** P1 (assignment-required outputs; detailed semantics TBD)

- **Objectives:** Deliver required role dashboards and reporting from actual records.
- **Tasks and deliverables:** Implement Customer and Operator totals/recent/assignment summaries; Admin totals and the specified monthly, category, status, recycling, area, revenue, and recycling-center reporting outputs; charts using the selected charting approach only if approved. Keep scope to documented metrics; do not add exports or KPIs.
- **Dependencies:** Persisted workflows from Phases 5–9; role-scoped queries; clarify reporting periods/time zone, incomplete/cancelled treatment, revenue meaning, and recycling-center performance definition. P1 chart polish must not delay P0 workflow correctness.
- **Acceptance criteria:** Figures derive from stored records; Customer and Operator queries remain role/ownership scoped; specified dashboard values/charts are present; any undefined aggregation semantics are explicitly labeled/held pending clarification rather than silently guessed.

### Phase 12 — Testing, Integration, and Deployment

**Suggested window:** 21–22 Dec, continuous checks begin with Phase 1  
**Priority:** P0 for critical workflow/security verification and submission readiness; P1 for broad regression/polish

- **Objectives:** Validate the integrated assignment scope and prepare a reproducible submission/deployment.
- **Tasks and deliverables:** Run unit checks for business rules and validation; integration checks for API/database/auth and provider boundaries; end-to-end role workflows; responsive/browser smoke checks; payment sandbox verification and duplicate callback checks; fix critical defects; document environment setup and deployment steps; deploy only to an approved environment and prepare required assignment deliverables. Do not claim real-provider/production validation without evidence.
- **Dependencies:** All implementation phases; test accounts and provider sandboxes; clarification/approval of unresolved behaviors; deployment credentials/environment.
- **Acceptance criteria:** Critical happy paths and specified negative access/payment/reconciliation cases pass; no known critical/high defects remain in mandatory flows; setup and run instructions are reproducible; required submission artifacts are present; unresolved requirements are explicitly reported, not falsely marked complete. Deployment success is claimed only if actually performed and verified.

## 3. Parallel Work and Integration Plan

Parallel work is safe only after shared contracts and ownership boundaries are agreed:

- **Phases 2 and 3:** Backend and frontend foundations can run concurrently after project initialization; coordinate API paths, role names, status names, shared error/loading conventions, and page/data contracts.
- **Phases 5 and 6:** Admin catalog/area/request work and Customer public/request UI can run concurrently once category, service-area, request, and pricing contracts are stable. Admin catalog data is a direct dependency for Customer dynamic views and request creation.
- **Phase 10:** Chatbot adapter/UI and notification infrastructure can proceed alongside the collection workflow once the API/auth boundary exists. Event-specific notification wiring depends on each corresponding workflow.
- **Phase 11:** Dashboard shells and visualizations can be built in parallel with workflow modules, but correct values depend on persisted and validated records; do not implement guessed report formulas.
- **Phase 12:** Unit/integration checks and defect feedback begin continuously; full end-to-end checks depend on integrated vertical slices.

### Critical dependencies and integration points

1. **Decision gate:** approve the minimal stack and settle Better Auth placement/token verification before protected backend work (ADR-005). Avoid implementing a second authentication system.
2. **Shared data/API contract:** category and service-area records feed public pages and Customer request creation; request/assignment state feeds Admin, Customer, and Operator views.
3. **Lifecycle contract:** request statuses, payment statuses, saved category prices, actual weights, and recycling records must agree across backend validation, database persistence, API, and UI.
4. **Payment gate:** final fee readiness and gateway selection precede payment implementation; provider callbacks must be verified server-side and idempotent.
5. **Completion gate:** verified payment precedes recycling; reconciled per-category records and clarified processing transitions precede `COMPLETED`.
6. **External services:** Google login, selected gateway, Cloudinary, and AI provider require accounts/configuration. Provider-specific details stay behind server-side integration boundaries; unavailable credentials are a schedule blocker, not a reason to simulate success.
7. **Reporting:** dashboard statistics depend on consistent workflow records and clarified aggregation definitions; role scoping is mandatory regardless of UI.

## 4. Milestones and Completion Criteria

| Milestone | Target | Completion criteria |
|---|---|---|
| M0 — Implementation baseline | 18 Dec | Stack baseline confirmed; Better Auth/JWT arrangement selected; open high-impact business questions assigned for immediate clarification; repository starts with client/server foundations. |
| M1 — Secure role foundation | 19 Dec | Customer login/registration and role routing work; protected backend verifies credentials; RBAC, ownership, and assignment boundaries are enforced. |
| M2 — Request intake and Admin control | 20 Dec | Dynamic catalog/active areas, Customer request submission, Admin review/approval/rejection/assignment, and required request visibility work end-to-end. |
| M3 — Collection, payment, recycling vertical slice | 21 Dec | Operator scheduling and actual weights, backend final fee, one selected gateway's verified payment, recycling reconciliation, and completion gates work end-to-end. |
| M4 — Assignment scope and submission readiness | 22 Dec | Required public/dashboard/report, notification, AI, responsive and error/loading capabilities are integrated to the extent specified; critical checks pass; deployment/submission materials are ready; unresolved TBDs and any unverified integrations are transparently reported. |

Milestone completion requires observable acceptance evidence, not merely a merged screen or a successful local build. If a required external service or decision is unavailable, record the blocker and affected criteria rather than substitute fabricated behavior.

## 5. Risks and Mitigation Strategies

| Risk | Impact | Mitigation |
|---|---|---|
| Five-day window with no application project initialized at planning time | High likelihood of incomplete integration or submission scope | Initialize only after the requested implementation approval; use short vertical slices and daily milestone checks; prioritize P0; avoid optional tooling and cosmetic rework. Escalate feasibility immediately if staffing/access is limited. |
| Requirements readiness is Not Ready and high-severity questions remain | Incorrect cancellation, payment, fee-confirmation, or completion behavior | Ask the exact clarification questions already recorded in the gap analysis; implement only settled behavior; keep unresolved transitions behind explicit TBD gates rather than inventing them. |
| Better Auth/JWT and MongoDB adapter compatibility unresolved | Protected flows cannot be safely completed; duplicated auth logic | Resolve ADR-005 first and prove one minimal end-to-end token verification path before building private modules. |
| Payment provider/account/currency/callback details arrive late | Payment workflow is a major critical-path blocker | Select one gateway immediately; request sandbox credentials and callback setup early; build provider-neutral payment boundary while awaiting the choice; never represent a mock callback as verified payment. |
| Concurrent frontend/backend work drifts in status or payload semantics | Integration churn and workflow defects | Agree a minimal API/data contract early; preserve exact request/payment/processing status names; use representative fixtures and contract review; assign one owner to resolve cross-module changes. |
| Provider setup or external service availability (Google, media, AI) | Required integration or UX delays | Verify access in the first planning window; keep provider calls server-side and bounded; implement clear failure states; do not allow AI/media failure to corrupt request/payment state. |
| Undefined report calculations and validation limits | Inconsistent acceptance results | Deliver only explicitly named data outputs; clarify periods and numerical/upload rules; mark unprovided acceptance thresholds TBD and do not manufacture them. |
| Late deployment/configuration issues | No reproducible demonstration/submission by deadline | Prepare environment and deployment instructions early; test a clean setup; separate sandbox from production credentials; reserve the final day for integration, critical fixes, and submission rather than new scope. |

## 6. Execution Strategy for the 22 December Deadline

Use 18 December as a decision-and-foundation day, 19–20 December for authentication and the Admin/Customer request vertical slice, 20–21 December for Operator collection, payment, and recycling, and 21–22 December for required notification/chatbot/dashboard integration, regression checks, deployment preparation, and submission. Start tests and integration checks continuously rather than reserving all verification for the last day.

The critical path is **initialization → Better Auth/JWT boundary → role security → request/catalog/assignment contract → collection/actual weights/final fee → verified payment → recycling reconciliation/completion → end-to-end verification**. Keep parallel work to independent frontend/backend foundations and non-blocking interfaces; do not parallelize incompatible interpretations of unresolved business rules.

Given the short remaining window and the docs-only starting point, the deadline is at material risk. A P0-first approach is a sequencing tool, not permission to omit mandatory assignment capabilities. P1 scope remains part of the required baseline, with basic compliant implementations ahead of optional visual polish. P2 must not displace any required workflow. If the clarified scope, available contributors, access, or integration results show that the target cannot be met, report that early and request a revised plan or deadline; do not silently reduce assignment scope.
