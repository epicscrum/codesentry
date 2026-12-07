# Invoice-Manager Reference — Lesson Manifest

> **Purpose:** Carries the institutional lessons harvested during the
> 2026-10-15 sanitization pass on [CodeSentry-Skills](https://github.com/...).
> These lessons are **project-specific** (Invoice-Manager / Quotation Wizard /
> SARS VAT math / Firebase multi-tenant CRM). They live outside the universal
> CodeSentry vault by design, so that downstream projects (e.g. AI Vision App)
> can link the universal template without inheriting the Invoice-Manager domain.

## Inventory

| Lesson File | H1 Topic |
|---|---|| [C1-server-only-imports-client-boundary.md](vault/C1-server-only-imports-client-boundary.md) | # C1 — Server-Only Imports Must Never Cross the `"use client"` Boundary |
| [C10-wizard-default-totals-derive.md](vault/C10-wizard-default-totals-derive.md) | # C10 — `mapDocumentToEdit` / `mapInvoiceToCreditNoteDefaults` Default Totals to 0; Read-Only View Pages Must Re-Derive |
| [C11-docnumber-preview-fallback.md](vault/C11-docnumber-preview-fallback.md) | # C11 — Wizard `docNumber` Fallback `|| "CN-PREVIEW"/"INV-PREVIEW"` Hides the Stored Number in Read-Only Views |
| [C12-dual-loader-deadlock.md](vault/C12-dual-loader-deadlock.md) | # C12 — Dual Loader Deadlock: Page-Level + Conductor Spinner, Plus `[config]` Re-Fetch Loop |
| [C16-statements-reuse-universal-preview.md](vault/C16-statements-reuse-universal-preview.md) | # C16 — Statements Reuse the UniversalDocumentPreview Compiler Pipeline; No PDF Layout Fork |
| [C17-statement-wizard-step1-responsive.md](vault/C17-statement-wizard-step1-responsive.md) | # C17 — v7.5.0 — Statement Wizard Step 1 Responsive Pass |
| [C18-delivery-notes-view-routing.md](vault/C18-delivery-notes-view-routing.md) | # C18-Q — v8.0.2 — Read-Only View Route Parity: `view/[id]/page.tsx` MUST Exist Before Wiring a Preview Row Action |
| [C18-html2canvas-spider-crawls.md](vault/C18-html2canvas-spider-crawls.md) | # C18-Spider — Spider Crawl Surfaces Orphan Wizard Components After Phase-3 CodeSentry Prune |
| [C18-statements-landing-ioc.md](vault/C18-statements-landing-ioc.md) | # C18 — v8.0.0 — Statements Landing Page IoC Migration |
| [C18-statements-visual-polish.md](vault/C18-statements-visual-polish.md) | # C18-A — v7.5.1 — Step 2 TransactionSelector + Mobile Card Deck |
| [C19-controlled-comboboxes-forward-onchange.md](vault/C19-controlled-comboboxes-forward-onchange.md) | # C19 — Controlled Comboboxes Must Forward `onChange` to RHF |
| [C20-wizard-components-not-in-drawers.md](vault/C20-wizard-components-not-in-drawers.md) | # C20 — Route-Bound Wizard Components Must Not Be Embedded in Slide-Over Drawers: Reuse Step Components + Call the Server Action Natively |
| [C21-drawer-mounted-page-level.md](vault/C21-drawer-mounted-page-level.md) | # C21 — Historical Detail Pages: The "Save as Template" Drawer Must Be Mounted at the Page Level, Not Inside the Header Render Function |
| [C28-product-template-items-vs-line-items.md](vault/C28-product-template-items-vs-line-items.md) | # C28 — Canonical `ProductTemplateInput` Uses `items`, Not Legacy `line_items` |
| [C30-rhf-watch-schema-drift-and-boundary-casts.md](vault/C30-rhf-watch-schema-drift-and-boundary-casts.md) | # C30 — RHF watch() Schema Drift & Boundary Casts for Cross-Generic Bridging |
| [C31-as-never-rhf-cast-lint-clean.md](vault/C31-as-never-rhf-cast-lint-clean.md) | # C31 — `as never` RHF Cast: Lint-Clean Replacement for `no-explicit-any` |
| [C32-org-wizard-business-profile-reload-race.md](vault/C32-org-wizard-business-profile-reload-race.md) | ## C32 — [Wizard] `OrganisationWizard` Identity Field Bleed: Firestore `businessProfile` Re-Load Race Overwrites Test Fills |
| [C34-admin-status-union-must-be-re-exported.md](vault/C34-admin-status-union-must-be-re-exported.md) | ## C34 — Admin Action Status Unions Must Be Re-Exported, Not Just Imported |
| [C36-public-bare-allowlist-must-mirror-redirect-allowlist.md](vault/C36-public-bare-allowlist-must-mirror-redirect-allowlist.md) | ## C36 — Public-Bare Allowlist Must Mirror the Auth-Redirect Allowlist |
| [C37-server-action-session-mint-pattern.md](vault/C37-server-action-session-mint-pattern.md) | ## C37 — Server Action Session-Mint Pattern (Stop Splitting Provisioning + Cookie Across Two Calls) |
| [C38-post-registration-routing-flag.md](vault/C38-post-registration-routing-flag.md) | ## C38 — Post-Registration Routing Flag (?onboarding=true) |
| [C39-mount-organisation-wizard-not-bare-conductor.md](vault/C39-mount-organisation-wizard-not-bare-conductor.md) | ## C39 — Use the Org Wizard Route, Not the Bare UnifiedWizardConductor |
| [C40-real-email-password-form-required.md](vault/C40-real-email-password-form-required.md) | ## C40 — Real Email + Password Required on Registration Form |
| [C41-force-refresh-idtoken-after-custom-claims-update.md](vault/C41-force-refresh-idtoken-after-custom-claims-update.md) | ## C41 — Force-Refresh the idToken After `setCustomUserClaims` |
| [C5-architecture-reviews-full-file-list.md](vault/C5-architecture-reviews-full-file-list.md) | # C5 — Architecture Reviews Must Surface the Full File List, Not Just Hot-Points |
| [C58-registration-google-button-contract-drift.md](vault/C58-registration-google-button-contract-drift.md) | ## C58 — Registration `ContinueWithGoogleButton` Import-Contract Drift |
| [C59-server-action-helper-files-no-use-server.md](vault/C59-server-action-helper-files-no-use-server.md) | ## C59 — Internal Helper Files MUST NOT Use `"use server"` Directive |
| [C60-use-auth-pending-verification-quiet-tolerance.md](vault/C60-use-auth-pending-verification-quiet-tolerance.md) | ## C60 — `useAuth` `PENDING_EMAIL_VERIFICATION` Quiet Tolerance |
| [C60-zod-public-boundary-stripper.md](vault/C60-zod-public-boundary-stripper.md) | # C60 — Zod `z.unknown()` Stripper for Public Registration Boundaries |
| [C61-email-force-send-dev-override.md](vault/C61-email-force-send-dev-override.md) | ## C61 — `EMAIL_FORCE_SEND` Dev Override for Real Dispatch |
| [C61-firebase-admin-auth-import-path.md](vault/C61-firebase-admin-auth-import-path.md) | # C61 — Firebase Admin `getAuth` lives in `firebase-admin/auth`, NOT `firebase-admin/firestore` |
| [C62-dual-email-verification-otp-magic-link.md](vault/C62-dual-email-verification-otp-magic-link.md) | ## C62 — Dual Email Verification (Magic Link + 6-Digit OTP) |
| [C63-business-doc-lead-and-user-inheritance.md](vault/C63-business-doc-lead-and-user-inheritance.md) | ## C63 — `businesses/{id}` Lead + User Inheritance (Canonical Creator Pointer) |
| [C63-canonical-super-admin-predicate.md](vault/C63-canonical-super-admin-predicate.md) | # C63 — Canonical Super-Admin Predicate Eliminates `business_name === "app_admin"` String Match |
| [C64-strict-state-machine-gate-appshell.md](vault/C64-strict-state-machine-gate-appshell.md) | ## C64 — Strict State-Machine Gate in AppShell (No `/dashboard` Flash) |
| [C65-canonical-business-schema-prefill.md](vault/C65-canonical-business-schema-prefill.md) | ## C65 — Canonical Business Schema Pre-Fill at Registration |
| [C66-firebase-admin-importusers-type-and-payload.md](vault/C66-firebase-admin-importusers-type-and-payload.md) | # C66 — Firebase Admin `importUsers()` Type Name + Password-Hash Buffer Conversion |
| [C67-firebase-admin-importusers-hash-options-required.md](vault/C67-firebase-admin-importusers-hash-options-required.md) | # C67 — Firebase Admin `importUsers()` Requires `UserImportOptions` When Any Payload Has a `passwordHash` |
| [C68-schema-alignment-pre-parse-transformations.md](vault/C68-schema-alignment-pre-parse-transformations.md) | # C68 — Migration Script Pre-Parse Transformations Resolve Legacy Drift Without Losing Information |
| [C69-zod-preprocess-default-breaks-ts-inference.md](vault/C69-zod-preprocess-default-breaks-ts-inference.md) | # C69 — Zod `.preprocess(...).default()` returns `ZodDefault<ZodEffects>` whose `_input` widens to `unknown`, breaking `.superRefine()` downstream consumers |
| [C7-wizard-compiler-snapshot-synthesis.md](vault/C7-wizard-compiler-snapshot-synthesis.md) | # C7 — Modular Wizard Compiler Inputs Are Not Direct Substitutes for Snapshot Fetchers |
| [C70-pdf-data-hierarchy-and-immutability.md](vault/C70-pdf-data-hierarchy-and-immutability.md) | # C70 — v8.1.0 — PDF Engine Data Hierarchy, Immutability Model & VAT Decimal Contract |
| [C71-epic-data-004-partial-suffix-p-number.md](vault/C71-epic-data-004-partial-suffix-p-number.md) | # C71 — v8.0.2 — Delivery Note Partial Suffix (-P#) Type-System Split: boolean → number |
| [C72-table-mutation-revalidation-contract.md](vault/C72-table-mutation-revalidation-contract.md) | # C72 — v8.0.2 — Mandatory Table Refresh on Mutation Actions (`revalidatePath` + `router.refresh()`) |
| [C73-dual-status-delivery-aggregation.md](vault/C73-dual-status-delivery-aggregation.md) | # C73 — v8.0.2 — Dual-Status Delivery Note Aggregation (DELIVERED + DRAFT) |
| [C74-surgical-file-edits-and-buffer-discipline.md](vault/C74-surgical-file-edits-and-buffer-discipline.md) | # C74 — Surgical File Edits, Short Anchors & Buffer Discipline |
| [C75-quote-step-options-write-drift.md](vault/C75-quote-step-options-write-drift.md) | # C75 — QuoteStepOptions Edit Persistence Drift (Workspace-vs-Disk Cascade) |
| [C76-crm-complete-solo-authority-status-deprecation.md](vault/C76-crm-complete-solo-authority-status-deprecation.md) | ## C76 — EPIC RE-ALIGNMENT: crm_complete as Sole Authoritative Completeness Signal |
| [C77-document-snapshot-provisional-clear.md](vault/C77-document-snapshot-provisional-clear.md) | ## C77 — EPIC RE-ALIGNMENT: Document Snapshot Client-Field Sync & Provisional Clear |
| [C78-dynamic-hydration-status-guard.md](vault/C78-dynamic-hydration-status-guard.md) | ## C78 — EPIC RE-ALIGNMENT: Dynamic Client Hydration & Status Transition Guard |
| [C79-primary-contact-channel-promotion.md](vault/C79-primary-contact-channel-promotion.md) | ## C79 — Primary Contact Channel Promotion in Quick Add Builder |
| [C8-read-only-view-pages-bypass-getdocument.md](vault/C8-read-only-view-pages-bypass-getdocument.md) | # C8 — Read-Only View Pages Must Bypass `getDocument` (Server-Only Path) and Use the Client Firestore SDK Directly |
| [C80-selector-binding-compiler-defensive-default.md](vault/C80-selector-binding-compiler-defensive-default.md) | ## C80 — Existing Lead Selector Binding & Compiler Defensive Completeness Fallback |
| [C81-quotation-compiler-hydration-parity.md](vault/C81-quotation-compiler-hydration-parity.md) | ## C81 — Quotation Compiler Hydration Parity & Edit-Wizard Re-hydration |
| [C82-action-handler-live-cache-binding.md](vault/C82-action-handler-live-cache-binding.md) | ## C82 — Action Handler Live-Cache Parameter Binding (Quotation + Invoice Tables) |
| [C83-transition-snapshot-sync-universal-hydration.md](vault/C83-transition-snapshot-sync-universal-hydration.md) | ## C83 — Status Transition Snapshot Synchronisation & Universal Compiler Hydration |
| [C84-transition-persistence-hardening.md](vault/C84-transition-persistence-hardening.md) | ## C84 — Hardened Transition Snapshot Persistence & Invoice Menu Live-Cache Parity |
| [C85-existing-lead-selector-hydration-invariant.md](vault/C85-existing-lead-selector-hydration-invariant.md) | ## C85 — Existing Lead Selector Resolution & Live-Cache Server Guard Alignment |
| [C86-full-payload-selector-binding-resilient-compiler-lookup.md](vault/C86-full-payload-selector-binding-resilient-compiler-lookup.md) | ## C86 — Existing Lead Selector Full-Payload Binding & Resilient Compiler Lookup |
| [C87-quotation-action-menu-explicit-boolean-guard.md](vault/C87-quotation-action-menu-explicit-boolean-guard.md) | ## C87 — Quotation Action Menu Visibility Guard Hardening |
| [C88-conversion-client-id-resolution-resilient-menu-match.md](vault/C88-conversion-client-id-resolution-resilient-menu-match.md) | ## C88 — Quote Conversion Client ID Resolution & Invoice Menu Resilient Match |
| [C89-direct-picker-resilient-server-lookup.md](vault/C89-direct-picker-resilient-server-lookup.md) | ## C89 — Direct Invoice Picker Client ID Persistence & Server Action Resilient Lookup |
| [C9-vat-percent-decimal-display.md](vault/C9-vat-percent-decimal-display.md) | # C9 — VAT Percent Value Inconsistency Across PDF vs. JSX Layouts (Decimal vs. Percentage) |
| [C90-invoice-wizard-client-id-capture-and-bill-to-dedup.md](vault/C90-invoice-wizard-client-id-capture-and-bill-to-dedup.md) | ## C90 — Invoice Wizard Creation client_id Capture & Document BILL TO Address Deduplication |
| [C91-instant-ui-refresh-on-status-transition.md](vault/C91-instant-ui-refresh-on-status-transition.md) | ## C91 — Instant UI Table Refresh on Status Transition |
| [C92-token-breadcrumb-protocol-for-rapid-execution.md](vault/C92-token-breadcrumb-protocol-for-rapid-execution.md) | ## C92 — Governance: Token Breadcrumb Protocol for Rapid Code AI Execution & Rules AI Extraction |
| [C93-ioc-and-dry-audit-protocol.md](vault/C93-ioc-and-dry-audit-protocol.md) | ## C93 — [Audit & Control] Perform IoC and Layout Duplication Audits Before Editing Component Interfaces |
| [LB5-batch5-typesafety.md](vault/LB5-batch5-typesafety.md) | # L-B5 - [Batch 5 typeSafety] Resolving the InvoiceFormData schema-drift between legacy sidebar routes and the unified wizard |
| [P5-spider-detects-http-500-wizard-routes.md](vault/P5-spider-detects-http-500-wizard-routes.md) | # P5 — Spider Crawl Detected 5 Genuine HTTP-500 Wizard Routes on `feat-codesentry-v-1` |
