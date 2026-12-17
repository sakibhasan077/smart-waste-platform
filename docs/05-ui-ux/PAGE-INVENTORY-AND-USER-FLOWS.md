# Page Inventory & User Flow Specification

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** UX planning proposal; route names not explicitly assigned in the source remain proposed or **TBD**.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting sources:** [FUNCTIONAL-REQUIREMENTS.md](../01-requirements/FUNCTIONAL-REQUIREMENTS.md), [USE-CASE-SPECIFICATION.md](../01-requirements/USE-CASE-SPECIFICATION.md), [BUSINESS-RULES.md](../01-requirements/BUSINESS-RULES.md), [SYSTEM-ARCHITECTURE.md](../02-system-architecture/SYSTEM-ARCHITECTURE.md), [API-ARCHITECTURE.md](../04-api/API-ARCHITECTURE.md), and [UI-UX-DESIGN-SYSTEM.md](./UI-UX-DESIGN-SYSTEM.md).

This inventory derives page purposes and workflow scope from the assignment and existing requirements. Routes marked **Assignment route** are given explicitly in the assignment. **Proposed route** identifies an organization suggestion only; it does not settle route naming or add a feature. **TBD** indicates that a route, content, or interaction needs confirmation. Guest is a public actor, not an authenticated role. The three authenticated roles are Customer, Operator, and Admin.

## 1. Page Inventory

### 1.1 Public pages

| Page / route | Route status | Purpose | Allowed actor(s) | Main sections / components | Main actions | Related FR / UC |
|---|---|---|---|---|---|---|
| Home — `/` | Proposed conventional root | Introduce the platform, process, environmental benefits, and active categories. | Guest; authenticated users may browse | Navbar; hero/banner; active category cards; Why Choose Us; How It Works; recycling awareness; two additional sections (content TBD); footer | Explore Services; Request Waste Pickup; Learn More; Login/Register | FR-001–FR-005, FR-008–FR-009; UC-013 |
| About Us — `/about` | Proposed; assignment names page, not path | Explain the platform and environmental purpose. | Guest; authenticated users may browse | Navbar; platform/about content (exact content TBD); footer | Navigate public links; Login/Register | FR-001–FR-002, FR-008–FR-009; UC-013 |
| Services — `/services` | **Assignment route** | Describe offered waste-management services and dynamically available categories. | Guest; authenticated users may browse | Navbar; service cards; relevant imagery/icons; active category references; Request Pickup actions; footer | Request Pickup; browse category links | FR-001–FR-002, FR-006, FR-008–FR-009; UC-013 |
| Waste Categories — `/waste-categories` | **Assignment route** | Show active categories, accepted-waste examples, and price/kg where available. | Guest; authenticated users may browse | Navbar; category list/cards; category details section or modal; Request Pickup; footer | Open details; Request Pickup | FR-001, FR-007–FR-009; UC-013 |
| Privacy Policy — route TBD | Footer destination required; route/content TBD | Provide the linked privacy policy destination. | Guest; authenticated users | Policy content (not specified); public footer/navigation | Open policy; return to site | FR-008; UC-013 |
| Terms and Conditions — route TBD | Footer destination required; route/content TBD | Provide the linked terms destination. | Guest; authenticated users | Terms content (not specified); public footer/navigation | Open terms; return to site | FR-008; UC-013 |

The assignment asks for two additional Home sections but does not define their content. Their presence is required; labels/content remain TBD and should not be used to imply new services. Public navigation/footer also requires contact information and social links; supplied values and destinations are TBD.

### 1.2 Authentication pages

