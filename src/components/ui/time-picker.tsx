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
  isAllowed: (p: TimeParts) => boolean;
  disabled?: boolean;
}

function bumpStepperValue(
  unit: StepperUnit,
  delta: number,
  parts: TimeParts | null,
  steps: Record<StepperUnit, number>,
  isAllowed: (p: TimeParts) => boolean,
): number | null {
  const current = parts ?? { hours: 0, minutes: 0, seconds: 0 };
  const max = unitMax[unit];
  const step = steps[unit];
  let n = current[unit];

  const limit =
    unit === "hours"
      ? Math.ceil(24 / step) + 1
      : Math.ceil((max + 1) / step) + 1;

  // Walk by step within [0, max], skipping disallowed times.
  for (let i = 0; i < limit; i++) {
    n += delta * step;

    if (unit === "hours") {
      // Hours wrap through the day; the candidate keeps other parts.
      if (n < 0) n = 24 - step;

      if (n > max) n = 0;
    } else if (n < 0 || n > max) {
      return null;
    }

    if (isAllowed({ ...current, [unit]: n })) return n;
  }

  return null;
}

function commitStepperValue(
  unit: StepperUnit,
  raw: string,
  parts: TimeParts | null,
  steps: Record<StepperUnit, number>,
  isAllowed: (p: TimeParts) => boolean,
): number | null {
  const text = raw.trim();

  if (!/^\d{1,2}$/.test(text)) return null;
  const n = Number(text);
  const current = parts ?? { hours: 0, minutes: 0, seconds: 0 };

  if (n > unitMax[unit] || n % steps[unit] !== 0) return null;

  if (!isAllowed({ ...current, [unit]: n })) return null;

  return n;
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

/** Typeable hour/minute(/second) fields with large +/- steppers. */
function StepperFields({
  value,
  emit,
  granularity,
  hourStep = 1,
  minuteStep = 1,
  secondStep = 1,
  hourCycle = 24,
  isAllowed,
  disabled,
}: PanelProps) {
  const reactId = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const parts = value && isValid(value) ? timeParts(value) : null;

  // While typing, show raw digits so "5" doesn't snap to "05" mid-entry.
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
    const n = bumpStepperValue(unit, delta, parts, steps, isAllowed);

    if (n === null) return;
    setDrafts({});
    emit({ [unit]: n });
  };

  const commit = (unit: StepperUnit, raw: string) => {
    setDrafts((d) => ({ ...d, [unit]: undefined }));
    const n = commitStepperValue(unit, raw, parts, steps, isAllowed);

    if (n !== null) emit({ [unit]: n });
  };

  // Column: label(20) + gap(6) + +(56) + gap(6) + value(56) + gap(6) + −(56).
  // Colon and AM/PM offset 88px (label + gap + plus + gap) to sit beside the value cell.

  return (
    <div
      data-slot="time-picker-stepper"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
      role="group"
      aria-label="Time fields"
      className="flex items-start justify-center gap-3 p-3"
    >
      {/* Square 56px cells (+ / value / −) stack per unit; colon centers to the middle cell. */}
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
            value={drafts[unit] ?? (parts ? pad2(parts[unit]) : "--")}
            draft={drafts[unit]}
            disabled={disabled}
            onBump={bump}
            onDraftChange={(u, raw) => setDrafts((d) => ({ ...d, [u]: raw }))}
            onCommit={commit}
          />
        </React.Fragment>
      ))}
      {/* Meridiem pair at the far right, vertically centered on the value row. */}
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

function HourGrid({
  hourCycle = 24,
  selected,
  baseParts,
  isAllowed,
  disabled,
  emit,
}: Pick<PanelProps, "hourCycle" | "isAllowed" | "disabled" | "emit"> & {
  selected: TimeParts | null;
  baseParts: TimeParts;
}) {
  return (
    <div
      className="grid grid-cols-6 gap-1"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Custom scrollable options use roving focus; a native select would change this widget interaction.
      role="listbox"
      aria-label="Hour"
    >
      {Array.from({ length: 24 }, (_, h) => {
        const allowed = isAllowed({ ...baseParts, hours: h });
        const active = selected !== null && h === selected.hours;

        return (
          <button
            key={h}
            type="button"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This custom roving-focus option remains in its ARIA listbox and exposes aria-selected.
            role="option"
            aria-selected={active}
            disabled={disabled || !allowed}
            onClick={() => emit({ hours: h })}
            className={gridOptionClass(active)}
          >
            {pad2(formatHourForCycle(h, hourCycle))}
            {hourCycle === 12 && (
              <span className="sr-only">{h < 12 ? " AM" : " PM"}</span>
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

  return (
    <div
      className="grid grid-cols-6 gap-1"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Custom scrollable options use roving focus; a native select would change this widget interaction.
      role="listbox"
      aria-label="Minute"
    >
      {minutes.map((m) => {
        const allowed = isAllowed({ ...baseParts, minutes: m });
        const active = selected !== null && m === selected.minutes;

        return (
          <button
            key={m}
            type="button"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This custom roving-focus option remains in its ARIA listbox and exposes aria-selected.
            role="option"
            aria-selected={active}
            disabled={disabled || !allowed}
            onClick={() => emit({ minutes: m })}
            className={gridOptionClass(active)}
          >
            {pad2(m)}
          </button>
        );
      })}
    </div>
  );
}

/** Quick-pick chips + tappable hour/minute cell grids. No typing needed. */
function PresetGrid({
  value,
  emit,
  minuteStep = 1,
  hourCycle = 24,
  presets = DEFAULT_PRESETS,
  isAllowed,
  disabled,
}: PanelProps) {
  const selected = value && isValid(value) ? timeParts(value) : null;
  const baseParts = selected ?? { hours: 0, minutes: 0, seconds: 0 };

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
          className={cn("truncate", { "text-muted-foreground": !hasValue })}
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

function TimePickerPopover({
  id,
  value,
  granularity,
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
    displayFormat ?? (granularity === "second" ? "HH:mm:ss" : "HH:mm");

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
