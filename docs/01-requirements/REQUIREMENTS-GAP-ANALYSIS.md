# Requirements Gap Analysis & Validation

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Review of the current draft requirements; not implementation verification.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting sources:** [PROJECT-CONTEXT.md](../00-project-overview/PROJECT-CONTEXT.md), [BUSINESS-REQUIREMENTS.md](./BUSINESS-REQUIREMENTS.md), [FUNCTIONAL-REQUIREMENTS.md](./FUNCTIONAL-REQUIREMENTS.md), [NON-FUNCTIONAL-REQUIREMENTS.md](./NON-FUNCTIONAL-REQUIREMENTS.md), [BUSINESS-RULES.md](./BUSINESS-RULES.md), [USE-CASE-SPECIFICATION.md](./USE-CASE-SPECIFICATION.md), and [REQUIREMENTS-TRACEABILITY-MATRIX.md](./REQUIREMENTS-TRACEABILITY-MATRIX.md).

## 1. Purpose and review method

This review checks whether the assignment's stated requirements are represented across the current requirements set, whether related documents agree, and whether the unresolved items are visible enough to prevent unsupported assumptions. The PDF is authoritative. The companion text extraction was used to search the PDF's content; the PDF remains the cited source. Existing requirement IDs are referenced exactly as written.

**Severity:** Critical = blocks a safe/valid core business outcome; High = material behavior or acceptance uncertainty likely to block or misdirect implementation; Medium = meaningful scope/verification gap; Low = limited ambiguity or editorial/traceability issue. Recommendations below are proposals for stakeholder clarification, not new client requirements.

## 2. Coverage overview

The assignment's major areas are represented in the current documents: public pages/navigation, authentication and roles, customer requests, dashboards, operator collection and fee calculation, payment, recycling, administration, notifications, chatbot, uploads, validation, responsive behavior, search/reporting challenges, UI direction, stack choices, and final submission deliverables. The RTM enumerates 24 BRD, 69 FRD, and 26 NFRD IDs (119 requirement IDs total) and all 64 business-rule IDs and 15 use-case IDs as trace targets. This is document coverage, not evidence that each item has a complete acceptance test or has been implemented.

The Use Case Specification and RTM now explicitly cover public browsing, Customer profile/payment history, and list controls. Remaining issues are unresolved lifecycle decisions and incomplete acceptance detail for operational behavior, reports, validation, UI, and compatibility. See findings below.

## 3. Findings

### Critical

No Critical findings identified from the documents reviewed. This does not certify implementation readiness or resolve the High-severity payment/lifecycle questions below.

### High