| Page / route | Route status | Purpose | Allowed actor(s) | Main sections / components | Main actions | Related FR / UC |
|---|---|---|---|---|---|---|
| Login — `/login` | Proposed; exact path is not explicitly stated | Authenticate with email/password or Google. | Guest; authenticated-user behavior TBD (normally redirect by role) | Email/password form; Google login action; validation and success/error feedback | Submit credentials; initiate Google login; navigate to Register | FR-009, FR-014–FR-018; UC-002 |
| Register — `/register` | Proposed; exact path is not explicitly stated | Create a Customer account. | Guest only | Full name, email, password, phone; validation and feedback | Submit Customer registration; navigate to Login | FR-013, FR-015–FR-016; UC-001 |

Admin initial account setup is required to be secure, but its page/route and procedure are unresolved. Do not expose Admin/Operator role selection on public registration.

### 1.3 Customer dashboard

| Page / route | Route status | Purpose | Allowed role(s) | Main sections / components | Main actions | Related FR / UC |
|---|---|---|---|---|---|---|
| Customer Dashboard — `/dashboard` | **Assignment route** | Summarize the signed-in Customer’s requests, collection and payment metrics. | Customer | Summary cards; recent requests; status overview; shared dashboard shell/sidebar | Start pickup request; open request; navigate to payments/profile/notifications | FR-009, FR-016–FR-019, FR-066; UC-002, UC-010 |
| Request Pickup — `/dashboard/request-pickup` | **Assignment route** | Create one collection request with multiple active categories. | Customer | Multi-section form: category selection, estimated quantities/descriptions/images, pickup information, review summary, submission confirmation | Select categories; enter estimates and pickup details; review current-price estimate; submit | FR-020–FR-023, FR-067–FR-068; UC-003 |
| My Requests — `/dashboard/requests` | **Assignment route** | List and track only the Customer’s own requests. | Customer | Search; request-status filter; request-date sorting; paginated/list presentation TBD; status badges | Search/filter/sort; open request details; cancel only in eligible statuses | FR-024, FR-026, FR-063; UC-003, UC-015 |
| Request Details — `/dashboard/requests/[id]` | **Assignment route** | Show request details, progress, fee, payment and recycling information. | Owning Customer only | Request number; category/weight details; pickup and Operator information; fees; statuses; notes; recycling summary; timeline | Review status; cancel only when `REQUESTED`, `APPROVED`, or `SCHEDULED`; proceed to payment when available | FR-025–FR-026, FR-033, FR-045–FR-047, FR-055; UC-003, UC-006–UC-008 |
| Payment History — `/dashboard/payments` | **Assignment route** | List the Customer’s own transactions and their outcomes. | Customer | Request number; transaction ID; amount; method; date; payment status; View Details | Open transaction details; return to related request | FR-027, FR-048–FR-052; UC-007, UC-014 |
| Payment result/details — route TBD | Route/interaction not defined; may be a view or dialog | Present the result/history detail after gateway processing. | Owning Customer | Transaction and payment result details; error/pending feedback as applicable | Return to request or payment history; retry failed/cancelled payment where supported | FR-027, FR-049–FR-052; UC-007, UC-014 |
| Customer Profile — `/dashboard/profile` | **Assignment route** | View and update Customer profile information. | Customer | Profile information and optional profile image; edit form | Update allowed profile fields; upload optional image | FR-028, FR-067–FR-068; UC-014 |

### 1.4 Operator dashboard

