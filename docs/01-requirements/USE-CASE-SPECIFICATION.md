# Use Case Specification

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Draft; unresolved behavior is marked **TBD**.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting documents:** [Project Context](../00-project-overview/PROJECT-CONTEXT.md), [Business Requirements](./BUSINESS-REQUIREMENTS.md), [Functional Requirements](./FUNCTIONAL-REQUIREMENTS.md), [Non-Functional Requirements](./NON-FUNCTIONAL-REQUIREMENTS.md), and [Business Rules](./BUSINESS-RULES.md).

## 1. Purpose and Scope

This document describes actor interactions for the public site and the major registration, request, collection, payment, administration, reporting, notification, and chatbot workflows specified in the assignment. It elaborates existing requirements only; it does not define implementation, data structures, or interfaces. Status names, formulas, and authorization boundaries below follow the source documents. Unspecified behavior remains TBD.

## 2. System Actors

| Actor | Role in the system |
|---|---|
| Guest | Unauthenticated visitor who can access public information and begin registration or login. A Guest is not a fourth registered user type. |
| Customer | Registers, submits and tracks own collection requests, pays the final fee, views own transactions and recycling information, and manages own profile. |
| Operator | Views and manages only assigned requests; confirms schedules, records collection, and records post-payment processing. |
| Admin | Manages platform categories, Operators, and service areas; reviews requests, assigns active Operators, and views platform operations and reports. |
| Payment gateway (supporting external actor) | Processes a Customer payment and provides a server-verifiable result. Provider selection (SSLCommerz or Stripe) is TBD. |
| AI service (supporting external actor) | Generates general waste-management and recycling assistance; provider is TBD. |

## 3. Use Case List

| ID | Use case | Primary actor(s) | Related FRs | Related BRs |
|---|---|---|---|---|
| UC-001 | Register Customer | Guest | FR-013, FR-015 | BR-007, BR-009 |
| UC-002 | Log in and access role dashboard | Guest; Customer, Operator, Admin | FR-009, FR-014–FR-018 | BR-001–BR-009 |
| UC-003 | Create collection request | Customer | FR-020–FR-025 | BR-012, BR-015, BR-018–BR-021 |
| UC-004 | Review, approve/reject, and assign Operator | Admin | FR-041–FR-043 | BR-025–BR-028 |
| UC-005 | Schedule and collect waste | Operator | FR-029–FR-032 | BR-003, BR-029–BR-032 |
| UC-006 | Calculate final collection fee | System; Operator initiates collection entry | FR-033 | BR-033–BR-036 |
| UC-007 | Make and verify payment | Customer; Payment gateway | FR-027, FR-048–FR-052 | BR-037–BR-044 |
| UC-008 | Record recycling and complete request | Operator | FR-034–FR-035, FR-053–FR-055 | BR-045–BR-050 |
| UC-009 | Manage categories, Operators, and service areas | Admin | FR-038–FR-040 | BR-010–BR-017 |
| UC-010 | View dashboards and reports | Customer, Operator, Admin | FR-019, FR-029, FR-037, FR-056, FR-066 | BR-018 |
| UC-011 | Manage/view in-app notifications | Customer, Operator, Admin | FR-057–FR-058 | BR-061–BR-064 |
| UC-012 | Use AI chatbot | Guest or authenticated user; AI service | FR-059–FR-062 | BR-019 |
| UC-013 | Browse public website | Guest | FR-001–FR-008 | BR-011–BR-013 (category data only) |
| UC-014 | View payment history and manage profile | Customer | FR-027–FR-028 | BR-002, BR-056 |
| UC-015 | Search, filter, sort, and page through lists | Customer, Admin; Operator for TBD applicable pages | FR-024, FR-030, FR-041, FR-063–FR-065 | BR-002, BR-003, BR-056 |

## 4. Detailed Use Cases

### UC-001 — Register Customer

