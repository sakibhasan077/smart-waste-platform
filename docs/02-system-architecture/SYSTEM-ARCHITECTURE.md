# High-Level System Architecture

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed high-level design. Technology direction follows Task 10; unresolved product and integration decisions remain **TBD**.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Requirements context:** [PROJECT-CONTEXT.md](../00-project-overview/PROJECT-CONTEXT.md), [BUSINESS-REQUIREMENTS.md](../01-requirements/BUSINESS-REQUIREMENTS.md), [FUNCTIONAL-REQUIREMENTS.md](../01-requirements/FUNCTIONAL-REQUIREMENTS.md), [NON-FUNCTIONAL-REQUIREMENTS.md](../01-requirements/NON-FUNCTIONAL-REQUIREMENTS.md), [BUSINESS-RULES.md](../01-requirements/BUSINESS-RULES.md), [USE-CASE-SPECIFICATION.md](../01-requirements/USE-CASE-SPECIFICATION.md), [REQUIREMENTS-TRACEABILITY-MATRIX.md](../01-requirements/REQUIREMENTS-TRACEABILITY-MATRIX.md), and [REQUIREMENTS-GAP-ANALYSIS.md](../01-requirements/REQUIREMENTS-GAP-ANALYSIS.md).

This document defines logical components and their responsibilities only. It does not define schemas, endpoints, deployment-provider configurations, or implementation code. The gap analysis remains **Not Ready**; architecture choices below do not resolve its client questions.

## 1. Architecture Overview and Objectives

The proposed system has a browser-based Next.js application, a separately responsible Express.js application backend, MongoDB persistence accessed through Mongoose, Better Auth authentication with compatible JWT issuance, and external payment, image, and AI services. The Express backend is the trusted boundary for business operations, role and ownership enforcement, transaction verification, and integrations requiring server credentials.

Objectives:

- Support Guest, Customer, Operator, and Admin experiences while preserving the assignment's exactly three registered user types (Guest is unauthenticated).
- Keep business rules and sensitive operations on the backend; keep the frontend focused on presentation and user interaction.
- Support the documented collection, payment, recycling, dashboard, notification, and chatbot workflows.
- Use the stack named for this task without treating open provider or lifecycle choices as settled.
- Keep the initial system practical for the assignment deadline; defer distributed-service complexity unless a verified need arises.

## 2. Recommended Architecture Style

**Proposed style: modular monolith backend with a separately deployable web frontend and explicit integration adapters.** The Express application is one deployable backend, organized into cohesive business modules (identity/access, requests/collection, payment, recycling, administration, dashboards/reporting, notifications, and assistant). These are logical boundaries, not a prescribed code or API structure. MongoDB remains the shared persistence service.

This is a practical fit for the assignment's bounded feature set and deadline: it avoids the operational and data-consistency overhead of microservices while retaining clear responsibilities and seams for the external providers. Next.js is a separate presentation application as requested; Better Auth may be deployed as part of the authentication boundary, but its exact placement and runtime arrangement require a compatibility decision (**TBD**).

This is an architecture recommendation, not a requirement stated by the assignment. No evidence currently establishes a need for microservices, event streaming, or real-time transport; none is assumed.

## 3. High-Level System Context

```mermaid
flowchart LR
    Guest[Guest]
    Customer[Customer]
    Operator[Operator]
    Admin[Admin]
    Web[Next.js Web Application\nTypeScript · Tailwind CSS · shadcn/ui]
    Auth[Better Auth\nJWT integration]
    API[Express.js Backend\nBusiness rules and authorization]
    DB[(MongoDB\nMongoose access)]
    Pay[One Payment Gateway\nSSLCommerz OR Stripe — TBD]
    Media[Cloudinary\nImage hosting]
    AI[Gemini API\n(or suitable service, per assignment)]

    Guest --> Web
    Customer --> Web
    Operator --> Web
    Admin --> Web
    Web <--> Auth
    Web -->|Bearer JWT over HTTPS| API
    API -->|verify JWT / resolve identity| Auth
    API <--> DB
    API -->|create session and verify server-side| Pay
    Web -->|redirect / return result| Pay
    API <--> Media
    API <--> AI
```

HTTPS is the proposed transport boundary for deployed environments. Hosting topology, domains, and TLS termination are **TBD**.

## 4. Main Components and Responsibilities

