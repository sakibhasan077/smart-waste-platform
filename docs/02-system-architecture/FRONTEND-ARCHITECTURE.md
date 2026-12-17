# Frontend Architecture & Component Planning

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed frontend implementation plan; technology ADRs remain Proposed/TBD and are not made Accepted by this document.  
**Sources:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf), [FUNCTIONAL-REQUIREMENTS.md](../01-requirements/FUNCTIONAL-REQUIREMENTS.md), [NON-FUNCTIONAL-REQUIREMENTS.md](../01-requirements/NON-FUNCTIONAL-REQUIREMENTS.md), [BUSINESS-RULES.md](../01-requirements/BUSINESS-RULES.md), [USE-CASE-SPECIFICATION.md](../01-requirements/USE-CASE-SPECIFICATION.md), [SYSTEM-ARCHITECTURE.md](./SYSTEM-ARCHITECTURE.md), [API-ARCHITECTURE.md](../04-api/API-ARCHITECTURE.md), [UI-UX-DESIGN-SYSTEM.md](../05-ui-ux/UI-UX-DESIGN-SYSTEM.md), [PAGE-INVENTORY-AND-USER-FLOWS.md](../05-ui-ux/PAGE-INVENTORY-AND-USER-FLOWS.md), and [ARCHITECTURE-DECISION-RECORDS.md](../10-decisions/ARCHITECTURE-DECISION-RECORDS.md).

This document proposes frontend organization and implementation boundaries only. It does not create code, settle unresolved requirements, or supersede the assignment and requirements. **Next.js App Router, TypeScript, Tailwind CSS, and shadcn/ui are the requested/proposed direction**; in particular, TypeScript and shadcn/ui remain subject to the statuses and approvals in ADR-001 and ADR-002.

## 1. Frontend architecture overview

The frontend is a responsive browser application organized around the documented public pages and the three authenticated roles: Customer, Operator, and Admin. Guest is an unauthenticated public actor, not a fourth account role. The UI presents workflows and collects input; the Express backend remains authoritative for authentication verification, authorization, ownership, request lifecycle, fee calculation, payment verification, and recycling validation.

The frontend should depend on backend contracts rather than MongoDB or external provider credentials. Public content and active category/service-area data may be loaded from the backend. Authenticated views request only role-appropriate data and rely on backend enforcement even when the UI hides actions or routes.

## 2. Next.js App Router and rendering strategy

- Use the App Router's file-based route segments, nested layouts, route groups, `loading` UI, and error/not-found boundaries to organize the documented page inventory.
- Prefer **Server Components** for static public content and data that can safely be fetched on the server. Public categories/services may be server-rendered from backend data when the integration permits; their freshness/cache/revalidation policy is **TBD**.
- Use **Client Components** only where interaction requires browser state: forms, navigation menus, dashboard filters/tables/charts, dialogs, notifications, uploads, and multi-message chatbot UI.
- Authenticated dashboard pages require a verified session before rendering protected data. The exact server-side session lookup and token handoff depend on the unresolved Better Auth/JWT arrangement (ADR-005); until that is validated, use a single documented auth client/server boundary and do not assume a session cookie is an Express bearer token.
- Avoid duplicating backend data or lifecycle rules in the browser. Any frontend validation is for user feedback; backend validation decides whether an operation is accepted.
- Keep public and role-specific layout shells separate while sharing design tokens and accessible primitives.

These are implementation proposals, not requirements for a particular rendering mode on every page. Exact caching, revalidation, and deployment behavior remain **TBD**.

## 3. Proposed project folder structure

The following is a logical proposal, not a request to create these directories now. Names may be adjusted to the final repository conventions without changing route behavior.

