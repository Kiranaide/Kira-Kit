import { dirname, join, normalize } from "node:path/posix";
import { libItemNameFromItems } from "../registry/loader";
import type { LocatedImport } from "../registry/extract";
import { getImports, type Check, type Finding, type ItemMeta } from "./types";

function checkRelativeLibImports(
  fileName: string,
  meta: ItemMeta,
  relative: LocatedImport[],
  items: Map<string, ItemMeta>,
): Finding[] {
  const ownFiles = new Set(
    meta.files.map((path) => path.replace(/\.(tsx|ts)$/, "")),
  );

  const declaredRegistry = new Set(meta.registryDependencies);
  const moduleDir = dirname(fileName.slice("lib/".length));
  const findings: Finding[] = [];

  for (const entry of relative) {
    const resolved = normalize(join(moduleDir, entry.specifier)).replace(
      /\.(tsx|ts)$/,
      "",
    );

    if (ownFiles.has(resolved)) continue;

    const siblingTarget = items.get(`lib/${resolved}`);

    if (
      siblingTarget &&
      declaredRegistry.has(`@kira-kit/${siblingTarget.name}`)
    ) {
      continue;
    }

    findings.push({
      checkId: "lib-resolution",
      severity: "error",
      file: fileName,
      line: entry.line,
      message: `relative import "${entry.specifier}" resolves outside the files shipped by this lib item.`,
    });
  }

  return findings;
}

/**
 * Check 13: registry:lib integrity. Lib files must not depend on ui/hook
 * items (layering), relative imports must stay inside the item's own files or
 * target a declared sibling registry:lib dependency, and every `@/lib/*`
 * import must reference a registered lib item.
 */
export const libResolution: Check = (file, ctx) => {
  if (!file.name.startsWith("lib/")) return [];

  const meta = ctx.items.get(file.name);

  if (!meta) return [];

  const { internal, lib, relative } = getImports(file);

  const findings: Finding[] = internal.map((entry) => ({
    checkId: "lib-resolution",
    severity: "error",
    file: file.name,
    line: entry.line,
    message: `lib module imports "${entry.specifier}" — lib items must not depend on ui/hook registry items.`,
  }));

  findings.push(
    ...checkRelativeLibImports(file.name, meta, relative, ctx.items),
  );

  for (const entry of lib) {
    const item = libItemNameFromItems(entry.specifier, ctx.items);

    if (item && ctx.items.has(item)) continue;

    findings.push({
      checkId: "lib-resolution",
      severity: "error",
      file: file.name,
      line: entry.line,
      message: `lib import "${entry.specifier}" is not a registered registry:lib item.`,
    });
  }

  return findings;
};