| ID | Finding and evidence | Recommended resolution / clarification | Final status |
|---|---|---|---|
| GAP-01 | **Cancellation authority and cutoff conflict.** Assignment-10_CAT_0014.pdf §6.3 says a Customer or Admin can cancel before collection; its customer request detail says Customer cancellation is allowed only in `REQUESTED`, `APPROVED`, or `SCHEDULED` and says direct cancellation is unavailable after collection starts. BRD `BR-08`, `FR-026`, and Business Rules `BR-022` cover Customer cancellation only; `BR-023` records the mismatch. What Admin can cancel and the precise cutoff are not specified. | Confirm whether Admin cancellation is permitted, which statuses qualify, what record/reason/notification behavior applies, and define “collection starts” consistently for Customer cancellation, Admin cancellation, rejection, and Operator reassignment (`FR-043`; Rules `BR-024`, `BR-026`–`BR-027`). Until confirmed, do not infer Admin behavior. | **Unresolved** — retained as TBD in FRD/Business Rules/UC and requires client decision. |
| GAP-02 | **Payment lifecycle has material unresolved states.** The assignment requires gateway success, failure, and cancellation handling, retry, server-side verification and separate request/payment statuses. It does not say when payment becomes `PENDING`, how cancellation/timeout maps to `FAILED` or another state, or how ambiguous gateway results recover. `FR-047`–`FR-052`, Rules `BR-043`–`BR-044`, `BR-055`, UC-007 and RTM mark these TBD. | Confirm status-setting events and retry/reconciliation behavior for success, failure, cancellation, timeout, and uncertain verification. Preserve the assignment's status values and verified-success rule; do not add states without approval. | **Unresolved** — specified payment safeguards retained; transition/recovery rules await client decisions. |
| GAP-03 | **Final fee readiness/confirmation transition is ambiguous.** Assignment-10_CAT_0014.pdf §5.2.D says the system calculates the fee after actual weights and that after “confirming” the amount status becomes `AWAITING_PAYMENT`; workflow §6.1 makes the backend calculate and change status without naming a confirming actor. `FR-033`, Rules `BR-035`, and UC-006 retain an unspecified confirmation condition. | Confirm whether fee calculation itself is the confirmation event or whether an actor must confirm, and specify the transition trigger. Also decide currency and rounding precision before fee acceptance (`BR-036`; `FR-052`). Do not modify the stated formula. | **Partially Resolved** — FR-033 now preserves formula, visibility, and `AWAITING_PAYMENT` on confirmation without implying the confirming actor; the actor/event and currency/rounding remain TBD. |
| GAP-04 | **Completion gate is described but processing-state update behavior is not.** The assignment defines only `PENDING` and `PROCESSED`, and says completion follows processing of all categories, but does not define when each category becomes `PROCESSED`. `FR-034`–`FR-035`, Rules `BR-048`–`BR-050`, UC-008, and RTM identify this TBD. | Clarify the event/actor that marks a category `PROCESSED`, and whether completion requires every category explicitly `PROCESSED`. Keep the assignment's two processing values and do not infer a third state. | **Unresolved** — named statuses and completion gate retained; processing transition is TBD. |

### Medium

| ID | Finding and evidence | Recommended resolution / clarification | Final status |
|---|---|---|---|
| GAP-05 | **Several assignment interactions lack dedicated use cases or detailed scenario coverage.** RTM §3 noted no dedicated use case for public browsing (`FR-001`–`FR-008`), Customer payment-history/profile actions (`FR-027`–`FR-028`), standalone search/sort/filter/pagination (`FR-063`–`FR-065`), or final deliverables (`FR-069`). | Use Case Specification now adds UC-013 public browsing, UC-014 profile/payment history, and UC-015 list controls; RTM links them. FR-069 is identified as a submission deliverable (not a user workflow), so a UC link is not applicable. | **Partially Resolved** — missing workflow cases and trace links addressed; FR-069 remains correctly unlinked to a user use case. |
| GAP-06 | **Search/pagination challenge scope is underspecified.** Assignment-10_CAT_0014.pdf §9 says advanced search/sorting/filtering/pagination applies to “relevant Admin and Operator pages” but does not identify all pages, fields, sort directions, filter combinations, or pagination behavior. `BR-23`, `FR-065`, and RTM §3 mark the gap. | Obtain a page-by-page list of required Admin/Operator views and supported search, filter, sort, and pagination controls; use that list as acceptance criteria. Known Customer/Admin list controls are separated from unspecified advanced controls in UC-015. | **Unresolved** — UC-015 preserves the stated controls; Operator-page/control coverage requires client clarification. |
| GAP-07 | **Dashboard/report calculations lack definitions.** The assignment requires monthly, area-wise, category, recycling-center performance, revenue, quantity, and status statistics, but does not define date boundaries, treatment of incomplete/cancelled requests, or “performance.” `FR-056`, `FR-066`, UC-010, Rules `BR-056`, and the RTM mark aggregation semantics unresolved. | Confirm calculation definitions, reporting periods/time zone, included statuses, and recycling-center performance measures. Keep all values grounded in actual records as required; do not invent a KPI formula. | **Unresolved** — data outputs remain specified; calculation semantics require clarification. |
| GAP-08 | **UI design requirements are only partly traceable to verifiable criteria.** Assignment-10_CAT_0014.pdf §11 asks for a “unique and professional” design, consistent type, colors, spacing, imagery, icons, subtle animations, responsive sidebar, full-width content, tables/pagination, and confirmation dialogs. NFR-011/012/014 plus FR-065 cover the specific criteria; user-provided initial design preferences in PROJECT-CONTEXT.md are not assignment requirements. | NFR-011 now explicitly includes assignment-required subtle animations; NFR-014 and FR-065 retain responsive dashboard and table/search behavior; NFR-012 retains destructive-action confirmation dialogs. Visual acceptance of subjective “unique and professional” quality still needs stakeholder approval. Keep project-context preferences labeled user-provided. | **Partially Resolved** — specific stated criteria are traceable; subjective visual acceptance remains open. |
| GAP-09 | **Validation rules are incomplete for operational values.** The assignment explicitly requires validation, but does not set allowed quantity ranges/precision, zero-weight behavior, image formats/limits, currency/rounding, or exact field constraints. `FR-067`–`FR-068`, Rules `BR-032`, `BR-036`, `BR-046`, NFR-015–NFR-017 and NFR-022, and the RTM preserve these as TBD. | Agree field-level constraints and upload limits before implementation acceptance. For recycling, preserve the stated equality `Recyclable Weight + Non-Recyclable Weight = Actual Collected Weight`; any tolerance or rounding behavior needs explicit approval. | **Unresolved** — explicit reconciliation equality remains, all unstated limits remain TBD. |
| GAP-10 | **Requirements labels blur mandatory and optional details in some grouped statements.** The assignment marks descriptions/images, collection proof/notes, and recycling center optional while the supporting capability itself is required. | FR-020, FR-032, FR-034, and NFR-021 already state optional fields; FR-067 now explicitly distinguishes required category images from optional profile/waste/proof images. “Must” rates the required capability and does not make optional fields required. | **Resolved** — optionality is explicit at field level; provider alternatives remain unselected. |

