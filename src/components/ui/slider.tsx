/* oxlint-disable react/only-export-components -- compound component exports are required by the public API */
/* kira-kit-ignore-file layout-transitions: thumb and fill animate the value position (inset/width/height) by design — playbook §5 state-driven CSS motion */
"use client";

import * as React from "react";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NumericInput } from "@/components/ui/input";
import {
  isFunctionProp,
  isNumberProp,
  omitComponentProps,
  resolveComponentDefaults,
} from "@/lib/component-utils";

// Track cross-axis size flows through a CSS var so the vertical orientation
// can swap width/height without fighting arbitrary-variant selectors.
const sliderVariants = cva(
  "relative flex w-full select-none flex-col data-[disabled]:pointer-events-none data-[disabled]:opacity-50 motion-reduce:**:transition-none motion-reduce:**:animate-none",
  {
    variants: {
      size: {
        // kira-kit-ignore spacing-scale: sm slider thumb/tick on the compact non-control ladder
        sm: "[--kira-track-w:0.375rem] [&_[data-slot=slider-thumb]]:size-3.5",
        default: "[--kira-track-w:0.5rem] [&_[data-slot=slider-thumb]]:size-5",
        lg: "[--kira-track-w:0.75rem] [&_[data-slot=slider-thumb]]:size-6",
      },
      variant: {
        default: "[&_[data-slot=slider-range]]:bg-primary",
        gradient:
          "[&_[data-slot=slider-range]]:bg-linear-to-r [&_[data-slot=slider-range]]:from-primary [&_[data-slot=slider-range]]:to-info",
        info: "[&_[data-slot=slider-range]]:bg-info",
        success: "[&_[data-slot=slider-range]]:bg-success",
        warning: "[&_[data-slot=slider-range]]:bg-warning",
        destructive: "[&_[data-slot=slider-range]]:bg-destructive",
      },
    },
    defaultVariants: {
      size: "default",
      variant: "default",
    },
  },
);

type TooltipMode = "always" | "hover" | "on-drag" | "never";

type TooltipPosition = "top" | "bottom";

export interface SliderMarker {
  value: number;
  label?: string;
}

const EPS = 1e-9;
const MAX_STEP_MARKERS = 50;

const THUMB_CLASSES =
  "z-10 block rounded-full border-2 border-primary bg-background shadow-md select-none before:absolute before:left-1/2 before:top-1/2 before:size-6 before:-translate-x-1/2 before:-translate-y-1/2 " +
  "transition-[inset-inline-start,bottom,translate,scale,box-shadow] duration-150 ease-out hover:scale-110 hover:shadow-lg " +
  "data-[dragging]:scale-110 data-[dragging]:shadow-lg " +
  "data-[focused]:scale-110 data-[focused]:shadow-lg " +
  "focus-visible:outline-none data-[focused]:ring-[3px] data-[focused]:ring-ring group/thumb";

const TOOLTIP_VISIBILITY: Record<Exclude<TooltipMode, "never">, string> = {
  always: "opacity-100",
  "on-drag":
    "group-data-[dragging]/thumb:opacity-100 group-data-[focused]/thumb:opacity-100",
  hover: "group-hover/thumb:opacity-100 group-data-[focused]/thumb:opacity-100",
};

function defaultFormatValue(value: number): string {
  return String(value);
}

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const COMMON_SLIDER_DEFAULTS = {
  showValue: false,
  required: false,
  readOnly: false,
  tooltipMode: "on-drag",
  tooltipPosition: "top",
  showStepMarkers: false,
  formatValue: defaultFormatValue,
  inverted: false,
  min: 0,
  max: 100,
  step: 1,
} as const;

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const SLIDER_DEFAULTS = {
  ...COMMON_SLIDER_DEFAULTS,
  defaultValue: 0,
  getValueText: defaultFormatValue,
} as const;

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const RANGE_SLIDER_DEFAULTS = {
  ...COMMON_SLIDER_DEFAULTS,
  defaultValue: [25, 75],
} as const;

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const KIRA_RANGE_DEFAULTS = {
  showInputs: true,
  readOnly: false,
  min: 0,
  max: 100,
  step: 1,
  formatValue: defaultFormatValue,
} as const;

const COMMON_SLIDER_OMIT_KEYS = [
  "className",
  "size",
  "variant",
  "value",
  "defaultValue",
  "onValueChange",
  "onValueCommitted",
  "showValue",
  "label",
  "description",
  "error",
  "required",
  "readOnly",
  "tooltipMode",
  "tooltipPosition",
  "markers",
  "showStepMarkers",
  "stepOptions",
  "formatValue",
  "inverted",
  "min",
  "max",
  "step",
  "disabled",
  "orientation",
] as const;

const SLIDER_OMIT_KEYS = [
  ...COMMON_SLIDER_OMIT_KEYS,
  "renderTooltip",
  "thumbLabel",
  "thumbIcon",
  "getValueText",
] as const;

const RANGE_SLIDER_OMIT_KEYS = [
  ...COMMON_SLIDER_OMIT_KEYS,
  "thumbLabels",
  "thumbIcons",
] as const;

function toPercent(value: number, min: number, max: number): number {
  const range = max - min;

  if (Number.isNaN(range) || range <= 0) return 0;

  return ((value - min) / range) * 100;
}