| Component | Responsibilities | Boundary / open point |
|---|---|---|
| **Next.js Frontend** | Public pages and role-specific dashboards; forms and list views; display request/payment/recycling state; initiate payment redirect; present chatbot, loading, success, and error feedback. Use TypeScript, Tailwind CSS, and shadcn/ui as the task's proposed stack. | Treat all browser input and return-page claims as untrusted. Do not calculate authoritative final fees or declare a payment successful. User-provided visual preferences remain preferences, not architecture constraints. |
| **Express.js Backend** | Trusted application boundary; JWT verification and role/resource authorization; validate and execute collection, administration, fee, payment, recycling, dashboard, notification, and chatbot operations; connect to MongoDB and external services. | Must enforce protected-operation checks on every request. Module boundaries are logical, not API specifications. |
| **MongoDB Database** | Persist user information, managed categories and service areas, requests and saved prices, collection/recycling records, payment transactions, and user-associated notifications as required by the assignment. | Exact data structures, indexes, retention, backup, and consistency mechanisms are outside scope/TBD. Mongoose is the proposed access layer. |
| **Better Auth** | Registration/login, supported Google login, session/authentication, and compatible JWT integration. The frontend sends the token as `Authorization: Bearer <token>`; Express verifies it before protected processing. | Exactly three registered roles; public registration creates Customers only; Admin creates Operators. JWT issuer/audience/signature/expiry/rotation/revocation configuration, token delivery/storage, and Better Auth–Express compatibility setup are **TBD**. |
| **Payment Gateway** | Process Customer payment and provide server-verifiable transaction result. Exactly one gateway is to be integrated: SSLCommerz or Stripe. | Selection is **TBD**. Express creates the session and performs server-side verification; frontend return/success pages are not authoritative. Gateway credentials, callback/return arrangement, currency, cancellation mapping, and timeout reconciliation are **TBD**. |
| **Cloudinary** | Proposed image-hosting integration for category, profile, waste, and optional collection-proof images, consistent with the assignment's suggested service and task stack. | Provider confirmation and upload flow (backend-mediated, signed client upload, or other) are **TBD**. Validate file type/size as required; allowed formats and limits remain TBD. |
| **Gemini AI** | Proposed AI service for general waste-management and recycling assistance; Express configures/calls the AI API as the assignment requires. | Assignment permits Gemini or another suitable service; provider selection and prompt/context behavior are **TBD**. Keep credentials server-side. The assistant must not fabricate collection records, payment information, or platform statistics. |

## 5. Component Interaction and Communication Flow

1. A user loads public or protected pages from Next.js. The frontend obtains active category/service-area data and other view data through the Express application boundary; public category content is sourced from managed data, not hardcoded.
2. For authenticated actions, the frontend includes the Better Auth-compatible bearer JWT. Express verifies it, determines the actor, enforces role and record ownership/assignment, validates inputs, and then runs the relevant business operation.
3. Express reads and writes platform records in MongoDB through Mongoose. Backend calculations and state changes are authoritative; the client receives results for display.
4. For external integrations, Express calls the selected provider using server-held credentials or a provider-approved secure mechanism. Secrets are not placed in browser code.
5. The frontend reports loading, success, failure, or payment result. It does not elevate a client response into a trusted business state.

Request/response transport details, endpoint definitions, event delivery, and real-time communication are out of scope. The assignment's ordinary notification retrieval is sufficient; WebSockets are not required (FR-057–FR-058; UC-011).

## 6. Authentication and Authorization Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js Frontend
    participant Auth as Better Auth
    participant API as Express Backend
    participant DB as MongoDB
    User->>UI: Register or log in
    UI->>Auth: Submit credentials / Google login
    Auth->>DB: Persist or resolve user information
    Auth-->>UI: Authenticated session and compatible JWT
    UI->>API: Protected action + Authorization: Bearer token
    API->>Auth: Verify token according to configured integration
    Auth-->>API: Verified identity/claims (or reject)
    API->>API: Enforce role and ownership/assignment rules
    API->>DB: Execute authorized operation
    DB-->>API: Result
    API-->>UI: Operation result
```

The assignment requires Better Auth, MongoDB user information, a compatible JWT integration, bearer-token forwarding, and Express-side verification (NFR-001–NFR-004; FR-013–FR-018; BR-001–BR-009). Better Auth's token verification support/adapter arrangement must be checked before implementation (**TBD**). If verification fails, the protected operation is rejected; frontend route protection is supplementary and cannot replace backend authorization.

Role and scope constraints:

- Public registration creates Customer accounts only; users cannot select or change their own role.
- Only Admin creates Operator accounts; secure initial Admin creation procedure is **TBD**.
- Customers access only their own requests and payment records.
- Operators access only requests assigned to them.
- Admin accesses authorized administrative records and functions.
- Guests can access public pages but have no authenticated role or protected-resource access.

Token lifecycle policies, session persistence, role-claim refresh behavior, and logout/revocation semantics are **TBD**; do not infer them in implementation.

## 7. Waste Collection Request Lifecycle

```mermaid
stateDiagram-v2
    [*] --> REQUESTED: Customer submits
    REQUESTED --> APPROVED: Admin approves and assigns Operator
    REQUESTED --> REJECTED: Admin rejects with reason
    APPROVED --> SCHEDULED: Operator confirms pickup schedule
    SCHEDULED --> COLLECTED: Operator records actual weights
    COLLECTED --> AWAITING_PAYMENT: Final fee confirmed
    AWAITING_PAYMENT --> PAID: Gateway payment verified
    PAID --> COMPLETED: All categories processed; Operator completes
    REQUESTED --> CANCELLED: permitted cancellation; Admin authority TBD
    APPROVED --> CANCELLED: permitted cancellation; actor/cutoff TBD
    SCHEDULED --> CANCELLED: permitted cancellation; actor/cutoff TBD
