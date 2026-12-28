# KidCapital family guide

Choose **Start a Business** to set up a synchronized account or **Explore Business Ideas** to try a starting price and product. The homepage example responds to the plus and minus buttons. A signed-in user can open their business directly.

**Learning Center → Play the lemonade game** opens the guided stand at the original `/game` address. Buy pretend supplies, serve customers and learn how to calculate profit. Both days show their sales and expenses before the weekend comparison. The game runs without a login or a server. Practice never posts to a business.

For Phase 2, see the [lesson and business idea inventory](PHASE2_CONTENT.md) and [financial checks, storage and test results](PHASE2_VERIFICATION.md).

## Quick start

Choose **Log in → Quick login · Demo** or open `/login/demo`. The demo uses username `test` and password `1234`, both prefilled. It opens a sample lemonade stand with $10 in sales and $6 in costs. Changes stay in memory until you leave or refresh. No family account or device cashbook is opened.

Select **Try the practice shop** on the opening screen or go to `/practice`. Run four guided days, then enter your own pretend amounts. Check both days in a comparison, or open Learn to explore 56 lessons and the twelve original challenges. Practice progress uses session storage for the current tab. Start over clears practice only. If storage is unavailable, practice lasts until refresh. The shop does not send entries to a server or unlock real plans.

**Open device cashbook** opens a device cashbook. The cashbook at `/cashbook` is a separate device-only book for a grown-up to use alone or with a child. Select a stand, a job or a weekly service. Try a $12.50 sale and $5.25 in costs, then check the day and reopen it. The result is $7.25. Money has the history, corrections and goals. Today has a meeting after a checked day. Learn records progress independently of the practice shop.

Use a personal device and a regular browser window. Its IndexedDB stores a single book per origin and browser profile. Anyone using that profile can access, edit or clear the book. Use the same site address each visit. Private browsing, a different preview URL or clearing site data can make a book inaccessible. Under **Where is my book saved?** export entries as CSV, save a JSON copy, change the type of work or remove the book. Exports are for viewing and records. There is no import, cloud sync, separate child login, billing or entitlement in this mode.

On the public site, **Log in** opens kid login, adult login and family registration. Device records never move into an account automatically. Account routes check for a healthy JSON response from FastAPI before requesting any credentials. A missing endpoint, HTML fallback or timeout offers practice, device storage and retry. Local or separately configured family accounts use the existing FastAPI and MongoDB flow.

Choose **My family** and enter the number of children or select **Just me**. Set a nickname, learning level, assistance preference, login and six-digit PIN for each new child. An adult signs up with a separate password and approves each business. Profile details stay in memory until submitted. Finish each business to save it and print the founder certificate. If you leave early, signed-in adults can use **+ Add business or child** to finish creating any missing profiles.

**Record My Day** opens from Today or Money. Choose the date in the business time zone. Check the price, enter a quantity and add any other sales. Enter purchases one at a time, or confirm zero expenses. Review the report. An adult saves the day directly. Children send drafts to their grown-up. Parent review can approve a single entry or correct and save the entire day. The day editor reloads editable amounts, keeps linked payments and refunds in place and preserves corrections. **More Options** keeps single entries, amounts owed and advanced entry types available.

The dashboard shows confirmed amounts only. Open the business selector to switch between children. **Manage** has learning settings, certificates and hosted PIN resets. **Take a Tour** replays the captioned introduction and practice sale. Voice availability depends on browser and operating system support.

## Try it on your own computer

Use Node and Python with a fresh virtual environment. The review build used Node 24, npm 11 and Python 3.12. The backend runtime file also selects Python 3.12. The package manifest declares Yarn Classic, with no committed lockfile. The tested install uses npm with the repository's legacy peer dependency setting. Leave all provider credentials unset.

```sh
git switch main
python -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
cd frontend
npm install --legacy-peer-deps --no-package-lock
CI=true npm test -- --watchAll=false --runInBand
REACT_APP_BACKEND_URL='' CI=true GENERATE_SOURCEMAP=false npm run build
cd ..
python backend/tests/local_preview.py
```

