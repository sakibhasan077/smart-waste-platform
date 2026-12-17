# Deployment and Environment Configuration Plan

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed deployment plan; no hosting provider or production topology is approved. Requirements readiness remains **Not Ready**.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Related plans:** [SYSTEM-ARCHITECTURE.md](../02-system-architecture/SYSTEM-ARCHITECTURE.md), [ARCHITECTURE-DECISION-RECORDS.md](../10-decisions/ARCHITECTURE-DECISION-RECORDS.md), [TESTING-STRATEGY.md](../07-testing/TESTING-STRATEGY.md), [IMPLEMENTATION-ROADMAP.md](../06-implementation/IMPLEMENTATION-ROADMAP.md).

This plan proposes a modest deployment approach for the assignment. Candidate vendors and operational safeguards below are recommendations, not client requirements or accepted ADR decisions. Confirm vendor availability, account access, service limits, pricing, region, and framework compatibility before relying on them. No secrets or actual demo credentials belong in this document or source control.

## 1. Deployment Architecture Overview

Deploy a browser-facing Next.js application, an Express.js API, and MongoDB as distinct logical services. The browser communicates with the frontend and the API over HTTPS. The API is the only application component that accesses MongoDB and holds server credentials for payment, AI, and image services. Better Auth placement and its JWT integration with Express remain **TBD** (ADR-005); do not deploy protected workflows until that arrangement is verified.

```mermaid
flowchart LR
    Browser[Customer / Operator / Admin browser]
    FE[Next.js frontend\nHosting provider TBD]
    API[Express API\nHosting provider TBD]
    Auth[Better Auth\nPlacement and JWT contract TBD]
    DB[(MongoDB\nManaged or hosted provider TBD)]
    Pay[One gateway\nSSLCommerz or Stripe — TBD]
    Media[Cloudinary or suitable image host — TBD]
    AI[Gemini or suitable AI provider — TBD]

    Browser -->|HTTPS| FE
    FE -->|HTTPS / bearer JWT| API
    FE <--> Auth
    API --> Auth
    API --> DB
    API <--> Pay
    API <--> Media
    API <--> AI
```

The production API must enforce authentication, RBAC, resource ownership, request validation, backend fee calculation, and server-side payment verification regardless of frontend or hosting provider. The MongoDB service must not be directly exposed to browsers. HTTPS, restricted database network access, and provider-specific callback configuration are proposed safeguards; exact configuration is TBD.

## 2. Hosting Recommendations (Proposed)

| Component | Candidate recommendation | Rationale and conditions |
|---|---|---|
| Next.js frontend | **Vercel — Proposed**; alternatively a Node-capable host that supports the selected Next.js rendering/runtime approach. | A managed Next.js deployment can simplify preview and production releases. Confirm whether required server-rendered behavior, environment separation, domain setup, and the project's selected Next.js version are supported by the chosen plan. |
| Express.js backend | **Render Web Service — Proposed**; alternatively another Node.js application host capable of persistent HTTP services. | Provides a straightforward hosted Node/Express service. Confirm build/start configuration, availability behavior, process/runtime limits, health checks, region, and webhook reachability. Avoid a sleeping/free tier for production payment callbacks unless its wake-up and reliability behavior is acceptable. |
| MongoDB | **MongoDB Atlas — Proposed**; alternatively a managed MongoDB-compatible service approved by the owner. | A managed database reduces assignment-scale operations. Confirm selected region, network controls, authentication, backup/restore features and cost before production use. |

These vendors are candidates only. The assignment specifies MongoDB and application capabilities, not hosting providers. Select a topology that puts frontend, API, and database in compatible regions where practical, without claiming a latency target that has not been defined. Provider selection, plan/tier, region, custom domains, billing owner, and support expectations remain **TBD**.

## 3. Environments

Use isolated configuration and data for each environment; never point a development or test build at production data.