```

The diagram repeats only the normal and alternative statuses stated in the assignment; it does not settle unspecified guards. Payment has a separate status set: `UNPAID`, `PENDING`, `PAID`, `FAILED`. Per-category processing has only `PENDING` and `PROCESSED`. The normal request path is `REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED`.

At submission, the backend persists selected active categories, estimated quantities, applicable saved unit prices and pickup details; it creates a unique request number and initializes request/payment status to `REQUESTED` / `UNPAID`. Admin review/assignment, Operator scheduling and collection, fee calculation, post-payment recycling, and completion follow the workflow documented in FR-045–FR-047 and BR-021–BR-036 / BR-045–BR-050.

The backend calculates and saves `Final Fee = Sum of (Actual Weight × Saved Price per KG)`. Only verified payment permits payment/request `PAID`; recycling reconciliation is `Recyclable Weight + Non-Recyclable Weight = Actual Collected Weight`. The definition of fee confirmation, cancellation authority and cutoff, processing-status update event, and transition/recovery behavior remain **TBD** (GAP-01–GAP-04). This architecture does not resolve those points.

## 8. Payment Verification Flow

```mermaid
sequenceDiagram
    actor Customer
    participant UI as Next.js Frontend
    participant API as Express Backend
    participant DB as MongoDB
    participant GW as Selected Gateway (TBD)
    Customer->>UI: Select Pay Now
    UI->>API: Request payment initiation
    API->>DB: Check request and existing payment state
    API->>GW: Create payment session
    GW-->>UI: Gateway redirect/session handoff
    UI->>GW: Customer completes or cancels payment
    GW-->>UI: Return result (untrusted claim)
    UI->>API: Submit/identify result for verification
    API->>GW: Server-side transaction verification
    GW-->>API: Verified transaction result
    API->>DB: Record transaction and update statuses once
    API-->>UI: Display verified result
```

Exact gateway notification/callback mechanism depends on provider and is **TBD**. Regardless of mechanism, the backend must verify transaction details server-side, prevent duplicate processing and multiple successful payments for one request, and never mark a failed or client-only success as `PAID` (FR-048–FR-052; NFR-005, NFR-010, NFR-017; BR-037–BR-044). `PENDING` timing, cancellation mapping, gateway timeout/ambiguous-result reconciliation, refunds, and currency remain client clarification items (GAP-02).

## 9. AI Chatbot Integration Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js Frontend
    participant API as Express Backend
    participant AI as Gemini / suitable AI service (TBD)
    User->>UI: Ask waste/recycling question
    UI->>API: Submit message
    API->>AI: Forward permitted assistance request
    AI-->>API: Generated response
    API-->>UI: Response or handled service error
    UI-->>User: Display answer, loading, or error state
```

The assignment explicitly places AI API configuration on Express. Provider credentials remain in the backend boundary. The assistant supports general category/recycling/process guidance and waste-reduction tips; it must not invent platform records, payment information, or statistics (FR-059–FR-062; NFR-009; BR-019). Whether authenticated user-specific data may be provided to the model, retention/logging, provider choice, and retry behavior are **TBD**; the proposed baseline does not send private request/payment records to the AI service.

## 10. External Services and Integrations

| Integration | Proposed interaction | Decision status |
|---|---|---|
| Better Auth | Authentication and compatible JWT; Express verifies bearer tokens for protected backend operations. | Required by assignment; exact JWT-compatible configuration and component placement TBD. |
| Payment gateway | Express creates sessions and verifies transaction results server-side; browser redirects Customer to provider. | Exactly one of SSLCommerz or Stripe; provider TBD. |
| Cloudinary | Image hosting for supported platform images, with validation and progress feedback. | Suggested by assignment and requested stack; provider/upload mechanism TBD. |
| Gemini AI | Express-to-AI-service integration for chatbot responses. | Gemini or another suitable provider permitted; final selection TBD. |
| Google login | Better Auth-supported customer login option. | Required by assignment; provider application configuration and callback setup TBD. |

Provider credentials, environments, quotas, retry policy, data residency, webhook/notification configuration, and service-level expectations are not specified and remain TBD.

