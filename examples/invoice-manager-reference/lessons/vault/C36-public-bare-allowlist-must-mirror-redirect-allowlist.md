## C36 — Public-Bare Allowlist Must Mirror the Auth-Redirect Allowlist

### Date

2026-08-18

### Incident

After the Landing Lead Capture & Super Admin Leads Hub (Turn 2) build
shipped, an unauthenticated user visiting `/register?lead_id=...` was
immediately redirected to `/login` before the page could call
`getLeadById` and pre-fill the form. The Super Admin's WhatsApp invite
link became unusable for new clients.

### Root Cause

[`src/app/app-shell.tsx`](src/app/app-shell.tsx:152) hosts TWO
allowlists that must stay in lock-step:

1. **The auth-redirect effect** (lines 152–184):

   ```ts
   if (!user && pathname !== "/login" && pathname !== "/") {
     router.replace("/login");
   }
   ```

2. **The bare-render guard** (lines 199–213):
   ```ts
   if (
     pathname === "/login" ||
     pathname === "/register" ||
     pathname === "/"
   ) {
     return <>{children}</>;
   }
   ```

The redirect effect (1) runs **before** the bare-render guard (2) on
every render. When `/register` was added to the bare-render guard in
Turn 2, the redirect effect was NOT updated alongside it — so an
unauthenticated visitor entering `/register` was bounced to `/login`
_before_ the page could ever render its UI.

The Turn 2 build passed ESLint (no rule catches this) and tsc (no type
error here — the redirect itself is type-clean). The bug was a
**logical order-of-operations issue** that only surfaced at runtime
inside the user's browser.

### The Law

**The public-bare route allowlist MUST appear in EXACTLY the same form
in BOTH the auth-redirect effect AND the bare-render guard.** When you
add a new public-bare route (e.g. `/register`, `/forgot-password`,
`/reset-password`), add it to BOTH places in the same commit. A comment
MUST be placed at each call site naming the partner site so future
agents don't orphan one list from the other.

**Even better long-term:** extract both allowlists to a single module-
level constant (`const PUBLIC_BARE_ROUTES = [...] as const`) and check
`PUBLIC_BARE_ROUTES.includes(pathname)` at both call sites. The compromise
used in this fix keeps the lists inline (for grep-ability) but adds a
mutual-comment reference so the invariant is documented at both sites.

### The Fix

In `src/app/app-shell.tsx`, expand the redirect allowlist to include
`/register`:

```ts
if (
  !user &&
  pathname !== "/login" &&
  pathname !== "/register" &&
  pathname !== "/"
) {
  router.replace("/login");
}
```

Also add a signed-in redirect for `/register` so a user who reaches
the page via a stale WhatsApp invite link is bounced to `/dashboard`:

```ts
} else if (user && pathname === "/register") {
  router.replace("/dashboard");
}
```

Place a C36 signature comment at BOTH the effect and the bare-render
guard so future agents see the invariant.

### Diagnostic Pattern

When an unauthenticated user is redirected away from a page that
should render bare:

1. Read [`src/app/app-shell.tsx`](src/app/app-shell.tsx:152) — the
   auth-redirect effect.
2. Confirm the target pathname is in the `!user` allowlist.
3. If it is, the redirect is firing from somewhere else (likely a
   page-level `onAuthStateChanged` that's misfiring).
4. If it is NOT, the app-shell effect is the culprit and the fix is
   to add the pathname to the allowlist.

### Files Affected

- [`src/app/app-shell.tsx`](src/app/app-shell.tsx:152) — auth-redirect
  effect (fixed by adding `/register` to the allowlist)
- [`src/app/register/page.tsx`](src/app/register/page.tsx:1) — the
  page that surfaced the bug (no changes needed; the page itself is
  correct — the bug was in the app-shell)
