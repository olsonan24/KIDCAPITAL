# KidCapital — Product Requirements Document

## Original Problem Statement
KidCapital: Youth Entrepreneurship SaaS Platform. Mobile-first web app that empowers parents to spin up gamified, real-world service businesses (like "TrashNinjas") for their kids. Handles neighbor subscriptions via Stripe, operational route tracking, gamification, and business education.

## User Personas
- **Parent/Admin:** email+password auth, creates businesses, manages kid accounts, tracks P&L, pauses/cancels subscriptions.
- **Kid (8–14):** username + 4-digit PIN login, does door-to-door canvassing, plans routes on map, runs timed work sessions with live GPS, earns badges.
- **Neighbor:** unauthenticated visitor to `/signup/{slug}`, subscribes via Stripe checkout.

## Core Requirements (static)
- JWT-based custom auth.
- Centralized Stripe model (platform-owned account).
- Fixed KidCapital branding — no per-business logo uploads.
- Kid login = username + PIN.
- Mobile-responsive web. PWA manifest included.

## Architecture
- **Backend:** FastAPI + Motor (MongoDB), bcrypt, PyJWT, `emergentintegrations` Stripe Checkout (one-time; recurring pending user's own key).
- **Frontend:** React 19 + React Router v7 + Tailwind + shadcn/ui + `@vis.gl/react-google-maps`. Fonts: Fredoka (play) + Outfit (pro).
- **Collections:** `users`, `businesses`, `subscriptions`, `routes`, `badges`, `payment_transactions`, `work_sessions`.
- **Env:** `STRIPE_API_KEY` (backend), `REACT_APP_GOOGLE_MAPS_API_KEY` (frontend).

## Implemented
### Iteration 1 (2026-02-17)
- Parent register/login, kid PIN login, `/api/auth/me`.
- Business creation wizard (3 steps).
- Stripe Checkout one-time flow with polling + webhook + payment_transactions.
- Subscription pause/cancel/reactivate.
- Daily auto-route, per-stop completion, gamification (badges, streaks).
- Parent analytics (gross, fees, equipment, net, efficiency, MRR).
- Marketing landing, parent dashboard, initial kid dashboard, neighbor signup, payment success.

### Iteration 2 (2026-02-17)
- **KidCapital SVG logo** (reusable component); removed all Zap-icon placeholders.
- **Canvass mode** (`POST /api/canvass/lead`): kid adds neighbors door-to-door → instantly active subs → "door_knocker" badge.
- **Work session engine**: `/api/work/start`, `/api/work/active`, `/api/work/{id}/complete`, `/api/work/{id}/end` — with GPS logging, speed/quick_start badges, hourly-rate recap.
- **Google Maps integration** (`@vis.gl/react-google-maps`):
  - Places Autocomplete on canvass address.
  - Geocoding for stops that lack coords.
  - Directions API waypoint-optimization on the Route page.
  - Numbered AdvancedMarkers + green checks for completed stops + pulsing user pin.
  - ErrorBoundary + fallback if billing not enabled.
- **Live GPS work mode**: `watchPosition`, live timer, next-stop highlight, animated earnings, per-stop durations, recap with avg-sec-per-stop and $/hr.
- **PWA**: `manifest.json`, `logo.svg`, apple-touch meta, `start_url=/dashboard/kid`, `display=standalone`.

## Testing Status
- Iter 1: 24/25 backend, 100% frontend.
- Iter 2: **27/27 backend, 100% frontend.**
- Blocker (external): Google Maps billing must be enabled on user's Cloud project for the "development purposes only" watermark to disappear — app functions without it.

## Backlog
- **P0 blocked (needs user's own Stripe key):** Upgrade to true recurring subscriptions (`mode=subscription`, Price with weekly interval) using raw `stripe` SDK; cancel via `stripe.Subscription.delete`.
- **P1:** Email notifications (Resend) — weekly CEO report to parent, signup confirmation to neighbor.
- **P1:** SMS the Stripe link directly from canvass mode after kid adds a lead (Twilio).
- **P2:** Drag-to-reorder stops on Route page as manual override.
- **P2:** Shareable "end-of-shift" card (image) for parents to post on social.
- **P3:** Stripe Connect for multi-tenant payouts.

## Next Tasks
1. User provides personal Stripe test key → flip payment flow to subscriptions.
2. User enables billing on Google Cloud project → maps render production-clean.
3. Decide: Email (Resend) vs SMS (Twilio) for the follow-up automation.
