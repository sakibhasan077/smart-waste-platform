# Functional Requirements Document

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Draft; unresolved behavior is marked **TBD**.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting context:** [BUSINESS-REQUIREMENTS.md](./BUSINESS-REQUIREMENTS.md), [PROJECT-CONTEXT.md](../00-project-overview/PROJECT-CONTEXT.md)

## 1. Introduction and Purpose

This document states the externally observable functions required by the assignment for the Smart Waste Collection & Recycling Platform. The assignment PDF is authoritative; the BRD is supporting context. The project context lists Admin, Operator, and Customer, while the assignment explicitly adds Guest as an unauthenticated public-site actor; this does not add a fourth registered user type. The assignment does not prescribe Must/Should/Could ratings. For this draft, **Must** means explicitly required for assignment compliance; lower ratings are not used unless a feature is explicitly optional. “TBD” identifies behavior the source does not settle, not a new requirement.

## 2. System Actors

- **Guest:** Unauthenticated visitor who can view public pages and access registration/login.
- **Customer:** Registered user who requests waste collection, tracks own requests, pays, views payment/recycling information, and maintains profile information.
- **Operator:** Registered operational user who manages only assigned requests, schedules and records collection, calculates final fees through the system, and records processing.
- **Admin:** Administrative user who manages the platform, Operators, categories, service areas, and collection requests.

## 3–13. Functional Requirements

Priorities in this document are draft classifications as defined above. Each requirement is independently identifiable and testable. **TBD** details must not be treated as implied behavior.

### Public website requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-001 | Must | The public website shall provide Home, About Us, Services, Categories, Login, and Register navigation, plus a brand/logo. |
| FR-002 | Must | A Guest shall be able to access public pages without logging in. The public site shall explain services, the collection process, and environmental benefits. |
| FR-003 | Must | The homepage shall include a hero heading, description, relevant banner image, “Request Waste Pickup” action, and “Explore Services” action. The former shall lead to login/registration or the Customer request page; the latter shall lead to Services. Exact logged-in routing for the former is **TBD**. |
| FR-004 | Must | The homepage shall display active waste categories with image, name, short description, and Learn More option, sourced dynamically from the same managed category data used by Admin. |
| FR-005 | Must | The homepage shall include “Why Choose Us?”, “How It Works”, and recycling-awareness sections, and two additional sections. The content/design of the two additional sections is **TBD**. |
| FR-006 | Must | The Services page shall show service cards with descriptions and relevant images/icons, dynamically display available categories where applicable, and provide a Request Pickup action. A separate service-management system shall not be required. |
| FR-007 | Must | The Waste Categories page shall display active categories with name, image, description, accepted-waste examples, and price/kg where available; it shall provide details (section or modal) and Request Pickup action. Category data shall be fetched from the backend, not hardcoded. |
| FR-008 | Must | The footer shall include logo, short platform description, quick navigation, waste-category links, contact information including email and phone, social links, Privacy Policy, Terms and Conditions, and copyright information. |
| FR-009 | Must | Public navigation shall show Login and Register when logged out. When logged in, it shall hide those actions and show Dashboard, user profile information, and a Profile/Logout dropdown. Dashboard destination shall depend on role. |
| FR-010 | Must | All pages shall support mobile, tablet, and desktop layouts without broken layouts or horizontal scrolling. |
| FR-011 | Must | The system shall provide loading states for initial application load, dashboard/table data, form submission, image upload, payment processing, and AI responses; skeletons or suitable animations may be used. |
| FR-012 | Must | The system shall provide user-friendly custom 404, 500, unauthorized, and access-denied pages/messages. |

### Authentication and authorization

