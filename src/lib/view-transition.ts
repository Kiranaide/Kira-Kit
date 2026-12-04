type ViewTransitionUpdate = () => void | Promise<void>;

/** Viewport coordinates (CSS pixels) the reveal circle grows from. */
type TransitionOrigin = { readonly x: number; readonly y: number };

/** `reveal` grows a clip-path from a trigger; `fade` crossfades with no anchor. */
type ThemeTransitionKind = "reveal" | "fade";

/**
 * Curated theme-swap motion. `circle`, `wipe`, and `curtain` are clip-path
 * reveals sharing `:root[data-theme-transition="reveal"]`; `fade` is an
 * unanchored crossfade; `none` swaps instantly with no View Transition.
 */
type ThemeTransitionVariant = "circle" | "fade" | "wipe" | "curtain" | "none";

interface ThemeTransitionOptions {
  /** Trigger position. Omit for an unanchored full-viewport crossfade. */
  origin?: TransitionOrigin;
  /** Reveal duration in ms. Defaults to 380 (`circle`), 340 (`wipe`), 360 (`curtain`). */
  duration?: number;
  /** Transition style. Defaults to `"circle"`. */
  variant?: ThemeTransitionVariant;
}

/** Resolved clip-path keyframes and duration for a clip-path reveal variant. */
interface RevealSpec {
  clipPath: [string, string];
  duration: number;
}

/** Anything a pointer/keyboard activation can hand over as a trigger origin. */
type TransitionOriginTarget =
  | Element
  | {
      readonly clientX: number;
      readonly clientY: number;
      readonly currentTarget: EventTarget | null;
    }
  | null
  | undefined;

const THEME_TRANSITION_EASING = "cubic-bezier(0.23, 1, 0.32, 1)";
const THEME_REVEAL_DURATION = 380;
const THEME_WIPE_DURATION = 340;
const THEME_CURTAIN_DURATION = 360;

/**
 * Monotonic id of the newest theme transition. Older transitions compare
 * against it so a rapid second click never starts a stale animation or clears
 * the attribute the newer transition still needs.
 */
let activeThemeTransitionId = 0;
let activeThemeTransition: ViewTransition | undefined;

function supportsViewTransitions(): boolean {
  return (
    typeof document !== "undefined" &&
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- feature detection at the browser API boundary.
    typeof document.startViewTransition === "function"
  );
}

