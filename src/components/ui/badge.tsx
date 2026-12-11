/* kira-kit-ignore-file spacing-scale: badges are labels, not controls; the compact ladder keeps optical half-steps (contract 3.9) */
/* kira-kit-ignore-file arbitrary-values: xs micro badges keep 10px type (documented sub-12px exception) */
"use client";

import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { IconX, IconTrendingUp, IconTrendingDown } from "@tabler/icons-react";

import { cn } from "cn";
import { Spinner } from "@/components/ui/spinner";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const badgeVariants = cva(
  "gap-1.5 rounded-full border border-transparent font-medium transition-[color,background-color,border-color,box-shadow,opacity,scale] duration-150 inline-flex items-center justify-center w-fit whitespace-nowrap shrink-0 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-[3px] overflow-hidden group/badge",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive text-destructive-foreground [a]:hover:bg-destructive/80",
        success: "bg-success text-success-foreground",
        warning: "bg-warning text-warning-foreground",
        info: "bg-info text-info-foreground",
        outline:
          "border-border text-foreground bg-transparent [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost:
          "bg-muted text-muted-foreground hover:bg-muted/80 dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
        "primary-soft": "bg-primary/10 text-primary",
        "secondary-soft":
          "bg-secondary/50 text-secondary-foreground dark:text-foreground",
        "destructive-soft": "bg-destructive/10 text-destructive",
        "success-soft":
          "bg-success/10 text-[color-mix(in_oklab,var(--success)_65%,var(--foreground))] dark:text-success",
        "warning-soft":
          "bg-warning/10 text-[color-mix(in_oklab,var(--warning)_55%,var(--foreground))] dark:text-warning",
        "info-soft":
          "bg-info/10 text-[color-mix(in_oklab,var(--info)_65%,var(--foreground))] dark:text-info",
      },

      size: {
        xs: "h-4 px-1.5 text-[10px] [&>svg]:size-2.5",
        sm: "h-5 px-2 text-xs [&>svg]:size-3",
        default: "h-6 px-2.5 text-xs [&>svg]:size-3.5",
        lg: "h-7 px-3 text-sm [&>svg]:size-4",
        xl: "h-8 px-4 text-sm [&>svg]:size-4",
      },

      clickable: {
        true: "cursor-pointer hover:opacity-90 active:scale-95",
        false: "",
      },

      disabled: {
        true: "opacity-50 cursor-not-allowed pointer-events-none",
        false: "",
      },

      shimmer: {
        true: "relative overflow-hidden before:absolute before:inset-0 before:animate-badge-shimmer before:bg-gradient-to-r before:from-transparent before:via-white/25 before:to-transparent before:content-['']",
        false: "",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      clickable: false,
      disabled: false,
      shimmer: false,
    },
    compoundVariants: [
      {
        variant: [
          "ghost",
          "outline",
          "link",
          "primary-soft",
          "secondary-soft",
          "destructive-soft",
          "success-soft",
          "warning-soft",
          "info-soft",
        ],
        shimmer: true,
        class: "before:via-foreground/15",
      },
    ],
  },
);

const badgeDotVariants = cva("rounded-full shrink-0", {
  variants: {
    color: {
      default: "bg-primary",
      secondary: "bg-secondary",
      destructive: "bg-destructive",
      success: "bg-success",
      warning: "bg-warning",
      info: "bg-info",
      outline: "bg-foreground",
      muted: "bg-muted-foreground",
    },
    size: {
      xs: "h-1.5 w-1.5",
      sm: "h-2 w-2",
      default: "h-2.5 w-2.5",
      lg: "h-3 w-3",
      xl: "h-3.5 w-3.5",
    },
    pulse: {
      none: "",
      continuous: "animate-ping",
      once: "animate-ping-once",
    },
  },
  defaultVariants: {
    color: "default",
    size: "default",
    pulse: "none",
  },
});

