## C61 — `EMAIL_FORCE_SEND` Dev Override for Real Dispatch

### Date

2026-08-24

### Incident

- `src/lib/services/email.service.tsx:dispatchEmail` short-circuits with `{ ok: true, dev: true }` whenever `NODE_ENV === "development"`, so local dev never actually hits Resend even when `RESEND_API_KEY` is set.
- Operators wanting to validate the real send path during local development had to either remove the safety net (leaving the team exposed to accidental sends) or temporarily stub `isDevEnvironment()` (drift risk).

### Root Cause

The dev safeguard at [`src/lib/services/email.service.tsx:210`](src/lib/services/email.service.tsx:210) was a hard `if (isDevEnvironment()) return { ok: true, dev: true }` with no escape hatch. The architecture was sound for safety but lacked an explicit operator override.

### The Law

- A dev short-circuit that blocks real external I/O MUST be overridable through a clearly-named, non-empty opt-in env flag (e.g., `EMAIL_FORCE_SEND=1`).
- When the override is active the dispatcher MUST log a one-line `[INFO] override` marker so the operator can confirm the real path is in use before they trigger the action.
- The diagnostic log at the top of `dispatchEmail` MUST include the override flag's state (`true|false`) so post-mortem analysis can distinguish a missed override from a real dispatch failure.

### The Fix

In [`src/lib/services/email.service.tsx`](src/lib/services/email.service.tsx:1):

1. Added `isEmailForceSendEnabled()` helper (any non-empty `EMAIL_FORCE_SEND` string in env counts as enabled).
2. Updated `dispatchEmail`'s dev short-circuit to `if (isDevEnvironment() && !isEmailForceSendEnabled())`.
3. Added a sibling `if (isDevEnvironment() && isEmailForceSendEnabled())` branch that logs `[email.service] DEV dispatch OVERRIDE (EMAIL_FORCE_SEND set, sending real email)` before falling through to the real Resend path.
4. Extended the diagnostic log line to include `EMAIL_FORCE_SEND: <bool>`.

### Operator Runbook

1. Add `EMAIL_FORCE_SEND=1` to `.env.local`.
2. Restart `npm run dev` so the server picks up the new env.
3. Trigger the email flow (e.g., register a test account).
4. Confirm the server logs show `[email.service] DEV dispatch OVERRIDE ...` and `[Resend] Email sent successfully, ID: ...`.
5. Remove `EMAIL_FORCE_SEND` from `.env.local` and restart to restore the safe short-circuit.

### Files Affected

- `src/lib/services/email.service.tsx`
- `.env.local` (operator-side; no source change)
- `examples/invoice-manager-reference/lessons/vault/C61-email-force-send-dev-override.md` (this file)
