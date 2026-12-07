---
name: grill-me
description: Pre-epic scoping interview to relentlessly grill the human architect on assumptions, design trees, and runtime trade-offs before implementation.
version: "2.0.0"
category: "scoping"
license: MIT
---

# 🎯 Pre-Epic Architectural Scoping: The Relentless Interview

> **Jurisdiction:** Scoping Gatekeeper & Architectural Alignment  
> **Source Provenance:** Matt Pocock (`mattpocock/skills/grill-me`)  
> **Target Persona:** Antigravity Gemini (AGem) & Human Architect (Colin)

Before authoring a new epic spec or staging `.agent-relay/DISPATCH.json`, the agent must **relentlessly interview the human architect**. Stress-test every assumption, explore alternative branches, and clarify runtime trade-offs (e.g., Rust backend performance vs. Next.js iteration velocity, client vs. server component placement, SQLite vs. Firestore persistence).

---

## 🌳 The Design Tree & Decision Frontier

Map the feature scope as a **design tree**: every core decision branches into secondary architectural choices.

1. **The Frontier:** The set of open decisions whose prerequisites are already settled.
2. **Batch Rounds:** Present the entire current frontier in a single structured round. Number each question, state the concrete trade-off, and provide your recommended answer.
3. **Wait for Input:** Do not start coding, generate wrappers, or assume answers to open questions.

---

## 📋 Round Formatting Standard

Format each round clearly for the human architect:

```markdown
❓ **Q1 — <Decision Title / Seam>**: 
<Context on the trade-off, concrete architectural alternatives (Option A vs. Option B), performance/maintainability implications>

➡️ **Recommended Answer:** (Option A) ...

---

❓ **Q2 — <Runtime Boundary / Contract>**: 
<Description of payload boundary, persistence contract, or client/server boundary>

➡️ **Recommended Answer:** (Recommended) ...
```

---

## ⚡ Statutory Execution Laws

1. **Facts vs. Decisions:**
   - **Facts** are the agent's job: inspect repository files, packages, schemas, and configurations autonomously before asking. Never ask the user a question whose answer is discoverable in the repository.
   - **Decisions** are the architect's prerogative: trade-offs between speed, complexity, dependencies, and business rules belong to Colin.
2. **Completion Criterion:**
   - The scoping phase is complete ONLY when the frontier is empty: every branch of the design tree has been visited and confirmed.
   - Once aligned, the Architect promotes the agreed scope to a v2.0.0 binary epic specification and stages `.agent-relay/DISPATCH.json`.