| ID | Priority | Requirement |
|---|---|---|
| FR-013 | Must | Public registration shall create Customer accounts only and collect full name, email, password, and phone number; required fields shall be validated and email shall be unique. Customers shall not select Admin or Operator roles. |
| FR-014 | Must | The system shall support login with email/password and Google login, and display appropriate success/error messages. Passwords shall be stored securely. |
| FR-015 | Must | Admin account creation shall use a secure initial setup. Only Admin shall be able to create Operator accounts. Users shall not be able to change their own roles. The exact initial-setup procedure is **TBD**. |
| FR-016 | Must | The system shall protect dashboard pages and private backend operations by authentication and role. Unauthenticated users shall be redirected to Login; authenticated users shall be routed to Customer `/dashboard`, Operator `/operator/dashboard`, or Admin `/admin/dashboard`. |
| FR-017 | Must | Customers shall not access Admin or Operator dashboards; Operators shall not access Admin dashboards; Admin shall access administrative pages. Unauthorized and forbidden access shall receive appropriate handling. |
| FR-018 | Must | Protected Express requests shall carry `Authorization: Bearer <token>` and the backend shall verify the JWT before processing them. Authorization shall enforce role and resource ownership, including Customer-owned and Operator-assigned requests. |

### Customer functional requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-019 | Must | Customer dashboard shall show Total Requests, Pending Requests, Scheduled Pickups, Completed Collections, Total Waste Collected, Total Amount Paid, recent requests, and request-status overview; all figures shall use only the logged-in Customer’s records. |
| FR-020 | Must | A Customer shall be able to create one request containing multiple active waste categories. For each selected category, the form shall collect estimated kg and allow optional description and waste image. The estimate shall be identified as for initial pricing/planning; actual weight is recorded by Operator. |
| FR-021 | Must | Request pickup information shall collect address, city/area, preferred pickup date, preferred time slot, and optional instructions. The chosen area shall be an active Admin-managed service area. |
| FR-022 | Must | Before submission, the Customer shall see selected categories, estimated quantities, unit prices, estimated fee, address, preferred date, and time. Estimated fee shall use current Admin-defined pricing. |
| FR-023 | Must | On request submission, the system shall generate a unique request number, save Customer/request/category/estimate/price/pickup data, set request status `REQUESTED` and payment status `UNPAID`, show confirmation, and make the request available in Admin’s request view. Customers shall not assign Operators or approve their own requests. |
| FR-024 | Must | A Customer shall be able to list only their own requests, search by request number, filter by request status, sort by request date, and open request details with status badges. |
| FR-025 | Must | Request details shall show request number, categories, estimated and actual weights, pickup address, scheduled date, assigned Operator information, estimated and final fees, payment and collection statuses, collection notes, recycling summary, and a status timeline. A Customer shall not access another Customer’s request. |
| FR-026 | Must | A Customer shall be able to cancel a request only in `REQUESTED`, `APPROVED`, or `SCHEDULED`. Direct Customer cancellation shall not be available after collection starts. Whether Admin cancellation follows the same boundary and its exact interaction are **TBD** in the source. |
| FR-027 | Must | Customer payment history shall list own request number, transaction ID, amount, method, date, and payment status, with a View Details action. A Customer shall not view another user’s payment records. |
| FR-028 | Must | A Customer shall be able to view and update profile information. Changing email is not required. Customer profile image upload shall be supported and optional. |

### Operator functional requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-029 | Must | Operator dashboard shall show Total Assigned Requests, New Assigned Requests, Scheduled Pickups, Collected Requests, Completed Requests, collection statistics, waste-category distribution, and total collected weight. |
| FR-030 | Must | An Operator shall list and view only requests assigned to that Operator. The list shall show request number, Customer name, pickup address, preferred date, categories, estimated weight, and current status. |
| FR-031 | Must | For an assigned request, the Operator shall be able to view Customer/pickup details, selected categories, estimated quantities, instructions, and preferred date, then save a confirmed pickup date and time slot. Saving the confirmed schedule shall set request status to `SCHEDULED`. |
| FR-032 | Must | After collection, the Operator shall record actual weight for each selected category, collection date, and optional proof image and notes. Successful submission shall set request status to `COLLECTED`. |
| FR-033 | Must | After actual weights are recorded, the system shall calculate and save final fee on the backend as `Sum of (Actual Weight × Saved Price per KG)` using saved unit prices, and make the fee visible to the Customer. After the final amount is confirmed, request status shall become `AWAITING_PAYMENT`; the confirming actor and event are **TBD** because the assignment describes confirmation in one section but does not identify who confirms it. Operator shall not edit unit prices or enter an arbitrary final amount. |
| FR-034 | Must | After successful payment, the Operator shall record per-category actual collected, recyclable, and non-recyclable weights; optional applicable recycling center; and processing notes. The system shall validate `Recyclable Weight + Non-Recyclable Weight = Actual Collected Weight`, save the information, and use only processing statuses `PENDING` and `PROCESSED`. |
| FR-035 | Must | Operator shall be able to mark a request `COMPLETED` only after all its selected categories have been processed. Recycling information shall be visible to Admin and the relevant Customer. |
| FR-036 | Must | Operator profile image upload shall be supported and optional. Operators shall not manage requests assigned to other Operators. |

