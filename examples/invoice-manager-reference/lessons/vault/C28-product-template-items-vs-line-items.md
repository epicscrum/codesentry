# C28 — Canonical `ProductTemplateInput` Uses `items`, Not Legacy `line_items`

## Domain

**Code AI / Type Contract** — Multi-item template bundle field naming.

## Date

2026-08-17

## Incident

VS Code language-service surfaced two hard TS errors in the deprecated quotation-template hook:

```
src/hooks/quotation/use-quotation-templates.ts(80,7): error TS2353:
  Object literal may only specify known properties, and 'line_items' does not exist in type 'ProductTemplateInput'.
src/hooks/quotation/use-quotation-templates.ts(80,64): error TS2339:
  Property 'line_items' does not exist on type 'ProductTemplateInput'.
```

The same stale write-side payload existed in `use-quotation-form.ts:268`, and a **hidden** stale payload in `use-invoice-form.ts:224` (masked by `as unknown as ProductTemplateInput`, so TS never flagged it — the line items were silently discarded at runtime). Read-side hydration in both `use-quotation-templates.ts:42` and `use-invoice-form.ts:215` also read `selectedTemplate.line_items`, which would break for newly-saved v9.0.0 docs that write `items`.

## Root Cause

v9.0.0 (Phase D) renamed the persisted multi-item bundle on the `ProductTemplate` document from the legacy `line_items` key to `items`:

- Canonical input type: `ProductTemplateInput.items?: LineItem[]` (see `src/lib/data/product-template-types.ts:229-231`).
- Canonical persistence schema: `items: z.array(LineItemSchema).optional().default([])` (`src/lib/data/product-template-types.ts:177`).
- Server create action persists `input.items` verbatim (`src/lib/actions/product-template-actions.ts:141-144`).

Legacy hooks were never migrated to the new contract. The direct assign `line_items:` triggered TS2353 (excess property) + TS2339 (no such member). The `as unknown as ProductTemplateInput["line_items"]` cast (which indexed a key that no longer exists) additionally masked the drift at runtime.

## The Law (1-Sentence Imperative)

**Any payload assembled against `ProductTemplateInput` MUST use the canonical `items` key (never legacy `line_items`), and every read-side consumer of a `ProductTemplate` document MUST read `items` with a `?? line_items ?? []` backward-compat fallback so legacy documents keep hydrating.**

## The Fix

Write side — rename the key:

```ts
const templateData: ProductTemplateInput = {
  title: newTemplateName,
  item_type: "SERVICE",
  unit_price: Number(firstItem?.unit_price ?? 0),
  unit_type: firstItem?.unit || "EA",
  vat_status: (firstItem?.vat_status as ... | undefined) || "STANDARD",
  items: lineItems, // ← canonical key
};
```

Read side — fall back across the rename:

```ts
const legacyLineItems =
  selectedTemplate.items ??
  (selectedTemplate as unknown as { line_items?: LineItem[] }).line_items ??
  [];
```

Server Zod schema — declare the field so the action boundary mirrors the contract (kept permissive `z.array(z.record(z.string(), z.unknown()))` because wizard line items may carry either VAT literal set — `"ZERO_RATED"` from the quotation wizard vs `"ZERO"` from the invoice wizard — which `LineItemSchema`'s enum does not accept):

```ts
items: z.array(z.record(z.string(), z.unknown())).optional().default([]),
```

## Diagnostic Pattern

1. Symptom: TS2353 / TS2339 on a `ProductTemplateInput` literal mentioning `line_items`.
2. Grep the whole `src` for `line_items:` in a `ProductTemplateInput` context and `selectedTemplate.line_items` / `template.line_items` reads.
3. Beware `as unknown as ProductTemplateInput` casts — they hide the drift from TS but silently drop the bundle at runtime.
4. If the server action reads `input.items` verbatim, add `items` to the server Zod schema so the field isn't stripped.

## Files Affected

- `src/hooks/quotation/use-quotation-templates.ts` — write key `line_items` → `items`; read fallback `items ?? line_items ?? []`.
- `src/hooks/quotation/use-quotation-form.ts` — write key `line_items` → `items`.
- `src/hooks/use-invoice-form.ts` — write key `line_items` → `items` (removed the masking `as unknown as ProductTemplateInput` cast and the now-unused import); read fallback `items ?? line_items ?? []`.
- `src/lib/actions/product-template-actions.schemas.ts` — declared `items` on `CreateProductTemplateSchema`.
