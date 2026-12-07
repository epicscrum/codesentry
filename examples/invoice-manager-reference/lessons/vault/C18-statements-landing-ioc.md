# C18 — v8.0.0 — Statements Landing Page IoC Migration

## Domain

**Code AI / IoC Engine Landing Pages** — Statements landing page.

## Date

2026-08-03

## Incident

The Statement wizard (L16 / L17) generates PDF artefacts but had no persistent landing page where users could browse, preview, send, or delete previously-issued statements. v8.0.0 ships the LANDING PAGE IoC integration with placeholder data hooks.

## Root Cause

The landing page needs to follow the institutional IoC pattern (Quotations / Invoices / Credit Notes) before persistence (v8.0.1+) lands.

## The Law (1-Sentence Imperative)

**A new document type's landing page MUST follow the institutional IoC pattern: (1) Composable `DataTableEngineConfig<TDisplay>` payload, (2) `<DataTableEngine />` consumer that delegates to the reusable engine, (3) `useTablePreferences("statements")` persistence, (4) Polymorphic status resolver (`STATEMENT_STATUS_RESOLVER`) added to `src/components/shared/data-table-engine/resolvers/status-resolvers.ts`.**

## The Fix

1. Composable `DataTableEngineConfig<StatementDisplay>` payload — single `useMemo`-wrapped config object describing the table's data, columns, search fields, status filters, badge resolver, row actions, and display toggles.
2. `<DataTableEngine />` consumer — a thin render that delegates to the reusable engine.
3. `useTablePreferences("statements")` persistence — column order, sort direction, active filters, and `displayToggles`.
4. `STATEMENT_STATUS_RESOLVER` added to status-resolvers.ts.

### Status Resolver Contract

- DRAFT → Amber/Yellow (border-amber-200 bg-amber-50 text-amber-700)
- ISSUED → Emerald Green (border-emerald-200 bg-emerald-50 text-emerald-700)
- default → Slate neutral

### Display Toggle Contract (L13.A-aligned)

| Key     | Label         | Effect                                                 |
| ------- | ------------- | ------------------------------------------------------ |
| `aging` | Aging Profile | Renders optional Aging column + bucket summary subtext |
| `po`    | PO Reference  | Renders optional PO column                             |

### Row Action Dropdown Structure

**SECTION 1: ACTIONS**

- Preview (always)
- Send Statement (emerald tone, ISSUED only)
- Delete (rose tone, DRAFT only)

**SECTION 2: DISPLAY** (separated by `<hr />`)

- Aging Profile (Switch)
- PO Reference (Switch)

## Files Affected

- `src/components/shared/data-table-engine/resolvers/status-resolvers.ts` — added `STATEMENT_STATUS_RESOLVER`.
- `src/app/statements/page.tsx` — 293 lines, IoC-wired landing page.

## Line Count Audit

| File                                                                               | Lines | Under 350? |
| ---------------------------------------------------------------------------------- | ----- | ---------- |
| `src/app/statements/page.tsx` (NEW)                                                | 293   | yes        |
| `src/components/shared/data-table-engine/resolvers/status-resolvers.ts` (MODIFIED) | 130   | yes        |
