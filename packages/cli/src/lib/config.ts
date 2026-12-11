import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { KiraConfig } from "../types";
import { ValidationError } from "./errors";
import {
  CONFIG_FILENAME,
  DEFAULT_REGISTRY_URL,
  KIRA_NAMESPACE,
  LEGACY_CONFIG_FILENAME,
  kiraConfigSchema,
} from "./schemas";

export {
  CONFIG_FILENAME,
  DEFAULT_REGISTRY_URL,
  KIRA_NAMESPACE,
  LEGACY_CONFIG_FILENAME,
};

/** Theme section inside kira-kit.json, derived directly from kiraConfigSchema. */
export type KiraThemeConfig = NonNullable<KiraConfig["theme"]>;

/** Legacy pre-0.6.0 `components.json` shape accepted by `kira-kit migrate`. */
export interface LegacyComponentsConfig extends KiraConfig {
  style?: string;
  tsx?: boolean;
  baseColor?: string;
  font?: string;
  fontDisplay?: string;
  fontMono?: string;
  fontPreset?: string;
  radius?: string;
  surface?: string;
  tailwind?: {
    config?: string;
    css?: string;
    baseColor?: string;
    cssVariables?: boolean;
    prefix?: string;
  };
  menuColor?: string;
  menuAccent?: string;
  registryUrl?: string;
}

export type ConfigLoadResult =
  | { status: "valid"; path: string; config: KiraConfig }
  | { status: "missing" }
  | { status: "legacy"; path: string }
  | {
      status: "invalid";
      path: string;
      kind: "syntax" | "schema";
      message: string;
    };

export function findConfigFile(cwd: string): string | null {
  const path = join(cwd, CONFIG_FILENAME);

  return existsSync(path) ? path : null;
}

export function findLegacyConfigFile(cwd: string): string | null {
  const path = join(cwd, LEGACY_CONFIG_FILENAME);

  return existsSync(path) ? path : null;
}

function formatZodIssue(
  issue: { path: PropertyKey[]; message: string } | undefined,
): string {
  if (!issue) return "Invalid configuration schema.";

  const field = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";

  return `${field}${issue.message}`;
}

export function formatInvalidConfigError(
  invalid: Extract<ConfigLoadResult, { status: "invalid" }>,
): ValidationError {
  const label =
    invalid.kind === "syntax" ? "Invalid JSON in" : "Invalid configuration in";

  return new ValidationError(
    `${label} ${invalid.path}: ${invalid.message}`,
    `Fix or delete ${CONFIG_FILENAME}, then retry.`,
  );
}

/**
 * Load configuration from `cwd` without collapsing missing, legacy, and
 * corrupt states together.
 */
export function loadConfig(cwd: string): ConfigLoadResult {
  const configPath = findConfigFile(cwd);

  if (!configPath) {
    const legacyPath = findLegacyConfigFile(cwd);

    return legacyPath
      ? { status: "legacy", path: legacyPath }
      : { status: "missing" };
  }

  let parsedJson: unknown;

  try {
    const raw = readFileSync(configPath, "utf-8").replace(/^\uFEFF/, "");
    parsedJson = JSON.parse(raw);
  } catch (error) {
    return {
      status: "invalid",
      path: configPath,
      kind: "syntax",
      message: error instanceof Error ? error.message : String(error),
    };
  }

  const parsed = kiraConfigSchema.safeParse(parsedJson);

  if (!parsed.success) {
    return {
      status: "invalid",
      path: configPath,
      kind: "schema",
      message: formatZodIssue(parsed.error.issues[0]),
    };
  }

  return { status: "valid", path: configPath, config: parsed.data };
}

/**
 * Read `kira-kit.json` when present. Throws a diagnostic ValidationError if
 * `kira-kit.json` exists with invalid JSON or schema errors.
 */
export function readConfig(cwd: string): KiraConfig | null {
  const loaded = loadConfig(cwd);

  if (loaded.status === "invalid") throw formatInvalidConfigError(loaded);

  return loaded.status === "valid" ? loaded.config : null;
}

