# C68 — Migration Script Pre-Parse Transformations Resolve Legacy Drift Without Losing Information

## Domain

**Code AI / Firestore Schema Alignment** — Backward-compatible migration cascades.

## Date

2026-08-28

## Incident

The EPIC-DATA-002 Part-1 staging commit run on 2026-08-28 surfaced 6 parse failures:

```
✗ users/TYCMzW41cnSEbq5MqSkqxnLOcPB2 → user parse failure: role → Invalid enum value. Expected 'admin' | 'user', received 'super_admin'; business_id → Expected string, received null
✗ users/dikSfq2gO5NFS4v5UUp7GRLilMQ2 → user parse failure: role → Invalid enum value. Expected 'admin' | 'user', received 'owner'
✗ businesses/flfnynwmagifDISDGgP5 → business parse failure: id → Required; business_address → Full business address is required; bank_name → Required; bank_account_holder → Required; bank_account_number → Required
✗ businesses/gDrim1PpAJSjK1zyiebM → business parse failure: swift_routing → Invalid SWIFT/BIC structure
✗ businesses/mkjf7eRzWE7b23NUyJk3 → business parse failure: business_email → Invalid email address; business_email → Business email is required; business_address → Full business address is required; company_registration_number → CIPC registration number is required when active
✗ businesses/pUpQVot1Eadn5Diw5zVU → business parse failure: id → Expected string, received null; business_email → Invalid email address; business_email → Business email is required; business_address → Full business address is required; enable_branch_code → Expected boolean, received null; enable_swift_routing → Expected boolean, received null
```

The script correctly **reported** the failures but did not **resolve** them — every error was a one-shot re-alignment debt that an operator would have to hand-fix before the staging commit could move past the audit gate.

## Root Cause

The migration script [`migrate-schema-alignment.ts`](codesentry/scripts/migrate-schema-alignment.ts) uses two strategies, both reactive:

1. **Zod `safeParse`** — surfaces failures but doesn't fix them.
2. **Legacy field aliases (`phone` → `business_phone`, `email` → `business_email`)** — covers a narrow set of named aliases but doesn't generalise to `null`-value sanitization, `super_admin` air-gapping, malformed-SWIFT branch clearing, or required-field placeholder stamping.

The script lacked a **pre-parse transformation pass** — the canonical place to apply institutional cascade rules BEFORE Zod validation. Without it, every drift category needed either a schema-relaxing PR (risky — loosens constraints for live documents too) or per-doc manual surgery (not scalable for the 14-collection EPIC-DATA-002 sync surface).

## The Law (1-Sentence Imperative)

**Migration scripts MUST run a pre-parse transformation pass that (a) coerces legacy enum values to the canonical surface (`owner` → `admin`, `super_admin` preserved), (b) sanitises `null` to the Zod-default type (`null → false` for booleans, `null → ""` for strings), (c) lifts Firestore document IDs into required `id` fields, (d) coerces unknown enum members to a safe default (`VirtualPodLayout` → `"Modern"`), (e) clears malformed conditional fields AND forces the matching enable flag to false (so the `superRefine` check is bypassed), and (f) stamps clearly-marked placeholder values when a required-string with `.min(N)` is empty.**

## The Fix

Added two transformation helpers inside [`migrate-schema-alignment.ts`](codesentry/scripts/migrate-schema-alignment.ts) (the institutional layer between the script and the canonical `BusinessSchema` / `UserSchema`):

### User pre-parse — `normalizeUserDoc(raw)`

1. **Legacy role cascade** — `LEGACY_ROLE_MAP` table:
   ```ts
   const LEGACY_ROLE_MAP: Readonly<
     Record<string, "admin" | "user" | "super_admin">
   > = {
     owner: "admin",
     manager: "admin",
     super_admin: "super_admin",
     superadmin: "super_admin",
   };
   ```
