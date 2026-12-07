# C17 — v7.5.0 — Statement Wizard Step 1 Responsive Pass

## Domain

**Code AI / Wizard Responsive UX** — Grid breakpoints + overflow clipping.

## Date

2026-08-03

## Incident

After the v7.x statement visual polish passes, the wizard's Step 1 form layout had three responsive issues:

1. **Date pickers overflowed the card's right edge on narrow viewports.** The `grid grid-cols-2` date grid placed both pickers side-by-side at every breakpoint.
2. **The "Include Transaction Types" checkboxes rendered with the default Checkbox color tokens** but lacked the institutional border treatment.
3. **The Next button footer had no top-border divider** separating it from the form body above.

## Root Cause

1. The date grid used `grid grid-cols-2` (always side-by-side) instead of `grid-cols-1 sm:grid-cols-2`. The form container also lacked `overflow-hidden`.
2. The Checkbox border-treatment mismatch was caused by the missing `border-t` divider.
3. The Next button footer used `flex justify-end` only — no `pt-6 border-t`.

## The Law (1-Sentence Imperative)

**Wizard form layouts MUST use the responsive grid breakpoint `grid grid-cols-1 sm:grid-cols-N` for any horizontally-paired fields; form containers MUST clamp with `w-full max-w-full overflow-hidden` to prevent popover overflow; wizard step footers MUST end with a right-aligned button block wrapped in `pt-6 border-t border-slate-100 dark:border-slate-800`.**

## The Fix

1. **Responsive grid:** `grid grid-cols-2 gap-4` → `grid grid-cols-1 sm:grid-cols-2 gap-4 w-full`.
2. **Form container clipping:** Wrap Step 1 in `<div className="w-full max-w-full overflow-hidden space-y-6">`.
3. **Client Select full-width:** `SelectTrigger` gets explicit `className="w-full"`.
4. **Institutional footer:** `flex justify-end` → `flex justify-end pt-6 border-t border-slate-100 dark:border-slate-800`.
5. **Section divider:** The checkbox section's existing `border-t` now includes `border-slate-100 dark:border-slate-800`.

## Files Affected

- `src/app/statements/create/page.tsx` — responsive grid, overflow clip, footer divider, theme-aware borders.
