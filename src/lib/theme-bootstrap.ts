export type BootstrapThemePreference = "light" | "dark" | "system";

export interface ThemeBootstrapOptions {
  /** Fallback preference when no stored value exists. Defaults to `"system"`. */
  defaultTheme?: BootstrapThemePreference;
  /** Authoritative SSR preference (e.g. from a server cookie); bypasses localStorage. */
  initialTheme?: BootstrapThemePreference;
  /** localStorage key to read. Pass `null` or `false` to skip localStorage. Defaults to `"kira-theme"`. */
  storageKey?: string | null | false;
  /**
   * Optional inline JS appended inside the IIFE after the `.light`/`.dark` class
   * has been applied. Variables in scope: `el` (`document.documentElement`),
   * `resolved` (`"dark" | "light"`), and `isDark` (`boolean`).
   */
  afterApply?: string;
}

const DEFAULT_STORAGE_KEY = "kira-theme";
const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";

function parsePreference(
  value: string | null | undefined,
): BootstrapThemePreference | null {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }

  return null;
}

function normalizeStorageKey(
  storageKey: string | null | false | undefined,
): string | null {
  if (storageKey === null || storageKey === false) {
    return null;
  }

  if (storageKey !== undefined) {
    const trimmed = storageKey.trim();

    return trimmed.length > 0 ? trimmed : null;
  }

  return DEFAULT_STORAGE_KEY;
}

/**
 * Emit one self-contained inline `<head>` script that resolves `.light`/`.dark`
 * on `document.documentElement` before first paint, always removing the opposite
 * class before adding the active one.
 */
export function buildThemeBootstrapScript(
  options: ThemeBootstrapOptions = {},
): string {
  const safeDefault = parsePreference(options.defaultTheme) ?? "system";
  const safeInitial = parsePreference(options.initialTheme);
  const activeStorageKey = normalizeStorageKey(options.storageKey);
  const extra = options.afterApply ? `${options.afterApply}` : "";

  const applyTail = `var resolved=p==="system"?(window.matchMedia("${DARK_MEDIA_QUERY}").matches?"dark":"light"):p;var isDark=resolved==="dark";el.classList.remove(isDark?"light":"dark");if(!el.classList.contains(resolved))el.classList.add(resolved);${extra}`;

  if (safeInitial !== null) {
    const initialLiteral = JSON.stringify(safeInitial);

    return `(function(){try{var el=document.documentElement,p=${initialLiteral};${applyTail}}catch(e){}})();`;
  }

  const defaultLiteral = JSON.stringify(safeDefault);

  if (activeStorageKey === null) {
    return `(function(){try{var el=document.documentElement,p=${defaultLiteral};${applyTail}}catch(e){}})();`;
  }

  const keyLiteral = JSON.stringify(activeStorageKey).replaceAll(
    "<",
    "\\u003c",
  );

  return `(function(){try{var el=document.documentElement,p=${defaultLiteral},s=null;try{s=window.localStorage.getItem(${keyLiteral});}catch(e){}if(s==="light"||s==="dark"||s==="system")p=s;${applyTail}}catch(e){}})();`;
}