```text
src/
├── app/
│   ├── (public)/                 # Home, about, services, waste categories, legal pages
│   ├── (auth)/                   # Login and customer registration
│   ├── (customer)/dashboard/     # Customer dashboard, requests, payments, profile
│   ├── (operator)/operator/      # Operator dashboard and assigned-work pages
│   ├── (admin)/admin/            # Admin dashboard and management/report pages
│   ├── unauthorized/             # Authentication-required handling
│   ├── forbidden/                # Authenticated but disallowed role/resource
│   ├── not-found.tsx             # Custom 404
│   ├── error.tsx                 # Custom application error boundary
│   └── global-error.tsx          # Root-level rendering failure boundary
├── components/
│   ├── ui/                       # Shared shadcn/ui primitives and local wrappers
│   ├── layout/                   # Public navbar/footer, dashboard shell, sidebar, header
│   ├── feedback/                 # Alerts, loaders, empty/error/success states, confirm dialog
│   └── data-display/             # Shared status badge, table, pagination, summary card
├── features/
│   ├── auth/                     # Registration/login UI and auth-facing helpers
│   ├── categories/               # Public category display and Admin category forms
│   ├── requests/                 # Customer request, tracking, Admin review, Operator collection
│   ├── payments/                 # Payment initiation/result/history presentation
│   ├── recycling/                # Processing/recycling record UI
│   ├── notifications/            # In-app notification list/bell presentation
│   ├── dashboards/               # Role dashboard widgets and chart views
│   ├── chatbot/                  # General waste-management assistant UI
│   ├── service-areas/            # Admin service-area management UI
│   └── operators/                # Admin Operator management UI
├── lib/
│   ├── api/                      # Typed HTTP client, error normalization, endpoint callers
│   ├── auth/                     # Session/token access boundary; implementation TBD
│   ├── validation/               # Client schemas aligned with documented rules
│   ├── navigation/               # Role menu definitions and safe destination mapping
│   └── utils/                    # Small shared formatting/accessibility utilities
└── types/                        # Shared frontend view-model and response types
```

Keep route files thin: they compose a page from feature components, select layout, and coordinate route-level data/loading/error handling. Feature modules own their UI and client-side behavior. Shared components should not contain domain-specific lifecycle decisions. Avoid adding a global state framework, design-system abstraction layer, or component library beyond what the documented scope needs.

## 4. Route groups and layouts

The inventory in [PAGE-INVENTORY-AND-USER-FLOWS.md](../05-ui-ux/PAGE-INVENTORY-AND-USER-FLOWS.md) is the source for page coverage. Group names below are proposed organizational route groups; parentheses do not appear in URLs. Assignment-explicit paths such as `/services`, `/waste-categories`, `/dashboard`, `/operator/dashboard`, and `/admin/dashboard` should be preserved. Other routes remain proposals or TBD as identified by that inventory.

| Route group | Layout responsibility | Route/access notes |
|---|---|---|
| `(public)` | Public navbar, page container, footer; public content remains accessible without sign-in. | `/`, `/about`, `/services`, `/waste-categories`, and legal/contact paths as listed in the inventory. Assignment explicitly specifies `/services` and `/waste-categories`; unspecified paths remain proposed/TBD. |
| `(auth)` | Focused auth layout; consistent validation and status feedback, without dashboard navigation. | `/login` and `/register` are proposed paths unless the inventory/source makes them explicit. Public registration creates Customer accounts only. |
| `(customer)` | Customer dashboard shell, responsive sidebar/navigation, profile and notification entry points. | `/dashboard` is explicit; child paths for requests, payment history, recycling information, and profile follow the inventory and remain proposed where not prescribed. |
| `(operator)` | Operator dashboard shell and assigned-work navigation. | `/operator/dashboard` is explicit; scheduling, collection, and processing paths are proposed and must preserve assignment-only access. |
| `(admin)` | Admin dashboard shell with management and reporting navigation. | `/admin/dashboard` is explicit; category, Operator, service-area, request, and report paths are proposed unless explicitly specified in the inventory. |
| Shared error/access routes | Minimal shell, clear recovery navigation, no private data. | Custom 404/500, unauthorized, and access-denied handling are required. Exact URL vs framework boundary presentation is implementation choice. |

Each layout should expose only its role's documented navigation. Shared pieces such as the brand, user identity display, notification interface, and consistent content width may be reused where their behavior is documented.

## 5. Component architecture

### Shared components