| Page / route | Route status | Purpose | Allowed role(s) | Main sections / components | Main actions | Related FR / UC |
|---|---|---|---|---|---|---|
| Operator Dashboard — `/operator/dashboard` | **Assignment route** | Summarize own assignments, collection activity, and category/weight statistics. | Operator | Summary cards; collection statistics; category distribution; total collected weight; shared dashboard shell/sidebar | Open assigned requests and work areas | FR-009, FR-016–FR-018, FR-029, FR-066; UC-002, UC-010 |
| My Assigned Requests — `/operator/requests` | **Assignment route** | List requests assigned to the signed-in Operator only. | Operator | Request number; Customer; address; preferred date; categories/estimated weight; status; relevant search/filter/sort/pagination controls (coverage TBD) | Open assigned request; find/sort/filter requests as supported | FR-030, FR-065; UC-005, UC-015 |
| Assigned Request Details / Schedule / Collection — `/operator/requests/[id]` | **Assignment route** | Review an assigned request, confirm pickup schedule and record collection. | Assigned Operator only | Customer/pickup details; categories/estimates/instructions; confirmed date/time; actual weight per category; collection date; optional proof image/notes | Save schedule; record collection | FR-031–FR-033, FR-036, FR-045–FR-046, FR-067–FR-068; UC-005, UC-006 |
| Recycling — `/operator/recycling` | **Assignment route** | Record post-payment processing by category and complete eligible requests. | Assigned Operator only | Paid eligible work; actual/recyclable/non-recyclable weights; optional applicable active recycling center; notes; processing status `PENDING` / `PROCESSED` | Save processing; mark category processed; mark request `COMPLETED` only when all selected categories are processed | FR-034–FR-035, FR-053–FR-055; UC-008 |
| Operator Profile — route TBD | Profile link/section is implied by dashboard user-profile requirements; exact Operator profile functions/routes unresolved | Display/manage Operator profile information if within assignment-supported profile controls. | Operator | Profile information; optional image upload only if exposed in an approved profile page | View/update supported profile information TBD | FR-036, FR-067; UC-002 (profile route/fields TBD) |

### 1.5 Admin dashboard

| Page / route | Route status | Purpose | Allowed role(s) | Main sections / components | Main actions | Related FR / UC |
|---|---|---|---|---|---|---|
| Admin Dashboard — `/admin/dashboard` | **Assignment route** | Summarize platform-wide operational and recycling statistics. | Admin | Summary cards; monthly requests/revenue; category distribution; recycled vs. non-recycled; request-status charts; shared dashboard shell/sidebar | Navigate to request and management areas; review statistics | FR-009, FR-016–FR-018, FR-037, FR-056, FR-066; UC-002, UC-010 |
| Manage Categories — `/admin/categories` | **Assignment route** | Manage waste categories and availability/pricing information. | Admin | Search/filter/table or cards; category details; create/edit form; image; price/kg; active status; destructive confirmation | Create/view/update; update image; activate/deactivate; delete only unused categories | FR-038, FR-065, FR-067–FR-068; UC-009, UC-015 |
| Manage Operators — `/admin/operators` | **Assignment route** | Create and manage Operator accounts, assignments and statistics. | Admin | Operator list/details; create/edit form; active status; assignments/statistics; search/filter/pagination controls as applicable (TBD) | Create Operator; view/update; activate/deactivate; delete only unused Operator | FR-039, FR-065, FR-068; UC-009, UC-015 |
| Manage Service Areas — `/admin/areas` | **Assignment route** | Manage service areas available for Customer requests. | Admin | Area list; area details; create/edit form; city/district and active state; confirmation dialog for deletion | Create/view/update; activate/deactivate; delete unused area | FR-040, FR-065, FR-068; UC-009, UC-015 |
| Manage Collection Requests — `/admin/requests` | **Assignment route** | Review all requests and find them by request/customer and statuses. | Admin | Search request number/Customer; request/payment status filters; list/pagination/sort controls as confirmed; status badges | Open detail; review; approve and assign active Operator; reject with reason; reassign before collection starts | FR-041–FR-043, FR-045–FR-047, FR-064–FR-065; UC-004, UC-015 |
| Admin Request Details — route TBD (from `/admin/requests`) | Detail destination not explicitly routed | Inspect request and perform review/approval/rejection/assignment actions. | Admin | Customer/request details; selected categories; pickup/estimate; statuses; assignment controls; rejection reason; collection/payment information where available | Approve and assign; reject with reason; reassign within permitted boundary; view lifecycle | FR-041–FR-044, FR-045–FR-047; UC-004 |
| Admin Reports — route TBD; may be part of dashboard | Assignment requires specified dashboard/report metrics but gives no separate report route | Present additional specified aggregation/reporting views if not already covered by dashboard. | Admin | Required collection, category, recycling, area, center, monthly, revenue and status metrics; exact period/filter behavior TBD | View reports; filtering details TBD | FR-037, FR-056, FR-066; UC-010 |

