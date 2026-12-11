/* oxlint-disable react/only-export-components -- public compound API and hooks */
"use client";

import * as React from "react";
import {
  isNumberProp,
  isStringProp,
  omitComponentProps,
  reactContentKey,
  resolveComponentDefaults,
  withOccurrenceKeys,
} from "@/lib/component-utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconInfoCircle,
  IconPlayerPause,
  IconPlayerPlay,
  IconX,
} from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  Button,
  buttonVariants,
  type ButtonProps,
} from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "cn";

const announcementBarVariants = cva(
  "relative flex w-full min-w-0 flex-wrap items-center gap-3 px-4 py-3 text-sm",
  {
    variants: {
      variant: {
        default: "bg-muted text-foreground",
        info: "bg-info/10 text-foreground",
        success: "bg-success/10 text-foreground",
        warning: "bg-warning/10 text-foreground",
        destructive: "bg-destructive/10 text-foreground",
      },
      position: {
        inline: "",
        top: "sticky top-0 z-50",
        bottom: "fixed inset-x-0 bottom-0 z-50",
        floating:
          "fixed inset-x-4 top-4 z-50 mx-auto max-w-2xl rounded-lg border border-border shadow-lg",
      },
      priority: {
        low: "",
        normal: "",
        high: "font-medium",
        critical: "font-semibold",
      },
    },
    defaultVariants: {
      variant: "default",
      position: "inline",
      priority: "normal",
    },
  },
);

type AnnouncementVariant = NonNullable<
  VariantProps<typeof announcementBarVariants>["variant"]
>;

type AnnouncementPosition = NonNullable<
  VariantProps<typeof announcementBarVariants>["position"]
>;

type AnnouncementPriority = NonNullable<
  VariantProps<typeof announcementBarVariants>["priority"]
>;

type AnnouncementUrgency = "polite" | "assertive";

type AnimationType = "slide" | "fade" | "scale" | "none";

type PersistMode = "session" | "persistent";

interface AnnouncementBarProps
  extends
    Omit<useRender.ComponentProps<"div">, "className">,
    VariantProps<typeof announcementBarVariants> {
  className?: string;
  urgency?: AnnouncementUrgency;
  autoDismiss?: number;
  showProgress?: boolean;
  marquee?: boolean;
  icon?: React.ReactNode;
  dismissible?: boolean;
  persistMode?: PersistMode;
  expiresAt?: Date;
  startsAt?: Date;
  onDismiss?: () => void;
  animation?: AnimationType;
  announcementId?: string;
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  disabled?: boolean;
}

interface AnnouncementBarContentProps extends React.ComponentProps<"div"> {
  marquee?: boolean;
}

interface AnnouncementBarActionProps extends Omit<
  ButtonProps,
  "className" | "onClick" | "variant" | "size"
> {
  onClick?: React.MouseEventHandler<HTMLElement>;
  href?: string;
  target?: string;
  rel?: string;
  download?: string | boolean;
  variant?: "link" | "button" | "outline";
  className?: string;
}

interface AnnouncementBarDismissProps extends React.ComponentProps<
  typeof Button
> {
  label?: string;
}

interface AnnouncementBarIconProps extends React.ComponentProps<"span"> {
  icon?: React.ReactNode;
  variant?: AnnouncementVariant;
}

interface AnnouncementBarProgressProps extends React.ComponentProps<"div"> {
  value: number;
  variant?: AnnouncementVariant;
  duration?: number;
  paused?: boolean;
}

interface AnnouncementBarContextValue {
  variant: AnnouncementVariant;
  priority: AnnouncementPriority;
  urgency: AnnouncementUrgency;
  isPaused: boolean;
  playbackPaused: boolean;
  setIsPaused: (paused: boolean) => void;
  dismiss: () => void;
  extend: () => void;
  disabled: boolean;
}

const AnnouncementBarContext = React.createContext<
  AnnouncementBarContextValue | undefined
>(undefined);

function useAnnouncementBar() {
  const context = React.useContext(AnnouncementBarContext);

  if (!context)
    throw new Error("useAnnouncementBar must be used within AnnouncementBar");

  return context;
}

function createAnnouncementActivityStore(element: HTMLElement | null) {
  let intersects = true;

  return {
    getSnapshot: () =>
      Boolean(
        element &&
        document.visibilityState !== "hidden" &&
        intersects &&
        element.getClientRects().length,
      ),
    subscribe: (notify: () => void) => {
      if (!element) return () => {};

      const observer =
        typeof IntersectionObserver === "undefined"
          ? null
          : new IntersectionObserver(([entry]) => {
              intersects = entry.isIntersecting;
              notify();
            });

      const resize =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(notify);

      observer?.observe(element);
      resize?.observe(element);
      document.addEventListener("visibilitychange", notify);
      window.addEventListener("resize", notify);

      return () => {
        observer?.disconnect();
        resize?.disconnect();
        document.removeEventListener("visibilitychange", notify);
        window.removeEventListener("resize", notify);
      };
    },
  };
}

/** Browser visibility is external state; hidden panels and documents stop timers. */
function useAnnouncementActivity(element: HTMLElement | null) {
  const store = React.useMemo(
    () => createAnnouncementActivityStore(element),
    [element],
  );

  return React.useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => false,
  );
}

const dismissalEvent = "kira-announcement-dismissal";
const volatileDismissals = new Map<string, boolean>();

function subscribeAnnouncementStorage(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(dismissalEvent, notify);

  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(dismissalEvent, notify);
  };
}

function useAnnouncementDismiss(key: string, mode: PersistMode = "persistent") {
  const storageKey = `announcement-${key}`;
  const identity = `${mode}:${storageKey}`;

  const getSnapshot = React.useCallback(() => {
    if (!key || typeof window === "undefined") return false;

    if (volatileDismissals.has(identity))
      return volatileDismissals.get(identity) ?? false;

    try {
      return (
        (mode === "persistent"
          ? window.localStorage
          : window.sessionStorage
        ).getItem(storageKey) === "dismissed"
      );
    } catch {
      return volatileDismissals.get(identity) ?? false;
    }
  }, [key, mode, storageKey, identity]);

  const dismissed = React.useSyncExternalStore(
    subscribeAnnouncementStorage,
    getSnapshot,
    () => false,
  );

  const write = React.useCallback(
    (value: boolean) => {
      if (!key || typeof window === "undefined") return;

      try {
        const storage =
          mode === "persistent" ? window.localStorage : window.sessionStorage;

        if (value) storage.setItem(storageKey, "dismissed");
        else storage.removeItem(storageKey);
        volatileDismissals.delete(identity);
      } catch {
        volatileDismissals.set(identity, value);
        // The in-memory value preserves dismissal when browser storage is unavailable.
      }

      window.dispatchEvent(new Event(dismissalEvent));
    },
    [key, mode, storageKey, identity],
  );

  const dismiss = React.useCallback(() => write(true), [write]);
  const reset = React.useCallback(() => write(false), [write]);

  return [dismissed, dismiss, reset] as const;
}

// One shared clock, suspended in hidden documents, instead of one interval per part.
let clockTime = Date.now();
const clockListeners = new Set<() => void>();
let clockInterval: ReturnType<typeof setInterval> | undefined;

function refreshClock() {
  clockTime = Date.now();
  clockListeners.forEach((notify) => notify());
}

function syncClockVisibility() {
  clearInterval(clockInterval);
  clockInterval = undefined;
  refreshClock();

  if (document.visibilityState !== "hidden")
    clockInterval = setInterval(refreshClock, 1000);
}

