/* kira-kit-ignore-file spacing-scale: bottom status progress hairline uses a 2px optical bar */
"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import {
  dismissBootScreen,
  type BootScreenVariant,
} from "@/lib/vite-boot-screen";

export type RouteLoadingPhase = "idle" | "loading" | "settling";

/**
 * What a live region should say, tracked apart from the visual phase: a load
 * that has been revealed still has to announce "ready" when it completes, even
 * though it returns to `idle` without a settling pass. `null` is silence — a
 * cancelled or errored cycle never claims the page is ready.
 */
export type RouteLoadingAnnouncement = "loading" | "ready" | null;

/**
 * Handle for one navigation cycle, returned by `start()`. `finish`/`cancel` are
 * ignored once a later cycle has begun, so a slow route that resolves after it
 * was superseded cannot end the cycle that replaced it.
 */
export interface RouteLoadingCycle {
  finish: () => void;
  cancel: () => void;
}

export interface RouteLoadingOptions {
  /** Delay in milliseconds before entering the loading phase. */
  delayMs?: number;
  /** Minimum time in milliseconds the status stays visible once revealed. */
  minimumVisibleMs?: number;
  /** Optional observer called whenever the phase changes. */
  onPhaseChange?: (phase: RouteLoadingPhase) => void;
}

export interface RouteLoadingController {
  /**
   * Begin a navigation cycle and return its handle. Calling it again while a
   * cycle is active continues that cycle (the surface stays visible) and
   * supersedes the previous handle.
   */
  start: () => RouteLoadingCycle;
  /** Complete the active navigation immediately; settles only for remaining minimumVisibleMs. */
  finish: () => void;
  /** Abort any pending timer or active phase immediately and return to idle. */
  cancel: () => void;
  /** Subscribe to phase or announcement changes for React.useSyncExternalStore. */
  subscribe: (listener: () => void) => () => void;
  /** Read the current phase snapshot. */
  getSnapshot: () => RouteLoadingPhase;
  /**
   * Read the current announcement. Notified through `subscribe` alongside the
   * phase, so a live region can outlive the visual and still speak.
   */
  getAnnouncement: () => RouteLoadingAnnouncement;
  /**
   * Milliseconds since the current cycle began, settling included; `0` when
   * idle. This is the one elapsed clock — components must not start their own.
   */
  getElapsedMs: () => number;
}

const DEFAULT_DELAY_MS = 3000;
const DEFAULT_MINIMUM_VISIBLE_MS = 250;
const DEFAULT_LOADING_LABEL = "Loading page";
const DEFAULT_SETTLING_LABEL = "Page ready";

function normalizeDuration(
  value: number | undefined,
  fallback: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;

  return Math.max(0, value);
}

interface RouteLoadingState {
  phase: RouteLoadingPhase;
  announcement: RouteLoadingAnnouncement;
  timer: ReturnType<typeof setTimeout> | null;
  startedAt: number | null;
  revealedAt: number | null;
  epoch: number;
  listeners: Set<() => void>;
  onPhaseChange?: (phase: RouteLoadingPhase) => void;
}

function clearPendingTimer(state: RouteLoadingState) {
  if (state.timer === null) return;
  globalThis.clearTimeout(state.timer);
  state.timer = null;
}

/**
 * Applies the phase and the announcement together and notifies subscribers
 * once, only when either actually changed. Announcement-only updates are real
 * updates: clearing a leftover "ready" leaves the phase idle, and skipping that
 * notification is what left a stale "Page ready" in the live region.
 */
function commit(
  state: RouteLoadingState,
  next: RouteLoadingPhase,
  announcement: RouteLoadingAnnouncement,
) {
  const phaseChanged = state.phase !== next;

  if (!phaseChanged && state.announcement === announcement) return;

  state.phase = next;
  state.announcement = announcement;

  // One clock per episode: it opens on the first `start()` and closes only
  // when the surface is gone, so settling time is part of the reading.
  if (next === "idle") {
    state.startedAt = null;
    state.revealedAt = null;
  }

  // `onPhaseChange` stays a phase observer: clearing "ready" while already idle
  // is not a transition and must not be reported as one.
  if (phaseChanged) state.onPhaseChange?.(next);

  for (const listener of state.listeners) {
    listener();
  }
}

