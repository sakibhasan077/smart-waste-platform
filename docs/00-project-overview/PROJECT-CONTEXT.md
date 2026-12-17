# Project Context

## Purpose and status

This document records the project information confirmed in the user-provided setup brief and keeps it separate from proposed or undecided design choices. It is an initial context record, not a requirements analysis or architecture specification.

## Source of client requirements

The client requirement document is available at [`../requirement-brief/Assignment-10_CAT_0014.pdf`](../requirement-brief/Assignment-10_CAT_0014.pdf). Refer to that original document for client requirements; it is intentionally not copied into this file. The project root also contains a companion text file, [`../requirement-brief/Assignment-10_CAT_0014.txt`](../requirement-brief/Assignment-10_CAT_0014.txt).

The role and feature summaries below are project information supplied for this documentation setup. No detailed requirements have been derived from or validated against the PDF in this step.

## Confirmed project information

- **Project:** Smart Waste Collection & Recycling Platform.
- **User-provided roles:** Admin, Operator, Customer.
- **User-provided main feature areas:** Authentication, waste collection, scheduling, payment, recycling, dashboards, and an AI chatbot.

These are high-level context only; detailed behavior and acceptance criteria remain to be documented separately.

## Technology options (not finalized)

The following are candidate technologies supplied by the user. No selection or compatibility decision is made here.

- **Web client:** Next.js, TypeScript, Tailwind CSS, shadcn/ui.
- **Server:** Node.js, Express.js.
- **Data layer:** MongoDB, Mongoose.
- **Authentication:** Better Auth, JWT.
- **Payments:** SSLCommerz or Stripe.
- **AI integration:** Gemini API.
- **Media storage:** Cloudinary.

The alternatives and combinations above remain open for future review. Listing a technology does not constitute approval or a commitment to use it.

## Initial design preferences — user-provided

These are initial preferences provided by the user, not finalized design-system decisions.

### Colors

| Token | Initial preference |
| --- | --- |
| Primary | `#174C3C` |
| Secondary | `#4F7D5B` |
| Accent | `#C7E86B` |
| Background | `#F7F6F0` |
| Card | `#FFFFFF` |
| Text | `#202824` |
| Secondary text | `#68756D` |
| Border | `#DDE4DC` |

### Typography and interface direction

- **Headings:** Manrope.
- **Body and UI:** Inter.
- Responsive layouts.
- An 8px spacing scale.
- Moderate rounded corners.
- Subtle shadows.
- Consistent icons.

These preferences may be revisited during design work; no UI specification is established by this context document.

## Proposed decisions

No technical, architectural, database, API, or product-scope decisions are proposed or finalized in this document. Any future proposal should be explicitly labeled and recorded through the appropriate project documentation and decision process.