function subscribeClock(notify: () => void) {
  clockListeners.add(notify);

  if (clockListeners.size === 1) {
    document.addEventListener("visibilitychange", syncClockVisibility);
    syncClockVisibility();
  }

  return () => {
    clockListeners.delete(notify);

    if (!clockListeners.size) {
      clearInterval(clockInterval);
      clockInterval = undefined;
      document.removeEventListener("visibilitychange", syncClockVisibility);
    }
  };
}

const getClock = () => clockTime;
const getServerClock = () => 0;
const subscribeNoClock = () => () => {};

function useAnnouncementExpiry(expiresAt?: Date) {
  const target = expiresAt?.getTime();
  const enabled = target !== undefined && Number.isFinite(target);

  const now = React.useSyncExternalStore(
    enabled ? subscribeClock : subscribeNoClock,
    getClock,
    getServerClock,
  );

  return target !== undefined && Number.isFinite(target) && now >= target;
}

function countdownLabel(
  target: number | undefined,
  now: number,
): string | null {
  if (target === undefined || !Number.isFinite(target)) return null;
  const remaining = Math.max(0, Math.ceil((target - now) / 1000));

  if (!remaining) return null;
  const days = Math.floor(remaining / 86_400);
  const hours = Math.floor((remaining % 86_400) / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;

  if (days) return `${days}d ${hours}h`;

  if (hours) return `${hours}h ${minutes}m`;

  return `${minutes}m ${seconds}s`;
}

function isPositiveDuration(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0;
}

function createPausedClockStore(_timestamp: number | undefined) {
  let snapshot = clockTime;

  return {
    getSnapshot: () => snapshot,
    subscribe: (notify: () => void) => {
      snapshot = clockListeners.size ? clockTime : Date.now();
      notify();

      return () => {};
    },
  };
}

function useCountdown(target?: Date, paused = false) {
  const timestamp = target?.getTime();

  const pausedStore = React.useMemo(
    () => (paused ? createPausedClockStore(timestamp) : null),
    [paused, timestamp],
  );

  const enabled =
    timestamp !== undefined && Number.isFinite(timestamp) && !paused;

  const activeSubscribe = enabled ? subscribeClock : subscribeNoClock;
  const subscribe = pausedStore ? pausedStore.subscribe : activeSubscribe;

  const snapshot = pausedStore ? pausedStore.getSnapshot : getClock;
  const now = React.useSyncExternalStore(subscribe, snapshot, getServerClock);

  return countdownLabel(timestamp, now);
}

const announcementBarDefaults = {
  variant: "default",
  position: "inline",
  priority: "normal",
  urgency: "polite",
  showProgress: false,
  marquee: false,
  dismissible: false,
  persistMode: "persistent",
  animation: "slide",
  disabled: false,
} as const;

const announcementBarOmittedProps = [
  "className",
  "variant",
  "position",
  "priority",
  "urgency",
  "autoDismiss",
  "showProgress",
  "marquee",
  "icon",
  "dismissible",
  "persistMode",
  "expiresAt",
  "startsAt",
  "announcementId",
  "onDismiss",
  "animation",
  "paused",
  "onPausedChange",
  "disabled",
  "children",
  "ref",
  "render",
] as const;

function AnnouncementBar(input: AnnouncementBarProps) {
  const options = resolveComponentDefaults(input, announcementBarDefaults);
  const props = omitComponentProps(input, announcementBarOmittedProps);
  const settings = { ...options, props };
  const [element, setElement] = React.useState<HTMLDivElement | null>(null);
  const dismissal = useAnnouncementDismissal(settings);
  const playback = useAnnouncementPlayback(settings, element);

  const schedule = useAnnouncementSchedule(options.startsAt, options.expiresAt);

  const timer = useAnnouncementDismissTimer({
    ...settings,
    ...dismissal,
    ...playback,
    ...schedule,
  });

  const rendered = useAnnouncementSurface({
    ...settings,
    ...dismissal,
    ...playback,
    ...schedule,
    ...timer,
    setElement,
  });

  return (
    <AnnouncementBarContext.Provider
      value={{
        variant: options.variant ?? "default",
        priority: options.priority ?? "normal",
        urgency:
          options.priority === "critical" ? "assertive" : options.urgency,
        isPaused: playback.isPaused,
        playbackPaused: playback.playbackPaused,
        setIsPaused: playback.setIsPaused,
        dismiss: dismissal.dismiss,
        extend: timer.extend,
        disabled: options.disabled,
      }}
    >
      {rendered}
    </AnnouncementBarContext.Provider>
  );
}

const variantIcons: Record<AnnouncementVariant, React.ReactNode> = {
  default: <IconInfoCircle aria-hidden="true" className="size-5" />,
  info: <IconInfoCircle aria-hidden="true" className="size-5" />,
  success: <IconCheck aria-hidden="true" className="size-5" />,
  warning: <IconAlertTriangle aria-hidden="true" className="size-5" />,
  destructive: <IconAlertCircle aria-hidden="true" className="size-5" />,
};

const iconColors: Record<AnnouncementVariant, string> = {
  default: "text-muted-foreground",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
};

function AnnouncementBarIcon({
  icon,
  variant,
  className,
  ...props
}: AnnouncementBarIconProps) {
  const context = React.useContext(AnnouncementBarContext);
  const current = variant ?? context?.variant ?? "default";

  return (
    <span
      data-slot="announcement-bar-icon"
      aria-hidden="true"
      className={cn("shrink-0", iconColors[current], className)}
      {...props}
    >
      {icon === undefined ? variantIcons[current] : icon}
    </span>
  );
}

function AnnouncementBarContent({
  marquee = false,
  className,
  children,
  ref,
  ...props
}: AnnouncementBarContentProps) {
  const context = React.useContext(AnnouncementBarContext);
  const reducedMotion = useReducedMotion();
  const [element, setElement] = React.useState<HTMLDivElement | null>(null);
  const [paused, setPaused] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const active = useAnnouncementActivity(element);

  const playbackPaused = Boolean(
    paused || context?.playbackPaused || reducedMotion,
  );

  const stopped = [playbackPaused, hovered, !active, context?.isPaused].some(
    Boolean,
  );

  const moving = marquee && !stopped;

  // SAFETY: Native element props are valid; data attributes and numeric CSS custom properties extend React's closed types.
  return useRender({
    defaultTagName: "div",
    ref: [ref ?? null, setElement],
    props: mergeProps<"div">(
      {
        "data-slot": "announcement-bar-content",
        role: "status",
        "aria-live": context?.urgency ?? "polite",
        "aria-atomic": true,
        className: cn(
          "flex min-w-0 flex-1 basis-48 flex-wrap items-center gap-3 wrap-anywhere sm:basis-0",
          className,
        ),
        onPointerEnter: () => setHovered(true),
        onPointerLeave: () => setHovered(false),
        onFocusCapture: (event) => {
          // SAFETY: focus targets inside the content container are elements.
          if (
            !(event.target as Element).closest(
              '[data-slot="announcement-bar-marquee-pause"]',
            )
          )
            setPaused(true);
        },
        children: (
          <AnnouncementBarMessageView
            moving={moving}
            setPaused={setPaused}
            marquee={marquee}
            playbackPaused={playbackPaused}
            context={context}
            reducedMotion={reducedMotion}
          >
            {children}
          </AnnouncementBarMessageView>
        ),
      } as React.ComponentProps<"div">,
      props,
    ),
  });
}

function AnnouncementBarAction({
  href,
  target,
  rel,
  download,
  variant = "link",
  className,
  render,
  nativeButton,
  ref,
  disabled,
  focusableWhenDisabled,
  onClick,
  ...props
}: AnnouncementBarActionProps) {
  const context = React.useContext(AnnouncementBarContext);
  const inactive = disabled || context?.disabled;

  const classes = cn(
    buttonVariants({
      variant: variant === "button" ? "secondary" : variant,
      size: "sm",
    }),
    "min-h-11 max-w-full whitespace-normal wrap-anywhere text-start sm:min-h-8",
    { "text-current underline": variant === "link" },
    "motion-reduce:transition-none",
    { "pointer-events-none opacity-50": inactive },
    className,
  );

  const link = useRender({
    defaultTagName: "a",
    render,
    ref,
    state: { disabled: Boolean(inactive) },
    enabled: Boolean(href),
    props: {
      ...props,
      "data-slot": "announcement-bar-action",
      "data-disabled": inactive || undefined,
      href: inactive ? undefined : href,
      target,
      rel,
      download,
      role: "link",
      "aria-disabled": inactive || undefined,
      tabIndex: announcementActionTabIndex(
        inactive,
        focusableWhenDisabled,
        props.tabIndex,
      ),
      className: classes,
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        if (inactive) event.preventDefault();
        else onClick?.(event);
      },
    },
  });

  if (href) return link;

  return (
    <Button
      data-slot="announcement-bar-action"
      variant="ghost"
      nativeButton={nativeButton ?? !render}
      render={render}
      ref={ref}
      className={classes}
      {...props}
      disabled={inactive}
      focusableWhenDisabled={focusableWhenDisabled}
      onClick={onClick}
    />
  );
}