- **Layout:** responsive public navbar/footer, dashboard header/sidebar, page title/breadcrumb treatment where needed, and responsive content containers.
- **Feedback:** loading/skeleton presentation, inline/form errors, success feedback, empty states, retry affordance where supported, and confirmation dialogs for destructive actions.
- **Data display:** status badge using exact documented status labels, summary card, responsive table wrapper, search/filter controls, pagination controls, and image presentation.
- **Primitives:** accessible buttons, inputs, selects, dialogs, tabs, dropdowns, cards, and alerts based on the proposed shadcn/ui direction, styled to the design-system tokens.

### Feature-specific components

Organize components around documented capabilities: category cards/details; collection request form/detail/tracking; Admin approval and assignment controls; Operator schedule/actual-weight/collection-proof forms; payment action/result/history; recycling record entry and view; category/Operator/service-area management forms; notification list; and general AI chat conversation. Components should not imply undocumented actions. For example, cancellation authority and exact status transition permissions remain governed by TBD requirement questions.

### Dashboard components

Use role-specific dashboard compositions from shared building blocks: summary cards, documented chart types/metrics, recent or assigned-request tables, filters, profile section, and notification interface. Customer data must be limited to the current Customer; Operator data to assigned work; Admin reporting to the documented administrative scope. The exact chart visualization, aggregation periods, and filters remain TBD where requirements say so.

### Forms and tables

- Use shared field, label, hint, validation-message, submit, and disabled/pending patterns. Preserve focus and entered values when a correctable submission fails where practical.
- Use reusable table scaffolding for loading, empty, error, search/filter, sorting, and pagination states. Role and feature modules define columns and allowed row actions.
- On narrow screens, use responsive table strategies (horizontal containment or an equivalent readable presentation) without causing page-level horizontal overflow. Do not omit required information on mobile.
- Destructive changes require the documented confirmation interaction. Exact confirmation copy and any undo behavior are **TBD**.

## 6. State management

- Prefer **server state** for data owned by Express/MongoDB: categories, service areas, requests, payments, notifications, dashboard metrics, and recycling data. Fetch the minimum needed for the page and refresh after successful mutations according to the API contract.
- Use **local component state** for transient presentation state: open dialogs, selected tabs, unsaved input, dropdown visibility, and local chatbot transcript until persistence is explicitly defined.
- Use URL search parameters for shareable/list state such as documented request search, filters, sorting, and pagination when the final API/query convention is agreed. Do not persist sensitive data in URLs.
- Keep authentication/session state behind one adapter boundary. Do not copy role/ownership claims from arbitrary client input or use client state as authorization proof.
- A dedicated global state library is not proposed initially. Reconsider only if real cross-route client state cannot be handled cleanly with framework mechanisms and focused local state.
- Server-state cache library selection, invalidation behavior, and cross-tab/session synchronization are **TBD**; do not add a dependency by default.

## 7. API communication and data fetching

- Communicate with the Express API through a small typed client in `lib/api`; do not call MongoDB, payment, image-host, or AI services directly from browser code.
- Use the API architecture's proposed `/api/v1` contract only after it is confirmed. Paths, response envelopes, pagination details, and the authentication endpoint boundary remain proposed/TBD.
- Attach `Authorization: Bearer <token>` to protected Express requests using the approved Better Auth integration. Never expose provider secrets or place long-lived credentials in browser bundles.
- Public pages may fetch public categories/services without a session. Protected page data is fetched only after authentication context is available and must be filtered/authorized by the backend.
- Normalize API errors into actionable UI feedback while avoiding display of stack traces, tokens, or sensitive response data. Treat gateway browser returns as informational until the backend reports verified payment status.
- Use ordinary API fetching for notifications; WebSockets are not required. Polling frequency, caching, retry, timeout, cancellation, and stale-data policies are **TBD** where not specified by the API document.

## 8. Authentication, protected routes, and role navigation

