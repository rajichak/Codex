# Codex Evidence Pack

This checklist records the project lifecycle. The challenge message names **Understand** and **Automate** as endpoints; replace the provisional middle-stage labels below with the exact labels in the workshop handout if they differ.

| Stage | Evidence in this repository | Capture for submission |
|---|---|---|
| Understand | [`understand.md`](understand.md) | User problem notes; add interview evidence only after real interviews. |
| Specify | Acceptance criteria in `understand.md` | Final scope and success measures. |
| Plan | [`decisions.md`](decisions.md) and module map in README | Codex planning conversation and approved design. |
| Build | `lib/day-close.js`, `routes/reports.js`, Day Close UI | Before/after diff and Codex implementation session. |
| Test | `test/day-close.test.js`, full `npm test` output | Test run, edge cases, and any corrected failures. |
| Review | Read-only and synthetic-data decisions | Codex review findings and how each was resolved. |
| Ship | [ShopLedger project on GitHub](https://github.com/rajichak/Codex/tree/main/ShopLedger) and README runnable steps | Public repository and runnable local release. |
| Automate | [stand-alone workflow](../../.github/workflows/test.yml) and [wrapper-repository workflow](https://github.com/rajichak/Codex/blob/main/.github/workflows/shopledger.yml) | [GitHub Actions run](https://github.com/rajichak/Codex/actions/runs/48532684117) passed for the published checker commit. |

## Session record template

For each Codex session, record the actual values shown in the Codex activity/session details. Do not guess model names or reasoning effort.

```text
Date/time:
Lifecycle stage:
Task and prompt:
Model label shown by Codex:
Reasoning effort shown by Codex:
Files changed:
Verification performed and result:
Human decision or review:
Evidence link/screenshot:
```

## Current evidence gaps

- No shopkeeper interviews have been recorded yet; the problem statement is a hypothesis based on the ShopLedger issues reported during development.
- Add the actual model and reasoning-effort labels from the Codex UI for each session.
- The public repository is available at [rajichak/Codex](https://github.com/rajichak/Codex). No hosted live URL is set up; the challenge accepts a runnable release, and the README has local start instructions.