| Environment | Purpose | Data and integrations |
|---|---|---|
| Local development | Individual development and integration. | Local or isolated non-production MongoDB; synthetic records; mocked external services or provider sandbox credentials. Local secret files are ignored by Git. |
| Testing / preview | Review integrated changes and conduct acceptance/regression checks before production. | Separate test database and synthetic data; payment sandbox only; controlled AI/image credentials or test doubles. Preview deployments must not inherit production secrets. Whether to maintain a long-lived staging environment is **TBD**. |
| Production | Assignment demonstration and real deployed application. | Production database and separately issued production credentials. Use provider sandbox mode unless real transactions are explicitly required and authorized; exact payment mode is **TBD**. No test fixtures or real customer data in demonstration accounts. |

Provider-specific preview/staging features and the number of deployed environments depend on selected plans and are not infrastructure requirements.

## 4. Environment Variable and Secret Management

Keep an environment-variable **name inventory** in implementation documentation or an example file when that is later authorized; example values must be placeholders only. Store actual values in the selected host's protected environment/secret settings or an approved secret manager. Do not commit `.env` files, print values in build logs, expose them in screenshots, or share credentials through this plan. Limit each credential to the service and environment that needs it, rotate exposed credentials, and redeploy/restart as the host requires after a change.

| Variable category | Frontend / public configuration | Backend-only configuration |
|---|---|---|
| Frontend/API addresses | Public frontend origin and public API base URL may be included in browser-visible build configuration when needed. Values are not secrets. | Canonical frontend origin(s), API public/base URL, and allowed-origin list for CORS. Exact variable names and URL format are **TBD**. |
| Authentication | No signing key, private key, database credential, or server session secret may use a client-exposed prefix. | Better Auth secret/key material, JWT/JWKS verification settings, issuer/audience, token/session configuration, and any required auth-provider credentials. Exact Better Auth topology and names are **TBD**. |
| Database | No MongoDB URI or database credential in client code. | MongoDB connection URI, database name if separately configured, and least-privilege database credentials. Values differ by environment; network allow-list/private connectivity should be used where available. |
| Payment gateway | Public redirect/result URLs only when needed; never private credentials or signing secrets. | Selected provider credentials, callback/signature verification material, and sandbox/production mode settings. Provider remains **TBD** (SSLCommerz or Stripe; exactly one). |
| Gemini / AI | No AI provider key. | Gemini key or the selected provider's credential; use a server-side integration only. Gemini remains **Proposed**, not approved (ADR-007). |
| Cloudinary / image host | Only explicitly public identifiers or restricted upload parameters if the eventual upload design requires them. | API secret and signing credentials; exact upload mode and provider remain **TBD** (ADR-008). |
| Other runtime configuration | No sensitive configuration. | Runtime mode, log level, port, and operational settings as needed; exact inventory is an implementation decision. Do not put secrets in general-purpose configuration files. |

Next.js variables intentionally exposed to browser bundles (commonly prefixed `NEXT_PUBLIC_`) must contain public values only. Treat all client code, static assets, source maps, and browser network responses as public. Never place private keys in a frontend variable merely because the hosting dashboard encrypts its stored value.

## 5. CORS, URLs, Domains, and TLS

- Choose and record the deployed frontend origin and backend API origin separately. Exact URLs and custom domains are **TBD** until hosting is approved.
- Configure Express CORS to allow only the exact required frontend origins per environment. Do not use a permissive wildcard with credentialed requests. Allowed methods/headers and cookie behavior depend on the approved Better Auth integration and remain **TBD**.
- Configure public API base URLs consistently for local, preview/testing, and production builds. Avoid hardcoding preview URLs into production configuration.
- Configure Better Auth trusted origins and provider callback/redirect URLs to match the deployed origins after ADR-005 is resolved. Register payment callback/return URLs with the selected gateway only after provider selection and verification protocol are approved.
- Use HTTPS for public frontend, API, auth, and payment callbacks in deployed environments. TLS termination, certificate ownership/renewal, DNS owner, and custom-domain selection are **TBD**.
- Restrict MongoDB ingress to the backend runtime or a narrowly controlled administrative path. Do not allow unrestricted public database access.

## 6. Build and Deployment Workflow

The workflow is a proposal; no CI workflow, deployment configuration, or application code is created by this document.

