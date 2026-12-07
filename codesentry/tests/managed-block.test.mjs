import assert from "node:assert/strict";
import test from "node:test";
import { upsertManagedBlock } from "../src/core/managed-block.mjs";

test("upsertManagedBlock inserts block without clobbering existing content or sibling blocks", () => {
  const initial = [
    "# App AGENTS.md",
    "",
    "<!-- BEGIN @epicscrum/agent-framework v1.0.0 (managed — do not edit) -->",
    "- **Workflow Topology:** `dual-agent-loop`",
    "<!-- END @epicscrum/agent-framework -->",
    "",
    "## App-Specific Rules",
    "- SARS compliance",
  ].join("\n");

  const inserted = upsertManagedBlock(initial, "@epicscrum/codesentry", "3.0.0", [
    "- **Static Analysis:** `.agents/managed/codesentry/`",
  ]);

  assert.match(inserted, /<!-- BEGIN @epicscrum\/agent-framework/);
  assert.match(inserted, /## App-Specific Rules/);
  assert.match(inserted, /<!-- BEGIN @epicscrum\/codesentry v3\.0\.0/);

  const updated = upsertManagedBlock(inserted, "@epicscrum/codesentry", "3.1.0", [
    "- **Static Analysis:** updated",
  ]);

  assert.equal((updated.match(/BEGIN @epicscrum\/codesentry/g) ?? []).length, 1);
  assert.match(updated, /v3\.1\.0/);
  assert.match(updated, /- \*\*Static Analysis:\*\* updated/);
});
