import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { ValidationError } from "../../lib/errors";
import { collectSourceFilesInRoots } from "../../lib/fs-walk";
import {
  DEFAULT_REGISTRY_URL,
  KIRA_NAMESPACE,
  findLegacyConfigFile,
  formatInvalidConfigError,
  loadConfig,
  readConfig,
  readLegacyConfig,
  writeConfig,
  type KiraThemeConfig,
  type LegacyComponentsConfig,
} from "../../lib/config";
import { fetchItem as defaultFetchItem } from "../install/client";
import { ensureNpmDeps } from "../install/deps";
import {
  resolveAliasRoots,
  resolveProjectSourceRoots,
  targetForFile,
  type AliasRoots,
} from "../install/targets";
import { KIRA_CONFIG_SCHEMA_URL } from "../registry/build";
import type { RegistryItemPayload } from "../../lib/schemas";
import type { KiraConfig, MigrateOptions } from "../../types";
import { migrateCnSource } from "./cn-codemod";

const LEGACY_CN_SPECIFIERS = [
  "@/lib/cn",
  "@/lib/cn.ts",
  "@/utils/cn",
  "@/helpers/cn",
  "clsx",
  "tailwind-merge",
];

const STANDARD_LIB_ALIAS = "@/lib";

export interface ImportRewrite {
  file: string;
  from: string;
  to: string;
}

export interface DivergentComponent {
  name: string;
  changedFiles: number;
}

export interface MigrationFacts {
  fromLegacyConfigFile: boolean;
  hadLegacyRegistryUrl: boolean;
  alreadyHasNamespace: boolean;
  legacyAlias: boolean;
  legacySchema: boolean;
  legacyFields: boolean;
}

export interface MigrationPlan {
  configPath: string;
  raw: LegacyComponentsConfig;
  facts: MigrationFacts;
  cnRewrites: ImportRewrite[];
}

export interface MigrationOutcome {
  plan: MigrationPlan;
  configUpdated: boolean;
  removedLegacyConfig: boolean;
  rewrittenFiles: number;
  installedCn: boolean;
  divergent: DivergentComponent[];
}

async function planCnRewrites(
  cwd: string,
  sourceRoots: readonly string[],
): Promise<ImportRewrite[]> {
  const files = collectSourceFilesInRoots(sourceRoots);
  const rewrites: ImportRewrite[] = [];

  for (const file of files) {
    const content = await readFile(file, "utf-8");

    for (const specifier of LEGACY_CN_SPECIFIERS) {
      if (
        content.includes(`from "${specifier}"`) ||
        content.includes(`from '${specifier}'`)
      ) {
        rewrites.push({
          file: relative(cwd, file),
          from: specifier,
          to: "cn",
        });
      }
    }
  }

  return rewrites;
}

async function countChangedFiles(
  cwd: string,
  roots: AliasRoots,
  item: RegistryItemPayload,
): Promise<number> {
  let changed = 0;

  for (const registryFile of item.files ?? []) {
    if (
      !registryFile.path.endsWith(".tsx") &&
      !registryFile.path.endsWith(".ts")
    )
      continue;

    const localPath = targetForFile(registryFile, item.type, roots, cwd);
    let localContent: string;

    try {
      localContent = await readFile(localPath, "utf-8");
    } catch {
      continue;
    }

    if (localContent.trim() !== registryFile.content.trim()) changed += 1;
  }

  return changed;
}

async function findDivergentComponents(
  options: MigrateOptions,
): Promise<DivergentComponent[]> {
  const fetchRegistryItem = options.fetchItem ?? defaultFetchItem;
  const config = readConfig(options.cwd);

  const ctx = {
    cwd: options.cwd,
    registries: config?.registries,
  };

  const roots = resolveAliasRoots(options.cwd, config, { quiet: true });
  let localNames: string[];

  try {
    localNames = (await readdir(roots.ui)).filter((n) => n.endsWith(".tsx"));
  } catch {
    return [];
  }

  const divergent: DivergentComponent[] = [];

  for (const file of localNames) {
    const name = file.replace(/\.tsx$/, "");

    if (name === "index" || name === "registry") continue;

    let item: RegistryItemPayload;

    try {
      item = await fetchRegistryItem(`@kira-kit/${name}`, ctx);
    } catch {
      continue;
    }

    const changed = await countChangedFiles(options.cwd, roots, item);

    if (changed > 0) divergent.push({ name, changedFiles: changed });
  }

  return divergent;
}

