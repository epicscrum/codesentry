# C18-Spider — Spider Crawl Surfaces Orphan Wizard Components After Phase-3 CodeSentry Prune

## Domain

**Code AI / SpiderHarness Pillar** — Mid-migration orphan detection.

## Date

2026-08-12

## Incident

The Sovereign Reality Spider crawl surfaced 4 broken wizard routes that imported components which no longer exist on disk:

- `src/app/invoices/create/page.tsx` — `import { InvoiceWizard } from "@/components/documents/invoices/wizard/invoice-wizard.component"`
- `src/app/quotations/create/page.tsx` — `import { QuotationWizard } from "@/components/documents/quotations/wizard/quotation-wizard.component"`
- `src/app/credit-notes/create/page.tsx` — `import { CreditNoteWizard } from "@/components/documents/credit-notes/wizard/credit-note-wizard.component"`
- `src/app/settings/template/page.tsx` — imports from `@/components/settings/TemplateSetupForm`.

The wizard component directories still exist but the component files themselves are gone — only the `.defaults.ts` mapper files remain. Git history confirms the missing files were pruned in commit `d1de7f4` (Phase 3 Group 1).

## Root Cause

The Phase 3 CodeSentry prune intentionally removed 15 TS-broken+orphan files including the 4 wizard entry components because they were orphaned by the earlier unified-wizard migration. The migration never rerouted the four page routes to use the new conductor directly, so the routes continued importing non-existent modules without compile-time errors until the Spider crawl exercised them.

## The Law (1-Sentence Imperative)

