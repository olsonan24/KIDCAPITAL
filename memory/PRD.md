# KidCapital — Product Requirements Document

## Original Problem Statement
KidCapital: Youth Entrepreneurship SaaS Platform. Mobile-first web app that empowers parents to spin up gamified, real-world service businesses (like "TrashNinjas") for their kids. Handles neighbor subscriptions via Stripe, operational route tracking, gamification, and business education.

## User Personas
- **Parent/Admin:** authenticates with email+password, creates businesses, manages kid accounts, tracks P&L, pauses/cancels neighbor subscriptions.
- **Kid (8–14):** logs in with parent-created username + 4-digit PIN, runs daily route on mobile, earns badges and streaks.
- **Neighbor:** unauthenticated visitor to `/signup/{slug}`, subscribes via Stripe checkout.

## Core Requirements (static)
- JWT-based custom auth (chosen over OAuth).
- Centralized Stripe model (platform-owned account, virtual allocation).
- KidCapital-branded neighbor signup page.
- Kid login = username + PIN (no email).
- Mobile-responsive web (no PWA in v1).

## Architecture
- **Backend:** FastAPI + Motor (MongoDB), bcrypt password/PIN hashing, JWT (HS256), emergentintegrations Stripe Checkout. All routes prefixed `/api`.
- **Frontend:** React 19 + React Router v7, Tailwind + shadcn/ui, sonner for toasts, axios with interceptor injecting Bearer token from localStorage.
- **Collections:** `users`, `businesses`, `subscriptions`, `routes`, `badges`, `payment_transactions`.

## Implemented (2026-02-17)
- Parent register/login, kid PIN login, `/api/auth/me`.
- Business creation (wizard: name/description, pricing, kid username/PIN).
- Public business fetch by slug.
- Stripe Checkout integration with pending → active flow, idempotent payment processing, webhook endpoint, status polling.
- Subscription pause/cancel/reactivate (parent).
- Daily route auto-generated from active subscriptions; per-stop completion.
- Gamification: route_complete, five_star_hustler, fifty_dollar_day badges; streak counter.
- Parent analytics: gross revenue, Stripe fees estimate, equipment cost, net profit, efficiency %, MRR.
- Landing page (marketing), parent dashboard, kid dashboard (mobile), neighbor signup, payment success pages.
- All interactive elements have `data-testid`.

## Testing Status
- Iteration 1: 24/25 backend passed, 100% frontend passed.
- Known minor: `/api/payments/status/{session_id}` returns 500 for invalid Stripe session instead of 404 (non-blocking).

## Backlog
- **P0:** Convert Stripe one-time → true recurring subscriptions (Stripe Price with recurring interval).
- **P1:** Custom branding/logo upload on neighbor page.
- **P1:** Parent analytics graphs (weekly MRR trendline, stop completion heatmap).
- **P1:** Email notifications (Resend) for subscription confirmation and weekly route reminder.
- **P2:** PWA manifest + service worker (add-to-home-screen for kids).
- **P2:** Google Maps route optimization.
- **P2:** Stripe Connect so each parent links their own bank account.
- **P2:** Share-to-text / SMS invite for neighbors.

## Next Tasks
1. Optional: tighten payment_status error handling (return 404 on invalid session).
2. Gather user feedback from first parent-kid demo, then prioritize recurring billing vs email notifications.
