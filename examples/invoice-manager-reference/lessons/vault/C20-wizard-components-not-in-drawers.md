# C20 — Route-Bound Wizard Components Must Not Be Embedded in Slide-Over Drawers: Reuse Step Components + Call the Server Action Natively

## Domain

**Code AI / Wizard Reuse Pattern** — Slide-over drawer composition.

## Date

2026-08-07

## Incident

Feature "Save Document Line Items as Product Template" required a slide-over drawer inside the Quotation/Invoice wizard that hosts the multi-item template creation flow **without** navigating away from the document wizard. The existing [`TemplateWizard.component.tsx`](src/components/documents/templates/wizard/TemplateWizard.component.tsx:55) was a full-page route component whose `handleSave` calls `router.push("/templates")` after a successful save — embedding it directly inside a `Sheet` would have ejected the user out of the document wizard mid-build.

## Root Cause

The full-page `TemplateWizard` conflates two concerns: (1) the presentational two-step flow, and (2) the route-level post-save navigation.

## The Law (1-Sentence Imperative)

**When a wizard flow must run inside a slide-over/dialog without leaving the host page, do NOT embed the route-bound wizard component — instead, compose the drawer from the wizard's existing step components and call the underlying server action directly, then close the drawer via its own `onOpenChange`.**

## The Fix

Created [`SaveLineItemsTemplateDrawer.component.tsx`](src/components/documents/wizard/shared/SaveLineItemsTemplateDrawer.component.tsx:1):

```tsx
<Sheet open={open} onOpenChange={onOpenChange}>
  <SheetContent
    side="right"
    className="w-full sm:max-w-xl flex flex-col p-0 gap-0"
  >
    {/* step 1: <TemplateItemsStep items={seedLineItems} onChange={...} onNext={...} /> */}
    {/* step 2: <TemplateDetailsStep initialData={detailsData} onBack={...} onSave={handleSave} isSubmitting={isSubmitting} /> */}
  </SheetContent>
</Sheet>;

const handleSave = async (finalDetails: TemplateDetailsData): Promise<void> => {
  setError(null);
  setSubmitting(true);
  try {
    await createProductTemplate(payload); // native server action — NO router.push
    onOpenChange(false);
  } catch (err) {
    setError(err instanceof Error ? err.message : "Failed to save template.");
  } finally {
    setSubmitting(false);
  }
};
```

Rehydration on every open is mandatory — seed the drawer's `lineItems`/`detailsData` state from the host document's `line_items` inside a `useEffect` keyed on `[open, sourceLineItems, defaultClientLabel]`.

## Files Affected

- `src/components/documents/wizard/shared/SaveLineItemsTemplateDrawer.component.tsx` — NEW slide-over drawer.
- `src/components/documents/quotations/wizard/steps/1-items/01-QuoteStepItems.component.tsx` — drawer render.
- `src/components/documents/invoices/wizard/steps/1-items/01-InvoiceStepItems.component.tsx` — identical wiring for the Invoice wizard.