- **Primary actor:** Guest
- **Preconditions:** Guest can access the public registration page.
- **Trigger:** Guest chooses Register and submits registration details.
- **Main flow:** (1) Guest enters full name, email, password, and phone number. (2) System validates required fields and email uniqueness. (3) System creates a Customer account only. (4) System displays an appropriate success result.
- **Alternative/exception flows:** Missing/invalid fields or an already-used email cause validation feedback and account creation does not proceed. Customers cannot choose Admin or Operator roles. Admin initial account setup is a separate secure setup; exact procedure is **TBD**.
- **Postconditions:** A Customer account exists if registration succeeds; otherwise no account is created.
- **Related:** FR-013, FR-015; BR-007, BR-009.

### UC-002 — Log In and Access Role Dashboard

- **Primary actor:** Guest; Customer, Operator, or Admin
- **Preconditions:** To access a private dashboard, the actor has an account. Public pages remain available without login.
- **Trigger:** Guest submits email/password or chooses Google login; alternatively an authenticated user requests a protected page.
- **Main flow:** (1) System authenticates using email/password or Google. (2) On success, system routes the authenticated user by role: Customer to `/dashboard`, Operator to `/operator/dashboard`, Admin to `/admin/dashboard`. (3) Protected access is checked by authentication, role, and resource ownership/assignment.
- **Alternative/exception flows:** Invalid credentials produce an error. An unauthenticated protected-page request is redirected to Login. Authenticated users without permission receive appropriate unauthorized/access-denied handling. Users cannot change their own role. Exact initial Admin setup is **TBD**.
- **Postconditions:** Successful actor has a role-appropriate authenticated session; rejected access does not reveal protected content.
- **Related:** FR-009, FR-014–FR-018; BR-001–BR-009, BR-056.

### UC-003 — Create Collection Request

- **Primary actor:** Customer
- **Preconditions:** Customer is authenticated; at least one active category and an active service area are available.
- **Trigger:** Customer starts a pickup request.
- **Main flow:** (1) Customer selects one or more active categories. (2) For each, Customer enters estimated weight in kilograms and may add a description or image. (3) Customer enters pickup address, city/area, preferred date and time slot, and optional instructions. (4) System displays categories, estimates, current unit prices, estimated fee, and pickup details for review. (5) Customer submits. (6) System generates a unique request number, saves request and applicable unit prices, sets request status `REQUESTED` and payment status `UNPAID`, confirms submission, and makes it available to Admin.
- **Alternative/exception flows:** Inactive categories/areas are not selectable for a new request. Validation errors are shown and prevent submission until corrected. Customers cannot assign an Operator or approve their own request. Exact numeric bounds/precision and whether zero estimated weight is valid are **TBD**.
- **Postconditions:** A valid request is saved as `REQUESTED` / `UNPAID`; otherwise no request is submitted.
- **Related:** FR-020–FR-025; BR-012, BR-015, BR-018–BR-021.

### UC-004 — Review, Approve/Reject, and Assign Operator

- **Primary actor:** Admin
- **Preconditions:** Admin is authenticated; a Customer request is available for review. Approval requires an active Operator.
- **Trigger:** Admin opens a request in the administrative request view.
- **Main flow:** (1) Admin reviews request and Customer details. (2) To approve, Admin selects and assigns an active Operator. (3) System saves assignment, sets request status `APPROVED`, and notifies Customer and Operator. (4) Alternatively, Admin rejects before collection starts, enters a reason, system saves the reason, sets status `REJECTED`, and notifies Customer.
- **Alternative/exception flows:** Inactive Operators are not eligible for assignment. Reassignment is permitted before collection starts. The exact “collection starts” boundary is **TBD**. Allowed status set for rejection, whether assignment/reassignment itself changes status, and Admin cancellation authority are **TBD**; do not infer transitions.
- **Postconditions:** Approved request is `APPROVED` with an assigned active Operator; rejected request is `REJECTED` with a saved reason. No other transition is implied.
- **Related:** FR-041–FR-043, FR-045–FR-046; BR-025–BR-028, BR-051–BR-055.

### UC-005 — Schedule and Collect Waste