- Protect all Customer, Operator, and Admin dashboard route groups at the frontend boundary to provide suitable redirects and avoid rendering private UI before session resolution.
- Re-check all access in Express. A frontend route guard or hidden menu is not an authorization control; enforce role and resource ownership on every protected backend operation.
- Unauthenticated users visiting protected routes are redirected to Login as required. After authentication, route to the documented role landing page: Customer `/dashboard`, Operator `/operator/dashboard`, Admin `/admin/dashboard`.
- Authenticated users visiting Login/Register should be routed to their role landing page if the approved auth behavior supports this. The exact preservation of an intended return URL and redirect handling for unknown/invalid role claims are **TBD**; avoid open redirects by allowing only known internal destinations.
- Customer registration must not expose Admin/Operator role selection. Admin initial setup remains TBD, and Operator creation is presented only in authorized Admin UI.
- Guest chatbot access is consistent with the API proposal; authenticated chatbot display may be shared. Whether each dashboard exposes the chatbot globally or only through a dedicated page is **TBD** and must follow the page inventory.
- Exact token storage, refresh, expiry, revocation, issuer/audience and role-claim contract remain unresolved in ADR-005. Do not select localStorage/cookie semantics until that integration is approved and threat-reviewed.

## 9. Form validation with React Hook Form and Zod

React Hook Form with Zod is the proposed frontend choice in ADR-010, not an assignment mandate. If retained:

- Use declarative per-form schemas for client feedback and consistent field errors.
- Align constraints with documented FR/BR rules (for example required registration fields, unique email feedback, valid active-category/service-area selections, and numeric collection/recycling inputs).
- Do not add unconfirmed constraints such as arbitrary length, file size, weight bounds, pricing precision, or payment currency. These remain TBD where the requirements leave them open.
- Backend validation remains authoritative and must repeat all business-critical validation. Client schemas cannot determine trusted fee/payment outcomes, role, assignment, ownership, or final lifecycle status.
- Map server validation errors to relevant fields when the API supplies safe field-level detail; retain a general error for non-field failures.

Native form handling is a valid alternative if the optional dependencies are not approved. Final library choice and schema-sharing approach are **TBD**.

## 10. Loading, error, empty, and success states

- Provide initial application, dashboard/table, form submission, upload, payment, and AI-response loading feedback as required by FR-011 and NFR-006; use skeletons or suitable progress states without claiming a result before completion.
- Each data-backed page should distinguish loading, populated, empty, and failed states. Empty-state actions must stay within documented workflows and not create additional scope.
- Use the custom 404, 500, unauthorized, and access-denied handling required by FR-012. Error detail should be user-friendly and not expose internal stack traces or sensitive data (NFR-008).
- Show operation-specific success/error feedback. Payment success is shown only after the backend confirms server-side verification; a browser return alone is not sufficient.
- Use confirmation dialogs for destructive actions (NFR-012). Exact destructive-action list, copy, and recovery behavior are **TBD**.
- Respect reduced-motion preferences and ensure progress is not communicated by animation or color alone.

## 11. Theme and responsive design

Implement the tokens in [UI-UX-DESIGN-SYSTEM.md](../05-ui-ux/UI-UX-DESIGN-SYSTEM.md) through centralized Tailwind theme values/CSS variables rather than scattered literals. Use the specified palette and Manrope/Inter font roles, the documented spacing/radius/shadow principles, status colors with textual labels, and consistent icon sizing. These visual choices are user-provided design preferences as recorded in the design system; this architecture does not promote them into business requirements.

Use mobile-first layouts that adapt public navigation, dashboard sidebar, cards, filters, forms, tables, and charts to mobile, tablet, and desktop, with no broken layout or page-level horizontal scrolling (FR-010/NFR-014). Follow breakpoints documented by the design system; if exact values are not set there, treat them as **TBD** rather than inventing fixed pixel thresholds. Light/dark theme behavior remains **TBD** per the design-system document.

## 12. Charts, notifications, image upload, and chatbot