function remainingVisibleMs(
  revealedAt: number | null,
  minimumVisibleMs: number,
): number {
  if (revealedAt === null) return 0;

  return minimumVisibleMs - Math.max(0, performance.now() - revealedAt);
}

interface RouteLoadingControls {
  start: () => RouteLoadingCycle;
  finish: () => void;
  cancel: () => void;
}

function createCycleControls(
  state: RouteLoadingState,
  delayMs: number,
  minimumVisibleMs: number,
): RouteLoadingControls {
  /** Epoch-guarded pair: a stale cycle can no longer end its successor. */
  const cycleHandle = (token: number): RouteLoadingCycle => ({
    finish: () => {
      if (token === state.epoch) finish();
    },
    cancel: () => {
      if (token === state.epoch) cancel();
    },
  });

  const start = (): RouteLoadingCycle => {
    state.epoch += 1;
    const token = state.epoch;
    clearPendingTimer(state);

    // A superseded or redirected navigation continues the visible cycle.
    // Dropping to idle and re-arming the threshold is what made the surface
    // flash off and back on once per redirect.
    if (state.phase !== "idle" || delayMs === 0) {
      state.startedAt ??= performance.now();
      state.revealedAt ??= state.startedAt;
      commit(state, "loading", "loading");

      return cycleHandle(token);
    }

    // A new episode is not ready yet: drop the previous "ready" so the live
    // region stops claiming the last page loaded while this one is in flight.
    commit(state, "idle", null);

    state.startedAt = performance.now();
    state.revealedAt = null;

    state.timer = globalThis.setTimeout(() => {
      if (token !== state.epoch) return;
      state.timer = null;
      state.revealedAt = performance.now();
      commit(state, "loading", "loading");
    }, delayMs);

    return cycleHandle(token);
  };

  const finish = () => {
    if (state.phase === "settling") return;

    state.epoch += 1;
    const token = state.epoch;
    clearPendingTimer(state);

    if (state.phase === "idle") {
      // Nothing was revealed, so there is no visual to end and no announcement
      // to change: the page is already ready.
      state.startedAt = null;
      state.revealedAt = null;

      return;
    }

    const remaining = remainingVisibleMs(state.revealedAt, minimumVisibleMs);
    state.revealedAt = null;

    // The minimum reveal only decides whether a settling pass is still owed;
    // "ready" is announced either way.
    if (remaining <= 0) {
      commit(state, "idle", "ready");

      return;
    }

    state.timer = globalThis.setTimeout(() => {
      if (token !== state.epoch) return;
      state.timer = null;
      commit(state, "idle", "ready");
    }, remaining);
    commit(state, "settling", "ready");
  };

  const cancel = () => {
    state.epoch += 1;
    clearPendingTimer(state);
    // Silence, not "ready": a cancelled or failed navigation must not claim the
    // page loaded. Committed even when the phase is already idle, because the
    // announcement change is exactly what the live region has to hear.
    commit(state, "idle", null);
  };

  return { start, finish, cancel };
}

