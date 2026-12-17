# Non-Functional Requirements Document

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Draft; unspecified targets and policies remain TBD.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting context:** [PROJECT-CONTEXT.md](../00-project-overview/PROJECT-CONTEXT.md), [BUSINESS-REQUIREMENTS.md](./BUSINESS-REQUIREMENTS.md), and [FUNCTIONAL-REQUIREMENTS.md](./FUNCTIONAL-REQUIREMENTS.md).

## 1. Introduction and Purpose

This document states quality, security, and operational constraints for the platform. The assignment is the primary source; existing requirement documents provide supporting context. Each NFR has an ID and priority: **Must** means explicitly required by the assignment; **Should** is a recommendation, not an approved client requirement. Unspecified limits or policies are marked **TBD** and are not implied by this document. This document does not select an architecture, database, API, or implementation.

## 2–11. Non-Functional Requirements

### Security

| ID | Priority | Requirement |
|---|---|---|
| NFR-001 | Must | The system shall verify the JWT presented as `Authorization: Bearer <token>` before processing a protected backend request. Token issuer, audience, expiry, signing, rotation, and revocation policies are **TBD**. |
| NFR-002 | Must | The system shall enforce role-based authorization for Admin, Operator, and Customer across protected dashboards and backend operations; public registration shall not permit a user to assign themselves an Admin or Operator role. |
| NFR-003 | Must | The system shall enforce resource ownership: Customers may access only their own requests and payment records, and Operators may access only requests assigned to them, except for authorized Admin access. |
| NFR-004 | Must | The system shall store passwords securely. The required password-storage approach and password policy are **TBD**. |
| NFR-005 | Must | Payment completion shall rely on server-side verification of gateway transaction details; client-reported success alone shall not mark a payment successful. The chosen gateway's security configuration and payment-data handling boundary are **TBD**. |

### Performance

| ID | Priority | Requirement |
|---|---|---|
| NFR-006 | Must | The system shall provide loading feedback while initial application data, dashboards, tables, form submissions, image uploads, payment processing, and AI responses are in progress. The assignment specifies no response-time targets; all measurable latency targets are **TBD**. |
| NFR-007 | Should | The project stakeholders should define measurable response-time and concurrent-user targets for key public, dashboard, search, payment, and chatbot interactions before performance acceptance. Targets are **TBD**; this is a recommendation, not an assignment mandate. |

### Reliability and Error Handling

| ID | Priority | Requirement |
|---|---|---|
| NFR-008 | Must | The system shall present clear, user-friendly handling for 404, 500, unauthorized, and access-denied conditions. Error messages shall not expose sensitive internal details. |
| NFR-009 | Must | The system shall display suitable error feedback when AI service operations fail and shall provide loading and response states for chatbot interactions. Retry behavior and service availability targets are **TBD**. |
| NFR-010 | Must | The system shall prevent duplicate transaction processing and more than one successful payment for a collection request, and shall verify transaction details with the selected gateway. Gateway timeout and ambiguous-result recovery behavior is **TBD**. |

### Usability and Accessibility

| ID | Priority | Requirement |
|---|---|---|
| NFR-011 | Must | The interface shall use readable font sizes, consistent heading typography, balanced paragraph spacing, consistent button styles, suitable icons/illustrations, uniform image sizing, consistent spacing and alignment, and subtle animations as specified by the assignment. |
| NFR-012 | Must | The interface shall show clear, user-friendly success and error feedback for relevant operations and shall provide confirmation dialogs for destructive actions. Exact dialog behavior is **TBD**. |
| NFR-013 | Should | The project should define and validate an accessibility conformance target, including keyboard use, focus visibility, semantic structure, and assistive-technology behavior. The assignment does not specify an accessibility standard or acceptance criteria; both are **TBD**. |

### Responsive Design

| ID | Priority | Requirement |
|---|---|---|
| NFR-014 | Must | All pages shall work properly on mobile, tablet, and desktop, without broken layouts or horizontal scrolling. Dashboards shall use a responsive sidebar and usable full-width content. Exact viewport breakpoints are **TBD**. |

### Data Integrity and Validation

| ID | Priority | Requirement |
|---|---|---|
| NFR-015 | Must | The system shall validate registration, login, collection requests, category creation, pricing management, Operator creation, recycling records, and payment information on both frontend and backend. Detailed field rules not stated in the assignment are **TBD**. |
| NFR-016 | Must | The system shall validate image file type and size for supported image uploads. Allowed formats and maximum file sizes are **TBD**. |
| NFR-017 | Must | The system shall validate actual collected quantities and enforce payment and recycling-operation validation, including the assignment's duplicate-payment and transaction-verification rules. Quantity tolerances and rounding rules, if any, are **TBD**. |

### Maintainability and Code Quality

| ID | Priority | Requirement |
|---|---|---|
| NFR-018 | Must | Public waste-category content shall use the same managed category data as Admin operations rather than being hardcoded on the frontend. |
| NFR-019 | Must | Dashboard statistics shall be generated from actual records; Customer dashboard figures shall be scoped to the authenticated Customer's own data. |
| NFR-020 | Should | The team should define project-specific code-quality, documentation, and maintainability acceptance criteria. The assignment does not specify linting, test coverage, or code-organization thresholds; these are **TBD** and recommendations only. |

### Image Uploads

| ID | Priority | Requirement |
|---|---|---|
| NFR-021 | Must | The system shall support uploads for waste-category, Customer-profile, Operator-profile, waste, and collection-proof images; uploads shall be optional except for waste-category images. |
| NFR-022 | Must | The system shall validate uploaded image type and size before accepting an upload. Exact supported formats, size limits, and rejection feedback are **TBD**. |
| NFR-023 | Must | The system shall provide a loading state during image upload. The assignment suggests Cloudinary or another suitable image-hosting service but does not finalize a provider. |

### Loading States and User Feedback

| ID | Priority | Requirement |
|---|---|---|
| NFR-024 | Must | The system shall provide appropriate loading states for initial application loading, dashboard and table data, form submission, image upload, payment processing, and AI responses; skeleton loaders or suitable loading animations may be used. |
| NFR-025 | Must | The system shall display clear, user-friendly success, error, and payment-result messages as applicable, without treating an unverified frontend payment result as authoritative. |

### Compatibility

| ID | Priority | Requirement |
|---|---|---|
| NFR-026 | Must | The application shall support mobile, tablet, and desktop form factors as specified in the assignment. Supported browsers, operating systems, minimum versions, and device-specific acceptance criteria are **TBD**. |

## 12. TBD Items and Recommendations

- **Performance:** no response-time, throughput, concurrency, or availability objectives are specified.
- **Security:** token lifecycle and cryptographic policies, password policy, payment-data handling boundary, and applicable privacy/security standards are unspecified.
- **Reliability:** service uptime, backup/recovery, retention, and gateway timeout/reconciliation policies are unspecified.
- **Usability/accessibility:** no accessibility conformance standard or formal usability acceptance criteria are stated. NFR-013 is a recommendation.
- **Data and uploads:** field-level validation beyond explicit rules, image formats and size limits, and quantity/rounding tolerances are unspecified.
- **Compatibility:** browser and operating-system support matrix is unspecified.
- **Maintainability:** quality metrics such as linting and test coverage are not specified; NFR-007 and NFR-020 are recommendations, not mandatory client requirements.

The initial visual choices recorded in PROJECT-CONTEXT.md are user-provided preferences, not mandatory NFRs or finalized design decisions.