function AnnouncementBarDismiss({
  label = "Dismiss announcement",
  onClick,
  className,
  ...props
}: AnnouncementBarDismissProps) {
  const context = React.useContext(AnnouncementBarContext);

  return (
    <Button
      data-slot="announcement-bar-dismiss"
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      className={cn("ms-auto size-11 shrink-0 text-current", className)}
      {...props}
      disabled={props.disabled || context?.disabled}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) context?.dismiss();
      }}
    >
      <IconX aria-hidden="true" className="size-4" />
    </Button>
  );
}

function AnnouncementBarPause({
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  const context = useAnnouncementBar();

  return (
    <Button
      data-slot="announcement-bar-pause"
      type="button"
      variant="ghost"
      size="sm"
      aria-pressed={context.playbackPaused}
      className={cn("min-h-11 sm:min-h-8", className)}
      {...props}
      disabled={props.disabled || context.disabled}
      onClick={(event) => {
        props.onClick?.(event);

        if (!event.defaultPrevented)
          context.setIsPaused(!context.playbackPaused);
      }}
    >
      <span
        key={String(context.playbackPaused)}
        data-slot="announcement-bar-playback-icon"
        className="inline-flex motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 duration-150"
      >
        {context.playbackPaused ? (
          <IconPlayerPlay aria-hidden="true" className="size-4" />
        ) : (
          <IconPlayerPause aria-hidden="true" className="size-4" />
        )}
      </span>
      {context.playbackPaused ? "Resume timer" : "Pause timer"}
    </Button>
  );
}

function AnnouncementBarProgress({
  value,
  variant = "default",
  duration,
  paused = false,
  className,
  ...props
}: AnnouncementBarProgressProps) {
  const reducedMotion = useReducedMotion();

  const percent = Number.isFinite(value)
    ? Math.max(0, Math.min(100, value))
    : 0;

  const [initialPercent] = React.useState(percent);
  const hasDuration = isPositiveDuration(duration);
  const animated = hasDuration && !reducedMotion;

  const colors: Record<AnnouncementVariant, string> = {
    default: "bg-muted-foreground",
    info: "bg-info",
    success: "bg-success",
    warning: "bg-warning",
    destructive: "bg-destructive",
  };

  return (
    <div
      data-slot="announcement-bar-progress"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The custom visual progress track exposes its range via ARIA while retaining its existing animation.
      role="progressbar"
      aria-label="Time remaining"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className={cn(
        "absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-foreground/10",
        className,
      )}
      {...props}
    >
      {animated && (
        <style data-slot="announcement-bar-progress-style">
          {
            "@keyframes kira-announcement-progress { to { transform: scaleX(0); } }"
          }
        </style>
      )}
      <div
        data-slot="announcement-bar-progress-fill"
        className={cn(
          "h-full w-full origin-left rtl:origin-right",
          {
            "transition-transform duration-300 ease-linear motion-reduce:transition-none":
              !hasDuration,
          },
          colors[variant],
        )}
        style={
          animated
            ? {
                transform: "scaleX(1)",
                animation: `kira-announcement-progress ${duration}ms linear forwards`,
                animationDelay: `${-duration * (1 - initialPercent / 100)}ms`,
                animationPlayState: paused ? "paused" : "running",
              }
            : { transform: `scaleX(${percent / 100})` }
        }
      />
    </div>
  );
}

interface AnnouncementStackProps extends React.ComponentProps<"div"> {
  position?: "inline" | "top" | "bottom";
  maxVisible?: number;
}

function AnnouncementStack({
  children,
  className,
  position = "inline",
  maxVisible = 3,
  ...props
}: AnnouncementStackProps) {
  const [expanded, setExpanded] = React.useState(false);
  const id = React.useId();
  const items = React.Children.toArray(children);

  const limit = Number.isFinite(maxVisible)
    ? Math.max(1, Math.floor(maxVisible))
    : 3;

  const hiddenCount = Math.max(0, items.length - limit);

  return (
    <div
      data-slot="announcement-stack"
      className={cn(
        "flex min-w-0 flex-col gap-2 **:data-[slot=announcement-bar]:relative **:data-[slot=announcement-bar]:inset-auto",
        { "sticky top-0 z-50": position === "top" },
        { "fixed inset-x-0 bottom-0 z-50": position === "bottom" },
        className,
      )}
      {...props}
    >
      <div data-slot="announcement-stack-items" id={id} className="space-y-2">
        {items.map((child, index) => (
          <div
            data-slot="announcement-stack-item"
            key={React.isValidElement(child) ? (child.key ?? index) : index}
            hidden={!expanded && index >= limit}
          >
            {child}
          </div>
        ))}
      </div>
      {hiddenCount > 0 && (
        <Button
          data-slot="announcement-stack-toggle"
          variant="ghost"
          size="sm"
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="min-h-11"
        >
          {expanded
            ? "Show fewer announcements"
            : `Show ${hiddenCount} more announcement${hiddenCount === 1 ? "" : "s"}`}
        </Button>
      )}
    </div>
  );
}

interface AnnouncementBarCountdownProps extends React.ComponentProps<"span"> {
  to: Date;
  prefix?: string;
  expiredLabel?: string;
  paused?: boolean;
}

function AnnouncementBarCountdown({
  to,
  prefix = "Ends in",
  expiredLabel = "Ended",
  paused = false,
  className,
  ...props
}: AnnouncementBarCountdownProps) {
  const context = React.useContext(AnnouncementBarContext);
  const label = useCountdown(to, paused || Boolean(context?.isPaused));
  const valid = Number.isFinite(to.getTime());

  let content: React.ReactNode = "Deadline unavailable";

  if (valid && !label) content = expiredLabel;
  else if (valid && label)
    content = (
      <>
        <span data-slot="announcement-bar-countdown-prefix">{prefix}</span>
        {/* kira-kit-ignore spacing-scale: inline announcement text keeps compact optical gaps */}
        <span
          data-slot="announcement-bar-countdown-value"
          className="inline-flex items-baseline gap-1.5"
        >
          <span className="sr-only">{label}</span>
          {label.split(" ").map((part) => (
            // kira-kit-ignore spacing-scale: inline announcement text keeps compact optical gaps
            <span
              key={part.slice(-1)}
              data-slot="announcement-bar-countdown-unit"
              aria-hidden="true"
              className="inline-flex items-baseline gap-0.5"
            >
              <span
                data-slot="announcement-bar-countdown-number"
                className="min-w-[2ch] text-end"
              >
                {part.slice(0, -1).padStart(2, "0")}
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {part.slice(-1)}
              </span>
            </span>
          ))}
        </span>
      </>
    );

  return (
    <span
      data-slot="announcement-bar-countdown"
      aria-live="off"
      className={cn(
        "inline-flex items-center gap-2 font-medium tabular-nums whitespace-nowrap",
        className,
      )}
      {...props}
    >
      {content}
    </span>
  );
}

function announcementActionTabIndex(
  inactive: boolean | undefined,
  focusable: boolean | undefined,
  tabIndex: number | undefined,
) {
  if (!inactive) return tabIndex;

  return focusable ? 0 : -1;
}

interface AnnouncementRotatorProps extends React.ComponentProps<"div"> {
  messages: React.ReactNode[];
  rotateInterval?: number;
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  onIndexChange?: (index: number) => void;
}

function useAnnouncementRotatorModel({
  messages,
  rotateInterval = 6000,
  paused,
  onPausedChange,
  onIndexChange,
  className,
  ref,
  ...props
}: AnnouncementRotatorProps) {
  const context = React.useContext(AnnouncementBarContext);
  const reducedMotion = useReducedMotion();
  const [element, setElement] = React.useState<HTMLDivElement | null>(null);
  const [index, setIndex] = React.useState(0);
  const [userPaused, setUserPaused] = React.useState(false);
  const [focusStopped, setFocusStopped] = React.useState(false);
  const [motionResumed, setMotionResumed] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const active = useAnnouncementActivity(element);
  const current = messages.length ? Math.min(index, messages.length - 1) : 0;

  const { playbackPaused, isPaused } = announcementRotationPause({
    paused,
    userPaused,
    focusStopped,
    contextPlaybackPaused: Boolean(context?.playbackPaused),
    contextPaused: Boolean(context?.isPaused),
    reducedMotion,
    motionResumed,
    hovered,
    active,
  });

  const delay = Number.isFinite(rotateInterval)
    ? Math.max(1000, rotateInterval)
    : 6000;

  const changeIndex = React.useEffectEvent((next: number) =>
    onIndexChange?.(next),
  );

  React.useEffect(() => {
    if (messages.length < 2 || isPaused) return;
    let value = current;

    const interval = setInterval(() => {
      value = (value + 1) % messages.length;
      setIndex(value);
      changeIndex(value);
    }, delay);

    return () => clearInterval(interval);
  }, [messages.length, delay, isPaused, current]);

  const move = (direction: number) => {
    const next = (current + direction + messages.length) % messages.length;
    setIndex(next);
    setUserPaused(true);
    onPausedChange?.(true);
    onIndexChange?.(next);
  };

  return {
    messages,
    className,
    ref,
    props,
    context,
    reducedMotion,
    setElement,
    current,
    playbackPaused,
    isPaused,
    setHovered,
    setFocusStopped,
    setUserPaused,
    setMotionResumed,
    onPausedChange,
    move,
  };
}

function AnnouncementRotator(input: AnnouncementRotatorProps) {
  const model = useAnnouncementRotatorModel(input);

  // SAFETY: Native element props are valid; data attributes and numeric CSS custom properties extend React's closed types.
  return useRender({
    defaultTagName: "div",
    ref: [model.ref ?? null, model.setElement],
    props: mergeProps<"div">(
      {
        "data-slot": "announcement-rotator",
        role: "group",
        "aria-roledescription": "carousel",
        "aria-label": "Announcements",
        className: cn(
          "flex min-w-0 flex-1 basis-48 flex-wrap items-center gap-3 sm:basis-0",
          model.className,
        ),
        onPointerEnter: () => model.setHovered(true),
        onPointerLeave: () => model.setHovered(false),
        onFocusCapture: (event) => {
          // SAFETY: the focus event target is an element within the div containing interactive controls.
          if (
            !(event.target as HTMLElement).closest(
              '[data-slot="announcement-rotator-pause"]',
            )
          )
            model.setFocusStopped(true);
        },
        children: (
          <>
            <div
              data-slot="announcement-rotator-messages"
              className="grid min-w-0 flex-1 basis-48 wrap-anywhere sm:basis-0"
              aria-live={model.isPaused ? "polite" : "off"}
              aria-atomic="true"
            >
              {model.messages.length ? (
                withOccurrenceKeys(model.messages, reactContentKey).map(
                  ({ item: message, key }, messageIndex) => (
                    <div
                      data-slot="announcement-rotator-message"
                      key={key}
                      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
                      role="group"
                      aria-roledescription="slide"
                      aria-label={`${messageIndex + 1} of ${model.messages.length}`}
                      aria-hidden={messageIndex !== model.current || undefined}
                      inert={messageIndex !== model.current || undefined}
                      className={cn(
                        "col-start-1 row-start-1",
                        {
                          "animate-in fade-in-0 slide-in-from-bottom-1 duration-200":
                            messageIndex === model.current &&
                            !model.reducedMotion,
                        },
                        {
                          "invisible pointer-events-none":
                            messageIndex !== model.current,
                        },
                      )}
                    >
                      {message}
                    </div>
                  ),
                )
              ) : (
                <span data-slot="announcement-rotator-empty">
                  No announcements
                </span>
              )}
            </div>
            <AnnouncementRotatorControls model={model} />
          </>
        ),
      } as React.ComponentProps<"div">,
      model.props,
    ),
  });
}

const AnnouncementDismiss = AnnouncementBarDismiss;

type AnnouncementConsentDecision = "accepted" | "rejected";

interface AnnouncementActionContext {
  signal: AbortSignal;
}

const volatileConsent = new Map<string, AnnouncementConsentDecision | null>();

function useAnnouncementConsent(key: string, mode: PersistMode = "persistent") {
  const storageKey = `announcement-consent-${key}`;
  const identity = `${mode}:${storageKey}`;

  const snapshot = React.useCallback(() => {
    if (!key || typeof window === "undefined") return null;

    if (volatileConsent.has(identity))
      return volatileConsent.get(identity) ?? null;

    try {
      const value = (
        mode === "persistent" ? window.localStorage : window.sessionStorage
      ).getItem(storageKey);

      return value === "accepted" || value === "rejected" ? value : null;
    } catch {
      return volatileConsent.get(identity) ?? null;
    }
  }, [key, mode, storageKey, identity]);

  const decision = React.useSyncExternalStore(
    subscribeAnnouncementStorage,
    snapshot,
    () => null,
  );

  const write = React.useCallback(
    (value: AnnouncementConsentDecision | null) => {
      if (!key || typeof window === "undefined") return;

      try {
        const storage =
          mode === "persistent" ? window.localStorage : window.sessionStorage;

        if (value) storage.setItem(storageKey, value);
        else storage.removeItem(storageKey);
        volatileConsent.delete(identity);
      } catch {
        volatileConsent.set(identity, value);
      }

      window.dispatchEvent(new Event(dismissalEvent));
    },
    [key, mode, storageKey, identity],
  );

  const save = React.useCallback(
    (value: AnnouncementConsentDecision) => write(value),
    [write],
  );

  const reset = React.useCallback(() => write(null), [write]);

  return [decision, save, reset] as const;
}

interface KiraAnnouncementBarProps extends Omit<
  AnnouncementBarProps,
  "children"
> {
  message?: React.ReactNode;
  messages?: React.ReactNode[];
  rotateInterval?: number;
  action?: {
    id?: string;
    label: React.ReactNode;
    href?: string;
    onClick?: (context: AnnouncementActionContext) => void | Promise<void>;
    variant?: AnnouncementBarActionProps["variant"];
  };
  countdownTo?: Date;
  countdownPrefix?: string;
  consent?: boolean;
  onAccept?: (context: AnnouncementActionContext) => void | Promise<void>;
  onReject?: (context: AnnouncementActionContext) => void | Promise<void>;
  acceptLabel?: string;
  rejectLabel?: string;
  consentKey?: string;
  successMessage?: string;
  dismissOnActionSuccess?: boolean;
}

type AnnouncementActionState = {
  status: "idle" | "pending" | "error" | "success";
  kind: "primary" | "accept" | "reject" | null;
  message: string;
  showBusy: boolean;
};

const idleAction: AnnouncementActionState = {
  status: "idle",
  kind: null,
  message: "",
  showBusy: false,
};

const kiraAnnouncementBarDefaults = {
  consent: false,
  acceptLabel: "Accept",
  rejectLabel: "Reject",
  dismissOnActionSuccess: false,
  variant: "default",
} as const;

const kiraAnnouncementBarOmittedProps = [
  "message",
  "messages",
  "rotateInterval",
  "action",
  "countdownTo",
  "countdownPrefix",
  "consent",
  "onAccept",
  "onReject",
  "acceptLabel",
  "rejectLabel",
  "consentKey",
  "successMessage",
  "dismissOnActionSuccess",
  "icon",
  "variant",
] as const;

type KiraAnnouncementSettings = ReturnType<
  typeof resolveComponentDefaults<
    KiraAnnouncementBarProps,
    typeof kiraAnnouncementBarDefaults
  >
> & {
  props: Omit<
    KiraAnnouncementBarProps,
    (typeof kiraAnnouncementBarOmittedProps)[number]
  >;
};

function useAnnouncementAction(settings: KiraAnnouncementSettings) {
  const { props, action, consentKey } = settings;
  const key = `${props.announcementId ?? ""}|${action?.id ?? ""}|${consentKey ?? ""}`;
  const [state, setState] = React.useState<AnnouncementActionState>(idleAction);
  const [previousKey, setPreviousKey] = React.useState(key);

  if (previousKey !== key) {
    setPreviousKey(key);
    setState(idleAction);
  }

  const [decision, saveDecision] = useAnnouncementConsent(
    consentKey ?? "",
    props.persistMode,
  );

  const [previousDecision, setPreviousDecision] = React.useState(decision);

  if (previousDecision !== decision) {
    setPreviousDecision(decision);

    if (!decision) setState(idleAction);
  }

  const request = React.useRef(0);
  const pending = React.useRef(false);
  const controller = React.useRef<AbortController | null>(null);

  const busyTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const actionsRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(
    () => resetAnnouncementActionRefs(request, pending, controller, busyTimer),
    [key],
  );

  const expired = useAnnouncementExpiry(props.expiresAt);
  React.useEffect(() => {
    if (expired) controller.current?.abort();
  }, [expired]);

  const requestState = { request, pending, controller, busyTimer, actionsRef };

  const run = (kind: "primary" | "accept" | "reject") =>
    performAnnouncementAction(
      kind,
      settings,
      state,
      requestState,
      setState,
      saveDecision,
    );

  const cancel = (restoreFocus = true) =>
    cancelAnnouncementAction(state, requestState, setState, restoreFocus);

  return { state, decision, actionsRef, run, cancel };
}

function KiraAnnouncementBar(input: KiraAnnouncementBarProps) {
  const options = resolveComponentDefaults(input, kiraAnnouncementBarDefaults);
  const props = omitComponentProps(input, kiraAnnouncementBarOmittedProps);
  const settings = { ...options, props };
  const model = { ...settings, ...useAnnouncementAction(settings) };

  const {
    consent,
    decision,
    dismissOnActionSuccess,
    state,
    variant,
    icon,
    cancel,
  } = model;

  if (
    (consent && decision) ||
    (dismissOnActionSuccess && state.status === "success")
  )
    return null;

  return (
    <AnnouncementBar
      variant={variant}
      icon={icon}
      {...props}
      paused={state.status === "pending" || props.paused}
      onDismiss={() => {
        if (state.status === "pending") cancel(false);
        props.onDismiss?.();
      }}
      aria-busy={state.status === "pending" || undefined}
    >
      <KiraAnnouncementContent model={model} />
      <KiraAnnouncementActions model={model} />
    </AnnouncementBar>
  );
}

export {
  AnnouncementBar,
  AnnouncementBarIcon,
  AnnouncementBarContent,
  AnnouncementBarAction,
  AnnouncementBarDismiss,
  AnnouncementBarPause,
  AnnouncementBarProgress,
  AnnouncementBarCountdown,
  AnnouncementRotator,
  AnnouncementStack,
  KiraAnnouncementBar,
  AnnouncementDismiss,
  useAnnouncementDismiss,
  useAnnouncementExpiry,
  useAnnouncementConsent,
  useCountdown,
  useAnnouncementBar,
  announcementBarVariants,
};

export type {
  AnnouncementBarProps,
  AnnouncementBarContentProps,
  AnnouncementBarActionProps,
  AnnouncementBarDismissProps,
  AnnouncementBarIconProps,
  AnnouncementBarProgressProps,
  AnnouncementBarCountdownProps,
  AnnouncementRotatorProps,
  AnnouncementStackProps,
  KiraAnnouncementBarProps,
  AnnouncementVariant,
  AnnouncementPosition,
  AnnouncementPriority,
  AnnouncementUrgency,
  AnimationType,
  PersistMode,
  AnnouncementConsentDecision,
  AnnouncementActionContext,
};

function AnnouncementBarMessageView({
  moving,
  setPaused,
  children,
  marquee,
  playbackPaused,
  context,
  reducedMotion,
}: {
  moving: boolean;
  setPaused: React.Dispatch<React.SetStateAction<boolean>>;
  children: React.ReactNode;
  marquee: boolean;
  playbackPaused: boolean;
  context: AnnouncementBarContextValue | undefined;
  reducedMotion: boolean;
}) {
  let pauseLabel = "Pause text";

  if (reducedMotion) pauseLabel = "Motion disabled";
  else if (playbackPaused) pauseLabel = "Resume text";

  return (
    <>
      <div
        data-slot="announcement-bar-message"
        className="min-w-0 flex-1 overflow-hidden"
      >
        <div
          data-slot="announcement-bar-marquee"
          className={cn({ "animate-marquee whitespace-nowrap": moving })}
          style={moving ? { animationIterationCount: 3 } : undefined}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setPaused(true);
          }}
        >
          {children}
        </div>
      </div>
      {marquee && (
        <Button
          data-slot="announcement-bar-marquee-pause"
          size="sm"
          variant="ghost"
          aria-pressed={playbackPaused}
          onClick={() => {
            const next = !playbackPaused;
            setPaused(next);

            if (!next) context?.setIsPaused(false);
          }}
          disabled={reducedMotion || context?.disabled}
          className="min-h-11 sm:min-h-8"
        >
          {pauseLabel}
        </Button>
      )}
    </>
  );
}

