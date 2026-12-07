"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  IconCheck,
  IconMinus,
  IconPlayerPause,
  IconX,
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "cn";

type ProgressStepState =
  "pending" | "active" | "completed" | "error" | "paused" | "skipped";

type ProgressStep = {
  label: string;
  value: number;
  icon?: React.ReactNode;
  description?: string;
  state?: ProgressStepState;
  optional?: boolean;
  loading?: boolean;
  disabled?: boolean;
  disabledReason?: string;
};

const tones = {
  default:
    "[--step-tone:var(--primary)] [--step-on-tone:var(--primary-foreground)]",
  success:
    "[--step-tone:var(--success)] [--step-on-tone:var(--success-foreground)]",
  warning:
    "[--step-tone:var(--warning)] [--step-on-tone:var(--warning-foreground)]",
  destructive:
    "[--step-tone:var(--destructive)] [--step-on-tone:var(--destructive-foreground)]",
};

const progressIndicatorVariants = cva("w-full min-w-0", {
  variants: {
    size: {
      sm: "[--progress-step-size:1.5rem]",
      default: "[--progress-step-size:2rem]",
      lg: "[--progress-step-size:2.5rem]",
    },
    variant: tones,
  },
  defaultVariants: { size: "default", variant: "default" },
});

const indicatorVariants = cva(
  "relative z-10 flex size-[var(--progress-step-size)] shrink-0 items-center justify-center rounded-full border-2 font-medium tabular-nums",
  {
    variants: {
      size: {
        sm: "text-xs [--progress-step-size:1.5rem] [&_svg]:size-3",
        default: "text-sm [--progress-step-size:2rem] [&_svg]:size-4",
        lg: "text-base [--progress-step-size:2.5rem] [&_svg]:size-5",
      },
      variant: tones,
      state: {
        pending: "border-border bg-background text-muted-foreground",
        active:
          "border-[var(--step-tone)] bg-[color-mix(in_oklab,var(--step-tone)_12%,var(--background))] text-foreground",
        completed:
          "border-[var(--step-tone)] bg-[var(--step-tone)] text-[var(--step-on-tone)]",
        error:
          "border-destructive bg-destructive/10 text-[color-mix(in_oklab,var(--destructive)_70%,var(--foreground))]",
        paused: "border-warning bg-warning/10 text-foreground",
        skipped: "border-dashed border-border bg-muted text-muted-foreground",
      },
    },
    defaultVariants: { size: "default", variant: "default", state: "pending" },
  },
);

const lineVariants = cva("pointer-events-none absolute z-0 rounded-full", {
  variants: {
    size: {
      sm: "[--progress-line-size:2px]",
      default: "[--progress-line-size:4px]",
      lg: "[--progress-line-size:6px]",
    },
    variant: tones,
    state: {
      pending: "bg-border",
      active: "bg-border",
      completed: "bg-[var(--step-tone)]",
      skipped: "bg-border",
    },
  },
  defaultVariants: { size: "default", variant: "default", state: "pending" },
});

const stateLabels: Record<ProgressStepState, string> = {
  pending: "Not started",
  active: "In progress",
  completed: "Completed",
  error: "Needs attention",
  paused: "Paused",
  skipped: "Skipped",
};

interface ProgressIndicatorProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  steps: readonly ProgressStep[];
  /** Zero-based index. -1 means not started; steps.length means complete. */
  currentStep: number;
  size?: VariantProps<typeof indicatorVariants>["size"];
  variant?: VariantProps<typeof indicatorVariants>["variant"];
  orientation?: "horizontal" | "vertical";
  /** Stack horizontal steps below the sm breakpoint. */
  responsive?: boolean;
  clickable?: boolean;
  animated?: boolean;
  showDescription?: boolean;
  showLabel?: boolean;
  showStatus?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  disabledReason?: string;
  emptyMessage?: React.ReactNode;
  onStepClick?: (value: number) => void;
}

function normalizeCurrentStep(currentStep: number, length: number) {
  if (!Number.isFinite(currentStep)) return -1;

  return Math.min(length, Math.max(-1, Math.trunc(currentStep)));
}

function resolveStepState(
  step: ProgressStep,
  index: number,
  currentStep: number,
): ProgressStepState {
  if (step.state) return step.state;

  if (index < currentStep) return "completed";

  if (index === currentStep) return "active";

  return "pending";
}

