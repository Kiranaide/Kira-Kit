/* kira-kit-ignore-file spacing-scale: avatar status dots follow the non-control avatar ladder */
/* kira-kit-ignore-file arbitrary-values: avatar fallback/status micro type (documented sub-12px exception) */
"use client";

import * as React from "react";
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";
import { cva, type VariantProps } from "class-variance-authority";
import { IconPlus } from "@tabler/icons-react";
import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { isStringProp } from "@/lib/component-utils";

type AvatarSize = "xs" | "sm" | "default" | "lg" | "xl" | "2xl" | "3xl" | "4xl";

const avatarVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center overflow-hidden align-middle select-none",
  {
    variants: {
      size: {
        xs: "h-6 w-6 text-[10px]",
        sm: "h-8 w-8 text-xs",
        default: "h-10 w-10 text-sm",
        lg: "h-12 w-12 text-base",
        xl: "h-16 w-16 text-lg",
        "2xl": "h-20 w-20 text-xl",
        "3xl": "h-24 w-24 text-2xl",
        "4xl": "h-32 w-32 text-3xl",
      },

      // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
      shape: {
        circle: "rounded-full",
        square: "rounded-none",
        rounded: "rounded-lg",
      },
      interactive: {
        true: "cursor-pointer transition-[opacity,scale,box-shadow] duration-150 hover:opacity-90 active:scale-95 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-[3px]",
        false: "",
      },
    },
    defaultVariants: {
      size: "default",

      // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
      shape: "circle",
      interactive: false,
    },
  },
);

const avatarRingVariants = cva("", {
  variants: {
    ring: {
      default: "",
      primary: "ring-2 ring-primary ring-offset-2 ring-offset-background",
      secondary: "ring-2 ring-secondary ring-offset-2 ring-offset-background",
      destructive:
        "ring-2 ring-destructive ring-offset-2 ring-offset-background",
      success: "ring-2 ring-success ring-offset-2 ring-offset-background",
      warning: "ring-2 ring-warning ring-offset-2 ring-offset-background",
      info: "ring-2 ring-info ring-offset-2 ring-offset-background",
    },
  },
  defaultVariants: { ring: "default" },
});

const statusVariants = cva(
  "absolute rounded-full border-2 border-background z-10",
  {
    variants: {
      status: {
        online: "bg-success",
        offline: "bg-muted-foreground/50",
        busy: "bg-destructive",
        away: "bg-warning",
        offline_gray: "bg-muted",
      },
      size: {
        xs: "h-2.5 w-2.5",
        sm: "h-3 w-3",
        default: "h-3.5 w-3.5",
        lg: "h-4 w-4",
        xl: "h-5 w-5",
        "2xl": "h-6 w-6",
        "3xl": "h-7 w-7",
        "4xl": "h-8 w-8",
      },
      position: {
        "bottom-right": "bottom-0 right-0",
        "bottom-left": "bottom-0 left-0",
        "top-right": "top-0 right-0",
        "top-left": "top-0 left-0",
      },
    },
    defaultVariants: {
      status: "online",
      size: "default",
      position: "bottom-right",
    },
  },
);

const avatarBadgeVariants = cva(
  "absolute z-10 inline-flex items-center justify-center rounded-full ring-2 ring-background font-semibold leading-none tabular-nums tracking-tight shadow-xs whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-destructive text-destructive-foreground",
        success: "bg-success text-success-foreground",
        warning: "bg-warning text-warning-foreground",
        info: "bg-info text-info-foreground",
        outline: "bg-background text-foreground border border-border",
      },
      size: {
        xs: "h-3 min-w-3 px-0.5 text-[8px]",
        sm: "h-4 min-w-4 px-1 text-[10px]",
        default: "h-5 min-w-5 px-1 text-[11px]",
        lg: "h-6 min-w-6 px-1.5 text-xs",
        xl: "h-7 min-w-7 px-1.5 text-sm",
        "2xl": "h-8 min-w-8 px-2 text-sm",
        "3xl": "h-10 min-w-10 px-2.5 text-base",
        "4xl": "h-12 min-w-12 px-3 text-lg",
      },
      position: {
        "top-right": "-top-1 -right-1",
        "top-left": "-top-1 -left-1",
        "bottom-right": "-bottom-1 -right-1",
        "bottom-left": "-bottom-1 -left-1",
      },
    },
    defaultVariants: {
      variant: "destructive",
      size: "default",
      position: "top-right",
    },
  },
);

