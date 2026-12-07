# C21 — Historical Detail Pages: The "Save as Template" Drawer Must Be Mounted at the Page Level, Not Inside the Header Render Function

## Domain

**Code AI / Render-Prop Header Discipline** — Drawer mount placement.

## Date

2026-08-07

## Incident

Adding the `Save as Template` action to the read-only Quotation and Invoice detail pages. The naive approach would embed the `SaveLineItemsTemplateDrawer` (a `Sheet`) directly inside the `viewActionHeader` render function — but that header is a `useCallback` returning JSX that `UniversalDocumentPreview` renders inline. Mounting a stateful `Sheet` inside that callback would recreate the drawer on every header render, lose its open/close state, and violate the React memoization contract.

## Root Cause

The detail-page header is a render-prop function, not a stable component boundary. State that must survive renders (like `isSaveAsTemplateOpen`) belongs at the page component level, and the drawer (which holds its own `useState` for wizard steps) must be a sibling of `UniversalDocumentPreview`, not a child of the header callback.

## The Law (1-Sentence Imperative)

**When adding interactive flyouts/actions to a page whose toolbar is a render-prop callback (e.g., `customHeader={viewActionHeader}`), keep the trigger state and the drawer/dialog mount at the page level — the header callback should only own the trigger button (calling `setIsSaveAsTemplateOpen(true)`); the drawer renders as a sibling of the preview container.**

## The Fix

```tsx
// Page level — stable state + drawer mount (sibling of the preview)
const [isSaveAsTemplateOpen, setIsSaveAsTemplateOpen] = useState(false);

const targetClientLabel = useMemo(() => {
  if (!quotation?.client_id) return undefined;
  return (
    (clients || []).find((c) => c.id === quotation.client_id)?.client_name ||
    quotation.client_id
  );
}, [quotation, clients]);

// Header callback — only the trigger button
const viewActionHeader = useCallback(({ onDownload, isCompiling }) => {
  const handleSaveAsTemplate = () => {
    if (!quotation?.line_items?.length) return;
    setIsSaveAsTemplateOpen(true);
  };
  return (
    <>
      <button type="button" disabled={!quotation?.line_items?.length || isCompiling} onClick={handleSaveAsTemplate}>
        <BookmarkPlus size={13} /> Save as Template
      </button>
      {/* ... existing Create PDF button ... */}
    </>
  );
}, [quotation, ...]);

return (
  <>
    <UniversalDocumentPreview ... customHeader={viewActionHeader} />
    <SaveLineItemsTemplateDrawer
      open={isSaveAsTemplateOpen}
      onOpenChange={setIsSaveAsTemplateOpen}
      sourceLineItems={quotation?.line_items || []}
      defaultClientLabel={targetClientLabel}
      onSaved={() => toast.success("Template successfully saved to catalog")}
    />
  </>
);
```

## Files Affected

- `src/app/quotations/view/[id]/page.tsx` — `BookmarkPlus` import, `SaveLineItemsTemplateDrawer` import, `isSaveAsTemplateOpen` state, `targetClientLabel` memo, header trigger button.
- `src/app/invoices/view/[id]/page.tsx` — identical wiring for the Invoice detail page.
- `src/components/documents/wizard/shared/SaveLineItemsTemplateDrawer.component.tsx` — added optional `onSaved` callback.
