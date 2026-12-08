# Repository Guidelines

## Project Structure & Module Organization

This repository is a small Node.js/Express point-of-sale app. `server.js` mounts API routers from `routes/` and serves the browser UI in `public/`. Business logic lives in `lib/`: pricing, tax, coupons, inventory, orders, Khata ledger, reports, invoices, dates, and JSON persistence. `config.js` contains shop, port, coupon, and tax settings. `data/db.json` is the application’s local data store; `docs/architecture.svg` diagrams the application. There is no separate test directory.

## Build, Test, and Development Commands

- `npm install` installs dependencies declared in `package.json`.
- `npm start` starts the server at `http://localhost:3001` by default. Set `PORT` to override it (PowerShell: `$env:PORT=3002; npm start`).
- `npm test` currently exits with “no test specified”; no test framework or build step is configured.

## Coding Style & Naming Conventions

Match the existing CommonJS JavaScript style: two-space indentation, single-quoted strings, semicolons, and `var` declarations. Use descriptive camelCase function and variable names; keep route modules named for their resource (`orders.js`) and place shared business rules in `lib/`. No formatter or linter is configured, so keep changes consistent with nearby code.

## Testing Guidelines

There is no automated test suite or coverage requirement yet. For calculation changes, add focused tests when introducing a test framework, including coupon caps, HSN tax slabs, rounding, and invoice-to-checkout reconciliation. Until then, manually verify the affected route or pure library function without changing persistent sample data.

## Commit & Pull Request Guidelines

Git history and repository metadata are not available in this checkout, so no established commit convention could be confirmed. Prefer short imperative commit subjects, such as `Align invoice totals with checkout`. Pull requests should explain the user-visible effect, list affected routes/modules, include verification steps, and provide screenshots for UI changes. Call out any changes to the JSON data format.

## Security & Configuration Tips

Use environment variables for local port overrides; do not add real credentials or customer data to source control. `lib/store.js` rewrites `data/db.json` directly, so back up sample data before manual experiments and avoid concurrent write tests against it.
