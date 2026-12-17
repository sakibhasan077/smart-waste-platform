# Business Requirements Document

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Draft — derived from the assignment brief; unresolved items are explicitly identified below.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Related context:** [PROJECT-CONTEXT.md](../00-project-overview/PROJECT-CONTEXT.md)

## 1. Project Background and Problem Statement

The assignment describes a platform for households and businesses to request waste collection, and for a waste management company to manage collection, waste sorting, and recycling. Its stated purpose is to make waste collection easier, encourage recycling, and help reduce improper waste disposal. The business problem is the need to coordinate customer requests, company review and assignment, pickup, payment, and downstream processing in one service platform.

This section summarizes the assignment; it does not assert independently verified client needs beyond that source.

## 2. Business Goals and Objectives

The assignment’s stated goals are to:

- Make waste collection easier for households and businesses.
- Encourage recycling and help reduce improper waste disposal.
- Enable the company to manage collection, sorting, and recycling activities.

The following objectives are derived from the assignment’s requested capabilities, not additional client requirements:

- Provide role-appropriate access and dashboards for Customers, Operators, and Admins.
- Support a traceable request lifecycle from submission through collection, verified payment, and processing completion.
- Make collection charges based on actual collected quantities and saved category prices.
- Make collection and recycling progress visible to the relevant users.

## 3. Project Scope

### In scope (per assignment)

- Public-facing platform information, service and waste-category pages, and role-based dashboards.
- Customer registration, login, collection requests, request tracking and eligible cancellation, payment, payment history, and profile viewing/updating.
- Admin management of waste categories, Operators, service areas, and collection requests, including review, approval/assignment, rejection, and pre-collection reassignment.
- Operator management of assigned requests, pickup scheduling, recording actual weights, final-fee calculation from saved prices, and recycling/processing records.
- Integration of one payment gateway (SSLCommerz or Stripe), with server-side verification and payment status handling.
- AI-powered waste management assistant for general recycling and platform guidance, subject to the limitations in section 7.
- In-app notifications, image uploads, input validation, responsive pages, loading/error states, and the stated search, sorting, filtering, pagination, dashboard, and validation challenge requirements.
- Submission deliverables: live frontend and backend URLs, GitHub repository URL, and demo credentials for each of the three roles.

### Out of scope (explicitly excluded or optional in the assignment)

- A separate service-management system; Admin-managed waste categories serve as available collection services.
- Complicated batch management, automated transportation, or external recycling-center integration.
- Real-time WebSocket notifications.
- AI image classification, image generation, and advanced AI automation.
- Email changes in the Customer profile.
- Collection-center selection is optional where applicable; an external center integration is not required.

**Scope boundary:** Other exclusions are not specified by the assignment and remain unresolved; this list should not be treated as a complete commercial/project boundary.

## 4. Stakeholders

| Stakeholder | Assignment-described interest or responsibility |
| --- | --- |
| Customers (households and businesses) | Request service, provide pickup and waste details, track requests, pay, and view processing information. |
| Operators | Manage requests assigned by Admin, schedule and record collection, and record waste processing. |
| Admin | Manage the platform, operational users and configuration, and review/approve or reject requests. |
| Waste management company | Operates the collection, sorting, and recycling service supported by the platform. |
| Payment gateway provider | Processes payments and provides a mechanism for server-side verification; provider is to be selected as one of SSLCommerz or Stripe. |
| AI service provider | Supports the general waste-management assistant; Gemini or another suitable service is allowed. |

No named client representative, sponsor, or additional stakeholder is identified in the assignment.

## 5. User Roles and Responsibilities

The platform must support **exactly three types of users**:

### Admin

- Manage the complete platform.
- Create/manage waste categories, Operators, and service areas, including activation/deactivation and restrictions on deleting records already in use.
- Review collection requests; approve and assign an active Operator, reject with a reason, and reassign before collection starts.
- View platform-level operational and collection dashboard information.
- The initial Admin account is created through a secure initial setup; only Admin can create Operator accounts. Users cannot change their own roles.

### Operator

- Access and manage only requests assigned to that Operator.
- Confirm pickup schedule and record actual collected weight by category, collection date, optional proof image, and optional notes.
- Allow the system to calculate final fee using actual weight and the saved price per kilogram; must not change unit prices or enter an arbitrary final amount.
- After successful payment, record recyclable and non-recyclable quantities, applicable recycling center, and processing notes; mark processing and, when all categories are processed, complete the request.

### Customer

- Register as a Customer and use the service to submit and track collection requests.
- Choose active waste categories and service areas, provide estimated quantities and pickup information, review the estimated fee, and submit requests.
- View only their own requests and payment records, view status and recycling information, and update profile information (email change is not required).
- Cancel a request only while its status is REQUESTED, APPROVED, or SCHEDULED; cannot cancel directly after collection starts.
- Pay the final collection fee and retry failed or cancelled payments.

## 6. High-Level Business Workflow