const gradientVariants = cva(
  "bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5",
  {
    variants: {
      gradient: {
        default: "from-primary/20 via-primary/10 to-primary/5",
        blue: "from-blue-400/20 via-blue-400/10 to-blue-400/5",
        purple: "from-purple-400/20 via-purple-400/10 to-purple-400/5",
        green: "from-green-400/20 via-green-400/10 to-green-400/5",
        orange: "from-orange-400/20 via-orange-400/10 to-orange-400/5",
        pink: "from-pink-400/20 via-pink-400/10 to-pink-400/5",
      },
    },
    defaultVariants: { gradient: "default" },
  },
);

// Pixel sizes per token — used for numeric spacing math (fixes the old
// AvatarStack bug that used a class name like "w-8" as a CSS length).
const sizePx: Record<AvatarSize, number> = {
  xs: 24,
  sm: 32,
  default: 40,
  lg: 48,
  xl: 64,
  "2xl": 80,
  "3xl": 96,
  "4xl": 128,
};

interface AvatarProps
  extends
    React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>,
    VariantProps<typeof avatarVariants> {
  ring?:
    | "default"
    | "primary"
    | "secondary"
    | "destructive"
    | "success"
    | "warning"
    | "info";
  status?: "online" | "offline" | "busy" | "away" | "offline_gray";
  statusPosition?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
  /** Pulse the status dot (e.g. for "online"). Respects reduced motion. */
  statusPulse?: boolean;
  /**
   * Screen-reader label for the status dot (e.g. "Online"). When omitted
   * the dot stays purely decorative (aria-hidden). Color alone never
   * carries meaning (WCAG 1.4.1) — provide this when status matters.
   */
  statusLabel?: string;
  /**
   * Corner badge, typically an `<AvatarBadge />`. Rendered next to (not
   * inside) the avatar's image so it isn't clipped by its overflow-hidden
   * shape — same reasoning as `status` above.
   */
  badge?: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLSpanElement>;
  "aria-label"?: string;
}

function AvatarStatusDot({
  status,
  size = "default",
  position = "bottom-right",
  pulse = false,
  label,
}: {
  status: NonNullable<AvatarProps["status"]>;
  size?: AvatarSize | null;
  position?: NonNullable<AvatarProps["statusPosition"]>;
  pulse?: boolean;
  label?: string;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          statusVariants({ status, size: size ?? "default", position }),
        )}
      >
        {pulse && status === "online" && !reducedMotion && (
          <span className="absolute inset-0 rounded-full bg-success animate-ping" />
        )}
      </span>
      {label && <span className="sr-only">{label}</span>}
    </>
  );
}

function Avatar({
  className,
  size = "default",
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
  shape: cornerStyle = "circle",
  ring,
  status,
  statusPosition,
  statusPulse,
  statusLabel,
  badge,
  children,
  onClick,
  render,
  "aria-label": ariaLabel,
  ...props
}: AvatarProps) {
  const isInteractive = Boolean(onClick);

  return (
    // The status dot must live outside the image-clipping box: `Avatar`'s own
    // `overflow-hidden` (needed to crop the image to its shape) would clip a
    // corner dot sitting at the circle's edge. This wrapper is an unstyled,
    // size-less positioning context so the dot can be a sibling instead.
    <span
      data-slot="avatar-wrapper"
      className="relative inline-flex shrink-0 align-middle"
    >
      <AvatarPrimitive.Root
        data-slot="avatar"
        // An interactive avatar is a real button: AT announces a control named by
        // aria-label, and native Enter/Space activation and focusability apply —
        // no tabIndex/onKeyDown shim. `role="img"` is for the non-interactive case
        // only; on a button it would erase the button semantics.
        render={
          isInteractive ? (
            <button
              type="button"
              onClick={onClick}
              aria-label={ariaLabel ?? "Avatar"}
            />
          ) : (
            render
          )
        }
        role={isInteractive || !ariaLabel ? undefined : "img"}
        aria-label={isInteractive ? undefined : ariaLabel}
        className={cn(
          avatarVariants({
            size,

            // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
            shape: cornerStyle,
            interactive: isInteractive,
          }),
          ring && avatarRingVariants({ ring }),
          className,
        )}
        {...props}
      >
        {children}
      </AvatarPrimitive.Root>
      {status && (
        <AvatarStatusDot
          status={status}
          size={size}
          position={statusPosition}
          pulse={statusPulse}
          label={statusLabel}
        />
      )}
      {badge}
    </span>
  );
}

