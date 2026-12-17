# UI/UX Design System & User Experience Planning

**Project:** Smart Waste Collection & Recycling Platform  
**Status:** Proposed design guidance; assignment requirements and user-provided preferences are distinguished below. Unresolved decisions remain **TBD**.  
**Primary source:** [Assignment-10_CAT_0014.pdf](../requirement-brief/Assignment-10_CAT_0014.pdf)  
**Supporting sources:** [PROJECT-CONTEXT.md](../00-project-overview/PROJECT-CONTEXT.md), [FUNCTIONAL-REQUIREMENTS.md](../01-requirements/FUNCTIONAL-REQUIREMENTS.md), [NON-FUNCTIONAL-REQUIREMENTS.md](../01-requirements/NON-FUNCTIONAL-REQUIREMENTS.md), [SYSTEM-ARCHITECTURE.md](../02-system-architecture/SYSTEM-ARCHITECTURE.md), and [ARCHITECTURE-DECISION-RECORDS.md](../10-decisions/ARCHITECTURE-DECISION-RECORDS.md).

This document plans visual and interaction behavior only. It does not implement components or settle open business requirements. Requirement references use the existing FR/NFR IDs.

## 1. Design Goals and Identity

### Assignment requirements

The interface must present a unique, professional identity related to environmental protection, waste management, and recycling; maintain consistent heading fonts, sizes, and colors; use readable text, balanced paragraph spacing, uniform imagery, consistent button styles, proper spacing/alignment, equal-sized cards in similar sections, suitable icons/illustrations, and subtle animations (FR-001–FR-012; NFR-011). Role dashboards must share a consistent theme and provide responsive sidebars, full-width content, summary cards, charts/graphs, paginated tables, search/filter controls, user-profile sections, notification interfaces, and destructive-action confirmation dialogs (FR-019, FR-029, FR-037, FR-063–FR-066; NFR-012, NFR-014).

### Design approach (recommendation)

- Use a calm, service-oriented visual language: deep green for primary navigation and actions, restrained leaf-green accents, neutral surfaces, and clear operational status colors.
- Keep public content welcoming and explanatory; prioritize scannability and clear next steps.
- Keep Customer, Operator, and Admin dashboards visually consistent while making role and page context evident through labels and navigation.
- Avoid decorative elements that compete with request status, pickup details, actual weights, payment state, or recycling results.

These design recommendations do not add product capabilities or change assignment behavior.

## 2. Color System

The following base palette is the **user-provided initial preference** recorded in PROJECT-CONTEXT.md and explicitly requested for this design task. It is not represented as an assignment-mandated palette. Preserve the supplied hex values.

| Token | Value | Intended use |
|---|---|---|
| Primary | `#174C3C` | Primary actions, key navigation, selected states |
| Secondary | `#4F7D5B` | Secondary actions, supporting emphasis |
| Accent | `#C7E86B` | Small highlights, emphasis, selected decorative details; verify contrast for text use |
| Background | `#F7F6F0` | Main page background |
| Card | `#FFFFFF` | Cards, dialogs, table surfaces |
| Main text | `#202824` | Body and heading text on light surfaces |
| Secondary text | `#68756D` | Supporting text and metadata |
| Border | `#DDE4DC` | Dividers, inputs, card outlines |
| Success | `#287A4B` | Success feedback and successful states |
| Warning | `#C47A16` | Warning feedback and attention states |
| Error | `#B6423C` | Errors, destructive actions, failed states |

**Usage guidance (recommendation):** pair state colors with explicit text/icon labels; do not convey request or payment status by color alone. Reserve Error for error/destructive contexts and Warning for caution, not ordinary pending work. Check text/background contrast during implementation, especially on Accent and Secondary surfaces; if a pairing fails, use a contrast-safe foreground or a different surface treatment without changing the palette tokens.

## 3. Typography

Font families are the **user-provided initial preferences**: **Manrope** for headings and **Inter** for body/UI. These are not stated by the assignment. If a font cannot load, use a compatible sans-serif fallback; exact fallback approval is **TBD**.

### Proposed type scale

The sizes below are design recommendations, not assignment-defined measurements. Use a consistent line-height and avoid shrinking operational data below comfortable reading size.