1. **Request:** Customer selects active categories, enters estimated quantities and pickup details, and submits. The platform generates a unique request number, saves applicable category prices and request data, calculates an estimate, and sets request status to `REQUESTED` and payment status to `UNPAID`.
2. **Review and assignment:** Admin reviews the request and approves it with an active Operator assignment or rejects it with a saved reason. Approval sets status to `APPROVED`; the relevant users are notified.
3. **Schedule:** Assigned Operator confirms the pickup date and time. Status becomes `SCHEDULED`, and Customer is notified.
4. **Collect and price:** Operator records actual weight for each category and collection details. Status becomes `COLLECTED`. The backend calculates and saves the final fee from actual weights and saved unit prices; status becomes `AWAITING_PAYMENT`, and Customer is notified.
5. **Pay:** Customer pays through the selected gateway. The backend verifies the gateway response and records the transaction. Only verified success sets payment status and request status to `PAID`.
6. **Process and complete:** After payment, Operator records recyclable and non-recyclable weights and applicable processing information. Once all selected categories are processed, Operator marks the request `COMPLETED`; Customer and Admin can view recycling information, and Customer is notified.

The normal request-status sequence is `REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED`. `REJECTED` and `CANCELLED` are alternative outcomes. Payment status is separate: `UNPAID`, `PENDING`, `PAID`, or `FAILED`.

## 7. Key Business Requirements

IDs below are organizational labels added for this BRD; they are not identifiers from the assignment.

### Access and public information

- **BR-01:** Support exactly Admin, Operator, and Customer roles; protect dashboards and private backend operations according to role and resource ownership.
- **BR-02:** Public registration creates Customer accounts only. Admin creates Operator accounts; users cannot change their own role. Registration requires full name, email, password, and phone number; email must be unique and passwords securely stored. Login by email/password and Google is specified.
- **BR-03:** Present public platform, service, and active waste-category information. Category information shown publicly must come from the same managed category source; do not hardcode it on the frontend.
- **BR-04:** Provide the specified public navigation and footer information, including brand/navigation, contact details, social links, privacy policy, terms, and copyright.

### Requests and collection operations

- **BR-05:** Customer request entry supports multiple active categories, estimated kg and optional description/image per category, pickup address/area, preferred date/time, and optional instructions. Selected area must be active.
- **BR-06:** Before submission, show selected categories, estimated quantities, unit prices, estimated fee, and pickup details using current Admin-defined prices. On submission, assign a unique request number and preserve the applicable unit prices and request details; initialize statuses to `REQUESTED` / `UNPAID`.
- **BR-07:** Customer request lists/details support the specified request-number search, status filtering, date sorting, status timeline, and request/payment/collection/recycling details. Customers access only their own records.
- **BR-08:** Customer cancellation is limited to `REQUESTED`, `APPROVED`, or `SCHEDULED`. Admin may reject before collection with a reason and may reassign an Operator before collection starts. Requests with collection or payment records must not be deleted.
- **BR-09:** Admin can review requests, assign an active Operator, approve, reject with reason, and notify the Customer and Operator as applicable. Operators can view/manage only their own assignments.
- **BR-10:** Operator records a confirmed pickup date/time and actual collected weight per selected category, with optional proof image and notes. Actual weight—not the estimate—drives the final fee.
- **BR-11:** Final fee is calculated on the backend as `sum(actual weight × saved price per kg)`. Operator cannot override saved prices or enter an arbitrary fee. The fee is visible to the Customer.

### Payment and processing

- **BR-12:** Integrate one gateway, SSLCommerz or Stripe. Handle successful, failed, and cancelled payments; verify responses server-side; record transactions; show results; permit retry after failure/cancellation; prevent duplicate transaction processing and multiple successful payments for a request. Frontend success alone must never establish `PAID`.
- **BR-13:** Keep request status distinct from payment status and use the status values and normal/alternative transitions stated in section 6.
- **BR-14:** After successful payment, Operator records actual, recyclable, and non-recyclable weights per category, optional applicable active recycling center, and processing notes. Enforce `recyclable weight + non-recyclable weight = actual collected weight`; processing status is only `PENDING` or `PROCESSED`.
- **BR-15:** Operator may mark a request `COMPLETED` only after every selected category has been processed. Recycling information is visible to Admin and Customer.

### Administration, reporting, and supporting capabilities

