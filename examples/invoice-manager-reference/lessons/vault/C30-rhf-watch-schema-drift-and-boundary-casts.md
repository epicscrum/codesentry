# C30 — RHF watch() Schema Drift & Boundary Casts for Cross-Generic Bridging

**Date:** 2026-08-17

## Incident

The Group A/B/C/D TypeScript Remediation Sweep (feat-codesentry-v-1) began with 28 `tsc`
errors across 13 files. The most instructive failure cluster:

- `watch("label_overrides")` → `TS2769: No overload matches this call.` — and the
  _return value_ then collapsed to `readonly unknown[]`, which cascaded into
  `TS2339: Property 'instructions' does not exist on type 'readonly unknown[]'` and
  `TS7015: Element implicitly has an 'any' type` at every downstream access.
- `name="instructions"` on `<FormField>` → `TS2322` because `"instructions"` is **not**
  a key of the `z.infer` form type used in `useFormContext<T>()` (the form types are
  deliberately narrower than the extended `CombinedQuotationFormSchema`).
- `activeStepConfig as Record<string, unknown>` → `TS2352` because `StepContract` does
  not "sufficiently overlap" with an index-signature record.

## Root Cause

1. React Hook Form's `watch()` overloads resolve strictly against the generic
   `FieldPath<T>` of `useFormContext<T>()`. When a field name extends the base schema
   (e.g. `"label_overrides"`, `"instructions"`), every overload fails — TS2769 — and the
   inferred return type degrades to `readonly unknown[]`, poisoning all downstream reads.
2. The codebase has **two parallel type surfaces**: canonical `z.infer` types in
   [`document-types.ts`](src/lib/data/document-types.ts) (with 3-generic `UseFormReturn` and
   `date: Timestamp`) and legacy/sibling interfaces. Any single-member cast is defeated by
   the object's other members — the cast must happen at the **whole-object boundary**.
3. `as unknown as` is the only legal bridge when the compiler's "sufficient overlap"
   heuristic rejects a direct `as` (TS2352).

## The Law

- **Never** index an RHF `watch()` result with a non-base-schema key without asserting the
  field name at the call site: `watch("label_overrides" as any)` — one assertion at the
  source fixes both the TS2769 overload failure _and_ the downstream
  `readonly unknown[]` / TS2339 / TS7015 cascade.
- When a prop contract's `UseFormReturn` generic arity or member types differ from the
  hook's return type, bridge the **entire payload** with the established idiom
  `as unknown as Parameters<typeof Component>[0]["prop"]` — never cast individual members
  (a raw re-spread after a member-cast defeats it, overriding the asserted field).
- For dynamic blueprint extensions not declared on a strict interface, access through
  `as unknown as Record<string, unknown>` + a runtime `Array.isArray` guard — never a
  direct `as Record<string, unknown>` (TS2352).

## The Fix

```ts
// RHF schema-drift watch: assert the field name at the call site (Group A)
const labelOverrides = watch("label_overrides" as any);

// Whole-object boundary bridge (Group A / InvoiceForm.tsx)
<DocumentWizardConductor
  type="invoice"
  hookProps={
    hookProps as unknown as Parameters<
      typeof DocumentWizardConductor
    >[0]["hookProps"]
  }
/>

// Dynamic extension lookup (Group D / ValidationSummaryBox.view.tsx)
const validationFields = (
  activeStepConfig as unknown as Record<string, unknown>
).validationFields;
const visible = errorKeys.filter((key) =>
  Array.isArray(validationFields) ? validationFields.includes(key) : false
);
```

## Files Affected

- `src/components/credit-notes/form/CreditNoteFormFields.tsx`
- `src/components/invoices/form/steps/InvoiceReviewStep.tsx`
- `src/components/invoices/form/steps/InvoiceSetupStep.tsx`
- `src/components/invoices/InvoiceForm.tsx`
- `src/components/invoices/form/DocumentHeader.tsx`
- `src/components/documents/{invoices,quotations}/wizard/steps/00-*-data-compiler.ts`
- `src/components/unified-wizard/shared/steps/client/00-ClientDataCompiler.ts`
- `src/components/unified-wizard/conductor/elements/ValidationSummaryBox.view.tsx`
- `src/components/unified-wizard/shared/steps/document/DocumentStagingPreview.component.tsx`
- `src/app/invoices/columns.tsx`