function clampValue(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function close(left: number, right: number): boolean {
  return Math.abs(left - right) < EPS;
}

function firstValue(next: number | readonly number[]): number {
  return isNumberProp(next) ? next : (next[0] ?? 0);
}

function toTuple(next: number | readonly number[]): [number, number] {
  const first = isNumberProp(next) ? next : (next[0] ?? 0);
  const second = isNumberProp(next) ? next : (next[1] ?? first);

  return [first, second];
}

/* Steps animation only when one stop is visibly discrete: rendered dots, or a
 * step ≥ 1/40 of the range. Finer quantization must still track the pointer 1:1. */
function isStepped(
  markersToRender: SliderMarker[],
  step: number,
  min: number,
  max: number,
): boolean {
  if (markersToRender.length > 0) return true;
  const range = max - min;

  return step > 0 && range > 0 && step / range >= 1 / 40;
}

/* Continuous sliders: no transition while dragging (thumb tracks the pointer 1:1).
 * Stepped sliders (stepOptions/markers/showStepMarkers): the value snaps between
 * stops anyway, so the 150ms ease between snaps IS the steps animation. */
function thumbClasses(error?: string, stepped?: boolean): string {
  return cn(
    THUMB_CLASSES,
    { "data-[dragging]:transition-none": !stepped },
    "motion-reduce:transition-none",
    { "border-destructive!": error },
  );
}

function validSliderOptions(
  options: number[] | undefined,
  min: number,
  max: number,
) {
  return options?.filter(
    (option) => Number.isFinite(option) && option >= min && option <= max,
  );
}

/** Snap a raw value to the nearest step option (used live, so the thumb jumps between allowed stops). */
function snapToStepOption(
  stepOptions: readonly number[] | undefined,
  value: number,
  current?: number,
): number {
  if (!stepOptions || stepOptions.length === 0) return value;

  if (current != null && value !== current) {
    const forward = value > current;

    const candidates = stepOptions.filter((option) =>
      forward ? option > current + EPS : option < current - EPS,
    );

    if (candidates.length === 0) return current;

    return forward ? Math.min(...candidates) : Math.max(...candidates);
  }

  let best = value;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const option of stepOptions) {
    const distance = Math.abs(option - value);

    if (distance < bestDistance) {
      bestDistance = distance;
      best = option;
    }
  }

  return best;
}

/* Auto dots skip the min/max endpoints: the track edges already read as bounds. */
function trimEndpoints(
  list: SliderMarker[],
  min: number,
  max: number,
): SliderMarker[] {
  return list.filter(
    (marker) => marker.value - min > EPS && max - marker.value > EPS,
  );
}

function buildMarkers(
  markers: SliderMarker[] | undefined,
  showStepMarkers: boolean,
  stepOptions: readonly number[] | undefined,
  min: number,
  max: number,
  step: number,
): SliderMarker[] {
  if (markers) {
    return markers;
  }

  if (stepOptions && stepOptions.length > 0) {
    return trimEndpoints(
      stepOptions.map((value) => ({ value })),
      min,
      max,
    );
  }

  if (!showStepMarkers || Number.isNaN(step) || step <= 0) {
    return [];
  }

  const count = Math.floor((max - min) / step + EPS) + 1;
  let auto: SliderMarker[];

  if (count > MAX_STEP_MARKERS) {
    // Ellipsis dots, not a wall of them: sample evenly across the range.
    const stride = (max - min) / MAX_STEP_MARKERS;
    auto = Array.from({ length: MAX_STEP_MARKERS + 1 }, (_, i) => ({
      value: min + i * stride,
    }));
  } else {
    auto = Array.from({ length: count }, (_, i) => ({ value: min + i * step }));
  }

  return trimEndpoints(auto, min, max);
}

function rootClassName({
  size,
  variant,
  error,
  readOnly,
  className,
}: {
  size?: VariantProps<typeof sliderVariants>["size"];
  variant?: VariantProps<typeof sliderVariants>["variant"];
  error?: string;
  readOnly?: boolean;
  className?: SliderPrimitive.Root.Props["className"];
}): SliderPrimitive.Root.Props["className"] {
  const base = cn(
    sliderVariants({ size, variant }),
    // bg-none! so the error color also wins over the gradient variant's image.
    {
      "**:data-[slot=slider-range]:bg-destructive! **:data-[slot=slider-range]:bg-none!":
        error,
    },
    { "**:cursor-not-allowed": readOnly },
  );

  return isFunctionProp(className)
    ? (state) => cn(base, className(state))
    : cn(base, className);
}

function rangeThumbAriaLabel(
  label: string | undefined,
  thumbLabels: [string, string] | undefined,
  index: number,
  inverted: boolean,
): string {
  // Inverted: visual thumb 0 holds the high value, so the default min/max
  // roles swap (custom thumbLabels stay positional — they ride the thumb).
  const low = index === 0 ? "minimum" : "maximum";
  const high = index === 0 ? "maximum" : "minimum";
  const role = thumbLabels?.[index] ?? (inverted ? high : low);

  return label ? `${label} (${role})` : role;
}

function normalizeRangeValues(
  values: readonly number[],
  stepOptions: number[] | undefined,
  min: number,
  max: number,
): [number, number] {
  const bounded = values.map((value) => clampValue(value, min, max));

  return [
    snapToStepOption(stepOptions, Math.min(...bounded)),
    snapToStepOption(stepOptions, Math.max(...bounded)),
  ];
}

