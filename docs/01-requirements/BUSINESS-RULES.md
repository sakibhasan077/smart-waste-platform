# Business Rules

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Draft; rules below distinguish assignment statements from unresolved interpretation.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting documents:** [PROJECT-CONTEXT.md](../00-project-overview/PROJECT-CONTEXT.md), [BUSINESS-REQUIREMENTS.md](./BUSINESS-REQUIREMENTS.md), [FUNCTIONAL-REQUIREMENTS.md](./FUNCTIONAL-REQUIREMENTS.md), and [NON-FUNCTIONAL-REQUIREMENTS.md](./NON-FUNCTIONAL-REQUIREMENTS.md).

The assignment is authoritative. **Explicit** identifies a rule stated in the assignment. **TBD** identifies a behavior that the sources do not settle; it is not an additional rule. Rules are business constraints and do not specify data structures or interfaces.

## 1. User Roles and Permissions

| ID | Priority | Rule |
|---|---|---|
| BR-001 | Must | The platform shall have exactly three registered user types: `Admin`, `Operator`, and `Customer`. An unauthenticated Guest is a public-site actor, not a registered user type. **Explicit** |
| BR-002 | Must | A Customer shall be able to access only that Customer’s own collection requests and payment records. **Explicit** |
| BR-003 | Must | An Operator shall be able to view and manage only collection requests assigned to that Operator. **Explicit** |
| BR-004 | Must | Admin shall manage the platform and its categories, Operators, service areas, and collection requests as specified in these rules. **Explicit** |
| BR-005 | Must | Customers shall not assign Operators to requests or approve their own requests. **Explicit** |
| BR-006 | Must | Users shall not be able to change their own role. **Explicit** |

## 2. Registration and Admin/Operator Creation

| ID | Priority | Rule |
|---|---|---|
| BR-007 | Must | Public registration shall create Customer accounts only. Registration collects full name, email, password, and phone number; email must be unique. **Explicit** |
| BR-008 | Must | Only Admin shall create Operator accounts. Operator creation collects full name, email, phone number, and a temporary password. **Explicit** |
| BR-009 | Must | The initial Admin account shall be created through a secure initial setup. The procedure and what constitutes “secure” are **TBD**. |
| BR-010 | Must | Admin may delete an Operator account only when it is unused; an Operator with existing collection records shall be deactivated rather than deleted. **Explicit** “Unused” is not further defined. |

## 3. Waste Categories and Service Areas

| ID | Priority | Rule |
|---|---|---|
| BR-011 | Must | Admin shall manage each waste category’s name, description, image, price per kg, and active/inactive status. A category image is required. **Explicit** |
| BR-012 | Must | Customers may select one or more active waste categories for a new request. Inactive categories shall not be selectable for new requests. **Explicit** |
| BR-013 | Must | Admin may delete unused categories. A category already used in collection records shall be deactivated, not deleted; existing requests shall retain their saved category information. **Explicit** |
| BR-014 | Must | Admin shall manage service areas, including area name, city or district, short description, and active/inactive status. **Explicit** |
| BR-015 | Must | A Customer may request collection only from an active Admin-managed service area. **Explicit** |
| BR-016 | Must | Admin may delete unused service areas. **Explicit** The meaning of “unused” and the required treatment of areas referenced by existing requests are **TBD**. |
| BR-017 | TBD | The assignment does not define whether an existing request’s eligibility or saved area information changes when its category or service area is later deactivated or edited; existing-category information retention is explicitly required by BR-013. |

## 4. Collection Request Creation and Cancellation

| ID | Priority | Rule |
|---|---|---|
| BR-018 | Must | For each selected category, the Customer shall provide estimated weight in kilograms; category description and waste image are optional. Estimated weight is for initial pricing and planning; the Operator records actual weight after collection. **Explicit** |
| BR-019 | Must | A request shall include pickup address, city/area, preferred pickup date, and preferred time slot. Additional instructions are optional. **Explicit** |
| BR-020 | Must | Before submission, the request review shall show selected categories, estimated quantities, applicable unit prices, estimated collection fee, and pickup details. The estimate shall use current Admin-defined pricing. **Explicit** |
| BR-021 | Must | On submission, the system shall generate a unique request number and save Customer information, selected categories, estimated quantities, applicable unit prices, and pickup information. It shall set request status to `REQUESTED` and payment status to `UNPAID`. **Explicit** |
| BR-022 | Must | A Customer may cancel a request only while its request status is `REQUESTED`, `APPROVED`, or `SCHEDULED`. A Customer may not directly cancel after collection starts. **Explicit** |
| BR-023 | TBD | The status summary says a Customer or Admin may cancel before collection, while the detailed cancellation rule specifies only Customer cancellation in `REQUESTED`, `APPROVED`, or `SCHEDULED`. Admin cancellation authority, eligible statuses, and workflow are unresolved; do not infer them. |
| BR-024 | TBD | “Collection starts” is not defined precisely. The relationship between this boundary and the last Customer-cancellable status (`SCHEDULED`) needs confirmation. |

