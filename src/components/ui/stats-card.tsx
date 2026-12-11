import * as React from "react";
import { Meter as MeterPrimitive } from "@base-ui/react/meter";
import {
  IconTrendingUp,
  IconTrendingDown,
  IconMinus,
} from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";
import { gsap } from "gsap";
import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { ChartSparkline } from "@/components/ui/chart";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerBody,
} from "@/components/ui/drawer";
import { resolveComponentDefaults } from "@/lib/component-utils";

const statsTrendIcons = {
  up: IconTrendingUp,
  down: IconTrendingDown,
  neutral: IconMinus,
};

function useAnimatedDisplay(value: number, animated: boolean) {
  const [displayValue, setDisplayValue] = React.useState(0);

  const [previousDisplay, setPreviousDisplay] = React.useState({
    animated,
    value,
  });

  // Re-enabling starts from the last value displayed without animation.
  if (animated !== previousDisplay.animated) {
    setPreviousDisplay({ animated, value });

    if (animated) setDisplayValue(previousDisplay.value);
  } else if (!animated && !Object.is(value, previousDisplay.value)) {
    setPreviousDisplay({ animated, value });
  }

  return [displayValue, setDisplayValue] as const;
}

function useCountUp(
  value: number,
  duration: number = 1,
  enabled: boolean = true,
  decimals: number = 0,
): number {
  const reducedMotion = useReducedMotion();
  const animated = enabled && !reducedMotion;
  const [displayValue, setDisplayValue] = useAnimatedDisplay(value, animated);
  const previousValue = React.useRef(0);

  React.useEffect(() => {
    if (!animated) {
      previousValue.current = value;

      return;
    }

    const obj = { val: previousValue.current };
    gsap.to(obj, {
      val: value,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        setDisplayValue(obj.val);
      },
      onComplete: () => {
        previousValue.current = value;
      },
    });

    return () => {
      previousValue.current = obj.val;
      gsap.killTweensOf(obj);
    };
  }, [value, duration, animated, setDisplayValue]);

  const visibleValue = animated ? displayValue : value;

  return decimals > 0
    ? Number(visibleValue.toFixed(decimals))
    : Math.round(visibleValue);
}

type FormatType = "currency" | "percentage" | "compact" | "number" | "custom";

interface FormatOptions {
  format?: FormatType;
  currency?: string;
  locale?: string;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  formatter?: (value: number) => string;
}

function getNumberFormatOptions(
  format: FormatType,
  currency: string,
  decimals?: number,
): Intl.NumberFormatOptions {
  if (format === "compact") {
    return {
      notation: "compact",
      compactDisplay: "short",
      maximumFractionDigits: decimals ?? 1,
    };
  }

  const digits = decimals ?? 0;
  const base = { minimumFractionDigits: digits, maximumFractionDigits: digits };

  return format === "currency"
    ? { style: "currency", currency, ...base }
    : base;
}

const FORMAT_DEFAULTS = {
  format: "number",
  currency: "USD",
  locale: "en-US",
  prefix: "",
  suffix: "",
} as const;

function formatValue(value: number, options: FormatOptions = {}): string {
  const { format, currency, locale, decimals, prefix, suffix, formatter } =
    resolveComponentDefaults(options, FORMAT_DEFAULTS);

  if (formatter) {
    return prefix + formatter(value) + suffix;
  }

  const formatted =
    format === "percentage"
      ? value.toFixed(decimals ?? 1) + "%"
      : new Intl.NumberFormat(
          locale,
          getNumberFormatOptions(format, currency, decimals),
        ).format(value);

  return prefix + formatted + suffix;
}

