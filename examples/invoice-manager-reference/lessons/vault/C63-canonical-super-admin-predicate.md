# C63 — Canonical Super-Admin Predicate Eliminates `business_name === "app_admin"` String Match

## Date

2026-08-26

## Incident

EPIC-AUTH-001 Part 3 audit found **SIX sites** across the codebase
deriving super-admin identity via the brittle legacy check:

```typescript
const isSuperAdmin =
  customClaims?.is_super_admin === true &&
  userProfile?.business_name === "app_admin";
```

Sites affected:

1. `src/hooks/use-leads-badge.hook.ts:51-53`
2. `src/app/api/auth/session/route.ts:34-35` (server variant — used `is_admin === true` instead of the claim)
3. `src/components/layout/Sidebar.component.tsx:201-203`
4. `src/app/dev/design-system/page.tsx:30-34`
5. `src/app/admin/support/page.tsx:216-218`
6. `src/app/admin/leads/page.tsx:182-184`

Plus two partial sites that checked ONLY the custom claim (omitting the
Firestore role + air-gapping invariants):

7. `src/hooks/use-support-tickets.hook.ts:47` — `customClaims?.is_super_admin === true`
8. `src/hooks/use-users.hook.tsx:35` — same
9. `src/app/app-shell.tsx:200` — same (Org-Wizard skip)
10. `src/app/app-shell.tsx:265` — same (onboarding-flag skip)

The string-match is a **structural liability**:

- **Bypass via Firestore** — a non-admin who writes `business_name: "app_admin"`
  to their own user doc passes the check despite lacking the platform role.
- **Drift between sites** — each surface reinvents the predicate, so a
  new auth surface can silently use a weaker check than the rest of
  the codebase.
- **No canonical role enum** — Part 1 introduced `UserRoleEnum`
  (`super_admin | admin | user`) but no surface actually used it,
  leaving the legacy `business_name` string match as the only identity
  signal.

## Root Cause

Super-admin identity is a **three-signal invariant**:

1. The verified custom claim (Firebase Auth cryptographic signature).
2. The canonical role enum (Firestore `users/{uid}.role`).
3. The air-gapped `business_id === null` invariant (no tenant pointer).

The codebase was checking ONE OR TWO of these signals inconsistently
across surfaces, with the legacy `business_name === "app_admin"` string
match serving as the only "Firestore-side" signal. There was no single
source-of-truth predicate.

## The Law

A super-admin identity check MUST go through the canonical predicate at
[`src/lib/auth/super-admin.ts`](src/lib/auth/super-admin.ts:53)
(`isSuperAdminFromAuth`). The predicate combines all three signals:

```typescript
(isSuperAdminFromAuth(customClaims, userProfile) ===
  customClaims?.is_super_admin) ===
  true &&
  userProfile.role === "super_admin" &&
  userProfile.business_id === null;
```

Server actions / API routes that only have access to the session cookie
or idToken claims MUST use `isSuperAdminFromCustomClaims(...)` — a
claim-only variant that drops the Firestore half of the predicate.
Pair with a Firestore re-read on sensitive mutations (defence-in-depth).

Never:

- Compare `business_name === "app_admin"` (legacy string match).
- Check `customClaims.is_super_admin === true` alone (omits role + air-gapping).
- Re-invent the predicate per surface (drift liability).

## The Fix

### 1. Created canonical helper

[`src/lib/auth/super-admin.ts`](src/lib/auth/super-admin.ts:1) — the single
source-of-truth for the predicate.

### 2. Updated `useAuth` to expose derived flag

[`src/hooks/use-auth.tsx`](src/hooks/use-auth.tsx:217) now derives and exposes
`isSuperAdmin: boolean` on the `AuthContextType`, so any consumer can use
`const { isSuperAdmin } = useAuth()` without re-implementing the check.

### 3. Replaced all six string-match sites

Every site listed above now imports `isSuperAdminFromAuth` (or
`isSuperAdminFromCustomClaims` for the server route) from the canonical
helper.

### 4. Added air-gapped routing guards to AppShell

[`src/app/app-shell.tsx`](src/app/app-shell.tsx:271) hosts two new
branches:

- **Tenant Route Guard** — a non-super-admin landing on any `/admin/*`
  route is redirected to `/dashboard`.
- **Super Admin Route Guard** — a super admin landing on any tenant
  business-document creation route (`/invoices/create`, `/quotations/create`,
  etc.) is redirected to `/admin/dashboard`.

### 5. Widened `UserProfile.role` enum

[`src/lib/types.ts`](src/lib/types.ts:14) `UserProfile.role` now exposes
the canonical `"super_admin" | "admin" | "user"` enum (optional for
backward-compat with legacy docs that never carried the field).

## Files Affected

- `src/lib/auth/super-admin.ts` (new) — canonical predicate module.
- `src/lib/types.ts` — `UserProfile.role` widened to canonical enum;
  `AuthContextType.isSuperAdmin` added.
- `src/hooks/use-auth.tsx` — derives + exposes `isSuperAdmin`.
- `src/hooks/use-leads-badge.hook.ts` — string match replaced.
- `src/app/api/auth/session/route.ts` — string match replaced with
  claim-only server variant; consolidated duplicate `adminAuth.getUser(uid)`
  calls into a single read.
- `src/components/layout/Sidebar.component.tsx` — string match replaced.
- `src/app/dev/design-system/page.tsx` — string match replaced.
- `src/app/admin/support/page.tsx` — string match replaced.
- `src/app/admin/leads/page.tsx` — string match replaced.
- `src/app/app-shell.tsx` — three partial checks upgraded to the
  canonical predicate; new air-gapped routing guards added.