### 1.6 Shared authenticated pages and error/access-denied pages

| Page / route | Route status | Purpose | Allowed role(s) | Main sections / components | Main actions | Related FR / UC |
|---|---|---|---|---|---|---|
| Notifications — route/presentation TBD | Notification interface required; may be dashboard panel or page | Retrieve user-associated in-app notifications through ordinary fetching. | Customer, Operator, Admin; each sees own notifications | Notification list/panel; relevant event and status text; read/unread controls only if confirmed | Open/retrieve notifications; read-state action TBD | FR-057–FR-058; UC-011 |
| AI Waste Management Assistant — route/presentation TBD | Interface required; placement/path TBD | Provide multiple-turn general waste/recycling assistance to Guests and authenticated users. | Guest, Customer, Operator, Admin | Conversation messages; message input; submit/loading/error states | Ask about categories, accepted waste, recycling, platform process and waste reduction; send multiple messages | FR-059–FR-062; UC-012 |
| Not Found — 404 | Required error page; exact path not applicable | Explain that a requested page is unavailable. | All actors | Clear message; navigation recovery link(s) TBD | Return to an appropriate public page or role dashboard | FR-012 |
| Server Error — 500 | Required error page; exact path not applicable | Explain an unexpected application error without exposing internals. | All actors | Clear error message; recovery guidance TBD | Retry or navigate safely | FR-012 |
| Unauthorized — route/message TBD | Required error page/message | Handle an unauthenticated attempt to access a protected destination; protected-route default is redirect to Login. | Guest | Explanation or login redirect destination | Sign in; return to intended page only if approved (TBD) | FR-012, FR-016–FR-018; UC-002 |
| Access Denied — route/message TBD | Required error page/message | Explain that an authenticated role lacks access to a destination/resource. | Customer, Operator, Admin | Access-denied explanation; safe destination | Navigate to own role dashboard or permitted page; exact redirect behavior TBD | FR-012, FR-017–FR-018; UC-002 |

**Inventory count:** 33 page/route entries, including route-TBD destinations, shared interfaces, and the four required error/access-handling experiences. Error pages are counted as entries despite not having ordinary navigable routes. A details modal is not counted as a separate page.

## 2. Navigation by Role

### Guest / public navigation

- Public navbar: brand/logo; Home; About Us; Services; Categories; Login; Register.
- Public footer: quick navigation, category links, contact details, social links, Privacy Policy, Terms and Conditions, copyright.
- Home and Services Request Pickup actions lead to Login/Register or the Customer request page as specified; exact behavior for already-authenticated users is TBD.
- Guest may use the AI assistant if the interface is exposed publicly; exact placement is TBD.

### Customer navigation

- Authenticated public navbar hides Login/Register and shows Dashboard, profile information, and Profile/Logout dropdown.
- Customer dashboard navigation: Overview; Request Pickup; My Requests; Payment History; Profile; Notifications (interface placement TBD).
- Request detail is reached from My Requests/recent requests. Payment result/detail placement is TBD.
- Dashboard destination is `/dashboard`. Customer cannot enter Operator/Admin sections or another Customer’s resources.

### Operator navigation

- Shared authenticated dashboard shell with Operator-specific Dashboard, My Assigned Requests, Recycling, and profile/notifications entry points. Exact labels/order for navigation beyond dashboard and assignment routes are proposed; profile route/details are TBD.
- Operator dashboard destination is `/operator/dashboard`. Work lists/details are restricted to requests assigned to that Operator.

### Admin navigation