| Role | Desktop | Mobile | Typical use |
|---|---:|---:|---|
| Display | 48px / 1.1 | 36px / 1.15 | Public hero heading |
| H1 | 36px / 1.2 | 30px / 1.2 | Page title |
| H2 | 28px / 1.25 | 24px / 1.25 | Major section title |
| H3 | 22px / 1.3 | 20px / 1.3 | Card/group title |
| H4 | 18px / 1.35 | 18px / 1.35 | Minor heading |
| Body large | 18px / 1.55 | 18px / 1.5 | Introductory copy |
| Body | 16px / 1.5 | 16px / 1.5 | Main content and forms |
| Supporting | 14px / 1.45 | 14px / 1.45 | Metadata, helper text |
| Dense data minimum (recommended) | 14px / 1.4 | 14px / 1.4 | Tables and compact status details |

Use sentence case, clear heading hierarchy, consistent weights, and comfortable paragraph spacing. Do not communicate hierarchy by color or weight alone.

## 4. Spacing, Sizing, Radius, and Shadows

The **8px spacing scale** and moderate rounded corners/subtle shadows are user-provided initial preferences. The precise component measurements below are recommendations for consistent application.

| Token | Value | Example use |
|---|---:|---|
| `space-1` | 4px | Icon/text micro-gap (half-step only where needed) |
| `space-2` | 8px | Compact control spacing |
| `space-3` | 16px | Form fields, card internals |
| `space-4` | 24px | Related groups |
| `space-5` | 32px | Section spacing |
| `space-6` | 48px | Major section separation |
| `space-7` | 64px | Large page sections |

Prefer multiples of 8px; 4px is an allowed optical adjustment, not a replacement scale. Use consistent content alignment and avoid crowded layouts.

- **Control heights (recommendation):** target 40–48px for common buttons and input controls; preserve adequate touch targets on mobile.
- **Corners (recommendation):** 6–8px for controls, 10–12px for cards/dialogs; use one consistent radius family.
- **Borders:** use the Border token for subtle separation; do not use shadow as the sole boundary cue.
- **Shadows:** use restrained elevation on menus/dialogs and occasional cards only; avoid heavy or layered shadows.
- Exact spacing and sizing acceptance criteria are **TBD**; these proposed values are not client requirements.

## 5. Responsive Breakpoints and Layout Principles

Responsive behavior across mobile, tablet, and desktop, no broken layouts or horizontal scrolling, and a responsive dashboard sidebar are assignment requirements (FR-010; NFR-014, NFR-026; PDF §8 and §11). Exact breakpoint values are not specified.

**Proposed implementation breakpoints (recommendation; confirm in implementation):**

| Range | Layout guidance |
|---|---|
| Mobile: below 640px | Single-column content; compact top navigation; sidebar becomes an accessible drawer or equivalent; tables may become stacked rows/cards or use carefully constrained horizontal scrolling within the table region only. |
| Tablet: 640–1023px | Flexible one/two-column content; collapsible sidebar; charts and cards reflow without clipping. |
| Desktop: 1024px and above | Persistent sidebar where space permits; responsive multi-column dashboard; readable maximum content width for public pages. |

The breakpoint numbers and table adaptation pattern are recommendations, not assignment-defined thresholds. Verify all required pages at mobile, tablet, and desktop widths. Keep primary actions visible, avoid fixed-width content, allow long names/addresses to wrap, and do not cause page-level horizontal scrolling.

## 6. Navigation and Page Layouts

### Public website navbar

The assignment requires public navigation for Home, About Us, Services, Categories, Login, and Register, plus brand/logo (FR-001). Logged-out navigation shows Login/Register; authenticated navigation hides those actions and shows Dashboard, profile information, and a Profile/Logout dropdown, with Dashboard destination based on role (FR-009).

**Layout recommendation:** use a clear logo/brand area, concise primary links, and one visually prominent Request Waste Pickup action where specified. At narrow widths, collapse links into an accessible menu. Do not add unapproved destinations or product features.

### Customer dashboard

Required content includes the specified summary metrics, recent requests, and request-status overview (FR-019). The broader dashboard UI requirements apply: responsive sidebar, profile area, notification interface, and consistent layout.

**Layout recommendation:** prioritize request creation and recent request status; use a clear request list/detail path. Keep payment and recycling information associated with the relevant request and make status progression understandable.

### Operator dashboard

Required summary cards and simple collection/category/weight charts, assigned-request list, scheduling, collection recording, and recycling work are defined in FR-029–FR-036.

**Layout recommendation:** put assigned work and next operational action first. Make the assignment scope evident; present collection and recycling data in focused sections without implying access to another Operator’s work.