interface AvatarImageProps extends React.ComponentPropsWithoutRef<
  typeof AvatarPrimitive.Image
> {
  onLoadingStatusChange?: (
    status: "idle" | "loading" | "loaded" | "error",
  ) => void;
  /**
   * Keep the image mounted through the loading state so `data-loading` /
   * `data-starting-style` attributes are emitted and the blur-up transition
   * actually plays (Base UI unmounts the img before `loaded` otherwise).
   * @default true
   */
  keepMounted?: boolean;
}

function AvatarImage({
  className,
  onLoadingStatusChange,
  keepMounted = true,
  ...props
}: AvatarImageProps) {
  const reducedMotion = useReducedMotion();

  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      keepMounted={keepMounted}
      className={cn(
        // Overlay: keepMounted keeps the img in the DOM even on error, so it
        // must not take layout space from the fallback (Base UI Avatar image
        // is a fill overlay; the root owns the box).
        "absolute inset-0 h-full w-full object-cover",
        !reducedMotion &&
          "transition-[filter,opacity,scale] duration-500 ease-out",
        "data-loading:scale-105 data-loading:blur-md",
        "data-starting-style:scale-105 data-starting-style:blur-md",
        // keepMounted keeps the error-state img in the DOM where its alt
        // text / broken-image glyph would paint over the fallback.
        "data-error:invisible",
        className,
      )}
      onLoadingStatusChange={onLoadingStatusChange}
      {...props}
    />
  );
}

interface AvatarFallbackProps extends React.ComponentPropsWithoutRef<
  typeof AvatarPrimitive.Fallback
> {
  variant?: "default" | "gradient";
  gradient?: "default" | "blue" | "purple" | "green" | "orange" | "pink";
}

function AvatarFallback({
  className,
  variant = "default",
  gradient = "default",
  children,
  ...props
}: AvatarFallbackProps) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "flex h-full w-full items-center justify-center font-medium",
        variant === "gradient"
          ? gradientVariants({ gradient })
          : "bg-muted text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </AvatarPrimitive.Fallback>
  );
}

interface AvatarBadgeProps extends Omit<
  React.HTMLAttributes<HTMLSpanElement>,
  "content"
> {
  variant?:
    | "default"
    | "secondary"
    | "destructive"
    | "success"
    | "warning"
    | "info"
    | "outline";
  size?: AvatarSize;
  position?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
  content?: React.ReactNode;
}

function AvatarBadge({
  className,
  variant = "destructive",
  size = "default",
  position = "top-right",
  content,
  children,
  ...props
}: AvatarBadgeProps) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        avatarBadgeVariants({ variant, size, position }),
        className,
      )}
      {...props}
    >
      {content ?? children}
    </span>
  );
}

const typingDotSizes: Record<AvatarSize, string> = {
  xs: "h-0.5 w-0.5",
  sm: "h-1 w-1",
  default: "h-1 w-1",
  lg: "h-1.5 w-1.5",
  xl: "h-1.5 w-1.5",
  "2xl": "h-2 w-2",
  "3xl": "h-2 w-2",
  "4xl": "h-2.5 w-2.5",
};

interface AvatarTypingProps {
  className?: string;
  /** Anchor to a corner of an Avatar (like AvatarBadge) when provided. */
  position?: AvatarBadgeProps["position"];
  variant?: AvatarBadgeProps["variant"];
  size?: AvatarSize;
  /** Accessible status label announced by screen readers. */
  label?: string;
}

