# KidCapital Phase 3 · Family guide and architecture

## Where to start

- Choose **Personal Money** on the home page for a family account without a business. An adult creates a child profile with a unique login and six-digit PIN. Existing households open **Personal Money** on the dashboard and select a child. Each child can access only their own wallet. These entries describe money received or used elsewhere. KidCapital never holds or transfers funds.
- In a signed-in adult business, open **Money → Inventory**. Record an actual supply payment in the cashbook once. Enter quantity, unit, supplier and price in Inventory for costing. After saving or approving a sale, open **Use a recipe for a saved sale** to confirm which ingredients left the shelf. Use a physical count to reconcile changes if a sale was later corrected. A correction to the book is not evidence that supplies returned.
- Use **Money → Receipts** after saving an expense. Select the matching row, then photograph or choose copies. The business selector scopes this list. Filter by day, supplier, item, type or exact amount. The ZIP includes all confirmed business records, a receipt index with original transaction IDs and the current page of up to 12 matching copies. Repeat for additional pages. Protect local downloads.
- Open **Learning Center → Citrus Cove** for a separate practice run, or open **Explore careers & business ideas** for 27 illustrated paths across ten interests. The original two-day game still lives at `/game`. [Simulation rules](PHASE3_SIMULATION.md) explain replay, challenges and unit economics.
- The home page includes Add to Home Screen instructions. Practice can work offline after an online visit in a browser that supports service workers. Videos and online account tools need connectivity. Keep an interrupted form open and retry with the same information. If a conflict requires refreshing, check the journal before submitting again.

## Data and controls

The FastAPI router in `frontend/kc_api/family_tools.py` is mounted alongside the original hosted allowlist. All new paths require the existing authenticated user dependency. The family tools use the same Mongo database as the account, with separate storage from the business cashbook. No client chooses its own author or owner.

| Collection | Key and scope | Stored data |
|---|---|---|
| users | Existing user ID and parent ID | A child may have no business. Family setup requires adult consent and uses the existing credential hashing and login flow. |
| pockets | Child ID, owner is the adult | Received, spent, given, available, custom jars and rules, chores, private service notes and actor-stamped history |
| inventory | Business ID, owner is the adult | Supplies, cost basis, recipes, reorder points and movements including links to confirmed sales |
| receipts | One document per copy, scoped by owner and business | Normalized bytes, media type, original line ID and expense snapshot, supplier, optional text suggestions, removal history |
| books | Unchanged Phase 2 schema | Source of confirmed sale and expense references. Tools never post transactions to this collection. |

A wallet or stock operation includes a unique event ID and expected journal revision. A single insert or compare-and-swap replacement commits the resulting state and audit entry together. Retries with the same event ID and actor return the committed state. Stale writes are rejected. Children can log actual personal money, manage goals and mark chores complete. Only the parent can assign, approve, set automatic split rules and confirm payment. Marking a chore approved leaves it unpaid. Recurrence creates the next task after payment or completion of a zero-pay task. Due dates are calendar dates and journal timestamps are UTC.

Copies travel through authenticated requests. The client uses short-lived browser object URLs and revokes them. Image decoding is restricted to JPEG, PNG and WebP up to 20 megapixels. A fresh JPEG drops embedded metadata. The PDF renderer creates an image-based copy of up to five pages, removing interactive content. The upload and final copy must each fit within 2 MiB. Optional suggestions parse embedded PDF text for the first line, date, total and item lines. A scan without text remains attachable. No OCR runs on photos. Check any suggested details manually. An upload never creates or edits an expense. Keep original documents separately. These tools do not certify tax compliance.

The cache allowlist contains public scripts, styles, fonts, icons and public shell files. It bypasses API calls, authenticated requests, account navigation and writes. The practice simulator stores only bounded play data in tab session storage. Practice, demo, device book and signed-in business runs are separately keyed. No service worker update touches the existing IndexedDB cashbook. A shared browser profile remains inappropriate for a private device cashbook.

## Upgrade and rollback

1. Back up the existing database and test with synthetic or anonymized copies first. Preserve the existing origin, authentication configuration and Mongo database. Deploy the frontend project and API together. Install both updated dependency manifests, including Pillow, PDFium and fflate. No new paid API or database credentials are needed.
2. The hosted startup creates indexes for users by parent, each new collection by owner and receipts by business, removal status and descending creation time. The Mongo user needs index creation rights. Documents are created on first write. There is no bulk rewrite, new required field on an existing business or automatic import of personal balances.
3. Optional tools are available by default and opened independently. To withhold selected modules, set `REACT_APP_DISABLED_TOOLS` to comma-separated names from `personal,inventory,receipts,simulator,careers` at both build time and API runtime. Redeploy. The three data modules also remove their API routes when disabled. Account deletion removes all three collections for that owner in the existing hosted transaction.
4. Verify a past business, an original lesson and a saved report, then test child and parent access with separate browsers. For rollback prefer disabling affected tools while retaining data and family deletion support. If restoring an older build, keep the new collections backed up and include them in privacy and deletion operations. Never clear site data to force a client update.

## Scale and release considerations

- Journal reads and writes grow with each profile's history. Each journal stops before 3 MB encoded or 4,000 actions. A child can have 40 jars and 1,000 chore instances. Stock supports 150 supplies and 100 recipes per business. Before a large rollout, add paged event storage and periodic snapshots with transaction-backed deduplication. Monitor document sizes and request costs, including the existing Phase 2 book.
- Index reads exclude receipt bytes. A business has a 500-active-copy application limit. Downloads are paged to bound phone memory. For larger deployments, enforce atomic storage quotas, add isolated scanning and move copies to private object storage with authorization on every read. Retain originals separately and establish backup retention and erase procedures.
- Dates are estimates only after sustained recent saving. Jars reserve personal balances. Business allocations remain separate and never synchronize into personal income. Families must avoid manually re-entering the same cash as income in both places.
- Run a real-device and screen-reader pilot, an Atlas transaction and recovery test, and a privacy review covering parental consent, private reflections, copies and downloads. Personal-only profiles currently need the original PIN to log in. The existing PIN reset screen is business-specific. No payment processor, social feed or public profile was added.
