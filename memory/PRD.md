# KidCapital family learning preview

This review branch teaches one skill first. Find the missing cost and explain why higher sales can leave less. The lemonade challenge is available without an account. Practice, personal records and trial predictions are separate. No AI or external lesson service is used.

- Children use Today, Money and Learn. Adults can run their own business or supervise a family. Supervised jobs, maps and publication start off. Review old listings before republishing.
- An actual sale requires a confirmed payment. Children can draft sales, costs and money owed. The adult reviews, matches and corrects records. Explicit cost checks, private comparable days, meeting cards, a savings allocation, exports and all twelve changed-number lessons are free.
- D.O.C.T.O.R.S. guides evidence gathering, comparing alternatives and revisiting a prediction after a comparable day. A loss is a valid learning result. A corrected baseline marks the prior test for review.
- Start is free. Grow and Scale are household pilot plans for adults. Reviewed results for one business determine invitations. Children see no price targets. Selling is disabled. Existing service payments and plan invoices have separate flows.
- See the [preview guide](../KIDCAPITAL_PREVIEW.md) for the isolated demo, checks, data changes, billing flags, open release work and rollback. Main and production are unchanged.

## Historical product notes

The remainder describes earlier versions. Some assumptions about AI, location, work value, public profiles and automatic renewals have been retired.

# KidCapital — Product Requirements Document

## Original Problem Statement
KidCapital: Youth Entrepreneurship SaaS Platform. Mobile-first web app empowering parents to spin up gamified real-world service businesses for their kids.

## User Personas
- **Parent/Admin:** email+password auth, full onboarding wizard, multi-kid support, dashboards, certificates.
- **Kid (4–15):** username + PIN, age-adapted UI (future), canvass, map route, timed work sessions.
- **Neighbor:** `/signup/{slug}`, sees business logo (if AI-generated), subscribes via Stripe.

## Core Requirements (static)
- JWT auth; centralized Stripe; fixed KidCapital branding.
- PWA-ready (manifest, logo.svg, standalone display).
- AI name + logo generation via Emergent Universal LLM key.

## Architecture
- **Backend:** FastAPI + Motor (MongoDB); bcrypt; PyJWT; `emergentintegrations` (Stripe + LlmChat + Gemini image gen).
- **Frontend:** React 19 + React Router v7 + Tailwind + shadcn/ui + `@vis.gl/react-google-maps`.
- **LLMs:** Claude Sonnet 4.5 for names; Gemini Nano Banana (`gemini-3.1-flash-image-preview`) for logos.
- **Collections:** `users`, `businesses`, `subscriptions`, `routes`, `badges`, `payment_transactions`, `work_sessions`.

## Implemented
### Iter 1 (2026-02-17)
Auth, business creation, Stripe checkout, routes/badges, analytics.

### Iter 2 (2026-02-17)
KidCapital SVG logo, canvass mode, Google Maps route optimizer, live GPS work sessions with recap, PWA manifest.

### Iter 3 (2026-02-17)
- **Full onboarding wizard** (9 steps): welcome → kid profile (name/age/gender) → business choice (list/custom/help) → idea picker with age+gender-filtered presets (20 curated ideas across ages 4-7 and 8-15) → AI name suggestions (Claude Sonnet 4.5) + AI logo generator (Gemini Nano Banana) → pricing + LLC state help (external link to howtostartanllc.com) → funding (chores/investors/skip with investor editor + target) → kid username/PIN → **Founder's Certificate reveal**.
- **Printable certificate** with gold border, KidCapital Academy seal, kid's name in 5xl font, business name in italic sky blue, date, print CSS.
- **Multi-kid support**: rich profile cards at top of parent dashboard with logo thumbnails; "Add kid" button returns to wizard.
- **`GET /api/parent/profiles`** endpoint returns `[{kid, business}]` pairs (pin_hash excluded).
- **Business model** expanded: `kid_age_range`, `kid_gender`, `idea_id`, `logo_base64`, `llc_state`, `earning_method`, `investor_target`, `investors[]`, `certificate_issued_at`.
- **Certificate button** on parent dashboard opens re-printable dialog.
- **Business logo displayed** on neighbor signup page when present.

## Testing Status
- Iter 1: 24/25 backend, 100% frontend
- Iter 2: **27/27** backend, **100%** frontend
- Iter 3: **25/25** backend, **100%** frontend

## External Unblocks
1. **Stripe recurring subs (P0)** — needs user's own `sk_test_...` key to replace `sk_test_emergent` proxy.
2. **Google Maps billing** — needs enablement on user's GCP project to remove dev watermark.

## Backlog
- **P0 blocked:** True weekly recurring subscriptions with `stripe.Subscription` + cancel flow.
- **P1:** Age-adaptive kid UI — simpler, bigger, emoji-heavy view for 4-7 age range.
- **P1:** Shareable "end-of-shift" image card for social posting.
- **P1:** Email/SMS follow-up so canvass leads auto-receive Stripe payment link.
- **P2:** Drag-to-reorder stops on Route page.
- **P2:** Investor ledger with "contribution received" tracking + thank-you certificates.
- **P3:** Stripe Connect for multi-tenant payouts.

## Next Tasks
1. User provides personal Stripe test key → flip to true recurring subscriptions.
2. User enables Google Cloud billing → maps render production-clean.
3. Build age-adaptive kid dashboard conditional on `kid_age_range`.
