# Quote & Invoice Wizard ÔÇö Verified Input Inventory

verified_at: 063e6f8

> **Audience:** any agent (Antigravity/ZGem or Claude Code) writing or repairing a Playwright spec for the Quotation or Invoice creation wizard.
> **Source of truth:** live DOM dump from `specs/diagnostics/wizard-dom-inventory.spec.ts` (`@diagnostic`, read-only, creates nothing) run on **2026-09-30**, desktop viewport (1440├ù900), sandbox business, client "Buckets & Spades". Raw output: `test-results/wizard-dom-inventory.json` (regenerated each run, not committed).
> **Staleness check:** run `npm run e2e:wizard-drift` FIRST. Exit 0 = this note is current; exit 1 = the wizards or their constants changed since `verified_at`, so re-run the diagnostic, update this note, and bump `verified_at` to the new HEAD.

---

## 0. Flow at a glance

The quote and invoice wizards are the same `UnifiedWizardConductor` shape. There is **no** "Setup / Builder / Review" step.

```
/quotations/create  (or /invoices/create)
 Ôö£ÔöÇ Tab "Line Items"  ÔöÇÔöÇ choose client FIRST ÔöÇÔû║ line items appear
 Ôö£ÔöÇ Tab "Options"     ÔöÇÔöÇ heading "Document options" (quote) / "Preferences" (invoice)
 ÔööÔöÇ Preview overlay   ÔöÇÔöÇ opened by the Options footer button "Review & Finalise"; header button "ACCEPT" persists
```

Footer buttons: **Preview** (opens overlay any time), **Save** (icon only, quick save, no accessible name), **Next** (Line Items ÔåÆ Options) / **Review & Finalise** (on Options, opens the overlay). Options also has **Back**.

Persisting = click **ACCEPT** in the overlay, then the URL becomes exactly `/quotations` (or `/invoices`). A plain `/quotations/` regex also matches `/quotations/create`, so wait on `url.pathname === "/quotations"`.

---

## 1. Tab "Line Items" ÔÇö same for quote and invoice

### 1.1 Client gateway (must be done first)

| Element                           | Locator that works                                          | Notes                                                                                                                                         |
| --------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Choose a client (left input)      | `getByPlaceholder("Search via company name...")`            | **No `name`.** Focus/click opens the full client list; typing filters it. Rows are unlabelled `div.cursor-pointer` (selected on `mousedown`). |
| Or add a new client (right input) | `getByPlaceholder("Enter the clientÔÇÖs nameÔÇª")`              | Creates a provisional lead instead of picking a CRM client. Not used by the smoke specs.                                                      |
| After a client is chosen          | text "Selected client" + the client name + **Clear** button | Line-item controls only mount after this. Anchor on it, not on a tab.                                                                         |

### 1.2 Line-item row (row index `N` starts at 0)

Desktop table and mobile deck **both mount**; CSS hides one. Always intersect with `:visible` before `.nth(N)`.

| Field                       | Real DOM                                                               | Locator                                                                                   | Form path (react-hook-form) |
| --------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------- |
| Item or Service Description | `input[type=text]` placeholder `Enter item or template`                | `getByPlaceholder(/enter item or template/i).and(visible).nth(N)`                         | `line_items.N.description`  |
| Qty                         | `input[type=text]` placeholder `1`                                     | `getByPlaceholder("1", {exact:true}).and(visible).nth(N)`                                 | `line_items.N.quantity`     |
| Unit (EAÔÇª)                  | `select name="line_items.N.unit"`                                      | `locator('select[name="line_items.N.unit"]')`                                             | `line_items.N.unit`         |
| Unit Price (Rate mode)      | `input[type=text]`, **no name/placeholder/label**                      | `locator('input[type="text"]:not([placeholder])').and(visible).nth(N)` (L48 escape hatch) | `line_items.N.unit_price`   |
| Line Total                  | Read-only `div` in Rate mode; becomes an unnamed `input` in Total mode | text only                                                                                 | `line_items.N.total`        |
| Expand advanced             | button, aria-label "Expand advanced configuration overrides"           | `getByRole("button",{name:/expand advanced/i})`                                           | ÔÇö                           |
| Delete row                  | icon button (disabled while only one row)                              | `getByRole("button",{name:/delete line item/i})`                                          | ÔÇö                           |
| Add row                     | button `+ Add line item` (desktop) / `Add line item` (mobile)          | `.or()` union of both                                                                     | ÔÇö                           |

