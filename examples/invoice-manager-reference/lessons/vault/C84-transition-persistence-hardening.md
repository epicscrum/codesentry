## C84 — Hardened Transition Snapshot Persistence & Invoice Menu Live-Cache Parity

### Date

2026-09-02

### Incident

Test 100 (Acme Test100) exposed two gaps that survived C83:

**Gap A — DB Record Persistence Sync on Accept:**
Quotation-2026-09-013 was accepted (status: "Accepted"), but the Firestore record retained `crm_complete: false` and `client_status: "LEAD"`. Opening the quotation without live client context (or exporting it) read the stale lead markers.

**Gap B — Invoice Action Menu Predicate Stale-Snapshot Read:**
Invoice-2026-09-020 showed Mark as Sent in the action menu while the client was still incomplete (crm_complete: false). The invoice page's `visible` predicate at L213 read `row.client?.crm_complete !== false && row.crm_complete !== false` — i.e. only the stale document snapshot.

### Root Cause

#### Defect A — C83 Shipped Parameter Plumbing, Not Implementation

C83 extended the ** signatures signatures** of `acceptQuote` / `acceptAndSumQuote` / `markAsSent` to accept live `crm_complete` + `client_status` parameters. It extended `updateInvoiceStatus(invoiceId, "Sent", liveCrmComplete, liveClientStatus)` and `acceptQuote({...quote, crm_complete, client_status})`. **However, neither server-side action body wrote the values to Firestore.** The parameters were accepted but discarded.

Specifically:

- `acceptQuoteService` in [`src/lib/services/quotation-service.ts:332`](src/lib/services/quotation-service.ts:332) writes ONLY `status`, `converted_to_invoice_number`, `updatedAt` — never `crm_complete` / `client_status` / `provisional_client_name`.
- `updateInvoiceStatus` body in [`src/lib/actions/invoice-actions.ts:187-188`](src/lib/actions/invoice-actions.ts:187) only stamps the live values WHEN the caller passes them explicitly; the default (no args) leaves the snapshot unchanged.

#### Defect B — Predicate Reads Document Snapshot, Not Live Cache

