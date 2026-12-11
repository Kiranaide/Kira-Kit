"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { IconMoon, IconSun } from "@tabler/icons-react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { buildThemeBootstrapScript } from "@/lib/theme-bootstrap";
import {
  cancelThemeTransition,
  getTransitionOrigin,
  startThemeTransition,
  type ThemeTransitionVariant,
  type TransitionOrigin,
} from "@/lib/view-transition";
import { cn } from "cn";

type ThemePreference = "light" | "dark" | "system";

type ResolvedTheme = "light" | "dark";

type Theme = ResolvedTheme;

/**
 * Structural shape of the pointer/keyboard activation a theme change came
 * from. A React or DOM mouse event satisfies it, so `onClick={toggleTheme}`
 * gets an origin-aware reveal with no wrapper.
 */
interface ThemeTransitionEventLike {
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget: EventTarget | null;
}

interface ThemeChangeOptions {
  /** Activation that anchors the reveal circle. */
  event?: ThemeTransitionEventLike | null;
  /** Explicit viewport origin; wins over `event`. */
  origin?: TransitionOrigin;
  /** Pass `false` to commit without a View Transition. */
  animate?: boolean;
  /** Transition style for this call; wins over `ThemeProvider`'s `transitionVariant`. */
  variant?: ThemeTransitionVariant;
}

/** `toggleTheme` accepts either options or a raw activation event. */
type ThemeToggleTrigger = ThemeChangeOptions | ThemeTransitionEventLike;

interface ThemeContextValue {
  /** Resolved concrete theme applied to `<html>` ("light" | "dark"). */
  theme: ResolvedTheme;
  /** User's stored or controlled preference ("light" | "dark" | "system"). */
  preference: ThemePreference;
  /** Update the active theme preference ("light", "dark", or "system"). */
  setTheme: (theme: ThemePreference, options?: ThemeChangeOptions) => void;
  /** Switch to the opposite resolved theme ("light" <-> "dark"). */
  toggleTheme: (trigger?: ThemeToggleTrigger) => void;
}

interface ThemeProviderProps {
  children: React.ReactNode;
  /** Fallback preference when no stored or controlled value exists. Defaults to "system". */
  defaultTheme?: ThemePreference;
  /**
   * Authoritative controlled/SSR preference (e.g. from a server cookie).
   * When provided, takes precedence over localStorage on initial render and updates.
   */
  value?: ThemePreference;
  /** Called when the user changes the theme via `setTheme` or `toggleTheme`. */
  onThemeChange?: (
    preference: ThemePreference,
    resolved: ResolvedTheme,
  ) => void;
  /**
   * localStorage key used to persist the user's preference.
   * Set to `null` or `false` to disable localStorage reads and writes in cookie-driven SSR apps.
   * Defaults to `"kira-theme"`.
   */
  storageKey?: string | null | false;
  /** Commit theme changes without a View Transition. Defaults to `false`. */
  disableTransition?: boolean;
  /**
   * Theme transition style for every swap: `"circle"` (default), `"fade"`,
   * `"wipe"`, `"curtain"`, or `"none"`.
   */
  transitionVariant?: ThemeTransitionVariant;
}

interface ThemeBootstrapScriptOptions {
  /** Fallback preference when no stored or initial preference exists. Defaults to "system". */
  defaultTheme?: ThemePreference;
  /**
   * Authoritative SSR preference (e.g. from a server cookie).
   * When provided, takes precedence over localStorage.
   */
  initialTheme?: ThemePreference;
  /**
   * localStorage key read when `initialTheme` is omitted.
   * Set to `null` or `false` to skip localStorage access.
   * Defaults to `"kira-theme"`.
   */
  storageKey?: string | null | false;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

const DEFAULT_STORAGE_KEY = "kira-theme";
const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";

const storageListenersByKey = new Map<string, Set<() => void>>();

function noop(): void {
  // Intentional no-op cleanup when subscriptions are inactive.
}

/** Layout effect on the client, plain effect during SSR (avoids the warning). */
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

function isTransitionEventLike(
  trigger: ThemeToggleTrigger,
): trigger is ThemeTransitionEventLike {
  return "clientX" in trigger;
}

function toThemeChangeOptions(
  trigger: ThemeToggleTrigger | undefined,
): ThemeChangeOptions | undefined {
  if (trigger === undefined) {
    return undefined;
  }

  if (isTransitionEventLike(trigger)) {
    return { event: trigger };
  }

  return trigger;
}

function parseThemePreference(raw: string | null): ThemePreference | null {
  if (raw === "light" || raw === "dark" || raw === "system") {
    return raw;
  }

  return null;
}

function normalizeStorageKey(
  storageKey: string | null | false | undefined,
): string | null {
  if (storageKey === undefined) {
    return DEFAULT_STORAGE_KEY;
  }

  if (storageKey === null || storageKey === false || storageKey === "") {
    return null;
  }

  return storageKey;
}

function resolveTheme(
  preference: ThemePreference,
  systemTheme: ResolvedTheme,
): ResolvedTheme {
  return preference === "system" ? systemTheme : preference;
}

function applyDocumentTheme(resolvedTheme: ResolvedTheme): void {
  const root = document.documentElement;
  const opposite: ResolvedTheme = resolvedTheme === "dark" ? "light" : "dark";

  root.classList.remove(opposite);

  if (!root.classList.contains(resolvedTheme)) {
    root.classList.add(resolvedTheme);
  }
}

function getSystemThemeSnapshot(): ResolvedTheme {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia === "undefined"
  ) {
    return "light";
  }