type AnnouncementSettings = ReturnType<
  typeof resolveComponentDefaults<
    AnnouncementBarProps,
    typeof announcementBarDefaults
  >
> & {
  props: Omit<
    AnnouncementBarProps,
    (typeof announcementBarOmittedProps)[number]
  >;
};

function useAnnouncementDismissal({
  announcementId,
  persistMode,
  disabled,
  onDismiss,
}: AnnouncementSettings) {
  const [visible, setVisible] = React.useState(true);
  const [previousId, setPreviousId] = React.useState(announcementId);
  const dismissedRef = React.useRef(false);

  const [storedDismissed, storeDismiss] = useAnnouncementDismiss(
    announcementId ?? "",
    persistMode,
  );

  if (previousId !== announcementId) {
    setPreviousId(announcementId);
    setVisible(true);
  }

  React.useEffect(() => {
    if (!storedDismissed) dismissedRef.current = false;
  }, [announcementId, storedDismissed]);

  const dismiss = React.useCallback(() => {
    if (disabled || dismissedRef.current) return;
    dismissedRef.current = true;

    if (!announcementId) setVisible(false);
    storeDismiss();
    onDismiss?.();
  }, [disabled, announcementId, storeDismiss, onDismiss]);

  return { visible, storedDismissed, dismiss };
}