function SliderHeader({
  label,
  description,
  error,
  required,
  descriptionId,
}: {
  label?: string;
  description?: string;
  error?: string;
  required?: boolean;
  descriptionId?: string;
}) {
  if (!label && !description && !error) return null;

  return (
    <div
      data-slot="slider-header"
      className="mb-3 flex w-full items-start justify-between gap-3"
    >
      {label && (
        <SliderPrimitive.Label
          data-slot="slider-label"
          render={<label>{label}</label>}
          className="text-sm font-medium wrap-anywhere"
        >
          {label}
          {required && <span className="ms-1 text-destructive">*</span>}
        </SliderPrimitive.Label>
      )}
      {(description || error) && (
        <p
          id={descriptionId}
          data-slot="slider-description"
          className={cn(
            "text-xs",
            error ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {error ?? description}
        </p>
      )}
    </div>
  );
}

function ThumbDecor({ icon, text }: { icon?: React.ReactNode; text?: string }) {
  if (!icon && !text) return null;

  return (
    <span
      data-slot="slider-thumb-decor"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden rounded-full"
    >
      {icon ?? (
        // kira-kit-ignore arbitrary-values: sub-12px micro type is a documented exception
        <span className="text-[8px] font-bold leading-none text-primary">
          {text}
        </span>
      )}
    </span>
  );
}

/* Tooltip bubble: visibility is pure CSS off the thumb's native
 * data-dragging / data-focused / hover state — no mirror state to desync.
 * Vertical sliders pin the bubble to the end side (tooltipPosition ignored). */
function ThumbBubble({
  mode,
  position,
  vertical,
  children,
}: {
  mode: TooltipMode;
  position: TooltipPosition;
  vertical?: boolean;
  children: React.ReactNode;
}) {
  if (mode === "never") return null;

  const placement = vertical
    ? "left-full top-1/2 ml-2 -translate-y-1/2"
    : cn(
        "left-1/2 -translate-x-1/2",
        position === "bottom" ? "top-full mt-2" : "bottom-full mb-2",
      );

  return (
    <span
      data-slot="slider-tooltip"
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-lg opacity-0 transition-opacity duration-100",
        placement,
        TOOLTIP_VISIBILITY[mode],
      )}
    >
      {children}
    </span>
  );
}

function SliderDots({
  markers,
  min,
  max,
  vertical,
  flipValue,
  isActive,
  onJump,
  interactive,
}: {
  markers: SliderMarker[];
  min: number;
  max: number;
  vertical?: boolean;
  flipValue: (value: number) => number;
  isActive: (value: number) => boolean;
  onJump?: (value: number) => void;
  interactive?: boolean;
}) {
  if (markers.length === 0) return null;

  const dot =
    // kira-kit-ignore spacing-scale: sm slider thumb/tick on the compact non-control ladder
    "absolute z-1 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150";

  const axis = vertical ? "bottom" : "left";
  const cross = vertical ? "left-1/2" : "top-1/2";

  return (
    <>
      {markers.map((marker) => {
        const style = {
          [axis]: `${toPercent(flipValue(marker.value), min, max)}%`,
        };

        const activeClass = isActive(marker.value)
          ? "bg-primary-foreground/80"
          : "bg-muted-foreground/40";

        return interactive ? (
          <button
            key={marker.value}
            type="button"
            tabIndex={-1}
            aria-label={`Jump to ${marker.label ?? marker.value}`}
            data-slot="slider-marker"
            className={cn(
              dot,
              cross,
              "cursor-pointer hover:scale-150 before:absolute before:left-1/2 before:top-1/2 before:size-6 before:-translate-x-1/2 before:-translate-y-1/2 motion-reduce:transition-none",
              activeClass,
            )}
            style={style}
            onClick={(event) => {
              event.stopPropagation();
              onJump?.(marker.value);
            }}
          />
        ) : (
          <span
            key={marker.value}
            aria-hidden="true"
            className={cn(dot, cross, activeClass)}
            style={style}
          />
        );
      })}
    </>
  );
}

/* Marker labels are horizontal-only: a vertical label column beside the track
 * is a known gap, not silently broken output. */
function SliderMarkerLabels({
  markers,
  min,
  max,
  vertical,
  flipValue,
  isActive,
  onJump,
  interactive,
}: {
  markers: SliderMarker[];
  min: number;
  max: number;
  vertical?: boolean;
  flipValue: (value: number) => number;
  isActive: (value: number) => boolean;
  onJump?: (value: number) => void;
  interactive?: boolean;
}) {
  if (vertical) return null;
  const labeled = markers.filter((marker) => marker.label != null);

  if (labeled.length === 0) return null;

  const item =
    // kira-kit-ignore arbitrary-values: sub-12px micro type is a documented exception
    "absolute -translate-x-1/2 text-[10px] transition-colors duration-150";

  return (
    <div data-slot="slider-marker-labels" className="relative mt-1 h-6 w-full">
      {labeled.map((marker) => {
        const style = {
          left: `${toPercent(flipValue(marker.value), min, max)}%`,
        };

        const activeClass = isActive(marker.value)
          ? "font-semibold text-primary"
          : "text-muted-foreground";

        return interactive ? (
          <button
            key={marker.value}
            type="button"
            tabIndex={-1}
            data-slot="slider-marker-label"
            className={cn(
              item,
              "min-h-6 min-w-6 cursor-pointer hover:text-primary motion-reduce:transition-none",
              activeClass,
            )}
            style={style}
            onClick={() => onJump?.(marker.value)}
          >
            {marker.label}
          </button>
        ) : (
          <span
            key={marker.value}
            aria-hidden="true"
            className={cn(item, activeClass)}
            style={style}
          >
            {marker.label}
          </span>
        );
      })}
    </div>
  );
}