Only elements with a real `name` in the DOM: `line_items.N.unit`, `line_items.N.sku_code`, `line_items.N.notes`. Everything else is a `Controller`-bound `<input>` with no `name`, so the placeholder / structural locators above are the only options today. A durable fix would be adding `data-testid` to description, quantity and the price inputs (follow-up, not done).

### 1.3 Row ÔÇö advanced panel (after expanding)

| Field           | DOM                                                                                                        | Notes                                                                                                                                                                                                                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product Code    | `input[type=text] name="line_items.N.sku_code"` placeholder `e.g., SKU-100`                                | Reliable by name.                                                                                                                                                                                                                                                                      |
| Discount (%)    | unnamed `input[type=text]` (form path `line_items.N.discount_rate`)                                        | Second text input in the panel; default `0.0%`.                                                                                                                                                                                                                                        |
| Discount Value  | unnamed `input[type=text]` (form path `line_items.N.discount_amount`)                                      | Third text input in the panel; default `R 0.00`.                                                                                                                                                                                                                                       |
| VAT status      | button (form path `line_items.N.vat_status`)                                                               | Default `Standard VAT`. One click ÔåÆ `Exempt ÔåÆ Zero Rated ÔåÆ Standard VAT`. Cycle confirmed 2026-10-01 by Antigravity (see `2026-10-01-brief-quotation-test-review.md` ┬º4 item 5). Both `advanced-modifier-drawer.component.tsx:248-253` and `AdvancedModifierDrawer.tsx:142-143` agree. |
| VAT Breakout    | read-only display                                                                                          | Not an input.                                                                                                                                                                                                                                                                          |
| Line-item notes | `textarea name="line_items.N.notes"` placeholder `Add internal line-item notes or fulfillment criteria...` | Reliable by name.                                                                                                                                                                                                                                                                      |

### 1.4 Other Line Items controls

| Control                           | Locator                                                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| Browse Product Templates          | `getByRole("button",{name:/browse product templates/i})`                                  |
| Save as Template                  | `getByRole("button",{name:/save as template/i})`                                          |
| Detailed Layout switch            | `getByRole("switch")` (label "Detailed Layout"; ON by default in the sandbox)             |
| Rate Ôåö Total mode                 | buttons "Unit Price" / "Line Total" above each row's value (Detailed Layout only)         |
| Invoice-only: save row to catalog | icon button aria-label `Save row to master catalog`                                       |
| Ledger (LedgerSummaryBox)         | text `SUBTOTAL`, `VAT (15%)`, `GRAND TOTAL` ÔÇö plain DOM text, assertable with `getByText` |

Totals are only visible on this tab; they unmount when you move to Options.

---

## 2. Tab "Options"

Each option is a **click-to-toggle card** (`OptionCard`): the whole card is a `div onClick`, badge text `Off` / `Enabled`. Its inputs are **only in the DOM while the card is ON**, and they ARE `register`-bound, so `name` is reliable. Toggle by clicking the card title text; the toggle is not a checkbox and has no role. Which cards start ON is business-config-dependent (in the sandbox: see "Default" column).

### 2.1 Quotation ÔÇö `/quotations/create` ÔåÆ Options (heading "Document options")

| Card title (default copy)    | Default (sandbox) | Input `name`               | Type / placeholder                                        |
| ---------------------------- | ----------------- | -------------------------- | --------------------------------------------------------- |
| Payment Terms                | Off               | `content_payment_terms`    | textarea ("Payment Instructions Text")                    |
|                              |                   | `default_payment_days`     | number ("Days to Settlement")                             |
| Quote Validity               | Off               | `content_validity`         | textarea ("Validity Terms")                               |
|                              |                   | `default_expiry_days`      | number ("Validity Window (Days)")                         |
| Purchase Orders              | Off               | `label_po_number`          | text, placeholder `Default: P.O. Number`                  |
|                              |                   | `po_number`                | text, placeholder `e.g., PO-99231`                        |
| Add Signature                | Off               | `label_signature`          | text, placeholder `Default: Accepted & Signed By`         |
|                              |                   | `enable_witness_signature` | checkbox ("Add Witness Signature")                        |
| Project Tracking             | Off               | `label_project`            | text, placeholder `Default: Project Reference`            |
|                              |                   | `project_title`            | text, placeholder `Project Alpha Stage 1`                 |
| Delivery Address             | Off               | `label_ship_to`            | text, placeholder `Default: Ship To`                      |
|                              |                   | `ship_to`                  | textarea                                                  |
| Scope Definitions            | **On**            | `label_scope_of_work`      | text, placeholder `Default: Scope Definitions`            |
|                              |                   | `scope_of_work`            | textarea                                                  |
| Standard Terms & Disclaimers | **On**            | `label_disclaimers`        | text, placeholder `Default: Standard Terms & Disclaimers` |
|                              |                   | `content_disclaimers`      | textarea                                                  |

