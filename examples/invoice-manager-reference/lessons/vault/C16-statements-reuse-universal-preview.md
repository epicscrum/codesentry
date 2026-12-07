# C16 — Statements Reuse the UniversalDocumentPreview Compiler Pipeline; No PDF Layout Fork

## Domain

**Code AI / Document Pipeline** — Statement compiler reuse.

## Date

2026-08-03

## Incident

The original Statement creation wizard rendered its Step 3 preview as plain HTML (`<table>` + `<div>`) inside [`src/components/statements/StatementPreview.tsx`](src/components/statements/StatementPreview.tsx:1), wrapped by `PresentationalDocumentWrapper` and printed via `window.print()`. The result was a 2019-era UX that could not match the vector-PDF fidelity of the Invoice / Quotation / Credit Note flows.

A second latent bug: the API route contained a fully-typed `openingBalance` + running-balance branch that was **dead code** — the client wizard always passed `fetchTransactionsOnly: true`, short-circuiting the server before the balance computation.

## Root Cause

Two architectural mistakes: (1) PDF layout fork creating a parallel universe, (2) `fetchTransactionsOnly` boolean flag inversion leaving the full-snapshot branch unreachable.

## The Law (1-Sentence Imperative)

**A new document type MUST reuse the existing `UniversalDocumentPreview` compiler pipeline — it MUST provide a `compileXxxPreviewPayload` function and route Step 3 through `<UniversalDocumentPreview context="DOCUMENT_ENGINE">`; server-computed financial values MUST flow to the client as part of the canonical snapshot response shape (no optional flags that lead to dead-code branches).**

## The Fix

1. **Create the canonical compiler** ([`00-StatementDataCompiler.ts`](src/components/documents/statements/wizard/steps/00-StatementDataCompiler.ts:1)) — emits `PdfDocumentProps` (matches InvoiceDataCompiler contract); sets `docLabel: "STATEMENT"`; re-derives `subtotal` / `grand_total` from line items (L10 contract); carries statement-specific metadata on `config.statement_metadata`.
2. **Collapse the API response to one shape** — always fetch the FULL history, compute `openingBalance` + `runningBalance` + 5-bucket aging + a deterministic `STMT-YYYY-MM-XXX` number.
3. **Route the wizard Step 3 through the IoC engine** — replace `<PresentationalDocumentWrapper>` with `<UniversalDocumentPreview ... />`; compute `compiledPayload` synchronously in `useMemo`.

## Files Affected

- `src/lib/data/statement-types.ts` — `StatementAgingAnalysis`, `StatementSnapshot`.
- `src/app/api/statements/generate/route.ts` — collapsed to single-response shape.
- `src/components/documents/statements/wizard/steps/00-StatementDataCompiler.ts` — NEW canonical compiler.
- `src/app/statements/create/page.tsx` — Step 3 routed through `<UniversalDocumentPreview>`.
