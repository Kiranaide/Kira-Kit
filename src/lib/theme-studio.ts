import themeCatalog from "@/themes/catalog.json";
import themesRegistry from "@/themes/registry.json";
import { loadDocsFont } from "@/lib/docs-fonts";

export type DocBaseColorName =
  | "neutral"
  | "paper"
  | "stone"
  | "taupe"
  | "zinc"
  | "gray"
  | "anthracite"
  | "slate"
  | "mist"
  | "olive"
  | "mauve";

export type DocRadiusPresetName =
  "sharp" | "crisp" | "balanced" | "soft" | "pill";

export type DocSurfacePresetName = "hairline" | "tactile" | "elevated";

export type DocFontPresetName =
  "precision" | "editorial" | "atelier" | "terminal" | "expressive" | "fintech";

export interface DocBaseColorPreset {
  name: DocBaseColorName;
  title: string;
  family: "achromatic" | "warm" | "cool" | "tinted";
  description: string;
  light: Record<string, string>;
  dark: Record<string, string>;
}

export interface DocRadiusPreset {
  name: DocRadiusPresetName;
  title: string;
  value: string;
  description: string;
}

export interface DocSurfacePreset {
  name: DocSurfacePresetName;
  title: string;
  description: string;
  light: Record<string, string>;
  dark: Record<string, string>;
}

export interface DocsFont {
  name: string;
  family: string;
  stack: string;
  category: "sans" | "serif" | "mono";
}

export interface DocFontPreset {
  name: DocFontPresetName;
  title: string;
  badge: string;
  description: string;
  display: string;
  sans: string;
  mono: string;
  headingTracking: string;
}

export interface ThemeRecipeMeta {
  baseColor: DocBaseColorName;
  fontPreset: DocFontPresetName;
  radius?: DocRadiusPresetName;
  surface: DocSurfacePresetName;
}

export interface ThemeCssVars {
  theme?: Record<string, string>;
  light: Record<string, string>;
  dark: Record<string, string>;
}

export interface ThemeTokenSelection {
  cssVars?: ThemeCssVars;
  baseColor: "auto" | DocBaseColorName;
  radius: "auto" | DocRadiusPresetName;
  surface: "auto" | DocSurfacePresetName;
}

export interface ResolvedThemeTokens {
  light: Record<string, string>;
  dark: Record<string, string>;
}

interface GeneratedThemeCatalog {
  baseColors: DocBaseColorPreset[];
  radiusPresets: DocRadiusPreset[];
  surfacePresets: DocSurfacePreset[];
  fonts: {
    sans: DocsFont[];
    serif: DocsFont[];
    mono: DocsFont[];
  };
  fontPresets: DocFontPreset[];
  recipes: Record<string, ThemeRecipeMeta>;
}

// SAFETY: src/themes/catalog.json is emitted by kira-kit build directly from
// packages/cli/src/core/theme/* with the exact GeneratedThemeCatalog shape.
const catalog = themeCatalog as GeneratedThemeCatalog;

export const DOC_BASE_COLORS: DocBaseColorPreset[] = catalog.baseColors;

export const DOC_RADIUS_PRESETS: DocRadiusPreset[] = catalog.radiusPresets;

export const DOC_SURFACE_PRESETS: DocSurfacePreset[] = catalog.surfacePresets;

export const DOC_SANS_FONTS: DocsFont[] = catalog.fonts.sans;

export const DOC_SERIF_FONTS: DocsFont[] = catalog.fonts.serif;

export const DOC_DISPLAY_FONTS: DocsFont[] = [
  ...DOC_SANS_FONTS,
  ...DOC_SERIF_FONTS,
];

export const DOC_MONO_FONTS: DocsFont[] = catalog.fonts.mono;

export const DOC_FONT_PRESETS: DocFontPreset[] = catalog.fontPresets;

export const THEME_RECIPE_META: Record<string, ThemeRecipeMeta> =
  catalog.recipes;

export const DEFAULT_DOC_SANS = "geist";

export const DEFAULT_DOC_DISPLAY = "geist";

export const DEFAULT_DOC_MONO = "geist-mono";

export const DEFAULT_DOC_FONT_PRESET: DocFontPresetName = "precision";

export function findBaseColor(name: string): DocBaseColorPreset | undefined {
  return DOC_BASE_COLORS.find((item) => item.name === name);
}

export function findRadiusPreset(name: string): DocRadiusPreset | undefined {
  return DOC_RADIUS_PRESETS.find((item) => item.name === name);
}

export function findSurfacePreset(name: string): DocSurfacePreset | undefined {
  return DOC_SURFACE_PRESETS.find((item) => item.name === name);
}