function SliderTrackArea({
  markersToRender,
  min,
  max,
  vertical,
  flipValue,
  isActive,
  onJump,
  interactive,
  stepped,
  children,
}: {
  markersToRender: SliderMarker[];
  min: number;
  max: number;
  vertical: boolean;
  flipValue: (value: number) => number;
  isActive: (value: number) => boolean;
  onJump?: (value: number) => void;
  interactive?: boolean;
  stepped?: boolean;
  children: React.ReactNode;
}) {
  return (
    <SliderPrimitive.Control
      data-slot="slider-control"
      className={
        vertical
          ? "relative flex h-40 w-6 touch-none select-none flex-col items-center justify-center"
          : "relative flex w-full grow touch-none select-none items-center py-3"
      }
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className={
          vertical
            ? "relative h-full w-(--kira-track-w) rounded-full bg-muted select-none"
            : "relative h-(--kira-track-w) w-full rounded-full bg-muted select-none"
        }
      >
        <SliderDots
          markers={markersToRender}
          min={min}
          max={max}
          vertical={vertical}
          flipValue={flipValue}
          isActive={isActive}
          onJump={onJump}
          interactive={interactive}
        />
        <SliderPrimitive.Indicator
          data-slot="slider-range"
          className={cn(
            "absolute h-full rounded-full select-none",
            "transition-[width,height,bottom,inset-inline-start] duration-150 ease-out",
            { "[[data-dragging]>&]:transition-none": !stepped },
            "motion-reduce:transition-none",
          )}
        />
        {children}
      </SliderPrimitive.Track>
    </SliderPrimitive.Control>
  );
}

function SliderThumb({
  index,
  thumbRef,
  error,
  stepped,
  descriptionId,
  getAriaLabel,
  getAriaValueText,
  thumbIcon,
  thumbLabel,
  tooltipMode,
  tooltipPosition,
  vertical,
  bubble,
}: {
  index: number;
  thumbRef: React.RefObject<HTMLDivElement | null>;
  error?: string;
  stepped: boolean;
  descriptionId?: string;
  getAriaLabel?: (index: number) => string;
  getAriaValueText: (formattedValue: string, value: number) => string;
  thumbIcon?: React.ReactNode;
  thumbLabel?: string;
  tooltipMode: TooltipMode;
  tooltipPosition: TooltipPosition;
  vertical: boolean;
  bubble: React.ReactNode;
}) {
  return (
    <SliderPrimitive.Thumb
      ref={thumbRef}
      data-slot="slider-thumb"
      index={index}
      className={thumbClasses(error, stepped)}
      aria-describedby={descriptionId}
      getAriaLabel={getAriaLabel}
      getAriaValueText={getAriaValueText}
    >
      <ThumbDecor icon={thumbIcon} text={thumbLabel} />
      <ThumbBubble
        mode={tooltipMode}
        position={tooltipPosition}
        vertical={vertical}
      >
        {bubble}
      </ThumbBubble>
    </SliderPrimitive.Thumb>
  );
}

/* Shared change/commit wiring: uncontrolled mirror, readOnly pin. */
function useValueCallbacks<T>({
  readOnly,
  externalValue,
  commit,
  onValueChange,
  onValueCommitted,
}: {
  readOnly?: boolean;
  externalValue?: T;
  commit: (next: T) => void;
  onValueChange?: (value: T) => void;
  onValueCommitted?: (value: T) => void;
}) {
  const handleChange = React.useCallback(
    (nextValue: T) => {
      if (readOnly) return; // readOnly pins the value; the prop snaps it back

      if (externalValue === undefined) commit(nextValue);
      onValueChange?.(nextValue);
    },
    [readOnly, externalValue, commit, onValueChange],
  );

  const handleCommitted = React.useCallback(
    (nextValue: T) => {
      if (readOnly) return;
      onValueCommitted?.(nextValue);
    },
    [readOnly, onValueCommitted],
  );

  return { handleChange, handleCommitted };
}

function useSliderMarkerModel(
  markers: SliderMarker[] | undefined,
  stepOptions: number[] | undefined,
  {
    showStepMarkers,
    min,
    max,
    step,
  }: {
    showStepMarkers: boolean;
    min: number;
    max: number;
    step: number;
  },
) {
  const markersToRender = React.useMemo(
    () => buildMarkers(markers, showStepMarkers, stepOptions, min, max, step),
    [markers, showStepMarkers, stepOptions, min, max, step],
  );

  return {
    markersToRender,
    stepped: isStepped(markersToRender, step, min, max),
  };
}

function useSliderActions({
  readOnly,
  stepOptions,
  flipValue,
  current,
  handleChange,
  handleCommitted,
  disabled,
}: {
  readOnly: boolean;
  stepOptions: SliderProps["stepOptions"];
  flipValue: (v: number) => number;
  current: number;
  handleChange: (nextValue: number) => void;
  handleCommitted: (nextValue: number) => void;
  disabled: SliderProps["disabled"];
}) {
  const latest = React.useRef<number | null>(null);

  const handleChangeWrapped = React.useCallback(
    (
      next: number | readonly number[],
      details: SliderPrimitive.Root.ChangeEventDetails,
    ) => {
      if (readOnly) {
        details.cancel();

        return;
      }

      const key = "key" in details.event ? details.event.key : null;

      const adjacent =
        details.reason === "keyboard" && key !== "Home" && key !== "End";

      const snapped = snapToStepOption(
        stepOptions,
        flipValue(firstValue(next)),
        adjacent ? current : undefined,
      );

      if (close(snapped, current)) {
        details.cancel();

        return;
      }

      latest.current = snapped;
      handleChange(snapped);
    },
    [handleChange, stepOptions, flipValue, current, readOnly],
  );

  const handleCommittedWrapped = React.useCallback(() => {
    if (latest.current == null) return;
    const committed = latest.current;
    latest.current = null;
    handleCommitted(committed);
  }, [handleCommitted]);

  const onJump = React.useCallback(
    (markerValue: number) => {
      if (disabled || readOnly) return;
      const snapped = snapToStepOption(stepOptions, markerValue);

      if (close(snapped, current)) return;
      handleChange(snapped);
      handleCommitted(snapped);
    },
    [disabled, readOnly, stepOptions, handleChange, handleCommitted, current],
  );

  return { handleChangeWrapped, handleCommittedWrapped, onJump };
}