- Shared authenticated dashboard shell with Admin-specific Dashboard, Collection Requests, Categories, Operators, Service Areas, and Reports (separate Reports destination TBD; required metrics may live on dashboard).
- Admin dashboard destination is `/admin/dashboard`. Admin can access administrative pages and may inspect platform request/recycling information as specified.

Navigation shall be responsive and visually consistent across roles, per [UI-UX-DESIGN-SYSTEM.md](./UI-UX-DESIGN-SYSTEM.md). Do not expose navigation to a role that cannot use the destination as a substitute for backend authorization.

## 3. Major User Flows

Diagrams show documented happy paths and only explicitly specified branches. Unspecified recovery/transition behavior is labeled TBD rather than inferred.

### 3.1 Guest registration and login

```mermaid
flowchart TD
    G[Guest visits public site] --> C{Choose action}
    C -->|Register| R[Enter name, email, password, phone]
    R --> V{Required fields valid and email unique?}
    V -->|No| RF[Show validation/error feedback]
    RF --> R
    V -->|Yes| A[Create Customer account only]
    A --> L[Login page]
    C -->|Login| L
    L --> M{Email/password or Google}
    M -->|Invalid/error| LF[Show appropriate error]
    LF --> L
    M -->|Authenticated| D{Resolve role}
    D -->|Customer| CD[/dashboard]
    D -->|Operator| OD[/operator/dashboard]
    D -->|Admin| AD[/admin/dashboard]
```

Related: FR-013–FR-018; UC-001, UC-002. Secure Admin initial setup and authenticated-user login-page redirect behavior remain TBD.

### 3.2 Customer collection request creation and tracking

```mermaid
flowchart TD
    D[Customer dashboard] --> F[Open Request Pickup]
    F --> C[Select one or more active categories]
    C --> Q[Enter estimated kg and optional description/image]
    Q --> P[Enter address, active area, preferred date/time, optional instructions]
    P --> Rev[Review categories, estimates, prices, estimated fee and pickup details]
    Rev -->|Edit| C
    Rev -->|Submit| S[Create request number; save request data]
    S --> St[Set REQUESTED and payment UNPAID; show confirmation]
    St --> L[My Requests / dashboard recent requests]
    L --> Dtl[Open own request details and timeline]
    Dtl --> Can{Status REQUESTED, APPROVED or SCHEDULED?}
    Can -->|Yes, Customer chooses cancel| X[Set CANCELLED per documented rule]
    Can -->|No / no cancellation| Track[Continue tracking; later actions depend on lifecycle]
```

Related: FR-020–FR-026, FR-045–FR-047, FR-063; UC-003, UC-015. Request transition details beyond stated rules and customer cancellation notification are TBD.

### 3.3 Admin request approval/rejection and Operator assignment

```mermaid
flowchart TD
    N[Admin opens request list] --> D[Review request details]
    D --> Choice{Admin decision}
    Choice -->|Approve| O[Select active Operator and assign]
    O --> A[Approve request; set APPROVED]
    A --> Notify[Notify Customer and Operator]
    Choice -->|Reject before collection starts| Reason[Enter and save rejection reason]
    Reason --> R[Set REJECTED]
    R --> CN[Notify Customer]
    Choice -->|Reassign| Re[Reassign before collection starts]
    Re --> TBD[Transition/status effects outside approval path: TBD]
```

Related: FR-041–FR-043; UC-004. “Collection starts” boundary and whether reassignment changes status are TBD.

### 3.4 Operator scheduling and waste collection

```mermaid
flowchart TD
    O[Operator dashboard] --> L[Open own assigned requests]
    L --> D[Review assigned request and pickup details]
    D --> S[Choose confirmed date and time slot]
    S --> Save[Save schedule; set SCHEDULED]
    Save --> N[Customer notification]
    N --> Collect[After pickup, record actual kg per selected category]
    Collect --> Extra[Add collection date and optional proof image/notes]
    Extra --> SaveC[Save collection; set COLLECTED]
    SaveC --> Fee[Backend calculates final fee from actual kg × saved price/kg]
    Fee --> Confirm[Final amount confirmed; set AWAITING_PAYMENT]
```