### Low

| ID | Finding and evidence | Recommended resolution / clarification | Final status |
|---|---|---|---|
| GAP-11 | **Identifier namespaces are easy to confuse.** BRD IDs `BR-01`–`BR-24` and Business Rules IDs `BR-001`–`BR-064` share the `BR` prefix. | RTM uses `BRD:` and `Rule:` source labels and retains every original ID unchanged. Continue source-qualifying cross-document references; do not renumber. | **Resolved** — source labels make the collision explicit without changing identifiers. |
| GAP-12 | **Some repeated requirements may be overlap rather than true duplication.** RTM identifies responsive behavior (`FR-010`, `NFR-014`, `NFR-026`), loading (`FR-011`, `NFR-006`, `NFR-024`), image uploads (`FR-067`, `NFR-016`, `NFR-021`–`NFR-023`), and record scoping/statistics (`FR-018`, `FR-066`, `NFR-003`, `NFR-019`) across functional and quality documents. | RTM now records that these are distinct functional and quality aspects and no duplicate requirement is confirmed. Preserve each ID; no consolidation or scope change is proposed. | **Resolved** — disposition documented; no actual duplicate was evidenced. |
| GAP-13 | **Guest actor wording may be mistaken for a fourth user role.** Project context and assignment specify exactly three user types, while the FRD and use cases include Guest. | FRD §2 and Use Case Specification §2, along with Rule BR-001, explicitly define Guest as unauthenticated and not a registered user type. | **Resolved** — source distinction is explicit. |

## 4. TBD and unresolved decision register

The following exact client questions remain open in one or more source documents. They clarify existing assignment text and are not proposed requirements:

- **Cancellation:** Does Admin have cancellation authority? If yes, which statuses qualify and what reason/record/notification behavior applies? What exact event defines “collection starts” for Customer cancellation, rejection, and Operator reassignment? (`FR-026`, `FR-043`; Rules `BR-023`–`BR-027`.)
- **Payment:** Which listed gateway is selected (SSLCommerz or Stripe)? When is `PENDING` set/cleared? How should cancellation, timeout, or ambiguous verification be handled using the documented status values? Are refunds in scope, what currency applies, and what payment-data boundary is required? (`FR-048`–`FR-052`; Rules `BR-037`, `BR-043`–`BR-044`, `BR-055`.)
- **Fee:** Who or what confirms the final amount, and what event transitions the request to `AWAITING_PAYMENT`? What currency and rounding precision apply, and are taxes, fees, discounts, or adjustments permitted? (`FR-033`; Rules `BR-035`–`BR-036`.)
- **Processing:** What event/actor sets each category to `PROCESSED`, and does completion require every selected category explicitly to have that value? (`FR-034`–`FR-035`; Rules `BR-048`–`BR-050`.)
- **Admin setup/deletion/areas:** What procedure constitutes secure initial Admin creation? What makes a category, Operator, or service area “unused,” and what happens to an existing request’s area when changed, deactivated, or considered for deletion? (`FR-015`, `FR-038`–`FR-040`; Rules `BR-009`–`BR-010`, `BR-016`–`BR-017`, `BR-060`.)
- **Validation/uploads/compatibility:** What minimum, maximum, decimal precision, and zero-weight rules apply to estimated/actual/recycling weights? Which image formats and maximum sizes are accepted? What currency/rounding rules apply? Which browsers, OSes, and minimum versions are supported? (`FR-032`, `FR-052`, `FR-067`–`FR-068`; NFR-015–NFR-017, NFR-022, NFR-026; Rules `BR-032`, `BR-036`.)
- **Search and reports:** Which Admin/Operator pages need advanced search, sorting, filtering, and pagination, and what fields/options/control behavior apply? What reporting period/time zone, included statuses, incomplete/cancelled-record treatment, and recycling-center performance measures should be used? (`FR-056`, `FR-065`–`FR-066`.)
- **Notifications:** Who receives each event not already assigned a recipient? What are delivery timing/guarantees, read/unread behavior, retention, preferences, and failure expectations? (`FR-057`–`FR-058`; Rules `BR-061`–`BR-064`.)
- **AI and homepage content:** Which AI provider is selected and is retry behavior required? What content is intended for the two additional homepage sections? (`FR-005`, `FR-061`; UC-012.)
- **UI acceptance:** What observable stakeholder criteria determine whether the design is “unique and professional”? Project-context colors/fonts/spacing are user-provided preferences, not assumed client criteria (Assignment-10_CAT_0014.pdf §11).
- NFR recommendations, not approved assignment mandates: performance targets (`NFR-007`), accessibility conformance target (`NFR-013`), and project-specific code-quality/maintainability criteria (`NFR-020`).

## 5. Assignment requirement vs. recommendation boundary

### Assignment requirements

Requirements directly stated in Assignment-10_CAT_0014.pdf remain mandatory according to the source, including exactly three registered roles; Better Auth/MongoDB authentication context and JWT verification; request and collection lifecycle; saved-price fee formula; verified gateway payment and duplicate prevention; recycling reconciliation and completion gate; dashboard/report outputs; basic notifications; chatbot scope; upload/validation/loading/error/responsive requirements; challenges; and final submission deliverables. The detailed IDs are recorded in the BRD/FRD/NFRD and RTM.

### Recommendations, not approved client requirements

`NFR-007`, `NFR-013`, and `NFR-020` are explicitly marked **Should** and are recommendations in `NON-FUNCTIONAL-REQUIREMENTS.md`. The additional clarification proposals in this review are also recommendations. Project-context palette, fonts, spacing and visual preferences are user-provided initial preferences, not requirements from the assignment. No unresolved item is silently converted into a mandatory rule here.

## 6. Overall requirements readiness

**Assessment: Not Ready.** Documentation coverage and traceability improved, but all four High findings retain client-dependent decisions for cancellation, payment states/recovery, fee confirmation, and processing transitions. Medium-severity acceptance details remain open for search scope, reporting, subjective UI acceptance, and validation/upload/compatibility. Baseline only after the questions above are answered and affected requirements updated. This is a requirements-readiness assessment only; implementation and test execution were not performed.

### Finding status summary

| Status | Findings |
|---|---|
| Resolved | GAP-10, GAP-11, GAP-12, GAP-13 |
| Partially Resolved | GAP-03, GAP-05, GAP-08 |
| Unresolved | GAP-01, GAP-02, GAP-04, GAP-06, GAP-07, GAP-09 |