const LEGACY_TOP_LEVEL_KEYS: ReadonlyArray<keyof LegacyComponentsConfig> = [
  "tailwind",
  "style",
  "tsx",
  "baseColor",
  "font",
  "fontDisplay",
  "fontMono",
  "fontPreset",
  "radius",
  "surface",
  "menuColor",
  "menuAccent",
];

const LEGACY_THEME_KEYS: ReadonlyArray<
  keyof Pick<
    KiraThemeConfig,
    "font" | "fontDisplay" | "fontMono" | "fontPreset" | "radius" | "surface"
  >
> = ["font", "fontDisplay", "fontMono", "fontPreset", "radius", "surface"];

type RawAliases = NonNullable<KiraConfig["aliases"]>;

function hasLegacyFields(
  raw: LegacyComponentsConfig,
  aliases: RawAliases,
): boolean {
  return (
    aliases.utils !== undefined ||
    LEGACY_TOP_LEVEL_KEYS.some((key) => raw[key] !== undefined)
  );
}

function configFacts(
  raw: LegacyComponentsConfig,
  fromLegacyConfigFile: boolean,
): MigrationFacts {
  const aliases: RawAliases = raw.aliases ?? {};
  const schema = raw.$schema ?? "";

  return {
    fromLegacyConfigFile,
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- legacy registryUrl may be any JSON value; only a string counts as present
    hadLegacyRegistryUrl: typeof raw.registryUrl === "string",
    alreadyHasNamespace: KIRA_NAMESPACE in (raw.registries ?? {}),
    legacyAlias: aliases.lib === "@/lib/cn",
    legacySchema:
      schema.includes("ui.shadcn.com") ||
      schema.includes("/schema/components.json"),
    legacyFields: hasLegacyFields(raw, aliases),
  };
}

function resolveRegistryUrl(
  raw: LegacyComponentsConfig,
  facts: MigrationFacts,
): string {
  // SAFETY: hadLegacyRegistryUrl was set by `typeof raw.registryUrl === "string"`.
  const existing = facts.hadLegacyRegistryUrl
    ? (raw.registryUrl as string)
    : raw.registries?.[KIRA_NAMESPACE];

  if (!existing) return DEFAULT_REGISTRY_URL;

  return existing.endsWith("/{name}.json")
    ? existing
    : `${existing.replace(/\/$/, "")}/{name}.json`;
}

function cleanAliases(
  aliases: KiraConfig["aliases"],
  legacyAlias: boolean,
): KiraConfig["aliases"] {
  if (!aliases) return undefined;

  const { utils: _droppedUtils, ...rest } = aliases;

  if (legacyAlias) rest.lib = STANDARD_LIB_ALIAS;

  return Object.keys(rest).length > 0 ? rest : undefined;
}

function buildMigratedTheme(
  raw: LegacyComponentsConfig,
): KiraThemeConfig | undefined {
  const merged: KiraThemeConfig = {
    ...raw.theme,
  };

  const baseColor =
    raw.theme?.baseColor ?? raw.baseColor ?? raw.tailwind?.baseColor;

  if (baseColor) merged.baseColor = baseColor;

  for (const key of LEGACY_THEME_KEYS) {
    const value = raw[key];

    if (value && !merged[key]) merged[key] = value;
  }

  return Object.keys(merged).length > 0 ? merged : undefined;
}

function buildMigratedConfig(
  raw: LegacyComponentsConfig,
  facts: MigrationFacts,
): KiraConfig {
  const {
    style: _style,
    tsx: _tsx,
    baseColor: _baseColor,
    font: _font,
    fontDisplay: _fontDisplay,
    fontMono: _fontMono,
    fontPreset: _fontPreset,
    radius: _radius,
    surface: _surface,
    tailwind,
    theme: _theme,
    registryUrl: _registryUrl,
    menuColor: _menuColor,
    menuAccent: _menuAccent,
    aliases,
    registries,
    ...rest
  } = raw;

  const next: KiraConfig = {
    ...rest,
    $schema: KIRA_CONFIG_SCHEMA_URL,
  };

  const css = raw.css ?? tailwind?.css;

  if (css) next.css = css;

  const theme = buildMigratedTheme(raw);

  if (theme) next.theme = theme;

  const cleanedAliases = cleanAliases(aliases, facts.legacyAlias);

  if (cleanedAliases) next.aliases = cleanedAliases;

  next.registries = {
    ...registries,
    [KIRA_NAMESPACE]: resolveRegistryUrl(raw, facts),
  };

  return next;
}