type ResolvedSliderProps = ReturnType<
  typeof resolveComponentDefaults<SliderProps, typeof SLIDER_DEFAULTS>
>;

function useSingleSliderControl({
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  description,
  error,
  markers,
  showStepMarkers,
  stepOptions: stepOptionsInput,
  min,
  max,
  step,
  inverted,
  readOnly,
  disabled,
}: ResolvedSliderProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const thumbRef = React.useRef<HTMLDivElement>(null);
  const autoId = React.useId();

  const descriptionId =
    description || error ? `${autoId}-description` : undefined;

  const stepOptions = validSliderOptions(stepOptionsInput, min, max);

  const current = snapToStepOption(
    stepOptions,
    clampValue(value ?? internal, min, max),
  );

  // The same involution maps external values to Base UI values and back.
  const flipValue = React.useCallback(
    (v: number) => (inverted ? min + max - v : v),
    [inverted, min, max],
  );

  const markerModel = useSliderMarkerModel(markers, stepOptions, {
    showStepMarkers,
    min,
    max,
    step,
  });

  const callbacks = useValueCallbacks({
    readOnly,
    externalValue: value,
    commit: setInternal,
    onValueChange,
    onValueCommitted,
  });

  const actions = useSliderActions({
    readOnly,
    stepOptions,
    flipValue,
    current,
    ...callbacks,
    disabled,
  });

  return {
    ...markerModel,
    ...actions,
    current,
    flipValue,
    thumbRef,
    descriptionId,
    interactive: !readOnly && !disabled,
  };
}

export interface SliderProps
  extends
    Omit<
      SliderPrimitive.Root.Props,
      "value" | "defaultValue" | "onValueChange" | "onValueCommitted"
    >,
    VariantProps<typeof sliderVariants> {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  onValueCommitted?: (value: number) => void;
  showValue?: boolean;
  label?: string;
  description?: string;
  error?: string;
  required?: boolean;
  readOnly?: boolean;
  tooltipMode?: TooltipMode;
  tooltipPosition?: TooltipPosition;
  renderTooltip?: (value: number) => React.ReactNode;
  markers?: SliderMarker[];
  showStepMarkers?: boolean;
  /** Discrete allowed values — the live value snaps to the nearest option and dots render automatically. */
  stepOptions?: number[];
  thumbLabel?: string;
  thumbIcon?: React.ReactNode;
  formatValue?: (value: number) => string;
  getValueText?: (value: number) => string;
  /** Flip the scale: min renders at the end edge (visually right in LTR). */
  inverted?: boolean;
}

type CommonResolvedSliderProps = ReturnType<
  typeof resolveComponentDefaults<
    Omit<
      SliderProps,
      | "value"
      | "defaultValue"
      | "onValueChange"
      | "onValueCommitted"
      | "renderTooltip"
      | "thumbLabel"
      | "thumbIcon"
      | "getValueText"
    >,
    typeof COMMON_SLIDER_DEFAULTS
  >
>;

type SliderShellProps = {
  slot: "slider" | "range-slider";
  resolved: CommonResolvedSliderProps;
  rootProps: Omit<
    SliderPrimitive.Root.Props,
    | "value"
    | "defaultValue"
    | "onValueChange"
    | "onValueCommitted"
    | "className"
    | "min"
    | "max"
    | "step"
    | "disabled"
    | "orientation"
  >;
  value: number | [number, number];
  thumbCollisionBehavior?: SliderPrimitive.Root.Props["thumbCollisionBehavior"];
  onValueChange: SliderPrimitive.Root.Props["onValueChange"];
  onValueCommitted: SliderPrimitive.Root.Props["onValueCommitted"];
  descriptionId?: string;
  markersToRender: SliderMarker[];
  stepped: boolean;
  flipValue: (value: number) => number;
  isDotActive: (value: number) => boolean;
  isLabelActive: (value: number) => boolean;
  onJump?: (value: number) => void;
  interactive?: boolean;
  valueNode?: React.ReactNode;
  children: React.ReactNode;
};

