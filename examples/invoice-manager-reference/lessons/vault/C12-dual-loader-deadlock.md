# C12 — Dual Loader Deadlock: Page-Level + Conductor Spinner, Plus `[config]` Re-Fetch Loop

## Domain

**Code AI / IoC Engine Lifecycle** — Loader ownership.

## Date

2026-07-31

## Incident

After the IoC migration, the Quotations landing page ([`src/app/quotations/page.tsx`](src/app/quotations/page.tsx:1)) hung indefinitely on its `Loading quotations…` spinner. The Invoices and Credit Notes landing pages had the same latent bug.

## Root Cause

Two interacting bugs:

1. **Dual loader deadlock.** The page rendered a blocking spinner gated on `loading && quotations.length === 0`. The `loading` flag was only ever set to `false` by the conductor's `fetchRows` callback (which the page never called directly). The page handed the spinner to the conductor, but the conductor's own spinner was mounted _behind_ the page's blocking loader — neither spinner could ever unmount.
2. **`useEffect` re-fetch loop driven by `[config]` dep.** The conductor's `refresh` was wrapped in `useCallback` with `[config]` as the dep. The page rebuilt the `config` object on every render, producing a fresh `config`, a fresh `refresh`, and the `useEffect([refresh])` re-fired.

## The Law (1-Sentence Imperative)

**The page-level loader is incompatible with the IoC conductor — either the page owns loading state end-to-end (and the conductor renders only after the page has data), or the conductor owns loading state (and the page renders the conductor unconditionally with no blocking `if (loading) return <Spinner/>` guard); when the conductor owns the loader, the `useEffect` that invokes `fetchRows` MUST depend on `config.fetchRows` (not `config`).**

## The Fix

1. **Bypass the page-level loader** — render the conductor unconditionally and let it own `loading` + `error` state.

2. **Tighten the conductor's effect deps** to `config.fetchRows` only, and wrap the fetch in `try/catch/finally` with `setLoading(false)` in the `finally`. Add a `cancelled` flag so unmount-during-fetch cannot trigger a state update on a dead component.

```diff
- const refresh = React.useCallback(async () => {
-   setLoading(true);
-   try { await config.fetchRows(); }
-   finally { setLoading(false); }
- }, [config]);
- React.useEffect(() => { refresh(); }, [refresh]);
+ const fetchRows = config.fetchRows;
+ const refresh = React.useCallback(async () => {
+   setLoading(true);
+   try { await fetchRows(); }
+   finally { setLoading(false); }
+ }, [fetchRows]);
+ React.useEffect(() => {
+   let cancelled = false;
+   (async () => {
+     setLoading(true);
+     try { await fetchRows(); }
+     finally { if (!cancelled) setLoading(false); }
+   })();
+   return () => { cancelled = true; };
+ }, [fetchRows]);
```

## Files Affected

- `src/app/quotations/page.tsx` — page-level loader bypassed.
- `src/app/invoices/page.tsx` — same bypass applied.
- `src/app/credit-notes/page.tsx` — same bypass applied.
- `src/components/shared/data-table-engine/DocumentDataTable.conductor.tsx` — `refresh` dep tightened to `[fetchRows]`.