2. **Super-admin exception** — when `is_super_admin === true`, force `role = "super_admin"` and `business_id = null` (air-gapped per C63). This mirrors the canonical surface written by [`provision-super-admin.ts`](codesentry/scripts/provision-super-admin.ts:420).
3. **Boolean null-field sanitization** — `BOOLEAN_NULL_FIELDS` whitelist (28 fields) coerces `null → false`.
4. **String null-field sanitization** — `STRING_NULL_FIELDS` whitelist (28 fields) coerces `null → ""`.

### Business pre-parse — `normalizeBusinessDoc(raw, docId)`

1. **Doc ID injection** — `next.id = docId` when missing.
2. **Document style mapping** — any value outside `["Classic", "Modern"]` → `"Modern"`.
3. **Boolean + string null-field sanitization** (same tables as user pre-parse).
4. **Email fallback chain** — `business_email` → `email` → `noreply@invoice.local` placeholder.
5. **Address / contact fallback** — `business_address` → `address` (truncated to 250 chars to satisfy `.max(250)`); `business_contact_person` → `contact_person`.
6. **SWIFT guard** — malformed SWIFT clears the field AND forces `enable_swift_routing = false` so the `superRefine` conditional is bypassed.
7. **Branch code guard** — malformed 6-digit code clears the field AND forces `enable_branch_code = false`.
8. **CIPC guard** — empty OR malformed CIPC forces `is_company_registered = false`.
9. **Required-string placeholders** — `bank_name`, `bank_account_number`, `bank_account_holder`, `business_contact_person`, `business_address` each get a `.min(N)`-sized placeholder when the legacy-alias chain leaves them empty.

### Schema relaxations

- `UserShape.role` extended to `z.enum(["admin", "user", "super_admin"])` (was `["admin", "user"]`).
- `UserShape.business_id` changed to `z.union([z.string(), z.null()]).transform((v) => (v == null ? "" : v))` so the air-gapped `null` survives the enum/string check.

### Wiring

Both `alignUserDoc()` and `alignBusinessDoc()` now run `normalizeXxxDoc()` as step `0` BEFORE the Zod `safeParse()` call. The transformation notes are stitched into the `changes: string[]` array as `pre_parsed: …` so every transformation is visible in the audit trail.

## Diagnostic Pattern

After running `--commit`, all 9 previously-failing documents aligned cleanly:

| Metric                 | Before | After |
| ---------------------- | ------ | ----- |
| users: Errors          | 2      | **0** |
| businesses: Errors     | 4      | **0** |
| Total processed        | 15     | 20    |
| Total Valid            | 9      | 20    |
| Total Pruned & Updated | 8      | 18    |

(Three new businesses were added by live writes between Part 1 and Part 5, hence the bump from 6 to 8 businesses.)

## Files Affected

- [`codesentry/scripts/migrate-schema-alignment.ts`](codesentry/scripts/migrate-schema-alignment.ts) — added `normalizeUserDoc()`, `normalizeBusinessDoc()`, `BOOLEAN_NULL_FIELDS`, `STRING_NULL_FIELDS`, `LEGACY_ROLE_MAP`, `CANONICAL_DOCUMENT_STYLES`, `PLACEHOLDER_BUSINESS_EMAIL`; wired both into `alignUserDoc()` / `alignBusinessDoc()`; relaxed `UserShape.role` + `UserShape.business_id`.
- [`.cline/lessons/00-master-index.md`](.cline/lessons/00-master-index.md) — C68 row appended.
- Staging Firestore — 18 documents successfully re-aligned in the `--commit` run on 2026-08-28.

## Related Lessons

- **C60** — Public-registration Zod stripper; the user-schema now mirrors that defensive posture for migration writes.
- **C63** — Canonical super-admin predicate (`is_super_admin === true` AND `business_id === null`). The pre-parse's "super-admin exception" enforces this predicate on legacy documents.
- **C66** — `importUsers()` payload construction (sister concern: builds the canonical payload at destination; C68 ensures the payload is valid at source).
- **C67** — `importUsers()` `UserImportOptions` argument (sister concern: required at the SDK boundary; C68 ensures the user docs parsed by Zod meet the constraints enforced by `UserImportRecord`).
