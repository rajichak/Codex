# Repository Guidelines

## Project Structure

`server.js` mounts Express routers from `routes/` and serves the browser application in `public/`. Business rules are in `lib/` (pricing, tax, coupons, inventory, orders, ledger, reporting, invoice, and day-close checks). `config.js` reads the port and `ADMIN_KEY` from the environment. `data/db.json` is the local POS store; `data/day-close-demo.json` is synthetic demo data. Automated tests are in `test/`.

## Development and Tests

- `npm start` starts ShopLedger on port 3002 by default. Set `PORT` to override it.
- Set `ADMIN_KEY` before starting; API routes fail closed when it is missing.
- `npm test` runs the built-in `node:test` suite; no install or build step is required when dependencies are present.

## Style and Naming

Follow the existing CommonJS style: two-space indentation, single quotes, semicolons, and `var` in application modules. Use camelCase for functions and variables, and name route files for the resource. Keep report calculations in pure `lib/` functions and HTTP handling in `routes/`.

## Testing Expectations

Add focused `node:test` tests for calculation and validation changes. Prefer in-memory objects or `data/day-close-demo.json`; tests must not mutate `data/db.json`. Run `npm test` before submitting. Keep tests independent of the current date where possible.

## Commits and Reviews

Use short, descriptive subjects such as `fix: validate order payment modes`. A pull request should describe the user impact, list affected routes/modules, show test results, and include a screenshot for UI changes. Mention any data format changes.

## Privacy and Configuration

Never commit real customer/order data, API keys, or `.env` files. The live Day-Close Checker is read-only; the demo fixture must contain invented data only. Review `git status` before committing and exclude local `data/db.json` changes.
