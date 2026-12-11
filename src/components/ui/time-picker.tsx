"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { format, isValid, set } from "date-fns";
import { IconClock, IconMinus, IconPlus, IconX } from "@tabler/icons-react";
import { cn } from "cn";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

/*                                   Trigger                                  */

const timePickerTriggerVariants = cva(
  [
    "relative flex w-full items-center gap-2 rounded-lg border transition-colors",
    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
    "has-[[aria-expanded=true]]:ring-2 has-[[aria-expanded=true]]:ring-ring/60",
    "data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50",
    "data-[invalid=true]:border-destructive data-[invalid=true]:ring-destructive/30",
  ],
  {
    variants: {
      variant: {
        default: "border-input bg-background hover:bg-muted/50",
        outline: "border-2 border-input bg-transparent hover:border-primary/50",
        ghost: "border-transparent bg-transparent hover:bg-muted/50",
      },
      size: {
        // kira-kit-ignore spacing-scale: date/time-picker trigger ladder is a documented non-change (PR follow-up)
        sm: "h-8 px-2.5 text-xs",
        default: "h-10 px-3 text-sm",
        lg: "h-12 px-4 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

/*                                    Types                                   */

type TimeGranularity = "minute" | "second";

/** Panel content: stepper fields, preset cell grid, or both (default). */
type TimePickerVariant = "full" | "stepper" | "grid";

interface TimePickerProps extends Omit<
  VariantProps<typeof timePickerTriggerVariants>,
  "variant"
> {
  /** Time-of-day is taken from the value's hours/minutes/seconds. */
  value?: Date;
  onChange?: (value: Date | undefined) => void;
  /** "second" adds a seconds stepper field. Default "minute". */
  granularity?: TimeGranularity;
  /** Panel content. Default "stepper"; "grid" shows presets + cell grids, "full" stacks both. */
  variant?: TimePickerVariant;
  /** Trigger styling. Default "default". */
  triggerVariant?: VariantProps<typeof timePickerTriggerVariants>["variant"];
  /** Default 1. */
  hourStep?: number;
  /** Default 1; cell grid uses this step too. */
  minuteStep?: number;
  /** Default 1; only used when granularity is "second". */
  secondStep?: number;
  /** Default 24. 12 shows an AM/PM toggle on the right of the fields. */
  hourCycle?: 12 | 24;
  /** Inclusive lower bound, "HH:mm" or "HH:mm:ss". */
  minTime?: string;
  /** Inclusive upper bound, "HH:mm" or "HH:mm:ss". */
  maxTime?: string;
  disabled?: boolean;
  /** Exact "HH:mm"(:ss) matches that can't be picked. */
  disabledTimes?: string[];
  /** Quick-pick times, "HH:mm". Default: ["09:00", "12:30", "17:00", "21:00"]. */
  presets?: string[];
  placeholder?: string;
  /** date-fns pattern. Defaults to "HH:mm" ("HH:mm:ss" for second granularity). */
  displayFormat?: string;
  /** false renders the panel bare, without popover chrome (for embedding). */
  popover?: boolean;
  id?: string;
  required?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
  className?: string;
}

/*                                   Helpers                                  */

// kira-kit-ignore spacing-scale: date/time-picker trigger ladder is a documented non-change (PR follow-up)
const iconSize = { sm: "size-3.5", default: "size-4", lg: "size-5" } as const;

const DEFAULT_PRESETS = ["09:00", "12:30", "17:00", "21:00"];

/** Named contract for hour/minute/second triples shared by parsing, panels and emits. */
interface TimeParts {
  hours: number;
  minutes: number;
  seconds: number;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Parses "HH:mm"(:ss) into TimeParts, or null. */
function parseTimeText(text: string): TimeParts | null {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text.trim());

  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  const seconds = m[3] === undefined ? 0 : Number(m[3]);

  if (hours > 23 || minutes > 59 || seconds > 59) return null;

  return { hours, minutes, seconds };
}

function timeParts(date: Date): TimeParts {
  return {
    hours: date.getHours(),
    minutes: date.getMinutes(),
    seconds: date.getSeconds(),
  };
}

/** Totals a time-of-day to minutes (or seconds when granularity is "second"). */
function timeTotal(p: TimeParts, granularity: TimeGranularity): number {
  return granularity === "second"
    ? p.hours * 3600 + p.minutes * 60 + p.seconds
    : p.hours * 60 + p.minutes;
}

function formatHourForCycle(h: number, hourCycle: 12 | 24) {
  return hourCycle === 12 ? h % 12 || 12 : h;
}

function useTimeConstraints({
  minTime,
  maxTime,
  disabledTimes,
  granularity,
}: {
  minTime: string | undefined;
  maxTime: string | undefined;
  disabledTimes: string[] | undefined;
  granularity: TimeGranularity;
}) {
  const minParts = React.useMemo(
    () => (minTime ? parseTimeText(minTime) : null),
    [minTime],
  );

  const maxParts = React.useMemo(
    () => (maxTime ? parseTimeText(maxTime) : null),
    [maxTime],
  );

  const disabledSet = React.useMemo(() => {
    const set = new Set<number>();

    for (const text of disabledTimes ?? []) {
      const parsed = parseTimeText(text);

      if (parsed) set.add(timeTotal(parsed, granularity));
    }

    return set;
  }, [disabledTimes, granularity]);

  const minTotal = minParts ? timeTotal(minParts, granularity) : null;
  const maxTotal = maxParts ? timeTotal(maxParts, granularity) : null;

  const isAllowed = React.useCallback(
    (candidate: TimeParts) => {
      const total = timeTotal(candidate, granularity);

      if (disabledSet.has(total)) return false;

      if (minTotal !== null && total < minTotal) return false;

      if (maxTotal !== null && total > maxTotal) return false;

      return true;
    },
    [granularity, disabledSet, minTotal, maxTotal],
  );

  return isAllowed;
}

/*                                   Panel                                    */

const fieldLabels = {
  hours: "Hour",
  minutes: "Minute",
  seconds: "Second",
} as const;

type StepperUnit = keyof typeof fieldLabels;

const unitMax: Record<StepperUnit, number> = {
  hours: 23,
  minutes: 59,
  seconds: 59,
};

const stepperButtonClass = cn(
  "flex size-14 items-center justify-center rounded-xl border border-border bg-muted/40",
  "transition-colors hover:bg-muted active:scale-95",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  "disabled:pointer-events-none disabled:opacity-50",
);

function gridOptionClass(active: boolean) {
  return cn(
    "h-10 rounded-md border border-transparent text-xs font-medium tabular-nums transition-colors",
    "hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    "disabled:pointer-events-none disabled:opacity-40",
    { "border-primary/40 bg-primary/10 text-primary": active },
  );
}

interface PanelProps {
  value: Date | undefined;
  emit: (patch: Partial<TimeParts>) => void;
  granularity: TimeGranularity;
  variant: TimePickerVariant;
  hourStep?: number;
  minuteStep?: number;
  secondStep?: number;
  hourCycle?: 12 | 24;
  presets?: string[];
  minParts: TimeParts | null;
  isAllowed: (p: TimeParts) => boolean;
  disabled?: boolean;
}

const ZERO_PARTS: TimeParts = { hours: 0, minutes: 0, seconds: 0 };

function findNearestSecondInMinute(
  hour: number,
  minute: number,
  targetSec: number,
  sStep: number,
  isAllowed: (p: TimeParts) => boolean,
): { parts: TimeParts; dist: number } | null {
  let best: { parts: TimeParts; dist: number } | null = null;

  for (let s = 0; s < 60; s += sStep) {
    const candidate: TimeParts = { hours: hour, minutes: minute, seconds: s };

    if (!isAllowed(candidate)) continue;

    const dist = Math.abs(minute * 60 + s - targetSec);

    if (!best || dist < best.dist) {
      best = { parts: candidate, dist };
    }
  }

  return best;
}

function matchMinuteCandidate(
  hour: number,
  minute: number,
  targetSec: number,
  sStep: number,
  granularity: TimeGranularity,
  isAllowed: (p: TimeParts) => boolean,
): { parts: TimeParts; dist: number } | null {
  if (granularity === "second") {
    return findNearestSecondInMinute(hour, minute, targetSec, sStep, isAllowed);
  }

  const candidate: TimeParts = { hours: hour, minutes: minute, seconds: 0 };

  if (!isAllowed(candidate)) return null;

  return { parts: candidate, dist: Math.abs(minute * 60 - targetSec) };
}

function findNearestAllowedInHour(
  hour: number,
  baseParts: TimeParts,
  minuteStep: number,
  secondStep: number,
  granularity: TimeGranularity,
  isAllowed: (p: TimeParts) => boolean,
): TimeParts | null {
  const direct: TimeParts = { ...baseParts, hours: hour };

  if (isAllowed(direct)) return direct;

  const targetSec = baseParts.minutes * 60 + baseParts.seconds;
  let best: { parts: TimeParts; dist: number } | null = null;

  const mStep = Math.max(1, minuteStep);
  const sStep = Math.max(1, secondStep);

  for (let m = 0; m < 60; m += mStep) {
    const match = matchMinuteCandidate(
      hour,
      m,
      targetSec,
      sStep,
      granularity,
      isAllowed,
    );

    if (match && (!best || match.dist < best.dist)) {
      best = match;
    }
  }

  return best?.parts ?? null;
}

function resolveDefaultBaseParts(
  minParts: TimeParts | null,
  steps: Record<StepperUnit, number>,
  granularity: TimeGranularity,
  isAllowed: (p: TimeParts) => boolean,
): TimeParts {
  if (isAllowed(ZERO_PARTS)) return ZERO_PARTS;

  if (minParts && isAllowed(minParts)) return minParts;

  for (let h = 0; h < 24; h += Math.max(1, steps.hours)) {
    const candidate = findNearestAllowedInHour(
      h,
      minParts ?? ZERO_PARTS,
      steps.minutes,
      steps.seconds,
      granularity,
      isAllowed,
    );

    if (candidate) return candidate;
  }

  return minParts ?? ZERO_PARTS;
}

function bumpHourValue(
  delta: number,
  current: TimeParts,
  steps: Record<StepperUnit, number>,
  granularity: TimeGranularity,
  isAllowed: (p: TimeParts) => boolean,
): TimeParts | null {
  const step = steps.hours;
  const limit = Math.ceil(24 / step) + 1;
  let n = current.hours;

  for (let i = 0; i < limit; i++) {
    n += delta * step;

    if (n < 0) n = 24 - step;

    if (n > unitMax.hours) n = 0;

    const resolved = findNearestAllowedInHour(
      n,
      current,
      steps.minutes,
      steps.seconds,
      granularity,
      isAllowed,
    );

    if (resolved) return resolved;
  }

  return null;
}

function bumpStepperValue(
  unit: StepperUnit,
  delta: number,
  parts: TimeParts | null,
  steps: Record<StepperUnit, number>,
  granularity: TimeGranularity,
  minParts: TimeParts | null,
  isAllowed: (p: TimeParts) => boolean,
): TimeParts | null {
  if (parts === null && !isAllowed(ZERO_PARTS)) {
    const fallback = resolveDefaultBaseParts(
      minParts,
      steps,
      granularity,
      isAllowed,
    );

    if (isAllowed(fallback)) return fallback;
  }

  const current = parts ?? ZERO_PARTS;

  if (unit === "hours") {
    return bumpHourValue(delta, current, steps, granularity, isAllowed);
  }

  const max = unitMax[unit];
  const step = steps[unit];
  const limit = Math.ceil((max + 1) / step) + 1;
  let n = current[unit];

  for (let i = 0; i < limit; i++) {
    n += delta * step;

    if (n < 0 || n > max) return null;

    const candidate: TimeParts = { ...current, [unit]: n };

    if (isAllowed(candidate)) return candidate;
  }

  return null;
}

function parseStepperUnitValue(
  unit: StepperUnit,
  raw: string,
  current: TimeParts,
  hourCycle: 12 | 24,
): number | null {
  const text = raw.trim();

  if (!/^\d{1,2}$/.test(text)) return null;
  const n = Number(text);

  if (unit === "hours" && hourCycle === 12) {
    if (n < 1 || n > 12) return null;

    return (n % 12) + (current.hours >= 12 ? 12 : 0);
  }

  return n <= unitMax[unit] ? n : null;
}

function commitStepperValue(
  unit: StepperUnit,
  raw: string,
  parts: TimeParts | null,
  steps: Record<StepperUnit, number>,
  hourCycle: 12 | 24,
  granularity: TimeGranularity,
  minParts: TimeParts | null,
  isAllowed: (p: TimeParts) => boolean,
): TimeParts | null {
  const current =
    parts ?? resolveDefaultBaseParts(minParts, steps, granularity, isAllowed);

  const n = parseStepperUnitValue(unit, raw, current, hourCycle);

  if (n === null || n % steps[unit] !== 0) return null;

  if (unit === "hours") {
    return findNearestAllowedInHour(
      n,
      current,
      steps.minutes,
      steps.seconds,
      granularity,
      isAllowed,
    );
  }

  const candidate: TimeParts = { ...current, [unit]: n };

  return isAllowed(candidate) ? candidate : null;
}

function handleStepperKeyDown(
  e: React.KeyboardEvent<HTMLInputElement>,
  unit: StepperUnit,
  commit: (unit: StepperUnit, raw: string) => void,
  bump: (unit: StepperUnit, delta: number) => void,
) {
  if (e.key === "Enter") {
    e.preventDefault();
    commit(unit, e.currentTarget.value);
    e.currentTarget.blur();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    bump(unit, 1);
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    bump(unit, -1);
  }
}

function MeridiemToggle({
  parts,
  disabled,
  isAllowed,
  emit,
}: {
  parts: TimeParts | null;
  disabled: boolean | undefined;
  isAllowed: (p: TimeParts) => boolean;
  emit: (patch: Partial<TimeParts>) => void;
}) {
  const current = parts ?? { hours: 0, minutes: 0, seconds: 0 };
  const isAm = current.hours < 12;

  return (
    // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
    <div
      className="flex flex-col items-center gap-1.5"
      style={{
        // Offset past label(20) + gaps(6+6) + plus(56), then pull up by
        // (pairHeight − valueCell) / 2 = (94 − 56) / 2 = 19px to center.
        marginTop: "calc(88px - 19px)",
      }}
    >
      {(["AM", "PM"] as const).map((period) => {
        const active = period === "AM" ? isAm : !isAm;
        const nextHours = (current.hours % 12) + (period === "AM" ? 0 : 12);
        const allowed = isAllowed({ ...current, hours: nextHours });

        return (
          <button
            key={period}
            type="button"
            aria-pressed={active}
            disabled={disabled || !allowed}
            onClick={() => {
              if (allowed) emit({ hours: nextHours });
            }}
            className={cn(
              "size-11 rounded-xl border border-border text-xs font-semibold transition-colors",
              "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              "disabled:pointer-events-none disabled:opacity-50",
              { "border-primary/40 bg-primary/10 text-primary": active },
            )}
          >
            {period}
          </button>
        );
      })}
    </div>
  );
}

function StepperUnitColumn({
  unit,
  inputId,
  value,
  draft,
  disabled,
  onBump,
  onDraftChange,
  onCommit,
}: {
  unit: StepperUnit;
  inputId: string;
  value: string;
  draft: string | undefined;
  disabled: boolean | undefined;
  onBump: (unit: StepperUnit, delta: number) => void;
  onDraftChange: (unit: StepperUnit, raw: string) => void;
  onCommit: (unit: StepperUnit, raw: string) => void;
}) {
  const label = fieldLabels[unit];

  return (
    // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
    <div className="flex flex-col items-center gap-1.5">
      {/* kira-kit-ignore arbitrary-values: sub-12px micro type is a documented exception */}
      <label
        htmlFor={inputId}
        className="flex h-5 items-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground"
      >
        {label}
      </label>
      <button
        type="button"
        aria-label={`Increase ${label.toLowerCase()}`}
        disabled={disabled}
        onClick={() => onBump(unit, 1)}
        className={stepperButtonClass}
      >
        <IconPlus aria-hidden className="size-4" />
      </button>
      <input
        id={inputId}
        type="text"
        inputMode="numeric"
        maxLength={2}
        autoComplete="off"
        disabled={disabled}
        value={value}
        aria-invalid={
          draft !== undefined && !/^\d{1,2}$/.test(draft) ? true : undefined
        }
        onChange={(e) => onDraftChange(unit, e.target.value)}
        onBlur={(e) => onCommit(unit, e.target.value)}
        onKeyDown={(e) => handleStepperKeyDown(e, unit, onCommit, onBump)}
        className={cn(
          "size-14 rounded-xl border border-border bg-background text-center text-xl font-semibold tabular-nums",
          "focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
          "disabled:pointer-events-none disabled:opacity-50",
        )}
      />
      <button
        type="button"
        aria-label={`Decrease ${label.toLowerCase()}`}
        disabled={disabled}
        onClick={() => onBump(unit, -1)}
        className={stepperButtonClass}
      >
        <IconMinus aria-hidden className="size-4" />
      </button>
    </div>
  );
}

function formatStepperDisplay(
  unit: StepperUnit,
  parts: TimeParts | null,
  hourCycle: 12 | 24,
) {
  if (!parts) return "--";

  return pad2(
    unit === "hours" ? formatHourForCycle(parts.hours, hourCycle) : parts[unit],
  );
}

function useStepperModel({
  value,
  emit,
  granularity,
  hourStep = 1,
  minuteStep = 1,
  secondStep = 1,
  hourCycle = 24,
  minParts,
  isAllowed,
}: PanelProps) {
  const parts = value && isValid(value) ? timeParts(value) : null;

  const [drafts, setDrafts] = React.useState<
    Partial<Record<StepperUnit, string>>
  >({});

  const steps: Record<StepperUnit, number> = {
    hours: hourStep,
    minutes: minuteStep,
    seconds: granularity === "second" ? secondStep : 1,
  };

  const units: StepperUnit[] =
    granularity === "second"
      ? ["hours", "minutes", "seconds"]
      : ["hours", "minutes"];

  const bump = (unit: StepperUnit, delta: number) => {
    const next = bumpStepperValue(
      unit,
      delta,
      parts,
      steps,
      granularity,
      minParts,
      isAllowed,
    );

    if (next === null) return;
    setDrafts({});
    emit(next);
  };

  const commit = (unit: StepperUnit, raw: string) => {
    setDrafts((d) => ({ ...d, [unit]: undefined }));

    const next = commitStepperValue(
      unit,
      raw,
      parts,
      steps,
      hourCycle,
      granularity,
      minParts,
      isAllowed,
    );

    if (next !== null) emit(next);
  };

  return { parts, drafts, setDrafts, units, bump, commit };
}

/** Typeable hour/minute(/second) fields with large +/- steppers. */
function StepperFields(props: PanelProps) {
  const { emit, hourCycle = 24, isAllowed, disabled } = props;
  const reactId = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const { parts, drafts, setDrafts, units, bump, commit } =
    useStepperModel(props);

  return (
    <div
      data-slot="time-picker-stepper"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
      role="group"
      aria-label="Time fields"
      className="flex items-start justify-center gap-3 p-3"
    >
      {units.map((unit, i) => (
        <React.Fragment key={unit}>
          {i > 0 && (
            <span
              aria-hidden
              className="flex h-14 items-center text-xl font-semibold text-muted-foreground select-none"
              style={{ marginTop: "88px" }}
            >
              :
            </span>
          )}
          <StepperUnitColumn
            unit={unit}
            inputId={`${reactId}-${unit}`}
            value={drafts[unit] ?? formatStepperDisplay(unit, parts, hourCycle)}
            draft={drafts[unit]}
            disabled={disabled}
            onBump={bump}
            onDraftChange={(u, raw) => setDrafts((d) => ({ ...d, [u]: raw }))}
            onCommit={commit}
          />
        </React.Fragment>
      ))}
      {hourCycle === 12 && (
        <MeridiemToggle
          parts={parts}
          disabled={disabled}
          isAllowed={isAllowed}
          emit={emit}
        />
      )}
    </div>
  );
}

function GridLabel({ children }: { children: string }) {
  return (
    // kira-kit-ignore arbitrary-values: sub-12px micro type is a documented exception
    <p
      data-slot="time-picker-grid-label"
      aria-hidden
      className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground"
    >
      {children}
    </p>
  );
}

function PresetChips({
  presets,
  selected,
  isAllowed,
  disabled,
  emit,
}: {
  presets: string[];
  selected: TimeParts | null;
  isAllowed: (p: TimeParts) => boolean;
  disabled: boolean | undefined;
  emit: (patch: Partial<TimeParts>) => void;
}) {
  return (
    // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
    <div className="flex flex-wrap gap-1.5">
      {presets.map((p) => {
        const parsed = parseTimeText(p);
        const allowed = !!parsed && isAllowed(parsed);

        const active =
          !!parsed &&
          selected !== null &&
          parsed.hours === selected.hours &&
          parsed.minutes === selected.minutes;

        return (
          <button
            key={p}
            type="button"
            aria-pressed={active}
            disabled={disabled || !allowed}
            onClick={() => {
              if (parsed) emit(parsed);
            }}
            className={cn(
              "rounded-full border border-border px-3 py-1 text-xs font-medium tabular-nums transition-colors",
              "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              "disabled:pointer-events-none disabled:opacity-40",
              { "border-primary/40 bg-primary/10 text-primary": active },
            )}
          >
            {p}
          </button>
        );
      })}
    </div>
  );
}

const GRID_COLS = 6;

function findNextEnabledIndex(
  enabled: boolean[],
  start: number,
  step: number,
): number {
  const len = enabled.length;

  for (let i = start; i >= 0 && i < len; i += step) {
    if (enabled[i]) return i;
  }

  return -1;
}

function resolveActiveTabIndex(
  enabled: boolean[],
  focusedIndex: number | null,
  selectedIndex: number,
): number {
  if (focusedIndex !== null && enabled[focusedIndex]) return focusedIndex;

  if (selectedIndex >= 0 && enabled[selectedIndex]) return selectedIndex;

  return enabled.findIndex(Boolean);
}

function useGridListboxRoving(enabled: boolean[], selectedIndex: number) {
  const buttonRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const [focusedIndex, setFocusedIndex] = React.useState<number | null>(null);

  const activeTabIndex = resolveActiveTabIndex(
    enabled,
    focusedIndex,
    selectedIndex,
  );

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    let target = -1;

    switch (e.key) {
      case "ArrowRight":
        target = findNextEnabledIndex(enabled, idx + 1, 1);
        break;
      case "ArrowLeft":
        target = findNextEnabledIndex(enabled, idx - 1, -1);
        break;
      case "ArrowDown":
        target = findNextEnabledIndex(enabled, idx + GRID_COLS, 1);
        break;
      case "ArrowUp":
        target = findNextEnabledIndex(enabled, idx - GRID_COLS, -1);
        break;
      case "Home":
        target = findNextEnabledIndex(enabled, 0, 1);
        break;
      case "End":
        target = findNextEnabledIndex(enabled, enabled.length - 1, -1);
        break;
      default:
        return;
    }

    if (target >= 0) {
      e.preventDefault();
      setFocusedIndex(target);
      buttonRefs.current[target]?.focus();
    }
  };

  return { buttonRefs, activeTabIndex, setFocusedIndex, handleKeyDown };
}

function HourGrid({
  hourCycle = 24,
  minuteStep = 1,
  secondStep = 1,
  granularity,
  selected,
  baseParts,
  isAllowed,
  disabled,
  emit,
}: Pick<
  PanelProps,
  | "hourCycle"
  | "minuteStep"
  | "secondStep"
  | "granularity"
  | "isAllowed"
  | "disabled"
  | "emit"
> & {
  selected: TimeParts | null;
  baseParts: TimeParts;
}) {
  const options = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    resolved: findNearestAllowedInHour(
      hour,
      baseParts,
      minuteStep,
      secondStep,
      granularity,
      isAllowed,
    ),
  }));

  const enabled = options.map((entry) => !disabled && entry.resolved !== null);
  const selectedIndex = selected ? selected.hours : -1;

  const { buttonRefs, activeTabIndex, setFocusedIndex, handleKeyDown } =
    useGridListboxRoving(enabled, selectedIndex);

  return (
    <div
      className="grid grid-cols-6 gap-1"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Custom scrollable options use roving focus; a native select would change this widget interaction.
      role="listbox"
      aria-label="Hour"
    >
      {options.map(({ hour, resolved }) => {
        const active = selected !== null && hour === selected.hours;

        return (
          <button
            key={hour}
            ref={(el) => {
              buttonRefs.current[hour] = el;
            }}
            type="button"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This custom roving-focus option remains in its ARIA listbox and exposes aria-selected.
            role="option"
            aria-selected={active}
            tabIndex={hour === activeTabIndex ? 0 : -1}
            disabled={!enabled[hour]}
            onFocus={() => setFocusedIndex(hour)}
            onKeyDown={(e) => handleKeyDown(e, hour)}
            onClick={() => {
              if (resolved) emit(resolved);
            }}
            className={gridOptionClass(active)}
          >
            {pad2(formatHourForCycle(hour, hourCycle))}
            {hourCycle === 12 && (
              <span className="sr-only">{hour < 12 ? " AM" : " PM"}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function MinuteGrid({
  minuteStep = 1,
  selected,
  baseParts,
  isAllowed,
  disabled,
  emit,
}: Pick<PanelProps, "minuteStep" | "isAllowed" | "disabled" | "emit"> & {
  selected: TimeParts | null;
  baseParts: TimeParts;
}) {
  const minutes = Array.from(
    { length: Math.ceil(60 / minuteStep) },
    (_, i) => i * minuteStep,
  );

  const enabled = minutes.map(
    (m) => !disabled && isAllowed({ ...baseParts, minutes: m }),
  );

  const selectedIndex = selected ? minutes.indexOf(selected.minutes) : -1;

  const { buttonRefs, activeTabIndex, setFocusedIndex, handleKeyDown } =
    useGridListboxRoving(enabled, selectedIndex);

  return (
    <div
      className="grid grid-cols-6 gap-1"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Custom scrollable options use roving focus; a native select would change this widget interaction.
      role="listbox"
      aria-label="Minute"
    >
      {minutes.map((m, idx) => {
        const active = selected !== null && m === selected.minutes;

        return (
          <button
            key={m}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This custom roving-focus option remains in its ARIA listbox and exposes aria-selected.
            role="option"
            aria-selected={active}
            tabIndex={idx === activeTabIndex ? 0 : -1}
            disabled={!enabled[idx]}
            onFocus={() => setFocusedIndex(idx)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={() => emit({ ...baseParts, minutes: m })}
            className={gridOptionClass(active)}
          >
            {pad2(m)}
          </button>
        );
      })}
    </div>
  );
}

function resolveGridBaseParts(
  selected: TimeParts | null,
  minParts: TimeParts | null,
  hourStep: number,
  minuteStep: number,
  secondStep: number,
  granularity: TimeGranularity,
  isAllowed: (p: TimeParts) => boolean,
): TimeParts {
  if (selected) return selected;

  return resolveDefaultBaseParts(
    minParts,
    {
      hours: hourStep,
      minutes: minuteStep,
      seconds: granularity === "second" ? secondStep : 1,
    },
    granularity,
    isAllowed,
  );
}

/** Quick-pick chips + tappable hour/minute cell grids. No typing needed. */
function PresetGrid({
  value,
  emit,
  granularity,
  hourStep = 1,
  minuteStep = 1,
  secondStep = 1,
  hourCycle = 24,
  presets = DEFAULT_PRESETS,
  minParts,
  isAllowed,
  disabled,
}: PanelProps) {
  const selected = value && isValid(value) ? timeParts(value) : null;

  const baseParts = resolveGridBaseParts(
    selected,
    minParts,
    hourStep,
    minuteStep,
    secondStep,
    granularity,
    isAllowed,
  );

  return (
    <div
      data-slot="time-picker-grid"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
      role="group"
      aria-label="Quick times"
      className="flex flex-col gap-3 p-3"
    >
      {presets.length > 0 && (
        <PresetChips
          presets={presets}
          selected={selected}
          isAllowed={isAllowed}
          disabled={disabled}
          emit={emit}
        />
      )}

      <div>
        <GridLabel>Hour</GridLabel>
        <HourGrid
          hourCycle={hourCycle}
          minuteStep={minuteStep}
          secondStep={secondStep}
          granularity={granularity}
          selected={selected}
          baseParts={baseParts}
          isAllowed={isAllowed}
          disabled={disabled}
          emit={emit}
        />
      </div>

      <div>
        <GridLabel>Minute</GridLabel>
        <MinuteGrid
          minuteStep={minuteStep}
          selected={selected}
          baseParts={baseParts}
          isAllowed={isAllowed}
          disabled={disabled}
          emit={emit}
        />
      </div>
    </div>
  );
}

function TimePickerPanel(panelProps: PanelProps) {
  const { variant } = panelProps;

  if (variant === "stepper") {
    return <StepperFields {...panelProps} />;
  }

  if (variant === "grid") {
    return <PresetGrid {...panelProps} />;
  }

  return (
    <div className="flex max-h-104 w-76 flex-col overflow-y-auto sm:w-88">
      <StepperFields {...panelProps} />
      <div className="border-t border-border">
        <PresetGrid {...panelProps} />
      </div>
    </div>
  );
}

/*                                  Component                                 */

interface TimePickerTriggerProps {
  anchorRef: React.RefObject<HTMLDivElement | null>;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  baseId: string;
  popoverId: string;
  isOpen: boolean;
  triggerVariant: VariantProps<typeof timePickerTriggerVariants>["variant"];
  size: VariantProps<typeof timePickerTriggerVariants>["size"];
  disabled: boolean | undefined;
  invalid: boolean | undefined;
  ariaLabel: string | undefined;
  hasValue: boolean;
  label: string;
  required: boolean | undefined;
  onChange: ((value: Date | undefined) => void) | undefined;
}

function TimePickerTrigger({
  anchorRef,
  triggerRef,
  baseId,
  popoverId,
  isOpen,
  triggerVariant,
  size,
  disabled,
  invalid,
  ariaLabel,
  hasValue,
  label,
  required,
  onChange,
}: TimePickerTriggerProps) {
  const resolvedSize = size ?? "default";

  return (
    <div
      ref={anchorRef}
      className={timePickerTriggerVariants({ variant: triggerVariant, size })}
      data-disabled={disabled || undefined}
      data-invalid={invalid || undefined}
    >
      <PopoverTrigger
        ref={triggerRef}
        id={baseId}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This button opens the custom time-selection popup; a native input would change the public interaction.
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={popoverId}
        aria-label={`${ariaLabel ?? "Time"}: ${hasValue ? label : "not selected"}`}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className="flex h-full min-w-0 flex-1 items-center gap-2 text-left outline-none"
      >
        <IconClock
          aria-hidden
          className={cn(
            iconSize[resolvedSize],
            "shrink-0 text-muted-foreground",
          )}
        />
        <span
          className={cn("truncate tabular-nums", {
            "text-muted-foreground": !hasValue,
          })}
        >
          {label}
        </span>
      </PopoverTrigger>
      {hasValue && !disabled && (
        <button
          type="button"
          onClick={() => {
            onChange?.(undefined);
            triggerRef.current?.focus();
          }}
          aria-label="Clear time"
          className="rounded p-0.5 text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <IconX aria-hidden className={iconSize[resolvedSize]} />
        </button>
      )}
    </div>
  );
}

interface TimePickerPopoverProps {
  id: string | undefined;
  value: Date | undefined;
  granularity: TimeGranularity;
  hourCycle: 12 | 24 | undefined;
  displayFormat: string | undefined;
  placeholder: string;
  className: string | undefined;
  triggerVariant: VariantProps<typeof timePickerTriggerVariants>["variant"];
  size: VariantProps<typeof timePickerTriggerVariants>["size"];
  disabled: boolean | undefined;
  invalid: boolean | undefined;
  ariaLabel: string | undefined;
  hasValue: boolean;
  required: boolean | undefined;
  onChange: ((value: Date | undefined) => void) | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  panel: React.JSX.Element;
}

function resolveDefaultDisplayFormat(
  granularity: TimeGranularity,
  hourCycle: 12 | 24 | undefined,
) {
  if (hourCycle === 12) {
    return granularity === "second" ? "hh:mm:ss a" : "hh:mm a";
  }

  return granularity === "second" ? "HH:mm:ss" : "HH:mm";
}

function TimePickerPopover({
  id,
  value,
  granularity,
  hourCycle,
  displayFormat,
  placeholder,
  className,
  triggerVariant,
  size,
  disabled,
  invalid,
  ariaLabel,
  hasValue,
  required,
  onChange,
  open,
  onOpenChange,
  panel,
}: TimePickerPopoverProps) {
  const reactId = React.useId();
  const baseId = id ?? `time-picker-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const popoverId = `${baseId}-popover`;
  const anchorRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const isOpen = open && !disabled;

  const pattern =
    displayFormat ?? resolveDefaultDisplayFormat(granularity, hourCycle);

  const label = value && hasValue ? format(value, pattern) : placeholder;

  return (
    <div data-slot="time-picker" className={cn("relative w-full", className)}>
      <Popover
        open={isOpen}
        onOpenChange={(opened) => {
          if (!disabled) onOpenChange(opened);
        }}
      >
        <TimePickerTrigger
          anchorRef={anchorRef}
          triggerRef={triggerRef}
          baseId={baseId}
          popoverId={popoverId}
          isOpen={isOpen}
          triggerVariant={triggerVariant}
          size={size}
          disabled={disabled}
          invalid={invalid}
          ariaLabel={ariaLabel}
          hasValue={hasValue}
          label={label}
          required={required}
          onChange={onChange}
        />

        <PopoverContent
          id={popoverId}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Base UI Popover.Popup owns visibility and focus; ARIA dialog provides the time-picker popup semantics.
          role="dialog"
          aria-label="Choose time"
          size="auto"
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={8}
          positionerProps={{ anchor: anchorRef }}
          className="max-h-[calc(100dvh-1rem)] overflow-auto rounded-xl p-0 shadow-xl"
        >
          {panel}
        </PopoverContent>
      </Popover>
    </div>
  );
}

function useTimePickerState({
  value,
  onChange,
  granularity,
  minTime,
  maxTime,
  disabled,
  disabledTimes,
}: Pick<
  TimePickerProps,
  "value" | "onChange" | "minTime" | "maxTime" | "disabled" | "disabledTimes"
> & {
  granularity: TimeGranularity;
}) {
  const [now] = React.useState(() => new Date());
  const hasValue = !!value && isValid(value);

  const parts = hasValue
    ? timeParts(value)
    : { hours: 0, minutes: 0, seconds: 0 };

  const isAllowed = useTimeConstraints({
    minTime,
    maxTime,
    disabledTimes,
    granularity,
  });

  const emit = (patch: Partial<TimeParts>) => {
    if (disabled) return;

    const next = set(value && isValid(value) ? value : now, {
      hours: patch.hours ?? parts.hours,
      minutes: patch.minutes ?? parts.minutes,
      seconds: patch.seconds ?? parts.seconds,
      milliseconds: 0,
    });

    onChange?.(next);
  };

  return { hasValue, isAllowed, emit };
}

function TimePicker({
  granularity = "minute",
  variant = "stepper",
  popover = true,
  ariaLabel,
  className,
  ...rest
}: TimePickerProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);

  const { hasValue, isAllowed, emit } = useTimePickerState({
    value: rest.value,
    onChange: rest.onChange,
    granularity,
    minTime: rest.minTime,
    maxTime: rest.maxTime,
    disabled: rest.disabled,
    disabledTimes: rest.disabledTimes,
  });

  const minParts = React.useMemo(
    () => (rest.minTime ? parseTimeText(rest.minTime) : null),
    [rest.minTime],
  );

  const panel = (
    <TimePickerPanel
      value={hasValue ? rest.value : undefined}
      emit={emit}
      granularity={granularity}
      variant={variant}
      hourStep={rest.hourStep}
      minuteStep={rest.minuteStep}
      secondStep={rest.secondStep}
      hourCycle={rest.hourCycle}
      presets={rest.presets}
      minParts={minParts}
      isAllowed={isAllowed}
      disabled={rest.disabled}
    />
  );

  if (!popover) {
    return (
      <div
        data-slot="time-picker"
        data-slot-panel="inline"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
        role="group"
        aria-label={ariaLabel ?? "Time"}
        className={cn(
          "rounded-xl border border-border bg-popover text-popover-foreground",
          className,
        )}
      >
        {panel}
      </div>
    );
  }

  return (
    <TimePickerPopover
      id={rest.id}
      value={rest.value}
      granularity={granularity}
      hourCycle={rest.hourCycle}
      displayFormat={rest.displayFormat}
      placeholder={rest.placeholder ?? "Select time"}
      className={className}
      triggerVariant={rest.triggerVariant}
      size={rest.size}
      disabled={rest.disabled}
      invalid={rest.invalid}
      ariaLabel={ariaLabel}
      hasValue={hasValue}
      required={rest.required}
      onChange={rest.onChange}
      open={uncontrolledOpen}
      onOpenChange={setUncontrolledOpen}
      panel={panel}
    />
  );
}

export { TimePicker, timePickerTriggerVariants };

export type { TimePickerProps, TimeGranularity, TimePickerVariant };
