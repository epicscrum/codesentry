# C71 — v8.0.2 — Delivery Note Partial Suffix (-P#) Type-System Split: boolean → number

## Domain

**Code AI / Type Contract Evolution** — Document-number sorter + delivery-note server action.

## Date

2026-08-30

## Incident

EPIC-DATA-004 required delivery notes to carry a `-P#` partial-delivery index (e.g. `DN-2026-08-012-P1`, `-P2`, `-P3`) when created as PARTIAL against a parent invoice. The pre-existing [`document-number-sorter.ts`](src/lib/utils/document-number-sorter.ts:101) declared `ParsedDocumentNumber.partial: boolean` and the parser looked for an exact `-P` token. Two problems:

1. **Type-system split:** the boolean field could not capture the partial INDEX (1, 2, 3, …) needed for ascending ordering of multiple partials.
2. **NaN-safe comparator:** switching the comparator from `left.partial ? 1 : -1` to `left.partial - right.partial` (numeric) is required for `P1 < P2 < P3` ordering; a boolean comparator can only distinguish two states.

## Root Cause

The original EPIC-TABLE-001 Part 1 parser treated `-P` as a single flag (one canonical partial delivery per base), not as a 1-based counter. The EPIC-DATA-004 mandate requires up to N partials per base, which demands a numeric representation. Three coordinated edits were required to keep the system consistent:

1. [`src/lib/utils/document-number-sorter.ts`](src/lib/utils/document-number-sorter.ts:101) — `partial: boolean` → `partial: number` (interface).
2. [`src/lib/utils/document-number-sorter.ts`](src/lib/utils/document-number-sorter.ts:207) — parser logic: extract `-P#` digit index instead of `-P` token match.
3. [`src/lib/utils/document-number-sorter.ts`](src/lib/utils/document-number-sorter.ts:268) — comparator: `left.partial - right.partial` (numeric subtract).

## The Law (1-Sentence Imperative)

**A document-number suffix that represents a COUNTER (e.g. partial index `-P#`, revision `-R#`) MUST be parsed as a `number`, not a `boolean`; the comparator MUST use numeric subtraction so the counter values sort ascending within the same base number; any "is-present" check on such suffixes must use `> 0`, not `=== true`.**

## The Fix

### Interface (boolean → number)

```diff
 export interface ParsedDocumentNumber {
   year: number;
   month: number;
   sequence: number;
   revision: number;
-  partial: boolean;
+  partial: number;
 }
```

### Parser (extract digit index)

```diff
-let partial = false;
+let partial = 0;
 for (let i = 2; i < afterParts.length; i += 1) {
-  if (afterParts[i] === "P") {
-    partial = true;
+  const seg = afterParts[i] ?? "";
+  if (seg.startsWith("P")) {
+    const parsedPartial = parseInt(seg.slice(1), 10);
+    if (Number.isFinite(parsedPartial) && parsedPartial > 0) {
+      partial = parsedPartial;
+    }
     break;
   }
 }
```

### Comparator (numeric subtract)

```diff
-if (left.partial !== right.partial) {
-  return left.partial ? 1 : -1;
-}
+if (left.partial !== right.partial) {
+  return left.partial - right.partial;
+}
```

### Action side (suffix generation)

[`src/lib/actions/delivery-note-actions.ts`](src/lib/actions/delivery-note-actions.ts:194) queries existing PARTIAL delivery notes for the same `invoice_id` (via the [`countPartialDeliveriesForInvoice()`](src/lib/actions/delivery-note-actions.helpers.ts:270) helper, which honours the 350-line gravity ceiling), computes `partialIndex = priorPartialCount + 1`, and calls [`appendPartialSuffix(base, partialIndex)`](src/lib/actions/delivery-note-actions.helpers.ts:232) which produces `DN-2026-08-012-P1`, `-P2`, `-P3`.

## Files Affected

- [`src/lib/utils/document-number-sorter.ts`](src/lib/utils/document-number-sorter.ts:101) — interface, parser, comparator updated.
- [`src/lib/actions/delivery-note-actions.helpers.ts`](src/lib/actions/delivery-note-actions.helpers.ts:175) — `parsePartialSuffix`, `extractBaseDeliveryNoteNumber`, `appendPartialSuffix`, `countPartialDeliveriesForInvoice` helpers added.
- [`src/lib/actions/delivery-note-actions.ts`](src/lib/actions/delivery-note-actions.ts:96) — partial-count query + suffix application in `createDeliveryNoteFromInvoice`.

## Companion Diagnostics

- `npx eslint src/lib/actions/delivery-note-actions.ts --fix` → 0 errors.
- `npx eslint src/lib/actions/delivery-note-actions.helpers.ts --fix` → 0 errors.
- `npx eslint src/lib/utils/document-number-sorter.ts --fix` → 0 errors.
- `npx tsc -p ./tsconfig.json` → 0 errors.
