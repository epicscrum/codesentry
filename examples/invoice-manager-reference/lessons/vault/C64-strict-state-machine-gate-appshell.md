## C64 — Strict State-Machine Gate in AppShell (No `/dashboard` Flash)

### Date

2026-08-24

### Incident

- Users in `PENDING_EMAIL_VERIFICATION` who typed `/dashboard` directly into the URL bar saw a brief flash of the dashboard shell chrome before being redirected to `/check-inbox`.
- Users with an incomplete business profile (the `template_status !== "Complete"` branch) saw the same flash before being redirected to `/template`.

### Root Cause

[`src/app/app-shell.tsx`](src/app/app-shell.tsx:1) gated only on `user` (presence of a Firebase Auth session). The C38 onboarding re-route ran in a separate effect that fired AFTER `ShellContent` mounted, so the user briefly saw the sidebar + top-navbar chrome. There was no inspection of `userProfile.status` or `businessProfile.template_status` in the auth gate itself.

### The Law

- AppShell MUST evaluate the user-profile lifecycle status (`status`) AND the business-profile template status (`template_status`) BEFORE mounting the shell chrome. The redirect must be scheduled by the gate, not by a follow-up effect.
- The gate has exactly three branches:
  - `PENDING_EMAIL_VERIFICATION` → `/check-inbox?email=…`
  - `ACTIVE` & `template_status !== "Complete"` → `/template`
  - `ACTIVE` & `template_status === "Complete"` → leave the user where they are
- Platform admins (`customClaims.is_super_admin === true`) skip the onboarding branch but still go through the pending check.
- `UserProfile.status` is an OPTIONAL field that defaults to `"ACTIVE"` for legacy docs (per C18-P) so pre-existing users keep their workspace access.

### The Fix

Two files:

1. **[`src/lib/types.ts`](src/lib/types.ts:10)** — Added `status?: "ACTIVE" | "PENDING_EMAIL_VERIFICATION"` to `UserProfile` with an explicit C18-P legacy-default comment.
2. **[`src/app/app-shell.tsx`](src/app/app-shell.tsx:1)** —
   - Extracted the public-bare allowlist into a `PUBLIC_BARE_ROUTES` `Set` (C36 invariant).
   - Added a new `useEffect` (C64 strict state-machine gate) that runs alongside the auth-redirect effect and inspects `userProfile.status` + `businessProfile.template_status` BEFORE `ShellContent` mounts. The effect schedules `router.replace(...)` synchronously when a mis-route is detected.
   - Removed the legacy `showOnboarding` memo + its dedicated re-route effect (now superseded by the unified gate).
   - Removed the unused `isSuperAdmin` memo + `useMemo` import.

The two registration hooks were already correct:

- [`useEmailPasswordRegistration`](src/hooks/auth/use-email-password-registration.hook.ts:86) hard-redirects to `/check-inbox?email=…` after `registerUserFromLead` resolves — never visits `/dashboard`.
- [`useGoogleRegistration`](src/hooks/auth/use-google-registration.hook.ts:87) hard-redirects to `/dashboard?onboarding=true`, which the new C64 gate re-routes to `/template` BEFORE the dashboard shell chrome can mount.

### Files Affected

- `src/lib/types.ts`
- `src/app/app-shell.tsx`
- `examples/invoice-manager-reference/lessons/vault/C64-strict-state-machine-gate-appshell.md` (this file)

### Diagnostics

- `npx eslint "src/app/app-shell.tsx" --fix` → exit 0.
- `npx tsc -p tsconfig.json --noEmit` → exit 0.
