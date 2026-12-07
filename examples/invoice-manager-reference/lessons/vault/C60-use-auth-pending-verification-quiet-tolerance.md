## C60 — `useAuth` `PENDING_EMAIL_VERIFICATION` Quiet Tolerance

### Date

2026-08-24

### Incident

- `src/hooks/use-auth.tsx` logged `[ERROR] Failed to set session cookie` on every email/password registration attempt.
- Trace:
  ```
  Error: Failed to set session cookie
      at setSessionCookie (src/hooks/use-auth.tsx:37)
      at onAuthStateChanged callback (src/hooks/use-auth.tsx:111)
  ```
- Followed by a second `[ERROR] Authentication error` from the `User profile not found.` throw at `src/hooks/use-auth.tsx:137`.

### Root Cause

Two non-fatal states in the C57 pending-verification window were being treated as fatal errors:

1. **404 from `/api/auth/session`.** [`src/app/api/auth/session/route.ts:24-27`](src/app/api/auth/session/route.ts:24) returns `{ status: 404 }` when the `users/{uid}` doc is missing. During the `PENDING_EMAIL_VERIFICATION` window between `createUserWithEmailAndPassword` and the completion of [`registerUserFromLead`](src/lib/actions/register.auth.actions.ts:200), the doc does not yet exist. The route’s 404 is **expected**, not a real auth failure.
2. **Missing `users/{uid}` Firestore doc.** [`useAuth`](src/hooks/use-auth.tsx:104) reads the same doc and threw `User profile not found.` even though the auth state was simply ahead of the registration server action.

The `throw` propagated up through the `onAuthStateChanged` callback, the outer `catch (e)` logged `[ERROR] Authentication error:`, and `setError(authError)` kept the UI in an error state.

### The Law

- An `onAuthStateChanged` callback MUST treat the `PENDING_EMAIL_VERIFICATION` window (no `users/{uid}` doc, no session cookie) as a soft state — not a fatal error. Log at `info`, not `error`.
- A fetch failure inside `setSessionCookie` is fatal ONLY for non-404 / non-403 responses. 404 during the pending-verification window returns `{ claimsUpdated: false }` so the rest of the auth pipeline (idToken refresh, redirect to `/check-inbox`) continues.

### The Fix

In [`src/hooks/use-auth.tsx`](src/hooks/use-auth.tsx:1):

1. Recognize `response.status === 404` in `setSessionCookie`, log at `info`, and return `{ claimsUpdated: false }` instead of throwing.
2. Recognize the missing-user-doc case in the `onAuthStateChanged` effect, log at `info`, and skip the `throw`; the verification email flow continues independently.

### Files Affected

- `src/hooks/use-auth.tsx`
- `examples/invoice-manager-reference/lessons/vault/C60-use-auth-pending-verification-quiet-tolerance.md` (this file)
- `.cline/lessons/00-master-index.md` (lookup row C60 — pending reconciliation with pre-existing drift)
