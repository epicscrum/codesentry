# P5 — Spider Crawl Detected 5 Genuine HTTP-500 Wizard Routes on `feat-codesentry-v-1`

## Domain

**PenTest AI / RouteHardening Pillar** — HTTP-500 defect detection.

## Date

2026-08-12

## Incident

The atomic ledger from the first Spider v2 run surfaced **five distinct HTTP-500 status failures**, each paired with a `'pageerror' | Module not found` console failure:

1. `@/components/documents/invoices/wizard/invoice-wizard.component` — referenced by [`src/app/invoices/create/page.tsx:8`](src/app/invoices/create/page.tsx:8).
2. `@/components/documents/quotations/wizard/quotation-wizard.component` — referenced by [`src/app/quotations/create/page.tsx:29`](src/app/quotations/create/page.tsx:29).
3. `@/components/documents/credit-notes/wizard/credit-note-wizard.component` — referenced by [`src/app/credit-notes/create/page.tsx:34`](src/app/credit-notes/create/page.tsx:34).
4. `@/components/settings/TemplateSetupForm` — referenced by [`src/app/settings/template/page.tsx:7`](src/app/settings/template/page.tsx:7).

Five affected routes: `/invoices/create`, `/quotations/create`, `/credit-notes/create`, `/settings/global` (transitive), and `/settings/template`.

## Root Cause

`RouteHardening` pillar: missing or renamed component modules cause Next.js to fail the route compile and surface a dev-mode error overlay + HTTP 500.

## The Law (1-Sentence Imperative)

**Spider v2 detects HTTP-500 + `Module not found` patterns as REAL security and stability defects, not harness noise — Code AI MUST treat them as P0 because every broken route is a multi-tenant isolation hole waiting to be exposed to live customers.**

## The Fix

For each broken route the Code AI MUST:

1. Either create the missing component at the expected path (`src/components/documents/<doc>/wizard/<doc>-wizard.component.tsx`),
2. OR re-target the page's import to the current wizard location and update any sibling `*.view.tsx` consumers.

After fixing, re-run the Spider crawl and confirm `failures` count drops by exactly one `'status'` entry per fixed route.

## Files Affected

- `src/app/invoices/create/page.tsx`
- `src/app/quotations/create/page.tsx`
- `src/app/credit-notes/create/page.tsx`
- `src/app/settings/template/page.tsx`
- `src/app/settings/global/page.tsx` (transitive)