function createRouteLoading(
  options?: RouteLoadingOptions,
): RouteLoadingController {
  const delayMs = normalizeDuration(options?.delayMs, DEFAULT_DELAY_MS);

  const minimumVisibleMs = normalizeDuration(
    options?.minimumVisibleMs,
    DEFAULT_MINIMUM_VISIBLE_MS,
  );

  const state: RouteLoadingState = {
    phase: "idle",
    announcement: null,
    timer: null,
    startedAt: null,
    revealedAt: null,
    epoch: 0,
    listeners: new Set(),
    onPhaseChange: options?.onPhaseChange,
  };

  const { start, finish, cancel } = createCycleControls(
    state,
    delayMs,
    minimumVisibleMs,
  );

  const subscribe = (listener: () => void) => {
    state.listeners.add(listener);

    return () => {
      state.listeners.delete(listener);
    };
  };

  const getSnapshot = (): RouteLoadingPhase => state.phase;

  const getAnnouncement = (): RouteLoadingAnnouncement => state.announcement;

  const getElapsedMs = (): number => {
    // Idle is 0 even while a delay window is armed: the clock belongs to the
    // surface, and no surface is on screen yet.
    if (state.phase === "idle" || state.startedAt === null) return 0;

    return Math.max(0, Math.round(performance.now() - state.startedAt));
  };

  return {
    start,
    finish,
    cancel,
    subscribe,
    getSnapshot,
    getAnnouncement,
    getElapsedMs,
  };
}

const routeLoadingStatusVariants = cva(
  "pointer-events-none relative select-none overflow-hidden inline-flex min-w-0 items-center gap-2 text-xs font-medium text-popover-foreground transition-opacity duration-150 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-200 motion-reduce:transition-none",
  {
    variants: {
      variant: {
        pill: "rounded-full border border-border bg-popover/95 px-3.5 py-2 shadow-lg ring-1 ring-inset ring-foreground/5 backdrop-blur-md",
        bar: "rounded-lg border border-border bg-popover/95 px-3.5 py-2 shadow-md backdrop-blur-md",
        minimal:
          "rounded-full border border-border/70 bg-popover/90 px-2.5 py-1.5 shadow-sm backdrop-blur-sm",
      },
      position: {
        viewport: "fixed right-4 bottom-4 z-50 max-w-72",
        contained: "absolute right-4 bottom-4 z-10 max-w-64",
        inline: "relative max-w-full",
      },
    },
    defaultVariants: {
      variant: "pill",
      position: "viewport",
    },
  },
);

const routeLoadingOverlayVariants = cva(
  "pointer-events-auto inset-0 bg-background/30 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150 motion-safe:ease-out motion-reduce:transition-none",
  {
    variants: {
      position: {
        viewport: "fixed z-50",
        contained: "absolute z-10",
      },
      blur: {
        true: "backdrop-blur-xs",
        false: "",
      },
    },
    defaultVariants: {
      position: "viewport",
      blur: false,
    },
  },
);

export interface RouteLoadingOverlayProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof routeLoadingOverlayVariants> {
  /** Active phase from createRouteLoading(). Renders only during `"loading"`. */
  phase: RouteLoadingPhase;
}

function RouteLoadingOverlay({
  phase,
  position,
  blur,
  className,
  ...props
}: RouteLoadingOverlayProps) {
  if (phase !== "loading") return null;

  return (
    <div
      data-slot="route-loading-overlay"
      data-phase={phase}
      aria-hidden="true"
      className={cn(routeLoadingOverlayVariants({ position, blur }), className)}
      {...props}
    />
  );
}

export interface RouteLoadingStatusProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof routeLoadingStatusVariants> {
  /** Active phase from createRouteLoading(). */
  phase: RouteLoadingPhase;
  /** Copy displayed and announced during the loading phase. */
  label?: string;
  /** Copy displayed and announced during settling after the route commits. */
  settlingLabel?: string;
  /** Show a subtle bottom progress hairline inside the status surface. Defaults to `true` for pill and bar variants. */
  showProgress?: boolean;
  /** Show a quiet tabular-nums elapsed seconds counter during long loads. Defaults to `false`. */
  showElapsed?: boolean;
  /**
   * Clock to read elapsed seconds from. Pass `controller.getElapsedMs` so the
   * counter matches the lifecycle (settling included) instead of counting from
   * the moment this component mounted.
   */
  getElapsedMs?: () => number;
  /**
   * What the live region should say, from `controller.getAnnouncement()`.
   * Pass it so a completed load is still announced after the surface returns
   * to idle; omit it to derive the copy from `phase`.
   */
  announcement?: RouteLoadingAnnouncement;
  /**
   * Render this component's own polite live region. Defaults to `true`; set
   * `false` when a page-level region already announces the phase, so a
   * completion is not announced twice — or lost when the visual swaps.
   */
  announce?: boolean;
}