- **BR-16:** Admin manages category name, description, required category image, price/kg, and active status. Unused categories may be deleted; categories used in collection records are deactivated, and existing requests retain saved category information. Inactive categories are unavailable to new requests.
- **BR-17:** Admin creates and manages Operator accounts and service areas. Existing-record Operators are deactivated rather than deleted; inactive Operators cannot be selected for new assignment. Customers may request collection only in active areas.
- **BR-18:** Provide the specified Customer, Operator, and Admin dashboard summaries and charts, calculated from the appropriate logged-in Customer’s records or actual platform records as applicable. Challenge reporting includes category/area/recycling-center and monthly collection/revenue statistics; figures must come from actual records.
- **BR-19:** Provide an AI waste-management assistant for category explanations/suggestions, recycling information, accepted waste, request/process guidance, reduction tips, and general recycling questions. It must not invent collection records, payment information, or platform statistics. General recycling assistance is sufficient.
- **BR-20:** Provide basic in-app notifications associated with the correct user for relevant lifecycle events; ordinary API fetching is sufficient, and WebSockets are not required.
- **BR-21:** Support the specified image upload use cases and validate image type and size. Uploads are optional except category images.
- **BR-22:** Validate the listed forms and payment/recycling operations on frontend and backend; provide loading states, user-friendly 404/500/unauthorized/access-denied pages, and responsive mobile/tablet/desktop behavior.
- **BR-23:** Provide advanced search, sorting, filtering, and pagination on relevant Admin and Operator pages, and appropriate dashboard aggregations and payment/quantity validation as stated in the assignment challenges.
- **BR-24:** Meet the assignment’s final submission expectations: live frontend URL, live backend URL, GitHub repository URL, and Admin, Operator, and Customer demo credentials.

These requirements are business-level restatements of the assignment, not database, API, or implementation specifications.

## 8. Business Constraints and Assumptions

### Constraints explicitly stated in the assignment

- Exactly three user types: Admin, Operator, Customer.
- Select one payment gateway: SSLCommerz or Stripe.
- Use Better Auth with MongoDB for authentication/user information; use a compatible JWT integration, with the Express backend verifying bearer tokens on protected requests.
- The assignment’s candidate stack includes Next.js, Express.js, MongoDB, and Gemini or another suitable AI service. Several frontend library/language alternatives are listed; this BRD does not select among them.
- Category information is managed by Admin and reused as collection services; no separate service management system.
- No WebSocket notifications, complex batch management, automated transportation, or external recycling-center integration is required.
- Assignment-specific rules include saved-price fee calculation, payment verification, request/payment status separation, resource ownership, and recycling-weight reconciliation.

### Assumptions / proposed interpretations — require confirmation

- **Interpretation:** “Payment status becomes PAID” and “request status becomes PAID” after verified successful payment are treated as two separate field updates, consistent with the assignment’s explicit distinction.
- **Interpretation:** A request becomes `APPROVED` when Admin approves and assigns an Operator, as the detailed workflow states; no separate assignment status is defined.
- **Interpretation:** The detailed lifecycle in section 6 is used where summary/dashboard labels are less precise.
- **Unresolved:** The assignment says Customer or Admin may cancel before collection in its status section, but does not define Admin cancellation permissions/workflow elsewhere. Customer cancellation limits are explicit; Admin cancellation rules need confirmation.
- **Unresolved:** “Collection starts” is not defined more precisely for cancellation/reassignment boundaries.
- **Unresolved:** “Payment status” is listed as `PENDING`, but the exact event that sets it is not specified.
- **Unresolved:** The timing/meaning of `PENDING` and `PROCESSED` recycling statuses, including whether “all categories processed” means each must be `PROCESSED`, is not further elaborated.
- **Unresolved:** Area, time-slot, recycling-center, currency, tax/fee, refund, notification-channel, retention, and privacy/compliance policies are not fully defined.
- **Unresolved:** The AI provider choice and payment gateway choice remain open; “Gemini or another suitable AI service” and “SSLCommerz or Stripe” are alternatives, not confirmed selections.
- **Unresolved:** Assignment contains a design-direction statement (“unique and professional”) but no approved visual system. The initial preferences in PROJECT-CONTEXT.md are user-provided preferences and are not represented as assignment requirements or finalized decisions.

## 9. Success Criteria

The assignment does not define measurable business KPIs or numeric targets. The following are **proposed acceptance-oriented success criteria derived from its stated outcomes and requirements**, and require stakeholder approval:

- Each of the three roles can use only its permitted dashboards and records; cross-role and cross-customer/operator access is prevented.
- A Customer can submit an eligible request and follow its status through completion or an allowed rejection/cancellation outcome.
- Admin approval/assignment and Operator scheduling/collection produce the defined lifecycle statuses and relevant notifications.
- Final fee matches the sum of actual category weights multiplied by each saved price per kg; estimates do not replace actual collection weights.
- Only gateway-verified successful transactions result in `PAID`, and duplicate processing/successful payment is prevented.
- Recycling records reconcile exactly to actual collected weight; completion is available only after all categories are processed.
- Dashboard figures are based on actual applicable records, and Customer-specific figures are limited to that Customer’s records.
- The general AI assistant supports the listed guidance while not fabricating platform records, payment data, or statistics.
- Required submission deliverables are available: live frontend, live backend, repository URL, and demo credentials for all three roles.

Numeric service levels, adoption/recycling targets, financial targets, and acceptance-test ownership are not stated and remain unresolved.
