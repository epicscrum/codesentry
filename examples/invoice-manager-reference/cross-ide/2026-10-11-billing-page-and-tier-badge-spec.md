# 2026-10-11 ÔÇö Billing page and user-menu tier badge E2E spec

> **Author:** Claude Code (VS Code) ┬À **Epic:** EPIC-PRICING-002 Subtasks L / M

## 1. What was added

`src/tests/e2e/specs/billing/billing-page.spec.ts` (picked up by the `specs/**/*.spec.ts` glob in `required-tests.cjs`, so no allowlist edit was needed). Read-only: it creates no invoices, clients or plan-change requests, so it does not touch the sandbox invoice quota.

| Test | Asserts |
| :-- | :-- |
| User-menu tier badge opens the billing page | Badge `user-nav-tier-badge` is visible and reads STARTER / GROWTH / PREMIUM (optionally with a trial or arrears suffix); clicking it lands on `/settings/billing` |
| Billing page content | Plan card, EFT card with reference starting `I-M`, Standard Bank / `07 148 868 5` / `051001`, payment history card, plan-change button |

## 2. Live-DOM facts worth knowing

- The sandbox business (`org_sandbox_pty`) was seeded as **comped Growth** on 2026-10-11 (`scripts/seed-sandbox-comped-growth.ts`), so the badge reads `GROWTH` and the payment history is empty. The spec deliberately accepts any of the three tiers so a re-seed does not break it.
- A manually driven login (outside `loginUser`) hit the known hydration race: clicking SIGN IN before React attached submitted the form natively with credentials in the query string. `loginUser` already retries this; do not bypass it.
- The saved `.auth/user.json` does not carry the Firebase client sign-in (it redirects to `/login` in a fresh context), so specs must keep calling `loginUser(page)`.
- The PAST DUE / IN ARREARS badge states and the arrears banner are NOT covered here (the sandbox is comped); they are unit-tested only.

## Results Format

IDE: VS Code
IS_WORKTREE / port / web-server command: unset / 3002 / `next dev -p 3002` (started by Playwright)
Spec(s) covered: specs/billing/billing-page.spec.ts
Live-DOM anchors: `user-nav-tier-badge`, `billing-plan-card`, `billing-eft-card`, `billing-payment-reference`, `billing-payments-card`, `billing-change-card`
Persona used: sanctioned sandbox identity (`colin+sandbox@homeinvestor.co.za`), comped Growth
Open questions: arrears states are not exercised in a browser; a trialing or past-due fixture would be needed
Auth flaky on cold start: unknown
Proposed next step: Colin to review the PRICING-002 branch before merge
