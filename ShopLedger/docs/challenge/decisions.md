# Product and engineering decisions

## Keep financial checks deterministic

Pricing, discount, GST, balance, and stock checks use existing ShopLedger modules and explicit arithmetic. The checker does not ask a language model to calculate money or change records.

## Read-only by default

The live endpoint calls `store.read()` and builds a report without calling `store.write()`. Findings are recommendations for a person to review. Corrections and refunds remain in the existing POS workflow.

## Separate the demo from shop data

`data/day-close-demo.json` contains only invented records. The demo route loads this fixture directly. It does not seed, copy, or modify the shop database.

## Make limitations visible

Recorded order modes are not proof of cash received. Current inventory values are not a physical stock count. Khata and inventory checks describe the saved snapshot; only orders and settlements are filtered to the selected date.

## Protect public repository data

The public project must not contain real shop/customer data or credentials. Keep secrets in environment variables. Review `data/db.json` before any publication and keep real local data out of commits.
