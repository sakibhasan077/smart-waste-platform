# Project Initialization & Repository Structure Plan

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed plan only; no repository or application has been initialized. Technology decisions remain subject to the status recorded in [Architecture Decision Records](../10-decisions/ARCHITECTURE-DECISION-RECORDS.md). Requirements readiness is **Not Ready**.  
**Source of assignment requirements:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Related plans:** [IMPLEMENTATION-ROADMAP.md](./IMPLEMENTATION-ROADMAP.md), [AI-AGENT-WORKFLOW.md](../09-agent-coordination/AI-AGENT-WORKFLOW.md)

This document proposes a minimal repository and setup sequence. It does not approve TBD decisions, initialize a project, or duplicate the detailed frontend, backend, API, database, or deployment designs.

## 1. Repository Strategy

**Recommendation — single repository (proposed monorepo):** keep the Next.js client and Express API in one GitHub repository, in distinct `apps/web` and `apps/api` directories, with documentation remaining under `docs/`.

This is appropriate for the assignment-scale team and coupled end-to-end workflow: one review can track compatible frontend/API changes, requirements and documentation remain alongside implementation, and shared conventions can be maintained without coordinating separate repository permissions and releases. It does not require sharing runtime code or deploying the applications together; frontend and backend remain independently buildable and deployable.

Separate repositories are a valid alternative if independent ownership, access controls, or release cadence become project constraints. No such need is documented. The repository strategy is a recommendation, not an assignment requirement or accepted ADR. Confirm it before initialization.

## 2. Proposed Root and Application Structure

```text
smart-waste-platform/
├── apps/
│   ├── web/                 # Next.js App Router frontend
│   └── api/                 # Express.js HTTP API
├── docs/                    # Existing project documentation and assignment brief
├── .gitignore               # Root ignore rules; exclude local secrets/build output
├── README.md                # Setup entry point and links to authoritative docs
├── package.json             # Root scripts/tooling only if a workspace is approved
└── [lockfile]               # Exactly one, for the approved package manager
```

The structure is deliberately small. Do not add a `packages/shared` workspace, monorepo framework, separate worker, or deployment subproject unless a concrete need is established and approved. If a root workspace is not selected, each app may maintain its own package manifest and lockfile; avoid multiple competing package managers. Exact root scripts, workspace tooling, app internals, and package-manager choice are **TBD**.

### Responsibility boundary

| Area | Owns | Must not own |
|---|---|---|
| `apps/web` | Pages/layouts, accessible UI, client-side interaction, presentation state, frontend validation and API consumption. | Trusted fee calculation, payment verification, authorization decisions, direct database access, or provider secrets. |
| `apps/api` | Express endpoints, authentication-token verification integration, RBAC and ownership checks, authoritative validation/business rules, MongoDB/Mongoose access, payment verification, and server-side AI/image integrations. | Browser presentation or trusting client-computed fees, role claims, or payment-success screens as authoritative. |
| `docs/` | Requirements, decisions, architecture, UX, delivery, testing, deployment, and coordination references. | Implementation source of truth when it conflicts with the assignment or an explicitly approved decision. |

## 3. Frontend Initialization

The proposed frontend baseline follows the project architecture and ADRs, subject to approval:

- **Next.js App Router** for the web application.
- **TypeScript** (proposed; assignment permits TypeScript or JavaScript).
- **Tailwind CSS** for styling (assignment-listed).
- **shadcn/ui** as the proposed component approach; the assignment also permits DaisyUI or HeroUI, so this is not finalized.
- Keep public pages and Customer, Operator, and Admin dashboards in the same frontend app with separate route groups/layouts as described in [FRONTEND-ARCHITECTURE.md](../02-system-architecture/FRONTEND-ARCHITECTURE.md).
- Keep protected business operations enforced by the backend, regardless of frontend route guards.

Do not add a separate state-management, animation, or chart library during initialization without a demonstrated need. Recharts and Framer Motion are optional/proposed choices, not initialization prerequisites.

## 4. Backend Initialization

The proposed backend baseline follows the assignment and current architecture plan, subject to ADR status:

- **Node.js + Express.js + TypeScript** (TypeScript is proposed; assignment permits JavaScript).
- **MongoDB + Mongoose**; MongoDB is assignment-required, Mongoose is listed in the proposed stack.
- Initialize a single API application with modular feature boundaries, not microservices.
- Establish configuration loading, centralized safe errors, request validation, logging, and a minimal health check before business modules.
- Keep authentication responsibilities coherent: Better Auth integration and Express JWT verification are mandatory capabilities, but their exact mounting/issuer/verification arrangement is **TBD** in ADR-005. Do not wire protected features to an assumed token contract.
- Keep fees, role/ownership checks, payment verification, and workflow transitions under backend control.

See [BACKEND-ARCHITECTURE.md](../02-system-architecture/BACKEND-ARCHITECTURE.md) and [API-ARCHITECTURE.md](../04-api/API-ARCHITECTURE.md) for module/API planning; this plan does not define implementation internals.

## 5. Dependency Inventory by Purpose