  return window.matchMedia(DARK_MEDIA_QUERY).matches ? "dark" : "light";
}

function getSystemThemeServerSnapshot(): ResolvedTheme {
  return "light";
}

function subscribeToSystemTheme(onStoreChange: () => void): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia === "undefined"
  ) {
    return noop;
  }

  const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);

  const handleChange = () => {
    onStoreChange();
  };

  if (typeof mediaQuery.addEventListener !== "undefined") {
    mediaQuery.addEventListener("change", handleChange);

    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }

  mediaQuery.addListener(handleChange);

  return () => {
    mediaQuery.removeListener(handleChange);
  };
}

function readStoredPreference(
  storageKey: string | null,
): ThemePreference | null {
  if (storageKey === null || typeof window === "undefined") {
    return null;
  }

  try {
    return parseThemePreference(window.localStorage.getItem(storageKey));
  } catch {
    // Storage may be blocked in sandboxed frames.
    return null;
  }
}

function writeStoredPreference(
  storageKey: string | null,
  preference: ThemePreference,
): boolean {
  if (storageKey === null || typeof window === "undefined") {
    return false;
  }

  try {
    window.localStorage.setItem(storageKey, preference);

    return readStoredPreference(storageKey) === preference;
  } catch {
    // Storage may be blocked in sandboxed frames.
    return false;
  }
}

function notifyStorageListeners(storageKey: string): void {
  const listeners = storageListenersByKey.get(storageKey);

  if (!listeners) {
    return;
  }

  for (const listener of listeners) {
    listener();
  }
}

/** Persists the new preference (when uncontrolled) and notifies the consumer. */
function commitPreferenceChange(
  nextPreference: ThemePreference,
  nextResolved: ResolvedTheme,
  state: {
    isControlled: boolean;
    storageKey: string | null;
    setLocalOverride: (preference: ThemePreference | null) => void;
    onThemeChange?: ThemeProviderProps["onThemeChange"];
  },
): void {
  if (!state.isControlled) {
    const persisted = writeStoredPreference(state.storageKey, nextPreference);

    if (persisted && state.storageKey !== null) {
      state.setLocalOverride(null);
      notifyStorageListeners(state.storageKey);
    } else {
      state.setLocalOverride(nextPreference);
    }
  }

  state.onThemeChange?.(nextPreference, nextResolved);
}

function subscribeToStorage(
  storageKey: string | null,
  onStoreChange: () => void,
): () => void {
  if (storageKey === null || typeof window === "undefined") {
    return noop;
  }

  let listeners = storageListenersByKey.get(storageKey);

  if (!listeners) {
    listeners = new Set();
    storageListenersByKey.set(storageKey, listeners);
  }

  listeners.add(onStoreChange);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === storageKey) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    const currentListeners = storageListenersByKey.get(storageKey);

    if (currentListeners) {
      currentListeners.delete(onStoreChange);

      if (currentListeners.size === 0) {
        storageListenersByKey.delete(storageKey);
      }
    }

    window.removeEventListener("storage", handleStorage);
  };
}

function getNullServerSnapshot(): ThemePreference | null {
  return null;
}

function useStoredThemePreference(
  storageKey: string | null,
  disabled: boolean,
): ThemePreference | null {
  const subscribeStorage = React.useCallback(
    (onStoreChange: () => void) =>
      disabled ? noop : subscribeToStorage(storageKey, onStoreChange),
    [disabled, storageKey],
  );

  const getStorageSnapshot = React.useCallback(
    () => (disabled ? null : readStoredPreference(storageKey)),
    [disabled, storageKey],
  );

  return React.useSyncExternalStore(
    subscribeStorage,
    getStorageSnapshot,
    getNullServerSnapshot,
  );
}

/**
 * Returns a self-contained inline script string for `<head>` that applies the
 * resolved `.light` or `.dark` class to `document.documentElement` before first
 * paint using the same resolution order as `ThemeProvider`.
 */
function getThemeBootstrapScript(
  options: ThemeBootstrapScriptOptions = {},
): string {
  return buildThemeBootstrapScript(options);
}

