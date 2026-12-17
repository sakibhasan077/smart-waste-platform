# AI Agent Coordination & Development Workflow

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed team workflow; roles and conventions are not client requirements.  
**Sources:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf), [IMPLEMENTATION-ROADMAP.md](../06-implementation/IMPLEMENTATION-ROADMAP.md), [SYSTEM-ARCHITECTURE.md](../02-system-architecture/SYSTEM-ARCHITECTURE.md), [TESTING-STRATEGY.md](../07-testing/TESTING-STRATEGY.md), and [ARCHITECTURE-DECISION-RECORDS.md](../10-decisions/ARCHITECTURE-DECISION-RECORDS.md).

This document proposes how human developers and AI agents coordinate work. It does not authorize implementation, change requirements, settle any **TBD**, or make proposed architecture decisions accepted. Requirements readiness is currently **Not Ready**. The assignment deadline is 22 December 2026; agents should prioritize roadmap P0 workflows and expose schedule risks early without silently dropping mandatory scope.

## 1. Agent Development Principles

- **Source of truth:** The assignment PDF is primary for client requirements. Approved client clarifications and explicitly approved decisions may refine it. Requirement documents preserve the agreed interpretation; architecture, database, API, UX, roadmap, testing, and deployment plans guide implementation only within that scope.
- **Traceability:** Identify relevant FR, NFR, BR, UC, ADR, and gap-analysis references in task notes, implementation reports, and tests where applicable. Preserve identifiers exactly.
- **Bounded ownership:** Each task has one accountable owner. Other agents may review or contribute only within an agreed scope and with explicit coordination.
- **Small, reviewable changes:** Make the narrowest coherent change that satisfies assigned acceptance criteria. Do not reformat, rename, or revise unrelated files.
- **Trusted boundaries:** The backend owns authorization, resource ownership, lifecycle enforcement, fee calculation, and payment verification. Frontend checks improve feedback but do not replace backend controls.
- **Evidence over claims:** Report tests actually performed and their results. Distinguish pass, fail, blocked, and not run; do not infer success from code inspection or an incomplete run.
- **No silent scope/decision changes:** An agent may not alter approved requirements, statuses, architecture, provider selections, or business behavior without approval from the designated project owner. Unresolved behavior stays marked TBD and affected work is blocked or explicitly scoped around it.
- **Deadline awareness:** Parallelize only work that has stable interfaces and independent ownership. Escalate blockers and integration risk as soon as identified; do not hide incomplete mandatory work behind polish.

## 2. Roles and Non-Overlapping Responsibilities

One person may fill more than one role on a small team, but tasks and review boundaries remain distinct. The Lead Agent may also implement a task only if that ownership is declared; it should not silently absorb another active agent's files.

### Lead Agent (integrator / task coordinator)

- Converts roadmap phases into bounded tasks with an owner, references, dependencies, acceptance criteria, file scope, and expected evidence.
- Checks readiness and source documents before dispatch; flags gaps that affect implementation and requests owner decisions rather than guessing.
- Coordinates shared contracts between frontend and backend, assigns single ownership for shared files, and prevents simultaneous edits to the same paths.
- Integrates completed work, reviews cross-module behavior and security boundaries, resolves routine implementation coordination, and routes requirement/architecture changes for approval.
- Maintains an integration status: complete, in progress, blocked, or not started; tracks regression and release evidence.
- Does not independently resolve client-level TBDs or mark ADRs Accepted without explicit approval.

### Frontend Agent

- Owns Next.js App Router UI, role layouts/navigation, responsive presentation, reusable visual components, frontend forms, and user feedback states as delegated.
- Follows the page inventory and design system; treats route proposals and visual preferences according to their documented status.
- Uses API contracts as defined; reports mismatches instead of inventing endpoints or response semantics.
- Implements client validation for usability only; never treats client-supplied role, fee, payment success, ownership, or lifecycle state as authoritative.
- Does not change backend business rules, database design, provider configuration, or shared API contracts without coordination and approval.

### Backend Agent

- Owns Express/TypeScript API modules, trusted business rules, authorization and ownership checks, validation, persistence integration, and external-service adapters as delegated.
- Follows the API, database, architecture, and ADR documents; preserves exact status values and approved transitions.
- Keeps fee calculation and payment verification server-controlled; handles duplicate successful payment prevention and conflicting assignment protections as documented.
- Does not invent unresolved lifecycle or recovery behavior, change frontend route/design decisions, or select providers/dependencies without approval.

### QA / Testing Agent

- Owns test planning, test implementation when explicitly assigned, test execution, reproducible evidence, defect reports, and regression recommendations.
- Derives cases from FR/NFR/BR/UC and the testing strategy; prioritizes authentication, role/resource ownership, lifecycle, fee integrity, payment verification/idempotency, recycling reconciliation, and responsive behavior.
- Uses synthetic data and provider sandboxes/mocks as appropriate; labels tests blocked by TBD and never presents assumption-based results as acceptance.
- Reports exact command/scope, environment, result, and relevant failure evidence. Does not change product behavior to make a test pass; coordinates fixes with the implementation owner.

