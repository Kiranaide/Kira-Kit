export interface BootScreenHtmlTag {
  tag: string;
  attrs?: Record<string, string | boolean | undefined>;
  children?: string;
  injectTo?: "head" | "body" | "head-prepend" | "body-prepend";
}

export interface KiraBootScreenPlugin {
  name: string;
  transformIndexHtml: {
    order: "pre";
    handler: () => BootScreenHtmlTag[];
  };
}

export type BootScreenVariant = "branded" | "minimal" | "editorial";

export interface BootScreenPalette {
  background?: string;
  foreground?: string;
  muted?: string;
  primary?: string;
  primaryForeground?: string;
  border?: string;
}

export interface BootScreenColorPreference {
  storageKey: string;
  palettes: Record<
    string,
    { light?: BootScreenPalette; dark?: BootScreenPalette }
  >;
}

export interface KiraBootScreenOptions {
  /** Monogram text rendered inside the emblem when `logoSvg` is omitted. */
  mark?: string;
  /** Optional trusted inline SVG markup rendered inside the emblem. */
  logoSvg?: string;
  /** Primary brand or loading title. */
  title?: string;
  /** Optional secondary status line shown beneath the title. */
  subtitle?: string;
  /** Visual presentation preset. Defaults to `"branded"`. */
  variant?: BootScreenVariant;
  /** CSS selector(s) for the framework mount root. Defaults to `"#root, #app, #svelte"`. */
  mountSelector?: string;
  /** localStorage key used for saved light/dark theme. Pass `null` to follow OS only. */
  themeStorageKey?: string | null;
  /** Fallback theme when no preference is stored. Defaults to `"system"`. */
  defaultTheme?: "system" | "light" | "dark";
  /** Automatically dismiss when the mount root receives children. Defaults to `true`. */
  autoDismiss?: boolean;
  /** Exit fade/scale duration in milliseconds. Defaults to `200`. */
  exitDurationMs?: number;
  /** Safety timeout in milliseconds so a failed bundle never leaves the screen stuck. Defaults to `12000`. */
  safetyTimeoutMs?: number;
  /** Optional light and dark color overrides (falls back to Kira Kit OKLCH tokens). */
  colors?: {
    light?: BootScreenPalette;
    dark?: BootScreenPalette;
  };
  /** Apply saved palettes in order before the app mounts. */
  colorPreferences?: readonly BootScreenColorPreference[];
}

interface ResolvedBootOptions {
  mark: string;
  logoSvg: string | null;
  title: string;
  subtitle: string;
  variant: BootScreenVariant;
  mountSelector: string;
  themeStorageKey: string | null;
  defaultTheme: "system" | "light" | "dark";
  autoDismiss: boolean;
  exitDurationMs: number;
  safetyTimeoutMs: number;
  light: Required<BootScreenPalette>;
  dark: Required<BootScreenPalette>;
  colorPreferences: readonly BootScreenColorPreference[];
}

const DEFAULT_LIGHT_PALETTE: Required<BootScreenPalette> = {
  background: "oklch(1 0 0)",
  foreground: "oklch(0.145 0 0)",
  muted: "oklch(0.5 0.03 25)",
  primary: "oklch(0.49 0.22 1)",
  primaryForeground: "oklch(0.97 0.01 343)",
  border: "oklch(0.9 0.01 20)",
};

