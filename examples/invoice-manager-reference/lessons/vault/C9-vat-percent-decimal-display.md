# C9 — VAT Percent Value Inconsistency Across PDF vs. JSX Layouts (Decimal vs. Percentage)

## Domain

**Code AI / VAT Display** — Decimal-vs-percentage boundary.

## Date

2026-07-30

## Incident

The credit note PDF summary box rendered `VAT (0.15%)` instead of `VAT (15%)`. The underlying `PrintableBusiness.vat_percentage` field stores the **decimal `vat_rate`** (e.g., `0.15`), not the percentage integer (e.g., `15`). The PDF layouts used `{b.vat_percentage}%` directly without the `× 100` conversion.

## Root Cause

`PrintableBusiness.vat_percentage` is the **decimal rate**; PDF layouts need the percentage integer for display.

## The Law (1-Sentence Imperative)

**Standardise the VAT value unit BEFORE the display boundary — `PrintableBusiness.vat_percentage` is the decimal rate (e.g., `0.15`); the PDF renderer MUST multiply by `100` and round with `Math.round(Number(b.vat_percentage ?? 0) * 100)`.**

## The Fix

```diff
- VAT ({b.vat_percentage}%):
+ VAT ({Math.round(Number(b.vat_percentage ?? 0) * 100)}%):
```

## Files Affected

- `src/app/documents/layouts/pdf/ModernLayout.pdf.tsx` — VAT label formatter.
- `src/app/documents/layouts/pdf/ClassicLayout.pdf.tsx` — VAT label formatter.
