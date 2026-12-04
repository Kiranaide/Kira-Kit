import { dirname, join, normalize } from "node:path/posix";
import { packageNameOf, type LocatedImport } from "../registry/extract";
import { libItemNameFromItems } from "../registry/loader";
import {
  BUILTIN_IMPORTS,
  getImports,
  type Check,
  type Finding,
  type ItemMeta,
} from "./types";

function itemNameOf(specifier: string): string {
  return specifier
    .replace(/^@\/(components\/ui|hooks)\//, "")
    .replace(/\.(tsx|ts)$/, "");
}

function relativeLibDepItems(
  fileName: string,
  meta: ItemMeta,
  relative: LocatedImport[],
  items: Map<string, ItemMeta>,
): Array<{ item: string; entry: LocatedImport }> {
  if (!fileName.startsWith("lib/")) return [];

  const ownFiles = new Set(
    meta.files.map((path) => path.replace(/\.(tsx|ts)$/, "")),
  );

  const moduleDir = dirname(fileName.slice("lib/".length));
  const deps: Array<{ item: string; entry: LocatedImport }> = [];

  for (const entry of relative) {
    const resolved = normalize(join(moduleDir, entry.specifier)).replace(
      /\.(tsx|ts)$/,
      "",
    );

    if (ownFiles.has(resolved)) continue;

    const target = items.get(`lib/${resolved}`);

    if (target && target.name !== meta.name) {
      deps.push({ item: target.name, entry });
    }
  }

  return deps;
}

function undeclaredLibImports(
  fileName: string,
  meta: ItemMeta,
  declaredRegistry: Set<string>,
  lib: LocatedImport[],
  relativeDeps: Array<{ item: string; entry: LocatedImport }>,
  items: Map<string, ItemMeta>,
): Finding[] {
  const findings: Finding[] = [];

  for (const entry of lib) {
    const item = libItemNameFromItems(entry.specifier, items);

    if (!item) {
      findings.push({
        checkId: "imports-deps",
        severity: "error",
        file: fileName,
        line: entry.line,
        message: `imports "${entry.specifier}" but no registry:lib item ships this module (check src/lib/registry.json).`,
      });

      continue;
    }

    if (fileName.startsWith("lib/") && meta.name === item) continue;

    if (declaredRegistry.has(`@kira-kit/${item}`)) continue;

    findings.push({
      checkId: "imports-deps",
      severity: "error",
      file: fileName,
      line: entry.line,
      message: `imports "${entry.specifier}" but the registry item does not declare "@kira-kit/${item}" in registryDependencies.`,
    });
  }

  for (const { item, entry } of relativeDeps) {
    if (declaredRegistry.has(`@kira-kit/${item}`)) continue;

    findings.push({
      checkId: "imports-deps",
      severity: "error",
      file: fileName,
      line: entry.line,
      message: `imports "${entry.specifier}" but the registry item does not declare "@kira-kit/${item}" in registryDependencies.`,
    });
  }

  return findings;
}

function undeclaredImports(
  fileName: string,
  meta: ItemMeta,
  external: LocatedImport[],
  internal: LocatedImport[],
  lib: LocatedImport[],
  relativeDeps: Array<{ item: string; entry: LocatedImport }>,
  items: Map<string, ItemMeta>,
): Finding[] {
  const findings: Finding[] = [];
  const declared = new Set(meta.dependencies);
  const declaredRegistry = new Set(meta.registryDependencies);

  for (const entry of external) {
    const pkg = packageNameOf(entry.specifier);

    if (BUILTIN_IMPORTS.has(pkg) || declared.has(pkg)) continue;

    findings.push({
      checkId: "imports-deps",
      severity: "error",
      file: fileName,
      line: entry.line,
      message: `imports "${pkg}" but the registry item does not declare it in dependencies.`,
    });
  }

  for (const entry of internal) {
    const name = itemNameOf(entry.specifier);

    if (declaredRegistry.has(`@kira-kit/${name}`)) continue;

    findings.push({
      checkId: "imports-deps",
      severity: "error",
      file: fileName,
      line: entry.line,
      message: `imports "@kira-kit/${name}" but the registry item does not declare it in registryDependencies.`,
    });
  }

  return [
    ...findings,
    ...undeclaredLibImports(
      fileName,
      meta,
      declaredRegistry,
      lib,
      relativeDeps,
      items,
    ),
  ];
}

function unusedDeclarations(
  fileName: string,
  meta: ItemMeta,
  external: LocatedImport[],
  internal: LocatedImport[],
  lib: LocatedImport[],
  relativeDeps: Array<{ item: string; entry: LocatedImport }>,
  items: Map<string, ItemMeta>,
): Finding[] {
  const findings: Finding[] = [];
  const imported = new Set(external.map((e) => packageNameOf(e.specifier)));

  const importedRegistry = new Set([
    ...internal.map((e) => itemNameOf(e.specifier)),
    ...lib.flatMap((e) => {
      const item = libItemNameFromItems(e.specifier, items);

      return item ? [item] : [];
    }),
    ...relativeDeps.map((dep) => dep.item),
  ]);

  for (const dep of meta.dependencies) {
    if (BUILTIN_IMPORTS.has(dep) || imported.has(dep)) continue;

    findings.push({
      checkId: "imports-deps",
      severity: "error",
      file: fileName,
      message: `declares dependency "${dep}" but no file of this item imports it.`,
    });
  }

  for (const dep of meta.registryDependencies) {
    const name = dep.replace("@kira-kit/", "");

    if (importedRegistry.has(name)) continue;

    findings.push({
      checkId: "imports-deps",
      severity: "error",
      file: fileName,
      message: `declares registry dependency "${dep}" but no file of this item imports it.`,
    });
  }

  return findings;
}

/**
 * Check 1: imports vs declared dependencies, bidirectionally. Bare npm
 * imports must be declared (or be React builtins), internal imports must be
 * `@kira-kit/<name>`, `@/lib/*` imports must map to a registry:lib item, and
 * every declared dependency must actually be used.
 */
export const importsMatchDeps: Check = (file, ctx) => {
  const meta = ctx.items.get(file.name);

  if (!meta) return [];

  const { external, internal, lib, relative } = getImports(file);

  const relativeDeps = relativeLibDepItems(
    file.name,
    meta,
    relative,
    ctx.items,
  );

  // Consumers on lucide still declare tabler in registry metadata; normalize
  // so both check directions compare against the canonical dependency list.
  const normalized =
    ctx.iconLibrary === "lucide"
      ? external.map((entry) =>
          packageNameOf(entry.specifier) === "lucide-react"
            ? {
                ...entry,
                specifier: entry.specifier.replace(
                  /^lucide-react/,
                  "@tabler/icons-react",
                ),
              }
            : entry,
        )
      : external;

  const findings = undeclaredImports(
    file.name,
    meta,
    normalized,
    internal,
    lib,
    relativeDeps,
    ctx.items,
  );

  const itemImports = ctx.uiItemImports?.get(meta.name);

  if (itemImports && file.name !== `ui/${meta.name}`) return findings;

  return [
    ...findings,
    ...unusedDeclarations(
      file.name,
      meta,
      itemImports
        ? itemImports.flatMap((imports) => imports.external)
        : normalized,
      itemImports
        ? itemImports.flatMap((imports) => imports.internal)
        : internal,
      itemImports ? itemImports.flatMap((imports) => imports.lib) : lib,
      relativeDeps,
      ctx.items,
    ),
  ];
};