- **Charts:** Dashboard charts render from backend-provided aggregate data using Recharts only if the proposed optional library is confirmed (ADR-009). Include readable labels/legends and a non-chart equivalent or summary so values remain understandable; exact chart types and report periods are TBD where unspecified.
- **Notifications:** Provide an in-app notification interface and basic loading/empty/error states. Fetch through ordinary APIs; WebSocket delivery is unnecessary. Read/unread state and timing are unresolved.
- **Image upload:** Present required/optional distinctions from FR-067: category image required; profile, waste, and collection-proof images optional as specified. Validate type/size on the client for usability and again on the backend/storage boundary. Exact formats, size limits, preview/removal flow, and Cloudinary upload mode/provider confirmation remain TBD (ADR-008).
- **AI chatbot:** Provide multi-message user/assistant presentation, pending/loading and recoverable error feedback, and general recycling guidance. Call Express, never Gemini/provider APIs directly from the browser. Do not present chatbot output as authoritative collection, payment, or platform statistics. Provider, context retention, rate limits, and privacy policy remain TBD (ADR-007/API architecture).
- **Payment:** Frontend initiates the documented payment action and presents gateway/result states; only the backend's verified result may render payment as successful or `PAID`.

## 13. Frontend security considerations

- Treat all browser input, query parameters, uploaded files, API responses, and AI output as untrusted. Escape/render user content safely and avoid unsafe HTML rendering.
- Do not bundle authentication signing keys, payment secrets, Cloudinary privileged credentials, or AI keys. Provider calls requiring secrets go through approved server-side boundaries.
- Use frontend route protection only as a UX layer; Express independently verifies JWT, role, ownership, and permitted lifecycle action.
- Do not trust client-supplied role, owner ID, assigned Operator, actual fee, transaction success, or processing status. Do not calculate a value in the UI and treat it as authoritative.
- Keep sensitive data out of browser logs, analytics, URLs, and user-facing errors. Apply safe handling to tokens and payment return parameters based on the approved Better Auth/gateway contract.
- Enforce upload type/size and authorization checks on the server as well as client-side, and avoid exposing private media by guessable links where access control is required.
- Content Security Policy, CSRF considerations for any cookie-based auth, token storage, dependency review, and security headers should be addressed in implementation/security configuration; exact policy is **TBD** and must align with the selected auth/deployment design.

## 14. Testing strategy (high level)

This section defines a proposed coverage strategy, not a test plan or a request to run tests now.

- **Component tests:** shared controls, status labels, form feedback, empty/loading/error states, and responsive component behavior.
- **Page/feature tests:** page rendering and key interactions for public content, registration/login, Customer requests/payments, Operator assigned collection/processing, Admin management, notifications, and chatbot.
- **Role/access tests:** each role's route navigation and blocked cross-role access; verify UI behavior alongside backend authorization tests, since frontend checks alone are insufficient.
- **Contract/integration tests:** typed API client behavior for expected success, validation errors, authentication failures, ownership failures, and verified/unverified payment states against the approved API contract.
- **Accessibility/responsive checks:** keyboard/focus, semantic labels, status not conveyed by color alone, reduced motion, and layouts across mobile/tablet/desktop.
- **End-to-end flows:** cover the major journeys in [PAGE-INVENTORY-AND-USER-FLOWS.md](../05-ui-ux/PAGE-INVENTORY-AND-USER-FLOWS.md) once unresolved workflow rules and routes are approved.

Test tooling, browser/device matrix, accessibility conformance target, and coverage thresholds are **TBD**. No numeric targets are introduced here.

## 15. Unresolved frontend decisions

1. Approval of TypeScript and shadcn/ui as recorded in ADR-001/ADR-002; final framework/library versions and compatibility checks.
2. Better Auth placement, token access/storage/refresh and the exact trusted browser-to-Express bearer flow (ADR-005).
3. Server versus client auth/session resolution and data-fetching/cache strategy once auth deployment is selected.
4. Confirmation of optional React Hook Form/Zod and Recharts (ADR-009/ADR-010); no extra global state or server-state library is selected.
5. Final paths where the page inventory marks proposed/TBD; exact role redirect/return-URL behavior for expired/invalid sessions.
6. Final image provider/upload flow and file constraints (ADR-008); payment gateway return behavior and provider selection (ADR-006); AI provider/context/privacy rules (ADR-007).
7. Theme mode (light/dark), exact breakpoints if not fixed in the design system, notification read behavior, and chart/report periods.
8. Accessibility standard, test tools/device matrix, and any acceptance thresholds.

No unresolved item above should be treated as an approved product or technology decision. Update the relevant source document/ADR after a decision is made, then align this plan.