Related: FR-029–FR-033, FR-045–FR-046; UC-005, UC-006. Actor/event confirming the final amount is unresolved; exact exception paths are TBD.

### 3.5 Customer payment

```mermaid
flowchart TD
    Req[Customer opens own eligible request] --> Fee[Review final fee]
    Fee --> Start[Initiate payment session]
    Start --> Gateway[Redirect to one selected gateway: TBD]
    Gateway --> Result[Gateway returns outcome]
    Result --> Verify[Backend verifies outcome server-side]
    Verify -->|Verified success| Paid[Save transaction; payment PAID and request PAID]
    Paid --> Hist[Show result and payment history; notify Customer]
    Verify -->|Failed/cancelled| NotPaid[Do not set PAID; display outcome]
    NotPaid --> Retry[Customer may retry failed/cancelled payment]
    Verify -->|Timeout/ambiguous| Unclear[Recovery/status behavior TBD]
```

Related: FR-027, FR-048–FR-052; UC-007, UC-014. Browser return alone does not prove payment. Provider, currency, cancellation mapping and ambiguous-result behavior remain TBD.

### 3.6 Operator recycling and request completion

```mermaid
flowchart TD
    Paid[Request payment successfully verified] --> Work[Assigned Operator opens recycling work]
    Work --> Record[Record per-category collected, recyclable and non-recyclable weights]
    Record --> Optional[Optionally select applicable active recycling center and add notes]
    Optional --> Check{Recyclable + non-recyclable = collected for each category?}
    Check -->|No| Correct[Show validation feedback; correct values]
    Correct --> Record
    Check -->|Yes| Save[Save processing record; status PENDING or PROCESSED]
    Save --> All{All selected categories PROCESSED?}
    All -->|No| Work
    All -->|Yes| Complete[Operator marks request COMPLETED]
    Complete --> Visible[Admin and Customer can view recycling information; notify Customer]
```

Related: FR-034–FR-035, FR-053–FR-055, FR-057; UC-008, UC-011. Exact event that changes a processing record to `PROCESSED` remains TBD.

### 3.7 Admin category, Operator and service-area management

```mermaid
flowchart TD
    A[Admin dashboard] --> M{Choose management area}
    M -->|Categories| C[Create/view/update category, image, price and active state]
    C --> CDel{Category referenced by collection records?}
    CDel -->|Yes| CDec[Deactivate; preserve saved request information]
    CDel -->|No| CDel2[Unused category may be deleted]
    M -->|Operators| O[Create/view/update Operator and activation]
    O --> ODel{Operator has collection records?}
    ODel -->|Yes| ODec[Deactivate]
    ODel -->|No| ODel2[Unused Operator may be deleted]
    M -->|Service areas| S[Create/view/update area and active state]
    S --> SDel{Area unused?}
    SDel -->|Yes| SDel2[Unused area may be deleted]
    SDel -->|No / referenced| TBD[Deletion behavior TBD]
```

Related: FR-038–FR-040; UC-009. “Unused” criteria and deletion effects for referenced service areas require clarification.

### 3.8 Dashboards, reports and notifications

```mermaid
flowchart LR
    User[Authenticated user] --> Role{Role}
    Role -->|Customer| CD[Customer dashboard: own metrics and requests]
    Role -->|Operator| OD[Operator dashboard: own assignments and collection statistics]
    Role -->|Admin| AD[Admin dashboard: platform metrics and charts]
    AD --> Reports[Required collection/recycling/area/category/monthly reporting]
    Event[Documented workflow event] --> Create[Create relevant user-associated in-app notification]
    Create --> Fetch[User opens notification interface; ordinary fetch]
    Fetch --> Scope[Show only that user's notifications]
```

