## C38 — Post-Registration Routing Flag (?onboarding=true)

### Date

2026-08-18

### Incident

A freshly-registered user (onboarding flow OR organic signup) landed
on `/dashboard` after `registerUserFromLead` minted the `__session`
cookie. Even though `businessProfile.template_status === "Incomplete"`,
the user had to log out + log back in to see the Org Wizard overlay.

The expected flow: register → see Org Wizard immediately on first login.

### Root Cause

The previous `app-shell.tsx`/`useAuth` flow had a race condition:

1. `registerUserFromLead` writes the user + business docs + custom
   claims + mints the `__session` cookie + leads to `window.location.href`.
2. The browser reloads the cookie + mounts `useAuth`.
3. `useAuth.onAuthStateChanged` fires `setSessionCookie` (which POSTs
   to `/api/auth/session`) AND fetches `userProfile` + `businessProfile`.
4. The auth state machine starts with `loading: true` → `BrandingLoader`
   shows.
5. `setSessionCookie` resolves → `getDoc` resolves → `loading: false` →
   `businessProfile` is populated.
6. `app-shell`'s `showOnboarding` memo fires → `OnboardingTree` renders.

The actual user experience was that step 6 only fires on subsequent
logins — NOT on the first one — because the in-memory React state
hold-over from the registration page's `useAuth` consumer (`register/page.tsx`)
was reused without a fresh `businessProfile` fetch.

The simplest institutional fix: route the user to `/template` BEFORE
the dashboard renders. The AppShell detects a `?onboarding=true`
query param on the dashboard URL and auto-routes to `/template` (the Org
Wizard route). This is a one-shot redirect that fires once per page load.

### The Law

**When a fresh user account is created, the registration page MUST
redirect to a canonical onboarding route, NOT the dashboard.** The
cleanest mechanism is to redirect to `/dashboard?onboarding=true` and
let the AppShell detect the flag and auto-route to the Org Wizard
(`/template`) once the auth state machine has loaded the user's
business profile.

The check that `businessProfile.template_status !== "Complete"`
gates the Org Wizard on subsequent logins — that part is unchanged.

### The Fix

In `src/app/register/page.tsx`, the `hardRedirectToDashboard` helper
now points at `/dashboard?onboarding=true`:

```ts
function hardRedirectToDashboardWithOnboardingFlag(toastMessage: string): void {
  toast.success(toastMessage);
  if (typeof window !== "undefined") {
    window.location.href = "/dashboard?onboarding=true";
  }
}
```

In `src/app/app-shell.tsx`, a new `useEffect` detects the flag and
auto-routes to `/template`:

```ts
useEffect(() => {
  if (loading || !user) return;
  const onboardingFlag = searchParams?.get("onboarding");
  if (onboardingFlag !== "true") return;
  if (customClaims?.is_super_admin === true) return;
  router.replace("/template");
}, [loading, user, customClaims, searchParams, router]);
```

The platform admin (Super Admin) is exempted from the auto-route so
they never get force-routed into a per-tenant setup flow.

### Diagnostic Pattern

When a user registers but doesn't see the Org Wizard:

1. Confirm `registerUserFromLead` is stamping `template_status: "Incomplete"`.
2. Confirm the redirect is `window.location.href = "/dashboard?onboarding=true"`.
3. Confirm the AppShell's `useEffect` is checking `searchParams.get("onboarding") === "true"`.
4. Confirm the user is NOT a Super Admin (the gate exempts platform admins).
5. Confirm the `useEffect` dep array includes `searchParams` so it re-fires when the URL changes.

### Files Affected

- [`src/app/register/page.tsx`](src/app/register/page.tsx:1) — Turn 4 build
- [`src/app/app-shell.tsx`](src/app/app-shell.tsx:1) — `?onboarding=true` detection
- [`src/app/template/page.tsx`](src/app/template/page.tsx:1) — canonical Org Wizard route
