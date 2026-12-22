# Joining-date rent

## Behavior
- Organization setting `rent.billingBasis`: `calendar` (backward-compatible default) or `joining_date`.
- Joining-date billing charges the full monthly resident rent times the configured cycle. First-month calendar proration is ignored in this mode.
- The original Indian joining day remains the anchor. Periods are half-open: 22 December–22 January renews on 22 January, without counting that boundary twice.
- 29th/30th/31st anchors clamp in shorter months and return to the original day later; no February drift.
- New anniversary invoices store `billingBasis`, `periodStart`, `periodEnd`, and an anniversary due date allowing the whole due day in Asia/Kolkata. Historical invoices without these fields keep their old calendar labels.
- Normal generation and electricity-created bills share anniversary date/amount calculations. They skip not-yet-started periods, and respect existing invoice coverage.
- Owner Today does not ask to make a joining-date bill before its renewal date. Owners still use Make bills: this is not an automatic invoicing scheduler.
- Tenant next-rent forecasts are informational, not invoices or retrospective arrears. Moved-out residents receive no forecast. Other PGs retain their existing billing basis.
- Owner/tenant views, pay links, public payment pages, reminders and generated receipts use the invoice period label.

## Existing data
Changing settings alone never recalculates old bills, payments or receipts. Do not rewrite a paid/part-paid bill when switching billing basis.

The optional `server/scripts/correct-joining-bill.mjs` operation is a deliberately narrow, separately approved correction for a reviewed, pending, unpaid, unclaimed ₹1,290 December 2026 invoice. It:
- Defaults to a read-only dry-run; requires both `--apply` and `--correct-unpaid-approved` for writes.
- Requires explicit matching organization ID, invoice ID and PG name; resident joining date/rent and absence of later invoices are checked.
- Refuses payment/receipt history and unexpected monetary additions. Explicit `--electricity`, `--late-fee`, `--discount` inputs must exactly match existing additions, which are preserved.
- Changes only this PG's billing settings and this invoice's base rent/period/total/version, in one MongoDB transaction. It never deletes a document or changes tenants/payments/receipts.
- Retains the existing invoice's due date rather than shortening a promised payment window. New normal invoices use the joining anniversary due date.
- Stores the approved monetary plan under ignored `server/qa-private/` before application. Do not commit private operational backups.
- Requires a MongoDB replica set/Atlas with transaction support. Transaction tests do not imply the application's separate payment-recording paths are generally atomic.

## Tests
`npm --prefix server test -- test/joining-rent.test.js test/joining-transition.test.js test/full-site-regressions.test.js test/pg-fixes.test.js test/storage.test.js`

This is a focused suite, not the entire server suite. Older unrelated suites still import the removed demo seed and cannot currently collect.