interface ThemeActionsConfig {
  resolvedTheme: ResolvedTheme;
  isControlled: boolean;
  storageKey: string | null;
  setLocalOverride: (preference: ThemePreference | null) => void;
  onThemeChange?: ThemeProviderProps["onThemeChange"];
  disableTransition: boolean;
  transitionVariant: ThemeTransitionVariant;
}

/**
 * A per-call variant wins over the provider default; disabling wins over both.
 */
function resolveEffectiveVariant(
  disableTransition: boolean,
  options: ThemeChangeOptions | undefined,
  transitionVariant: ThemeTransitionVariant,
): ThemeTransitionVariant {
  if (disableTransition || options?.animate === false) {
    return "none";
  }

  return options?.variant ?? transitionVariant;
}

function useThemeCommitRefs(resolvedTheme: ResolvedTheme) {
  const commitSeqRef = React.useRef(0);
  const pendingTransitionSeqRef = React.useRef<number | null>(null);
  const committedResolvedRef = React.useRef<ResolvedTheme>(resolvedTheme);
  const latestResolvedRef = React.useRef<ResolvedTheme>(resolvedTheme);

  useIsomorphicLayoutEffect(() => {
    committedResolvedRef.current = resolvedTheme;

    if (pendingTransitionSeqRef.current === null) {
      latestResolvedRef.current = resolvedTheme;
    }
  });

  React.useEffect(
    () => () => {
      if (pendingTransitionSeqRef.current !== null) {
        commitSeqRef.current += 1;
        pendingTransitionSeqRef.current = null;
        cancelThemeTransition();
      }
    },
    [],
  );

  return React.useMemo(
    () => ({
      commitSeqRef,
      pendingTransitionSeqRef,
      committedResolvedRef,
      latestResolvedRef,
    }),
    [],
  );
}

interface ThemeCommitRefs {
  commitSeqRef: React.RefObject<number>;
  pendingTransitionSeqRef: React.RefObject<number | null>;
  committedResolvedRef: React.RefObject<ResolvedTheme>;
  latestResolvedRef: React.RefObject<ResolvedTheme>;
}

function runThemeUpdate(
  nextPreference: ThemePreference,
  options: ThemeChangeOptions | undefined,
  config: Omit<ThemeActionsConfig, "resolvedTheme">,
  refs: ThemeCommitRefs,
): void {
  const seq = (refs.commitSeqRef.current += 1);

  const nextResolved = resolveTheme(nextPreference, getSystemThemeSnapshot());

  refs.latestResolvedRef.current = nextResolved;

  // One closure so the animated and instant paths cannot drift.
  const commit = () => {
    commitPreferenceChange(nextPreference, nextResolved, config);
  };

  const effectiveVariant = resolveEffectiveVariant(
    config.disableTransition,
    options,
    config.transitionVariant,
  );

  if (
    effectiveVariant === "none" ||
    nextResolved === refs.committedResolvedRef.current
  ) {
    if (refs.pendingTransitionSeqRef.current !== null) {
      refs.pendingTransitionSeqRef.current = null;
      cancelThemeTransition();
    }

    commit();

    if (config.isControlled) {
      refs.latestResolvedRef.current = refs.committedResolvedRef.current;
    }

    return;
  }

  refs.pendingTransitionSeqRef.current = seq;

  const transition = startThemeTransition(
    () => {
      if (seq !== refs.commitSeqRef.current) {
        return;
      }

      refs.pendingTransitionSeqRef.current = null;
      flushSync(commit);

      if (seq === refs.commitSeqRef.current) {
        refs.latestResolvedRef.current = refs.committedResolvedRef.current;
      }
    },
    {
      origin: options?.origin ?? getTransitionOrigin(options?.event),
      variant: effectiveVariant,
    },
  );

  void transition?.updateCallbackDone
    .catch(() => undefined)
    .finally(() => {
      if (
        seq === refs.commitSeqRef.current &&
        refs.pendingTransitionSeqRef.current === seq
      ) {
        refs.pendingTransitionSeqRef.current = null;
        refs.latestResolvedRef.current = refs.committedResolvedRef.current;
      }
    });
}

/**
 * Builds the `setTheme` / `toggleTheme` pair. Animated commits are wrapped in
 * `flushSync` so the React tree and `<html>`'s class both land before the
 * browser captures the "new" view-transition snapshot.
 */