### Admin functional requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-037 | Must | Admin dashboard shall show totals for Customers, Operators, requests, pending requests, scheduled pickups, completed requests, collected waste, recycled waste, and revenue, plus monthly requests/revenue, category distribution, recycled vs. non-recycled waste, and request-status distribution charts. |
| FR-038 | Must | Admin shall create, view, update, and delete unused waste categories with name, description, required image, price/kg, and active status. Admin shall deactivate rather than delete categories used in collection records; inactive categories shall be unavailable for new requests, and existing requests shall retain saved category information. |
| FR-039 | Must | Admin shall create Operator accounts with full name, email, phone number, and temporary password; view Operators, details, assignments, and collection statistics; and update Operator information and activation. Unused Operators may be deleted; Operators with existing collection records shall be deactivated rather than deleted. Only Admin may create them. |
| FR-040 | Must | Admin shall create, view, update, activate/deactivate, and delete unused service areas. Each area shall have area name, city/district, short description, and active/inactive status. Customers shall be able to request service only in active areas. |
| FR-041 | Must | Admin shall view all collection requests, search by request number or Customer name, filter by request status and payment status, and view request details. |
| FR-042 | Must | Admin shall review a Customer request, select and assign an active Operator, approve the request, and notify the Customer and Operator. Approval shall set status `APPROVED`. |
| FR-043 | Must | Admin shall be able to reject a request before collection starts, enter and save a rejection reason, set status `REJECTED`, and notify the Customer. Admin shall be able to reassign an Operator before collection starts. Exact definition of “collection starts” is **TBD**. |
| FR-044 | Must | Admin shall not delete requests that contain collection or payment records. |

### Collection request workflow and statuses

| ID | Priority | Requirement |
|---|---|---|
| FR-045 | Must | The system shall support request statuses and meanings exactly as follows: `REQUESTED` (Customer submitted), `APPROVED` (Admin approved and assigned Operator), `REJECTED` (Admin rejected), `SCHEDULED` (Operator confirmed schedule), `COLLECTED` (Operator recorded actual quantities), `AWAITING_PAYMENT` (final fee ready), `PAID` (payment verified), `COMPLETED` (processing finished), and `CANCELLED` (cancelled before collection). |
| FR-046 | Must | The normal request sequence shall be `REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED`; `REJECTED` and `CANCELLED` are alternative outcomes. The source does not define every transition guard or recovery path; unspecified transitions are **TBD**. |
| FR-047 | Must | The system shall keep payment status separate from request status. Payment status values shall be `UNPAID`, `PENDING`, `PAID`, and `FAILED`. For verified successful payment, both payment status and request status shall become `PAID`. The exact event that sets payment status `PENDING` is **TBD**. |

### Payment requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-048 | Must | The Customer shall be able to view the final collection fee, initiate payment through one selected gateway (SSLCommerz or Stripe), and be redirected to that gateway. The gateway choice is **TBD**. |
| FR-049 | Must | The backend shall create payment sessions, handle success/failure/cancellation responses, verify responses using the gateway’s server-side mechanism, save transaction records, and show payment results to the Customer. |
| FR-050 | Must | Only a server-side verified successful payment shall set payment status to `PAID` and request status to `PAID`; frontend success alone shall not confirm payment. Failed payment shall not mark a request paid. |
| FR-051 | Must | The system shall prevent duplicate transaction processing and more than one successful payment for a collection request. Customers shall be able to retry failed or cancelled payments. |
| FR-052 | Must | Payment information and operations shall be validated. Payment method, currency, refund handling, and detailed behavior for gateway timeouts or ambiguous results are **TBD**. |