function useAnnouncementPlayback(
  {
    announcementId,
    paused,
    disabled,
    onPausedChange,
    position,
  }: AnnouncementSettings,
  element: HTMLDivElement | null,
) {
  const [userPaused, setUserPaused] = React.useState(false);
  const [motionResumed, setMotionResumed] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const [obscured, setObscured] = React.useState(false);
  const [previousId, setPreviousId] = React.useState(announcementId);
  const reducedMotion = useReducedMotion();
  const active = useAnnouncementActivity(element);

  if (previousId !== announcementId) {
    setPreviousId(announcementId);
    setUserPaused(false);
    setFocused(false);
  }

  const playbackPaused = Boolean(
    (paused ?? userPaused) || focused || (reducedMotion && !motionResumed),
  );

  const isPaused = Boolean(
    playbackPaused || hovered || !active || obscured || disabled,
  );

  const setIsPaused = React.useCallback(
    (value: boolean) => {
      setUserPaused(value);

      if (!value) {
        setFocused(false);
        setMotionResumed(true);
      }

      onPausedChange?.(value);
    },
    [onPausedChange],
  );

  React.useEffect(
    () => observeAnnouncementObstruction(element, position, setObscured),
    [element, position],
  );

  return {
    isPaused,
    playbackPaused,
    setIsPaused,
    reducedMotion,
    obscured,
    setHovered,
    setFocused,
  };
}