This is a purpose-based shortlist, not an instruction to install packages. Confirm supported versions, compatibility, licensing, and necessity together before adding dependencies. Assignment-required capabilities remain required even if an optional library is not selected.

| Purpose | Candidate dependencies / capability | Status and constraint |
|---|---|---|
| Frontend runtime and language | Next.js, React, TypeScript | Next.js is assignment-listed; TypeScript is proposed over permitted JavaScript. Versions TBD. |
| Styling and components | Tailwind CSS; shadcn/ui component primitives | Tailwind is assignment-listed; shadcn/ui is one proposed choice among allowed options. |
| Backend runtime and HTTP | Node.js, Express.js, TypeScript | Node.js/Express are assignment-listed; TypeScript is proposed. |
| Database access | MongoDB driver through Mongoose | MongoDB required; Mongoose proposed/listed. Auth adapter/data ownership compatibility remains TBD. |
| Authentication | Better Auth, MongoDB adapter, JWT integration/verifier | Required capabilities. Exact packages, placement, and JWT/JWKS contract must follow approved ADR-005. |
| Forms and validation | React Hook Form, Zod | Optional assignment tools; proposed only if useful. Backend validation remains authoritative. |
| Payment | Exactly one provider SDK/integration: SSLCommerz **or** Stripe | Provider TBD (ADR-006); do not install both speculatively. Server-side verification required. |
| AI assistant | Gemini SDK/API client or another selected suitable provider | Gemini proposed, provider TBD (ADR-007); server-side key only. |
| Images | Cloudinary SDK/API client or selected suitable image host | Cloudinary proposed, provider/upload mode TBD (ADR-008). |
| Dashboard charts | Recharts | Proposed optional tool (ADR-009); add only for required dashboard charts after compatibility check. |
| Quality and development | TypeScript compiler/type checks, formatter/linter, test runner and browser test tooling | Select tools/versions in implementation setup; prefer a minimal compatible set. Exact choices are TBD in the testing plan. |

Avoid adding a second UI kit, redundant schema validators, a global state library without need, a monorepo framework by default, or unused provider SDKs. Package names above identify technology candidates and are not a version pin or lockfile.

## 6. Development Tools and Code Quality Configuration

Propose a consistent baseline for both apps while allowing app-specific configurations:

- Pin supported Node.js and package-manager versions after team/provider compatibility is checked; record them in repository documentation/configuration once approved.
- Choose one package manager and commit only its lockfile. Exact choice is **TBD**.
- Use TypeScript strictness appropriate to the approved baseline; enable repeatable type-check and production-build commands.
- Configure a formatter and linter with shared conventions; avoid overlapping rules that produce conflicting output. Exact tools and rule set are **TBD**.
- Add automated unit/integration/browser test tools according to [TESTING-STRATEGY.md](../07-testing/TESTING-STRATEGY.md); do not make test tooling a reason to add unrelated runtime dependencies.
- Keep `.env` files and generated output out of Git; provide placeholder-only environment examples only when project initialization is approved.
- Add root scripts only if a root workspace is approved. Keep frontend and backend build, development, type-check, and test commands independently runnable.
- No CI workflow is prescribed here; trigger, required checks, and release approvals remain **TBD** in the deployment plan.

## 7. Environment Variable Name Templates

Names below are illustrative candidates, not a finalized contract. Include only variables actually consumed by the approved integration; keep real values in local ignored files or protected host secret settings. **Never commit real values or expose server-only values to browser code.** Exact Better Auth/JWT variable names depend on ADR-005; the payment provider determines its own credential names.

