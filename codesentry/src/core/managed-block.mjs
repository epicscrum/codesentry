/**
 * Safe Coexistence & Managed-Block Protocol for `AGENTS.md`.
 * Upserts a delimited block owned by `@epicscrum/codesentry` without clobbering
 * app-owned content or blocks managed by sibling `@epicscrum/*` packages.
 */
import fse from "fs-extra";

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function upsertManagedBlock(existingContent, packageName, version, bodyLines) {
  const beginPrefix = `<!-- BEGIN ${packageName}`;
  const beginTag = `<!-- BEGIN ${packageName} v${version} (managed — do not edit) -->`;
  const endTag = `<!-- END ${packageName} -->`;
  const block = [beginTag, ...bodyLines, endTag].join("\n");

  const pattern = new RegExp(
    `${escapeRegExp(beginPrefix)}[^\\n]*-->[\\s\\S]*?${escapeRegExp(endTag)}`,
    "m"
  );

  if (pattern.test(existingContent)) {
    return existingContent.replace(pattern, block);
  }

  const trimmed = existingContent.trimEnd();
  if (!trimmed) return block + "\n";
  return `${trimmed}\n\n${block}\n`;
}

export async function syncManagedBlockFile(filePath, packageName, version, bodyLines) {
  const existing = (await fse.pathExists(filePath))
    ? await fse.readFile(filePath, "utf8")
    : "# Agent Instructions\n";
  const updated = upsertManagedBlock(existing, packageName, version, bodyLines);
  await fse.writeFile(filePath, updated, "utf8");
}