- **Primary actor:** Operator
- **Preconditions:** Operator is authenticated and the request is assigned to that Operator. Scheduling follows Admin approval.
- **Trigger:** Operator opens an assigned request to arrange pickup or records a completed collection.
- **Main flow:** (1) Operator reviews Customer, pickup, category, estimate, and instruction details. (2) Operator selects a confirmed pickup date and time slot and saves; system sets request status `SCHEDULED` and notifies Customer. (3) After collection, Operator records actual collected weight for each selected category and collection date, with optional proof image and notes. (4) System validates the submitted values, saves the collection details, and sets request status `COLLECTED`.
- **Alternative/exception flows:** Operator cannot access another Operator’s assignments. Invalid or incomplete collection values prevent successful submission. Weight bounds, precision, and zero-weight handling are **TBD**. Scheduling/recovery transitions not specified by the source are **TBD**.
- **Postconditions:** Successful scheduling yields `SCHEDULED`; successful collection recording yields `COLLECTED` with actual weights and collection details.
- **Related:** FR-029–FR-032, FR-036, FR-045–FR-046; BR-003, BR-029–BR-032, BR-051–BR-055.

### UC-006 — Calculate Final Collection Fee

- **Primary actor:** System (calculation initiated by successful Operator collection entry)
- **Preconditions:** Actual collected weight is recorded for selected categories; saved applicable unit prices are available.
- **Trigger:** Collection recording succeeds.
- **Main flow:** (1) System uses actual collected weight and the saved price per kg for each category. (2) System calculates `Final Fee = Sum of (Actual Weight × Saved Price per KG)` on the backend. (3) System saves the final amount and makes it visible to Customer. (4) When the final amount is confirmed, request status becomes `AWAITING_PAYMENT`.
- **Alternative/exception flows:** Operator cannot alter unit prices or enter an arbitrary final amount. If required inputs are unavailable or invalid, calculation cannot complete; detailed error/recovery behavior is **TBD**. The meaning of “confirmed” and who confirms the amount are **TBD**. Currency, rounding, tax, discounts, and other adjustments are unspecified and not added to the formula.
- **Postconditions:** Fee is saved and visible; after confirmation request status is `AWAITING_PAYMENT`. Payment status remains distinct and may be `UNPAID` at this stage.
- **Related:** FR-033, FR-045–FR-047; BR-033–BR-036, BR-051–BR-055.

### UC-007 — Make and Verify Payment

- **Primary actor:** Customer; Payment gateway is supporting actor
- **Preconditions:** Customer is authenticated, owns the request, and the final fee is available for payment.
- **Trigger:** Customer chooses Pay Now.
- **Main flow:** (1) System initiates a payment session and directs Customer to the selected gateway. (2) Gateway processes payment and returns a result. (3) Backend verifies the result using the gateway’s server-side verification mechanism. (4) Backend saves transaction details and displays payment result. (5) Only verified success sets payment status `PAID` and request status `PAID`; Customer is notified.
- **Alternative/exception flows:** Failed payment does not mark the request as paid. Gateway-cancelled/failed payments are handled and Customer may retry. Duplicate transaction processing and more than one successful payment for one request are prevented. Frontend success alone is not proof of payment. Payment status `PENDING` timing, cancellation mapping, gateway timeout/ambiguous response, and detailed recovery are **TBD**. Gateway choice (SSLCommerz or Stripe), currency, and refunds are **TBD**.
- **Postconditions:** On verified success, transaction is recorded and both statuses are `PAID`; otherwise no paid state is asserted and the relevant result is shown.
- **Related:** FR-027, FR-047–FR-052; BR-037–BR-044, BR-053–BR-055.

### UC-008 — Record Recycling and Complete Request

- **Primary actor:** Operator
- **Preconditions:** Operator is authenticated and assigned to the request; payment has been successfully verified and request status is `PAID`.
- **Trigger:** Operator records the waste processing outcome.
- **Main flow:** (1) For each selected category, Operator records actual collected weight, recyclable weight, non-recyclable weight, and processing notes; selects an active recycling center where applicable (optional). (2) System validates `Recyclable Weight + Non-Recyclable Weight = Actual Collected Weight` per category and saves the record. (3) Processing status uses only `PENDING` or `PROCESSED`. (4) Once all selected categories have been processed, Operator marks the request complete. (5) System sets request status `COMPLETED`, makes recycling information visible to Admin and Customer, and notifies Customer.
- **Alternative/exception flows:** Processing before successful payment is not permitted. A failed reconciliation prevents the record from passing validation. An inactive selected center is not eligible where a center applies. Exact event that changes an individual status to `PROCESSED`, behavior for missing status, and error recovery are **TBD**. Request cannot be marked `COMPLETED` while any selected category remains unprocessed.
- **Postconditions:** Saved processing information is available to Admin and the owning Customer; request becomes `COMPLETED` only after all selected categories are processed.
- **Related:** FR-034–FR-035, FR-053–FR-055; BR-045–BR-050, BR-051–BR-055, BR-061–BR-064.

