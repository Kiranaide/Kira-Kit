"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  IconStar,
  IconStarFilled,
  IconStarHalfFilled,
} from "@tabler/icons-react";
import { cn } from "cn";

// kira-kit-ignore spacing-scale: star rating is a dense non-control glyph row
const ratingVariants = cva("inline-flex items-center gap-0.5", {
  variants: {
    size: {
      sm: "[&_svg]:h-4 [&_svg]:w-4",
      default: "[&_svg]:h-5 [&_svg]:w-5",
      lg: "[&_svg]:h-6 [&_svg]:w-6",
      xl: "[&_svg]:h-8 [&_svg]:w-8",
    },
  },
  defaultVariants: {
    size: "default",
  },
});

const ratingItemVariants = cva(
  "transition-[color,box-shadow,opacity,transform] duration-150 motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm",
  {
    variants: {
      color: {
        default: "text-primary",
        yellow: "text-yellow-500",
        orange: "text-orange-500",
        red: "text-red-500",
        pink: "text-pink-500",
      },
      disabled: {
        true: "cursor-default opacity-60",
        false: "",
      },
      readOnly: {
        true: "cursor-default",
        false: "",
      },
    },
    defaultVariants: {
      color: "yellow",
      disabled: false,
      readOnly: false,
    },
  },
);