Open [the local app](http://127.0.0.1:8731) and [API health](http://127.0.0.1:8731/api/health). The test launcher serves the actual static build, routes deep links and runs FastAPI against a fresh in-memory mock database. It binds only to loopback. Stopping the process clears the records. Never deploy this launcher or real credentials with these fixtures.

| Synthetic account | Login | Password or PIN |
| --- | --- | --- |
| Start adult | test_parent@test.com | testpass123 |
| Start child | maxninja | 1234 |
| Grow adult | grow@example.org | testpass123 |
| Scale adult | scale@example.org | testpass123 |

Try Play together and ask for help subtracting. Next, log in as the child and record $30. Sign out, switch to the Start adult, approve the payment, enter $22 spent and close the day. Open Today and compare a $22 order to a $17 delivered quote. Test two extra sales at $2 with $1 cost each. Record your prediction. For a second checked day you can use the date control to enter the first day's figures on an earlier date. Use only invented numbers.

## Run the checks

Use a second terminal from the repository root with the virtual environment active. Start a fresh local server before each suite. The HTTP tests create records and must run only against disposable data. Leave `KC_STRIPE_INTEGRATION` unset.

```sh
source .venv/bin/activate
REACT_APP_BACKEND_URL=http://127.0.0.1:8731 python -m pytest -q backend/tests
python -m playwright install chromium
KC_SHOTS=../kidcapital-screens python backend/tests/browser_check.py
```

The browser script checks the device book at all four viewport widths, including independent lesson progress, persistence across two tabs, CSV export, practice reset and confirmed removal. It also verifies the missing-API fallback and recovery. The browser script accepts `CHROMIUM_BIN` for a locally installed Chromium. It exercises solo and handoff play, retries, a transfer question, keyboard focus, reduced motion, larger text, drafts and review, quotes and pricing, learning, work resume without maps, adult and family creation, a public link, a missing checkout identifier, certificates, family switching and the two advanced tool sets. It captures synthetic screens at 320, 390, 768 and 1440 CSS pixels. It blocks outside HTTPS. No external maps, real MongoDB, real checkout, real users or hosted API were used. Stripe state changes are simulated in unit tests. Four provider checks require separate Stripe test configuration.

## Family workflow check

After building the frontend, start `python backend/family_preview.py` from the repository root with the development requirements installed. Run `python backend/tests/phase_browser.py` in a second terminal. The default loopback port is 8732. This separate launcher runs the private family API against a fresh in-memory database. Use fictional identities only. It never reads a production database. Do not deploy the preview server. Its mock sessions cannot verify real MongoDB transaction rollback.

The browser check creates two businesses, verifies their certificates, walks through the interactive tour, checks a guided lesson, records a child's sale and expenses, reviews drafts as the parent, edits a saved day, tests savings, changes the learning level and checks zero-expense and expense-only days. Set `KC_SHOTS` to choose where screenshots go.

## Data compatibility

No migration, backfill, index change or new service is required. Existing user IDs, business IDs, PIN and password hashes, certificates and ledger entries stay in place. The optional fields below have defaults for older records.

- Accounts can remember the adult's chosen intent. Business records store a plan, learning preferences and an avatar. The plan contains the unit, sales target, supplies, estimated expense, minutes, goal, logo shape and intent. Estimates never create ledger entries.
- Business books store tour status by user ID. The starting savings goal comes from the plan until a book is first written. Only a separate confirmed savings entry increases the amount saved.
- A day submission uses the existing event ID, book revision and conditional MongoDB write. It validates integer prices, quantities and expense confirmation. Replacements void editable rows and keep their original amounts, actors and links in the history. Drafts stay outside official totals. A stale revision requires reviewing the latest entries again.
- Device books use the existing IndexedDB store and transaction checks. Older books acquire optional tour and correction history fields as needed. No records are imported into a family account.

## Linked production project

The existing [KidCapital project](https://vercel.com/alex-olsons-projects-43241a84/kidcapital) builds from the frontend directory. The Python function at `frontend/api/index.py` uses `frontend/kc_api` and the same origin as the React client. Keep `REACT_APP_BACKEND_URL` empty. The entry points under `backend` import that same package, so keep both directories in a local checkout. Install runtime versions from `frontend/requirements.txt` when testing the deployed entry point.

Only the production environment uses the sensitive Atlas integration variable `MONGODB_URI`. A preview responds with an unconfigured status. The first authorized environment cold start initializes indexes and a persistent signing key in a private collection unless an independent server-only `JWT_SECRET` is set. Changing this key invalidates existing sessions. No client or build output should expose either credential. To check availability open `/api/health` and verify a JSON status of `ok` with `privateFamily` true.

The hosted API exposes private accounts, business settings, a family cashbook, learning, adult PIN reset and family account removal. Child logins use six digits and a nickname. Parent passwords require at least 6 characters and have no email reset. Use **Manage** in the adult dashboard to see the kid login, reset a PIN, or remove family records. Short-lived login limits use keyed digests with expiry. The hosted routes omit customer signup, location data, public sharing, payment collection and paid subscription management. The standalone development server retains those test paths.

## Separate test environments

Use synthetic information only. Keep the production database out of local and branch tests. To test optional services, configure a separate disposable stack.

- Configure the verified project's preview environment only. Frontend root is `frontend`, build command `npm run build`, output `build`. Verify the install command against the manifest and check the SPA rewrites in `frontend/vercel.json` on refresh. Set `REACT_APP_BACKEND_URL` to the API origin without `/api`. Leave `REACT_APP_GOOGLE_MAPS_API_KEY` unset for manual routes.
- Run `uvicorn server:app --host 0.0.0.0 --port "$PORT"` from `backend` using `requirements.txt`. Provide fresh `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, the exact comma-separated `CORS_ORIGINS` and a trusted `FRONTEND_ORIGIN`. Check `/api/health`, the deployed commit, guest and authenticated flows and public route before distributing the URL. Test two families against the real isolated MongoDB, including simultaneous approvals.
- Service checkout uses a test-only `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` for `/api/webhook/stripe`. Test completed and asynchronous payments, refund changes and dispute creation and closure. Check one payment per service period. A redirect, job or signup never counts as a payment. Confirm gross and actual fees with the adult, matching existing manual entries first.
- Household billing is off by default. After owner approval use separate monthly USD `GROW_TEST_PRICE` and `SCALE_TEST_PRICE`, `PLAN_WEBHOOK_SECRET` for `/api/webhook/plans` and `KC_TEST_PLANS=enabled` on an isolated test environment only. Subscribe to invoice paid and failed, subscription updated and deleted, and expired checkout. Test purchase, duplicate events, cancellation, resume, failed renewal, plan change after expiry and reconciliation of abandoned checkout with Stripe before release. No live-key path is provided.
- Optional pilot overrides in cents are `GROW_PRICE_CENTS`, `SCALE_PRICE_CENTS`, `GROW_THRESHOLD_CENTS` and `SCALE_THRESHOLD_CENTS`. Defaults are 900, 3900, 10000 and 100000 respectively. The higher monthly price replaces the lower one. Eligibility uses one business at a time. Paid access belongs to the household through its paid period. Plan changes wait until the prior subscription ends.

## Migration and rollback

Back up the isolated database before testing an upgrade. Reading an old record supplies defaults without a rewrite. Repeated reads do not import payments. A first write creates a revision-checked `books` document for one business. Memberships are separate. Existing certificates, names, logos, children and investors stay in place. Existing customer pages are private until reviewed and republished by an adult. Review the name, description, service label, slug and image first. Enable supervised jobs separately. Choose the time zone before entering money.

Check historical receipts against statements by date. Enter only missing cash, actual costs and actual fees once. Compare Stripe items in Money before approving. Never treat old stops, subscription status or work estimates as deposits. Voids and corrections preserve history and reopen affected periods. Recheck affected experiments and adult invitations after changes. Savings and financing do not count as costs. The receipt is a pre-income-tax cash result. It can differ from accounting profit.

For a public rollback, promote the previous known-good deployment and revert the matching changes on GitHub. Preserve the origin and device data. If testing on an isolated stack, stop writes and test webhooks first, export any needed records, then restore the prior frontend, backend and matching pre-test snapshot together. Avoid attaching an older build to these new records.

## Before expanding the pilot

- Review child privacy notices, consent, PIN protections, deletion and retention for accounts, addresses, payment events, old routes and exports. The preview has adult controls and a manual route alternative. It does not establish legal compliance or automate a full deletion workflow. Review legacy public assets manually.
- Load-test the revision-checked journal. It currently keeps one document per business. Plan partitioning before reaching MongoDB's document limit. Check dispute adjustments, partial refunds, checkout reconciliation and actual processor fees with the provider. Check real maps with a restricted preview key and supervised adults if that option is needed.
- Run the parent-observed pilot with permission. Give a new case without hints. Ask which day left more and why, then ask what to check next. Aim for eight independent explanations out of ten. With adults, count returns to compare an experiment within 14 days and ask which paid tool changed a decision. Use aggregate counts only. No pilot results or price validation are claimed.