const stateIcons: Partial<Record<ProgressStepState, typeof IconCheck>> = {
  completed: IconCheck,
  error: IconX,
  paused: IconPlayerPause,
  skipped: IconMinus,
};

function useStepActivity(hasSteps: boolean) {
  const ref = React.useRef<HTMLOListElement>(null);

  React.useEffect(() => {
    const element = ref.current;

    if (!element) return;

    let intersecting = false;

    const update = () => {
      element.style.setProperty(
        "--progress-step-play-state",
        intersecting && document.visibilityState !== "hidden"
          ? "running"
          : "paused",
      );
    };

    const rect = element.getBoundingClientRect();
    intersecting =
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight;
    update();

    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      update();
    });

    observer.observe(element);
    document.addEventListener("visibilitychange", update);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [hasSteps]);

  return ref;
}

function ProgressStepGlyph({
  step,
  index,
  state,
  motion,
}: {
  step: ProgressStep;
  index: number;
  state: ProgressStepState;
  motion: boolean;
}) {
  const StateIcon = stateIcons[state];

  if (StateIcon) return <StateIcon data-slot="progress-step-icon" />;

  if (state === "active" && step.loading) {
    return (
      <Spinner
        data-slot="progress-step-spinner"
        className="text-current"
        style={{
          animationName: motion ? undefined : "none",
          animationPlayState: "var(--progress-step-play-state, paused)",
        }}
      />
    );
  }

  if (step.icon != null)
    return (
      <span
        data-slot="progress-step-icon"
        className="flex items-center justify-center"
      >
        {step.icon}
      </span>
    );

  return <span data-slot="progress-step-number">{index + 1}</span>;
}

interface ProgressStepViewOptions {
  size: ProgressIndicatorProps["size"];
  variant: ProgressIndicatorProps["variant"];
  horizontal: boolean;
  responsive: boolean;
  motion: boolean;
  showLabel: boolean;
  showDescription: boolean;
  showStatus: boolean;
}

interface StepContentProps extends ProgressStepViewOptions {
  step: ProgressStep;
  index: number;
  state: ProgressStepState;
  disabled: boolean;
  reasonId: string;
}

// oxlint-disable-next-line eslint/max-lines-per-function, eslint/complexity -- The pure step renderer keeps visible labels and their screen-reader equivalents together; all progression state arrives as props.
function ProgressStepContent({
  step,
  index,
  state,
  size,
  variant,
  horizontal,
  responsive,
  motion,
  showLabel,
  showDescription,
  showStatus,
  disabled,
  reasonId,
}: StepContentProps) {
  const visibleStatus =
    showStatus ||
    state === "error" ||
    state === "paused" ||
    state === "skipped";

  return (
    <span
      data-slot="progress-step-content"
      className={cn(
        "relative z-10 flex w-full min-w-0 items-start gap-3 text-start",
        horizontal &&
          (responsive
            ? "sm:flex-col sm:items-center sm:gap-2 sm:text-center"
            : "flex-col items-center gap-2 text-center"),
      )}
    >
      <span
        data-slot="progress-step-indicator"
        data-state={state}
        aria-hidden="true"
        className={cn(
          indicatorVariants({ size, variant, state }),
          { "opacity-50": disabled },
          {
            "transition-[background-color,border-color,color] duration-200 ease-out motion-reduce:transition-none":
              motion,
          },
        )}
      >
        <ProgressStepGlyph
          step={step}
          index={index}
          state={state}
          motion={motion}
        />
      </span>
      <span
        data-slot="progress-step-text"
        className={cn("min-w-0 flex-1 space-y-1", {
          "sr-only":
            !showLabel &&
            !visibleStatus &&
            !step.optional &&
            !(disabled && step.disabledReason) &&
            !(showDescription && step.description),
        })}
      >
        <span
          data-slot="progress-step-label"
          className={cn(
            "block wrap-anywhere text-sm font-medium text-foreground",
            { "sr-only": !showLabel },
          )}
        >
          {step.label.trim() || "Step " + (index + 1)}
        </span>
        {step.optional && (
          <span
            data-slot="progress-step-optional"
            className="block text-xs text-muted-foreground"
          >
            Optional
          </span>
        )}
        <span
          data-slot="progress-step-status"
          className={cn("block text-xs text-muted-foreground", {
            "sr-only": !visibleStatus,
          })}
        >
          {stateLabels[state]}
        </span>
        {showDescription && step.description && (
          <span
            data-slot="progress-step-description"
            className="block wrap-anywhere text-xs text-muted-foreground"
          >
            {step.description}
          </span>
        )}
        {disabled && step.disabledReason && (
          <span
            data-slot="progress-step-reason"
            id={reasonId}
            className="block wrap-anywhere text-xs text-muted-foreground"
          >
            {step.disabledReason}
          </span>
        )}
      </span>
    </span>
  );
}