### Admin dashboard

Required totals, charts, management areas, request review, search/filtering, and assignment are defined in FR-037–FR-044 and FR-064–FR-066.

**Layout recommendation:** use a responsive sidebar for administrative sections, consistent summary cards, and data tables with clearly grouped search/filter controls. Confirm destructive actions with dialogs as required by the assignment.

Exact navigation labels/order beyond the specified public links and role destinations are **TBD** where not present in assignment requirements.

## 7. Reusable UI Components and Design Rules

Component choices should fit the proposed Next.js, Tailwind CSS, and shadcn/ui direction, but shadcn/ui remains **Proposed**, not accepted, in ADR-002. This document describes behavior and appearance, not implementation.

| Component | Design rules |
|---|---|
| Buttons | Consistent height, typography, radius, focus and disabled states. Use Primary for the main action, Secondary/outline for secondary actions, and Error styling for destructive actions. Labels state the action. |
| Inputs/selects | Persistent visible labels; show required/optional status; helper text adjacent to the field; field-level validation that explains correction. Maintain clear focus and invalid states. |
| Cards | Equal sizing within like-for-like sections; consistent padding, heading placement, border and elevation. Do not make an entire card ambiguous if it contains multiple actions. |
| Tables | Clear column headings, aligned values, readable row spacing, visible status labels, pagination and assignment-required search/filter controls. On small screens, prioritize essential columns and use an approved responsive pattern. |
| Charts | Include title, units/context where known, legible labels/legend and an accessible textual equivalent. Use actual-record values as required; do not imply unapproved KPI definitions. |
| Dialogs | Use for focused decisions and required destructive-action confirmations; identify consequence and provide explicit cancel/confirm actions. Do not use for routine informational content where a page/inline message is clearer. |
| Notifications | Make event and affected request/context identifiable. The in-app notification feature is required; read/unread interaction and timing remain TBD (FR-057–FR-058). |
| Status badges | Display exact documented status text, with consistent shape and color mapping. Pair color with text and do not rename statuses. See §8. |
| Navigation/sidebar | Maintain consistent active, hover, focus, and expanded states. Communicate role context and allow keyboard operation. |
| Profile section | Show user profile information/actions consistent with the role layout; avoid exposing unnecessary personal information. |

## 8. Forms, Data Displays, and Statuses

### Forms

Use staged sections and a review step for the Customer collection request, matching FR-020–FR-023. Keep labels, unit text (for example, kg), required/optional indications, and validation messages explicit. Preserve required category images versus optional profile, waste, and proof images (FR-067). The assignment requires frontend and backend validation; visual validation does not replace backend checks.

### Tables, cards, and charts

Use compact but readable data density, consistent column ordering within similar lists, predictable empty/loading/error states, and visible pagination/search/filter controls where required. Charts must represent dashboard/report values specified in FR-037 and FR-056; aggregation meanings remain subject to the documented TBD items.

### Exact status display

Render status names exactly as documented; do not substitute friendly aliases in place of the status value:

- **Request:** `REQUESTED`, `APPROVED`, `REJECTED`, `SCHEDULED`, `COLLECTED`, `AWAITING_PAYMENT`, `PAID`, `COMPLETED`, `CANCELLED`.
- **Payment:** `UNPAID`, `PENDING`, `PAID`, `FAILED`.
- **Processing:** `PENDING`, `PROCESSED`.

Suggested semantic mapping (design recommendation, not a business rule): success for completed/verified outcomes; warning or neutral styling for actionable in-progress states; error styling for rejected/failed outcomes; muted styling for cancelled outcomes. `PAID` is a payment/request state, while `COMPLETED` means processing is finished; the UI must not conflate them.

## 9. Loading, Empty, Error, Success, and Confirmation States

The assignment requires suitable loading states for initial app load, dashboard/table data, form submission, image upload, payment processing, and AI responses, using skeletons or suitable animations (FR-011; NFR-024). It also requires user-friendly custom 404, 500, unauthorized, and access-denied pages/messages (FR-012).

