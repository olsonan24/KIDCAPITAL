# KidCapital · Phase 3

## Try it

- Choose **Personal money and chores only** at registration to skip business setup. On Today, open **Family tools → Personal money**, choose a profile or add a child, and set a goal. Create a chore, mark it done from the child's login, then approve and record payment from the adult login.
- On an adult business dashboard open **Inventory** to buy supplies, make a recipe and use it against a confirmed sale. This is an explicit second step. A corrected or void sale flags the original use for restoration. Check actual physical stock before restoring anything. Expense entry remains in Money.
- **Receipts** accepts confirmed expenses. Choose a business first, filter by date, category, supplier or amount and export a private ZIP containing that business's transaction CSV, attachment index and matching files. Check the CSV status column for void and draft entries. A correction keeps evidence with the original row.
- In **Learn**, open **Business simulator** or **Explore careers**. Public practice can use both. Guests cannot open private family tools. The device cashbook stays local. It has no new account data or receipt storage.

## Deployment and rollback

Use the existing frontend root and rebuild both React and its Python API. Install the updated requirements (Pillow and pypdf) and JS dependencies (fflate). No backfill, secrets, account conversion or journal rewrite. Hosted initialization adds indexes on users.parent_id, extras.owner and receipts.(owner,bid). Verify index creation and multi-collection family removal against disposable Atlas before enabling production. Keep the existing origin to preserve device data.

To stage rollout set REACT_APP_HIDE_TOOLS to a comma-separated subset of wallet,stock,receipts,market,careers before building. These are UI controls. Authorization is independently enforced on the server. For rollback hide affected controls first. Keep the new family deletion handler available while records exist. Back up private records before any migration. Do not drop the new collections or reset user storage.

The existing production-only Atlas configuration means a Vercel preview can demonstrate public lessons but cannot open private family accounts. Do not connect previews to production. For full testing run the disposable family server below.

## Data model and concurrency

- The pockets endpoint lists the adult and their own children or the authenticated child alone. Money-only children use the same user collection and PIN system with pocket_only set. They can have personal money without a business. Business setup still creates a separate login. It does not convert a personal-only profile.
- Each wallet or stock journal lives in extras under a namespaced profile or business ID. Each action checks access, revision and event ID and saves with a conditional write. The client retains the same ID on retry. A conflicting write requires reload. One journal holds up to 2,000 updates or 8 MB and returns the last 100 events. Plan archival before expanding past the family pilot. No new journal operation changes business profit.
- Personal available money equals receipts less purchases, donations and reserved balances. Percentage splits round down in cents and leave the residual available. Chore payment generates the next occurrence. Estimates require three contributions over at least two weeks, no withdrawals, and full visible history. Forecasts are illustrative.
- Stock uses whole base measures for input and millionths for recipe use. Use grams or milliliters for small measures. Weighted average purchase cost drives estimates. A batch consumes ingredients proportional to units sold, rounded up to a millionth. Waste reduces inventory. Manual adjustments do not create cash entries.
- Each receipt is a separate private document, deduplicated by business, expense and normalized bytes. Photos are re-encoded. Keep originals elsewhere. Only text-bearing PDFs under 500 KB get first-page suggestions. No photo OCR. Downloads require adult authorization. Limits are 2.5 MB per file, 12 PDF pages, 150 files per business and 15 files per export. Larger sets require filtered exports. Monitor Atlas storage before inviting more families. Validate private file handling and removal with concurrent uploads on staging.
- The service worker only caches the public offline arithmetic page. It never handles API requests or caches authenticated pages. No background sync of family writes.

## Pip’s Lemonade

The first level is a guided, fixed example. The other levels store the latest 90 simulated days in session storage per learner and level. Closing the tab can clear a season. No real transaction API is called. Restarting the season resets the scenario. Replay starts from the previous opening snapshot and replacing that day does not append a second result.

Weather derives from the day and seed. Rain, breeze and sun start at 7, 12 and 18 shoppers. Quality adds 3, each 50 cents of advertising adds 1, and previous satisfaction, repeat visits and a deterministic adjustment of −2 through 2 affect turnout. If berry drinks are offered they attract 35% of base visits rounded down. Each flavor adjusts demand by its price relative to $2 classic or $2.50 berry, scaling linearly over $3.50. Sales cannot exceed available drinks. Each simulated customer buys one drink. Quality and unmet demand move satisfaction within −2 to 3. One in five sales carries into tomorrow as repeat demand.

Profit subtracts all ingredients, used cups at pooled average cost, rent, ads, helper fees and any mixer purchase. Cash subtracts actual purchases, including all new cups. Unsold drinks spoil. Unused cups carry value. Savings move between cash and reserves. Cash + reserves + remaining cup cost equals initial cash + cumulative profit. The mixer increases capacity starting the next day.

## Reproduce the checks

Follow KIDCAPITAL_PREVIEW.md for installation, build and the original regression checks. Use synthetic information only. From repository root in separate terminals run

    python backend/family_preview.py --port 8735
    python backend/tests/phase3_browser.py

Set CHROMIUM_BIN to a local Chromium path if needed. KC_SHOTS controls screenshot output. The preview uses a disposable database. The test covers money, goals, stock, attachments, export, practice, signup without a business, child chore completion and the public offline lesson. The backend test suite needs the separate seeded local_preview.py process on 8731 and REACT_APP_BACKEND_URL=http://127.0.0.1:8731.

Before release, test real phone installation, camera permissions and offline recovery on iOS and Android. Run a private pilot with synthetic data before using actual family receipts. Stripe, external payments, public profiles and donations remain outside this release.
