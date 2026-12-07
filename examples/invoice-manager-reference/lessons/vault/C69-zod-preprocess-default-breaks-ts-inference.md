# C69 — Zod `.preprocess(...).default()` returns `ZodDefault<ZodEffects>` whose `_input` widens to `unknown`, breaking `.superRefine()` downstream consumers

## Date

2026-08-28

## Incident

While building a `createSafePrefix` helper for EPIC-TABLE-001 Part 2 (Task B — prefix Zod schema validation), I introduced a helper of shape:

```ts
export const createSafePrefix = (
  defaultValue: string,
  fieldLabel: string = "Prefix"
): z.ZodType<string> =>
  z
    .preprocess(
      (val) => (val == null ? defaultValue : String(val)),
      z
        .string()
        .max(20, `${fieldLabel} too long (max 20 characters)`)
        .refine(
          (value) => !/\d/.test(value),
          `${fieldLabel} must not contain numeric characters`
        )
    )
    .default(defaultValue);
```

When this helper replaced 4 inline `z.preprocess(...).default(...)` schemas in `src/lib/data/business-types.ts` (the canonical BusinessSchema), **50+ downstream files started failing tsc with errors like**:

- `Property 'trim' does not exist on type '{}'.`
- `Type '{}' is not assignable to type 'string | StaticImport'.`
- `Type '{}' is not assignable to type 'Color | undefined'.`
- `Argument of type '{}' is not assignable to parameter of type 'string'.`
- Even `document_style: {}` was reported instead of `string` (the enum sibling field).

## Root Cause

The legacy inline schemas in `business-types.ts` had this exact shape:

```ts
invoice_number_prefix: z
  .preprocess(
    (val) =>
      val == null || typeof val !== "string"
        ? DOCUMENT_PREFIXES.INVOICE
        : val,
    z.string().max(20, "Prefix too long")    // <-- ZodString directly
  )
  .default(DOCUMENT_PREFIXES.INVOICE),
```

The inner schema is a plain `ZodString` — TypeScript infers `data.invoice_number_prefix` as `string`. The OUTER schema is `ZodDefault<ZodEffects<ZodString, string, string>>` (the preprocess wrap), but its input is still `string` because the preprocess lambda type-checks explicitly.

When I added a `.refine()` (or `.regex()`) inside the preprocess lambda's target, the inner schema became `ZodEffects<ZodString, string, unknown>` (the `unknown` is the refine's `unknown` input). Wrapping that with `.default()` produced `ZodDefault<ZodEffects<ZodEffects<ZodString, string, string>, string, unknown>>`. TypeScript infers the OUTER output type as `{}` because the second ZodEffects layer has `_input: unknown` and `_output: string` — the property-access narrowing falls back to `{}`.

The explicit `: z.ZodType<string>` return annotation on `createSafePrefix` did NOT fix this because Zod's generic types have variance constraints: `ZodType<string>` requires both input and output to be `string`, but the `.preprocess()` boundary forces `_input` to widen to `unknown`.

**Two failed attempts** (per §2 of `.clinerules` "Max 2 Retries" rule):

1. First attempt: `.refine()` chained after `.max()` → cascade errors.
2. Second attempt: `.regex()` instead of `.refine()` → same cascade.

The cascade errors were surface noise from the `.superRefine()` block at line 247-410 of `business-types.ts` (which infers `data.*` properties from the object schema). When the inner schema's output type changed to `{}`, the entire superRefine block collapsed.

**Cache confound:** After reverting both attempts, `tsc -p ./tsconfig.json` STILL failed with the same cascade errors. This was because the `tsconfig.tsbuildinfo` incremental cache (configured `"incremental": true` in `tsconfig.json`) had captured the broken intermediate state. Deleting `tsconfig.tsbuildinfo` and re-running tsc cleared the cascade and the project returned to 0 errors — proving the cascade was caused by my changes, not pre-existing.

## The Law

When wrapping a Zod pipeline in a factory function, **the inner schema inside `.preprocess()` MUST remain a plain `ZodString` (or `ZodNumber`, etc.)** — never `.refine()` / `.regex()` / `.transform()` / `.pipe()`. If you need additional validation rules, add them via a SEPARATE `.refine()` on the outer schema OR via a plain `z.string().min(1).max(20)` chain — do not nest ZodEffects inside another ZodEffects inside `.preprocess()`.

ALSO: After ANY failed Zod refactor that produces cascade tsc errors, **delete `tsconfig.tsbuildinfo` before re-running tsc** — the incremental cache will replay stale errors and mask a successful revert.

## The Fix

**Step 1 — Revert the helper experiment:**

- Remove `createSafePrefix` from `base-configs.ts`.
- Restore the 4 inline `z.preprocess(...).z.string().max(20, "Prefix too long").default(...)` schemas in `business-types.ts`.

**Step 2 — Delete the incremental cache:**

```bash
del /s /q tsconfig.tsbuildinfo 2>nul
```

**Step 3 — Re-run the gate:**

```bash
npx tsc -p ./tsconfig.json > tsc-output.txt 2>&1
```

Expect `exit 0` with empty output (0 errors).

**Alternative approach** (if the rule IS genuinely needed) — apply the `.regex()` via `.superRefine()` on the OUTER object schema (NOT inside the preprocess lambda):

```ts
invoice_number_prefix: z
  .preprocess(
    (val) =>
      val == null || typeof val !== "string"
        ? DOCUMENT_PREFIXES.INVOICE
        : val,
    z.string().max(20, "Prefix too long")  // <-- STILL plain ZodString
  )
  .default(DOCUMENT_PREFIXES.INVOICE),

// In the .superRefine() block:
if (/\d/.test(data.invoice_number_prefix)) {
  ctx.addIssue({
    code: z.ZodIssueCode.custom,
    path: ["invoice_number_prefix"],
    message: "Prefix must not contain numeric characters",
  });
}
```

This preserves the inner `ZodString` type AND adds the numeric-character rule.

## Files Affected

- `src/lib/data/base-configs.ts` — reverted (helper removed)
- `src/lib/data/business-types.ts` — reverted (4 inline schemas restored)
- `tsconfig.tsbuildinfo` — deleted as cache-clear step