/** Require a valid `kira-kit.json`; throws actionable ValidationErrors otherwise. */
export function requireConfig(cwd: string): KiraConfig {
  const loaded = loadConfig(cwd);

  if (loaded.status === "valid") return loaded.config;

  if (loaded.status === "invalid") throw formatInvalidConfigError(loaded);

  if (loaded.status === "legacy") {
    throw new ValidationError(
      "No kira-kit.json found (detected legacy components.json).",
      "Run 'kira-kit migrate' to convert it to kira-kit.json, or 'kira-kit init' to start fresh.",
    );
  }

  throw new ValidationError(
    "No kira-kit.json found.",
    "Run 'kira-kit init' first.",
  );
}

/** Strictly parse a legacy `components.json` file for `kira-kit migrate`. */
export function readLegacyConfig(filePath: string): LegacyComponentsConfig {
  let parsed: unknown;

  try {
    const raw = readFileSync(filePath, "utf-8").replace(/^\uFEFF/, "");
    parsed = JSON.parse(raw);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);

    throw new ValidationError(
      `Invalid JSON in ${filePath}: ${detail}`,
      `Fix the JSON syntax in ${filePath}, then retry 'kira-kit migrate'.`,
    );
  }

  return validateMigrationConfig(filePath, parsed);
}

export function validateMigrationConfig(
  filePath: string,
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- migration reads user JSON and checks the fields carried over to kira-kit.json
  input: unknown,
): KiraConfig {
  const parsed = kiraConfigSchema.safeParse(input);

  if (parsed.success) return parsed.data;

  throw new ValidationError(
    `Cannot migrate ${filePath}: ${formatZodIssue(parsed.error.issues[0])}`,
    `Fix the invalid field in ${filePath}, then retry 'kira-kit migrate'.`,
  );
}

/** Serialize and write `kira-kit.json` (used by `init`, `migrate`, and store updaters). */
export function writeConfig(cwd: string, config: KiraConfig): string {
  const configPath = join(cwd, CONFIG_FILENAME);

  writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n", "utf-8");

  return configPath;
}

/**
 * Update an existing `kira-kit.json` in place, preserving unknown keys.
 * Fails fast on corrupt JSON/schema and returns `false` without creating a
 * partial config when `kira-kit.json` does not exist.
 */
export function updateConfig(
  cwd: string,
  updater: (current: KiraConfig) => KiraConfig,
): boolean {
  const loaded = loadConfig(cwd);

  if (loaded.status === "invalid") throw formatInvalidConfigError(loaded);

  if (loaded.status !== "valid") return false;

  const next = updater(loaded.config);

  if (next !== loaded.config) writeConfig(cwd, next);

  return true;
}

/**
 * Idempotently register the @kira-kit namespace in an existing kira-kit.json.
 * Never clobbers other registries or unknown keys.
 */
export function upsertKiraRegistry(
  cwd: string,
  url: string = DEFAULT_REGISTRY_URL,
): boolean {
  let changed = false;

  updateConfig(cwd, (current) => {
    const registries = { ...current.registries };

    // Never clobber: an existing @kira-kit entry is the user's choice.
    if (registries[KIRA_NAMESPACE]) return current;

    registries[KIRA_NAMESPACE] = url;
    changed = true;

    return { ...current, registries };
  });

  return changed;
}

/** Resolve the @kira-kit registry base URL (without {name}.json suffix). */
export function getRegistryUrl(cwd: string): string {
  const config = readConfig(cwd);

  const url =
    config?.registries?.[KIRA_NAMESPACE]?.trim() || DEFAULT_REGISTRY_URL;

  return url.replace("/{name}.json", "").replace(/\/+$/, "");
}

/** Merge a patch into an existing kira-kit.json's `theme` object, preserving other fields. */
export function updateThemeConfig(
  cwd: string,
  patch: Partial<KiraThemeConfig>,
): boolean {
  return updateConfig(cwd, (current) => {
    const merged: KiraThemeConfig = { ...current.theme, ...patch };

    // SAFETY: entries come from validated KiraThemeConfig with undefined keys stripped.
    const theme = Object.fromEntries(
      Object.entries(merged).filter(([, value]) => value !== undefined),
    ) as KiraThemeConfig;

    return { ...current, theme };
  });
}