function useAnnouncementSchedule(
  startsAt: AnnouncementBarProps["startsAt"],
  expiresAt: AnnouncementBarProps["expiresAt"],
) {
  const expired = useAnnouncementExpiry(expiresAt);
  const start = startsAt?.getTime();

  const clock = React.useSyncExternalStore(
    start !== undefined && Number.isFinite(start)
      ? subscribeClock
      : subscribeNoClock,
    getClock,
    getServerClock,
  );

  const upcoming =
    start !== undefined && Number.isFinite(start) && clock < start;

  return { expired, upcoming };
}

type AnnouncementTimerOptions = AnnouncementSettings &
  ReturnType<typeof useAnnouncementDismissal> &
  ReturnType<typeof useAnnouncementPlayback> &
  ReturnType<typeof useAnnouncementSchedule>;

function useAnnouncementDismissTimer({
  autoDismiss,
  announcementId,
  storedDismissed,
  visible,
  expired,
  upcoming,
  isPaused,
  dismiss,
}: AnnouncementTimerOptions) {
  const duration = isPositiveDuration(autoDismiss)
    ? Math.max(1000, autoDismiss)
    : 0;

  const [remaining, setRemaining] = React.useState(duration);
  const [previousDuration, setPreviousDuration] = React.useState(duration);
  const [previousId, setPreviousId] = React.useState(announcementId);
  const [timerVersion, setTimerVersion] = React.useState(0);

  const [previousStoredDismissed, setPreviousStoredDismissed] =
    React.useState(storedDismissed);

  if (previousStoredDismissed !== storedDismissed) {
    setPreviousStoredDismissed(storedDismissed);

    if (!storedDismissed) {
      setRemaining(duration);
      setTimerVersion((value) => value + 1);
    }
  }

  if (previousId !== announcementId) {
    setPreviousId(announcementId);
    setRemaining(duration);
  }

  if (previousDuration !== duration) {
    setPreviousDuration(duration);
    setRemaining(duration);
  }

  const extend = React.useCallback(() => {
    setRemaining(duration);
    setTimerVersion((value) => value + 1);
  }, [duration]);

  const getRemaining = React.useEffectEvent(() => remaining);

  const getTimerIdentity = React.useEffectEvent(() => ({
    duration,
    announcementId,
    timerVersion,
  }));

  const expireTimer = React.useEffectEvent(dismiss);
  React.useEffect(
    () =>
      startAnnouncementDismissTimer({
        duration,
        visible,
        storedDismissed,
        expired,
        upcoming,
        isPaused,
        getRemaining,
        setRemaining,
        expireTimer,
        getTimerIdentity,
        announcementId,
        timerVersion,
      }),
    [
      duration,
      announcementId,
      timerVersion,
      visible,
      storedDismissed,
      expired,
      upcoming,
      isPaused,
    ],
  );

  return { duration, remaining, timerVersion, extend };
}

type AnnouncementTimerIdentity = {
  duration: number;
  announcementId: string | undefined;
  timerVersion: number;
};

type AnnouncementTimerEffect = AnnouncementTimerIdentity & {
  visible: boolean;
  storedDismissed: boolean;
  expired: boolean;
  upcoming: boolean;
  isPaused: boolean;
  getRemaining: () => number;
  setRemaining: React.Dispatch<React.SetStateAction<number>>;
  expireTimer: () => void;
  getTimerIdentity: () => AnnouncementTimerIdentity;
};

function startAnnouncementDismissTimer({
  duration,
  visible,
  storedDismissed,
  expired,
  upcoming,
  isPaused,
  getRemaining,
  setRemaining,
  expireTimer,
  getTimerIdentity,
  announcementId,
  timerVersion,
}: AnnouncementTimerEffect) {
  if (
    !duration ||
    !visible ||
    storedDismissed ||
    expired ||
    upcoming ||
    isPaused
  )
    return;
  let value = getRemaining();
  let last = performance.now();

  const interval = setInterval(() => {
    const now = performance.now();
    value = Math.max(0, value - (now - last));
    last = now;
    setRemaining(value);

    if (!value) {
      clearInterval(interval);
      expireTimer();
    }
  }, 1000);

  const timeout = setTimeout(() => {
    clearInterval(interval);
    setRemaining(0);
    expireTimer();
  }, value);

  return () => {
    clearInterval(interval);
    clearTimeout(timeout);
    const latest = getTimerIdentity();

    if (
      latest.duration === duration &&
      latest.announcementId === announcementId &&
      latest.timerVersion === timerVersion
    )
      setRemaining(Math.max(0, value - (performance.now() - last)));
  };
}

type AnnouncementSurfaceOptions = AnnouncementTimerOptions &
  ReturnType<typeof useAnnouncementDismissTimer> & {
    setElement: React.Dispatch<React.SetStateAction<HTMLDivElement | null>>;
  };

function useAnnouncementSurface(options: AnnouncementSurfaceOptions) {
  const {
    render,
    ref,
    setElement,
    visible,
    storedDismissed,
    expired,
    upcoming,
    variant,
    priority,
    isPaused,
    disabled,
    setHovered,
    setFocused,
    props,
  } = options;

  // SAFETY: Native element props are valid; data attributes and numeric CSS custom properties extend React's closed types.
  const rendered = useRender({
    defaultTagName: "div",
    render,
    ref: [ref ?? null, setElement],
    enabled: visible && !storedDismissed && !expired && !upcoming,
    props: mergeProps<"div">(
      {
        "data-slot": "announcement-bar",
        "data-variant": variant,
        "data-priority": priority,
        "data-paused": isPaused || undefined,
        "data-disabled": disabled || undefined,
        role: "region",
        "aria-label": "Announcement",
        className: announcementSurfaceClasses(options),
        onPointerEnter: () => setHovered(true),
        onPointerLeave: () => setHovered(false),
        onFocusCapture: (event) => {
          if (
            !(event.target as HTMLElement).closest(
              '[data-slot="announcement-bar-pause"], [data-slot="announcement-rotator-pause"]',
            )
          )
            setFocused(true);
        },
        children: <AnnouncementSurfaceBody options={options} />,
      } as React.ComponentProps<"div">,
      props,
    ),
  });

  return rendered;
}