function ProgressStepConnector({
  size,
  variant,
  horizontal,
  responsive,
  motion,
  state,
}: Pick<
  ProgressStepViewOptions,
  "size" | "variant" | "horizontal" | "responsive" | "motion"
> & { state: ProgressStepState }) {
  return (
    <span
      data-slot="progress-line"
      aria-hidden="true"
      className={cn(
        lineVariants({
          size,
          variant,
          state: state === "completed" ? "completed" : "pending",
        }),
        horizontal && !responsive
          ? "inset-s-1/2 top-[calc(var(--progress-step-size)/2)] h-(--progress-line-size) w-full -translate-y-1/2"
          : "inset-s-[calc((var(--progress-step-size)-var(--progress-line-size))/2)] top-(--progress-step-size) -bottom-6 w-(--progress-line-size)",
        {
          "sm:inset-s-1/2 sm:top-[calc(var(--progress-step-size)/2)] sm:bottom-auto sm:h-(--progress-line-size) sm:w-full sm:-translate-y-1/2":
            horizontal && responsive,
        },
        {
          "transition-colors duration-200 ease-out motion-reduce:transition-none":
            motion,
        },
      )}
    />
  );
}

function ProgressStepTarget({
  interactive,
  onStepClick,
  step,
  disabled,
  reason,
  reasonId,
  children,
}: {
  interactive: boolean;
  onStepClick: ProgressIndicatorProps["onStepClick"];
  step: ProgressStep;
  disabled: boolean;
  reason: string | undefined;
  reasonId: string;
  children: React.ReactNode;
}) {
  if (!interactive) return children;

  return (
    <Button
      type="button"
      variant="ghost"
      data-slot="progress-step-button"
      disabled={disabled}
      focusableWhenDisabled={disabled && Boolean(reason)}
      aria-describedby={disabled && reason ? reasonId : undefined}
      onClick={() => {
        if (!disabled) onStepClick?.(step.value);
      }}
      className="relative z-10 h-auto min-h-6 w-full items-start rounded-lg p-0 whitespace-normal transition-none hover:bg-transparent focus-visible:ring-offset-2"
    >
      {children}
    </Button>
  );
}

function ProgressStepItem({
  step,
  index,
  hasNext,
  current,
  id,
  disabled,
  disabledReason,
  interactive,
  onStepClick,
  viewOptions,
}: {
  step: ProgressStep;
  index: number;
  hasNext: boolean;
  current: number;
  id: string;
  disabled: boolean;
  disabledReason: string | undefined;
  interactive: boolean;
  onStepClick: ProgressIndicatorProps["onStepClick"];
  viewOptions: ProgressStepViewOptions;
}) {
  const state = resolveStepState(step, index, current);
  const isDisabled = disabled || step.disabled === true;
  const reason = step.disabledReason ?? disabledReason;
  const displayStep = reason ? { ...step, disabledReason: reason } : step;
  const reasonId = id + "-reason-" + index;

  return (
    <li
      data-slot="progress-step"
      data-state={state}
      data-disabled={isDisabled || undefined}
      aria-current={state === "active" ? "step" : undefined}
      className={cn("relative min-w-0", { "flex-1": viewOptions.horizontal })}
    >
      {hasNext && <ProgressStepConnector {...viewOptions} state={state} />}
      <ProgressStepTarget
        interactive={interactive}
        onStepClick={onStepClick}
        step={step}
        disabled={isDisabled}
        reason={reason}
        reasonId={reasonId}
      >
        <ProgressStepContent
          {...viewOptions}
          step={displayStep}
          index={index}
          state={state}
          disabled={isDisabled}
          reasonId={reasonId}
        />
      </ProgressStepTarget>
    </li>
  );
}