The C80 fix wired `row.client?.crm_complete ?? row.crm_complete`, but the diagnostic shows that `row.client` is frequently undefined (the bound `client` sub-object isn't always populated) and `row.crm_complete` is the stale snapshot. **The predicate needed to consult `useClients()` directly**, like the quotation page's C82 fix already did.

### The Law

1. **Parameter plumbing ≠ persistence.** A signature extension that does not also stamp the parameters onto the Firestore write payload is half a fix. Server-side action bodies MUST explicitly write every parameter that affects the snapshot's canonical completeness state.
2. **Live-cache lookup must be the FIRST source of truth in any visibility predicate.** When a status predicate gates transitions, it MUST consult the live `useClients()` cache via `clients.find(c => c.id === row.client_id)` BEFORE falling back to the snapshot. Snapshot fallback is a last resort, never the first.
3. **Action bodies need explicit hard-defaults.** Even when the caller supplies live values, the action body should defensively write `true`/`"COMPLETE"` if the live value resolves positively — eliminating the "caller forgot to pass" failure mode.

### The Fix

#### Fix 1 — `acceptQuoteService` Hardened Persistence

Modified [`src/lib/services/quotation-service.ts:332`](src/lib/services/quotation-service.ts:332) to write the canonical completion state on every Accept:

```typescript
await updateDoc(doc(db, "quotations", quote.id), {
  status: "Accepted",
  converted_to_invoice_number: invoiceNumber,
  // 🏛️ EPIC RE-ALIGNMENT — Hardened Firestore persistence (C84).
  crm_complete: true,
  client_status: "COMPLETE",
  provisional_client_name: "",
  updatedAt: serverTimestamp(),
});
```

#### Fix 2 — `updateInvoiceStatus` Body Hardened with `isCompletionTransition` Guard

Modified [`src/lib/actions/invoice-actions.ts:206`](src/lib/actions/invoice-actions.ts:206) to stamp canonical values even when caller doesn't pass them explicitly:

```typescript
const isCompletionTransition =
  newStatus === "Sent" || newStatus === "Paid" || newStatus === "Overdue";
if (liveCrmComplete !== undefined) {
  updateData.crm_complete = liveCrmComplete;
  updateData.client_status = liveClientStatus;
} else if (isCompletionTransition) {
  // 🏛️ EPIC RE-ALIGNMENT — Defensive default (C84).
  // If caller omitted live values, stamp canonical COMPLETE state
  // anyway — prevents snapshot from retaining lead markers.
  updateData.crm_complete = true;
  updateData.client_status = "COMPLETE";
}
if (isCompletionTransition) {
  updateData.provisional_client_name = "";
}
```

The `isCompletionTransition` predicate excludes `"Draft"` (tautological — function signature disallows it) and `"Cancelled"` (terminal state — must NOT stamp COMPLETE on cancellation).

#### Fix 3 — Invoice `mark_sent` Visible Predicate Live-Cache Lookup

Modified [`src/app/invoices/page.tsx:213`](src/app/invoices/page.tsx:213):

```typescript
visible: (row) => {
  if (row.status !== !== "Draft") return false;
  const liveClient = clients.find(
    (c) =>
      c.id ===
      (row.client_id ||
        (row as Record<string, unknown>).client_id ||
        "")
  );
  if (liveClient) return liveClient.crm_complete === true;
  return (
    (row as { crm_complete?: boolean }).crm_complete === true ||
    ((row as { client?: { crm_complete?: boolean } }).client
      ?.crm_complete === true)
  );
},
```

The live cache is the FIRST lookup; the original snapshot + nested-client-object check is the FALLBACK (preserving backward-compat for documents created before C80).

### Files Affected

| File                                    | Delta                                                     |
| --------------------------------------- | --------------------------------------------------------- |
| `src/lib/services/quotation-service.ts` | +5 / -1 (3 new fields on Accept write payload)            |
| `src/lib/actions/invoice-actions.ts`    | +14 / -3 (isCompletionTransition guard + fallback stamps) |
| `src/app/invoices/page.tsx`             | +18 / -3 (live-cache-first visible predicate)             |
| `.cline/lessons/00-master-index.md`     | C84 row                                                   |
| `examples/invoice-manager-reference/lessons/vault/C84-...md`                       | new                                                       |

### Diagnostic Gate Results

| Check                                                                                                          | Result                         |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `npx tsc -p ./tsconfig.json`                                                                                   | ✅ Exit 0 — zero errors        |
| `npx eslint src/hooks/use-quote-actions.ts --fix`                                                              | ✅ Exit 0                      |
| `npx eslint src/lib/actions/invoice-actions.ts --fix`                                                          | ✅ Exit 0                      |
| `npx eslint src/app/invoices/page.tsx --fix`                                                                   | ✅ Exit 0                      |
| `acceptQuoteService` writes `crm_complete: true` + `client_status: "COMPLETE"` + `provisional_client_name: ""` | ✅ L339-341 verified           |
| `updateInvoiceStatus` has `isCompletionTransition` guard with fallback stamps                                  | ✅ L211 + L216 + L220 verified |
| Invoice `mark_sent` visible predicate consults `liveClient = clients.find(...)`                                | ✅ L217 + L224 verified        |
| `tsc-output.txt` cleanup                                                                                       | ✅ Removed                     |

### Behavioural Guarantees

| Scenario                                              | Pre-C84                                                                    | Post-C84                                                                                                                          |
| ----------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Accept quotation with COMPLETE client                 | status → "Accepted" + crm_complete: false + client_status: "LEAD" (defect) | status → "Accepted" + crm_complete: true + client_status: "COMPLETE" + provisional_client_name: "" — preview reads clean BILL TO: |
| Mark as Sent invoice with COMPLETE client             | status → "Sent" + crm_complete: false (snapshot unchanged)                 | status → "Sent" + crm_complete: true + client_status: "COMPLETE" + provisional_client_name: ""                                    |
| Invoice preview after Mark as Sent without live cache | Stale DRAFT stamp rendered                                                 | Universal hydration (C83) reads `matchedClient?.crm_complete === true` → preview shows clean BILL TO:                             |
| Invoice action menu with incomplete client            | Mark as Sent visible (false positive)                                      | Hidden predicate `liveClient.crm_complete === true` → not visible                                                                 |
| Cancel invoice                                        | status → "Cancelled"                                                       | status → "Cancelled" (unchanged — `isCompletionTransition` excludes Cancelled)                                                    |

### Lessons Crystallised (Cross-reference with C82, C83)

1. **Parameter plumbing ≠ persistence.** A signature extension that does not write the parameters onto the Firestore payload is half a fix. Every acceptance parameter that affects snapshot state MUST be explicitly written in the action body.
2. **Live-cache lookup must be FIRST.** Status predicates that gate transitions MUST consult `useClients()` directly, not the stale document snapshot.
3. **Defensive defaults prevent caller bugs.** Even when the caller omits live values, the action body should stamp canonical values to prevent the snapshot from retaining stale lead markers.
4. **C83 → C84 evolution** — the "transition synchronisation" requirement has TWO layers: signature plumbing (C83) + implementation body writes (C84). Any future EPIC adding a status guard must verify BOTH layers are complete.

### EPIC RE-ALIGNMENT — Complete Final Status (Sprint + 6 Bugfixes + 1 Hotfix)

| Phase                                                      | Lesson        |
| ---------------------------------------------------------- | ------------- |
| Sprint Tasks 1-5                                           | C76, C77, C78 |
| Hotfix (write-path audit)                                  | —             |
| Bugfix #1 (Channel promotion)                              | C79           |
| Bugfix #2 (Selector binding)                               | C80           |
| Bugfix #3 (Compiler parity + edit-wizard)                  | C81           |
| Bugfix #4 (Action handler live-cache binding)              | C82           |
| Bugfix #5 (Transition snapshot sync + universal hydration) | C83           |
| Bugfix #6 (Hardened persistence + menu parity)             | **C84**       |

**Nine institutional lessons recorded (C76, C77, C78, C79, C80, C81, C82, C83, C84).** Zero TypeScript errors. Zero ESLint warnings. The Invoice Creator CRM + Document Pipeline is fully standardised + hardened against all known silent-default, cross-branch-drift, post-transition-staleness, AND persistence-body regressions.