function observeAnnouncementObstruction(
  element: HTMLDivElement | null,
  position: "top" | "bottom" | "floating" | "inline" | null,
  setObscured: React.Dispatch<React.SetStateAction<boolean>>,
) {
  if (!element || position === "inline") {
    setObscured(false);

    return;
  }

  const checkFocus = () => {
    const target = document.activeElement;

    if (
      !(target instanceof HTMLElement) ||
      target === document.body ||
      element.contains(target)
    ) {
      setObscured(false);

      return;
    }

    const bar = element.getBoundingClientRect();
    const control = target.getBoundingClientRect();
    setObscured(
      control.width > 0 &&
        control.height > 0 &&
        control.top < bar.bottom &&
        control.bottom > bar.top &&
        control.left < bar.right &&
        control.right > bar.left,
    );
  };

  document.addEventListener("focusin", checkFocus);
  window.addEventListener("scroll", checkFocus, true);
  window.addEventListener("resize", checkFocus);

  return () => {
    document.removeEventListener("focusin", checkFocus);
    window.removeEventListener("scroll", checkFocus, true);
    window.removeEventListener("resize", checkFocus);
  };
}

function AnnouncementSurfaceBody({
  options,
}: {
  options: AnnouncementSurfaceOptions;
}) {
  const {
    icon,
    children,
    marquee,
    duration,
    disabled,
    extend,
    dismissible,
    showProgress,
    announcementId,
    timerVersion,
    remaining,
    variant,
    isPaused,
  } = options;

  return (
    <>
      {icon !== undefined && <AnnouncementBarIcon icon={icon} />}
      {isStringProp(children) || isNumberProp(children) ? (
        <AnnouncementBarContent marquee={marquee}>
          {children}
        </AnnouncementBarContent>
      ) : (
        children
      )}
      {duration > 0 && (
        <div
          data-slot="announcement-bar-timer-controls"
          className="flex items-center gap-2"
        >
          <AnnouncementBarPause />
          <Button
            data-slot="announcement-bar-extend"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={extend}
            className="min-h-11 sm:min-h-8"
          >
            Extend time
          </Button>
        </div>
      )}
      {dismissible && <AnnouncementBarDismiss />}
      {showProgress && duration > 0 && (
        <AnnouncementBarProgress
          key={`${announcementId}:${duration}:${timerVersion}`}
          value={(remaining / duration) * 100}
          variant={variant ?? "default"}
          duration={duration}
          paused={isPaused}
        />
      )}
    </>
  );
}

type AnnouncementRequest = {
  request: React.RefObject<number>;
  pending: React.RefObject<boolean>;
  controller: React.RefObject<AbortController | null>;
  busyTimer: React.RefObject<ReturnType<typeof setTimeout> | undefined>;
  actionsRef: React.RefObject<HTMLDivElement | null>;
};

function resetAnnouncementActionRefs(
  request: React.RefObject<number>,
  pending: React.RefObject<boolean>,
  controller: React.RefObject<AbortController | null>,
  busyTimer: React.RefObject<ReturnType<typeof setTimeout> | undefined>,
) {
  request.current += 1;
  pending.current = false;

  return () => {
    request.current += 1;
    pending.current = false;
    controller.current?.abort();
    clearTimeout(busyTimer.current);
  };
}

function announcementRequestInactive(
  attempt: number,
  request: React.RefObject<number>,
  signal: AbortSignal,
) {
  return attempt !== request.current || signal.aborted;
}

function announcementRequestError(error: Error | undefined) {
  return error?.message
    ? `${error.message} Try again.`
    : "The request failed. Try again.";
}

async function performAnnouncementAction(
  kind: "primary" | "accept" | "reject",
  settings: KiraAnnouncementSettings,
  state: AnnouncementActionState,
  requestState: AnnouncementRequest,
  setState: React.Dispatch<React.SetStateAction<AnnouncementActionState>>,
  saveDecision: ReturnType<typeof useAnnouncementConsent>[1],
) {
  const { action, onAccept, onReject, consent, successMessage, props } =
    settings;

  const { request, pending, busyTimer } = requestState;

  if (
    [pending.current, props.disabled, state.status === "success"].some(Boolean)
  )
    return;

  const callback = {
    primary: action?.onClick,
    accept: onAccept,
    reject: onReject,
  }[kind];

  const { attempt, abort } = beginAnnouncementAction(
    kind,
    consent,
    requestState,
    setState,
  );

  try {
    await callback?.({ signal: abort.signal });

    if (announcementRequestInactive(attempt, request, abort.signal)) return;

    completeAnnouncementAction(
      kind,
      consent,
      successMessage,
      saveDecision,
      setState,
    );
  } catch (error) {
    if (announcementRequestInactive(attempt, request, abort.signal)) return;
    setState({
      status: "error",
      kind,
      message: announcementRequestError(
        error instanceof Error ? error : undefined,
      ),
      showBusy: false,
    });
  } finally {
    if (attempt === request.current) {
      pending.current = false;
      clearTimeout(busyTimer.current);
    }
  }
}

function cancelAnnouncementAction(
  state: AnnouncementActionState,
  { request, pending, controller, busyTimer, actionsRef }: AnnouncementRequest,
  setState: React.Dispatch<React.SetStateAction<AnnouncementActionState>>,
  restoreFocus: boolean,
) {
  const kind = state.kind;
  request.current += 1;
  pending.current = false;
  controller.current?.abort();
  clearTimeout(busyTimer.current);
  setState({
    ...idleAction,
    message: "Request cancelled. You can try again.",
  });

  if (restoreFocus && kind)
    requestAnimationFrame(() =>
      actionsRef.current
        ?.querySelector<HTMLElement>(`[data-action-kind="${kind}"]`)
        ?.focus(),
    );
}

type KiraAnnouncementModel = KiraAnnouncementSettings &
  ReturnType<typeof useAnnouncementAction>;

function KiraAnnouncementContent({ model }: { model: KiraAnnouncementModel }) {
  const { state, messages, rotateInterval, message } = model;

  const feedback = state.message && (
    // kira-kit-ignore spacing-scale: inline announcement text keeps compact optical gaps
    <p
      data-slot="announcement-bar-action-feedback"
      className={cn("mt-1 flex items-start gap-1.5 text-xs font-normal", {
        "text-destructive": state.status === "error",
      })}
    >
      {state.status === "error" && (
        <IconAlertCircle className="size-4 shrink-0" aria-hidden="true" />
      )}
      {state.status === "success" && (
        <IconCheck className="size-4 shrink-0" aria-hidden="true" />
      )}
      {state.message}
    </p>
  );

  return messages?.length ? (
    <div
      data-slot="announcement-bar-rotating-content"
      className="min-w-0 flex-1 basis-48 sm:basis-0"
    >
      <AnnouncementRotator
        messages={messages}
        rotateInterval={rotateInterval}
      />
      {feedback && (
        <div // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This live status container preserves the surrounding custom layout.
          role="status"
          aria-live="polite"
        >
          {feedback}
        </div>
      )}
    </div>
  ) : (
    <AnnouncementBarContent marquee={model.props.marquee}>
      <div data-slot="announcement-bar-content-body" className="min-w-0">
        {message}
        {feedback}
      </div>
    </AnnouncementBarContent>
  );
}

