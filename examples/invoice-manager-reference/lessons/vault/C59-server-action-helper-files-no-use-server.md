## C59 — Internal Helper Files MUST NOT Use `"use server"` Directive

### Date

2026-08-24

### Incident

- `src/lib/actions/registration.helpers.ts` top line contained `"use server";`
- Webpack / Next.js 15 App Router compilation threw build errors:
  ```
  Error: Server Actions must be async functions.
  ./src/lib/actions/registration.helpers.ts
  - export function requireValidSAMobile ...
  - export function buildUserDoc ...
  - export function buildBusinessDoc ...
  - export { runPostRegistration } ... Only async functions are allowed to be exported in a "use server" file.
  ```

### Root Cause

Confusion between "server-side code" vs. "Next.js Server Actions RPC endpoints".
In Next.js App Router:
- The `"use server"` directive marks a module as an exposed Server Action RPC endpoint accessible directly from client components via POST calls.
- Next.js enforces that EVERY export from a `"use server"` file MUST be an `async` function. Synchronous utility functions (`export function foo()`), sync builders, and re-exports (`export { bar }`) are strictly forbidden inside `"use server"` modules.
- Internal helper files (e.g. `registration.helpers.ts`) that are imported by actual server actions (`register.auth.actions.ts`) run on the server automatically by virtue of being imported in server contexts. They MUST NOT include `"use server";` at top scope.

### The Law

- Never place `"use server";` at top of a helper file containing synchronous exports or re-exports.
- Reserve `"use server";` exclusively for files that act as entry-point RPC action modules where all exports are `async` server actions.
- Internal helper modules imported by server actions or server components operate on the server without needing `"use server"`.

### The Fix

Remove `"use server";` from line 1 of internal helper files (e.g. `src/lib/actions/registration.helpers.ts`).

### Files Affected

- `src/lib/actions/registration.helpers.ts`
- `examples/invoice-manager-reference/lessons/vault/C59-server-action-helper-files-no-use-server.md`
- `.cline/lessons/00-master-index.md`
