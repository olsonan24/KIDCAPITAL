# KidCapital · First day with a family

The home page lets families start a business, find an idea or learn about money. The lemonade example works immediately. Learning and practice open without signup. Families can also track money on one phone or open a private Personal Money account without a business.

## The first two screens

1. Choose a nickname, learning level, idea and price. The form suggests a business name, a $2 lemonade stand by default and a matching unit. Change these as needed.
2. The adult creates a login, checks the child's username, chooses a six-digit PIN and consents. The password minimum is six characters. Use a longer unique password. The adult dashboard opens immediately. Child login is separate.

The longer setup for multiple children, working solo or writing a plan remains available through the link on the first screen. The tour is available on demand. Account registration and business creation use the existing two separate API calls. If the second fails, the account can already exist. Sign in and check the dashboard before retrying after a lost connection.

## Child and grown-up views

- Ages 4–7 get picture cues, a large recording button, spoken help in supported browsers and a reminder to work with a grown-up.
- Ages 8–11 get a selling question, a summary and an explanation of how expenses affect profit.
- Ages 12–15 can try changing a price. Ages 16+ see margin when net sales are positive and can open the full financial report.
- The adult can change the learning level and assistance in Manage. The savings goal counts money set aside. Earning profit and saving it are separate decisions.

## Daily review

Record five cups at $2, $3 of lemons, $2 of cups and $1 of sugar. The child sees $10 in sales, $6 in expenses and $4 in profit before submission and while waiting. Removing an entered sale requires confirmation. The grown-up can inspect all items, fix a mistake or approve the day once. A checked day enters reports. Dates use the business timezone.

DayCheck uses the same cents-based calculation as reports, combining already checked entries with pending recorded sales and expenses for that day. A waiting result is a preview. Reports still include only checked amounts. The parent-only approve_day command checks the journal revision, selects the day's manual draft batch rows on the server and retains original row IDs. One conditional journal update records the entire decision and audit details. Individual approval or deletion of part of a draft batch is rejected. Other requests, including savings and payment checks, retain their own decisions. No historical records require backfill. Deploy the API and UI together.

## How Phase 3 fits

The two Phase 3 implementations overlapped. This release uses a single set of family journals, private receipt handling, offline support, career paths and release switches documented in [Phase 3](PHASE3.md). Pip’s Lemonade from PR #5 is under More practice in Learn alongside [Citrus Cove](PHASE3_SIMULATION.md). The original game remains at /game. Keep test databases from the alternate PR build isolated. There is no import of its experimental extras documents.

## Evidence and next test

The production build compiled. The API and domain suite passed 143 checks with four Stripe integration checks skipped for missing provider credentials. All 35 frontend tests passed. Legacy, Phase 1, Phase 2 and Phase 3 Chromium workflows passed, including historical corrections, multiple children, offline learning and private receipts. See [earlier checks and limits](PHASE3_VERIFICATION.md). For the new two-session phone check, run backend/family_preview.py on port 8736, then run backend/tests/phase4_browser.py with CHROMIUM_BIN set if needed. Use disposable test data. The script exercises the home example, guest access, quick signup, four age levels, cancelled removal, submission, reload and parent approval.

Open the [offline five-family scorecard](KidCapital-family-test.html) in a browser. It starts blank. The target is four families out of five finishing without observer coaching. Browser automation does not measure how fast a child understands the controls or whether families can explain profit. No real-family outcome or one-minute completion time has been established. Pilot with consent on actual phones, check speech and accessibility, and verify private data recovery in staging before expanding access.
