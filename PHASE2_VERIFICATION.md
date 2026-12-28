# Phase 2 verification

Use **Learn** for the six lesson categories, dictionary, original challenges and lemonade stand. Open **Money** for **Reports**, **What if?** and **Split profit**. An adult can switch businesses on **Today** to review each child's progress, coaching and pending entries. Explore interests and the two illustrated stories from the home page.

## Financial checks

Amounts use integer US cents. The report shows cash activity before income tax. A reserve is a planning decision and does not calculate a tax liability.

| Case | Expected result | Verification |
|---|---|---|
| Seven recorded days, 60 cookies at $3, $60 supplies | $180 collected, $120 profit, 66.67% margin | Chromium family workflow checks the exported totals against the known amounts |
| Child requests 40% savings and 5% giving | $48 saved after approval, $6 for giving, $66 remains available, profit stays $120 | Browser checks the pending state, adult review, savings and export |
| $10 collected, $1 refunded, $2 startup, $2.50 supplies and two $0.25 fees | $5 expenses, $4 profit, $4 divided by $9 gives 44.44% margin | Unit test excludes draft, void, financing, receivable and allocation from profit |
| $3 price, $1 variable cost, $100 startup, no other fixed costs | $2 contribution, 50 units to break even, 60 for $20 profit | Unit test and browser break-even exercise |
| $10 fixed costs, $4 price, $1 variable cost | Round 10 divided by 3 up to 4 units | Unit test also covers a zero or negative contribution with costs to cover |
| $1.01 split in half | $0.50 and $0.51, all cents accounted for | Unit tests reject excess percentages and a second allocation above available profit |
| Compare $1.20 with $1.00, then with zero | +20%, then +$1.20 | Unit tests use a dollar difference for a zero or negative baseline |
| March 30, 2024 compared with February to date | March 1–29 and February 1–29 | Unit tests cover leap day and Monday weeks across a year boundary |

### Report rules

- Include confirmed rows for the selected business. A checked empty day is zero. A missing day has no plotted value. Period changes require every day of both periods to be checked. Partial periods compare equal elapsed days capped at the shorter period. Complete periods use calendar boundaries.
- Count sale fees once and include confirmed expenses, standalone fees and startup purchases. Subtract refunds from collected sales before calculating the profit margin. Hide the margin when net sales are zero or negative.
- Cumulative profit and savings retain earlier history even when a filter hides earlier dates. Startup recovery is operating surplus before startup expenses, bounded between zero and the startup outlay. The CSV uses the selected records and protects text that could be interpreted as a spreadsheet formula.
- Pending savings and allocation requests reserve capacity. Approved allocations leave recorded profit unchanged. Count new supplies when purchased. An adult's optional unit cost note informs coaching only. A corrected sale needs its own cost note.
- The calculator rounds required units up after dividing fixed costs plus startup costs and any target by unit contribution. Its inputs and scenarios stay out of the ledger. A checked answer can earn a milestone.

## Storage and permissions

The existing MongoDB business book gains optional fields. Existing records load with defaults. No destructive migration or duplicate import is needed.

| Field | Meaning |
|---|---|
| `learning[actorId][lessonId]` | Attempts needing practice, miss count, proof, exercise track and completion date. Original challenge progress stays separate. |
| `badges[actorId]` | Dates for reviewing a report or solving the calculator check. Other milestones derive from records. |
| Allocation row `parts` | Five nonnegative integer amounts in order of savings, spending, reinvestment, giving and tax reserve. The sum is the row amount. |
| Confirmed sale `unit_cost` | Optional adult-entered cents per item, with a change audit. |

Lesson answers are validated against the shared library packaged with the API. Adults can review a child's progress within their own business. Child requests for allocations go to an adult. Only adults see the export control in a family account. The device cashbook uses the same concepts in IndexedDB. The demo resets in memory and the practice shop uses tab storage. Neither writes to an account.

## Automated checks

| Suite | Result |
|---|---|
| Optimized frontend build | Compiled successfully |
| Frontend Jest | 26 passed across four suites |
| Backend pytest | 138 passed, four Stripe checks skipped without a configured test account |
| Existing browser checks | Passed for practice, device records, reset, signup, routes and business setup |
| Phase 1 family workflow | Passed for registration, two children, guided tour, certificate, review, correction, learning controls and game |
| Phase 2 family workflow | Passed for media controls, idea selection, question feedback, coin matching, progress after reload, dictionary, all six charts, dates, calculator, coaching cost note, child and adult permissions and matching CSV |

Browser checks used Chromium with fictional records and a disposable API. Layout checks included widths of 320, 390, 768 and 1440 pixels. They did not exercise real Atlas transactions, live payment processing, production family records or the quality of every installed voice.

See [the learning inventory](PHASE2_CONTENT.md) for lesson coverage, shared and level-specific questions, story credits and media needs. Automated checks validate lesson structure, correct-answer paths and distinct follow-up questions. A child-observed pilot and independent curriculum review remain useful before wider rollout.

To reproduce the Phase 2 browser check, build the frontend and follow [the setup guide](KIDCAPITAL_PREVIEW.md). Start `python backend/family_preview.py --port 8734` and run `python backend/tests/round2_browser.py` separately. Use `CHROMIUM_BIN` for a local Chromium executable and `KC_SHOTS` for the output folder.