### Recycling and processing requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-053 | Must | The Operator shall record processing only after successful payment and shall capture per-category recyclable/non-recyclable quantities, applicable active recycling center where applicable, and processing notes. External recycling-center integration and complicated batch management are not required. |
| FR-054 | Must | Recycling quantities shall reconcile to actual collected quantity per category; the system shall save recycling information and update processing status using only `PENDING` or `PROCESSED`. |
| FR-055 | Must | The Operator shall be able to complete the request only when all selected categories have been processed. Admin and Customer shall be able to view the recycling information. |
| FR-056 | Must | Dashboard/reporting shall include total collected waste by category, recyclable and non-recyclable totals, monthly collection and revenue, area-wise collection, recycling-center performance, and request-status distribution, generated from actual records. Exact aggregation periods, boundary rules, and treatment of incomplete records are **TBD**. |

### Notification requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-057 | Must | The system shall provide basic in-app notifications for relevant events, including new request, approval, rejection, pickup scheduling, collection, payment completion, and recycling completion, and associate each notification with the correct user. |
| FR-058 | Must | Notifications shall be retrievable without WebSockets; ordinary fetching is sufficient. Read/unread behavior, retention, delivery timing, and notification preferences are **TBD**. |

### AI chatbot requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-059 | Must | The platform shall provide an AI Waste Management Assistant able to explain waste categories; suggest categories from user descriptions; explain plastic, paper, glass, and metal recycling; explain accepted waste; guide collection requests and platform process; provide waste-reduction tips; and answer general recycling questions. A general recycling assistant is sufficient. |
| FR-060 | Must | The chatbot interface shall display user messages and AI responses, allow multiple messages, and show loading and error states. |
| FR-061 | Must | The AI integration shall handle requests through the backend, keep the provider key in environment configuration, provide suitable assistant instructions, and handle service errors. Provider selection (Gemini or another suitable service) is **TBD**. |
| FR-062 | Must | The AI assistant shall not invent collection records, payment information, or platform statistics. AI image classification, image generation, and advanced AI automation are not required. |

### Search, filtering, sorting and pagination

| ID | Priority | Requirement |
|---|---|---|
| FR-063 | Must | Customer request list shall support request-number search, status filtering, and request-date sorting. |
| FR-064 | Must | Admin request list shall support search by request number and Customer name, plus request-status and payment-status filters. |
| FR-065 | Must | Relevant Admin and Operator pages shall provide advanced search, sorting, filtering, and pagination. The exact set of pages, searchable fields, sort options, filter combinations, and pagination controls are **TBD** by the assignment. |
| FR-066 | Must | Dashboard statistics and charts shall be calculated from actual records and Customer dashboard figures shall be restricted to the logged-in Customer’s own data. |

### Cross-cutting functional requirements

| ID | Priority | Requirement |
|---|---|---|
| FR-067 | Must | Image upload capability shall cover category, Customer profile, Operator profile, waste, and collection-proof images. A category image is required; Customer-profile, Operator-profile, waste, and collection-proof images are optional. The system shall validate image type and size. Exact allowed formats and limits are **TBD**. |
| FR-068 | Must | The system shall validate Registration, Login, collection requests, category creation, pricing management, Operator creation, recycling records, and payment information on both frontend and backend. Exact field-level validation rules beyond those stated above are **TBD**. |
| FR-069 | Must | The final submission shall provide live frontend and backend URLs, GitHub repository URL, and demo credentials for Admin, Operator, and Customer. |

## Unresolved Points

The assignment does not settle: Admin cancellation interaction and exact cancellation/reassignment boundary (“collection starts”); all status transition guards and recovery cases; when payment becomes `PENDING`; gateway/provider selection, currency, refunds, timeout handling; exact search/pagination behavior and which Operator pages receive it; notification read state, retention, timing, and preferences; upload file formats/size limits; report date ranges and aggregation rules; initial Admin setup procedure; public-page content and the two additional homepage sections; and exact field-level validation where not explicitly provided. These remain **TBD**, not implied requirements.