function useThemeActions({
  resolvedTheme,
  isControlled,
  storageKey,
  setLocalOverride,
  onThemeChange,
  disableTransition,
  transitionVariant,
}: ThemeActionsConfig): Pick<ThemeContextValue, "setTheme" | "toggleTheme"> {
  const refs = useThemeCommitRefs(resolvedTheme);

  const setTheme = React.useCallback(
    (nextPreference: ThemePreference, options?: ThemeChangeOptions) => {
      runThemeUpdate(
        nextPreference,
        options,
        {
          isControlled,
          storageKey,
          setLocalOverride,
          onThemeChange,
          disableTransition,
          transitionVariant,
        },
        refs,
      );
    },
    [
      disableTransition,
      isControlled,
      onThemeChange,
      refs,
      setLocalOverride,
      storageKey,
      transitionVariant,
    ],
  );

  const toggleTheme = React.useCallback(
    (trigger?: ThemeToggleTrigger) => {
      setTheme(
        refs.latestResolvedRef.current === "light" ? "dark" : "light",
        toThemeChangeOptions(trigger),
      );
    },
    [refs, setTheme],
  );

  return { setTheme, toggleTheme };
}

function ThemeProvider({
  children,
  defaultTheme = "system",
  value: controlledPreference,
  onThemeChange,
  storageKey = DEFAULT_STORAGE_KEY,
  disableTransition = false,
  transitionVariant = "circle",
}: ThemeProviderProps) {
  const activeStorageKey = normalizeStorageKey(storageKey);
  const isControlled = controlledPreference !== undefined;

  const [localOverride, setLocalOverride] =
    React.useState<ThemePreference | null>(null);

  const systemTheme = React.useSyncExternalStore(
    subscribeToSystemTheme,
    getSystemThemeSnapshot,
    getSystemThemeServerSnapshot,
  );

  const storedPreference = useStoredThemePreference(
    activeStorageKey,
    isControlled,
  );

  const preference: ThemePreference =
    controlledPreference ?? localOverride ?? storedPreference ?? defaultTheme;

  const resolvedTheme = resolveTheme(preference, systemTheme);

  useIsomorphicLayoutEffect(() => {
    applyDocumentTheme(resolvedTheme);
  }, [resolvedTheme]);

  const { setTheme, toggleTheme } = useThemeActions({
    resolvedTheme,
    isControlled,
    storageKey: activeStorageKey,
    setLocalOverride,
    onThemeChange,
    disableTransition,
    transitionVariant,
  });

  const contextValue = React.useMemo<ThemeContextValue>(
    () => ({
      theme: resolvedTheme,
      preference,
      setTheme,
      toggleTheme,
    }),
    [resolvedTheme, preference, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }

  return context;
}

interface ThemeToggleProps extends Omit<ButtonProps, "onClick" | "children"> {
  /** Show "Dark mode" / "Light mode" label beside the icon. */
  showLabel?: boolean;
}

const THEME_TOGGLE_ICON_MOTION =
  "absolute transition-[opacity,transform,scale,rotate] duration-200 ease-[var(--ease-out-strong)] motion-reduce:transition-none motion-reduce:rotate-0 motion-reduce:scale-100";

/**
 * Both icons stay mounted and cross-rotate so the morph is interruptible
 * mid-flight; CSS transitions, not keyframes, so a second click reverses it.
 */
function ThemeToggleIcon({ isLight }: { isLight: boolean }) {
  return (
    <span
      data-slot="theme-toggle-icon"
      aria-hidden="true"
      className="relative inline-flex size-4 shrink-0 items-center justify-center"
    >
      <IconMoon
        aria-hidden="true"
        className={cn(
          THEME_TOGGLE_ICON_MOTION,
          "size-4",
          isLight
            ? "rotate-0 scale-100 opacity-100"
            : "-rotate-90 scale-90 opacity-0",
        )}
      />
      <IconSun
        aria-hidden="true"
        className={cn(
          THEME_TOGGLE_ICON_MOTION,
          "size-4",
          isLight
            ? "rotate-90 scale-90 opacity-0"
            : "rotate-0 scale-100 opacity-100",
        )}
      />
    </span>
  );
}

function ThemeToggle({
  showLabel = true,
  variant = "ghost",
  size,
  className,
  ...props
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  return (
    <Button
      {...props}
      type="button"
      variant={variant}
      size={size ?? (showLabel ? "default" : "icon")}
      data-slot="theme-toggle"
      aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
      onClick={toggleTheme}
      className={cn(showLabel && "w-full justify-start gap-2", className)}
    >
      <ThemeToggleIcon isLight={isLight} />
      {showLabel ? <span>{isLight ? "Dark mode" : "Light mode"}</span> : null}
    </Button>
  );
}

export { ThemeProvider, useTheme, ThemeToggle, getThemeBootstrapScript };

export type {
  Theme,
  ThemePreference,
  ResolvedTheme,
  ThemeChangeOptions,
  ThemeContextValue,
  ThemeProviderProps,
  ThemeToggleProps,
  ThemeToggleTrigger,
  ThemeTransitionEventLike,
  ThemeTransitionVariant,
  ThemeBootstrapScriptOptions,
};
