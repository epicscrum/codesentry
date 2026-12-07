## C63 — `businesses/{id}` Lead + User Inheritance (Canonical Creator Pointer)

### Date

2026-08-24

### Incident

- `buildBusinessDoc` at [`src/lib/actions/registration.helpers.ts:199`](src/lib/actions/registration.helpers.ts:199) populated the business doc with the user's input but did NOT capture the lead's `company_name` (it did, but only as a fallback inside the `company_name` chain — never the `name` / `business_name` fields), did NOT carry the user's `uid` as a creator pointer, and did NOT mirror the user's lifecycle status.
- The legacy `owner_uid` field accidentally stored the business's own `businessId` (an artifact of the historical `businesses/{businessId}` collection-as-account pattern), not the user's `uid`. New code reading `owner_uid` for owner attribution would silently misattribute the business.

### Root Cause

Two drift patterns stacked on the builder:

1. **Lead inheritance was partial.** The lead's `company_name` only fed the `company_name` field via fallback; the canonical `name` + `business_name` fields kept the user's input verbatim. Admin-issued invitations lost the pre-approved company identity whenever the user supplied a different name.
2. **No canonical creator pointer.** The user doc carries the `business_id`, but the business doc carried no symmetric `created_by_uid` or mirrored `status`. Cross-collection joins had to round-trip through the user doc.

### The Law

- `buildBusinessDoc` MUST capture the full lead + user inheritance chain on the `businesses/{id}` doc: lead's `company_name` wins for `name` / `business_name` / `company_name`, user's `full_name` for `contact_person`, user's `email`, normalized mobile for `phone` + `whatsapp_number`.
- The business doc MUST carry the creator's `uid` as `created_by_uid` AND mirror the creator's lifecycle status as `status`.
- The legacy `owner_uid` field is retained for backward compatibility BUT MUST NOT be relied on for owner attribution — it historically held the business's own id. New code reads `created_by_uid`.

### The Fix

In [`src/lib/actions/registration.helpers.ts`](src/lib/actions/registration.helpers.ts:1):

1. Extended `RegistrationBusinessFieldsInput` with `createdByUid: string` and `status: "ACTIVE" | "PENDING_EMAIL_VERIFICATION"`.
2. Extended `BuiltBusinessDoc` with the same two fields.
3. Refactored `buildBusinessDoc` so the resolved company name is computed once (lead wins, then user input, then fallback) and stamped into `name`, `business_name`, AND `company_name`. Added `created_by_uid` and `status` to the returned doc.
4. Threaded `createdByUid: input.uid` and `status: input.status` through `persistRegistrationDocs` so the call site doesn't need to know about new fields.

### Files Affected

- `src/lib/actions/registration.helpers.ts`
- `examples/invoice-manager-reference/lessons/vault/C63-business-doc-lead-and-user-inheritance.md` (this file)

### Diagnostics

- `npx eslint "src/lib/actions/registration.helpers.ts" --fix` → exit 0.
- `npx tsc -p tsconfig.json --noEmit` → exit 0.

### Backward Compatibility

- Existing `businesses/{id}` docs are untouched. New docs include the additional fields; legacy readers ignore them.
- The legacy `owner_uid` field is preserved (still holds `businessId`) for any read path that depends on it.
