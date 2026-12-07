## C79 — Primary Contact Channel Promotion in Quick Add Builder

### Date

2026-09-01

### Incident

After Task 2 introduced `resolvedEmail` / `resolvedPhone` in `buildQuickAddPayload()`, the **preWriteRecord** block (the evaluator input) correctly populated `client_email` + `client_phone` from the resolved values. However, the **firestorePayload** block (the actual Firestore write) was still using the raw `email` / `phone` input — bypassing the channel promotion logic.

Concrete failure case observed: operator types phone `0836754796` as primary + email `colin@test60.co.za` as secondary. The dialog's `routePrimaryContact()` classifier deposits:
- `phone = "0836754796"`
- `email = ""`
- `secondary_contact = "colin@test60.co.za"`

Pre-fix persistence:
```
client_phone: "0836754796"        ✅ correct (raw phone was populated)
client_email: ""                   ❌ BUG — should promote secondary email
client_secondary_contact: "colin@test60.co.za"
```

The CRM Client Wizard reads `client_email` / `client_phone` directly (ignoring `client_secondary_contact`), so the email field rendered empty even though the operator had provided it.

### Root Cause

Task 2 (buildQuickAddPayload extraction) implemented the dual-slot routing correctly in `preWriteRecord` but did NOT mirror the resolved values in `firestorePayload`. The two records diverged — `preWriteRecord` had both contact slots populated (correct evaluator classification), but `firestorePayload` had only the raw primary slot (incorrect persistence).

This is a classic **derived-vs-persisted drift** pattern: the derivation logic existed in one branch but was not propagated to its sibling branch. The Task 2 brief explicitly listed the 9 canonical fields as persistence targets but did not include "use resolved values" as a separate invariant.

### The Law

When a builder constructs BOTH a derived record (evaluator input) AND a persisted record (Firestore write), the channel-promotion / resolution logic MUST apply to BOTH records — they MUST be derived from the same canonical source. Persistence MUST NOT use raw input while the evaluator uses resolved values; this creates a read-after-write inconsistency where the evaluator classifies the record as COMPLETE but the on-disk snapshot stores LEAD.

### The Fix

Mirrored the `resolvedEmail` / `resolvedPhone` resolution into the `firestorePayload` block at [`client-management.helpers.ts:268-269`](src/lib/clients/actions/client-management.helpers.ts:268):

```typescript
// Before (Task 2)
client_email: email || "",
client_phone: phone || "",

// After (C79)
client_email: resolvedEmail || email || "",
client_phone: resolvedPhone || phone || "",
```

`client_secondary_contact: secondaryContact || ""` preserved unchanged — the secondary slot retains the raw value for backward-compat reads.

### Concrete Behavioural Guarantee

When operator types phone `0836754796` as primary + email `colin@test60.co.za` as secondary, the persisted document now contains:

```
client_phone: "0836754796"
client_email: "colin@test60.co.za"
client_secondary_contact: "colin@test60.co.za"
```

The CRM Client Wizard now renders both contact channels directly on load.

### Files Affected

- `src/lib/clients/actions/client-management.helpers.ts` — channel promotion mirrored in firestorePayload (L268-269)
- `.cline/lessons/00-master-index.md` — added C79 row to the Code domain
- `examples/invoice-manager-reference/lessons/vault/C79-primary-contact-channel-promotion.md` — this file

### Diagnostic Gate Results

| Check | Result |
|---|---|
| `npx tsc -p ./tsconfig.json` | ✅ Exit 0 — zero errors |
| `npx eslint client-management.helpers.ts --fix` | ✅ Exit 0 — zero warnings |
| `git grep` for resolvedEmail + resolvedPhone | ✅ Both referenced in preWriteRecord (L227-228) AND firestorePayload (L268-269) |
| `tsc-output.txt` cleanup | ✅ Removed |
| `client-management.helpers.ts` line count | ✅ 301 lines (≤350 ceiling) |
| Lesson C79 in master index | ✅ Row + vault file created |

### Lessons Crystallised

1. **Derived-vs-persisted drift** is a load-bearing defect pattern — when one branch of a builder uses resolved/canonical values, the sibling branch MUST also.
2. **Cross-branch consistency checks** should be added to any future builder extraction (a sibling helper that asserts `preWriteRecord.crm_complete === firestorePayload.crm_complete` at runtime, etc.).
3. **Brief-driven audits** should explicitly enumerate "consistency invariants" alongside field-presence invariants.