```dotenv
# Frontend — public values only; Next.js browser-exposed variables use NEXT_PUBLIC_ deliberately
NEXT_PUBLIC_API_BASE_URL=
NEXT_PUBLIC_APP_URL=

# Backend runtime and origins
NODE_ENV=
PORT=
FRONTEND_ORIGIN=
API_BASE_URL=
ALLOWED_ORIGINS=

# Database — backend only
MONGODB_URI=

# Authentication — backend/auth runtime only; exact names and topology TBD
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=
JWT_ISSUER=
JWT_AUDIENCE=
JWT_JWKS_URL=

# Payment — include one provider's names only after selection; backend only
PAYMENT_PROVIDER=
SSLCOMMERZ_STORE_ID=
SSLCOMMERZ_STORE_PASSWORD=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# AI and image hosting — backend only
GEMINI_API_KEY=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

The SSLCommerz and Stripe name examples are alternatives, not an instruction to configure both. Do not prefix secrets with `NEXT_PUBLIC_`. Do not place private keys, database credentials, JWT signing material, payment secrets, Gemini keys, or Cloudinary API secrets in frontend variables. Avoid logging values. The exact environment inventory, provider-specific names, and validation behavior are **TBD**.

## 8. Setup Sequence and Dependency Order

1. **Readiness and approval gate:** review assignment, requirements gap analysis, roadmap, architecture, and ADRs. Obtain owner decisions for repository strategy and minimum stack baseline; do not treat Proposed/TBD as accepted. Resolve ADR-005 enough to define protected-request token verification before implementing auth-dependent work.
2. **Repository convention:** approve single-repository/workspace approach, package manager, runtime version, branch protections, and root/app scripts. Preserve the existing docs and assignment brief.
3. **Frontend foundation:** initialize the approved Next.js App Router app, TypeScript, Tailwind, and selected component primitives; establish public/dashboard shells and shared design tokens as separately authorized implementation work.
4. **Backend foundation:** initialize the approved Node/Express/TypeScript app; establish configuration, safe error handling, validation boundary, logging, and health endpoint.
5. **Persistence:** configure an isolated non-production MongoDB connection and Mongoose only after access and data-boundary decisions are approved; do not use production credentials for development.
6. **Cross-app contract:** align API base URL, CORS/trusted origins, request/response conventions, and local startup without embedding secrets in the frontend.
7. **Authentication gate:** implement Better Auth and Express JWT verification only against the approved issuer/audience/key/claims and MongoDB adapter arrangement. Verify role and resource ownership enforcement server-side.
8. **External integrations:** add only the selected payment provider (sandbox), selected AI provider, and image host after account readiness, environment configuration, and required business clarifications. Keep integrations server-side where specified.
9. **Quality checks:** run the agreed build/type-check and testing levels; use synthetic data and provider sandboxes/mocks. Complete health and critical workflow checks before considering deployment.

The detailed implementation phases and workflow dependencies are in [IMPLEMENTATION-ROADMAP.md](./IMPLEMENTATION-ROADMAP.md). The five-day window recorded there is compressed; completing setup does not resolve the roadmap's requirements readiness or guarantee delivery.

## 9. Initial Health-Check and Verification Steps

After initialization is later authorized, verify at minimum:

1. Frontend and backend can each start from documented commands and can be built/type-checked independently.
2. The frontend public shell renders and its configured API base URL is non-secret and appropriate to the selected environment.
3. The backend health/liveness check responds without disclosing credentials, internal topology, or personal data. Whether readiness also tests MongoDB remains **TBD**; database failure must not be misreported as healthy if the check claims dependency readiness.
4. Backend connects only to the intended non-production MongoDB instance using server-side credentials; browsers cannot connect directly to MongoDB.
5. CORS permits only the configured local frontend origin(s), not an unrestricted wildcard for credentialed traffic.
6. Missing/invalid configuration fails safely with actionable, redacted errors; secrets, tokens, and payment data do not appear in logs or client bundles.
7. Protected API requests reject absent/invalid tokens once the approved JWT arrangement exists; role and ownership checks are server enforced.
8. External payment, AI, and image integrations use sandbox/test credentials or test doubles where available; no real payment is initiated as an initialization smoke check.
9. `.gitignore` excludes local environment files and build artifacts; inspect the staged change set to ensure no secret, generated artifact, or unrelated file is included.

These are proposed initialization checks, not evidence that any application exists or has passed them.

## 10. Git Initialization and Branch Strategy (Proposed)

- Preserve existing repository history and working files. Do not reinitialize Git or alter Git configuration as part of this plan.
- Keep `main` as the reviewed integration/release branch; work on short-lived task branches such as `feat/customer-request`, `fix/payment-verification`, `docs/project-initialization`, or `chore/tooling`.
- Use pull requests for integration, with a concise scope, linked requirements/decision references, review, and relevant automated checks. Do not merge changes that introduce unapproved requirements or architecture.
- Prefer small, logically scoped commits with imperative messages, e.g. `docs: add project initialization plan`; exact conventional prefix policy is proposed and can be adapted to existing repository practice.
- Do not commit secrets, local `.env` files, provider credentials, personal payment data, or generated build output. Review staged files before each commit.
- Branch protections, required reviewers/checks, squash/rebase policy, release tagging, and CI triggers are **TBD**; these conventions are proposals only and have not been executed.

## 11. Unresolved Decisions and Initialization Blockers

1. Requirements remain **Not Ready**; business lifecycle and validation questions listed in the gap analysis must not be silently filled in during setup.
2. Confirm single repository versus split repositories and whether a root workspace is warranted.
3. Confirm TypeScript on both sides, shadcn/ui, Mongoose, and optional React Hook Form/Zod, Recharts, and animation choices; existing ADRs mark these Proposed, not Accepted.
4. Resolve Better Auth placement, MongoDB adapter ownership, JWT issuer/audience/key verification and claims contract (ADR-005) before protected API implementation.
5. Select exactly one payment gateway (SSLCommerz or Stripe); confirm account readiness and sandbox/currency/callback details before adding its integration.
6. Confirm Gemini versus another suitable AI provider and Cloudinary versus another suitable image host; upload mode and constraints remain TBD.
7. Select Node.js version, package manager, lockfile/workspace tooling, lint/format/test tools, and dependency version policy.
8. Confirm local, preview/testing, and production configuration ownership, health-check semantics, and exact environment variable names.
9. Confirm GitHub repository ownership, branch protection, CI/release process, and approval roles.

No dependency installation, repository initialization, application code, folders, or configuration changes are performed by this plan.