### Documentation Agent

- Owns assigned documentation files and cross-document consistency checks; cites source IDs and separates assignment-backed statements, approved decisions, proposals, and TBDs.
- Updates traceability only with existing IDs; records conflicts and exact clarification questions rather than resolving them silently.
- Does not alter source requirements, architecture decisions, API contracts, schemas, or application code unless separately assigned and authorized.
- Verifies links, terminology, status names, and references to source documents before handoff.

## 3. Task Assignment and Handoff Workflow

### Assignment brief

Every delegated task should state:

1. **Objective and accountable owner** (one agent; reviewers named separately).
2. **Scope and exclusions**, including exact files/directories that may change.
3. **Source references**, including relevant assignment sections and requirement/decision IDs.
4. **Dependencies and interfaces** (upstream work, API shapes, shared contracts, external account/credential needs).
5. **Acceptance criteria and priority** (roadmap P0/P1/P2 where applicable).
6. **Unresolved questions/blockers** and whether work may proceed without them.
7. **Expected completion report and evidence.**

### Handoff sequence

1. The Lead confirms task readiness, assigns an owner, and records file ownership and dependencies.
2. The assignee inspects the relevant source documents and current workspace state before editing. If the source is contradictory, missing, or conflicts with an existing change, stop the dependent portion and report the exact evidence and question.
3. The assignee implements only the scoped work and runs only the validation requested/appropriate for the task. No agent should install dependencies, alter configuration, or run broad/destructive commands outside the assignment authorization.
4. The assignee sends the required completion report, lists changed files, and makes work reviewable in the agreed branch/worktree. No unannounced handoff of partially completed work.
5. A reviewer checks scope, requirements/IDs, security, failure handling, tests, and unrelated diff. The Lead integrates after review and resolves cross-module issues with the owners.
6. Run affected regression checks after integration. Record blocked/not-run checks and remaining decisions before release.

### Dependencies and parallel work

- Parallelize frontend shell and backend foundation only after shared conventions and the API boundary are sufficiently stable; use mocks or agreed contracts rather than independently inventing shapes.
- Admin and Customer surfaces may proceed in parallel after auth, catalog/request contracts, and shared API ownership are established.
- QA can prepare test cases from stable requirements while implementation proceeds, but tests depending on unresolved behavior remain blocked.
- Payment provider implementation, Better Auth/JWT integration, and recycling status transitions depend on owner decisions identified in ADRs and the gap analysis; do not work around them with undocumented assumptions.
- Keep end-to-end integration and deployment verification under a named Lead/integration owner to avoid duplicated environment changes.

## 4. File Ownership and Conflict Prevention

- A task brief names exact files or a bounded directory. The task owner is the sole editor for those paths until handoff; reviewers use comments or a separate review branch rather than making concurrent edits.
- Shared files (root config, route contracts, shared types, common layouts, package manifests, environment templates, and central documentation indexes) require explicit ownership and a coordinated edit window.
- Prefer isolated branches/worktrees for concurrent implementation. Do not create overlapping agents/tasks that write to the same file unless the Lead has divided ownership by clearly separable sections and agreed merge order.
- Before changing a file, inspect its current state and pending diff. Preserve user and other-agent work; never overwrite, reset, or discard unrelated changes.
- Keep commits focused and avoid formatting churn. If ownership is unclear or concurrent edits are found, pause that path, notify the Lead, and reconcile against both diffs before proceeding.
- Record cross-cutting changes in the task handoff; update source docs only when those files are explicitly in scope.

## 5. Documentation-First Development and Pre-Task Instructions

Before starting any task, every agent must:

1. Inspect the assignment PDF and the relevant existing requirements, business rules, architecture, API, database, UX, roadmap, testing, deployment, and ADR documents for that task.
2. Check current workspace status and assigned file scope; preserve existing or in-progress work.
3. Identify dependencies, owners, interface contracts, priorities, acceptance criteria, and relevant IDs.
4. Separate confirmed requirements from proposals and TBDs. Do not convert a proposal into an accepted decision through implementation alone.
5. Avoid unrelated edits and scope expansion. Ask for approval before major architectural changes, new infrastructure, major dependencies, provider selection, or behavior that changes user-visible business rules.
6. For ambiguity, state the exact question and impact. Continue only independent work; do not implement dependent behavior on an invented assumption.

Documentation changes should precede or accompany implementation when they establish the source of truth for a changed interface or approved behavior. Update only the relevant authorized document(s), preserve IDs, and maintain traceability. Documentation is not a substitute for implementing approved scope, and implementation must not silently rewrite the documentation to match accidental behavior.

## 6. Required Completion Report Format

Every agent task handoff must use this format and keep claims factual:

```text
Summary
- What was completed and what remains.

Files created/modified
- Exact paths and concise change description; state explicitly if none.

Implementation details
- Scope, important decisions, and requirement/decision IDs addressed.
- Identify any assumptions; do not conceal unresolved items.

Tests performed and results
- Commands/checks and environment; pass/fail/blocked/not run with concise evidence.
- If no tests were run, say so and give the reason when relevant.

Issues and unresolved decisions
- Blockers, conflicts, TBDs, risks, and owner/clarification needed.

Next recommended task
- One actionable next step with dependency/owner if known.
```