function ProgressStepList({
  listRef,
  steps,
  current,
  id,
  size,
  variant,
  orientation,
  responsive = true,
  animated,
  showLabel = true,
  showDescription,
  showStatus,
  disabled,
  disabledReason,
  interactive,
  onStepClick,
}: {
  listRef: React.RefObject<HTMLOListElement | null>;
  steps: readonly ProgressStep[];
  current: number;
  id: string;
  size: ProgressIndicatorProps["size"];
  variant: ProgressIndicatorProps["variant"];
  orientation: "horizontal" | "vertical";
  responsive: boolean | undefined;
  animated: boolean | undefined;
  showLabel: boolean | undefined;
  showDescription: boolean | undefined;
  showStatus: boolean | undefined;
  disabled: boolean;
  disabledReason: string | undefined;
  interactive: boolean;
  onStepClick: ProgressIndicatorProps["onStepClick"];
}) {
  const reduced = useReducedMotion();

  const viewOptions: ProgressStepViewOptions = {
    size,
    variant,
    horizontal: orientation === "horizontal",
    responsive: Boolean(responsive),
    motion: Boolean(animated) && !reduced,
    showLabel: Boolean(showLabel),
    showDescription: Boolean(showDescription),
    showStatus: Boolean(showStatus),
  };

  const horizontalClass = viewOptions.responsive
    ? "sm:flex-row sm:gap-0"
    : "flex-row gap-0";

  return (
    <ol
      ref={listRef}
      data-slot="progress-indicator-list"
      className={cn(
        "m-0 flex list-none flex-col gap-6 p-0",
        viewOptions.horizontal && horizontalClass,
      )}
    >
      {steps.map((step, index) => (
        <ProgressStepItem
          key={step.value}
          step={step}
          index={index}
          hasNext={index < steps.length - 1}
          current={current}
          id={id}
          disabled={disabled}
          disabledReason={disabledReason}
          interactive={interactive}
          onStepClick={onStepClick}
          viewOptions={viewOptions}
        />
      ))}
    </ol>
  );
}

function ProgressIndicator({
  steps,
  currentStep,
  size,
  variant,
  orientation = "horizontal",
  responsive,
  clickable,
  animated,
  showDescription,
  showLabel,
  showStatus,
  disabled,
  readOnly,
  disabledReason,
  emptyMessage = "No steps to show.",
  onStepClick,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  ...props
}: ProgressIndicatorProps) {
  const listRef = useStepActivity(steps.length > 0);
  const id = React.useId();

  return (
    <div
      data-slot="progress-indicator"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This ARIA group preserves the composite layout without form semantics.
      role="group"
      aria-label={ariaLabel ?? (labelledBy ? undefined : "Progress")}
      aria-labelledby={labelledBy}
      data-orientation={orientation}
      data-read-only={readOnly || undefined}
      data-disabled={disabled || undefined}
      className={cn(progressIndicatorVariants({ size, variant }), className)}
      {...props}
    >
      {steps.length === 0 ? (
        <p
          data-slot="progress-indicator-empty"
          className="text-sm text-muted-foreground"
        >
          {emptyMessage}
        </p>
      ) : (
        <ProgressStepList
          listRef={listRef}
          steps={steps}
          current={normalizeCurrentStep(currentStep, steps.length)}
          id={id}
          size={size}
          variant={variant}
          orientation={orientation}
          responsive={responsive}
          animated={animated}
          showLabel={showLabel}
          showDescription={showDescription}
          showStatus={showStatus}
          disabled={Boolean(disabled)}
          disabledReason={disabledReason}
          interactive={Boolean(clickable) && onStepClick != null && !readOnly}
          onStepClick={onStepClick}
        />
      )}
    </div>
  );
}

interface KiraProgressIndicatorProps extends Omit<
  ProgressIndicatorProps,
  "aria-label" | "aria-labelledby"
> {
  label: string;
  description?: React.ReactNode;
  /** Measured current-phase progress from 0 to 100; null means unknown. */
  progress?: number | null;
  progressLabel?: string;
  statusMessage?: string;
  /** The application owns retry execution and updates the steps afterward. */
  onRetry?: (value: number) => void;
  retryLabel?: string;
  retrying?: boolean;
}

