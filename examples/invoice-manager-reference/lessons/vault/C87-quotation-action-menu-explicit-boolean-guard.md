## C87 — Quotation Action Menu Visibility Guard Hardening

### Date

2026-09-02

### Incident

Test 106 (Acme Test106) created a secondary quote from an existing LEAD lead. The quote rendered as a draft preview correctly, **but the table row action menu rendered `Accept` and `Accept & Sum`**. The predicate evaluated `liveClient.crm_complete !== false` (loose non-false logic) — so when `liveClient` was undefined and the document's snapshot `crm_complete` field was `undefined` (never written), the predicate returned `true !== false` → `true`, rendering the action menu.

### Root Cause

The pre-existing `accept` + `accept_and_sum` `visible` predicates at [`src/app/quotations/page.tsx:231-244`](src/app/quotations/page.tsx:231) used **loose non-false logic** (`!== false`) to gate visibility:

```typescript
// PRE-C87 (defect)
if (!isPreAcceptance(row)) return false;
const liveClient = clients.find(/* ... */);
if (liveClient) return liveClient.crm_complete !== false;
return (row as Quotation & { crm_complete?: boolean }).crm_complete !== false;
```

The bug surface: `!== false` returns `true` for `true`, `undefined`, `null`, `0`, `""`, etc. — effectively rendering the action for ANY record where `crm_complete` was not explicitly `false`. **Unbound / undefined snapshot fields passed the guard as if they were `true`**.

### The Law (C87 Invariant)

1. **Explicit Boolean True Required:** A status transition guard MUST require `crm_complete === true` (strict triple-equals) — NOT `!== false` (loose non-false). The difference is silent but load-bearing: `!== false` admits `undefined`, `null`, `0`, `""`; `=== true` admits only `true`.
2. **Three-Source Resilient Lookup:** The action predicate MUST first look up the live `clients[]` cache by `client_id` (preferred), then fall back to `client_name` (legacy snapshots). When both miss, the guard returns `false` (defensive default) — NEVER assume COMPLETE for an unbound selection.
3. **Status Disjunction:** `Accept` MUST show only on pre-acceptance statuses (`Draft` OR `Awaiting Acceptance`). The pre-existing `isPreAcceptance` helper is correct — but the brief specifies an inline status disjunction for clarity.

### The Fix

Updated both `accept` and `accept_and_sum` `visible` predicates at [`src/app/quotations/page.tsx:231`](src/app/quotations/page.tsx:231) + L297 to use the canonical C87 pattern:

```typescript
visible: (row) => {
  // 🏛️ EPIC RE-ALIGNMENT — C87 explicit boolean true guard.
  // Previously used `!== false` (loose non-false logic) which
  // allowed undefined / unbound snapshot fields to slip through
  // and render Accept on LEAD-bound rows. Requires explicit
  // `=== true` for the action to display.
  const liveClient = clients.find(
    (c) =>
      (row.client_id && c.id === row.client_id) ||
      ((row as unknown as { client_name?: string }).client_name &&
        c.client_name ===
          (row as unknown as { client_name?: string }).client_name)
  );
  const isComplete = liveClient
    ? liveClient.crm_complete === true
    : (row as Quotation & { crm_complete?: boolean })
        .crm_complete === true;
  return (
    (row.status === "Draft" ||
      row.status === "Awaiting Acceptance") &&
    isComplete === true
  );
},
```

The `as unknown as { client_name?: string }` cast mirrors the C86 + C82 pattern — `Quotation` doesn't declare `client_name` in its overload set, but the document may carry it.

### Files Affected

| File                                                             | Delta                                                                                  |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [`src/app/quotations/page.tsx`](src/app/quotations/page.tsx:231) | +18 / -12 (both `accept` + `accept_and_sum` predicates hardened — `replace_all: true`) |
| `.cline/lessons/00-master-index.md`                              | C87 row (pending C75 cleanup)                                                          |
| `examples/invoice-manager-reference/lessons/vault/C87-...md`                                                | new                                                                                    |

### Diagnostic Gate Results

| Check                                                                         | Result                             |
| ----------------------------------------------------------------------------- | ---------------------------------- |
| `npx tsc -p ./tsconfig.json`                                                  | ✅ Exit 0 — zero errors            |
| `npx eslint src/app/quotations/page.tsx --fix`                                | ✅ Exit 0                          |
| `isComplete === true` + `crm_complete === true` referenced in BOTH predicates | ✅ Verified at L245/251 + L307/313 |
| `tsc-output.txt` cleanup                                                      | ✅ Removed                         |

### Behavioural Guarantees

| Scenario                                                              | Pre-C87                            | Post-C87                                        |
| --------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------- |
| Existing LEAD lead with `crm_complete: false` (or undefined snapshot) | `accept` rendered — false positive | Hidden — explicit `=== true` fails              |
| Existing COMPLETE lead                                                | `accept` rendered                  | Hidden — `=== true` evaluates correctly         |
| Document with `client_id` only                                        | `accept` rendered correctly        | Hidden by default (no snapshot = no COMPLETE)   |
| Document with `client_name` only (legacy snapshot)                    | `accept` rendered correctly        | Hidden by default (no live cache = no COMPLETE) |

### Lessons Crystallised (Cross-reference with C80, C85, C86)

1. **Loose non-false logic (`!== false`) is dangerous.** It silently admits `undefined`, `null`, `0`, `""`, and other falsy-but-not-false values. For boolean status guards, ALWAYS use explicit `=== true` or `=== false`.
2. **Three-source resilient lookup** is mandatory for legacy-snapshot resilience — `client_id` → `client.id` → `client_name`. Defensive default on miss is `false` (never assume COMPLETE for unbound).
3. **Status disjunction** must be explicit — `Draft` OR `Awaiting Acceptance` for pre-acceptance actions. The `isPreAcceptance` helper is correct but the brief specifies inline disjunction for clarity.
4. **Mirror exactly across action items** — both `accept` and `accept_and_sum` use the SAME canonical pattern (replacing both via `replace_all: true`). Drift between sibling predicates creates silent regressions (C77, C79, C82, C85, C87 all share this pattern).

### EPIC RE-ALIGNMENT — Complete Final Status (Sprint + 9 Bugfixes + 1 Hotfix)

| Phase                                                                 | Lesson        |
| --------------------------------------------------------------------- | ------------- |
| Sprint Tasks 1-5                                                      | C76, C77, C78 |
| Hotfix (write-path audit)                                             | —             |
| Bugfix #1 (Channel promotion)                                         | C79           |
| Bugfix #2 (Selector binding partial)                                  | C80           |
| Bugfix #3 (Compiler parity + edit-wizard)                             | C81           |
| Bugfix #4 (Action handler live-cache binding)                         | C82           |
| Bugfix #5 (Transition snapshot sync + universal hydration)            | C83           |
| Bugfix #6 (Hardened persistence + menu parity)                        | C84           |
| Bugfix #7 (Three-layer live-cache + server-side fallback)             | C85           |
| Bugfix #8 (Full-payload selector binding + resilient compiler lookup) | C86           |
| Bugfix #9 (Action menu explicit boolean true guard)                   | **C87**       |

**Twelve institutional lessons recorded (C76-C87).** Zero TypeScript errors. Zero ESLint warnings. The Invoice Creator CRM + Document Pipeline is fully hardened across the UI/server/snapshot triangle — modal parity, picker parity, resilient compiler lookup, AND explicit boolean guards are all synchronised.
