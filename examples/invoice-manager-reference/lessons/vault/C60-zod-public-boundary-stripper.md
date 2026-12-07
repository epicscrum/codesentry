# C60 — Zod `z.unknown()` Stripper for Public Registration Boundaries

## Date

2026-08-26

## Incident

EPIC-AUTH-001 Part 1 required hardening the `/register` public-registration
boundary against a tampered client that attempts to escalate privileges by
posting `is_super_admin: true` or `role: "super_admin"` in the request body.
Two parallel registration actions exist (`register.actions.ts` /
`registerOnboarding` and `register.auth.actions.ts` / `registerUserFromLead`),
each with its own input type — both must be protected. A naive solution
("just hardcode `is_super_admin: false` in the persisted user doc") is
INSECURE because the tampered payload still flows through the action's
downstream code paths (logging, lead conversion, telemetry) and the field
could leak into custom claims if a future maintainer forgets to hardcode it
again.

## Root Cause

Public registration boundaries that "trust but ignore" client payloads
(via hardcoding fields server-side) are vulnerable to schema drift — a
maintainer adds a new code path that reads the client-supplied field, and
privilege escalation silently becomes possible. The pattern needs a
**structural** defence, not a per-field hardcode.

## The Law

A public-registration Zod schema MUST declare every privilege-elevation
field as `z.unknown().optional()` and pair it with a `safeXxxParse()` helper
that **OMITS** those fields from its return shape. Callers MUST consume the
return value of the stripper — the raw `input` parameter is forbidden
downstream of the strip call. This guarantees the privilege-elevation
fields cannot survive the boundary structurally, regardless of any future
maintainer edits.

## The Fix

Canonical pattern (`src/lib/data/user-types.types.ts`):

```typescript
export const PublicRegistrationSchema = z.object({
  uid: z.string().min(1, "A user uid is required."),
  full_name: z.string().trim().min(1, "...").max(120),
  whatsapp_number: z.string().trim().min(1, "..."),
  company_name: z.string().trim().nullish(),
  lead_id: z.string().trim().nullish(),
  // 🏛️ EPIC-AUTH-001 — Fields accepted but STRIPPED at the boundary.
  is_super_admin: z.unknown().optional(),
  role: z.unknown().optional(),
});

export interface SanitisedPublicRegistration {
  uid: string;
  full_name: string;
  whatsapp_number: string;
  company_name: string | null | undefined;
  lead_id: string | null | undefined;
}

export function safePublicRegistrationParse(
  raw: unknown
):
  | { success: true; data: SanitisedPublicRegistration }
  | { success: false; error: string } {
  const result = PublicRegistrationSchema.safeParse(raw);
  if (!result.success)
    return {
      success: false,
      error: result.error.issues[0]?.message ?? "Invalid registration payload.",
    };
  const { uid, full_name, whatsapp_number, company_name, lead_id } =
    result.data;
  return {
    success: true,
    data: { uid, full_name, whatsapp_number, company_name, lead_id },
  };
}
```

Server-action wiring (`src/lib/actions/register.actions.ts`):

```typescript
// Phase 1 — Validate + STRIP.
const validation = validateAndStripInput(input);
if (!validation.ok) return { success: false, error: validation.error };
const sanitised = validation.sanitised; // <-- USE THIS, not `input`, downstream

// Phase 4 — Persist ONLY sanitised fields + hardcoded claims.
const userDoc = stripUndefinedDeep({
  // ...use `sanitised.full_name`, `sanitised.whatsapp_number` etc...
  role: "admin", // hardcoded
  is_super_admin: false, // hardcoded (defence-in-depth)
});
```

OAuth-style variant (`src/lib/actions/register.auth.actions.ts`): the
`idToken` shape doesn't fit `PublicRegistrationSchema`, so a targeted
stripper (`stripPrivilegeEscalation`) defensively re-parses through the
public boundary schema with `uid: input.idToken` to keep the shape contract
alive while discarding `is_super_admin` / `role`.

## Files Affected

- `src/lib/data/user-types.types.ts` — new `PublicRegistrationSchema`,
  `SanitisedPublicRegistration`, `safePublicRegistrationParse`, and the
  hardened `UserSchema` / `UserRoleEnum` with `.superRefine()` air-gapping.
- `src/lib/actions/register.actions.ts` — `validateAndStripInput()` helper,
  widened input type, action body consumes `sanitised` only.
- `src/lib/actions/register.auth.actions.ts` — `stripPrivilegeEscalation()`
  helper, widened input type, action body consumes `sanitised` only,
  `role: "admin"` claim replaces legacy `"owner"`.