function supportsViewTransitionTypes(): boolean {
  return (
    supportsViewTransitions() &&
    CSS.supports("selector(:active-view-transition-type(route-change))")
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function getElementCenter(element: Element): TransitionOrigin {
  const rect = element.getBoundingClientRect();

  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function getActivationCenter(
  target: EventTarget | null,
): TransitionOrigin | undefined {
  if (typeof Element === "undefined" || !(target instanceof Element)) {
    return undefined;
  }

  return getElementCenter(target);
}

/**
 * Resolves the pixel a theme reveal should grow from: the pointer position of
 * a click, or the activated element's centre for keyboard activation (a
 * keyboard event carries `clientX === clientY === 0`).
 */
function getTransitionOrigin(
  target: TransitionOriginTarget,
): TransitionOrigin | undefined {
  if (target === null || target === undefined) {
    return undefined;
  }

  if (!("clientX" in target)) {
    return getElementCenter(target);
  }

  if (target.clientX !== 0 || target.clientY !== 0) {
    return { x: target.clientX, y: target.clientY };
  }

  return getActivationCenter(target.currentTarget);
}

/**
 * Resolves the clip-path keyframes for a reveal variant, so every clip-path
 * variant reuses one `reveal` CSS rule. Returns `undefined` for `fade`/
 * `none`, and for `circle` without an origin (which falls back to `fade`).
 */
function buildCircleSpec(
  origin: TransitionOrigin | undefined,
  duration: number | undefined,
): RevealSpec | undefined {
  if (origin === undefined) {
    return undefined;
  }

  const endRadius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  );

  return {
    clipPath: [
      `circle(0px at ${origin.x}px ${origin.y}px)`,
      `circle(${endRadius}px at ${origin.x}px ${origin.y}px)`,
    ],
    duration: duration ?? THEME_REVEAL_DURATION,
  };
}

function buildWipeSpec(
  origin: TransitionOrigin | undefined,
  duration: number | undefined,
): RevealSpec {
  const fromRight = origin !== undefined && origin.x > window.innerWidth / 2;

  return {
    clipPath: [
      fromRight ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)",
      "inset(0 0 0 0)",
    ],
    duration: duration ?? THEME_WIPE_DURATION,
  };
}

function buildCurtainSpec(
  origin: TransitionOrigin | undefined,
  duration: number | undefined,
): RevealSpec {
  const fromBottom = origin !== undefined && origin.y > window.innerHeight / 2;

  return {
    clipPath: [
      fromBottom ? "inset(100% 0 0 0)" : "inset(0 0 100% 0)",
      "inset(0 0 0 0)",
    ],
    duration: duration ?? THEME_CURTAIN_DURATION,
  };
}

function buildRevealSpec(
  variant: ThemeTransitionVariant,
  origin: TransitionOrigin | undefined,
  duration: number | undefined,
): RevealSpec | undefined {
  if (variant === "circle") {
    return buildCircleSpec(origin, duration);
  }

  if (variant === "wipe") {
    return buildWipeSpec(origin, duration);
  }

  if (variant === "curtain") {
    return buildCurtainSpec(origin, duration);
  }

  return undefined;
}

function resolveTransitionKind(
  spec: RevealSpec | undefined,
): ThemeTransitionKind {
  return spec === undefined ? "fade" : "reveal";
}

function canRunThemeTransition(variant: ThemeTransitionVariant): boolean {
  return (
    variant !== "none" && supportsViewTransitions() && !prefersReducedMotion()
  );
}

function runReveal(
  transition: ViewTransition,
  spec: RevealSpec,
  transitionId: number,
): void {
  void transition.ready
    .then(() => {
      if (transitionId !== activeThemeTransitionId) {
        return;
      }

      document.documentElement.animate(
        { clipPath: spec.clipPath },
        {
          duration: spec.duration,
          easing: THEME_TRANSITION_EASING,
          fill: "both",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {
      // `ready` rejects when a newer transition skips this one.
    });
}

function clearThemeTransition(root: HTMLElement, transitionId: number): void {
  if (transitionId === activeThemeTransitionId) {
    activeThemeTransition = undefined;
    delete root.dataset.themeTransition;
  }
}

/**
 * Cancels any in-flight theme View Transition and clears its root attribute so
 * a newer synchronous theme commit is never visually overwritten by an older
 * queued snapshot.
 */
function cancelThemeTransition(): void {
  activeThemeTransitionId += 1;
  const transition = activeThemeTransition;
  activeThemeTransition = undefined;

  if (typeof document !== "undefined") {
    delete document.documentElement.dataset.themeTransition;
  }

  transition?.skipTransition();
}

/**
 * Runs a theme swap inside a View Transition using the requested variant.
 * Falls back to a direct update when the variant is `"none"`, the browser
 * lacks View Transitions, or the user asked for reduced motion.
 */
function startThemeTransition(
  update: ViewTransitionUpdate,
  options?: ThemeTransitionOptions,
): ViewTransition | undefined {
  const variant = options?.variant ?? "circle";

  if (!canRunThemeTransition(variant)) {
    cancelThemeTransition();
    void update();

    return undefined;
  }

  const root = document.documentElement;
  const origin = options?.origin;
  const duration = options?.duration;
  const revealSpec = buildRevealSpec(variant, origin, duration);
  const kind = resolveTransitionKind(revealSpec);
  const transitionId = (activeThemeTransitionId += 1);

  root.dataset.themeTransition = kind;

  let transition: ViewTransition;

  try {
    transition = document.startViewTransition(update);
  } catch {
    clearThemeTransition(root, transitionId);
    void update();

    return undefined;
  }

  activeThemeTransition = transition;

  if (revealSpec === undefined) {
    void transition.ready.catch(() => undefined);
  } else {
    runReveal(transition, revealSpec, transitionId);
  }

  void transition.finished
    .catch(() => {
      // `finished` rejects when a newer transition skips this one.
    })
    .finally(() => {
      clearThemeTransition(root, transitionId);
    });

  return transition;
}

/**
 * Runs a DOM update inside a native view transition when the browser supports
 * it and the user has not asked for reduced motion; otherwise runs it directly.
 */
function startViewTransition(
  update: ViewTransitionUpdate,
): ViewTransition | undefined {
  if (!supportsViewTransitions() || prefersReducedMotion()) {
    void update();

    return undefined;
  }

  return document.startViewTransition(update);
}

export {
  cancelThemeTransition,
  getTransitionOrigin,
  startThemeTransition,
  startViewTransition,
  supportsViewTransitionTypes,
  supportsViewTransitions,
  type ThemeTransitionKind,
  type ThemeTransitionOptions,
  type ThemeTransitionVariant,
  type TransitionOrigin,
  type TransitionOriginTarget,
  type ViewTransitionUpdate,
};
