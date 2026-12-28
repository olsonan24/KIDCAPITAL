# Phase 3 · Verification record

Ran the original Phase 1 and Phase 2 browser workflows before editing the Phase 2 release at `30e94dc`. Repeated those checks with the new production build. Tests used disposable fictional accounts and mock Mongo storage. They did not modify production financial records.

| Check | Result |
|---|---|
| Optimized frontend build | Compiled successfully |
| Frontend Jest, five suites | 32 passed |
| Backend API, domain and hosted tests | 141 passed and four payment checks skipped without Stripe test credentials |
| Legacy browser workflows | Passed for practice, receipts, local cashbook and reset, business setup and routes |
| Phase 1 family | Passed for two children, registration, tour, bookkeeping, historical correction, learning controls, certificate and game |
| Phase 2 family | Passed for learning progress, ideas, dictionary, coaching, reporting, calculator, savings and CSV |
| Phase 3 family | Passed for personal-only signup, interrupted save and retry, persistence after reload, chores, giving, inventory, receipt export and removal, career selection, all simulator levels and offline learning |

## Financial and security evidence

- A $25 gift under 50% savings and 10% giving rules plus a $5 purchase leaves $5 free and $15 in jars. Giving $1 reduces its jar without changing recorded income. A service reflection has no cash entry. Overdrafts, percentages above 100 and stale splits are rejected.
- A child could complete a $2 weekly chore. The parent approval step left the income unchanged. One payment increased income from $25 to $27 and created the next weekly task. A second payment was rejected. The browser verified a separate $20 receipt credited once after losing the connection and retrying.
- A savings history with three $10 deposits over 14 days, ending January 15 with $30 toward $50, predicts January 29. Short or stale histories produce no date.
- A $5 purchase of 100 cups is 5¢ each. A sale of 25 with a four-cup, four-drink recipe leaves 75 cups valued at $3.75. A two-teabag batch consumes 12.5 bags. The check rejects duplicate sale consumption and excess damage. Waste, a physical correction and restocking leave 74 cups worth $3.72. The original cashbook remains unchanged.
- Requests from an unauthenticated client, an unrelated parent, a sibling and a child without adult privileges were checked on applicable routes. The suite also checks stale revisions, duplicate operations, event IDs from another actor, private copy access, metadata removal, invalid files, oversized uploads, a PDF scan, suggestion parsing, deletion and revoked family sessions.
- The browser verified that the receipt ZIP contained a private copy, linkage metadata and a CSV showing $50 sales, $5 expenses and $45 profit. The same financial totals and book revision remained after playing all three simulator levels.
- Simulation tests check the beginner $4 profit, weighted inventory value, supplier costs, zero available cash, price, quality, repeat visits, weather, staffing, capacity, upgrades and two-product results. A sweep of 100 seeded runs of up to 30 days reconciles cash, reserve, inventory and cumulative earnings each day.
- Chromium screenshots include widths of 320, 390, 768, 1300 and 1440 pixels. The offline browser run checked that no API or private dashboard URLs were cached. The worker restored public lessons and an in-progress simulator after reload. Physical iPhone, Android, installed shortcut behavior, real Atlas sessions, provider payments and third-party security review remain unverified.

## Reproduce

Use the [existing setup guide](KIDCAPITAL_PREVIEW.md) and [upgrade notes](PHASE3.md). Install the updated dependencies before testing. Build the frontend, then run `CI=true npm test -- --watchAll=false --runInBand` inside frontend. Run the backend suite with the synthetic local server on port 8731 and `REACT_APP_BACKEND_URL=http://127.0.0.1:8731 python -m pytest -q -rs backend/tests` from the repository root.

For the new browser workflow start `python backend/family_preview.py --port 8735` separately, then run `python backend/tests/phase3_browser.py`. Set `CHROMIUM_BIN` to a local Chromium executable if needed and `KC_SHOTS` to the screenshot directory. The earlier browser checks use separate isolated processes on ports 8731, 8732 and 8734. Keep provider credentials unset.
