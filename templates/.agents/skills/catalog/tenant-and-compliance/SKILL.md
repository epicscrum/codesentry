---
name: tenant-and-compliance
description: Multi-tenant business_id isolation, Zod backward-compatibility, SARS integer-cent math, and POPIA data-minimization rules for EpicScrum apps.
---

# Tenant Isolation & Compliance

1. **Tenant Isolation (`@epicscrum/firebase-tenancy`):**
   - Always validate `business_id` / `org_id` via `assertTenantId` and verify ownership with `assertTenantOwnership` before returning or mutating documents.
   - Never run unscoped Firestore queries on tenant collections.
2. **POPIA Data Minimization:**
   - Never log raw `email`, `phone`, `id_number`, or `vat_number` fields (`popia_pii_log`).
   - Track consent/lawful-basis metadata and retention windows on contact/client records.
3. **SARS & ZAR Precision (`@epicscrum/sa-utils`):**
   - Compute financial totals in integer cents; format with `formatZAR` / `formatCompactZAR` and `formatShortDate` (`DD MMM YYYY`).
4. **Zod Schema Backward-Compatibility:**
   - New Firestore fields must be `.optional()` or `.default(...)` so legacy documents never fail schema parsing.