Related: FR-019, FR-029, FR-037, FR-056–FR-058, FR-066; UC-010, UC-011. Exact dashboard report periods, notification read state, retention, timing and unspecified event recipients are TBD.

### 3.9 AI chatbot use

```mermaid
flowchart TD
    U[Guest or authenticated user opens assistant] --> Q[Enter a general waste/recycling question]
    Q --> Send[Submit message]
    Send --> Loading[Show user message and loading state]
    Loading --> Backend[Backend forwards request to selected AI provider]
    Backend --> Result{Provider response}
    Result -->|Success| Answer[Display response; permit another message]
    Result -->|Failure| Error[Display appropriate error state]
    Answer --> Q
    Answer -. Must not invent .-> Private[Collection records, payment data or platform statistics]
```

Related: FR-059–FR-062; UC-012. Provider, conversation retention/context, rate limits and interface placement are TBD.

## 4. Role-Based Route Protection and Redirect Behavior

1. Public pages and public authentication entry points are available without a session. Registration creates Customer accounts only; Guest is not an account role.
2. Protect all dashboard pages and private operations. For an unauthenticated request to a protected page, redirect to Login as specified by FR-016. Whether to preserve/restore the originally requested destination is TBD.
3. After successful authentication, route by role exactly as specified: Customer → `/dashboard`; Operator → `/operator/dashboard`; Admin → `/admin/dashboard`.
4. Deny Customer access to Operator/Admin dashboards; deny Operator access to Admin dashboards; allow Admin access to administrative pages. Other cross-role destinations should be denied unless explicitly permitted. Display the required unauthorized/access-denied handling (FR-012, FR-017).
5. Apply resource ownership/assignment restrictions in addition to route-level checks: Customer may access only own requests/payments/profile/notifications; Operator may access only assigned requests; Admin access follows documented administrative capabilities (FR-018, BR-002–BR-006).
6. A hidden navigation item is not an authorization control. The backend remains authoritative for protected actions and data.
7. Post-login redirect to a saved deep link, behavior for authenticated users visiting `/login` or `/register`, session expiry/logout destination, and exact unauthorized versus access-denied route behavior remain TBD.

## 5. Missing Pages, Navigation Questions, and Unresolved UX Decisions

These are open questions, not assumed features:

1. Confirm route paths for Home, About Us, Login, Register, Profile for Operator/Admin (if any), notifications, chatbot, Admin request details and Admin reports. Only paths explicitly listed by the assignment are treated as fixed.
2. Confirm whether notification and AI interfaces are standalone pages, dashboard panels, or shared overlays; confirm navigation labels and locations.
3. Confirm whether Admin reports have a separate page or are fully represented by required dashboard charts; do not add unsupported report/export functions.
4. Define two additional homepage section topics/content (FR-005), plus public About content, contact details, social URLs, and the destination/content for Privacy Policy and Terms and Conditions.
5. Define the Request Waste Pickup action for authenticated roles and whether Guest registration/login returns the user to the intended request form.
6. Clarify Admin initial-setup UX; Operator profile fields/editing; payment result/detail view; and whether category details are modal or inline.
7. Confirm list-page advanced search/filter/sort/pagination coverage for Admin and Operator pages (FR-065), including mobile table adaptation and empty-result behavior.
8. Confirm responsive navigation menu behavior and exact breakpoints as tracked in [UI-UX-DESIGN-SYSTEM.md](./UI-UX-DESIGN-SYSTEM.md); these are proposed design choices, not assignment requirements.
9. Confirm Customer/Operator profile and image upload validation feedback, payment pending/ambiguous result experience, and lifecycle states that permit actions. Preserve status names and do not create additional statuses.
10. Confirm notification read/unread interactions and destinations on click; assignment defines retrieval but not read state or routing.
11. Confirm light/dark theme behavior per the design-system TBD; do not infer a dark theme.

This is a proposed page and flow specification for review. It does not implement pages, settle unresolved requirements, or expand the product scope.