## 11. Security Boundaries and Major Risks

### Boundaries

- **Browser boundary:** untrusted; all user input and gateway return-page claims require backend validation/verification.
- **Application boundary:** Express verifies identity, enforces RBAC and per-record ownership/assignment, validates operations, and owns authoritative fee/payment/recycling state changes.
- **Persistence boundary:** MongoDB is accessible to backend services only; direct browser database access is not part of the proposed design.
- **Provider boundary:** payment, media, and AI credentials are server-side; transmit only the data required for the relevant operation. Exact provider controls are TBD.
- **Transport boundary:** use HTTPS in deployment; certificate/TLS management details are TBD.

### Major risks and controls

| Risk | Required/proposed control | Open decision |
|---|---|---|
| Invalid, expired, or incorrectly trusted JWT | Express verification before protected requests; reject invalid credentials; role and ownership checks on each operation. | Issuer/audience/signing/expiry/rotation/revocation policy and Better Auth compatibility TBD. |
| Cross-customer or cross-operator data exposure | Enforce resource ownership and assignment scope on backend reads and writes, not just UI routing. | Audit/logging approach TBD. |
| Forged payment success, duplicate callback, or replay | Server-side gateway verification; idempotent handling; do not accept frontend success as proof; prevent multiple successful payments per request. | Provider-specific callbacks, timeout reconciliation, and duplicate-detection mechanism TBD. |
| Incorrect fee or lifecycle transition | Backend uses actual weights and saved category prices; preserve exact assignment formula and allowed statuses. | Fee confirmation event, rounding/currency and lifecycle ambiguities remain unresolved. |
| Malicious or oversized image upload | Validate type and size as required; restrict provider credentials and upload permissions. | Format/size limits and signed-upload vs backend-mediated flow TBD. |
| AI credential leakage or fabricated platform facts | Call AI through Express; keep API key server-side; do not treat generated output as authoritative records. | Provider, privacy/context policy and retry behavior TBD. |
| Provider/database outage or ambiguous outcome | Show user-friendly errors/loading; avoid asserting unverified state; preserve retry/reconciliation as approved rules permit. | Availability, backup/recovery and timeout policies are not specified. |

Security requirements are traceable to NFR-001–NFR-005, NFR-008, NFR-010, NFR-015–NFR-017 and corresponding FR/BR references above. This is a high-level boundary review, not a threat model or security certification.

## 12. Deployment Architecture Overview

The logical deployment comprises a browser, a hosted Next.js frontend, an Express.js backend, MongoDB, Better Auth, and the selected external providers. The frontend and backend are distinct runtime responsibilities; MongoDB and external services are not exposed directly to end users. Better Auth may be colocated with an application runtime or hosted separately depending on the compatible JWT integration; final arrangement is **TBD**.

```mermaid
flowchart TB
    Browser[User Browser]
    subgraph AppHosting[Application hosting — provider TBD]
        Frontend[Next.js Frontend]
        Backend[Express.js Backend]
        Auth[Better Auth runtime / integration — placement TBD]
    end
    Database[(MongoDB — managed or hosted deployment TBD)]
    Gateway[SSLCommerz or Stripe — selection TBD]
    Cloudinary[Cloudinary — confirmation TBD]
    Gemini[Gemini or suitable AI service — selection TBD]

    Browser -->|HTTPS| Frontend
    Frontend -->|HTTPS + bearer JWT| Backend
    Frontend <--> Auth
    Backend --> Auth
    Backend --> Database
    Backend <--> Gateway
    Backend <--> Cloudinary
    Backend <--> Gemini
```

Hosting vendors, environment separation, network topology, scaling, secrets management product, CI/CD, observability, backups, recovery objectives, and domain/TLS ownership are **TBD**. No cloud provider or production topology is selected here. Keep deployment modest for the assignment deadline and revisit only when requirements or operational constraints justify added complexity.

## Unresolved Architecture Decisions

This design intentionally does not settle the requirement gap analysis items. At minimum, clarify before detailed design/implementation:

- Payment gateway selection and callback/verification, retry, cancellation, timeout and reconciliation behavior.
- Better Auth/JWT compatibility arrangement and token lifecycle/security policies.
- Cloudinary confirmation and accepted file types/limits/upload mechanism.
- Gemini versus another AI provider, plus permitted data context and retry behavior.
- Fee confirmation actor/event, currency and rounding; cancellation authority/cutoff; recycling `PROCESSED` transition event.
- Hosting provider/topology and operational targets (availability, performance, backup/recovery, supported environments).

See [REQUIREMENTS-GAP-ANALYSIS.md](../01-requirements/REQUIREMENTS-GAP-ANALYSIS.md) for the authoritative finding statuses and exact client clarification questions. This architecture document is a proposal and does not change those statuses or approve new requirements.