1. Keep frontend and backend changes in the approved GitHub repository; review changes before merge/deploy. Repository URL is an assignment deliverable but has not been supplied here.
2. Validate required checks in the testing plan on a non-production branch/preview: build/type checks, unit/integration/API checks, and critical end-to-end/security regression. Do not claim release readiness while requirements-dependent cases remain blocked by TBDs.
3. Build the frontend and backend using the selected host's configured commands and pinned, compatible runtime/dependency versions. Run configuration validation at startup/build without printing secret values.
4. Deploy API and frontend to a preview/testing environment with isolated test configuration. Verify auth/JWT, CORS, MongoDB connectivity, callback reachability, and provider sandbox setup before the production release.
5. Apply any approved database changes using a separately reviewed and reversible release procedure; this plan does not specify migrations or schemas.
6. Deploy the backend and frontend using the provider's supported release process. Confirm service health, basic public navigation, role access, core collection workflow, and payment sandbox verification after deployment.
7. Promote/release to production only after the checklist below is satisfied and unresolved business behavior is explicitly handled. Keep deployment logs free of credentials and personal/payment data.

Whether releases are manual, branch-triggered, or CI/CD-controlled; the required approvers; dependency pinning policy; and zero-downtime expectations are **TBD**. Avoid combining unrelated changes in a last-minute release.

## 7. Database Backup and Recovery

The assignment does not state backup frequency, retention, recovery objectives, or operational ownership. These must be set by the project owner before production data is accepted.

- Prefer managed, automated backups for the production database if supported by the selected MongoDB host and approved plan. Candidate feature availability and cost must be checked for the selected tier.
- Define backup frequency, retention period, encryption/access controls, restoration owner, and target recovery point/time (**RPO/RTO**) as **TBD**; do not imply a service-level guarantee here.
- Ensure backups are isolated from ordinary application credentials and restrict restore/delete privileges.
- Document and periodically rehearse a restore into a non-production environment; verify application connectivity and representative request/payment records after restore.
- Use a pre-change backup or an equivalent recovery point before a risky production data change, where supported.
- Define recovery procedures for database loss, accidental deletion, credential compromise, and provider outage. Payment reconciliation after restore/outage must follow the selected gateway's verified transaction history and confirmed business rules; do not infer payment state from a browser return.
- Images hosted externally and database records may have different backup/retention behavior; confirm how image references and their hosted assets are recovered or removed.

No specific backup vendor feature, retention duration, or recovery guarantee is approved by this plan.

## 8. Logging, Monitoring, and Health Checks

Operational logging and monitoring are proposed deployment safeguards; required metrics, alert thresholds, retention, and monitoring provider are **TBD**.

- Emit structured application logs to the hosting provider's protected log facility or another approved sink. Include useful request/error context while redacting passwords, bearer tokens, auth secrets, database URIs, payment credentials, full payment authentication data, and unnecessary personal information.
- Monitor frontend availability, backend process/health, database connectivity, failed deployment/build events, and payment/AI/image integration failures to the extent supported by selected providers.
- A lightweight backend liveness/readiness check is recommended for operations. It should not disclose secrets or internal topology; exact route, response, and whether it checks dependencies are **TBD**.
- Provide actionable alerts to a named owner for sustained outage or critical payment verification failure; alert channel, thresholds, and on-call expectation are **TBD**.
- Retain logs only as long as needed for troubleshooting and approved operational requirements; log retention and privacy policy are **TBD**.
- Distinguish a service process being reachable from the correctness of business state. Payment success must always come from server-side provider verification.

## 9. Production Security Checklist

- [ ] Use HTTPS for frontend, API, authentication, and provider callbacks.
- [ ] Keep production and non-production credentials separate; restrict access to deployment settings and rotate exposed secrets.
- [ ] Keep MongoDB and all private provider credentials off the frontend; restrict database network access and use a least-privilege application account.
- [ ] Verify the approved Better Auth/JWT arrangement; enforce backend token verification, role authorization, Customer resource ownership, and Operator assignment ownership.
- [ ] Configure exact CORS/trusted origins; remove temporary preview origins and debug access before release.
- [ ] Select exactly one payment gateway; verify provider transactions on the server, prevent replay/duplicate success, and never trust client return pages as payment proof.
- [ ] Ensure AI and image-provider credentials are backend-only and upload constraints/authorization follow approved requirements.
- [ ] Disable debug/verbose sensitive logging in production; redact tokens, passwords, payment data, and secrets from errors and logs.
- [ ] Apply approved runtime/dependency updates and remove unused credentials and services.
- [ ] Confirm backups, access controls, restoration procedure, and accountable owners before relying on production persistence.
- [ ] Restrict demo accounts to synthetic records and least privilege; reset demo passwords outside source control and do not publish them in a public repository.

