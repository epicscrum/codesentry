## C41 — Force-Refresh the idToken After `setCustomUserClaims`

### Date

2026-08-18

### Incident

After registering a new user via email/password, the next Firestore
read returned `permission-denied`:

```
[ERROR] Authentication error: FirebaseError: [code=permission-denied]:
Missing or insufficient permissions.
    at AuthProvider.useEffect.unsubscribe (src/hooks/use-auth.tsx:149:16)
[ERROR] Failed to load dashboard data. FirebaseError: [code=permission-denied]:
Missing or insufficient permissions.
    at useDashboardData.useCallback[fetchDashboard] (src/hooks/dashboard/useDashboardData.ts:212:16)
```

The same pattern occurred for `useDashboardData` (which loads
invoices, quotations, etc.) — every Firestore read after the
post-registration redirect failed.

### Root Cause

The registration flow is:

1. Client calls `createUserWithEmailAndPassword` → user exists in
   Firebase Auth. The browser's `currentUser` has an idToken with
   NO custom claims.
2. Client calls `registerUserFromLead` server action with the
   bare idToken.
3. Server action calls `adminAuth.setCustomUserClaims(uid, {
business_id, role, is_super_admin: false })` — the claims are
   stamped server-side.
4. Server action mints `createSessionCookie(idToken, ...)` → the
   session cookie itself contains the NEW claims (because
   `createSessionCookie` reads the live user claims at mint time).
5. Client hard-redirects to `/dashboard?onboarding=true` →
   `useAuth.onAuthStateChanged` fires.
6. `useAuth` calls `getDoc(users/{uid})` and
   `getDoc(businesses/{business_id})` — but the BROWSER's
   `currentUser` still has the OLD idToken (no `business_id` claim).
7. Firestore rules check `request.auth.token.business_id` → no
   claim → `permission-denied`.

The session cookie is correct. The idToken is correct. The SDK has
a 1-hour cache for the idToken and the cache hasn't been refreshed.

### The Law

**After `setCustomUserClaims` on the server, the client MUST call
`user.getIdToken(true)` (with `forceRefresh: true`) before the next
read or the redirect.** The `forceRefresh: true` flag bypasses the
SDK's 1-hour cache and round-trips to Firebase Auth to re-mint the
idToken with the live claims.

```ts
// After the server action stamps the claims
await submitRegistration(idToken, ...);

// Force-refresh the browser's in-memory idToken so the next
// Firestore read uses a token with the fresh claims.
await credential.user.getIdToken(true);

// Now safe to hard-redirect — the SDK's cached idToken is replaced.
window.location.href = "/dashboard?onboarding=true";
```

Without `forceRefresh: true`, the SDK serves the cached idToken (which
has the OLD claims) and every Firestore read fails with
`permission-denied` until the cache expires (up to 1 hour).

### The Fix

In `src/app/register/page.tsx`, after `submitRegistration` (which
mints the session cookie + stamps the custom claims server-side), add
ONE LINE before the hard-redirect:

```ts
await credential.user.getIdToken(true);  // 🏛️ C41 — force claim refresh
hardRedirectToDashboardWithOnboardingFlag(...);
```

Applied to BOTH the email/password and Google sign-in branches.

### Diagnostic Pattern

After registration, if the user lands on the dashboard but
`useAuth` / `useDashboardData` log `permission-denied`:

1. Confirm the server action stamps `setCustomUserClaims`.
2. Confirm the session cookie was set on the response.
3. Check whether the client calls `getIdToken(true)` BEFORE the
   hard-redirect. If not, the browser's SDK cache holds the OLD
   idToken → Firestore rules deny.

### Files Affected

- [`src/app/register/page.tsx`](src/app/register/page.tsx:1) — added `getIdToken(true)` call before the hard-redirect (both auth pathways).
- [`src/lib/actions/register.auth.actions.ts`](src/lib/actions/register.auth.actions.ts:1) — `setCustomUserClaims` is the source of truth (unchanged).