function SliderShell({
  slot,
  resolved,
  rootProps,
  value,
  thumbCollisionBehavior,
  onValueChange,
  onValueCommitted,
  descriptionId,
  markersToRender,
  stepped,
  flipValue,
  isDotActive,
  isLabelActive,
  onJump,
  interactive,
  valueNode,
  children,
}: SliderShellProps) {
  const vertical = resolved.orientation === "vertical";

  return (
    <SliderPrimitive.Root
      className={rootClassName(resolved)}
      data-slot={slot}
      data-readonly={resolved.readOnly || undefined}
      thumbCollisionBehavior={thumbCollisionBehavior}
      value={value}
      onValueChange={onValueChange}
      onValueCommitted={onValueCommitted}
      disabled={resolved.disabled}
      min={resolved.min}
      max={resolved.max}
      step={resolved.step}
      orientation={resolved.orientation}
      {...rootProps}
    >
      <SliderHeader
        label={resolved.label}
        description={resolved.description}
        error={resolved.error}
        required={resolved.required}
        descriptionId={descriptionId}
      />
      <SliderTrackArea
        markersToRender={markersToRender}
        min={resolved.min}
        max={resolved.max}
        vertical={vertical}
        flipValue={flipValue}
        isActive={isDotActive}
        onJump={onJump}
        interactive={interactive}
        stepped={stepped}
      >
        {children}
      </SliderTrackArea>
      <SliderMarkerLabels
        markers={markersToRender}
        min={resolved.min}
        max={resolved.max}
        vertical={vertical}
        flipValue={flipValue}
        isActive={isLabelActive}
        onJump={onJump}
        interactive={interactive}
      />
      {valueNode}
    </SliderPrimitive.Root>
  );
}

function Slider(input: SliderProps) {
  const resolved = resolveComponentDefaults(input, SLIDER_DEFAULTS);
  const rootProps = omitComponentProps(resolved, SLIDER_OMIT_KEYS);
  const control = useSingleSliderControl(resolved);
  const vertical = resolved.orientation === "vertical";
  const { current, flipValue } = control;

  return (
    <SliderShell
      slot="slider"
      resolved={resolved}
      rootProps={rootProps}
      value={flipValue(current)}
      onValueChange={control.handleChangeWrapped}
      onValueCommitted={control.handleCommittedWrapped}
      descriptionId={control.descriptionId}
      markersToRender={control.markersToRender}
      stepped={control.stepped}
      flipValue={flipValue}
      isDotActive={(v) => v <= current + EPS}
      isLabelActive={(v) => close(current, v)}
      onJump={control.onJump}
      interactive={control.interactive}
      valueNode={
        resolved.showValue && (
          <SliderPrimitive.Value
            data-slot="slider-value"
            className="mt-2 text-sm font-medium tabular-nums text-muted-foreground"
          >
            {(_, values) => resolved.formatValue(flipValue(firstValue(values)))}
          </SliderPrimitive.Value>
        )
      }
    >
      <SliderThumb
        index={0}
        thumbRef={control.thumbRef}
        error={resolved.error}
        stepped={control.stepped}
        descriptionId={control.descriptionId}
        getAriaValueText={(_, v) => resolved.getValueText(flipValue(v))}
        thumbIcon={resolved.thumbIcon}
        thumbLabel={resolved.thumbLabel}
        tooltipMode={resolved.tooltipMode}
        tooltipPosition={resolved.tooltipPosition}
        vertical={vertical}
        bubble={
          resolved.renderTooltip
            ? resolved.renderTooltip(current)
            : resolved.formatValue(current)
        }
      />
    </SliderShell>
  );
}

type RangeSliderActions = {
  readOnly: boolean;
  stepOptions: number[] | undefined;
  current: [number, number];
  inverted: boolean;
  flipTuple: (tuple: [number, number]) => [number, number];
  handleChange: (tuple: [number, number]) => void;
  handleCommitted: (tuple: [number, number]) => void;
};

function snapRangeSliderChange(
  next: number | readonly number[],
  details: SliderPrimitive.Root.ChangeEventDetails,
  { flipTuple, stepOptions, current, inverted }: RangeSliderActions,
): [number, number] {
  const raw = flipTuple(toTuple(next));
  const key = "key" in details.event ? details.event.key : null;

  const adjacent =
    details.reason === "keyboard" && key !== "Home" && key !== "End";

  const active = inverted
    ? 1 - details.activeThumbIndex
    : details.activeThumbIndex;

  const snapped: [number, number] = [
    snapToStepOption(stepOptions, raw[0]),
    snapToStepOption(stepOptions, raw[1]),
  ];

  if (adjacent && (active === 0 || active === 1)) {
    snapped[active] = snapToStepOption(
      stepOptions,
      raw[active],
      current[active],
    );
    snapped[active] =
      active === 0
        ? Math.min(snapped[active], current[1])
        : Math.max(snapped[active], current[0]);
  }

  return snapped;
}

function useRangeSliderActions(options: RangeSliderActions) {
  const { readOnly, current, handleChange, handleCommitted } = options;
  const latest = React.useRef<[number, number] | null>(null);

  const handleChangeWrapped = (
    next: number | readonly number[],
    details: SliderPrimitive.Root.ChangeEventDetails,
  ) => {
    if (readOnly) {
      details.cancel();

      return;
    }

    const snapped = snapRangeSliderChange(next, details, options);

    if (close(snapped[0], current[0]) && close(snapped[1], current[1])) {
      details.cancel();

      return;
    }

    latest.current = snapped;
    handleChange(snapped);
  };

  const handleCommittedWrapped = React.useCallback(() => {
    if (latest.current == null) return;
    const committed = latest.current;
    latest.current = null;
    handleCommitted(committed);
  }, [handleCommitted]);

  return { handleChangeWrapped, handleCommittedWrapped };
}

type ResolvedRangeSliderProps = ReturnType<
  typeof resolveComponentDefaults<
    RangeSliderProps,
    typeof RANGE_SLIDER_DEFAULTS
  >
>;

