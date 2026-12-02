/* kira-kit-ignore-file spacing-scale: the navigation progress bar is a 2px hairline (documented optical exception) */
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const routeTransitionVariants = cva("", {
  variants: {
    variant: {
      fade: "animate-route-fade motion-reduce:animate-none",
      "fade-up": "animate-route-fade-up motion-reduce:animate-none",
      "fade-down": "animate-route-fade-down motion-reduce:animate-none",
      "slide-left": "animate-route-slide-left motion-reduce:animate-none",
      "slide-right": "animate-route-slide-right motion-reduce:animate-none",
      zoom: "animate-route-zoom motion-reduce:animate-none",
      none: "",
    },
  },
  defaultVariants: { variant: "fade" },
});

export interface RouteTransitionProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof routeTransitionVariants> {
  /** Changing this key remounts the wrapper and replays the entrance, e.g. the router pathname. Ignored when `variant="none"`. */
  transitionKey?: React.Key;
}

function RouteTransition({
  className,
  variant,
  transitionKey,
  ...props
}: RouteTransitionProps) {
  return (
    <div
      key={variant === "none" ? undefined : transitionKey}
      data-slot="route-transition"
      className={cn(routeTransitionVariants({ variant }), className)}
      {...props}
    />
  );
}

export type NavigationProgressPhase = "idle" | "loading" | "finishing";

// Fast navigations never flash a bar; only loads that outlive the grace period show one.
const SHOW_DELAY_MS = 120;
const FINISH_DURATION_MS = 320;

export interface NavigationProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Whether a navigation is in flight (uncontrolled mode). Ignored when `phase` is provided. */
  active?: boolean;
  /** Controlled lifecycle phase driven by `createRouteLoading().getProgressPhase()`. */
  phase?: NavigationProgressPhase;
}

function useUncontrolledProgressPhase(
  active: boolean,
  controlled: boolean,
): NavigationProgressPhase {
  const [phase, setPhase] = React.useState<NavigationProgressPhase>("idle");

  React.useEffect(() => {
    if (controlled) return;

    if (!active) {
      // oxlint-disable-next-line react/set-state-in-effect -- the phase machine mirrors the active prop; one transition render per navigation, never per frame.
      setPhase((current) => (current === "loading" ? "finishing" : current));

      return;
    }

    const timer = setTimeout(() => setPhase("loading"), SHOW_DELAY_MS);

    return () => clearTimeout(timer);
  }, [active, controlled]);

  React.useEffect(() => {
    if (controlled || phase !== "finishing") return;

    const timer = setTimeout(() => setPhase("idle"), FINISH_DURATION_MS);

    return () => clearTimeout(timer);
  }, [controlled, phase]);

  return phase;
}

function NavigationProgress({
  active = false,
  phase: controlledPhase,
  className,
  style,
  ...props
}: NavigationProgressProps) {
  const uncontrolledPhase = useUncontrolledProgressPhase(
    active,
    controlledPhase !== undefined,
  );

  const phase = controlledPhase ?? uncontrolledPhase;

  if (phase === "idle") return null;

  return (
    <div
      data-slot="navigation-progress"
      data-state={phase}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native <progress> cannot express the transform-driven trickle or its completion retarget.
      role="progressbar"
      aria-label="Loading page"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-primary drop-shadow-[0_0_6px_var(--primary)] motion-reduce:w-1/4 motion-reduce:animate-none motion-reduce:transition-none!",
        phase === "loading" && "animate-nav-progress",
        className,
      )}
      style={
        phase === "finishing"
          ? {
              // Retargets from the in-flight trickle value to full width, then fades.
              animation: "none",
              transform: "scaleX(1)",
              opacity: 0,
              transition:
                "transform 150ms cubic-bezier(0.23, 1, 0.32, 1), opacity 150ms cubic-bezier(0.23, 1, 0.32, 1) 150ms",
              ...style,
            }
          : style
      }
      {...props}
    />
  );
}

export { RouteTransition, NavigationProgress, routeTransitionVariants };