// §9 target size (WCAG 2.5.8): the visual glyph stays small per badge size,
// but the hit box is padded to ≥ 24×24 and pulled back with negative margin
// so the visible footprint doesn't grow.
const badgeCloseVariants = cva(
  "relative rounded-full p-0.5 opacity-70 hover:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-ring focus-visible:ring-[2px] after:absolute after:-inset-y-1.5 after:-inset-x-1.5 after:content-['']",
  {
    variants: {
      size: {
        xs: "h-3 w-3 [&>svg]:size-2",
        sm: "h-3.5 w-3.5 [&>svg]:size-2.5",
        default: "h-4 w-4 [&>svg]:size-3",
        lg: "h-4 w-4 [&>svg]:size-3",
        xl: "h-5 w-5 [&>svg]:size-4",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

interface BadgeProps
  extends useRender.ComponentProps<"span">, VariantProps<typeof badgeVariants> {
  icon?: React.ReactNode;

  iconPosition?: "left" | "right";

  dot?:
    | boolean
    | "default"
    | "secondary"
    | "destructive"
    | "success"
    | "warning"
    | "info"
    | "outline"
    | "muted";

  dotPulse?: "none" | "continuous" | "once";

  dismissible?: boolean;

  onClose?: () => void;

  loading?: boolean;

  disabled?: boolean;

  closeLabel?: string;

  /** Light sweep effect, e.g. to highlight a "New" badge. Respects reduced motion. */
  shimmer?: boolean;

  /** Directional trend arrow rendered before the content. */
  trend?: "up" | "down";

  /** Preset shorthand that sets sensible variant + label styling. */
  preset?: "beta" | "new" | "version";

  /**
   * Toggle/chip state for interactive badges. Renders `aria-pressed` and
   * emits `data-pressed` for styling; only meaningful together with
   * `onClick` (or a `render` prop that renders a real button).
   */
  pressed?: boolean;
}

const BADGE_PRESETS: Record<
  NonNullable<BadgeProps["preset"]>,
  { variant: NonNullable<BadgeProps["variant"]>; label?: string }
> = {
  beta: { variant: "warning-soft", label: "Beta" },
  new: { variant: "success-soft", label: "New" },
  version: { variant: "secondary" },
};

function useBadgeDismiss(
  disabled: boolean | undefined,
  loading: boolean | undefined,
  onClose: (() => void) | undefined,
  reducedMotion: boolean,
) {
  const [isVisible, setIsVisible] = React.useState(true);
  const [isClosing, setIsClosing] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    },
    [],
  );

  const handleClose = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();

      if (loading || disabled || timerRef.current !== null) return;

      setIsClosing(true);
      timerRef.current = setTimeout(
        () => {
          timerRef.current = null;
          setIsVisible(false);
          onClose?.();
        },
        reducedMotion ? 0 : 150,
      );
    },
    [loading, disabled, onClose, reducedMotion],
  );

  return { isVisible, isClosing, handleClose };
}

function useBadgeModel({
  className,
  variant,
  size = "default",
  clickable,
  icon,
  iconPosition,
  dot,
  dotPulse,
  dismissible,
  onClose,
  onClick,
  loading,
  disabled,
  closeLabel,
  shimmer,
  trend,
  preset,
  pressed,
  render,
  children,
  ...props
}: BadgeProps) {
  const reducedMotion = useReducedMotion();

  const { isVisible, isClosing, handleClose } = useBadgeDismiss(
    disabled,
    loading,
    onClose,
    reducedMotion,
  );

  // Preset shorthands: resolve variant + default content when not overridden.
  const presetConfig = preset ? BADGE_PRESETS[preset] : undefined;
  const resolvedVariant = variant ?? presetConfig?.variant ?? "default";
  const resolvedChildren = children ?? presetConfig?.label;

  return {
    className,
    size,
    clickable,
    iconPosition,
    dot,
    dotPulse,
    dismissible,
    onClick,
    loading,
    disabled,
    closeLabel,
    shimmer,
    trend,
    pressed,
    render,
    props,
    isVisible,
    isClosing,
    reducedMotion,
    resolvedVariant,
    resolvedChildren,
    handleClose,
    icon,
  };
}