const statsCardVariants = cva(
  "relative overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm transition-[box-shadow,translate,border-color,background-color] duration-200",
  {
    variants: {
      variant: {
        default: "border-border",
        outline: "border-2",
        filled: "bg-muted/50 border-transparent",
        gradient:
          "bg-gradient-to-br from-primary/10 via-secondary/10 to-primary/5 ring-primary/20 border-transparent",
        interactive:
          "border-border cursor-pointer hover:shadow-lg hover:-translate-y-0.5 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-[3px]",
        glass:
          "bg-background/60 dark:bg-background/40 backdrop-blur-xl backdrop-saturate-150 border-border/50 shadow-lg ring-0",
      },
      size: {
        sm: "p-3",
        default: "p-4",
        lg: "p-6",
      },
      status: {
        default: "",
        success: "border-l-4 border-l-success",
        warning: "border-l-4 border-l-warning",
        error: "border-l-4 border-l-destructive",
        info: "border-l-4 border-l-info",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      status: "default",
    },
  },
);

const statsCardIconVariants = cva(
  "flex items-center justify-center rounded-lg shrink-0",
  {
    variants: {
      variant: {
        default: "bg-muted text-muted-foreground",
        primary: "bg-primary/10 text-primary",
        success: "bg-success/10 text-success",
        warning: "bg-warning/10 text-warning",
        destructive: "bg-destructive/10 text-destructive",
        info: "bg-info/10 text-info",
      },
      size: {
        sm: "h-8 w-8",
        default: "h-10 w-10",
        lg: "h-12 w-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

const statsCardHeaderVariants = cva("flex items-start justify-between gap-2", {
  variants: {
    size: {
      sm: "mb-1",
      default: "mb-2",
      lg: "mb-3",
    },
  },
  defaultVariants: {
    size: "default",
  },
});

const statsCardValueVariants = cva(
  "min-w-0 break-words font-bold tracking-tight tabular-nums",
  {
    variants: {
      size: {
        sm: "text-xl",
        default: "text-2xl",
        lg: "text-3xl",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

const statsCardTrendVariants = cva(
  "inline-flex max-w-full flex-wrap items-center gap-x-1 gap-y-1 text-sm font-medium",
  {
    variants: {
      trend: {
        up: "text-success",
        down: "text-destructive",
        neutral: "text-muted-foreground",
      },
    },
    defaultVariants: {
      trend: "neutral",
    },
  },
);

interface StatsCardContextValue {
  id: string;
  isInteractive: boolean;
  size: "sm" | "default" | "lg";
}

const StatsCardContext = React.createContext<StatsCardContextValue | null>(
  null,
);

function useStatsCardContext() {
  const context = React.useContext(StatsCardContext);

  if (!context) {
    throw new Error("StatsCard components must be used within a StatsCard");
  }

  return context;
}

interface StatsCardProps
  extends
    React.ComponentPropsWithoutRef<"article">,
    VariantProps<typeof statsCardVariants> {
  loading?: boolean;
  drawerContent?: React.ReactNode;
  drawerTitle?: string;
  drawerDescription?: string;
  onOpenChange?: (open: boolean) => void;
}

interface StatsCardIconProps
  extends
    React.ComponentPropsWithoutRef<"div">,
    VariantProps<typeof statsCardIconVariants> {}

interface StatsCardHeaderProps
  extends
    React.ComponentPropsWithoutRef<"div">,
    VariantProps<typeof statsCardHeaderVariants> {}

type StatsCardTitleProps = React.ComponentPropsWithoutRef<"h3">;

type StatsCardActionProps = React.ComponentPropsWithoutRef<"div">;

interface StatsCardValueProps
  extends
    Omit<React.ComponentPropsWithoutRef<"div">, "children">,
    VariantProps<typeof statsCardValueVariants>,
    FormatOptions {
  value?: number;
  animate?: boolean;
  animationDuration?: number;
  children?: React.ReactNode;
}

interface StatsCardTrendProps
  extends
    Omit<React.ComponentPropsWithoutRef<"div">, "trend">,
    VariantProps<typeof statsCardTrendVariants> {
  value: number;
  showIcon?: boolean;
  showSign?: boolean;
  comparison?: string;
}

interface StatsCardDescriptionProps extends React.ComponentPropsWithoutRef<"p"> {}

interface StatsCardProgressProps extends React.ComponentPropsWithoutRef<"div"> {
  variant?: "default" | "success" | "warning" | "destructive";
  value: number;
  max?: number;
  showLabel?: boolean;
}

type StatsCardSparkProps = React.ComponentPropsWithoutRef<"div">;

interface StatsCardSparklineProps extends React.ComponentPropsWithoutRef<"div"> {
  data: number[];
  trend?: "up" | "down" | "neutral";
}

type StatsCardFooterProps = React.ComponentPropsWithoutRef<"div">;

type StatsCardTimeRangeProps = React.ComponentPropsWithoutRef<"span">;

interface StatsCardSkeletonProps extends React.ComponentPropsWithoutRef<"div"> {
  showSparkline?: boolean;
  showIcon?: boolean;
  showProgress?: boolean;
  size?: "sm" | "default" | "lg";
}

function handleInteractiveCardKeyDown(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.currentTarget.click();
  }
}

function StatsCardDrawer({
  open,
  onOpenChange,
  title,
  description,
  content,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  content: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      {children}
      <DrawerContent size="lg">
        <DrawerHeader>
          <DrawerTitle>{title || "Details"}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        <DrawerBody>{content}</DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}

const StatsCard = React.forwardRef<HTMLElement, StatsCardProps>(
  (
    {
      className,
      variant,
      size,
      status,
      loading,
      drawerContent,
      drawerTitle,
      drawerDescription,
      onOpenChange,
      children,
      onClick,
      ...props
    },
    ref,
  ) => {
    const id = React.useId();
    const [drawerOpen, setDrawerOpen] = React.useState(false);
    const cardSize = size || "default";

    const isInteractive =
      variant === "interactive" || !!onClick || !!drawerContent;

    const handleClick = (e: React.MouseEvent<HTMLElement>) => {
      if (drawerContent) setDrawerOpen(true);

      onClick?.(e);
    };

    const handleDrawerOpenChange = (open: boolean) => {
      setDrawerOpen(open);
      onOpenChange?.(open);
    };

    const contextValue = React.useMemo(
      () => ({ id, isInteractive, size: cardSize }),
      [id, isInteractive, cardSize],
    );

    if (loading) {
      return (
        <StatsCardContext.Provider value={contextValue}>
          <StatsCardSkeleton className={className} size={cardSize} />
        </StatsCardContext.Provider>
      );
    }

    const interactiveProps = isInteractive
      ? {
          role: "button" as const,
          tabIndex: 0,
          onClick: handleClick,
          onKeyDown: handleInteractiveCardKeyDown,
        }
      : undefined;

    const cardContent = (
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Actionable cards set button role, tabIndex, and Enter/Space activation together; informational cards attach no interaction handlers.
      <article
        ref={ref}
        data-slot="stats-card"
        aria-labelledby={`${id}-title`}
        {...interactiveProps}
        className={cn(statsCardVariants({ variant, size, status, className }))}
        {...props}
      >
        {children}
      </article>
    );

    return (
      <StatsCardContext.Provider value={contextValue}>
        {drawerContent ? (
          <StatsCardDrawer
            open={drawerOpen}
            onOpenChange={handleDrawerOpenChange}
            title={drawerTitle}
            description={drawerDescription}
            content={drawerContent}
          >
            {cardContent}
          </StatsCardDrawer>
        ) : (
          cardContent
        )}
      </StatsCardContext.Provider>
    );
  },
);

StatsCard.displayName = "StatsCard";

const StatsCardIcon = React.forwardRef<HTMLDivElement, StatsCardIconProps>(
  ({ className, variant, size, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="stats-card-icon"
      className={cn(statsCardIconVariants({ variant, size, className }))}
      aria-hidden="true"
      {...props}
    />
  ),
);

StatsCardIcon.displayName = "StatsCardIcon";

const StatsCardHeader = React.forwardRef<HTMLDivElement, StatsCardHeaderProps>(
  ({ className, size, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="stats-card-header"
      className={cn(statsCardHeaderVariants({ size, className }))}
      {...props}
    />
  ),
);

StatsCardHeader.displayName = "StatsCardHeader";

const StatsCardTitle = React.forwardRef<
  HTMLHeadingElement,
  StatsCardTitleProps
>(({ className, children, ...props }, ref) => {
  const { id } = useStatsCardContext();

  return (
    <h3
      ref={ref}
      id={`${id}-title`}
      data-slot="stats-card-title"
      className={cn(
        "min-w-0 text-sm font-medium text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </h3>
  );
});

StatsCardTitle.displayName = "StatsCardTitle";

const StatsCardAction = React.forwardRef<HTMLDivElement, StatsCardActionProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="stats-card-action"
      className={cn("shrink-0", className)}
      {...props}
    />
  ),
);

StatsCardAction.displayName = "StatsCardAction";

const StatsCardValue = React.forwardRef<HTMLDivElement, StatsCardValueProps>(
  (
    {
      className,
      size,
      value,
      format,
      currency,
      locale,
      decimals,
      prefix,
      suffix,
      formatter,
      animate = false,
      animationDuration = 1,
      children,
      ...props
    },
    ref,
  ) => {
    const { id } = useStatsCardContext();

    const animatedValue = useCountUp(
      value ?? 0,
      animationDuration,
      animate && value !== undefined,
      decimals ?? (format === "percentage" ? 1 : 0),
    );

    const displayValue =
      children ??
      (value === undefined
        ? null
        : formatValue(animate ? animatedValue : value, {
            format,
            currency,
            locale,
            decimals,
            prefix,
            suffix,
            formatter,
          }));

    return (
      <div
        ref={ref}
        data-slot="stats-card-value"

        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This existing live region preserves its block layout and div ref contract; output introduces form-associated semantics.
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-describedby={`${id}-title`}
        className={cn(statsCardValueVariants({ size, className }))}
        {...props}
      >
        {displayValue}
      </div>
    );
  },
);

StatsCardValue.displayName = "StatsCardValue";

function describeTrend(value: number) {
  if (value > 0) {
    return {
      direction: "up" as const,
      sign: "+",
      label: `Increased by ${Math.abs(value)} percent`,
    };
  }

  if (value < 0) {
    return {
      direction: "down" as const,
      sign: "",
      label: `Decreased by ${Math.abs(value)} percent`,
    };
  }

  return { direction: "neutral" as const, sign: "", label: "No change" };
}

const StatsCardTrend = React.forwardRef<HTMLDivElement, StatsCardTrendProps>(
  (
    {
      className,
      trend,
      value,
      showIcon = true,
      showSign = false,
      comparison,
      ...props
    },
    ref,
  ) => {
    const numericValue = Number(value);

    const {
      direction,
      sign,
      label: screenReaderText,
    } = describeTrend(numericValue);

    const trendValue =
      showSign && numericValue !== 0
        ? `${sign}${numericValue}%`
        : `${Math.abs(numericValue)}%`;

    const TrendIcon = statsTrendIcons[direction];
    const computedTrend = trend || direction;

    return (
      <div
        ref={ref}
        data-slot="stats-card-trend"
        className={cn(
          statsCardTrendVariants({ trend: computedTrend, className }),
        )}
        {...props}
      >
        {showIcon && (
          <TrendIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span className="whitespace-nowrap" aria-hidden="true">
          {trendValue}
        </span>
        {comparison && (
          <span
            className="text-muted-foreground font-normal"
            aria-hidden="true"
          >
            {comparison}
          </span>
        )}
        <span className="sr-only">
          {screenReaderText}
          {comparison ? ` ${comparison}` : ""}
        </span>
      </div>
    );
  },
);

StatsCardTrend.displayName = "StatsCardTrend";

const StatsCardDescription = React.forwardRef<
  HTMLParagraphElement,
  StatsCardDescriptionProps
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    data-slot="stats-card-description"
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));

StatsCardDescription.displayName = "StatsCardDescription";

const StatsCardProgress = React.forwardRef<
  HTMLDivElement,
  StatsCardProgressProps
>(
  (
    { className, variant, value, max = 100, showLabel = false, ...props },
    ref,
  ) => {
    const indicatorColor = {
      default: "bg-primary",
      success: "bg-success",
      warning: "bg-warning",
      destructive: "bg-destructive",
    };

    return (
      <MeterPrimitive.Root
        ref={ref}
        data-slot="stats-card-progress"
        value={value}
        max={max}
        getAriaValueText={(_formattedValue, val) =>
          `${Math.round((val / max) * 100)}% complete`
        }
        className={cn("space-y-1", className)}
        {...props}
      >
        {showLabel && (
          <MeterPrimitive.Value className="flex justify-between text-xs text-muted-foreground">
            {(_formattedValue, val) => (
              <>
                <span>{val}</span>
                <span>{max}</span>
              </>
            )}
          </MeterPrimitive.Value>
        )}
        {/* kira-kit-ignore spacing-scale: data-viz track hairline, not a control height */}
        <MeterPrimitive.Track className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <MeterPrimitive.Indicator
            className={cn(
              // kira-kit-ignore layout-transitions: meter fill width is the value animation, driven by Base UI inline width
              "h-full rounded-full transition-[width,background-color] duration-300",
              indicatorColor[variant || "default"],
            )}
          />
        </MeterPrimitive.Track>
      </MeterPrimitive.Root>
    );
  },
);

StatsCardProgress.displayName = "StatsCardProgress";

const StatsCardSpark = React.forwardRef<HTMLDivElement, StatsCardSparkProps>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="stats-card-spark"
      className={cn("h-16 w-full overflow-hidden", className)}
      aria-hidden="true"
      {...props}
    >
      {children}
    </div>
  ),
);

StatsCardSpark.displayName = "StatsCardSpark";

const statsCardSparklineColors = {
  up: "var(--color-success)",
  down: "var(--color-destructive)",
  neutral: "var(--color-muted-foreground)",
} as const;

const StatsCardSparkline = React.forwardRef<
  HTMLDivElement,
  StatsCardSparklineProps
>(({ className, data, trend = "neutral", ...props }, ref) => {
  const color = statsCardSparklineColors[trend];

  return (
    <div
      ref={ref}
      data-slot="stats-card-sparkline"
      className={cn("h-16 w-full", className)}
      {...props}
    >
      <ChartSparkline data={data} color={color} className="h-full w-full" />
    </div>
  );
});

StatsCardSparkline.displayName = "StatsCardSparkline";

const StatsCardFooter = React.forwardRef<HTMLDivElement, StatsCardFooterProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="stats-card-footer"
      className={cn(
        "mt-2 flex items-center justify-between text-xs text-muted-foreground",
        className,
      )}
      {...props}
    />
  ),
);

StatsCardFooter.displayName = "StatsCardFooter";

const StatsCardTimeRange = React.forwardRef<
  HTMLSpanElement,
  StatsCardTimeRangeProps
>(({ className, ...props }, ref) => (
  <span
    ref={ref}
    data-slot="stats-card-time-range"
    className={cn("text-xs text-muted-foreground", className)}
    {...props}
  />
));

StatsCardTimeRange.displayName = "StatsCardTimeRange";

const skeletonSizeClasses = {
  sm: {
    card: "p-3",
    title: "h-3 w-20",
    value: "h-6 w-24",
    trend: "h-3 w-14",
  },
  default: {
    card: "p-4",
    title: "h-4 w-24",
    value: "h-8 w-32",
    trend: "h-4 w-16",
  },
  lg: {
    card: "p-6",
    title: "h-5 w-28",
    value: "h-10 w-40",
    trend: "h-5 w-20",
  },
} as const;

const StatsCardSkeleton = React.forwardRef<
  HTMLDivElement,
  StatsCardSkeletonProps
>(
  (
    {
      className,
      showSparkline = false,
      showIcon = false,
      showProgress = false,
      size,
      ...props
    },
    ref,
  ) => {
    const sizes =
      skeletonSizeClasses[size === "sm" || size === "lg" ? size : "default"];

    return (
      <div
        ref={ref}
        data-slot="stats-card-skeleton"
        className={cn(
          "relative overflow-hidden rounded-lg border border-border bg-card shadow-sm motion-safe:animate-pulse",
          sizes.card,
          className,
        )}
        aria-busy="true"
        aria-label="Loading stats card"
        {...props}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            {showIcon && <div className="h-10 w-10 rounded-lg bg-muted" />}
            <div className={cn("max-w-full rounded bg-muted", sizes.title)} />
            <div className={cn("max-w-full rounded bg-muted", sizes.value)} />
            <div className={cn("max-w-full rounded bg-muted", sizes.trend)} />
          </div>
        </div>
        {showProgress && (
          // kira-kit-ignore spacing-scale: data-viz track hairline, not a control height
          <div className="mt-3 h-1.5 w-full rounded-full bg-muted" />
        )}
        {showSparkline && (
          <div
            className={cn(
              "mt-3 w-full rounded bg-muted",
              size === "lg" ? "h-20" : "h-16",
            )}
          />
        )}
      </div>
    );
  },
);

StatsCardSkeleton.displayName = "StatsCardSkeleton";

export {
  StatsCard,
  StatsCardIcon,
  StatsCardHeader,
  StatsCardTitle,
  StatsCardAction,
  StatsCardValue,
  StatsCardTrend,
  StatsCardDescription,
  StatsCardProgress,
  StatsCardSpark,
  StatsCardSparkline,
  StatsCardFooter,
  StatsCardTimeRange,
  StatsCardSkeleton,
  statsCardVariants,
  statsCardIconVariants,
  statsCardHeaderVariants,
  statsCardValueVariants,
  statsCardTrendVariants,
  formatValue,
  useCountUp,
};

export type {
  StatsCardProps,
  StatsCardIconProps,
  StatsCardHeaderProps,
  StatsCardTitleProps,
  StatsCardActionProps,
  StatsCardValueProps,
  StatsCardTrendProps,
  StatsCardDescriptionProps,
  StatsCardProgressProps,
  StatsCardSparkProps,
  StatsCardSparklineProps,
  StatsCardFooterProps,
  StatsCardTimeRangeProps,
  StatsCardSkeletonProps,
  FormatType,
  FormatOptions,
};