function milestoneSummary(steps: readonly ProgressStep[], current: number) {
  const states = steps.map((step, index) =>
    resolveStepState(step, index, current),
  );

  const finished = states.filter(
    (state) => state === "completed" || state === "skipped",
  ).length;

  const failed = steps.find((_, index) => states[index] === "error");
  const paused = steps.find((_, index) => states[index] === "paused");
  const active = steps.find((_, index) => states[index] === "active");
  let message = "Waiting to start";

  if (steps.length === 0) message = "No steps to show";
  else if (failed) message = "Needs attention: " + failed.label;
  else if (paused) message = "Paused: " + paused.label;
  else if (active) message = "In progress: " + active.label;
  else if (finished === steps.length) message = "All steps finished";

  return { finished, failed, paused, active, message };
}

function KiraProgressIndicatorPhase({
  label,
  progress,
  progressLabel,
  variant,
  animated,
  activeLabel,
  paused,
}: {
  label: string;
  progress: number | null | undefined;
  progressLabel: string | undefined;
  variant: ProgressIndicatorProps["variant"];
  animated: boolean | undefined;
  activeLabel: string | undefined;
  paused: boolean;
}) {
  if (progress === undefined) return null;

  return (
    <div data-slot="kira-progress-indicator-progress" className="space-y-2">
      <p
        data-slot="kira-progress-indicator-progress-label"
        className="text-xs text-muted-foreground"
      >
        {progressLabel ?? activeLabel ?? "Current phase"}
      </p>
      <Progress
        value={progress}
        size="sm"
        variant={variant}
        animated={animated}
        showLabel
        paused={paused}
        aria-label={progressLabel ?? (activeLabel ?? label) + " progress"}
      />
    </div>
  );
}

function KiraProgressIndicatorSummary({
  label,
  progress,
  progressLabel,
  statusMessage,
  onRetry,
  retryLabel,
  retrying,
  steps,
  currentStep,
  variant,
  animated,
  disabled,
  readOnly,
}: {
  label: string;
  progress: number | null | undefined;
  progressLabel: string | undefined;
  statusMessage: string | undefined;
  onRetry: KiraProgressIndicatorProps["onRetry"];
  retryLabel: string | undefined;
  retrying: boolean;
  steps: readonly ProgressStep[];
  currentStep: number;
  variant: ProgressIndicatorProps["variant"];
  animated: boolean | undefined;
  disabled: boolean;
  readOnly: boolean;
}) {
  const statusRef = React.useRef<HTMLParagraphElement>(null);
  const current = normalizeCurrentStep(currentStep, steps.length);
  const summary = milestoneSummary(steps, current);
  const failed = summary.failed;

  const message =
    statusMessage ??
    (retrying && failed ? "Retrying: " + failed.label : summary.message);

  return (
    <>
      <KiraProgressIndicatorPhase
        label={label}
        progress={progress}
        progressLabel={progressLabel}
        variant={variant}
        animated={animated}
        activeLabel={summary.active?.label}
        paused={Boolean(summary.paused)}
      />
      <KiraProgressIndicatorFooter
        statusRef={statusRef}
        message={message}
        finished={summary.finished}
        stepCount={steps.length}
        failed={failed}
        onRetry={onRetry}
        retryLabel={retryLabel}
        retrying={retrying}
        disabled={disabled}
        readOnly={readOnly}
      />
    </>
  );
}

