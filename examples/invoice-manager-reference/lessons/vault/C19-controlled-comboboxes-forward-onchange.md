# C19 — Controlled Comboboxes Must Forward `onChange` to RHF

## Domain

**Code AI / RHF + Controlled Inputs** — Free-text keystroke sync.

## Date

2026-08-07

## Incident

Typing custom free-text into the Line Item description box inside the Quote/Invoice wizard appeared non-functional. The layout and placeholder rendered correctly, and selecting a template from the popover worked — but typed keystrokes never updated the line item's description state.

## Root Cause

[`<LineItemCombobox />`](src/components/documents/wizard/shared/LineItemCombobox.component.tsx:117) is a **fully controlled** input. The RHF glue layer [`LineItemComboboxCell.component.tsx`](src/components/documents/quotations/wizard/steps/1-items/elements/LineItemComboboxCell.component.tsx:64) mounted the combobox with `value`, `onClear`, and `onSelect` — but **never passed `onChange` / `onChangeText`**. Keystrokes updated only the combobox's internal filter `query` state; the next render snapped the controlled input back to the untouched form value.

## The Law (1-Sentence Imperative)

**A controlled combobox component that accepts `onChange` MUST have that handler forwarded to the RHF `Controller` field — omitting it silently breaks free-text typing while template selection still works, a confusing partial-failure mode; always wire `onChange` (and `onChangeText` if present) to the field's `onChange`.**

## The Fix

```tsx
<LineItemCombobox
  value={typeof value === "string" ? value : ""}
  quantity={...}
  placeholder={DOC_ENGINE_BASE_COPY.inputPlaceholderDesc}
  inputClassName={inputClassName}
  // 🏛️ FREE-TEXT SYNC: bind RHF's Controller onChange so
  // typed keystrokes update the description field directly.
  onChange={onChange}
  onClear={() => onChange("")}
  onSelect={(seed: LineItemComboboxSeed) => { ... }}
/>
```

## Files Affected

- `src/components/documents/quotations/wizard/steps/1-items/elements/LineItemComboboxCell.component.tsx` — forwarded the RHF Controller's `onChange`.
