import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import * as ts from "typescript";
import {
  bootScreenFrameworkMeta,
  fullStackCode,
  moduleMeta,
  routerAdapterMeta,
  routeLoadingStartShellCode,
  routeLoadingTanStackCode,
  routeLoadingViteCode,
  routeTransitionRouterMeta,
  routeTransitionViewTransitionCode,
  themeFoucScriptCode,
  themeProviderRootCode,
  themeProviderUsageCode,
  TOAST_OPTIMISTIC_EXTRA_ITEMS,
  toastOptimisticCode,
  toastRootCode,
  toastUsageCode,
  tooltipProviderRootCode,
  tooltipProviderUsageCode,
} from "@/components/docs/segmented-installation-data";

interface RegistryItemRecord {
  name: string;
  type: string;
  registryDependencies?: string[];
  files?: Array<{ path: string }>;
}

const REPO_ROOT = resolve(import.meta.dir, "../../..");

function loadAllRegistryItems(): Map<
  string,
  { item: RegistryItemRecord; originDir: string }
> {
  const rootPath = join(REPO_ROOT, "registry.json");

  // SAFETY: root registry.json is validated by packages/cli on every build.
  const root = JSON.parse(readFileSync(rootPath, "utf-8")) as {
    include?: string[];
    items?: RegistryItemRecord[];
  };

  const map = new Map<
    string,
    { item: RegistryItemRecord; originDir: string }
  >();

  for (const include of root.include ?? []) {
    const includePath = join(REPO_ROOT, include);

    // SAFETY: each included registry JSON matches SourceRegistry schema.
    const included = JSON.parse(readFileSync(includePath, "utf-8")) as {
      items?: RegistryItemRecord[];
    };

    for (const item of included.items ?? []) {
      map.set(item.name, { item, originDir: dirname(includePath) });
    }
  }

  for (const item of root.items ?? []) {
    if (!map.has(item.name)) {
      map.set(item.name, { item, originDir: REPO_ROOT });
    }
  }

  return map;
}

function shippedModuleClosure(
  itemNames: readonly string[],
  registry: Map<string, { item: RegistryItemRecord; originDir: string }>,
): Set<string> {
  const visited = new Set<string>();
  const shipped = new Set<string>();
  const stack = [...itemNames];

  while (stack.length > 0) {
    const name = stack.pop();

    if (!name || visited.has(name)) continue;

    visited.add(name);

    const record = registry.get(name);

    expect(record, `Unknown registry item "${name}"`).toBeDefined();

    if (!record) continue;

    for (const file of record.item.files ?? []) {
      const abs = join(record.originDir, file.path);

      const rel = abs
        .slice(REPO_ROOT.length + 1)
        .replaceAll("\\", "/")
        .replace(/\.(tsx|ts)$/, "");

      if (rel.startsWith("src/")) {
        shipped.add(`@/${rel.slice("src/".length)}`);
      }
    }

    for (const dep of record.item.registryDependencies ?? []) {
      stack.push(dep.replace(/^@kira-kit\//, ""));
    }
  }

  return shipped;
}

function extractInternalImports(code: string): string[] {
  const sf = ts.createSourceFile(
    "snippet.tsx",
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

  const specifiers: string[] = [];

  const visit = (node: ts.Node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const spec = node.moduleSpecifier.text;

      if (
        spec.startsWith("@/components/ui/") ||
        spec.startsWith("@/hooks/") ||
        spec.startsWith("@/lib/")
      ) {
        specifiers.push(spec.replace(/\.(tsx|ts)$/, ""));
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);

  return specifiers;
}

const RECIPE_SNIPPETS: ReadonlyArray<{
  label: string;
  items: readonly string[];
  code: string;
}> = [
  {
    label: "theme-provider:root",
    items: moduleMeta["theme-provider"].items,
    code: themeProviderRootCode,
  },
  {
    label: "theme-provider:usage",
    items: moduleMeta["theme-provider"].items,
    code: themeProviderUsageCode,
  },
  {
    label: "theme-provider:fouc",
    items: moduleMeta["theme-provider"].items,
    code: themeFoucScriptCode,
  },
  {
    label: "tooltip:root",
    items: moduleMeta.tooltip.items,
    code: tooltipProviderRootCode,
  },
  {
    label: "tooltip:usage",
    items: moduleMeta.tooltip.items,
    code: tooltipProviderUsageCode,
  },
  ...Object.entries(routerAdapterMeta).map(([key, meta]) => ({
    label: `sidebar:${key}`,
    items: moduleMeta.sidebar.items,
    code: meta.code,
  })),
  {
    label: "toast:root",
    items: moduleMeta.toast.items,
    code: toastRootCode,
  },
  {
    label: "toast:optimistic",
    items: [...moduleMeta.toast.items, ...TOAST_OPTIMISTIC_EXTRA_ITEMS],
    code: toastOptimisticCode,
  },
  {
    label: "toast:usage",
    items: moduleMeta.toast.items,
    code: toastUsageCode,
  },
  ...Object.entries(routeTransitionRouterMeta).map(([key, meta]) => ({
    label: `route-transition:${key}`,
    items: moduleMeta["route-transition"].items,
    code: meta.code,
  })),
  {
    label: "route-transition:view-transition",
    items: moduleMeta["route-transition"].items,
    code: routeTransitionViewTransitionCode,
  },
  {
    label: "route-loading:start-shell",
    items: moduleMeta["route-loading"].items,
    code: routeLoadingStartShellCode,
  },
  {
    label: "route-loading:tanstack",
    items: moduleMeta["route-loading"].items,
    code: routeLoadingTanStackCode,
  },
  {
    label: "route-loading:vite",
    items: moduleMeta["route-loading"].items,
    code: routeLoadingViteCode,
  },
  ...Object.entries(bootScreenFrameworkMeta).map(([key, meta]) => ({
    label: `route-loading:boot:${key}`,
    items: moduleMeta["route-loading"].items,
    code: meta.code,
  })),
  {
    label: "full-stack",
    items: moduleMeta["full-stack"].items,
    code: fullStackCode,
  },
];

describe("installation recipes import closure", () => {
  const registry = loadAllRegistryItems();

  it("derives every segment command from its declared items list", () => {
    for (const meta of Object.values(moduleMeta)) {
      expect(meta.command).toBe(
        `{runner} kira-kit add ${meta.items.join(" ")}`,
      );
    }
  });

  it("every snippet's @/components/ui, @/hooks, and @/lib imports resolve inside its installed closure", () => {
    for (const recipe of RECIPE_SNIPPETS) {
      const closure = shippedModuleClosure(recipe.items, registry);
      const imports = extractInternalImports(recipe.code);

      for (const spec of imports) {
        expect(
          closure.has(spec),
          `Recipe "${recipe.label}" imports "${spec}" which is not installed by [${recipe.items.join(", ")}]`,
        ).toBe(true);
      }
    }
  });
});
