/**
 * Maintainer bootstrap: regenerates the source registry JSONs with files,
 * dependencies, and registryDependencies extracted programmatically.
 * Curated titles/descriptions/categories come from a metadata JSON and are
 * left intact on reruns. Usage: `bun run scripts/scaffold-sources.ts`.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { extractImports, packageNameOf } from "../src/core/registry/extract";
import {
  libItemNameFromItems,
  loadItemMetaMap,
} from "../src/core/registry/loader";
import type { ItemMeta } from "../src/core/checks/types";
import type { SourceRegistryItem } from "../src/lib/schemas";

const REPO_ROOT = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "../../..",
);

const METADATA_PATH = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "registry-metadata.json",
);

/** npm packages every UI item implicitly relies on but should NOT declare. */
const IMPLICIT_DEPS = new Set(["react", "react-dom", "@types/react"]);

type Metadata = Record<
  string,
  { title: string; description: string; categories: string[] }
>;

function loadMetadata(): Metadata {
  if (!existsSync(METADATA_PATH)) return {};

  // SAFETY: registry-metadata.json is a curated maintainer file whose entries are exactly title/description/categories triples.
  return JSON.parse(readFileSync(METADATA_PATH, "utf-8")) as Metadata;
}

interface ScaffoldItem {
  name: string;
  type: "registry:ui" | "registry:hook";
  title: string;
  description: string;
  categories: string[];
  dependencies?: string[];
  registryDependencies?: string[];
  files: Array<{ path: string; type: "registry:ui" | "registry:hook" }>;
  css?: string;
  cssVars?: SourceRegistryItem["cssVars"];
  docs?: string;
}

/** Curated fields the scaffold does not compute; carried over on reruns. */
function loadExistingItems(dir: string): Map<string, SourceRegistryItem> {
  const path = join(dir, "registry.json");

  if (!existsSync(path)) return new Map();

  // SAFETY: registry.json is this script's own output, validated by the
  // registry loader on every build; only curated fields are read back.
  const parsed = JSON.parse(readFileSync(path, "utf-8")) as {
    items?: SourceRegistryItem[];
  };

  return new Map((parsed.items ?? []).map((item) => [item.name, item]));
}

/** Curated fields the scaffold does not compute; carried over on reruns. */
function curatedFields(
  prior: SourceRegistryItem | undefined,
): Pick<ScaffoldItem, "css" | "cssVars" | "docs"> {
  const curated: Pick<ScaffoldItem, "css" | "cssVars" | "docs"> = {};

  if (prior?.css !== undefined) curated.css = prior.css;

  if (prior?.cssVars !== undefined) curated.cssVars = prior.cssVars;

  if (prior?.docs !== undefined) curated.docs = prior.docs;

  return curated;
}

function itemFiles(
  entry: string,
  type: "registry:ui" | "registry:hook",
  prior: SourceRegistryItem | undefined,
) {
  const paths = prior?.files?.map((file) => file.path) ?? [];

  return (paths.length > 1 ? paths : [entry]).map((path) => ({ path, type }));
}

function buildItem(
  entry: string,
  dir: string,
  type: "registry:ui" | "registry:hook",
  filesGlob: (name: string, ext: string) => string,
  metadata: Metadata,
  existing: Map<string, SourceRegistryItem>,
  itemMeta: Map<string, ItemMeta>,
): ScaffoldItem {
  const name = entry.replace(/\.(tsx|ts)$/, "");
  const ext = entry.slice(name.length);
  const prior = existing.get(name);
  const files = itemFiles(filesGlob(name, ext), type, prior);

  const imports = files.map(({ path }) =>
    extractImports(readFileSync(join(dir, path), "utf-8"), path),
  );

  const external = imports.flatMap((source) => source.external);
  const internal = imports.flatMap((source) => source.internal);
  const lib = imports.flatMap((source) => source.lib);

  const dependencies = [
    ...new Set(
      external
        .map((imp) => packageNameOf(imp.specifier))
        .filter((pkg) => !IMPLICIT_DEPS.has(pkg)),
    ),
  ].sort();

  const registryDependencies = [
    ...new Set([
      ...internal.map(
        (imp) => `@kira-kit/${imp.specifier.replace(/.*\//, "")}`,
      ),
      ...lib.flatMap((imp) => {
        const item = libItemNameFromItems(imp.specifier, itemMeta);

        return item ? [`@kira-kit/${item}`] : [];
      }),
    ]),
  ].sort();

  const meta = metadata[name];

  const item: Omit<ScaffoldItem, "files"> = {
    name,
    type,
    title: meta?.title ?? name,
    description:
      meta?.description ?? `TODO: write a real description for ${name}.`,
    categories: meta?.categories ?? [],
  };

  if (dependencies.length > 0) item.dependencies = dependencies;

  if (registryDependencies.length > 0)
    item.registryDependencies = registryDependencies;

  return {
    ...item,
    files: [...new Map(files.map((f) => [f.path, f])).values()].sort((a, b) =>
      a.path.localeCompare(b.path),
    ),
    ...curatedFields(prior),
  };
}

async function buildItems(
  dir: string,
  type: "registry:ui" | "registry:hook",
  filesGlob: (name: string, ext: string) => string,
  itemMeta: Map<string, ItemMeta>,
): Promise<ScaffoldItem[]> {
  const metadata = loadMetadata();
  const existing = loadExistingItems(dir);

  const supportFiles = new Set(
    [...existing.values()].flatMap((item) =>
      (item.files && item.files.length > 1 ? item.files : [])
        .map((file) => file.path)
        .filter((path) => path.replace(/\.(tsx|ts)$/, "") !== item.name),
    ),
  );

  const entries = readdirSync(dir).filter(
    (file) =>
      /\.tsx?$/.test(file) &&
      !/\.test\.tsx?$/.test(file) &&
      !supportFiles.has(file),
  );

  const items: ScaffoldItem[] = [];

  for (const entry of entries) {
    items.push(
      buildItem(entry, dir, type, filesGlob, metadata, existing, itemMeta),
    );
  }

  items.sort((a, b) => a.name.localeCompare(b.name));

  return items;
}

async function main() {
  const itemMeta = loadItemMetaMap(REPO_ROOT);

  const uiItems = await buildItems(
    join(REPO_ROOT, "src/components/ui"),
    "registry:ui",
    (name, ext) => `${name}${ext}`,
    itemMeta,
  );

  const hookItems = await buildItems(
    join(REPO_ROOT, "src/hooks"),
    "registry:hook",
    (name, ext) => `${name}${ext}`,
    itemMeta,
  );

  const uiRegistry = {
    items: uiItems,
  };

  const hooksRegistry = {
    items: hookItems,
  };

  writeFileSync(
    join(REPO_ROOT, "src/components/ui/registry.json"),
    JSON.stringify(uiRegistry, null, 2) + "\n",
    "utf-8",
  );
  writeFileSync(
    join(REPO_ROOT, "src/hooks/registry.json"),
    JSON.stringify(hooksRegistry, null, 2) + "\n",
    "utf-8",
  );
  console.log(
    `Wrote ${uiItems.length} ui items and ${hookItems.length} hook items.`,
  );
}

await main();
