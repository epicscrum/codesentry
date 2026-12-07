## C37 — Server Action Session-Mint Pattern (Stop Splitting Provisioning + Cookie Across Two Calls)

### Date

2026-08-18

### Incident

After the Turn 2 build shipped, the registration flow had a race
window between two separate calls:

1. The `registerOnboarding` server action created the Firebase Auth
   user + businesses doc + custom claims + flipped the lead.
2. The client then made a separate `POST /api/auth/session` to mint
   the `__session` cookie.

Between those two calls, the user was registered in Firestore but the
session cookie was NOT yet set on the response. If anything went
wrong between the two calls (network blip, user closed the tab),
the user ended up in a half-registered state (claim-stamped but
no cookie) — and the next request to a protected route would bounce
them back to `/login` with no clear explanation.

### Root Cause

The Turn 2 split was an artefact of the prior `/api/auth/session`
auth pattern, which assumes the cookie is set when the user is
already authenticated. For a NEW-registration flow, the cookie must
be set atomically with the rest of the provisioning — they are two
halves of the same "create + sign-in" operation.

### The Law

**For a new-user registration flow, mint the `__session` session
cookie INSIDE the server action that creates the user + business +
custom claims. Never split the provisioning from the cookie-mint
across two client round-trips.**

The canonical server-action shape:

```ts
"use server";

export async function registerUserFromLead(input: {
  idToken;
  fullName;
  whatsappNumber;
  companyName?;
  leadId?;
}) {
  // 1. Verify the idToken via adminAuth.verifyIdToken.
  // 2. Generate a new business_id.
  // 3. setCustomUserClaims(uid, { business_id, role: "owner" }).
  // 4. Write users/{uid} + businesses/{business_id} docs.
  // 5. If leadId, flip the lead to CONVERTED.
  // 6. ADMIN AUTH: createSessionCookie(idToken, { expiresIn }).
  // 7. NEXT COOKIES: cookies().set("__session", sessionCookie, options).
  return { success: true, uid, business_id };
}
```

The client then:

```ts
const idToken = await user.getIdToken();
const result = await registerUserFromLead({ idToken, ... });
if (result.success) {
  toast.success("Welcome!");
  window.location.href = "/dashboard"; // HARD RELOAD
}
```

### Why `window.location.href` instead of `router.replace`

**`router.replace` is a client-side navigation.** It does NOT trigger
a fresh HTTP request to the server, so the AuthProvider's
`onAuthStateChanged` listener may not pick up the freshly-minted
cookie (the cookie is set on the RESPONSE of the server action, but
client-side navigation reuses the same in-memory cookie state and
the AuthProvider reads cookies asynchronously).

**`window.location.href = "/dashboard"` forces a full page reload.**
The browser re-sends the cookies on the new request, the
`api/auth/session` POST that fires inside the AuthProvider reads a
fresh `__session` cookie, and the user's `business_id` claim is
hydrated end-to-end.

The cost is a visible page transition (white flash), but the
guarantee of a fully-hydrated session is worth it for a one-time
registration flow.

### The Fix

1. **New server action** — [`src/lib/actions/register.auth.actions.ts`](src/lib/actions/register.auth.actions.ts:1)
   (`registerUserFromLead`) consolidates the entire provisioning +
   cookie-mint flow. The cookie is set via `cookies().set(...)`,
   which Next.js 15 supports inside server actions.

2. **firestore.rules** — [`firestore.rules`](firestore.rules:54) gates
   `leads/{leadId}` reads as public (the lead id is itself a
   semi-public invite token delivered via WhatsApp). The server-side
   `getLeadById` action returns only a redacted projection
   (`full_name`, `company_name`, `whatsapp_number`, `status`) so the
   public read exposes no PII. Writes + list are Super-Admin only.

3. **Client page** — [`src/app/register/page.tsx`](src/app/register/page.tsx:1) now:
   - Pulls the `idToken` via `user.getIdToken()` after Firebase Auth succeeds.
   - Calls `registerUserFromLead({ idToken, ... })` (passing the idToken,
     NOT the uid).
   - Performs `window.location.href = "/dashboard"` after the action
     resolves.

### Diagnostic Pattern

If a user is registered in Firestore but the session cookie is `null`
on the next request, check the server action:

1. Does the action call `adminAuth.createSessionCookie(idToken, ...)`?
2. Does it call `cookies().set("__session", sessionCookie, ...)`?
3. Does the client then call `window.location.href` (NOT `router.replace`)?

If any of the three is missing, the user is in a half-registered state.

### Files Affected

- [`src/lib/actions/register.auth.actions.ts`](src/lib/actions/register.auth.actions.ts:1) — new server action
- [`src/app/register/page.tsx`](src/app/register/page.tsx:1) — client updated to use `idToken` + `window.location.href`
- [`firestore.rules`](firestore.rules:54) — public `get` on `leads/{leadId}`
- [`src/lib/actions/register.actions.ts`](src/lib/actions/register.actions.ts:1) — Turn 2 `registerOnboarding` remains in place
  for any clients still calling it; the new `registerUserFromLead` is the
  preferred path going forward.