function KiraProgressIndicatorFooter({
  statusRef,
  message,
  finished,
  stepCount,
  failed,
  onRetry,
  retryLabel,
  retrying,
  disabled,
  readOnly,
}: {
  statusRef: React.RefObject<HTMLParagraphElement | null>;
  message: string;
  finished: number;
  stepCount: number;
  failed: ProgressStep | undefined;
  onRetry: KiraProgressIndicatorProps["onRetry"];
  retryLabel: string | undefined;
  retrying: boolean;
  disabled: boolean;
  readOnly: boolean;
}) {
  return (
    <div
      data-slot="kira-progress-indicator-footer"
      className="flex flex-wrap items-center gap-3"
    >
      <p
        ref={statusRef}
        tabIndex={-1}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This live status container preserves the surrounding custom layout.
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="kira-progress-indicator-status"
        className="min-w-0 flex-1 wrap-anywhere rounded-md text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <span
          data-slot="kira-progress-indicator-message"
          className="block font-medium"
        >
          {message}
        </span>
        {stepCount > 0 && (
          <span
            data-slot="kira-progress-indicator-count"
            className="block text-xs text-muted-foreground tabular-nums"
          >
            {finished} of {stepCount} steps finished
          </span>
        )}
      </p>
      {failed && onRetry && !readOnly && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-slot="kira-progress-indicator-retry"
          disabled={disabled || retrying}
          aria-busy={retrying || undefined}
          focusableWhenDisabled={retrying}
          className="h-auto min-h-8 max-w-full shrink-0 py-2 whitespace-normal"
          onClick={() => {
            if (disabled || retrying) return;
            statusRef.current?.focus();
            onRetry(failed.value);
          }}
        >
          {retryLabel ?? "Retry " + (failed.label.trim() || "step")}
        </Button>
      )}
    </div>
  );
}

function splitKiraProgressProps({
  label: _label,
  description: _description,
  progress: _progress,
  progressLabel: _progressLabel,
  statusMessage: _statusMessage,
  onRetry: _onRetry,
  retryLabel: _retryLabel,
  retrying: _retrying,
  className: _className,
  "aria-describedby": _describedBy,
  steps,
  currentStep,
  size,
  variant,
  orientation,
  responsive,
  clickable,
  animated,
  showDescription = true,
  showLabel,
  showStatus = true,
  disabled,
  readOnly,
  disabledReason,
  emptyMessage,
  onStepClick,
  ...divProps
}: KiraProgressIndicatorProps) {
  return {
    divProps,
    stepProps: {
      steps,
      currentStep,
      size,
      variant,
      orientation,
      responsive,
      clickable,
      animated,
      showDescription,
      showLabel,
      showStatus,
      disabled,
      readOnly,
      disabledReason,
      emptyMessage,
      onStepClick,
    },
  };
}

function KiraProgressIndicator(props: KiraProgressIndicatorProps) {
  const id = React.useId();
  const { divProps, stepProps } = splitKiraProgressProps(props);

  const {
    label,
    description,
    progress,
    progressLabel,
    statusMessage,
    onRetry,
    retryLabel,
    retrying = false,
    steps,
    currentStep,
    variant,
    animated,
    disabled,
    readOnly,
    className,
    "aria-describedby": describedBy,
  } = props;

  return (
    <div
      data-slot="kira-progress-indicator"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This ARIA group preserves the composite layout without form semantics.
      role="group"
      {...divProps}
      aria-labelledby={id + "-label"}
      aria-describedby={
        [describedBy, description != null && id + "-description"]
          .filter(Boolean)
          .join(" ") || undefined
      }
      className={cn("w-full min-w-0 space-y-5", className)}
    >
      <div data-slot="kira-progress-indicator-heading" className="space-y-1">
        <p
          id={id + "-label"}
          data-slot="kira-progress-indicator-label"
          className="wrap-anywhere text-sm font-medium"
        >
          {label}
        </p>
        {description != null && (
          <div
            id={id + "-description"}
            data-slot="kira-progress-indicator-description"
            className="wrap-anywhere text-sm text-muted-foreground"
          >
            {description}
          </div>
        )}
      </div>
      <ProgressIndicator {...stepProps} aria-label={label + " steps"} />
      <KiraProgressIndicatorSummary
        label={label}
        progress={progress}
        progressLabel={progressLabel}
        statusMessage={statusMessage}
        onRetry={onRetry}
        retryLabel={retryLabel}
        retrying={retrying}
        steps={steps}
        currentStep={currentStep}
        variant={variant}
        animated={animated}
        disabled={Boolean(disabled)}
        readOnly={Boolean(readOnly)}
      />
    </div>
  );
}

export {
  ProgressIndicator,
  KiraProgressIndicator,
  progressIndicatorVariants,
  indicatorVariants,
  lineVariants,
};

export type {
  ProgressIndicatorProps,
  KiraProgressIndicatorProps,
  ProgressStep,
  ProgressStepState,
};
