---
name: archify-diagram-engine
description: "Interactive architecture, sequence, workflow, data-flow, and state machine diagram generator. Compiles typed JSON intermediate representations into self-contained interactive HTML artifacts."
version: "3.2.0"
category: "documentation"
license: Apache-2.0
---

# Archify Interactive Architecture & Sequence Diagram Engine

The Archify diagram engine enables AI agents and engineers to generate explorable, interactive diagrams with zoom, pan, dark/light theme support, and SVG/WebM export capabilities.

---

## 🏛️ Output Conventions & Statutory Invariants

When generating diagrams with this skill, all agents MUST strictly adhere to the following conventions:

1. **Self-Contained Interactive HTML Destination:**
   - Every compiled diagram must be written to:
     `docs/reference/diagrams/<name>.html`
   - Create parent directory `docs/reference/diagrams/` if it does not yet exist.
2. **Zero Raw SVG or Monolithic Dumps in Markdown:**
   - **NEVER** paste or dump raw unparsed SVG code or massive JSON data directly into Markdown files or Pull Request descriptions.
   - Embed or link the rendered artifact using standard Markdown links:
     `[Interactive Architecture Diagram](docs/reference/diagrams/<name>.html)`
3. **Typed Intermediate JSON Invariant:**
   - Diagrams MUST be authored through the typed JSON intermediate pipeline (`<name>.<type>.json`) before compiling to HTML.
   - Intermediate JSON files live temporarily in `.archify/<type>-<name>/candidate.json` or alongside documentation source contracts.
4. **Non-Execution Invariant in Core CodeSentry:**
   - Do NOT run diagram rendering inside the CodeSentry engine repository itself unless executing consumer validation tests.

---

## 📊 Supported Diagram Types

| Diagram Type | Primary Use Case | Intermediate Pipeline Schema |
| :--- | :--- | :--- |
| **Architecture** | System components, microservices, cloud boundaries, external APIs | `architecture` / `candidate.json` |
| **Sequence** | API call chains, asynchronous events, request-response lifecycles | `sequence` / `candidate.json` |
| **Workflow** | Multi-step user journeys, approval gates, CI/CD pipelines, agent loops | `workflow` / `candidate.json` |
| **Data-Flow** | ETL/ELT pipelines, streaming ingestion, state store updates, data lineage | `dataflow` / `candidate.json` |
| **State Machine** | Document lifecycles, auth states, order status transitions, error states | `lifecycle` / `candidate.json` |

---

## 🛠️ Step-by-Step Agent Execution Workflow

When a user requests a diagram or system visualization:

### 1. Stage the Intermediate JSON Representation
Construct a typed `candidate.json` covering all nodes, boundaries, connections, and metadata:

```json
{
  "meta": {
    "title": "Payment Ingestion Architecture",
    "quality_profile": "showcase"
  },
  "nodes": [
    { "id": "client", "label": "Web Client (Next.js)", "type": "client" },
    { "id": "api", "label": "Payment API Gateway", "type": "service" },
    { "id": "db", "label": "Firestore Cluster", "type": "database" }
  ],
  "connections": [
    { "from": "client", "to": "api", "label": "HTTPS / POST /checkout" },
    { "from": "api", "to": "db", "label": "Scoped Mutation" }
  ]
}
```

### 2. Compile to Interactive HTML
Run the Archify compiler to validate the intermediate schema and generate the standalone HTML:

```bash
# Using the globally installed archify runtime or npx
npx archify finalize <type> .archify/<type>-<slug>/candidate.json docs/reference/diagrams/<slug>.html --quality showcase --json
```

### 3. Verify & Document
- Confirm that `docs/reference/diagrams/<slug>.html` was generated.
- Provide a clean relative link in the relevant Diátaxis documentation file under `docs/reference/` or `docs/how-to/`.