- **Loading:** preserve layout where practical; use skeletons for page/table/card content and explicit progress/disabled states for submissions, upload, payment, and AI response. Avoid duplicate submissions while a request is in progress.
- **Empty:** explain that no records/results currently match and present only a relevant next action if the documented workflow permits it. Do not imply an error when the data is simply empty.
- **Error:** state what failed in plain language and what the user can do next where known. Keep validation close to the affected field. Do not expose internal details or treat a payment return page as proof of success.
- **Success:** confirm the completed action and relevant result (such as generated request number or verified payment outcome) without claiming a state the backend has not confirmed.
- **Confirmation:** ask for explicit confirmation before destructive actions, with action-specific consequence text and a safe cancel path, as required by PDF §11.
- **404/500/access:** provide clear, role-appropriate, non-sensitive guidance. Exact page copy and recovery actions are design details, not fixed by the assignment.

## 10. Accessibility and Usability Guidelines

The assignment requires readable, consistent, responsive interfaces but does not specify an accessibility standard. The following are recommendations for implementation review, not additional client acceptance requirements (NFR-013 is a recommendation; accessibility conformance remains TBD):

- Support keyboard navigation, visible focus, logical focus order, and keyboard-operable menus/dialogs.
- Use semantic headings, landmarks, form labels, table headers, and button/link semantics.
- Provide accessible names for icon-only controls and meaningful alternative text for informative images; mark decorative imagery appropriately.
- Maintain text and control contrast; do not rely solely on color, position, or animation to communicate meaning.
- Announce important asynchronous outcomes and validation errors to assistive technologies without moving focus unexpectedly.
- Keep touch targets comfortably usable on mobile and support text resizing/zoom without loss of functionality.
- Use plain language for pickup, fee, payment, and recycling steps; display weight units and status meanings in context.
- Respect reduced-motion preferences if motion is used.

Formal conformance target and accessibility acceptance test plan: **TBD**.

## 11. Animation and Interaction Guidelines

Subtle animations are requested in the assignment (PDF §11). Use motion to clarify state changes or provide restrained feedback, not as decoration that delays work. Keep transitions brief, consistent, and non-essential to understanding. Avoid flashing, large parallax, or motion that blocks interaction. Respect reduced-motion preferences (recommendation). Exact duration/easing and motion acceptance criteria are **TBD**.

Interactive controls should have consistent hover, focus, pressed, disabled, and loading states. Provide confirmation before destructive actions. Avoid hover-only information and ensure equivalent keyboard/touch behavior.

## 12. Image and Icon Usage

- Use consistent image dimensions/cropping within equivalent category/service cards; the assignment calls for relevant public banner imagery and category/service imagery (FR-003–FR-007).
- Prefer relevant environmental/recycling imagery and illustrations that support the content, not generic decoration. Image content/rights and final asset selection are TBD.
- Keep image placeholders and upload progress/error feedback consistent. Validate required/optional image behavior per FR-067 and use accessible text alternatives where informative.
- Use a consistent icon family, stroke/weight, and sizing; pair unfamiliar icons with text labels. The exact icon library is **TBD**.
- If X/social links are included, use the latest X logo rather than the legacy Twitter bird, per the assignment.
- Do not imply image classification or other AI image features; they are not required by FR-062.

## 13. Light/Dark Theme

**Decision: TBD.** Assignment and approved project context specify no light/dark theme behavior. The supplied initial palette is light-oriented but does not establish that dark mode is prohibited or required. Do not silently add a theme toggle or create a second token palette. Confirm whether the deliverable requires light-only or user-selectable light/dark appearance before implementation; if dark mode is approved, define and review its tokens and contrast behavior separately.

## 14. Open Design Decisions

1. **Theme:** light-only versus light/dark support and whether a user-facing theme control is required — **TBD**.
2. **Responsive thresholds:** approve or adjust the proposed breakpoints and mobile table/sidebar treatment — **TBD**; assignment requires mobile/tablet/desktop behavior but gives no numeric thresholds.
3. **Accessibility target:** conformance standard and formal acceptance criteria — **TBD**.
4. **Visual acceptance:** observable criteria for assignment wording “unique and professional” — **TBD** (GAP-08); this proposal does not resolve stakeholder approval.
5. **Design measurements:** confirm proposed typography scale, control dimensions, radius and shadow values during review — **TBD**; the exact values are design recommendations.
6. **Brand assets and icon library:** logo, approved imagery, font delivery/fallback, and icon set — **TBD**.
7. **Detailed role navigation labels/order and responsive table pattern:** confirm where assignment does not explicitly prescribe the detail — **TBD**.

These open visual decisions do not change the assignment requirements or resolve unrelated product questions recorded in the requirements gap analysis.
