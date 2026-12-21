# Architecture Decision Records

**Project:** Smart Waste Collection & Recycling Platform  
**Document status:** Proposed decisions for review; no decision below is marked Accepted.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Related architecture:** [SYSTEM-ARCHITECTURE.md](../02-system-architecture/SYSTEM-ARCHITECTURE.md)  
**Requirements readiness:** The [REQUIREMENTS-GAP-ANALYSIS.md](../01-requirements/REQUIREMENTS-GAP-ANALYSIS.md) records overall readiness as **Not Ready** and keeps several lifecycle/validation questions unresolved.

## 1. Technology validation summary

“Required by assignment” means the assignment names or directly requires the technology/capability. It does not mean that this document approves a specific configuration or implementation. Alternatives explicitly allowed by the assignment remain unselected until approved. Recommendations are proposals, not client requirements.

| Area | Assignment position | Proposed direction / status |
|---|---|---|
| Frontend framework | Next.js App Router is listed; assignment allows TypeScript or JavaScript. | Next.js App Router — **Proposed**; TypeScript — **Proposed**. |
| UI styling/components | Tailwind CSS is listed; shadcn/ui is one of several component choices (also DaisyUI and HeroUI). | Tailwind CSS + shadcn/ui — **Proposed**. The assignment does not mandate shadcn/ui specifically. |
| Backend | Node.js and Express.js are listed; assignment allows TypeScript or JavaScript. | Node.js + Express.js + TypeScript — **Proposed**. |
| Persistence/data access | MongoDB and Mongoose are listed; user/auth data and operational records are explicitly required in MongoDB. | MongoDB + Mongoose — **Required by assignment**. Details of the Better Auth MongoDB adapter coexistence are subject to ADR-005. |
| Authentication | Better Auth, MongoDB adapter, Bearer session token, live Express session verification, RBAC. | Better Auth + MongoDB adapter + Bearer plugin — selected for this project; Next.js owns auth endpoints and Express verifies sessions with `auth.api.getSession()`. |
| Payment | Exactly one of SSLCommerz or Stripe. | Provider — **TBD**; choose exactly one after client/business confirmation. |
| AI | Gemini API or another suitable AI service; API configured on Express. | Gemini — **Proposed**, not mandated as the exclusive provider. Final provider — **TBD**. |
| Image hosting | Cloudinary or another suitable image-hosting service. | Cloudinary — **Proposed**, provider and upload mode — **TBD**. |
| Charts | Recharts is listed as an additional tool; dashboard charts themselves are required. | Recharts — **Proposed**; library selection is not mandatory. |
| Form handling / validation | React Hook Form and Zod are listed as optional. Validation behavior is required, but these libraries are not. | React Hook Form + Zod — **Proposed**; retain native/server-side validation as needed regardless of client form library. |

No incompatible technology is established by the assignment. The selected authentication boundary keeps Better Auth endpoints in Next.js while Express uses a compatible API-side Better Auth instance and the same MongoDB auth store to verify Bearer session tokens. The selected package versions and configuration must remain compatible.

## 2. ADR-001 — Frontend framework and language