### UC-009 — Manage Categories, Operators, and Service Areas

- **Primary actor:** Admin
- **Preconditions:** Admin is authenticated and has administrative access.
- **Trigger:** Admin opens a category, Operator, or service-area management function.
- **Main flow:** (1) For categories, Admin creates, views, updates, activates/deactivates, or deletes unused categories with name, description, required image, price/kg, and active status. (2) For Operators, Admin creates accounts with full name, email, phone, and temporary password; views/updates and activates/deactivates them; may delete unused Operators. (3) For service areas, Admin creates, views, updates, activates/deactivates, or deletes unused areas with area name, city/district, description, and status. (4) System validates submitted information and reflects active categories/areas in new Customer requests and active Operators in assignment choices.
- **Alternative/exception flows:** Categories used in collection records and Operators with existing collection records are deactivated rather than deleted; existing requests retain saved category information. Inactive categories/areas are unavailable for new requests; inactive Operators are unavailable for new assignment. Meaning of “unused,” service-area deletion when referenced, and effects of area changes on existing requests are **TBD**.
- **Postconditions:** Successful changes are reflected in administrative records and relevant selection options; otherwise invalid changes are not saved.
- **Related:** FR-038–FR-040; BR-010–BR-017.

### UC-010 — View Dashboards and Reports

- **Primary actor:** Customer, Operator, or Admin
- **Preconditions:** Actor is authenticated and authorized for the relevant dashboard.
- **Trigger:** Actor opens a dashboard or report.
- **Main flow:** (1) System presents role-specific summary cards and charts. (2) Customer figures use only that Customer’s records; Operator view covers that Operator’s assignments and collection statistics; Admin view covers platform records. (3) Reports include the specified collection, category, recycling, area, center, status, and monthly collection/revenue statistics where applicable. Statistics are derived from actual records.
- **Alternative/exception flows:** Unauthorized roles are denied. Data-loading/error handling follows the documented user feedback requirements. Exact aggregation periods, date boundaries, and treatment of incomplete records are **TBD**.
- **Postconditions:** Authorized actor sees the applicable dashboard/report data; no other Customer’s private figures are exposed.
- **Related:** FR-019, FR-029, FR-037, FR-056, FR-066; BR-001–BR-004, BR-018, BR-056.

### UC-011 — Manage/View In-App Notifications

- **Primary actor:** Customer, Operator, or Admin
- **Preconditions:** User is authenticated to access user-associated notifications.
- **Trigger:** A supported workflow event occurs or user opens the notification interface.
- **Main flow:** (1) System creates an in-app notification associated with the correct user for relevant events, including new request, approval, rejection, pickup scheduling, collection, payment completion, and recycling completion. (2) Workflow-specific recipients are notified as specified: approval to Customer and Operator; rejection to Customer; scheduling to Customer; payment completion to Customer; completion to Customer. (3) User retrieves notifications through ordinary fetching.
- **Alternative/exception flows:** Real-time WebSockets are not required. Exact recipients for events whose recipients are not stated, delivery timing/guarantees, read/unread behavior, retention, preferences, and failure recovery are **TBD**. The assignment does not specify an Admin notification for every event.
- **Postconditions:** Relevant notification is associated with its recipient and retrievable; unspecified delivery properties remain unresolved.
- **Related:** FR-057–FR-058; BR-061–BR-064.

### UC-012 — Use AI Chatbot