function AvatarTyping({
  className,
  position,
  variant = "outline",
  size = "default",
  label = "Typing",
}: AvatarTypingProps) {
  const reducedMotion = useReducedMotion();
  const isBadge = position !== undefined;

  return (
    <output
      data-slot="avatar-typing"
      aria-label={label}
      className={cn(
        isBadge
          ? cn(
              avatarBadgeVariants({ variant, size, position }),
              "gap-0.5 px-1.5",
            )
          : "inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-1 text-muted-foreground",
        className,
      )}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden="true"
          className={cn(
            "rounded-full bg-current",
            typingDotSizes[size],
            !reducedMotion && "animate-badge-pulse",
          )}
          style={reducedMotion ? undefined : { animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </output>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface AvatarGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  max?: number;
  /** Overlap in px (negative overlaps). */
  overlap?: number;
  size?: AvatarSize;
  /** Show a per-avatar tooltip using each child's `data-name`. */
  tooltips?: boolean;
  /** Names for the overflow popover (index-aligned with hidden children). */
  overflowNames?: string[];
  /** Render an "add member" affordance at the end. */
  onAddMember?: () => void;
}

function wrapAvatarWithTooltip(node: React.ReactNode, tooltips: boolean) {
  if (
    !tooltips ||
    !React.isValidElement<{
      "data-name"?: unknown;
      onClick?: unknown;
      tabIndex?: unknown;
    }>(node)
  ) {
    return node;
  }

  // Only string names on valid elements can become tooltip labels.
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Group children can have arbitrary props; validate the tooltip label.
  const name = isStringProp(node.props["data-name"])
    ? node.props["data-name"]
    : undefined;

  if (!name) return node;

  const isInteractive =
    node.props["onClick"] != null || node.props["tabIndex"] != null;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={isInteractive ? undefined : 0}
            className={
              isInteractive
                ? undefined
                : "inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            }
          >
            {node}
          </span>
        }
      />
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  );
}

function AvatarGroupOverflow({
  chipClassName,
  marginLeft,
  hidden,
  overflowNames,
}: {
  chipClassName: string;
  marginLeft: number;
  hidden: React.ReactNode[];
  overflowNames?: string[];
}) {
  const remaining = hidden.length;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            className={cn(chipClassName, "tabular-nums")}
            style={{ marginLeft: `${marginLeft}px`, zIndex: 0 }}
            aria-label={`Show ${remaining} more`}
          >
            +{remaining}
          </button>
        }
      />
      <PopoverContent className="w-auto max-w-xs">
        <div className="flex flex-wrap gap-2">
          {React.Children.map(hidden, (avatar, i) => (
            <div className="flex flex-col items-center gap-1">
              {avatar}
              {overflowNames?.[i] && (
                <span className="text-[10px] text-muted-foreground">
                  {overflowNames[i]}
                </span>
              )}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function resolveAvatarGroupLimit(max: number, fallback: number): number {
  return Number.isFinite(max) ? Math.max(0, Math.floor(max)) : fallback;
}

function AvatarGroup({
  max = 3,
  overlap = -8,
  size = "default",
  tooltips = false,
  overflowNames,
  onAddMember,
  className,
  children,
  ...props
}: AvatarGroupProps) {
  const avatars = React.Children.toArray(children);
  const safeMax = resolveAvatarGroupLimit(max, avatars.length);
  const visible = avatars.slice(0, safeMax);
  const hidden = avatars.slice(safeMax);
  const hasAnyItem = avatars.length > 0;

  const overflowChipSize = cn(
    "flex items-center justify-center bg-muted text-muted-foreground font-medium rounded-full ring-2 ring-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    avatarVariants({ size }),
  );

  return (
    <div
      data-slot="avatar-group"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This composite div groups controls or content without introducing fieldset form behavior, default styling, or a different public ref element.
      role="group"
      aria-label="Avatar group"
      className={cn("flex items-center", className)}
      {...props}
    >
      {React.Children.map(visible, (avatar, index) => (
        <div
          className="ring-2 ring-background rounded-full"
          style={{
            marginLeft: index === 0 ? 0 : `${overlap}px`,
            zIndex: visible.length - index,
          }}
        >
          {wrapAvatarWithTooltip(avatar, tooltips)}
        </div>
      ))}

      {hidden.length > 0 && (
        <AvatarGroupOverflow
          chipClassName={overflowChipSize}
          marginLeft={visible.length > 0 ? overlap : 0}
          hidden={hidden}
          overflowNames={overflowNames}
        />
      )}

      {onAddMember && (
        <button
          type="button"
          onClick={onAddMember}
          aria-label="Add member"
          className={cn(
            overflowChipSize,
            "border border-dashed border-border hover:bg-muted/80",
          )}
          style={{
            marginLeft: hasAnyItem ? `${overlap}px` : 0,
          }}
        >
          <IconPlus aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

interface AvatarStackProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: AvatarSize;
  showCount?: boolean;
}

function AvatarStack({
  size = "default",
  showCount = true,
  className,
  style,
  children,
  ...props
}: AvatarStackProps) {
  const avatars = React.Children.toArray(children);
  const count = avatars.length;

  return (
    <div
      data-slot="avatar-stack"
      className={cn(
        "flex items-center overflow-x-auto scrollbar-hide",
        className,
      )}
      // Numeric left pad so the first (negatively-margined) avatar isn't clipped.
      style={{ paddingLeft: `${Math.round(sizePx[size] / 3)}px`, ...style }}
      {...props}
    >
      {React.Children.map(avatars, (avatar, index) => (
        <div
          className="shrink-0 ring-2 ring-background rounded-full first:ml-0 -ml-3"
          style={{ zIndex: count - index }}
        >
          {avatar}
        </div>
      ))}
      {showCount && count > 0 && (
        <div
          className={cn(
            "shrink-0 flex items-center justify-center bg-muted text-muted-foreground font-medium tabular-nums rounded-full -ml-3",
            avatarVariants({ size }),
          )}
          style={{ zIndex: 0 }}
        >
          {count}
          <span className="sr-only"> members</span>
        </div>
      )}
    </div>
  );
}

interface KiraAvatarProps extends Omit<AvatarProps, "children"> {
  name: string;
  src?: string;
  /** Fallback icon shown when there's no image and no initials. */
  icon?: React.ReactNode;
  /** Corner badge (e.g. a count). */
  badge?: React.ReactNode;
  badgePosition?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
  /** Last-seen text shown in a tooltip on hover. */
  lastSeen?: string;
  gradient?: AvatarFallbackProps["gradient"];
}

function KiraAvatar({
  name,
  src,
  icon,
  badge,
  badgePosition = "top-right",
  lastSeen,
  gradient,
  size = "default",
  ...avatarProps
}: KiraAvatarProps) {
  const initials = React.useMemo(() => getInitials(name), [name]);

  const buildAvatar = () => (
    <Avatar
      size={size}
      aria-label={name}
      data-name={name}
      badge={
        badge != null && badge !== false && badge !== true && badge !== "" ? (
          <AvatarBadge
            size={size ?? "default"}
            position={badgePosition}
            content={badge}
          />
        ) : undefined
      }
      {...avatarProps}
    >
      {src && <AvatarImage src={src} alt={name} />}
      <AvatarFallback
        variant={gradient ? "gradient" : "default"}
        gradient={gradient}
      >
        {icon ?? initials}
      </AvatarFallback>
    </Avatar>
  );

  if (lastSeen) {
    const isInteractive =
      Boolean(avatarProps.onClick) || avatarProps.tabIndex != null;

    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              tabIndex={isInteractive ? undefined : 0}
              className={
                isInteractive
                  ? undefined
                  : "inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              }
            >
              {buildAvatar()}
            </span>
          }
        />
        <TooltipContent>Last seen {lastSeen}</TooltipContent>
      </Tooltip>
    );
  }

  return buildAvatar();
}

export {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarBadge,
  AvatarTyping,
  AvatarGroup,
  AvatarStack,
  KiraAvatar,
  avatarVariants,
  avatarRingVariants,
  statusVariants,
  avatarBadgeVariants,
  gradientVariants,
  getInitials,
};

export type {
  AvatarProps,
  AvatarImageProps,
  AvatarFallbackProps,
  AvatarBadgeProps,
  AvatarTypingProps,
  AvatarGroupProps,
  AvatarStackProps,
  KiraAvatarProps,
  AvatarSize,
};