## 5. Request Approval and Operator Assignment

| ID | Priority | Rule |
|---|---|---|
| BR-025 | Must | Admin shall review Customer requests and may approve a request by selecting and assigning an active Operator. On approval, request status becomes `APPROVED`. **Explicit** |
| BR-026 | Must | Admin may reject a request before collection starts, shall enter and save a rejection reason, and shall change request status to `REJECTED`. **Explicit** The allowed status set for rejection is not specified. |
| BR-027 | Must | Admin may reassign an Operator before collection starts. **Explicit** The precise boundary for “before collection starts” is **TBD** (see BR-024). |
| BR-028 | TBD | The assignment’s detailed workflow associates approval with Operator assignment and `APPROVED`; it defines no separate assignment status. Any alternative approval/assignment ordering is unresolved. |

## 6. Collection and Actual Weight Recording

| ID | Priority | Rule |
|---|---|---|
| BR-029 | Must | The assigned Operator shall confirm a pickup date and time slot. After the schedule is saved, request status becomes `SCHEDULED`. **Explicit** |
| BR-030 | Must | After collection, the Operator shall record actual collected weight for each selected category and the collection date. Collection proof image and notes are optional. **Explicit** |
| BR-031 | Must | After successful submission of collection details, request status becomes `COLLECTED`. **Explicit** |
| BR-032 | TBD | The assignment requires validation of actual collected quantities but does not specify bounds, precision, or whether zero weight is valid. These validation conditions require confirmation. |

## 7. Final Fee Calculation

| ID | Priority | Rule |
|---|---|---|
| BR-033 | Must | The final fee shall be calculated on the backend using actual collected weight and the saved unit price for each category: `Final Fee = Sum of (Actual Weight × Saved Price per KG)`. **Explicit** |
| BR-034 | Must | The calculated final amount shall be saved in the collection request and made visible to the Customer. The Operator shall not change unit prices or enter an arbitrary final amount. **Explicit** |
| BR-035 | Must | After the final amount is confirmed, request status becomes `AWAITING_PAYMENT`. **Explicit** Who confirms the amount and the meaning/timing of confirmation are **TBD**. |
| BR-036 | TBD | Currency, rounding precision, tax, additional fees, discounts, and fee adjustment rules are not specified. No such calculation component is implied by BR-033. |

## 8. Payment and Transaction Rules

| ID | Priority | Rule |
|---|---|---|
| BR-037 | Must | The Customer pays the final collection fee through the selected payment gateway. The assignment lists SSLCommerz or Stripe and requires choosing one; the choice is unresolved in these documents. **Explicit** |
| BR-038 | Must | A payment shall be treated as successful only after server-side verification with the payment gateway. A frontend success page alone shall not establish payment success. **Explicit** |
| BR-039 | Must | The system shall save transaction records and handle gateway success, failure, and cancellation. **Explicit** |
| BR-040 | Must | The system shall not process the same transaction more than once and shall not allow more than one successful payment for the same collection request. **Explicit** |
| BR-041 | Must | A failed payment shall not mark the request as paid. Customers shall be allowed to retry failed or cancelled payments. **Explicit** |
| BR-042 | Must | Only verified successful payment shall set payment status and request status to `PAID`. Request status and payment status shall remain distinct. **Explicit** |
| BR-043 | TBD | The payment status `PENDING` is defined as a valid value, but the event that sets or clears it is not specified. |
| BR-044 | TBD | The assignment does not state refund, partial payment, chargeback, payment timeout, or gateway-cancellation mapping rules. |

## 9. Recycling Validation and Processing

| ID | Priority | Rule |
|---|---|---|
| BR-045 | Must | After successful payment, the Operator shall record recycling/processing information for each waste category: actual collected weight, recyclable weight, non-recyclable weight, optional applicable recycling center, and processing notes. **Explicit** |
| BR-046 | Must | For each category, `Recyclable Weight + Non-Recyclable Weight = Actual Collected Weight`. The system shall validate this equality. **Explicit** |
| BR-047 | Must | A selected recycling center, where applicable, shall be active. Selecting a recycling center is optional where applicable. **Explicit** |
| BR-048 | Must | Processing status shall use only `PENDING` and `PROCESSED`. **Explicit** |
| BR-049 | Must | The Operator may mark a request `COMPLETED` only after all waste categories in that request have been processed. **Explicit** |
| BR-050 | TBD | The precise event that changes an individual category’s processing status to `PROCESSED`, and the treatment of an absent/`PENDING` status in the all-categories completion check, are not detailed beyond the rule in BR-049. |