function useRangeSliderControl({
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  description,
  error,
  markers,
  showStepMarkers,
  stepOptions: stepOptionsInput,
  min,
  max,
  step,
  inverted,
  readOnly,
}: ResolvedRangeSliderProps) {
  const [internal, setInternal] =
    React.useState<[number, number]>(defaultValue);

  const firstThumb = React.useRef<HTMLDivElement>(null);
  const secondThumb = React.useRef<HTMLDivElement>(null);

  const thumbRefs = React.useMemo(() => [firstThumb, secondThumb] as const, []);

  const autoId = React.useId();

  const descriptionId =
    description || error ? `${autoId}-description` : undefined;

  const stepOptions = validSliderOptions(stepOptionsInput, min, max);

  const current = normalizeRangeValues(
    value ?? internal,
    stepOptions,
    min,
    max,
  );

  const flipValue = React.useCallback(
    (v: number) => (inverted ? min + max - v : v),
    [inverted, min, max],
  );

  // Inverted thumb order is the reverse of the sorted public pair.
  const flipTuple = React.useCallback(
    (tuple: [number, number]): [number, number] =>
      inverted ? [flipValue(tuple[1]), flipValue(tuple[0])] : tuple,
    [inverted, flipValue],
  );

  const markerModel = useSliderMarkerModel(markers, stepOptions, {
    showStepMarkers,
    min,
    max,
    step,
  });

  const callbacks = useValueCallbacks({
    readOnly,
    externalValue: value,
    commit: setInternal,
    onValueChange,
    onValueCommitted,
  });

  const actions = useRangeSliderActions({
    readOnly,
    stepOptions,
    current,
    inverted,
    flipTuple,
    ...callbacks,
  });

  const inRange = (v: number) => v >= current[0] - EPS && v <= current[1] + EPS;

  return {
    ...markerModel,
    ...actions,
    current,
    flipValue,
    flipTuple,
    thumbRefs,
    descriptionId,
    inRange,
  };
}

export interface RangeSliderProps
  extends
    Omit<
      SliderPrimitive.Root.Props,
      "value" | "defaultValue" | "onValueChange" | "onValueCommitted"
    >,
    VariantProps<typeof sliderVariants> {
  value?: [number, number];
  defaultValue?: [number, number];
  onValueChange?: (value: [number, number]) => void;
  onValueCommitted?: (value: [number, number]) => void;
  showValue?: boolean;
  label?: string;
  description?: string;
  error?: string;
  required?: boolean;
  readOnly?: boolean;
  tooltipMode?: TooltipMode;
  tooltipPosition?: TooltipPosition;
  markers?: SliderMarker[];
  showStepMarkers?: boolean;
  /** Discrete allowed values — both thumbs snap to the nearest option. */
  stepOptions?: number[];
  thumbLabels?: [string, string];
  thumbIcons?: [React.ReactNode, React.ReactNode];
  formatValue?: (value: number) => string;
  /** Flip the scale: min renders at the end edge (visually right in LTR). */
  inverted?: boolean;
}

function RangeSlider(input: RangeSliderProps) {
  const resolved = resolveComponentDefaults(input, RANGE_SLIDER_DEFAULTS);
  const rootProps = omitComponentProps(resolved, RANGE_SLIDER_OMIT_KEYS);
  const control = useRangeSliderControl(resolved);
  const vertical = resolved.orientation === "vertical";
  const { current, flipValue, flipTuple } = control;

  const bubbles: [string, string] = resolved.inverted
    ? [resolved.formatValue(current[1]), resolved.formatValue(current[0])]
    : [resolved.formatValue(current[0]), resolved.formatValue(current[1])];

  return (
    <SliderShell
      slot="range-slider"
      resolved={resolved}
      rootProps={rootProps}
      value={flipTuple(current)}
      thumbCollisionBehavior="none"
      onValueChange={control.handleChangeWrapped}
      onValueCommitted={control.handleCommittedWrapped}
      descriptionId={control.descriptionId}
      markersToRender={control.markersToRender}
      stepped={control.stepped}
      flipValue={flipValue}
      isDotActive={control.inRange}
      isLabelActive={control.inRange}
      valueNode={
        resolved.showValue && (
          <SliderPrimitive.Value
            data-slot="slider-value"
            className="mt-2 flex w-full justify-between text-sm font-medium tabular-nums text-muted-foreground"
          >
            {(_, values) => {
              const real = flipTuple(toTuple(values));

              return (
                <>
                  <span>{resolved.formatValue(real[0])}</span>
                  <span>{resolved.formatValue(real[1])}</span>
                </>
              );
            }}
          </SliderPrimitive.Value>
        )
      }
    >
      {([0, 1] as const).map((index) => (
        <SliderThumb
          key={index}
          index={index}
          thumbRef={control.thumbRefs[index]}
          error={resolved.error}
          stepped={control.stepped}
          descriptionId={control.descriptionId}
          getAriaLabel={(i) =>
            rangeThumbAriaLabel(
              resolved.label,
              resolved.thumbLabels,
              i,
              resolved.inverted,
            )
          }
          getAriaValueText={(_, v) => resolved.formatValue(flipValue(v))}
          thumbIcon={resolved.thumbIcons?.[index]}
          thumbLabel={resolved.thumbLabels?.[index]}
          tooltipMode={resolved.tooltipMode}
          tooltipPosition={resolved.tooltipPosition}
          vertical={vertical}
          bubble={bubbles[index]}
        />
      ))}
    </SliderShell>
  );
}

/* Focus proxy for a disabled slider (Base UI's documented pattern for
 * tooltips on disabled controls): the span is hit-tested where the disabled
 * control is not, and Tab reaches it so keyboard users can read the reason. */
