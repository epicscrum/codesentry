# 2026-10-11 ÔÇö Public demo workspace ("Green Thumbs") E2E spec

> **Author:** Claude Code (VS Code) ┬À **Epic:** PRICING-002 adjacent (public demo; `EPIC-ONBOARD-001.2` is the nearest spec)

## 1. What was added

`src/tests/e2e/specs/demo/demo-workspace.spec.ts` (picked up by the `specs/**/*.spec.ts` glob, no allowlist edit needed). It runs **logged out** (`test.use({ storageState: { cookies: [], origins: [] } })`), creates no data and does not touch the sandbox business or its invoice quota.

| Test | Asserts |
| :-- | :-- |
| Hub | Banner text; heading; VAT number `4000123456`; 7 quotes, 8 invoices, 5 templates, 3 credit notes, 3 delivery notes |
| Custom quote | Pick client, add two seeded templates, delete the empty first line, total `R 11 960.00`, open preview, `ACCEPT`, back on `/demo` with `QT-1008` tagged "Saved in memory"; **no request to `firestore.googleapis.com`, `firebaseio.com`, `identitytoolkit` or `securetoken` at any point** |
| Landing CTA | `landing-try-demo` ("Try Live Demo") on `/` opens `/demo` |

## 2. Live-DOM facts worth knowing

- **Client search needs a fresh focus.** The dropdown in `client-gateway-row.component.tsx` shows while a React `onFocus` flag is set. If the input was focused before hydration (the SSR HTML is already visible), typing does not re-fire focus and the list never opens. The spec blurs and re-focuses inside `toPass` on each attempt. Selection happens on `onMouseDown`.
- **The client search matches from the start of the name.** Type `The Whit`, not `Whitfield`.
- **The preview is drawn in a frame**, so the page cannot read its text. The spec only asserts the preview opens; the content (logo, `TAX INVOICE`, supplier `VAT: 4000123456`, `VAT (15%)`, banking details, weather terms) was checked by screenshot.
- The demo wraps the wizards in `NavigationGuardProvider` itself (the app shell is bypassed on `/demo`). A reload with an edited form triggers the browser's unsaved-changes prompt, as in the app.
- Saved documents live only in React state in `DemoProvider` (`src/app/demo/layout.tsx`); a refresh resets them.

## Results Format

IDE: VS Code
IS_WORKTREE / port / web-server command: unset / 3002 / `next dev -p 3002` (started by Playwright)
Spec(s) covered: specs/demo/demo-workspace.spec.ts (3 tests, passing)
Live-DOM anchors: `demo-banner`, `demo-quotes-table`, `demo-invoices-table`, `demo-templates-table`, `demo-credit-notes-table`, `demo-delivery-notes-table`, `landing-try-demo`
Persona used: none (logged-out visitor)
Open questions: no spec for the invoice wizard path or for editing a seeded document; the preview content is not asserted
Auth flaky on cold start: not applicable (the spec does not log in; the `setup` project still does)
Proposed next step: Colin to review `/demo` in a browser before it is linked publicly