- **Status:** Proposed
- **Context:** The assignment lists Next.js App Router and permits TypeScript or JavaScript. The project context also lists Next.js and TypeScript as unfinalized options. A single-language frontend is a practical fit for the assignment scope.
- **Decision:** Use Next.js App Router with TypeScript as the proposed frontend baseline. TypeScript is a recommendation, not an assignment mandate. Reconfirm that choice before implementation.
- **Alternatives considered:** Next.js with JavaScript (explicitly permitted); another framework (not supported by the assignment's named stack for this task).
- **Consequences and trade-offs:** Follows the requested framework direction and provides typed UI code, but introduces a compile/type-check step and requires the team to be comfortable with TypeScript. App Router is assignment-listed; routing/rendering details remain implementation choices.

## 3. ADR-002 — Styling and component library

- **Status:** Proposed
- **Context:** The assignment lists Tailwind CSS and offers shadcn/ui, DaisyUI, or HeroUI as component-library choices. Project context includes user-provided visual preferences, which are not assignment requirements.
- **Decision:** Use Tailwind CSS with shadcn/ui as a proposed combination. Treat the palette, Manrope/Inter fonts, spacing scale, corner radius, shadows, and icon preference as initial user-provided design preferences, not stack mandates.
- **Alternatives considered:** DaisyUI or HeroUI with the listed frontend stack; a custom component set using Tailwind CSS.
- **Consequences and trade-offs:** A single component approach can keep visual implementation consistent, while the choice remains replaceable. Component-library selection is not required by the assignment and should be confirmed by the project owner.

## 4. ADR-003 — Backend runtime, framework, and language

- **Status:** Proposed
- **Context:** Node.js and Express.js are listed by the assignment; TypeScript or JavaScript is allowed. The high-level architecture proposes one Express application with cohesive modules.
- **Decision:** Use Node.js and Express.js with TypeScript as the proposed backend baseline. Keep it as the assignment-scale modular monolith described in SYSTEM-ARCHITECTURE.md unless a demonstrated requirement warrants another style.
- **Alternatives considered:** Express.js with JavaScript (explicitly permitted); distributed services (no documented need identified).
- **Consequences and trade-offs:** Preserves the specified server framework and allows shared language/type conventions with the frontend. TypeScript adds build/tooling overhead; modular-monolith organization is a recommendation, not an assignment requirement.

## 5. ADR-004 — MongoDB and Mongoose

- **Status:** Proposed (MongoDB required; Mongoose proposed by the assignment stack)
- **Context:** The assignment explicitly requires MongoDB for user information, categories, requests, transactions, notifications, and other stated platform records, and lists Mongoose as the backend data-access technology.
- **Decision:** Use MongoDB as the platform data store and Mongoose as the proposed application data-access library. This ADR does not define schemas or collection design.
- **Alternatives considered:** Other databases or data-access libraries are not consistent with the assignment's specified stack and are not proposed.
- **Consequences and trade-offs:** Aligns with the assignment. Auth-provider collections/adapter behavior and application-owned collections must be reconciled; that boundary is addressed as an unresolved integration detail in ADR-005. No assumptions are made about transaction availability or deployment topology.

## 6. ADR-005 — Better Auth live session verification in Express

- **Status:** Accepted
- **Context:** The frontend already owns Better Auth authentication endpoints and MongoDB-backed sessions. The frontend server obtains the active session token and sends it to Express as `Authorization: Bearer <token>`. Better Auth 1.7.30 provides a Bearer plugin that lets its official `auth.api.getSession()` API resolve that token as a session. The API must not create another login system or expose a second Better Auth handler.
- **Decision:** Keep the Better Auth handler in Next.js. Configure an API-side Better Auth instance with the same `BETTER_AUTH_SECRET`, canonical auth base URL, MongoDB connection and `eco-cycle` database, the same server-managed lowercase role field, and the official `bearer()` plugin. Express uses `auth.api.getSession()` with only the validated Authorization header and `disableCookieCache: true`. Do not mount `auth.handler` or `toNodeHandler` in Express. Use the existing Better Auth session token, not a JWT, and do not manually decode it or query Better Auth collections.
- **Authorization:** Derive the principal only from the returned Better Auth session. Accept the canonical roles `admin`, `operator`, and `customer`; reject missing or unknown roles and apply role guards on protected routes. The current Better Auth user schema has no `blocked` field, so middleware must not infer or enforce one.
- **Alternatives considered:** JWT/JWKS verification was not selected; it would require a different token type and configuration. Mounting Better Auth endpoints in Express was not selected because Next.js remains the endpoint owner. Manual session/user collection reads are prohibited; use the supported Better Auth API.
- **Consequences and trade-offs:** Session verification consults the shared auth database, so revocation is reflected on subsequent requests and Express depends on that database and compatible Better Auth configuration. The same secret must be provisioned securely to both server runtimes, never to the browser. Production traffic requires HTTPS, the API must not log tokens/secrets, and CORS must be restricted independently of authentication.

**Compatibility references:** [Better Auth Express integration](https://better-auth.com/docs/integrations/express), [MongoDB adapter](https://better-auth.com/docs/adapters/mongo), [Bearer plugin](https://better-auth.com/docs/plugins/bearer), and [session management](https://better-auth.com/docs/concepts/session-management). The frontend lockfile resolves Better Auth and its Mongo adapter to `1.7.30`; the API uses the same versions.

## 7. ADR-006 — Payment gateway

- **Status:** TBD
- **Context:** The assignment requires exactly one gateway, either SSLCommerz or Stripe, with session creation in Express, Customer redirection, handling success/failure/cancellation, server-side verification, MongoDB transaction records, and duplicate-processing safeguards. The gap analysis lists provider, currency, cancellation/timeout mapping, and recovery behavior as client questions.
- **Decision:** Do not select a provider in this ADR. The project owner/client must choose one of SSLCommerz or Stripe and confirm business/payment constraints. Whichever is selected must satisfy the assignment's server-side verification and transaction handling requirements. Preserve unresolved payment states and recovery behavior as TBD until clarified.
- **Alternatives considered:** SSLCommerz; Stripe. Integrating both is excluded because the assignment says to integrate one.
- **Consequences and trade-offs:** Deferring avoids an unsupported provider choice. It blocks final payment integration design and acceptance criteria. Selection should account for supported operating country, settlement/currency needs, account readiness, fees, and assignment environment; these are evaluation questions, not confirmed project requirements.

## 8. ADR-007 — AI service provider

- **Status:** Proposed (provider TBD)
- **Context:** The assignment mandates an AI-powered waste-management assistant, permits Gemini API or another suitable AI service, and requires the API to be configured on Express with its key in environment variables and errors handled. Gemini is also a user-provided technology option.
- **Decision:** Keep the provider open. Gemini is the proposed first candidate; select it only after confirming access, suitability, and project-owner approval. Keep provider credentials server-side and satisfy the stated chatbot capability regardless of provider.
- **Alternatives considered:** Gemini API; another suitable AI API expressly permitted by the assignment.
- **Consequences and trade-offs:** A provider-neutral boundary avoids locking the project to an unapproved vendor, but prompt behavior, quotas, data handling, and availability cannot be finalized until selection. The assignment does not define user-data sharing with the model; do not send private platform records without an explicit decision.

## 9. ADR-008 — Image hosting

- **Status:** Proposed (provider and upload mode TBD)
- **Context:** The assignment requires image uploads and permits Cloudinary or another suitable hosting service. Some image fields, including category images, are required; profile, waste, and collection-proof images are optional where specified. Format and size limits remain TBD in the requirements.
- **Decision:** Use Cloudinary as the proposed candidate, not a finalized provider. Confirm provider account/access and upload flow before implementation; retain the assignment's required/optional field distinctions and obtain unresolved file constraints.
- **Alternatives considered:** Another suitable image-hosting service as allowed by the assignment; local-only storage is not the stated hosting direction.
- **Consequences and trade-offs:** A managed image host is aligned with the assignment's suggested stack. Provider configuration, upload authorization, format/size limits, and data-retention behavior remain unresolved; the application must not treat an untrusted browser upload as validated content.

## 10. ADR-009 — Dashboard chart library

- **Status:** Proposed
- **Context:** The assignment requires simple dashboard charts and lists Recharts among additional tools. The specific chart library is not mandated.
- **Decision:** Use Recharts as the proposed charting library if it fits the selected React/Next.js setup and required charts. Validate version compatibility and the needed chart types during implementation planning.
- **Alternatives considered:** Another React-compatible chart library or lightweight custom chart presentation; assignment does not specify a required library.
- **Consequences and trade-offs:** Recharts aligns with the supplied tool list, but is an additional dependency and should be retained only if it materially supports the dashboard work. Reporting definitions remain TBD in the requirements and are not resolved by selecting a chart library.

## 11. ADR-010 — Form and validation libraries

- **Status:** Proposed
- **Context:** React Hook Form and Zod are explicitly optional in the assignment. Input validation is required, but the requirements do not mandate these libraries. Operational numeric bounds and upload constraints remain TBD.
- **Decision:** Propose React Hook Form for frontend form state and Zod for reusable input validation where useful. Server-side validation remains authoritative; using these libraries does not settle any unspecified business constraints or replace backend checks.
- **Alternatives considered:** Native React/HTML form handling and another validation approach; no form library. These remain valid because the assignment marks the named libraries optional.
- **Consequences and trade-offs:** May reduce repetitive form-state and validation work, but adds dependencies and does not itself enforce authorization, ownership, or trusted server-side business rules. Confirm compatibility with the selected TypeScript, Next.js, and Express versions before adoption.

## 12. Decisions requiring approval or clarification

1. Confirm TypeScript rather than the assignment-permitted JavaScript for frontend and backend.
2. Confirm shadcn/ui rather than DaisyUI, HeroUI, or custom Tailwind components.
3. Keep production Better Auth URL, shared secret, and MongoDB database settings aligned with the accepted live-session integration (ADR-005).
4. Select exactly one payment gateway and answer the associated payment questions in GAP-02.
5. Confirm Gemini or another AI provider; clarify any model data-sharing constraints if needed.
6. Confirm Cloudinary and the upload mode, accepted image constraints, and account availability.
7. Confirm Recharts and the optional React Hook Form/Zod choices, or omit them to minimize dependencies.

## 13. Decision log maintenance

Statuses describe decision maturity, not implementation completion. **Proposed** is a recommendation awaiting approval; **TBD** means evidence or an explicit choice is insufficient. No ADR in this document is **Accepted** or **Rejected**. Once a decision is explicitly approved, update its status, rationale, alternatives, and consequences here; do not rewrite the assignment's requirements to match an unapproved recommendation.
