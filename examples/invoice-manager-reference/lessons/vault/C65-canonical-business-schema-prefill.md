## C65 — Canonical Business Schema Pre-Fill at Registration

### Date

2026-08-24

### Incident

- Org Template Wizard (`/template`) loaded `company_name` but left `contact_person`, `email`, and `phone` blank for freshly-registered users. The wizard's `initialProfile={businessProfile}` reads the canonical keys (`business_contact_person`, `business_email`, `business_phone`) defined in [`Business`](src/lib/data/business-types.ts:36), but `buildBusinessDoc` only wrote the legacy flat keys (`contact_person`, `email`, `phone`).
- The PDF layouts also read `business_contact_person` / `business_email` / `business_phone`, so the freshly-provisioned business was blank in the rendered documents until the operator manually re-typed each field.

### Root Cause

`buildBusinessDoc` populated a legacy flat-key surface that predates the canonical `Business` Zod schema (introduced with the wizard's step-1 redesign). The wizard + PDF layouts were updated to read the canonical names but the registration-time write surface was never migrated.

### The Law

- A business doc written by `buildBusinessDoc` MUST populate BOTH the legacy flat keys (for backward compatibility with existing read sites) AND the canonical `business_*` keys defined in [`Business`](src/lib/data/business-types.ts:36).
- The phone MUST be stored as the canonical E.164 form (`27XXXXXXXXX`) — never the display form — AND mirrored as `business_phone_display` (`083 675 4796`) so the Org Wizard input box can pre-fill a human-readable value without re-formatting at render time.
- The display form MUST come from the canonical [`formatSAPhoneDisplay`](src/lib/utils/phone.utils.ts:175) helper so the formatting rule (`0XX XXX XXXX`) stays in exactly one place.

### The Fix

In [`src/lib/actions/registration.helpers.ts`](src/lib/actions/registration.helpers.ts:1):

1. Imported [`formatSAPhoneDisplay`](src/lib/utils/phone.utils.ts:175) alongside the existing `normalizePhoneNumber` + `isValidSAMobileNumber` helpers.
2. Extended `BuiltBusinessDoc` with `business_contact_person`, `business_email`, `business_phone`, and `business_phone_display` (all required, non-optional).
3. Updated `buildBusinessDoc` to compute `phoneDisplay = formatSAPhoneDisplay(phone)` (normalized E.164 → display form) and stamp both the legacy flat keys AND the canonical `business_*` keys into the returned doc.

`RegistrationBusinessFieldsInput` did NOT need to change — the display form is derived inside the builder from the canonical E.164 input, keeping the action-level surface stable.

### Files Affected

- `src/lib/actions/registration.helpers.ts`
- `examples/invoice-manager-reference/lessons/vault/C65-canonical-business-schema-prefill.md` (this file)

### Diagnostics

- `npx eslint "src/lib/actions/registration.helpers.ts" --fix` → exit 0.
- `npx tsc -p tsconfig.json --noEmit` → exit 0.

### Behavioural matrix

| Business doc field                        | Source                                 | Format                                     |
| ----------------------------------------- | -------------------------------------- | ------------------------------------------ |
| `name` / `business_name` / `company_name` | lead `company_name` → input → fallback | string                                     |
| `contact_person` (legacy)                 | user `full_name`                       | string                                     |
| `business_contact_person` (canonical)     | user `full_name`                       | string                                     |
| `email` (legacy)                          | user `email`                           | string                                     |
| `business_email` (canonical)              | user `email`                           | string                                     |
| `phone` / `whatsapp_number` (legacy)      | normalized mobile                      | E.164 `27XXXXXXXXX`                        |
| `business_phone` (canonical, storage)     | normalized mobile                      | E.164 `27XXXXXXXXX`                        |
| `business_phone_display` (canonical, UI)  | `formatSAPhoneDisplay(phone)`          | `083 675 4796`                             |
| `created_by_uid` (C63)                    | user `uid`                             | string                                     |
| `status` (C63)                            | user lifecycle status                  | `"ACTIVE" \| "PENDING_EMAIL_VERIFICATION"` |
| `owner_uid` (legacy)                      | `businessId` (artifact)                | string                                     |