interface RatingProps
  extends
    Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">,
    VariantProps<typeof ratingVariants> {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  max?: number;
  allowHalf?: boolean;
  allowClear?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  color?: "default" | "yellow" | "orange" | "red" | "pink";
  showValue?: boolean;
  filledIcon?: React.ReactNode;
  emptyIcon?: React.ReactNode;
  halfIcon?: React.ReactNode;
  tooltipFormatter?: (value: number) => string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

function ratingDigits(allowHalf?: boolean) {
  return allowHalf ? 1 : 0;
}

function ratingTabIndex(
  disabled?: boolean,
  readOnly?: boolean,
  index = 0,
  activeIndex = 0,
) {
  if (disabled || readOnly) return -1;

  return index === activeIndex ? 0 : -1;
}

function isRtlElement(el: EventTarget | null): boolean {
  return el instanceof Element && getComputedStyle(el).direction === "rtl";
}

function ratingActiveIndex(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;

  return Math.min(max - 1, Math.ceil(value) - 1);
}

function normalizeHorizontalKey(key: string, isRtl: boolean): string {
  if (!isRtl) return key;

  if (key === "ArrowRight") return "ArrowLeft";

  if (key === "ArrowLeft") return "ArrowRight";

  return key;
}

function ratingKeyboardValue(
  key: string,
  value: number,
  max: number,
  allowHalf: boolean,
  isRtl = false,
) {
  const step = allowHalf ? 0.5 : 1;

  switch (normalizeHorizontalKey(key, isRtl)) {
    case "ArrowRight":
    case "ArrowUp":
      return Math.min(max, value + step);
    case "ArrowLeft":
    case "ArrowDown":
      return Math.max(0, value - step);
    case "Home":
      return 0;
    case "End":
      return max;
    default:
      return undefined;
  }
}

function pointerStarValue(
  index: number,
  e: React.MouseEvent<HTMLButtonElement>,
  allowHalf: boolean,
) {
  // Keyboard activation (Enter/Space) fires click with detail === 0 and clientX === 0.
  if (!allowHalf || e.detail === 0) return index + 1;

  const rect = e.currentTarget.getBoundingClientRect();
  const isRtl = getComputedStyle(e.currentTarget).direction === "rtl";
  const offset = e.clientX - rect.left;
  const isFirstHalf = isRtl ? offset > rect.width / 2 : offset < rect.width / 2;

  return isFirstHalf ? index + 0.5 : index + 1;
}

function ratingStarIcon(
  index: number,
  displayValue: number,
  {
    allowHalf,
    filledIcon,
    halfIcon,
    emptyIcon,
  }: Pick<RatingProps, "allowHalf" | "filledIcon" | "halfIcon" | "emptyIcon">,
) {
  const fillAmount = displayValue - index;

  if (fillAmount >= 1) return filledIcon || <IconStarFilled />;

  if (fillAmount >= 0.5 && allowHalf) return halfIcon || <IconStarHalfFilled />;

  return emptyIcon || <IconStar />;
}

interface RatingStarItemProps {
  index: number;
  activeIndex: number;
  max: number;
  currentValue: number;
  displayValue: number;
  allowHalf: boolean;
  disabled: boolean;
  readOnly: boolean;
  color: "default" | "yellow" | "orange" | "red" | "pink";
  filledIcon?: React.ReactNode;
  halfIcon?: React.ReactNode;
  emptyIcon?: React.ReactNode;
  tooltip: string;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onCommit: (value: number) => void;
  onHover: (value: number | null) => void;
}

function RatingStarItem({
  index,
  activeIndex,
  max,
  currentValue,
  displayValue,
  allowHalf,
  disabled,
  readOnly,
  color,
  filledIcon,
  halfIcon,
  emptyIcon,
  tooltip,
  buttonRef,
  onCommit,
  onHover,
}: RatingStarItemProps) {
  const starValue = index + 1;
  const isFilled = displayValue >= starValue;

  const isHalfFilled =
    allowHalf && displayValue >= index + 0.5 && displayValue < starValue;

  const starColor = isFilled || isHalfFilled ? color : undefined;

  return (
    <button
      ref={buttonRef}
      type="button"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Pointer-position half ratings use this button as an ARIA radio in the keyboard-managed rating group.
      role="radio"
      aria-checked={currentValue > 0 && Math.ceil(currentValue) === starValue}
      aria-label={`Rate ${starValue} out of ${max}`}
      tabIndex={ratingTabIndex(disabled, readOnly, index, activeIndex)}
      disabled={disabled}
      title={tooltip}
      className={cn(
        ratingItemVariants({ color: starColor, disabled, readOnly }),
        { "text-muted-foreground/40": !isFilled && !isHalfFilled },
        {
          "hover:scale-110 motion-reduce:hover:scale-100":
            !disabled && !readOnly,
        },
      )}
      onClick={(e) => onCommit(pointerStarValue(index, e, allowHalf))}
      onMouseMove={(e) => {
        if (!disabled && !readOnly) {
          onHover(pointerStarValue(index, e, allowHalf));
        }
      }}
      onMouseLeave={() => onHover(null)}
    >
      {ratingStarIcon(index, displayValue, {
        allowHalf,
        filledIcon,
        halfIcon,
        emptyIcon,
      })}
    </button>
  );
}

function useRatingState({
  controlledValue,
  defaultValue,
  max,
  allowHalf,
  allowClear,
  disabled,
  readOnly,
  onChange,
  onKeyDown,
  focusStar,
}: {
  controlledValue: number | undefined;
  defaultValue: number;
  max: number;
  allowHalf: boolean;
  allowClear: boolean;
  disabled: boolean;
  readOnly: boolean;
  onChange?: (value: number) => void;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  focusStar: (index: number) => void;
}) {
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const [hoverValue, setHoverValue] = React.useState<number | null>(null);

  const rawValue = controlledValue ?? internalValue;
  const currentValue = Number.isFinite(rawValue) ? rawValue : 0;
  const displayValue = hoverValue ?? currentValue;

  const commitValue = (nextValue: number) => {
    if (disabled || readOnly) return;

    const finalValue = allowClear && nextValue === currentValue ? 0 : nextValue;

    if (controlledValue === undefined) setInternalValue(finalValue);
    onChange?.(finalValue);
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLDivElement> = (e) => {
    onKeyDown?.(e);

    if (e.defaultPrevented || disabled || readOnly) return;

    const next = ratingKeyboardValue(
      e.key,
      currentValue,
      max,
      allowHalf,
      isRtlElement(e.currentTarget),
    );

    if (next === undefined) return;
    e.preventDefault();
    setHoverValue(null);

    if (controlledValue === undefined) setInternalValue(next);
    onChange?.(next);

    if (max > 0) focusStar(ratingActiveIndex(next, max));
  };

  return {
    currentValue,
    displayValue,
    setHoverValue,
    commitValue,
    handleKeyDown,
  };
}

function RatingValueText({
  value,
  allowHalf,
}: {
  value: number;
  allowHalf: boolean;
}) {
  return (
    <span
      className="ml-2 text-sm font-medium tabular-nums text-muted-foreground"
      aria-hidden="true"
    >
      {value.toFixed(ratingDigits(allowHalf))}
    </span>
  );
}

function RatingStarList({
  max,
  activeIndex,
  currentValue,
  displayValue,
  allowHalf,
  disabled,
  readOnly,
  color,
  filledIcon,
  halfIcon,
  emptyIcon,
  tooltipFormatter,
  starRefs,
  onCommit,
  onHover,
}: {
  max: number;
  activeIndex: number;
  currentValue: number;
  displayValue: number;
  allowHalf: boolean;
  disabled: boolean;
  readOnly: boolean;
  color: "default" | "yellow" | "orange" | "red" | "pink";
  filledIcon?: React.ReactNode;
  halfIcon?: React.ReactNode;
  emptyIcon?: React.ReactNode;
  tooltipFormatter?: (value: number) => string;
  starRefs: React.RefObject<(HTMLButtonElement | null)[]>;
  onCommit: (value: number) => void;
  onHover: (value: number | null) => void;
}) {
  return Array.from({ length: max }, (_, index) => (
    <RatingStarItem
      key={index + 1}
      index={index}
      activeIndex={activeIndex}
      max={max}
      currentValue={currentValue}
      displayValue={displayValue}
      allowHalf={allowHalf}
      disabled={disabled}
      readOnly={readOnly}
      color={color}
      filledIcon={filledIcon}
      halfIcon={halfIcon}
      emptyIcon={emptyIcon}
      tooltip={
        tooltipFormatter
          ? tooltipFormatter(index + 1)
          : `${index + 1} of ${max}`
      }
      buttonRef={(el) => {
        starRefs.current[index] = el;
      }}
      onCommit={onCommit}
      onHover={onHover}
    />
  ));
}

// oxlint-disable-next-line complexity -- count is prop-destructure defaults (idiomatic React), not branching
function Rating({
  value: controlledValue,
  defaultValue = 0,
  onChange,
  onKeyDown,
  max = 5,
  allowHalf = false,
  allowClear = true,
  disabled = false,
  readOnly = false,
  size = "default",
  color = "yellow",
  showValue = false,
  filledIcon,
  emptyIcon,
  halfIcon,
  tooltipFormatter,
  className,
  "aria-label": ariaLabel = "Rating",
  "aria-describedby": ariaDescribedBy,
  ref,
  ...props
}: RatingProps & { ref?: React.Ref<HTMLDivElement> }) {
  const safeMax = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 5;
  const starRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  const state = useRatingState({
    controlledValue,
    defaultValue: Number.isFinite(defaultValue) ? defaultValue : 0,
    max: safeMax,
    allowHalf,
    allowClear,
    disabled,
    readOnly,
    onChange,
    onKeyDown,
    focusStar: (index) => starRefs.current[index]?.focus(),
  });

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      aria-disabled={disabled || undefined}
      aria-readonly={readOnly || undefined}
      data-slot="rating"
      data-value={state.currentValue}
      tabIndex={-1}
      onKeyDown={state.handleKeyDown}
      className={cn(ratingVariants({ size }), className)}
      {...props}
    >
      <RatingStarList
        max={safeMax}
        activeIndex={ratingActiveIndex(state.currentValue, safeMax)}
        currentValue={state.currentValue}
        displayValue={state.displayValue}
        allowHalf={allowHalf}
        disabled={disabled}
        readOnly={readOnly}
        color={color}
        filledIcon={filledIcon}
        halfIcon={halfIcon}
        emptyIcon={emptyIcon}
        tooltipFormatter={tooltipFormatter}
        starRefs={starRefs}
        onCommit={state.commitValue}
        onHover={state.setHoverValue}
      />
      {showValue && (
        <RatingValueText value={state.displayValue} allowHalf={allowHalf} />
      )}
    </div>
  );
}

interface RatingDisplayProps extends Omit<
  RatingProps,
  "onChange" | "allowClear" | "allowHalf"
> {
  showFraction?: boolean;
  reviewCount?: number;
}

// oxlint-disable-next-line complexity -- destructures Rating props separately from outer container DOM props
function RatingDisplay({
  value = 0,
  defaultValue,
  max,
  disabled,
  readOnly: _readOnly,
  size,
  color,
  showValue,
  filledIcon,
  emptyIcon,
  halfIcon,
  tooltipFormatter,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  showFraction = true,
  reviewCount,
  className,
  ref,
  ...props
}: RatingDisplayProps & { ref?: React.Ref<HTMLDivElement> }) {
  const safeValue = Number.isFinite(value) ? value : 0;

  return (
    <div
      ref={ref}
      data-slot="rating-display"
      className={cn("inline-flex items-center gap-2", className)}
      {...props}
    >
      <Rating
        value={safeValue}
        defaultValue={defaultValue}
        max={max}
        disabled={disabled}
        readOnly
        allowHalf={showFraction}
        size={size}
        color={color}
        showValue={showValue}
        filledIcon={filledIcon}
        emptyIcon={emptyIcon}
        halfIcon={halfIcon}
        tooltipFormatter={tooltipFormatter}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
      />
      {showFraction && (
        <span className="text-sm font-medium tabular-nums">
          {safeValue.toFixed(1)}
        </span>
      )}
      {reviewCount !== undefined && (
        <span className="text-sm text-muted-foreground tabular-nums">
          ({reviewCount.toLocaleString()})
        </span>
      )}
    </div>
  );
}

export { Rating, RatingDisplay, ratingVariants, ratingItemVariants };

export type { RatingProps, RatingDisplayProps };