**There is no expiry date picker.** Quote validity is the number field `default_expiry_days`. The old spec's "pick a date ÔåÆ gridcell 28" flow does not exist.

### 2.2 Invoice ÔÇö `/invoices/create` ÔåÆ Options (heading "Preferences")

Same cards as the quotation except **"Quote Validity" is replaced by a due date**:

| Element  | Input `name`      | Type / placeholder | Default                  |
| -------- | ----------------- | ------------------ | ------------------------ |
| Due date | `due_date_string` | text `YYYY-MM-DD`  | Always shown (no toggle) |

All other card inputs (`content_payment_terms`, `default_payment_days`, `po_number`, `label_*`, `enable_witness_signature`, `project_title`, `ship_to`, `scope_of_work`, `content_disclaimers`) are identical, with the same default states (Scope and Disclaimers ON).

---

## 3. Preview overlay

Opened by **Preview** (any tab) or **Review & Finalise** (Options). Header: **Close Preview** (left) and **ACCEPT** (right, `getByRole("button",{name:/^accept$/i})`). The body is the react-pdf canvas (`WizardPreviewCanvas`, EPIC-VARIOUS-001 Task 9): PDF content is **not** readable via `getByText`; assert on the overlay's buttons and console errors instead. The inputs inside the overlay were **not** inventoried.

---

## 4. Gotchas that have already cost time

1. **Free plan sandbox caps.** 5 invoices/month and a client cap; a "Limit Reached" dialog on ACCEPT looks like a hung navigation. Quotes have not hit a cap so far. Do not loop invoice-mutation specs.
2. **Auth is cold-start flaky** on a freshly spawned dev server (first `/login`+`/dashboard` compile). `LoginPage.submitAndAwaitDashboard` now waits 30s.
3. **Desktop + mobile duplicates** of every row control mount at once; use `.and(page.locator(":visible"))` before `.nth()`.
4. **Unit price blur matters.** The mobile card only recalculates the ledger on blur; `.fill()` leaves focus in the field.
5. **Do not anchor on the tab buttons** ÔÇö "Line Items" and "Options" buttons stay mounted on both steps. Anchor on step content (client gateway text / "Document options").
6. **Project title needs its card ON.** `input[name="project_title"]` does not exist until "Project Tracking" is toggled.

---

## 5. Not yet verified (do not rely on these)

- Mobile (390├ù844) and tablet inventories ÔÇö only desktop was dumped.
- Controls inside the Preview overlay.
- Exact behaviour of the VAT-status button cycle (now verified ÔÇö removed 2026-10-01 by Antigravity; see ┬º1.3).
- Exact behaviour of the discount-% Ôåö discount-value coupling (one is a fill, the other is the engine's live recompute ÔÇö not verified for the field's mutual-clear semantics).
- Other document types (credit notes, delivery notes, statements) ÔÇö separate wizards.

To extend: add a state to `wizard-dom-inventory.spec.ts`, re-run `npm run test:e2e:diagnostic`, and add the new rows here.

---

## 6. Keeping this note current

`verified_at` (top of file) is the git commit this inventory was confirmed against. `npm run e2e:wizard-drift` lists commits and uncommitted edits to:

- `src/components/documents/quotations/wizard/`
- `src/components/documents/invoices/wizard/`
- `src/components/unified-wizard/`
- `src/lib/constants/wizards/` (copy, styles, doc-engine constants)

If it reports drift: re-run the diagnostic spec, diff `test-results/wizard-dom-inventory.json` against the tables above, edit the changed rows, and set `verified_at` to the current `git rev-parse --short HEAD`. Append a dated line to the ledger entry so the other IDE sees it.

## Results Format

IDE: VS Code (Claude Code)
IS_WORKTREE / port / web-server command: unset / 3002 / `node next dev -p 3002` (config now derives the port from the resolved E2E port)
Spec(s) covered: specs/diagnostics/wizard-dom-inventory.spec.ts, specs/quotes/quote-creation-smoke.spec.ts
Live-DOM anchors: see ┬º1ÔÇô┬º3 above
Persona used: "Buckets & Spades" (seeded CRM client, sandbox business)
Open questions: ┬º5
Auth flaky on cold start: yes (mitigated: 30s wait)
Proposed next step: Antigravity re-runs smoke + inventory on its side and confirms identical inputs; then a Task 9 preview-stress spec.