This list is a recommended operational gate, not a claim of implemented or certified security controls.

## 10. Deployment Verification and Rollback

### Verification after deployment

1. Confirm frontend and API resolve on intended HTTPS origins and CORS permits only the approved frontend.
2. Confirm backend health and MongoDB connectivity without exposing credentials.
3. Confirm Guest public pages load; verify registration/login and protected route behavior for Customer, Operator, and Admin using demo accounts.
4. Verify backend role/ownership restrictions and a representative request lifecycle using synthetic data.
5. In the gateway sandbox, confirm callback reachability, server-side transaction verification, failure handling, and duplicate/replay protection. Do not run live charges for a smoke test without explicit authorization.
6. Confirm image upload and AI behavior with non-sensitive test content, including safe handling of provider errors.
7. Review deployment logs for errors and secret/PII leakage; capture release commit, environment, verification results, and known blocked/TBD items.

### Rollback and recovery

- Keep the last known-good application release identifiable and use the hosting provider's supported rollback/redeploy mechanism if a deployment breaks required behavior. Confirm current provider rollback capabilities before selecting it.
- Roll back application code/configuration separately from database data. Do not automatically reverse a database change or restore a backup without assessing whether it would discard valid requests or verified payment records.
- For suspected payment-state inconsistency, pause further payment actions if operationally possible, reconcile against the provider's server-verifiable transaction record, and apply only the approved recovery rule. Exact runbook and authority are **TBD**.
- Record incident owner, decision, affected release, and recovery outcome. Incident response roles and notification obligations are **TBD**.

## 11. Final Submission Checklist

The assignment explicitly expects the following submission items. Populate these only when actual, reachable and verified; no values are currently supplied by this plan.

- [ ] **Live frontend URL:** TBD
- [ ] **Live backend URL:** TBD
- [ ] **GitHub repository URL:** TBD
- [ ] **Admin demo credentials:** provision a dedicated demo account; deliver credentials through the approved private submission channel, not this document or a public repository. Account/secret: TBD.
- [ ] **Operator demo credentials:** provision a dedicated demo account with synthetic assigned data; deliver privately. Account/secret: TBD.
- [ ] **Customer demo credentials:** provision a dedicated demo account with synthetic request/payment history; deliver privately. Account/secret: TBD.
- [ ] Confirm all demo credentials work, have only intended roles, and do not expose production/customer data.
- [ ] Confirm public frontend, API, required workflows, and integration behavior are reachable and smoke-checked.
- [ ] Record unresolved requirement/architecture decisions and any blocked behaviors rather than implying they are complete.

## 12. Unresolved Deployment Decisions

1. Hosting providers, plans/tiers, regions, ownership, cost, custom domains, DNS, and TLS management.
2. Better Auth placement, JWT issuer/audience/key lifecycle, trusted origins, and deployment integration (ADR-005).
3. Payment gateway choice, production versus sandbox mode, callback protocol, currency, timeout/recovery, and account readiness (ADR-006 and GAP-02).
4. AI provider and data/context policy; image provider and upload mode/account readiness (ADR-007/ADR-008).
5. Environment count, preview/staging policy, deployment triggers/approvals, and required build/runtime configuration.
6. Backup frequency/retention, RPO/RTO, restore testing, monitoring/alerting, log retention, service availability, and incident ownership.
7. Live URL and GitHub repository submission values and secure demo-account provisioning/delivery.

The requirements gap analysis remains **Not Ready**. Hosting a build does not resolve the lifecycle, payment, or other client clarification items listed in [REQUIREMENTS-GAP-ANALYSIS.md](../01-requirements/REQUIREMENTS-GAP-ANALYSIS.md). Keep affected behaviors blocked or explicitly disclosed until resolved.