export async function planMigration(
  options: MigrateOptions,
): Promise<MigrationPlan> {
  const loaded = loadConfig(options.cwd);

  if (loaded.status === "missing") {
    throw new ValidationError(
      "No kira-kit.json or legacy components.json found.",
      "Run `kira-kit init` first to generate kira-kit.json.",
    );
  }

  if (loaded.status === "invalid") {
    throw formatInvalidConfigError(loaded);
  }

  const fromLegacyConfigFile = loaded.status === "legacy";

  const raw: LegacyComponentsConfig =
    loaded.status === "legacy" ? readLegacyConfig(loaded.path) : loaded.config;

  const facts = configFacts(raw, fromLegacyConfigFile);
  const migratedConfig = buildMigratedConfig(raw, facts);
  const sourceRoots = resolveProjectSourceRoots(options.cwd, migratedConfig);
  const cnRewrites = await planCnRewrites(options.cwd, sourceRoots);

  return { configPath: loaded.path, raw, facts, cnRewrites };
}

function needsConfigUpdate(facts: MigrationFacts): boolean {
  return (
    facts.fromLegacyConfigFile ||
    facts.hadLegacyRegistryUrl ||
    !facts.alreadyHasNamespace ||
    facts.legacyAlias ||
    facts.legacySchema ||
    facts.legacyFields
  );
}

async function updateRegistryConfig(
  options: MigrateOptions,
  plan: MigrationPlan,
): Promise<{ configUpdated: boolean; removedLegacyConfig: boolean }> {
  const { raw, facts } = plan;
  let configUpdated = false;

  if (needsConfigUpdate(facts)) {
    const migrated = buildMigratedConfig(raw, facts);

    writeConfig(options.cwd, migrated);
    configUpdated = true;
  }

  const legacyPath = findLegacyConfigFile(options.cwd);
  let removedLegacyConfig = false;

  if (legacyPath) {
    await rm(legacyPath, { force: true });
    removedLegacyConfig = true;
  }

  return { configUpdated, removedLegacyConfig };
}

async function applyCnRewrites(
  options: MigrateOptions,
  cnRewrites: ImportRewrite[],
): Promise<{ rewrittenFiles: number; installedCn: boolean }> {
  const uniqueFiles = [...new Set(cnRewrites.map((r) => r.file))];

  for (const relPath of uniqueFiles) {
    const fullPath = resolve(options.cwd, relPath);
    const content = await readFile(fullPath, "utf-8");

    await writeFile(fullPath, migrateCnSource(content), "utf-8");
  }

  if (uniqueFiles.length === 0) {
    return { rewrittenFiles: 0, installedCn: false };
  }

  const installedCn = await ensureNpmDeps(
    options.cwd,
    ["cn"],
    { yes: options.yes },
    options.installer,
  );

  return { rewrittenFiles: uniqueFiles.length, installedCn };
}

/** Plan and optionally apply all Kira Kit migrations in `options.cwd`. */
export async function runMigration(
  options: MigrateOptions,
): Promise<MigrationOutcome> {
  const plan = await planMigration(options);

  if (options.dryRun) {
    return {
      plan,
      configUpdated: false,
      removedLegacyConfig: false,
      rewrittenFiles: 0,
      installedCn: false,
      divergent: [],
    };
  }

  const { configUpdated, removedLegacyConfig } = await updateRegistryConfig(
    options,
    plan,
  );

  const { rewrittenFiles, installedCn } = await applyCnRewrites(
    options,
    plan.cnRewrites,
  );

  const divergent = options.yes ? [] : await findDivergentComponents(options);

  return {
    plan,
    configUpdated,
    removedLegacyConfig,
    rewrittenFiles,
    installedCn,
    divergent,
  };
}
