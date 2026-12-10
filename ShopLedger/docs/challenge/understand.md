# Understand the problem

## Problem hypothesis

Small retailers using a POS can spend time comparing the order register, GST invoice, Khata ledger, and stock records to understand why their day does not reconcile. The ShopLedger maintenance work surfaced concrete examples: invoice totals diverging from checkout, HSN tax slabs being applied incorrectly, settlements exceeding the due amount, and cancellations affecting stock or customer balances.

This is a working hypothesis grounded in the reported ShopLedger problems, not a claim that customer interviews have already validated it.

## Intended user

A shop owner or cashier who needs a quick, understandable review of the records for one business date and wants to know which entries need attention before closing.

## Questions to validate with shopkeepers

1. Which records do you compare at closing time, and where do they come from?
2. Which mismatch takes the longest to explain or fix?
3. What evidence would make you trust a suggested correction?
4. Which report format do you need to share with an accountant?

## Initial acceptance criteria

- A user can run a report for a selected date or open a synthetic demo.
- The report flags stored order arithmetic and invoice GST differences, unknown payment modes, invalid line quantities/prices, current Khata balance inconsistencies/negative balances, and invalid inventory reservations.
- Cancelled orders are visible in the count but excluded from recorded value totals.
- Findings include a category, record reference, severity, and plain-language explanation.
- Live checks are read-only; sample mode never reads the saved database.
- Automated tests use in-memory data or the synthetic fixture and never write `data/db.json`.
