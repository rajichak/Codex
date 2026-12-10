# ShopLedger Day-Close Checker

ShopLedger Day-Close Checker helps small retailers review a day’s saved POS records before closing. It compares recorded checkout totals with invoice GST, summarizes order values by payment mode, and flags ledger, payment-mode, order-line, and inventory anomalies. The report is read-only: it suggests what to inspect and never edits orders, stock, settlements, or customer balances.

## Try the sample

The **Day Close** tab has a **View sample** button. It uses invented records in `data/day-close-demo.json` and does not read `data/db.json`. The sample deliberately includes a GST mismatch, an unknown payment method, a negative Khata balance, and an invalid stock reservation.

## Run locally

Requires Node.js and the dependencies in `package-lock.json`.

```powershell
$env:ADMIN_KEY = ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))
$env:PORT = "3002"
Write-Host "Local sign-in key: $env:ADMIN_KEY"
npm start
```

Open `http://localhost:3002`, then sign in with the key printed in that terminal. Keep the terminal open. This setup is for local use; do not expose it to the public internet without a production authentication and HTTPS review. Run the automated checks with:

```text
npm test
```

## What the report checks

- Orders for the selected business date, with completed and pending values shown separately; cancelled orders are counted but excluded from totals.
- Saved order arithmetic and invoice subtotal, discount, GST, and total.
- Recorded payment modes, same-day Khata settlement entries, current Khata balance consistency, and invalid stock/reservation values.
- A CSV export of the summary and findings.

The report reflects saved POS records. It cannot verify cash in the drawer, bank deposits, or physical shelf counts without importing those external records. Khata and inventory findings use current saved snapshots; order and settlement totals use the selected date.

## Data safety

The sample fixture is synthetic. Never publish real customer, order, or settlement data, API keys, or `.env` files. Live reports read `data/db.json` but do not write to it. See [`docs/challenge/`](docs/challenge/) for the problem statement, decisions, and Codex Evidence Pack checklist.