function SliderDisabledReason({
  reason,
  children,
}: {
  reason: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            data-slot="slider-reason-anchor"
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Base UI disabled-control tooltips require a focusable span proxy so keyboard users can read the reason.
            tabIndex={0}
            aria-disabled
            aria-label={reason}
            className="block w-full cursor-not-allowed outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{reason}</TooltipContent>
    </Tooltip>
  );
}

export interface KiraSliderProps extends SliderProps {
  /** Explanation shown in a keyboard-reachable tooltip when `disabled` is set. */
  disabledReason?: string;
}

/* Kira mega: single slider + disabledReason tooltip (§3.5). */
function KiraSlider({ disabled, disabledReason, ...props }: KiraSliderProps) {
  if (disabled && disabledReason) {
    return (
      <SliderDisabledReason reason={disabledReason}>
        <Slider disabled={disabled} {...props} />
      </SliderDisabledReason>
    );
  }

  return <Slider disabled={disabled} {...props} />;
}

export interface KiraRangeSliderProps extends RangeSliderProps {
  /** From/To number fields under the track (§3.5). */
  showInputs?: boolean;
  /** Explanation shown in a keyboard-reachable tooltip when `disabled` is set. */
  disabledReason?: string;
}

type KiraRangeSliderInputsProps = {
  label?: string;
  disabled?: boolean;
  readOnly: boolean;
  stepOptions: number[] | undefined;
  min: number;
  max: number;
  step: number;
  current: [number, number];
  setRange: (next: [number, number]) => void;
  onValueCommitted?: (next: [number, number]) => void;
};

function KiraRangeSliderInputs({
  label,
  disabled,
  readOnly,
  stepOptions,
  min,
  max,
  step,
  current,
  setRange,
  onValueCommitted,
}: KiraRangeSliderInputsProps) {
  return (
    <div
      data-slot="kira-range-slider-inputs"
      className="mt-2 flex w-full items-center justify-between gap-2"
    >
      {([0, 1] as const).map((index) => {
        const boundary = index === 0 ? "From" : "To";

        const ariaLabel = label
          ? `${label} ${boundary.toLowerCase()}`
          : boundary;

        const update = (v: number) => {
          if (disabled || readOnly) return;

          const snapped = snapToStepOption(
            stepOptions,
            clampValue(v, min, max),
          );

          const next: [number, number] =
            index === 0
              ? [Math.max(min, Math.min(current[1], snapped)), current[1]]
              : [current[0], Math.min(max, Math.max(current[0], snapped))];

          if (close(next[0], current[0]) && close(next[1], current[1])) return;
          setRange(next);
          onValueCommitted?.(next);
        };

        return (
          <label
            key={index}
            data-slot="kira-range-slider-input-label"
            className="min-w-0 flex-1 space-y-1 text-xs text-muted-foreground"
          >
            {boundary}
            <NumericInput
              value={current[index]}
              min={index === 0 ? min : current[0]}
              max={index === 0 ? current[1] : max}
              step={step}
              size="sm"
              disabled={disabled}
              readOnly={readOnly}
              showButtons={!readOnly && !stepOptions?.length}
              aria-label={ariaLabel}
              onKeyDown={(event) => {
                if (!stepOptions?.length || disabled || readOnly) return;

                if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                  event.preventDefault();
                  update(
                    snapToStepOption(
                      stepOptions,
                      current[index] + (event.key === "ArrowUp" ? 1 : -1),
                      current[index],
                    ),
                  );
                }
              }}
              onValueChange={(v) => {
                if (v != null) update(v);
              }}
            />
          </label>
        );
      })}
    </div>
  );
}

/* Kira mega: range slider + From/To NumberField inputs (§3.5). */
function KiraRangeSlider(input: KiraRangeSliderProps) {
  const {
    showInputs,
    disabled,
    disabledReason,
    value,
    defaultValue,
    onValueChange,
    onValueCommitted,
    readOnly,
    stepOptions: stepOptionsInput,
    min,
    max,
    step,
    formatValue,
    label,
    ...props
  } = resolveComponentDefaults(input, KIRA_RANGE_DEFAULTS);

  const [internal, setInternal] = React.useState<[number, number]>(
    defaultValue ?? [25, 75],
  );

  const stepOptions = validSliderOptions(stepOptionsInput, min, max);

  const current = normalizeRangeValues(
    value ?? internal,
    stepOptions,
    min,
    max,
  );

  const setRange = React.useCallback(
    (next: [number, number]) => {
      if (disabled || readOnly) return;

      if (value === undefined) setInternal(next);
      onValueChange?.(next);
    },
    [value, onValueChange, disabled, readOnly, setInternal],
  );

  const slider = (
    <RangeSlider
      value={current}
      onValueChange={setRange}
      onValueCommitted={onValueCommitted}
      readOnly={readOnly}
      stepOptions={stepOptions}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      formatValue={formatValue}
      label={label}
      {...props}
    />
  );

  return (
    <div data-slot="kira-range-slider" className="w-full">
      {disabled && disabledReason ? (
        <SliderDisabledReason reason={disabledReason}>
          {slider}
        </SliderDisabledReason>
      ) : (
        slider
      )}
      {showInputs && (
        <KiraRangeSliderInputs
          label={label}
          disabled={disabled}
          readOnly={readOnly}
          stepOptions={stepOptions}
          min={min}
          max={max}
          step={step}
          current={current}
          setRange={setRange}
          onValueCommitted={onValueCommitted}
        />
      )}
    </div>
  );
}

export { Slider, RangeSlider, KiraSlider, KiraRangeSlider, sliderVariants };