## 10. Request and Payment Status Rules

| ID | Priority | Rule |
|---|---|---|
| BR-051 | Must | Request status values and meanings shall be: `REQUESTED` (Customer submitted); `APPROVED` (Admin approved and assigned an Operator); `REJECTED` (Admin rejected); `SCHEDULED` (Operator confirmed pickup schedule); `COLLECTED` (Operator recorded actual quantities); `AWAITING_PAYMENT` (final fee is ready); `PAID` (payment successfully verified); `COMPLETED` (waste processing finished); `CANCELLED` (request cancelled before collection). **Explicit** |
| BR-052 | Must | The normal request-status sequence shall be `REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED`. `REJECTED` and `CANCELLED` are alternative outcomes. **Explicit** |
| BR-053 | Must | Payment status shall be separate from request status and shall use only `UNPAID`, `PENDING`, `PAID`, and `FAILED`. A request may be `AWAITING_PAYMENT` while its payment status is `UNPAID`. **Explicit** |
| BR-054 | Must | After verified successful payment, both payment status and request status shall become `PAID`. A failed payment shall not produce either paid outcome. **Explicit** |
| BR-055 | TBD | The assignment does not define all transition guards, reopening/recovery paths, or how a cancelled payment maps to payment status. Preserve the named statuses; do not infer additional status values or transitions. |

## 11. Data Ownership and Deletion Restrictions

| ID | Priority | Rule |
|---|---|---|
| BR-056 | Must | Customers shall access only their own collection requests and payment records; Operators shall access/manage only their assigned requests. **Explicit** |
| BR-057 | Must | Admin shall not delete a collection request that contains collection or payment records. **Explicit** |
| BR-058 | Must | Categories used in collection records shall be deactivated rather than deleted, and existing requests shall retain their saved category information. **Explicit** |
| BR-059 | Must | Operators with existing collection records shall be deactivated rather than deleted. **Explicit** |
| BR-060 | TBD | The assignment does not define deletion/retention rules for Customer accounts, payment transactions, notifications, or service areas that are referenced by existing requests. |

## 12. Notification Rules

| ID | Priority | Rule |
|---|---|---|
| BR-061 | Must | The system shall provide basic in-app notifications for new collection requests, request approval, request rejection, pickup scheduling, waste collection, payment completion, and recycling completion. **Explicit** |
| BR-062 | Must | Each notification shall be associated with the correct user. Notifications shall be retrievable by ordinary fetching; real-time WebSocket delivery is not required. **Explicit** |
| BR-063 | TBD | Exact recipients for each event are not fully enumerated. The workflow explicitly says approval notifies Customer and Operator, rejection notifies Customer, scheduling notifies Customer, payment completion notifies Customer, and completion notifies Customer; recipient rules for the remaining events and delivery timing need confirmation. |
| BR-064 | TBD | Notification read/unread behavior, retention, preferences, and delivery guarantees are unspecified. |

## Unresolved Items and Cross-Document Differences

- **Admin cancellation:** Assignment status summary allows Customer or Admin cancellation before collection; detailed Customer rules only authorize Customer cancellation in `REQUESTED`, `APPROVED`, or `SCHEDULED`. The BRD and FRD preserve this as unresolved rather than defining Admin permissions. See BR-023–BR-024.
- **Registered roles vs. actors:** Project context and assignment say exactly three user types. The FRD additionally names Guest as an unauthenticated actor; this is not a conflict in registered roles. See BR-001.
- **Status transitions:** Assignment supplies the normal sequence and alternatives but not every transition guard, payment retry mapping, or recovery path. See BR-043, BR-050, and BR-055.
- **“Before collection” boundary:** Rejection, reassignment, cancellation, and the `CANCELLED` meaning depend on an undefined boundary. See BR-024, BR-026–BR-027.
- **Confirmation and calculations:** Fee confirmation actor, currency, rounding, taxes, and other adjustments are unspecified. See BR-035–BR-036.
- **Other TBD areas:** Initial Admin setup procedure; meanings of “unused” records; behavior when service areas are deactivated; actual-weight validation bounds; payment provider and refund/time-out rules; recycling status timing; data retention; and notification recipients/behavior. See the relevant rules above.

No supporting document is used to silently override the assignment. Where the BRD or FRD makes a derived interpretation more specific than the assignment, the document labels that point unresolved or as a supporting interpretation above.