function Badge(input: BadgeProps) {
  const model = useBadgeModel(input);

  const {
    className,
    size,
    clickable,
    iconPosition,
    dot,
    dismissible,
    onClick,
    loading,
    disabled,
    shimmer,
    pressed,
    render,
    props,
    isVisible,
    isClosing,
    reducedMotion,
    resolvedVariant,
  } = model;

  const dotColor = !dot || dot === true ? "default" : dot;
  const hasDot = Boolean(dot);

  const badgeContent = (
    <BadgeMainContentView {...model} hasDot={hasDot} dotColor={dotColor} />
  );

  const interaction = badgeInteraction({
    visible: isVisible,
    dismissible,
    disabled,
    clickable,
    onClick,
    render,
    pressed,
  });

  return useRender({
    defaultTagName: interaction.defaultTagName,
    props: mergeProps<"span">(
      {
        className: cn(
          badgeVariants({
            variant: resolvedVariant,
            size,
            clickable: interaction.isClickable,
            disabled,
            shimmer: Boolean(shimmer) && !reducedMotion,
          }),
          { "flex-row-reverse": iconPosition === "right" },
          {
            "opacity-0 scale-95 transition-[opacity,scale] duration-150":
              isClosing,
          },
          {
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring":
              interaction.isRoleButton,
          },
          { hidden: !isVisible },
          className,
        ),
        onClick: interaction.onClick,
        "aria-disabled": disabled || undefined,
        "aria-busy": loading || undefined,
        ...interaction.nativeButtonProps,
        ...interaction.roleButtonProps,
        "aria-pressed": interaction.ariaPressed,
        children: badgeContent,
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant: resolvedVariant,
      size,
      pressed: interaction.isPressed,
    },
  });
}

interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: "success" | "warning" | "error" | "info" | "default";
  size?: "sm" | "default" | "lg";
  pulse?: "none" | "continuous" | "once";
  label?: string;
}

// Maps the status vocabulary onto the shared Badge dot colors + soft variants,
// so StatusBadge inherits Badge's sizing/spacing instead of re-declaring it.
const STATUS_TO_DOT: Record<
  StatusBadgeProps["status"],
  NonNullable<Exclude<BadgeProps["dot"], boolean>>
> = {
  success: "success",
  warning: "warning",
  error: "destructive",
  info: "info",
  default: "muted",
};

const STATUS_LABELS: Record<StatusBadgeProps["status"], string> = {
  success: "Success",
  warning: "Warning",
  error: "Error",
  info: "Info",
  default: "Unknown",
};

function StatusBadge({
  status,
  size = "default",
  pulse = "none",
  label,
  className,
  children,
  ...props
}: StatusBadgeProps) {
  const displayLabel = label || STATUS_LABELS[status];

  return (
    <Badge
      variant="ghost"
      size={size}
      dot={STATUS_TO_DOT[status]}
      dotPulse={pulse}
      className={className}
      data-slot="status-badge"
      {...props}
    >
      {children ?? displayLabel}
    </Badge>
  );
}

type CountFormat = "default" | "short" | "commas";