const DEFAULT_DARK_PALETTE: Required<BootScreenPalette> = {
  background: "oklch(0.145 0 0)",
  foreground: "oklch(0.985 0 0)",
  muted: "oklch(0.65 0.03 20)",
  primary: "oklch(0.76 0.19 354)",
  primaryForeground: "oklch(0.16 0.05 354)",
  border: "oklch(1 0 0 / 15%)",
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function clampMs(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;

  return Math.max(0, Math.round(value));
}

const BASE_BOOT_DEFAULTS: Omit<
  ResolvedBootOptions,
  "light" | "dark" | "exitDurationMs" | "safetyTimeoutMs"
> = {
  mark: "K",
  logoSvg: null,
  title: "Loading",
  subtitle: "",
  variant: "branded",
  mountSelector: "#root, #app, #svelte",
  themeStorageKey: "kira-theme",
  defaultTheme: "system",
  autoDismiss: true,
  colorPreferences: [],
};

function resolveBootOptions(
  options: KiraBootScreenOptions = {},
): ResolvedBootOptions {
  const { colors, exitDurationMs, safetyTimeoutMs, ...rest } = options;

  return {
    ...BASE_BOOT_DEFAULTS,
    ...rest,
    exitDurationMs: clampMs(exitDurationMs, 200),
    safetyTimeoutMs: clampMs(safetyTimeoutMs, 12_000),
    light: { ...DEFAULT_LIGHT_PALETTE, ...colors?.light },
    dark: { ...DEFAULT_DARK_PALETTE, ...colors?.dark },
  };
}

function resolveFallbackDarkExpr(
  defaultTheme: ResolvedBootOptions["defaultTheme"],
): string {
  if (defaultTheme === "dark") return "true";

  if (defaultTheme === "light") return "false";

  return 'matchMedia("(prefers-color-scheme: dark)").matches';
}

const paletteTokens = {
  background: "--background",
  foreground: "--foreground",
  muted: "--muted-foreground",
  primary: "--primary",
  primaryForeground: "--primary-foreground",
  border: "--border",
} satisfies Record<keyof BootScreenPalette, string>;

function buildColorPreferenceScript(
  preferences: readonly BootScreenColorPreference[],
): string {
  if (preferences.length === 0) return "";

  const data = JSON.stringify(preferences).replaceAll("<", "\\u003c");

  return `
  const colors = {};
  for (const { storageKey, palettes } of ${data}) {
    let value = null;
    try { value = localStorage.getItem(storageKey); } catch {}
    if (value !== null && Object.hasOwn(palettes, value)) {
      Object.assign(colors, palettes[value][d ? "dark" : "light"]);
    }
  }
  const tokens = ${JSON.stringify(paletteTokens)};
  const rules = Object.keys(tokens)
    .filter(key => Object.hasOwn(colors, key))
    .map(key => tokens[key] + ":" + colors[key] + ";")
    .join("");
  if (rules) {
    const style = document.createElement("style");
    style.textContent = "#kira-boot{" + rules + "}";
    document.head.appendChild(style);
  }`;
}

function buildThemeBootstrapScript(opts: ResolvedBootOptions): string {
  const storageRead =
    opts.themeStorageKey === null
      ? "let p = null;"
      : `let p = null; try { p = localStorage.getItem(${JSON.stringify(opts.themeStorageKey)}); } catch {}`;

  const fallbackExpr = resolveFallbackDarkExpr(opts.defaultTheme);

  return `{
  ${storageRead}
  const d = p === "system"
    ? matchMedia("(prefers-color-scheme: dark)").matches
    : p === "dark" || (p !== "light" && (${fallbackExpr}));
  const r = document.documentElement;
  r.classList.add(d ? "dark" : "light");
  r.dataset.kiraBoot = "active";${buildColorPreferenceScript(opts.colorPreferences)}
}`;
}

function buildBootMarkup(opts: ResolvedBootOptions): string {
  const emblemInner =
    opts.logoSvg === null ? escapeHtml(opts.mark) : opts.logoSvg;

  const titleHtml = `<span id="kira-boot-title">${escapeHtml(opts.title)}</span>`;

  const subtitleHtml =
    opts.subtitle.length > 0
      ? `<span id="kira-boot-subtitle">${escapeHtml(opts.subtitle)}</span>`
      : "";

  const emblemHtml =
    opts.variant === "minimal"
      ? `<span id="kira-boot-spinner" aria-hidden="true"></span>`
      : `<div id="kira-boot-emblem" aria-hidden="true"><span id="kira-boot-mark">${emblemInner}</span></div>`;

  const trackHtml =
    opts.variant === "minimal"
      ? ""
      : `<div id="kira-boot-track" aria-hidden="true"><span id="kira-boot-bar"></span></div>`;

  return `<div id="kira-boot-stack">
  ${emblemHtml}
  <div id="kira-boot-copy">${titleHtml}${subtitleHtml}</div>
  ${trackHtml}
</div>`;
}

function buildBootBaseStyles(opts: ResolvedBootOptions): string {
  return `#kira-boot {
  display: none;
  --kb-bg: var(--background, ${opts.light.background});
  --kb-fg: var(--foreground, ${opts.light.foreground});
  --kb-muted: var(--muted-foreground, ${opts.light.muted});
  --kb-primary: var(--primary, ${opts.light.primary});
  --kb-primary-fg: var(--primary-foreground, ${opts.light.primaryForeground});
  --kb-border: var(--border, ${opts.light.border});
}
html.dark #kira-boot {
  --kb-bg: var(--background, ${opts.dark.background});
  --kb-fg: var(--foreground, ${opts.dark.foreground});
  --kb-muted: var(--muted-foreground, ${opts.dark.muted});
  --kb-primary: var(--primary, ${opts.dark.primary});
  --kb-primary-fg: var(--primary-foreground, ${opts.dark.primaryForeground});
  --kb-border: var(--border, ${opts.dark.border});
}
html[data-kira-boot="active"] #kira-boot {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  background: var(--kb-bg);
  color: var(--kb-fg);
  font-family: "Geist Variable", ui-sans-serif, system-ui, -apple-system, sans-serif;
  opacity: 1;
  transform: scale(1);
  transition: opacity ${opts.exitDurationMs}ms cubic-bezier(0.23, 1, 0.32, 1), transform ${opts.exitDurationMs}ms cubic-bezier(0.23, 1, 0.32, 1);
}
html[data-kira-boot="active"] #kira-boot[data-state="exiting"] {
  opacity: 0;
  transform: scale(0.985);
  pointer-events: none;
}`;
}

function buildBootEmblemStyles(opts: ResolvedBootOptions): string {
  const markSkin =
    opts.variant === "editorial"
      ? `  background: var(--kb-bg);
  color: var(--kb-fg);
  border: 1px solid var(--kb-border);
  box-shadow: 0 1px 2px color-mix(in oklch, black 8%, transparent);`
      : `  background: var(--kb-primary);
  color: var(--kb-primary-fg);
  box-shadow: inset 0 1px 0 color-mix(in oklch, white 18%, transparent), 0 1px 2px color-mix(in oklch, black 14%, transparent);`;

  return `#kira-boot-stack {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 1rem;
  padding: 1.5rem;
  text-align: center;
  animation: kb-enter 200ms cubic-bezier(0.23, 1, 0.32, 1) both;
}
#kira-boot-emblem {
  display: grid;
  place-items: center;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 1rem;
  border: 1px solid var(--kb-border);
  background: color-mix(in oklch, var(--kb-fg) 3%, transparent);
}
#kira-boot-mark {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.625rem;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.03em;
${markSkin}
}
#kira-boot-spinner {
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 9999px;
  border: 2px solid color-mix(in oklch, var(--kb-border) 80%, transparent);
  border-top-color: var(--kb-primary);
  animation: kb-spin 0.85s linear infinite;
}`;
}

function buildBootCopyStyles(opts: ResolvedBootOptions): string {
  const isEditorial = opts.variant === "editorial";
  const titleSize = isEditorial ? "1.0625rem" : "0.9375rem";
  const titleTracking = isEditorial ? "-0.025em" : "-0.015em";
  const subtitleSize = isEditorial ? "0.6875rem" : "0.75rem";
  const subtitleTracking = isEditorial ? "0.02em" : "normal";

  return `#kira-boot-copy {
  display: grid;
  gap: 0.25rem;
}
#kira-boot-title {
  font-size: ${titleSize};
  font-weight: 600;
  letter-spacing: ${titleTracking};
  line-height: 1.3;
}
#kira-boot-subtitle {
  font-size: ${subtitleSize};
  letter-spacing: ${subtitleTracking};
  color: var(--kb-muted);
  line-height: 1.4;
}
#kira-boot-track {
  position: relative;
  width: 8rem;
  height: 2px;
  overflow: hidden;
  border-radius: 9999px;
  background: color-mix(in oklch, var(--kb-border) 80%, transparent);
}
#kira-boot-bar {
  position: absolute;
  inset: 0;
  width: 38%;
  border-radius: 9999px;
  background: var(--kb-primary);
  animation: kb-slide 1.15s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}`;
}

function buildBootVisualStyles(opts: ResolvedBootOptions): string {
  return `${buildBootEmblemStyles(opts)}\n${buildBootCopyStyles(opts)}`;
}

function buildBootKeyframes(): string {
  return `@keyframes kb-enter {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes kb-spin {
  to { transform: rotate(360deg); }
}
@keyframes kb-slide {
  0% { transform: translateX(-110%); }
  100% { transform: translateX(260%); }
}
@media (prefers-reduced-motion: reduce) {
  #kira-boot, #kira-boot-stack, #kira-boot-spinner, #kira-boot-bar {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  #kira-boot-bar { width: 55%; transform: translateX(40%); opacity: 0.7; }
}`;
}

function buildDismissScript(opts: ResolvedBootOptions): string {
  const selector = JSON.stringify(opts.mountSelector);
  const auto = opts.autoDismiss ? "true" : "false";

  return `{
  const boot = document.getElementById("kira-boot");
  if (boot) {
    let done = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dismiss = () => {
      if (done) return;
      done = true;
      boot.dataset.state = "exiting";
      const remove = () => {
        boot.remove();
        delete document.documentElement.dataset.kiraBoot;
      };
      if (reduced || ${opts.exitDurationMs} === 0) remove();
      else setTimeout(remove, ${opts.exitDurationMs} + 24);
    };
    globalThis.__kiraBootDismiss = dismiss;
    if (${auto}) {
      const target = document.querySelector(${selector});
      if (target && target.childNodes.length > 0) {
        dismiss();
      } else if (target) {
        const obs = new MutationObserver(() => {
          if (target.childNodes.length > 0) {
            obs.disconnect();
            dismiss();
          }
        });
        obs.observe(target, { childList: true });
      }
    }
    if (${opts.safetyTimeoutMs} > 0) {
      setTimeout(dismiss, ${opts.safetyTimeoutMs});
    }
  }
}`;
}

export interface BootScreenParts {
  /** Inline pre-paint theme bootstrap script for `<head>`. */
  themeScript: string;
  /** Complete CSS stylesheet (OKLCH tokens, composite-only keyframes, reduced-motion gate). */
  styles: string;
  /** Boot screen inner HTML markup (mount inside `#kira-boot`). */
  markup: string;
  /** Mount observer & smooth exit dismissal script for `<body>`. */
  dismissScript: string;
  /** Resolved visual variant name. */
  variant: BootScreenVariant;
}

/**
 * Returns the raw boot screen parts for non-Vite / SSR frameworks (Next.js App
 * Router, Astro SSR, Remix, Nuxt) that render their own document shell.
 */
export function getBootScreenParts(
  options?: KiraBootScreenOptions,
): BootScreenParts {
  const opts = resolveBootOptions(options);

  return {
    themeScript: buildThemeBootstrapScript(opts),
    styles: `${buildBootBaseStyles(opts)}\n${buildBootVisualStyles(opts)}\n${buildBootKeyframes()}`,
    markup: buildBootMarkup(opts),
    dismissScript: buildDismissScript(opts),
    variant: opts.variant,
  };
}

/**
 * Vite plugin that injects a zero-FOUC, theme-matched cold-boot screen into
 * the document shell — without editing `index.html`. Works with React, Vue,
 * Svelte, Solid, Preact, TanStack Start, React Router, and Astro Vite.
 */
export function kiraBootScreen(
  options?: KiraBootScreenOptions,
): KiraBootScreenPlugin {
  const parts = getBootScreenParts(options);

  return {
    name: "kira-boot-screen",
    transformIndexHtml: {
      order: "pre",
      handler(): BootScreenHtmlTag[] {
        return [
          {
            tag: "script",
            children: parts.themeScript,
            // Keep the palette script after the document's charset declaration.
            injectTo: "head",
          },
          {
            tag: "style",
            children: parts.styles,
            injectTo: "head",
          },
          {
            tag: "div",
            attrs: {
              id: "kira-boot",
              "data-kira-boot": parts.variant,
              role: "status",
              "aria-live": "polite",
            },
            children: parts.markup,
            injectTo: "body-prepend",
          },
          {
            tag: "script",
            children: parts.dismissScript,
            injectTo: "body",
          },
        ];
      },
    },
  };
}

declare global {
  var __kiraBootDismiss: (() => void) | undefined;
}

/**
 * Manually dismisses the Vite cold-boot screen when `autoDismiss: false` is set.
 * Safe to call in SSR or when the boot screen has already exited.
 */
export function dismissBootScreen(): void {
  globalThis.__kiraBootDismiss?.();
}