export function findThemeRecipeMeta(name: string): ThemeRecipeMeta | undefined {
  if (!Object.hasOwn(THEME_RECIPE_META, name)) return undefined;

  return THEME_RECIPE_META[name];
}

export function findDocFont(
  kind: "sans" | "display" | "mono",
  name: string,
): DocsFont {
  let list = DOC_SANS_FONTS;

  if (kind === "mono") {
    list = DOC_MONO_FONTS;
  } else if (kind === "display") {
    list = DOC_DISPLAY_FONTS;
  }

  return list.find((font) => font.name === name) ?? list[0];
}

export function findDocFontPreset(name: string): DocFontPreset {
  return (
    DOC_FONT_PRESETS.find((preset) => preset.name === name) ??
    DOC_FONT_PRESETS[0]
  );
}

/**
 * Single pure token-cascade engine: compose preset cssVars + optional
 * baseColor, surface, and radius overrides for both light and dark modes.
 */
export function resolveThemeTokens(
  selection: ThemeTokenSelection,
): ResolvedThemeTokens {
  const light: Record<string, string> = {};
  const dark: Record<string, string> = {};

  if (selection.cssVars) {
    Object.assign(light, selection.cssVars.light, selection.cssVars.theme);
    Object.assign(dark, selection.cssVars.dark, selection.cssVars.theme);
  }

  if (selection.baseColor !== "auto") {
    const base = findBaseColor(selection.baseColor);

    if (base) {
      Object.assign(light, base.light);
      Object.assign(dark, base.dark);
    }
  }

  if (selection.surface !== "auto") {
    const surf = findSurfacePreset(selection.surface);

    if (surf) {
      Object.assign(light, surf.light);
      Object.assign(dark, surf.dark);
    }
  }

  if (selection.radius !== "auto") {
    const rad = findRadiusPreset(selection.radius);

    if (rad) {
      light["--radius"] = rad.value;
      dark["--radius"] = rad.value;
    }
  }

  return { light, dark };
}

function formatDeclarations(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([token, value]) => `${token}:${value};`)
    .join("");
}

/** Compose a `:root` + `.dark` stylesheet from a theme selection, or null when empty. */
export function composeThemeCss(selection: ThemeTokenSelection): string | null {
  const { light, dark } = resolveThemeTokens(selection);

  if (Object.keys(light).length === 0 && Object.keys(dark).length === 0) {
    return null;
  }

  return `:root{${formatDeclarations(light)}}.dark{${formatDeclarations(dark)}}`;
}

const PRESET_STYLE_ID = "kira-preset-theme";
const FONT_STYLE_ID = "kira-font-preview";

export const DEFAULT_PRESET_NAME = "theme-default";

export const AUTO_TOKEN_VALUE = "auto" as const;

export type BaseColorChoice = typeof AUTO_TOKEN_VALUE | DocBaseColorName;

export type RadiusChoice = typeof AUTO_TOKEN_VALUE | DocRadiusPresetName;

export type SurfaceChoice = typeof AUTO_TOKEN_VALUE | DocSurfacePresetName;

export const STUDIO_STORAGE_KEYS = {
  preset: "kira-preset",
  baseColor: "kira-base-color",
  fontPreset: "kira-font-preset",
  radius: "kira-radius",
  surface: "kira-surface",
} as const;

export type StudioStorageKey = keyof typeof STUDIO_STORAGE_KEYS;

export interface StudioThemeState {
  presetName: string;
  baseColor: BaseColorChoice;
  fontPreset: DocFontPresetName;
  radius: RadiusChoice;
  surface: SurfaceChoice;
}

export interface DocThemePresetItem {
  name: string;
  type: string;
  title: string;
  description: string;
  cssVars: ThemeCssVars;
}

// SAFETY: src/themes/registry.json is generated by kira-kit build; every
// registry:theme item carries title/description and cssVars light/dark maps.
export const DOC_THEME_PRESETS: DocThemePresetItem[] = (
  themesRegistry.items as DocThemePresetItem[]
).filter((item) => item.type === "registry:theme");

function readStorageItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStoredStudioValue(
  field: StudioStorageKey,
  value: string,
): void {
  try {
    localStorage.setItem(STUDIO_STORAGE_KEYS[field], value);
  } catch {
    // Persistence is optional; the live preview still works without it.
  }
}

function normalizePresetName(raw: string | null): string {
  if (!raw || raw === "default" || raw === DEFAULT_PRESET_NAME) {
    return DEFAULT_PRESET_NAME;
  }

  return DOC_THEME_PRESETS.some((item) => item.name === raw)
    ? raw
    : DEFAULT_PRESET_NAME;
}