Documentation-only tasks should say “not applicable” for implementation/tests where appropriate and must not imply code validation occurred. A partial task must be reported as partial, not complete.

## 7. Code Review and Integration Workflow

- Reviewers compare the complete diff against task scope and acceptance criteria, not only the summary. Check requirement traceability, authorization boundaries, server-side validation, error paths, data integrity, responsive/loading/empty states, accessibility considerations, and tests as relevant.
- For code, require appropriate automated checks and targeted manual review. Do not claim tests passed unless their actual output supports that statement. QA documents blocked coverage separately.
- For docs, check PDF/source alignment, exact IDs and status vocabulary, consistent terminology across docs, explicit proposed/TBD labels, and no unrequested files.
- Resolve review feedback in the task owner's branch when possible. If a comment implies scope or requirement change, classify it as a decision request and obtain approval before implementing it.
- The Lead resolves integration conflicts based on the assignment, approved clarifications, and accepted ADRs. If those sources do not determine the answer, preserve alternatives/TBD and escalate; do not choose the most convenient implementation silently.
- After integration, run focused regression for touched workflows and cross-cutting auth/payment/data changes. Record release blockers and known limitations.

## 8. Git Branch and Commit Conventions (Proposed Only)

These conventions are suggestions for owner approval; this document does not create branches, commits, repository configuration, or hooks.

- Use short-lived branches such as `feature/customer-request`, `fix/payment-idempotency`, `docs/deployment-plan`, or `test/operator-ownership`.
- Keep one coherent task per branch where feasible; branch from the agreed integration branch and merge via reviewed pull request/change review.
- Suggested commit format: `type(scope): concise imperative summary`, with types such as `feat`, `fix`, `test`, `docs`, `refactor`, and `chore`; for example, `test(payment): cover duplicate callback handling`.
- Do not commit secrets, personal/payment data, local environment files, generated artifacts, or unrelated work.
- Agree the default branch, branch protection, merge strategy, review count, release tags, and commit convention before adopting them. No Git configuration is prescribed here.

## 9. Conflicting Agent Outputs

1. Pause integration of the conflicting area; do not silently pick a version or overwrite either change.
2. Compare both changes against task briefs, source requirements, accepted decisions, and exact acceptance criteria. Check whether the conflict is only implementation detail or changes observable behavior/contracts.
3. Ask each owner for a concise rationale, affected files/interfaces, and validation evidence. Keep unrelated work moving.
4. The Lead may resolve routine implementation differences that remain within approved architecture and requirements. For requirement interpretation, major architecture/dependency/provider choices, or unresolved business rules, escalate to the project owner for explicit approval.
5. Record the selected resolution in the appropriate existing decision/documentation source when authorized; retain rejected alternatives or rationale where material. Update downstream contracts/tests only after the resolution is agreed.
6. Re-run affected review and regression checks. If no authoritative answer exists, mark the item TBD and block dependent behavior.

## 10. Security and Secret-Handling Rules

- Never place passwords, tokens, JWT signing material, MongoDB URIs, payment gateway keys, Gemini keys, Cloudinary secrets, or other credentials in prompts, committed files, screenshots, public reports, test fixtures, or logs.
- Use environment-specific secret storage approved for the project; example files contain placeholder names/values only. Keep private values server-side and do not expose them via frontend-prefixed variables or browser responses.
- Use synthetic test identities and data. Do not copy production/customer/payment information into local or shared environments.
- Do not paste sensitive logs into agent handoffs; redact tokens, personal data, addresses, and provider transaction authentication details.
- Treat all browser input and payment return pages as untrusted. Backend authorization, owner/assignment checks, validation, fee calculations, and server-side gateway verification remain authoritative.
- Limit external-service data to the approved minimum. In particular, do not send private collection/payment records to an AI provider unless an explicit decision allows it.
- Report suspected secret exposure or unauthorized data access promptly to the Lead/project owner; do not rotate or change production credentials without the authorized operator's direction. Follow the approved incident process, which remains TBD.

## 11. Unresolved Workflow Decisions

- Named human owners, approvers, reviewer expectations, and who may approve client requirement or ADR changes.
- Repository default/integration branch, pull-request process, branch protections, commit conventions, and release/tag policy.
- Agent platform/tool permissions, isolated-worktree policy, task tracking location, and where durable decisions/handoffs are recorded.
- Definition of Done per roadmap phase, required automated checks, coverage gates, and exact QA/release sign-off authority.
- Production incident/secret-exposure escalation channel and authority for credential rotation.
- How to schedule work against the 22 December 2026 deadline while requirement readiness remains Not Ready; exact scope prioritization/waiver authority remains with the project owner.

Until these are agreed, follow the conservative boundaries in this document, preserve all mandatory assignment scope, and surface decisions rather than assuming authority.