function useElapsedSeconds(
  active: boolean,
  getElapsedMs?: () => number,
): number {
  const [seconds, setSeconds] = React.useState(0);

  React.useEffect(() => {
    if (!active) {
      // oxlint-disable-next-line react/set-state-in-effect -- resets elapsed seconds counter when leaving the loading phase.
      setSeconds(0);

      return;
    }

    const started = performance.now();

    const read = () =>
      getElapsedMs ? getElapsedMs() : Math.max(0, performance.now() - started);

    const id = globalThis.setInterval(() => {
      setSeconds(Math.floor(read() / 1000));
    }, 500);

    return () => globalThis.clearInterval(id);
  }, [active, getElapsedMs]);

  return seconds;
}

function StatusGlyph({ phase }: { phase: Exclude<RouteLoadingPhase, "idle"> }) {
  if (phase === "settling") {
    return (
      <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-success/15 text-success motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-150">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="size-3"
        >
          <path
            d="M5 13l4 4L19 7"
            stroke="currentColor"
            strokeWidth="2.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="size-4 shrink-0 text-primary motion-safe:animate-spin"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="2.5"
        className="opacity-20"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StatusProgressTrack({
  phase,
}: {
  phase: Exclude<RouteLoadingPhase, "idle">;
}) {
  return (
    <span
      data-slot="route-loading-progress"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-border/40"
    >
      {phase === "settling" ? (
        <span className="block h-full w-full bg-success transition-colors duration-150 motion-reduce:transition-none" />
      ) : (
        <span className="block h-full w-full bg-gradient-to-r from-transparent via-primary to-transparent motion-safe:animate-shimmer motion-reduce:w-1/2 motion-reduce:bg-primary/60" />
      )}
    </span>
  );
}

/** Fallback for callers that only pass `phase`. */
function phaseToAnnouncement(
  phase: RouteLoadingPhase,
): RouteLoadingAnnouncement {
  if (phase === "idle") return null;

  return phase === "settling" ? "ready" : "loading";
}

function resolveAnnouncement(
  phase: RouteLoadingPhase,
  announcement: RouteLoadingAnnouncement | undefined,
  label: string,
  settlingLabel: string,
): string {
  // `getAnnouncement()` outlives the visual: a long load returns to `idle`
  // without a settling pass, and its completion still has to be spoken.
  const state = announcement ?? phaseToAnnouncement(phase);

  // The visual subtitle may be blanked by design; the live region still needs
  // something to say, or a screen-reader user hears nothing at all.
  if (state === "loading") return label || DEFAULT_LOADING_LABEL;

  if (state === "ready") return settlingLabel || DEFAULT_SETTLING_LABEL;

  return "";
}

/** Polite live region for the current phase; empty when nothing is loading. */
function PhaseLiveRegion({
  enabled,
  announcement,
  slot,
}: {
  enabled: boolean;
  announcement: string;
  slot: string;
}) {
  if (!enabled) return null;

  return (
    <output
      data-slot={slot}
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {announcement}
    </output>
  );
}

function StatusDefaultContent({
  phase,
  announcement,
  showElapsed,
  elapsedSeconds,
}: {
  phase: Exclude<RouteLoadingPhase, "idle">;
  announcement: string;
  showElapsed: boolean;
  elapsedSeconds: number;
}) {
  const displayElapsed = showElapsed && elapsedSeconds > 0;

  return (
    <>
      <StatusGlyph phase={phase} />
      {announcement.length > 0 && (
        <span data-slot="route-loading-label" className="min-w-0 truncate">
          {announcement}
        </span>
      )}
      {displayElapsed && (
        <span
          data-slot="route-loading-elapsed"
          className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground"
        >
          {elapsedSeconds}s
        </span>
      )}
    </>
  );
}

function shouldRenderProgress(
  showProgress: boolean | undefined,
  variant: string | null | undefined,
): boolean {
  if (showProgress !== undefined) return showProgress;

  return variant !== "minimal";
}

function RouteLoadingStatus({
  phase,
  label = DEFAULT_LOADING_LABEL,
  settlingLabel = DEFAULT_SETTLING_LABEL,
  variant = "pill",
  position,
  showProgress,
  showElapsed = false,
  getElapsedMs,
  announcement: announcementProp,
  announce = true,
  className,
  children,
  ...props
}: RouteLoadingStatusProps) {
  const announcement = resolveAnnouncement(
    phase,
    announcementProp,
    label,
    settlingLabel,
  );

  const elapsedSeconds = useElapsedSeconds(
    showElapsed && phase !== "idle",
    getElapsedMs,
  );

  const renderProgress = shouldRenderProgress(showProgress, variant);

  return (
    <>
      <PhaseLiveRegion
        enabled={announce}
        announcement={announcement}
        slot="route-loading-live"
      />
      {phase !== "idle" && (
        <div
          data-slot="route-loading-status"
          data-phase={phase}
          data-variant={variant}
          aria-hidden="true"
          className={cn(
            routeLoadingStatusVariants({ variant, position }),
            className,
          )}
          {...props}
        >
          {children ?? (
            <StatusDefaultContent
              phase={phase}
              announcement={announcement}
              showElapsed={showElapsed}
              elapsedSeconds={elapsedSeconds}
            />
          )}
          {renderProgress && <StatusProgressTrack phase={phase} />}
        </div>
      )}
    </>
  );
}

const routeLoadingScreenVariants = cva(
  "pointer-events-auto inset-0 grid place-items-center overflow-hidden text-center text-foreground transition-opacity duration-200 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200 motion-reduce:transition-none",
  {
    variants: {
      position: {
        viewport: "fixed z-50",
        contained: "absolute z-10",
      },
      backdrop: {
        translucent: "bg-background/80 backdrop-blur-sm",
        solid: "bg-background",
      },
    },
    defaultVariants: {
      position: "viewport",
      backdrop: "translucent",
    },
  },
);

export interface RouteLoadingScreenProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof routeLoadingScreenVariants> {
  /** Active phase from createRouteLoading(). */
  phase: RouteLoadingPhase;
  /** Visual preset matching kiraBootScreen(). Defaults to `"branded"`. */
  variant?: BootScreenVariant;
  /** Monogram text inside the emblem when `logo` is omitted. Defaults to `"K"`. */
  mark?: string;
  /** Optional custom React logo rendered inside the emblem. */
  logo?: React.ReactNode;
  /** Primary title shown beneath the emblem. */
  title?: string;
  /** Copy shown beneath title during `"loading"`. */
  subtitle?: string;
  /** Copy shown and announced during `"settling"`. */
  settlingSubtitle?: string;
  /**
   * What the live region should say, from `controller.getAnnouncement()`.
   * Pass it so a completed load is still announced after the surface returns
   * to idle; omit it to derive the copy from `phase`.
   */
  announcement?: RouteLoadingAnnouncement;
  /**
   * Render this screen's own polite live region. Defaults to `true`; set
   * `false` when a page-level region already announces the phase.
   */
  announce?: boolean;
}

function BootScreenEmblem({
  variant,
  phase,
  mark,
  logo,
}: {
  variant: BootScreenVariant;
  phase: Exclude<RouteLoadingPhase, "idle">;
  mark: string;
  logo?: React.ReactNode;
}) {
  if (variant === "minimal") {
    return phase === "settling" ? (
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-success/15 text-success motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-150">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="size-4"
        >
          <path
            d="M5 13l4 4L19 7"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    ) : (
      <span
        aria-hidden="true"
        className="size-7 rounded-full border-2 border-border border-t-primary motion-safe:animate-spin"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid size-14 place-items-center rounded-2xl border bg-muted/30 transition-colors duration-200 motion-reduce:transition-none",
        phase === "settling" ? "border-success/50" : "border-border",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-10 place-items-center rounded-lg text-base font-bold",
          variant === "editorial"
            ? "border border-border bg-background text-foreground shadow-2xs"
            : "bg-primary text-primary-foreground shadow-xs",
        )}
      >
        {logo ?? mark}
      </span>
    </div>
  );
}

function BootScreenTrack({
  variant,
  phase,
}: {
  variant: BootScreenVariant;
  phase: Exclude<RouteLoadingPhase, "idle">;
}) {
  if (variant === "minimal") return null;

  return (
    <span
      aria-hidden="true"
      className="relative h-0.5 w-28 overflow-hidden rounded-full bg-border"
    >
      {phase === "settling" ? (
        <span className="block h-full w-full bg-success" />
      ) : (
        <span className="block h-full w-full bg-gradient-to-r from-transparent via-primary to-transparent motion-safe:animate-shimmer motion-reduce:w-1/2 motion-reduce:bg-primary/60" />
      )}
    </span>
  );
}

/**
 * Full-surface route-loading screen matching `kiraBootScreen()`'s language, so
 * cold boot and slow navigation feel like one experience. It covers and blocks
 * the route underneath; `contained` + `solid` covers a panel instead.
 */
function screenClassName({
  phase,
  position,
  backdrop,
  className,
}: Pick<
  RouteLoadingScreenProps,
  "phase" | "position" | "backdrop" | "className"
>) {
  // Settling means the page is committed: keep it visible and interactive
  // underneath instead of covering it again.
  const settling = phase === "settling";

  return cn(
    routeLoadingScreenVariants({
      position,
      backdrop: settling ? "translucent" : backdrop,
    }),
    settling && "pointer-events-none bg-background/60",
    className,
  );
}

function RouteLoadingScreen({
  phase,
  variant = "branded",
  position,
  backdrop,
  mark = "K",
  logo,
  title = "Loading",
  subtitle = DEFAULT_LOADING_LABEL,
  settlingSubtitle = DEFAULT_SETTLING_LABEL,
  announcement: announcementProp,
  announce = true,
  className,
  ...props
}: RouteLoadingScreenProps) {
  const announcement = resolveAnnouncement(
    phase,
    announcementProp,
    subtitle,
    settlingSubtitle,
  );

  return (
    <>
      <PhaseLiveRegion
        enabled={announce}
        announcement={announcement}
        slot="route-loading-screen-live"
      />
      {phase !== "idle" && (
        <div
          data-slot="route-loading-screen"
          data-phase={phase}
          data-variant={variant}
          aria-hidden="true"
          className={screenClassName({ phase, position, backdrop, className })}
          {...props}
        >
          <div className="relative grid justify-items-center gap-3 p-6">
            <BootScreenEmblem
              variant={variant}
              phase={phase}
              mark={mark}
              logo={logo}
            />
            <div className="space-y-1">
              <p
                className={cn(
                  "font-semibold tracking-tight text-foreground",
                  variant === "editorial" ? "text-base" : "text-sm",
                )}
              >
                {title}
              </p>
              {announcement.length > 0 && (
                <p className="text-xs text-muted-foreground">{announcement}</p>
              )}
            </div>
            <BootScreenTrack variant={variant} phase={phase} />
          </div>
        </div>
      )}
    </>
  );
}

export {
  createRouteLoading,
  dismissBootScreen,
  RouteLoadingOverlay,
  RouteLoadingScreen,
  RouteLoadingStatus,
  routeLoadingOverlayVariants,
  routeLoadingScreenVariants,
  routeLoadingStatusVariants,
};
