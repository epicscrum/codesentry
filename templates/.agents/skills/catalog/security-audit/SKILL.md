---
name: cloudflare-security-audit
description: Gatekeeper security guidance and vulnerability audit engine (replaces 05-pentest-ai). Enforces source-first security reviews, demonstrable proof of impact, and outputs structured audit reports to docs/security/audits/.
version: "1.0.0"
category: "security"
license: MIT
---

# 🛡️ Cloudflare Security Audit Gatekeeper

> **Jurisdiction:** Security Judiciary & Penetration Testing Gatekeeper (Sovereign successor to `05-pentest-ai`)  
> **Source Provenance:** Cloudflare `security-audit-skill` (`cloudflare/security-audit-skill`)  
> **Output Destination:** `docs/security/audits/<date>-<scope>-audit.md`

Find real vulnerabilities that violate trust boundaries, provide reproducible source evidence, and deliver the smallest effective fix. This is a source-first, defensive gatekeeper.

---

## 🛑 Statutory Invariant: Proof of Impact Law

A candidate finding without a concrete affected principal, resource, or demonstrable security outcome is **NOT a confirmed finding**:

1. **Demonstrable Proof Required:** Every flagged vulnerability must identify:
   - **Target Principal & Asset:** Exact authenticated role, user session, or data store impacted.
   - **Trust Boundary Violation:** Explicit proof of crossing authorization boundaries (e.g., cross-tenant `business_id` leak, unverified session injection, unauthenticated mutation).
   - **Reproduction Vector:** Minimal reproduction curl, fixture script, or failing test case.
2. **Zero FUD / Hypothetical Vulnerabilities:** Theoretical concerns without observable exploit paths in repository source code must not block PR merges or generate spurious blockers.
3. **Structured Audit Output:** All completed security reviews and full audits must be saved to:
   `docs/security/audits/<YYYY-MM-DD>-<target-system>-audit.md`
   *(Create directory `docs/security/audits/` if not present).*

---

## ⚡ The 6-Phase Security Audit Workflow

When full security audit mode is triggered:

```
[1. Recon & Attack Surface] ──► [2. Threat Modeling] ──► [3. Vulnerability Hunt]
                                                                  │
[6. Gate Sign-Off] ◄── [5. Minimal Remediation] ◄── [4. Proof of Impact]
```

### Phase 1: Reconnaissance & Attack Surface Mapping
- Catalog all external entrypoints: HTTP API routes, Server Actions, WebSocket endpoints, webhooks, CLI arguments.
- Identify auth gates (`verifySession()`, middleware allowlists, role RBAC guards).
- Audit persistence queries for tenant isolation (`business_id` scoping).

### Phase 2: Threat Modeling & Trust Boundaries
- Map untrusted user inputs to downstream persistence, template engines, and shell commands.
- Define boundaries between client/server, compute/credentials, and tenant/tenant.

### Phase 3: Vulnerability Analysis
- Inspect code against the OWASP Top 10 and CodeSentry OP-06 / OP-09 mandates:
  - Multi-tenant data leaks and missing query scopes.
  - SQL / NoSQL / Command injections.
  - Authentication bypasses and JWT/session manipulation.
  - Insecure direct object references (IDOR).
  - Unsanitized HTML rendering (`dangerouslySetInnerHTML`).

### Phase 4: Proof of Impact Demonstration
- Construct an isolated, non-destructive reproduction demonstrating privilege escalation or unauthorized data access.
- Document step-by-step reproduction commands using dummy fixtures.

### Phase 5: Minimal Effective Remediation
- Prescribe the smallest surgical patch resolving the vulnerability at the root seam.
- Avoid architectural rewrites when defensive Zod boundary validation or strict scoping suffices.

### Phase 6: Audit Report Emission
- Compile the final findings report into `docs/security/audits/<date>-<scope>-audit.md`.
- Include finding severity (`🔴 CRITICAL`, `🟠 HIGH`, `🟡 MEDIUM`, `🔵 LOW`), proof trace, impacted files, and verified remediation diff.