- **Primary actor:** Guest or authenticated user; AI service is supporting actor
- **Preconditions:** Chat interface is available; AI service integration may be unavailable.
- **Trigger:** User submits a waste-management or recycling question.
- **Main flow:** (1) User sends a message. (2) System displays the message and a loading indicator. (3) AI service returns a response. (4) System displays the response and permits additional messages. The assistant can explain categories and recycling, suggest categories based on descriptions, explain accepted waste and platform process, provide waste-reduction tips, and answer general recycling questions.
- **Alternative/exception flows:** On service/API failure, system displays an appropriate error. Assistant must not invent collection records, payment information, or platform statistics. AI image classification, image generation, and advanced AI automation are not required. Provider and retry behavior are **TBD**.
- **Postconditions:** Successful response is shown; on failure, user receives error feedback and no fabricated platform data is presented.
- **Related:** FR-059–FR-062; BR-019.

### UC-013 — Browse Public Website

- **Primary actor:** Guest
- **Preconditions:** Public website is available; no authenticated account is required.
- **Trigger:** Guest opens the website or selects a public navigation item.
- **Main flow:** (1) Guest views Home, About Us, Services, or Categories. (2) System presents the required public content, active category information from managed category data, and navigation to Login/Register. (3) Guest may use category details or the Request Pickup action and the public site’s footer links.
- **Alternative/exception flows:** If category data is unavailable, error/loading behavior follows FR-011/FR-012. Exact content of the two additional homepage sections and logged-in routing for Request Waste Pickup remain **TBD**.
- **Postconditions:** Guest has viewed public information; no account or collection request is created by browsing alone.
- **Related:** FR-001–FR-008; BR-011–BR-013 (only where managed category information applies).

### UC-014 — View Payment History and Manage Profile

- **Primary actor:** Customer
- **Preconditions:** Customer is authenticated.
- **Trigger:** Customer opens Payment History or Profile.
- **Main flow:** (1) Customer opens Payment History and views only their own payment records and transaction details; or (2) Customer opens Profile, views profile information, and submits an update. (3) System validates and saves valid profile changes and displays feedback.
- **Alternative/exception flows:** Access to another user’s payment records is denied. Email changes are not required. Profile image is optional. Exact profile fields beyond documented information and field constraints are **TBD**.
- **Postconditions:** Customer sees only their own records; successful profile changes are reflected in their profile.
- **Related:** FR-027–FR-028; BR-002, BR-056.

### UC-015 — Search, Filter, Sort, and Page Through Lists

- **Primary actor:** Customer for own request list; Admin for request list; Operator for applicable pages **TBD**
- **Preconditions:** Actor is authenticated where the relevant list is protected.
- **Trigger:** Actor opens a supported request list and applies a documented search, filter, sort, or pagination control.
- **Main flow:** (1) Customer may search by request number, filter by request status, and sort by request date. (2) Admin may search by request number or Customer name and filter by request and payment status. (3) The system presents results within the actor’s authorization scope. (4) Advanced search, sorting, filtering, and pagination are provided on the relevant Admin and Operator pages, with exact page/field/control coverage **TBD**.
- **Alternative/exception flows:** Empty results are shown without exposing unauthorized records. Which Operator pages and exact advanced controls are required remain **TBD**.
- **Postconditions:** The list reflects the selected supported controls and retains existing ownership/assignment restrictions.
- **Related:** FR-024, FR-030, FR-041, FR-063–FR-065; BR-002, BR-003, BR-056.

## 5. Cross-Use-Case Status Reference and Open Points

Normal request-status sequence: `REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED`. `REJECTED` and `CANCELLED` are alternative outcomes. Payment status is separate and uses `UNPAID`, `PENDING`, `PAID`, and `FAILED`; a request may be `AWAITING_PAYMENT` while payment status is `UNPAID`. Processing status uses only `PENDING` and `PROCESSED`.

The assignment and supporting documents do not settle: Admin cancellation permissions/flow; the precise “collection starts” boundary; every transition guard and recovery path; when payment becomes `PENDING` and how gateway cancellation maps to payment status; fee confirmation actor/timing and rounding/currency rules; exact weight validation bounds; per-category processing-status update event; notification recipients and delivery properties beyond explicitly listed events; report date/aggregation semantics; or exact Operator-page coverage for advanced list controls. These remain **TBD** and are not resolved by this specification.