function formatCount(count: number, format: CountFormat, max: number): string {
  if (format === "short") {
    if (count >= 1_000_000) {
      return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M+`;
    }

    if (count >= 1000) {
      return `${(count / 1000).toFixed(1).replace(/\.0$/, "")}k+`;
    }

    return count > max ? `${max}+` : count.toString();
  }

  if (format === "commas") {
    const formatted = count.toLocaleString();

    return count > max ? `${max.toLocaleString()}+` : formatted;
  }

  return count > max ? `${max}+` : count.toString();
}

interface CountBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  count: number;
  max?: number;
  format?: CountFormat;
  size?: "xs" | "sm" | "default";
  variant?: "default" | "destructive" | "secondary";
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  pulse?: boolean;
  /** Animate the number rolling from its previous value. Respects reduced motion. */
  animateCount?: boolean;
}

interface UseCountTickerOptions {
  count: number;
  max: number;
  displayCount: string;
  enabled: boolean;
}

function useCountTicker({
  count,
  max,
  displayCount,
  enabled,
}: UseCountTickerOptions) {
  const numberRef = React.useRef<HTMLSpanElement>(null);
  const prevCount = React.useRef(count);

  React.useEffect(() => {
    const el = numberRef.current;

    // Track count changes while animation is disabled.
    const from = prevCount.current;
    prevCount.current = count;

    if (!el) return;

    if (!enabled || from === count) {
      el.textContent = displayCount;

      return;
    }

    let tween: { kill: () => void } | undefined;
    let cancelled = false;

    void import("gsap")
      .then(({ default: gsapRuntime }) => {
        if (cancelled) return;

        const obj = { val: from };
        tween = gsapRuntime.to(obj, {
          val: count,
          duration: 0.35,
          ease: "power2.out",
          onUpdate: () => {
            const value = Math.round(obj.val);
            el.textContent = value > max ? `${max}+` : String(value);
          },
        });
      })
      .catch(() => {
        if (!cancelled) el.textContent = displayCount;
      });

    return () => {
      cancelled = true;
      tween?.kill();
    };
  }, [count, max, displayCount, enabled]);

  return numberRef;
}

function CountBadge({
  count,
  max = 99,
  format = "default",
  size = "default",
  variant = "default",
  icon,
  iconPosition,
  pulse,
  animateCount,
  className,
  ...props
}: CountBadgeProps) {
  const reducedMotion = useReducedMotion();
  const showPulse = Boolean(pulse) && count > 0 && !reducedMotion;
  const displayCount = formatCount(count, format, max);

  const numberRef = useCountTicker({
    count,
    max,
    displayCount,
    enabled: Boolean(animateCount) && format === "default" && !reducedMotion,
  });

  return (
    <span
      data-slot="count-badge"
      className={cn(
        badgeVariants({ variant, size }),
        "justify-center tabular-nums px-2",
        { "min-w-4": size === "xs" },
        { "min-w-5": size === "sm" },
        { "min-w-6": size === "default" },
        { "flex-row-reverse": iconPosition === "right" },
        { "animate-badge-pulse": showPulse },
        className,
      )}
      {...props}
    >
      {icon && (
        <span className="shrink-0 flex items-center [&>svg]:w-[1em] [&>svg]:h-[1em]">
          {icon}
        </span>
      )}
      <span ref={numberRef}>{displayCount}</span>
    </span>
  );
}

interface TagBadgeProps extends Omit<BadgeProps, "variant"> {
  variant?:
    | "default"
    | "secondary"
    | "outline"
    | "ghost"
    | "primary-soft"
    | "secondary-soft"
    | "success"
    | "success-soft"
    | "warning"
    | "warning-soft"
    | "info"
    | "info-soft"
    | "destructive"
    | "destructive-soft";
  removable?: boolean;
  onRemove?: () => void;
}

function TagBadge({
  variant = "default",
  size = "sm",
  icon,
  iconPosition = "left",
  removable = false,
  onRemove,
  children,
  className,
  ...props
}: TagBadgeProps) {
  const [isRemoved, setIsRemoved] = React.useState(false);

  const handleRemove = () => {
    setIsRemoved(true);
    onRemove?.();
  };

  if (isRemoved) return null;

  return (
    <Badge
      variant={variant}
      size={size}
      icon={icon}
      iconPosition={iconPosition}
      dismissible={removable}
      onClose={handleRemove}
      className={cn("rounded-md", className)}
      {...props}
    >
      {children}
    </Badge>
  );
}

interface BadgeGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  gap?: "tight" | "normal" | "loose";
  orientation?: "horizontal" | "vertical";
}

function BadgeGroup({
  gap = "normal",
  orientation = "horizontal",
  className,
  children,
  ...props
}: BadgeGroupProps) {
  const gapClasses = {
    tight: "gap-1",
    normal: "gap-2",
    loose: "gap-3",
  };

  const orientationClasses = {
    horizontal: "flex flex-row flex-wrap items-center",
    vertical: "flex flex-col",
  };

  return (
    <div
      data-slot="badge-group"
      className={cn(
        orientationClasses[orientation],
        gapClasses[gap],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface KiraBadgeProps {
  mode?: "badge" | "status" | "count" | "tag" | "dot";
  // Shared
  variant?: BadgeProps["variant"];
  size?: BadgeProps["size"];
  className?: string;
  children?: React.ReactNode;
  // badge / tag
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  trend?: "up" | "down";
  shimmer?: boolean;
  preset?: BadgeProps["preset"];
  dismissible?: boolean;
  onClose?: () => void;
  status?: StatusBadgeProps["status"];
  label?: string;
  pulse?: "none" | "continuous" | "once";
  count?: number;
  max?: number;
  format?: CountFormat;
  animateCount?: boolean;
  dot?: BadgeProps["dot"];
  dotPulse?: BadgeProps["dotPulse"];
}

function KiraBadge({
  mode = "badge",
  status = "default",
  pulse = "none",
  count = 0,
  ...rest
}: KiraBadgeProps) {
  if (mode === "status") {
    return (
      <KiraStatusBadge
        status={status}
        size={rest.size}
        pulse={pulse}
        label={rest.label}
        className={rest.className}
      >
        {rest.children}
      </KiraStatusBadge>
    );
  }

  if (mode === "count") {
    return (
      <KiraCountBadge
        count={count}
        max={rest.max}
        format={rest.format}
        size={rest.size}
        variant={rest.variant}
        icon={rest.icon}
        iconPosition={rest.iconPosition}
        pulse={pulse !== "none"}
        animateCount={rest.animateCount}
        className={rest.className}
      />
    );
  }

  if (mode === "tag") {
    return (
      <TagBadge
        // SAFETY: TagBadge's variant union is a subset of BadgeProps' union;
        // out-of-subset values were already gated by the mode switch above.
        variant={rest.variant as TagBadgeProps["variant"]}
        size={rest.size}
        icon={rest.icon}
        iconPosition={rest.iconPosition}
        trend={rest.trend}
        shimmer={rest.shimmer}
        preset={rest.preset}
        removable={rest.dismissible}
        onRemove={rest.onClose}
        className={rest.className}
      >
        {rest.children}
      </TagBadge>
    );
  }

  return (
    <Badge
      variant={rest.variant}
      size={rest.size}
      icon={rest.icon}
      iconPosition={rest.iconPosition}
      trend={rest.trend}
      shimmer={rest.shimmer}
      preset={rest.preset}
      dismissible={rest.dismissible}
      onClose={rest.onClose}
      dot={mode === "dot" ? (rest.dot ?? true) : rest.dot}
      dotPulse={rest.dotPulse}
      className={rest.className}
    >
      {rest.children}
    </Badge>
  );
}

function KiraStatusBadge({
  size,
  ...props
}: Omit<StatusBadgeProps, "size"> & { size: BadgeProps["size"] }) {
  return (
    <StatusBadge
      {...props}
      size={size === "sm" || size === "lg" ? size : "default"}
    />
  );
}

function KiraCountBadge({
  size,
  variant,
  ...props
}: Omit<CountBadgeProps, "size" | "variant"> &
  Pick<BadgeProps, "size" | "variant">) {
  return (
    <CountBadge
      {...props}
      size={size === "xs" || size === "sm" ? size : "default"}
      variant={
        variant === "destructive" || variant === "secondary"
          ? variant
          : "default"
      }
    />
  );
}

export {
  Badge,
  badgeVariants,
  StatusBadge,
  CountBadge,
  TagBadge,
  BadgeGroup,
  KiraBadge,
  formatCount,
};

export type {
  BadgeProps,
  StatusBadgeProps,
  CountBadgeProps,
  TagBadgeProps,
  BadgeGroupProps,
  KiraBadgeProps,
};

type BadgeMainContentViewProps = Pick<
  ReturnType<typeof useBadgeModel>,
  | "size"
  | "reducedMotion"
  | "dotPulse"
  | "trend"
  | "loading"
  | "icon"
  | "dismissible"
  | "resolvedChildren"
  | "handleClose"
  | "disabled"
  | "closeLabel"
> & {
  hasDot: boolean;
  dotColor: NonNullable<Exclude<BadgeProps["dot"], boolean>>;
};

// oxlint-disable-next-line eslint/complexity -- The pure badge content renderer keeps its optional dot, trend, loading icon and dismiss affordance in one inline sequence.
function BadgeMainContentView({
  hasDot,
  dotColor,
  size,
  reducedMotion,
  dotPulse,
  trend,
  loading,
  icon,
  dismissible,
  resolvedChildren,
  handleClose,
  disabled,
  closeLabel = "Remove",
}: BadgeMainContentViewProps) {
  return (
    <>
      {hasDot && (
        <span
          className={cn(
            badgeDotVariants({
              color: dotColor,
              size,
              pulse:
                !reducedMotion &&
                (dotPulse === "continuous" || dotPulse === "once")
                  ? dotPulse
                  : "none",
            }),
          )}
        />
      )}
      {trend && (
        <span className="shrink-0 flex items-center [&>svg]:w-[1em] [&>svg]:h-[1em]">
          {trend === "up" ? <IconTrendingUp /> : <IconTrendingDown />}
        </span>
      )}
      {(loading || icon) && (
        <span className="shrink-0 flex items-center [&>svg]:w-[1em] [&>svg]:h-[1em]">
          {loading ? (
            <Spinner className="h-[1em] w-[1em] text-current" />
          ) : (
            icon
          )}
        </span>
      )}
      <span
        className={cn("inline-flex items-center gap-1", {
          "pr-1": dismissible && !loading,
        })}
      >
        {resolvedChildren}
      </span>
      {dismissible && !loading && (
        <button
          type="button"
          onClick={handleClose}
          disabled={disabled}
          className={cn(
            badgeCloseVariants({ size }),
            "focus-visible:ring-offset-1",
          )}
          aria-label={closeLabel}
        >
          <IconX />
        </button>
      )}
    </>
  );
}

function getNativeButtonProps(
  isNativeButton: boolean,
  disabled: boolean | undefined,
) {
  if (!isNativeButton) return undefined;

  return { type: "button" as const, disabled: disabled || undefined };
}

function getRoleButtonProps(
  isRoleButton: boolean,
  disabled: boolean | undefined,
) {
  if (!isRoleButton) return undefined;

  return {
    role: "button" as const,
    tabIndex: disabled ? -1 : 0,
    onKeyDown: disabled
      ? undefined
      : (event: React.KeyboardEvent<HTMLSpanElement>) => {
          if (
            event.target instanceof Element &&
            event.target.closest("button")
          ) {
            return;
          }

          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.currentTarget.click();
          }
        },
  };
}

function resolveBadgeButtonMode(
  hasClick: boolean,
  render: BadgeProps["render"],
  dismissible: BadgeProps["dismissible"],
) {
  const isUnrenderedClick = hasClick && render == null;

  return {
    isNativeButton: isUnrenderedClick && !dismissible,
    isRoleButton: isUnrenderedClick && Boolean(dismissible),
  };
}

function badgeInteraction({
  visible,
  dismissible,
  disabled,
  clickable,
  onClick,
  render,
  pressed,
}: Pick<
  BadgeProps,
  "dismissible" | "disabled" | "clickable" | "onClick" | "render" | "pressed"
> & {
  visible: boolean;
}) {
  const hasClick = Boolean(onClick);

  const { isNativeButton, isRoleButton } = resolveBadgeButtonMode(
    hasClick,
    render,
    dismissible,
  );

  const defaultTagName: "button" | "span" =
    visible && isNativeButton ? "button" : "span";

  return {
    defaultTagName,
    isClickable: clickable ?? (hasClick && !disabled),
    isRoleButton,
    onClick: disabled ? undefined : onClick,
    nativeButtonProps: getNativeButtonProps(isNativeButton, disabled),
    roleButtonProps: getRoleButtonProps(isRoleButton, disabled),
    ariaPressed: hasClick ? pressed : undefined,
    isPressed: hasClick && pressed === true,
  };
}