function announcementActionLabel(
  state: AnnouncementActionState,
  kind: "primary" | "accept" | "reject",
  label: React.ReactNode,
) {
  return (
    <>
      {state.status === "pending" && state.kind === kind && state.showBusy && (
        <Spinner className="size-4" />
      )}
      {state.status === "success" && state.kind === kind && (
        <IconCheck className="size-4" aria-hidden="true" />
      )}
      {state.status === "error" && state.kind === kind ? "Try again" : label}
    </>
  );
}

function KiraAnnouncementActions({ model }: { model: KiraAnnouncementModel }) {
  const {
    props,
    state,
    actionsRef,
    countdownTo,
    countdownPrefix,
    consent,
    run,
    rejectLabel,
    acceptLabel,
    action,
    cancel,
  } = model;

  const actionsDisabled =
    props.disabled || state.status === "pending" || state.status === "success";

  const hasAutoDismiss = isPositiveDuration(props.autoDismiss);

  return (
    <div
      ref={actionsRef}
      data-slot="announcement-bar-actions"
      className="flex min-w-0 flex-wrap items-center gap-2"
    >
      {countdownTo && (
        <>
          <AnnouncementBarCountdown to={countdownTo} prefix={countdownPrefix} />
          {!hasAutoDismiss && (
            <AnnouncementBarPause disabled={props.disabled} />
          )}
        </>
      )}
      {consent
        ? (
            [
              ["reject", "outline", rejectLabel],
              ["accept", "button", acceptLabel],
            ] as const
          ).map(([kind, buttonVariant, label]) => (
            <AnnouncementBarAction
              key={kind}
              data-action-kind={kind}
              variant={buttonVariant}
              disabled={actionsDisabled}
              focusableWhenDisabled
              onClick={() => {
                void run(kind);
              }}
            >
              {announcementActionLabel(state, kind, label)}
            </AnnouncementBarAction>
          ))
        : action && (
            <AnnouncementBarAction
              data-action-kind="primary"
              disabled={actionsDisabled}
              focusableWhenDisabled
              href={action.href}
              onClick={() => {
                if (action.onClick || !action.href) void run("primary");
              }}
              variant={action.variant}
            >
              {announcementActionLabel(state, "primary", action.label)}
            </AnnouncementBarAction>
          )}
      {state.status === "pending" && (
        <Button
          data-slot="announcement-bar-action-cancel"
          variant="ghost"
          size="sm"
          onClick={() => cancel()}
          className="min-h-11 sm:min-h-8"
          disabled={props.disabled}
        >
          Cancel
        </Button>
      )}
    </div>
  );
}

function beginAnnouncementAction(
  kind: "primary" | "accept" | "reject",
  consent: boolean,
  { request, pending, controller, busyTimer }: AnnouncementRequest,
  setState: React.Dispatch<React.SetStateAction<AnnouncementActionState>>,
) {
  const attempt = ++request.current;
  const abort = new AbortController();
  controller.current = abort;
  pending.current = true;
  setState({
    status: "pending",
    kind,
    message: consent ? "Saving your preference…" : "Working on your request…",
    showBusy: false,
  });
  busyTimer.current = setTimeout(() => {
    if (attempt === request.current)
      setState((value) =>
        value.status === "pending" ? { ...value, showBusy: true } : value,
      );
  }, 150);

  return { attempt, abort };
}

function completeAnnouncementAction(
  kind: "primary" | "accept" | "reject",
  consent: boolean,
  successMessage: KiraAnnouncementBarProps["successMessage"],
  saveDecision: ReturnType<typeof useAnnouncementConsent>[1],
  setState: React.Dispatch<React.SetStateAction<AnnouncementActionState>>,
) {
  if (consent && kind !== "primary")
    saveDecision(kind === "accept" ? "accepted" : "rejected");
  setState({
    status: "success",
    kind,
    message:
      successMessage ??
      (consent ? "Your preference is saved." : "Request completed."),
    showBusy: false,
  });
}

function announcementRotationPause({
  paused,
  userPaused,
  focusStopped,
  contextPlaybackPaused,
  contextPaused,
  reducedMotion,
  motionResumed,
  hovered,
  active,
}: {
  paused: boolean | undefined;
  userPaused: boolean;
  focusStopped: boolean;
  contextPlaybackPaused: boolean;
  contextPaused: boolean;
  reducedMotion: boolean;
  motionResumed: boolean;
  hovered: boolean;
  active: boolean;
}) {
  const playbackPaused = Boolean(
    (paused ?? userPaused) ||
    focusStopped ||
    contextPlaybackPaused ||
    (reducedMotion && !motionResumed),
  );

  const isPaused = Boolean(
    playbackPaused || hovered || contextPaused || !active,
  );

  return { playbackPaused, isPaused };
}

function announcementSurfaceClasses({
  reducedMotion,
  animation,
  variant,
  position,
  priority,
  obscured,
  className,
}: AnnouncementSurfaceOptions) {
  const entrance = !reducedMotion && animation !== "none";

  return cn(
    announcementBarVariants({ variant, position, priority }),
    { "invisible pointer-events-none": obscured },
    { "animate-in fade-in-0 duration-200": entrance },
    entrance &&
      animation === "slide" &&
      (position === "bottom"
        ? "slide-in-from-bottom-2"
        : "slide-in-from-top-2"),
    { "zoom-in-95": entrance && animation === "scale" },
    "motion-reduce:animate-none",
    className,
  );
}

function AnnouncementRotatorControls({
  model,
}: {
  model: ReturnType<typeof useAnnouncementRotatorModel>;
}) {
  if (model.messages.length <= 1) return null;

  return (
    <div
      data-slot="announcement-rotator-controls"
      className="flex shrink-0 items-center gap-1"
    >
      <Button
        data-slot="announcement-rotator-previous"
        size="icon"
        variant="ghost"
        aria-label="Previous announcement"
        disabled={model.context?.disabled}
        onClick={() => model.move(-1)}
        className="size-11"
      >
        <IconChevronLeft className="size-4" aria-hidden="true" />
      </Button>
      <span
        data-slot="announcement-rotator-counter"
        className="px-1 text-xs tabular-nums"
        aria-live="off"
      >
        {model.current + 1} / {model.messages.length}
      </span>
      <Button
        data-slot="announcement-rotator-next"
        size="icon"
        variant="ghost"
        aria-label="Next announcement"
        disabled={model.context?.disabled}
        onClick={() => model.move(1)}
        className="size-11"
      >
        <IconChevronRight className="size-4" aria-hidden="true" />
      </Button>
      <Button
        data-slot="announcement-rotator-pause"
        size="icon"
        variant="ghost"
        aria-label={
          model.playbackPaused ? "Resume announcements" : "Pause announcements"
        }
        aria-pressed={model.playbackPaused}
        disabled={model.context?.disabled}
        className="size-11"
        onClick={() => {
          const value = !model.playbackPaused;
          model.setUserPaused(value);

          if (!value) model.setMotionResumed(true);
          model.setFocusStopped(false);
          model.context?.setIsPaused(value);
          model.onPausedChange?.(value);
        }}
      >
        <span
          key={String(model.playbackPaused)}
          data-slot="announcement-rotator-playback-icon"
          className="inline-flex motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 duration-150"
        >
          {model.playbackPaused ? (
            <IconPlayerPlay className="size-4" aria-hidden="true" />
          ) : (
            <IconPlayerPause className="size-4" aria-hidden="true" />
          )}
        </span>
      </Button>
    </div>
  );
}