**A route triage that hits a "missing component" dead-end MUST emit a Restore Request Brief, not attempt to recreate the file — the Code AI is forbidden from re-architecting wizard components on the basis of a Spider crawl alone; restored files come from GitHub (Colin's authority) so the canonical baseline is preserved. A route entry that calls a wizard component MUST be paired with a wizard file that exists on disk at the import specifier.**

## The Fix

1. **Restore Request Brief** — emit a brief listing the 4 exact missing file paths so Colin can restore them from GitHub.

**Exact missing paths:**

- `src/components/documents/invoices/wizard/invoice-wizard.component.tsx`
- `src/components/documents/quotations/wizard/quotation-wizard.component.tsx`
- `src/components/documents/credit-notes/wizard/credit-note-wizard.component.tsx`
- `src/components/documents/credit-notes/wizard/CreditNote.wizard.tsx`
- `src/components/settings/TemplateSetupForm.tsx`

2. **After Colin restores the files**, the four page routes can be left as-is OR rerouted to the unified conductor.

## Files Affected

- `src/app/invoices/create/page.tsx` — Spider-crawl blocker.
- `src/app/quotations/create/page.tsx` — Spider-crawl blocker.
- `src/app/credit-notes/create/page.tsx` — Spider-crawl blocker.
- `src/app/settings/template/page.tsx` — Spider-crawl blocker.

---

# C18-Html2canvas — html2canvas Capture in Next.js 15: Four-Pitfall Stack (Webpack + DOM + Taint)

## Domain

**Code AI / Browser Capture Library** — html2canvas pitfalls.

## Date

2026-08-11

## Incident

The FeedbackReportModal in [`src/components/support/FeedbackReportModal.component.tsx`](src/components/support/FeedbackReportModal.component.tsx:1) failed at every layer when attempting to capture a viewport screenshot. Each layer required a separate, non-obvious fix.

## Root Cause — The Four Pitfalls

1. **`null-loader` regex over-match.** The legacy `next.config.mjs` had `test: /canvas/` in a `null-loader` rule — the regex matched the entire `html2canvas` package (the substring "canvas" appears in the name).
2. **Tainted canvas from `allowTaint: true`.** Chrome/Edge honor `allowTaint: true` for the PAINT step but NOT for subsequent `toDataURL` / `toBlob` calls.
3. **Radix Dialog backdrop not filtered.** Radix `Dialog` portals the DialogContent AND the DialogOverlay to `document.body`. The overlay is a separate portal sibling, not a child of the content's data attribute.
4. **Modal opens BEFORE the dropdown's exit transition finishes.** When the "REPORT BUG / FEATURE" item is clicked inside the user menu, the popover's exit transition takes ~120ms.

## The Law (1-Sentence Imperative)

**Browser-based viewport capture (html2canvas, dom-to-image, html-to-image) in Next.js 15 has FOUR mandatory gates — skip any one and the capture will silently fail or return an empty canvas:**

1. **Webpack** — `resolve.alias: { canvas: false }` for Node-only `canvas` (NOT `null-loader`, which over-matches package names containing "canvas").
2. **Dynamic import** — `const { default: html2canvas } = await import("html2canvas")` to lazy-load.
3. **CORS-clean paint** — `useCORS: true, allowTaint: false, foreignObjectRendering: true` is the ONLY combination that produces an exportable canvas on Chrome/Edge.
4. **DOM settle** — `await new Promise(r => setTimeout(r, 200))` BEFORE the html2canvas call AND close any popovers/dropdowns with `setTimeout(..., 0)` before opening the modal.

## The Fix

`next.config.mjs:43` — `null-loader` rule replaced with `resolve.alias`. `FeedbackReportModal.component.tsx:189` — DOM settle + CORS-clean options + 3-pass ignore filter + verbose dev logging. `UserNav.tsx:74` — controlled dropdown + setTimeout-0 sequencing.

## Files Affected

- `next.config.mjs` — `null-loader` replaced with `resolve.alias`.
- `src/components/support/FeedbackReportModal.component.tsx` — DOM settle + CORS-clean options.
- `src/components/auth/UserNav.tsx` — controlled dropdown + setTimeout-0 sequencing.

---

# C18-RouteRelocation — Route Relocation (Dashboard `/` → `/dashboard`) Requires a Full Redirect + E2E Audit

## Domain

**Code AI / Route Relocation Audit** — Four-layer audit.

## Date

2026-08-07

## Incident

When the root route `/` was converted from the authenticated Dashboard into a public marketing landing page, the Dashboard was relocated to `src/app/dashboard/page.tsx`. Post-login navigation still pointed at `/`, and e2e tests still expected the post-login URL to end in `/`, so an authenticated user would land on the public landing page instead of the Dashboard.

## Root Cause

Relocating a route touches more than the page file. Four independent layers carried hardcoded `/` references that all silently broke together:

1. AppShell redirect effect — `user && pathname === "/"` needed to become `/dashboard`.
2. Post-auth `router.push("/")` call sites — the login hook, wizard finalise actions, organisation wizard, and settings template success handler all pushed `/`.
3. Sidebar nav hrefs — the Dashboard nav item `href: "/"` needed `/dashboard`.
4. E2E expectations — `page.waitForURL('**/')` never matches `/dashboard`.

## The Law (1-Sentence Imperative)

**When relocating an App Router page to a new route, perform a four-layer audit before declaring the move complete: (1) auth-guard redirect effects, (2) every `router.push`/`router.replace` targeting the old path, (3) sidebar/nav `href` maps, and (4) e2e `waitForURL`/`getByRole('link')` assertions. A public route exempted from an auth guard MUST be exempted in BOTH the redirect effect AND the JSX render gate.**

## The Fix

```tsx
// src/app/app-shell.tsx — render gate: public routes render bare
if (pathname === "/login" || pathname === "/") return <>{children}</>;

// src/hooks/auth/use-login-actions.hook.ts — post-login target
router.push("/dashboard");

// src/tests/e2e/01-auth.spec.ts — e2e post-login URL
await page.waitForURL("**/dashboard", { waitUntil: "load", timeout: 15000 });
```

## Files Affected

- `src/app/app-shell.tsx` — redirect effect + render gate + `deriveCurrentTitle` map.
- `src/hooks/auth/use-login-actions.hook.ts` — post-login `router.push("/dashboard")`.
- `src/lib/actions/unified-wizard.actions.ts` — business finalise.
- `src/components/unified-wizard/shared/steps/org/Organisation.wizard.tsx` — profile activation.
- `src/app/settings/template/page.tsx` — template success.
- `src/components/layout/Sidebar.component.tsx` — Dashboard nav href.
- `src/tests/e2e/test-utils.ts` — `waitForURL("**/dashboard")`.
- `src/tests/e2e/01-auth.spec.ts` — `waitForURL('**/dashboard')`.

---

# C18-CDN-CSS — CDN-Era CSS Utilities Must Be Restored Into `globals.css` or Dropped When Converting Static HTML

## Domain

**Code AI / Static-to-App Conversion** — Token verification.

## Date

2026-08-07

## Incident

The static landing page used a custom `.animate-fade-in` utility defined in its inline `<style>` block plus CDN-era classes (`rounded-atomic`, `rounded-container`, `shadow-card-hover`) that have no Tailwind config equivalents. Blindly copying these class names into the Next.js components would silently produce unstyled elements.

## Root Cause

The Tailwind theme in `tailwind.config.ts` and the utilities layer in `globals.css` define the project's real token surface. Tailwind silently drops unknown classes.

## The Law (1-Sentence Imperative)

**When converting static HTML to the App Router, never assume a class name from the source exists in the project theme — verify each custom class against `tailwind.config.ts` + `globals.css`; map CDN-era classes to config-valid equivalents and restore genuinely useful utilities (like `animate-fade-in` with its original `@keyframes fadeIn`) into `globals.css`.**

## The Fix

```css
/* src/app/globals.css — restored from the static page's inline <style> */
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in {
  animation: fadeIn 0.5s ease-out forwards;
}
```

## Files Affected

- `src/app/globals.css` — added `fadeIn` keyframes + `.animate-fade-in` utility.
- `src/components/landing/LandingSignupFooter.component.tsx` — `type FormEvent` import.
- `src/components/landing/LandingHeader.component.tsx`, `LandingHero.component.tsx`, `LandingFeaturesFaq.component.tsx` — NEW.