function normalizeBaseColor(raw: string | null): BaseColorChoice {
  if (!raw || raw === AUTO_TOKEN_VALUE) return AUTO_TOKEN_VALUE;

  const found = findBaseColor(raw);

  return found ? found.name : AUTO_TOKEN_VALUE;
}

function normalizeRadius(raw: string | null): RadiusChoice {
  if (!raw || raw === AUTO_TOKEN_VALUE) return AUTO_TOKEN_VALUE;

  const found = findRadiusPreset(raw);

  return found ? found.name : AUTO_TOKEN_VALUE;
}

function normalizeSurface(raw: string | null): SurfaceChoice {
  if (!raw || raw === AUTO_TOKEN_VALUE) return AUTO_TOKEN_VALUE;

  const found = findSurfacePreset(raw);

  return found ? found.name : AUTO_TOKEN_VALUE;
}

function normalizeFontPreset(raw: string | null): DocFontPresetName {
  if (!raw) return DEFAULT_DOC_FONT_PRESET;

  const found = DOC_FONT_PRESETS.find((preset) => preset.name === raw);

  return found ? found.name : DEFAULT_DOC_FONT_PRESET;
}

/** Read and validate all five active docs theme keys from localStorage. */
export function readStoredStudioState(): StudioThemeState {
  return {
    presetName: normalizePresetName(
      readStorageItem(STUDIO_STORAGE_KEYS.preset),
    ),
    baseColor: normalizeBaseColor(
      readStorageItem(STUDIO_STORAGE_KEYS.baseColor),
    ),
    fontPreset: normalizeFontPreset(
      readStorageItem(STUDIO_STORAGE_KEYS.fontPreset),
    ),
    radius: normalizeRadius(readStorageItem(STUDIO_STORAGE_KEYS.radius)),
    surface: normalizeSurface(readStorageItem(STUDIO_STORAGE_KEYS.surface)),
  };
}

function upsertHeadStyle(id: string, css: string | null): void {
  if (typeof document === "undefined") return;

  const existing = document.getElementById(id);

  if (!css) {
    existing?.remove();

    return;
  }

  if (existing) {
    if (existing.textContent !== css) existing.textContent = css;

    return;
  }

  const style = document.createElement("style");

  style.id = id;
  style.textContent = css;
  document.head.appendChild(style);
}

/**
 * Docs-only live font preview. Unlayered rules beat Tailwind's layered font
 * utilities (which inline literal stacks via @theme inline) and the :root
 * tokens retarget `var(--font-*)` consumers.
 */
export function applyFontPreview(
  sans: string,
  mono: string,
  display?: string,
  headingTracking?: string,
): void {
  const sansFont = findDocFont("sans", sans);
  const monoFont = findDocFont("mono", mono);
  const displayName = display ?? sans;
  const displayFont = findDocFont("display", displayName);

  if (
    sans === DEFAULT_DOC_SANS &&
    mono === DEFAULT_DOC_MONO &&
    displayName === DEFAULT_DOC_DISPLAY
  ) {
    upsertHeadStyle(FONT_STYLE_ID, null);

    return;
  }

  loadDocsFont(sans);
  loadDocsFont(mono);
  loadDocsFont(displayName);

  const trackingToken = headingTracking
    ? `;--tracking-kira-heading:${headingTracking}`
    : "";

  const css = `:root{--font-sans:${sansFont.stack};--font-display:${displayFont.stack};--font-mono:${monoFont.stack}${trackingToken}}body{font-family:${sansFont.stack}}.font-display{font-family:${displayFont.stack}}.font-mono,code,pre,kbd,samp{font-family:${monoFont.stack}}`;

  upsertHeadStyle(FONT_STYLE_ID, css);
}

/** Synchronously apply preset/token CSS and font preview styles to `<head>`. */
export function syncThemeStudioDom(state: StudioThemeState): void {
  const preset =
    state.presetName === DEFAULT_PRESET_NAME
      ? undefined
      : DOC_THEME_PRESETS.find((item) => item.name === state.presetName);

  const css = composeThemeCss({
    cssVars: preset?.cssVars,
    baseColor: state.baseColor,
    radius: state.radius,
    surface: state.surface,
  });

  upsertHeadStyle(PRESET_STYLE_ID, css);

  const fontSpec = findDocFontPreset(state.fontPreset);

  applyFontPreview(
    fontSpec.sans,
    fontSpec.mono,
    fontSpec.display,
    fontSpec.headingTracking,
  );
}

/**
 * Run synchronously in `main.tsx` before `createRoot(...)` so full `:root` and
 * `.dark` tokens + fonts are already in `<head>` before `#kira-boot` fades out.
 */
export function hydrateThemeStudio(): StudioThemeState {
  const state = readStoredStudioState();

  syncThemeStudioDom(state);

  return state;
}
