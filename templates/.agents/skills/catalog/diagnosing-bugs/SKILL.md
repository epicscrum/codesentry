---
name: diagnosing-bugs
description: Structured 6-phase defect triage loop for hard bugs and performance regressions, integrated into the 80/20 maintenance cadence (Sprint Loop 4).
version: "2.0.0"
category: "debugging"
license: MIT
---

# 🔍 Diagnosing Bugs: The 6-Phase Defect Triage Loop

> **Jurisdiction:** Lead Architect / Builder Defect Resolution
> **Cadence Integration:** 20% Maintenance Sprint Loop 4 (`EPIC-AUDIT` / `EPIC-VARIOUS`)
> **Source Provenance:** Matt Pocock (`mattpocock/skills/diagnosing-bugs`)

This skill codifies the **6-phase defect triage loop** applied during the **20% maintenance cadence**. When tackling backlog regressions or high-priority defects, do not guess or edit randomly: build an undeniable feedback loop first.

---

## ⚡ The 6-Phase Triage Loop

```
[1. Feedback Loop] ──► [2. Form Hypotheses] ──► [3. Instrument & Bisect]
                                                          │
[6. Retest & Lock] ◄── [5. Minimal Fix]     ◄── [4. Root Cause]
```

### Phase 1: Build a Deterministic Feedback Loop

- Construct a fast, deterministic, repeatable command that reproduces the failure (unit test, curl command, Playwright script, or fixture replay).
- A 2-second deterministic test is a superpower; do not move to hypothesis generation without a red-capable loop.

### Phase 2: Form Hypotheses

- State explicit, testable hypotheses explaining why the failure occurs based on source evidence.
- Rank hypotheses by likelihood and refutation speed.

### Phase 3: Instrument & Bisect

- Add temporary non-invasive logging or use `git bisect` to locate the exact commit or state boundary that introduced the bug.
- Redact all credentials and secrets before displaying test output.

### Phase 4: Identify Root Cause

- Isolate the single underlying condition (race condition, state mutation, serialization mismatch, unhandled null).

### Phase 5: Implement Minimal Fix

- Make the smallest surgical change that resolves the defect at the root seam.
- Avoid large-scale refactors during defect remediation; preserve C74 line ceilings.

### Phase 6: Retest & Lock

- Run the deterministic feedback loop from Phase 1 to verify it turns green (Exit Code 0).
- Lock in the fix with a permanent unit/integration test to prevent regressions.
