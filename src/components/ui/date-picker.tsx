"use client";

import * as React from "react";
import { isStringProp, resolveComponentDefaults } from "@/lib/component-utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  dateMatchModifiers,
  type DateRange,
  type Matcher,
} from "react-day-picker";
import { TZDate } from "@date-fns/tz";
import { cva, type VariantProps } from "class-variance-authority";
import {
  endOfMonth,
  format,
  isSameDay,
  isValid,
  parse,
  set as setFields,
  startOfDay,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
  type Locale,
} from "date-fns";
import { IconCalendar, IconX } from "@tabler/icons-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { TimePicker, type TimeGranularity } from "@/components/ui/time-picker";
import {
  Calendar,
  formatDateValue,
  getToday,
  isDateRange,
  toISODate,
  type CalendarMarker,
} from "@/components/ui/calendar";

/*                                    Types                                   */

type ApplyMode = "immediate" | "confirm";

type DateValue = Date | DateRange | undefined;

interface DatePreset {
  label: string;
  /** Receives "today" in the picker's time zone. */
  getValue: (today: Date) => Date | DateRange;
}

const datePickerTriggerVariants = cva(
  [
    "relative flex w-full items-center gap-2 rounded-lg border transition-[background-color,border-color,box-shadow,opacity]",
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
        sm: "h-8 px-2.5 text-base md:text-xs",
        default: "h-10 px-3 text-base md:text-sm",
        lg: "h-12 px-4 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

interface DatePickerBaseProps extends VariantProps<
  typeof datePickerTriggerVariants
> {
  placeholder?: string;
  disabled?: boolean;
  /** Days that can't be picked (booked nights, holidays…). */
  disabledDays?: Matcher | Matcher[];
  minDate?: Date;
  maxDate?: Date;
  showPresets?: boolean;
  presets?: DatePreset[];
  applyMode?: ApplyMode;
  /** Close after a complete selection in "immediate" mode. Default: true. */
  closeOnSelect?: boolean;
  locale?: Locale;
  /** IANA time zone, e.g. "America/New_York". */
  timeZone?: string;
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** date-fns pattern for the trigger. Defaults to Intl medium date style. */
  displayFormat?: string;
  markers?: CalendarMarker[];
  /** Defaults to 2 for ranges on ≥640px, otherwise 1. */
  numberOfMonths?: number;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  id?: string;
  required?: boolean;
  invalid?: boolean;
  "aria-describedby"?: string;
  /** Accessible name prefix, e.g. "Check-in date". Should match your visible label. */
  ariaLabel?: string;
  className?: string;
}

interface DatePickerSingleProps extends DatePickerBaseProps {
  mode?: "single";
  value?: Date;
  onChange?: (value: Date | undefined) => void;
  /** Render a text input for typed entry. */
  editable?: boolean;
  /** Hidden input name; value is yyyy-MM-dd. */
  name?: string;
}

interface DatePickerDateTimeProps extends DatePickerBaseProps {
  mode: "datetime";
  value?: Date;
  onChange?: (value: Date | undefined) => void;
  /** Time granularity of the embedded TimePicker. Default "minute". */
  granularity?: TimeGranularity;
  /** Default 24. */
  hourCycle?: 12 | 24;
  /** Time part of the trigger label. Default "HH:mm" ("HH:mm:ss" for second granularity). */
  timeFormat?: string;
  /** Typed entry accepts "P p"-style date+time patterns. */
  editable?: boolean;
  /** Hidden input name; value is ISO "yyyy-MM-dd'T'HH:mm:ss". */
  name?: string;
}

interface DatePickerRangeProps extends DatePickerBaseProps {
  mode: "range";
  value?: DateRange;
  onChange?: (value: DateRange | undefined) => void;
  minNights?: number;
  maxNights?: number;
  excludeDisabled?: boolean;
  /** Default: true. */
  resetOnSelect?: boolean;
  /** "stay" → stay_from / stay_to, or pass explicit names. */
  name?: string | { from: string; to: string };
}

type DatePickerProps =
  DatePickerSingleProps | DatePickerDateTimeProps | DatePickerRangeProps;

/*                                   Presets                                  */

const singlePresets: DatePreset[] = [
  { label: "Today", getValue: (t) => t },
  { label: "Yesterday", getValue: (t) => subDays(t, 1) },
  { label: "A week ago", getValue: (t) => subDays(t, 7) },
];

const rangePresets: DatePreset[] = [
  { label: "Last 7 days", getValue: (t) => ({ from: subDays(t, 6), to: t }) },
  { label: "Last 30 days", getValue: (t) => ({ from: subDays(t, 29), to: t }) },
  {
    label: "Month to date",
    getValue: (t) => ({ from: startOfMonth(t), to: t }),
  },
  {
    label: "Last month",
    getValue: (t) => {
      const prev = subMonths(t, 1);

      return { from: startOfMonth(prev), to: startOfDay(endOfMonth(prev)) };
    },
  },
  { label: "Year to date", getValue: (t) => ({ from: startOfYear(t), to: t }) },
];

/*                                   Helpers                                  */

// kira-kit-ignore spacing-scale: date/time-picker trigger ladder is a documented non-change (PR follow-up)
const iconSize = { sm: "size-3.5", default: "size-4", lg: "size-5" } as const;

const textSize = {
  sm: "text-xs",
  default: "text-sm",
  lg: "text-base",
} as const;

function useMediaQuery(query: string, serverFallback = false) {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);

      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );

  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverFallback,
  );
}

function sameValue(a: DateValue, b: DateValue) {
  if (a instanceof Date && b instanceof Date) return isSameDay(a, b);

  if (isDateRange(a) && isDateRange(b)) {
    return eq(a.from, b.from) && eq(a.to, b.to);
  }

  return false;
}

/** Machine-readable ISO date+time for hidden form inputs. */
function toISODateTime(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm:ss");
}

/** Returns a Date, `undefined` for empty input, or `null` when unparseable. */
function parseDateInput(
  text: string,
  {
    locale,
    formats,
    timeZone,
    preserveTime = false,
  }: {
    locale?: Locale;
    formats: string[];
    timeZone?: string;
    preserveTime?: boolean;
  },
): Date | null | undefined {
  const trimmed = text.trim();

  if (!trimmed) return undefined;
  const reference = startOfDay(new Date());

  for (const pattern of formats) {
    const parsed = parse(trimmed, pattern, reference, { locale });

    if (isValid(parsed)) {
      if (preserveTime) {
        return timeZone
          ? new TZDate(
              parsed.getFullYear(),
              parsed.getMonth(),
              parsed.getDate(),
              parsed.getHours(),
              parsed.getMinutes(),
              parsed.getSeconds(),
              timeZone,
            )
          : setFields(parsed, { milliseconds: 0 });
      }

      return timeZone
        ? new TZDate(
            parsed.getFullYear(),
            parsed.getMonth(),
            parsed.getDate(),
            timeZone,
          )
        : startOfDay(parsed);
    }
  }

  return null;
}

function dateInputPatterns(
  inputPattern: string,
  isDatetime: boolean,
  timePattern: string | undefined,
) {
  return isDatetime
    ? [
        `${inputPattern} ${timePattern}`,
        inputPattern,
        "P p",
        "PP pp",
        `yyyy-MM-dd ${timePattern}`,
        "yyyy-MM-dd HH:mm",
        "yyyy-MM-dd HH:mm:ss",
      ]
    : [inputPattern, "P", "PP", "PPP", "yyyy-MM-dd"];
}

/*                                 DatePicker                                 */

function mergeDateAndTime(date: Date, timeSource?: Date) {
  return setFields(date, {
    hours: timeSource?.getHours() ?? 0,
    minutes: timeSource?.getMinutes() ?? 0,
    seconds: timeSource?.getSeconds() ?? 0,
    milliseconds: 0,
  });
}

function resolveDatePickerLabel(
  value: DateValue,
  {
    isDatetime,
    locale,
    timeZone,
    displayFormat,
    timePattern,
    placeholder,
  }: {
    isDatetime: boolean;
    locale?: Locale;
    timeZone?: string;
    displayFormat?: string;
    timePattern?: string;
    placeholder?: string;
  },
) {
  if (isDatetime && value instanceof Date && isValid(value)) {
    return `${formatDateValue(value, { locale, timeZone, pattern: displayFormat })} ${format(value, timePattern ?? "HH:mm")}`;
  }

  return formatDateValue(value, {
    locale,
    timeZone,
    pattern: displayFormat,
    placeholder: isDatetime
      ? (placeholder ?? "Select date & time")
      : placeholder,
  });
}

function resolveRangeFieldNames(props: DatePickerProps) {
  if (props.mode !== "range" || !props.name) return undefined;

  return isStringProp(props.name)
    ? { from: `${props.name}_from`, to: `${props.name}_to` }
    : props.name;
}

function getDatePickerTimeOptions(
  props: DatePickerProps,
  closeOnSelect: boolean,
) {
  if (props.mode !== "datetime") {
    const timeGranularity: TimeGranularity = "minute";
    const timeCycle: 12 | 24 = 24;

    return {
      timeGranularity,
      timeCycle,
      timePattern: undefined,
      effectiveCloseOnSelect: closeOnSelect,
    };
  }

  const timeGranularity: TimeGranularity = props.granularity ?? "minute";

  return {
    timeGranularity,
    timeCycle: props.hourCycle ?? 24,
    timePattern:
      props.timeFormat ?? (timeGranularity === "second" ? "HH:mm:ss" : "HH:mm"),
    // Datetime selection usually finishes after the time control is set.
    effectiveCloseOnSelect: false,
  };
}

function useDatePickerSetup(props: DatePickerProps) {
  const isRange = props.mode === "range";

  const resolvedProps = resolveComponentDefaults(props, {
    variant: "default" as const,
    placeholder: isRange ? "Select dates" : "Select date",
    disabled: false,
    showPresets: true,
    presets: isRange ? rangePresets : singlePresets,
    applyMode: "immediate" as const,
    closeOnSelect: true,
  });

  const isDatetime = props.mode === "datetime";
  const reactId = React.useId();

  const baseId =
    resolvedProps.id ?? `date-picker-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const isDesktop = useMediaQuery("(min-width: 640px)");

  const numberOfMonths = isDatetime
    ? 1 // popover width budget: calendar + time comb side by side
    : (resolvedProps.numberOfMonths ?? (isRange && isDesktop ? 2 : 1));

  return {
    ...resolvedProps,
    props,
    isRange,
    isDatetime,
    resolvedSize: resolvedProps.size ?? "default",
    editable: props.mode !== "range" && !!props.editable,
    ...getDatePickerTimeOptions(props, resolvedProps.closeOnSelect),
    baseId,
    popoverId: `${baseId}-popover`,
    errorId: `${baseId}-error`,
    anchorRef: React.useRef<HTMLDivElement>(null),
    triggerRef: React.useRef<HTMLButtonElement>(null),
    inputRef: React.useRef<HTMLInputElement>(null),
    numberOfMonths,
    today: getToday(resolvedProps.timeZone),
  };
}

function useDatePickerBlocking(
  minDate?: Date,
  maxDate?: Date,
  disabledDays?: Matcher | Matcher[],
) {
  const blockedMatchers = React.useMemo(() => {
    const list: Matcher[] = [];

    if (minDate) list.push({ before: minDate });

    if (maxDate) list.push({ after: maxDate });

    if (disabledDays) {
      list.push(
        ...(Array.isArray(disabledDays) ? disabledDays : [disabledDays]),
      );
    }

    return list;
  }, [minDate, maxDate, disabledDays]);

  const isBlocked = (d: Date) =>
    blockedMatchers.length > 0 && dateMatchModifiers(d, blockedMatchers);

  const isPresetBlocked = (v: Date | DateRange) =>
    v instanceof Date
      ? isBlocked(v)
      : (!!v.from && isBlocked(v.from)) || (!!v.to && isBlocked(v.to));

  return { isBlocked, isPresetBlocked };
}

function useDatePickerPopover({
  openProp,
  onOpenChange,
  value,
  today,
  applyMode,
}: {
  openProp?: boolean;
  onOpenChange?: (open: boolean) => void;
  value: DateValue;
  today: Date;
  applyMode: ApplyMode;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);

  const [pendingValue, setPendingValue] = React.useState<DateValue>(() =>
    openProp ? value : undefined,
  );

  const [month, setMonth] = React.useState<Date>(() => {
    const anchor = isDateRange(value) ? value.from : value;

    return startOfMonth(anchor ?? today);
  });

  const isOpen = openProp ?? uncontrolledOpen;
  const [wasOpen, setWasOpen] = React.useState(isOpen);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);

    if (isOpen) {
      setPendingValue(value);
      const anchor = isDateRange(value) ? value.from : value;
      setMonth(startOfMonth(anchor ?? today));
    } else {
      setPendingValue(undefined); // discards un-applied confirm-mode changes
    }
  }

  const currentValue: DateValue =
    applyMode === "confirm" ? pendingValue : value;

  const handleOpenChange = (opened: boolean) => {
    if (opened) {
      setPendingValue(value);
      const anchor = isDateRange(value) ? value.from : value;
      setMonth(startOfMonth(anchor ?? today));
    } else {
      setPendingValue(undefined); // discards un-applied confirm-mode changes
    }

    if (openProp === undefined) setUncontrolledOpen(opened);
    onOpenChange?.(opened);
  };

  return {
    isOpen,
    pendingValue,
    setPendingValue,
    month,
    setMonth,
    currentValue,
    handleOpenChange,
    openPopover: () => handleOpenChange(true),
    closePopover: () => handleOpenChange(false),
  };
}

interface UseDatePickerTypedInputOptions {
  locale?: Locale;
  timeZone?: string;
  displayFormat?: string;
  value: DateValue;
  editable: boolean;
  isDatetime: boolean;
  timePattern?: string;
  today: Date;
  emitChange: (next: DateValue) => void;
  setMonth: React.Dispatch<React.SetStateAction<Date>>;
  isBlocked: (date: Date) => boolean;
}

function resolveTypedDateError(
  parsed: Date | null,
  {
    isBlocked,
    today,
    locale,
    inputPattern,
    isDatetime,
    timePattern,
  }: {
    isBlocked: (date: Date) => boolean;
    today: Date;
    locale?: Locale;
    inputPattern: string;
    isDatetime: boolean;
    timePattern?: string;
  },
) {
  if (parsed === null) {
    const example = formatDateValue(today, {
      locale,
      pattern: isDatetime ? `${inputPattern} ${timePattern}` : inputPattern,
    });

    return `Enter a date like ${example}`;
  }

  return isBlocked(parsed) ? "That date isn't available" : null;
}

function mergeTypedDateTime(
  parsed: Date,
  value: DateValue,
  isDatetime: boolean,
  hasTime: boolean,
) {
  if (!isDatetime || hasTime || !(value instanceof Date) || !isValid(value)) {
    return parsed;
  }

  return mergeDateAndTime(parsed, value);
}

function commitTypedDate({
  parsed,
  inputText,
  inputPattern,
  options,
  setInputText,
  setInputError,
}: {
  parsed: Date | null | undefined;
  inputText: string;
  inputPattern: string;
  options: UseDatePickerTypedInputOptions;
  setInputText: React.Dispatch<React.SetStateAction<string>>;
  setInputError: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const {
    locale,
    timeZone,
    value,
    isDatetime,
    timePattern,
    today,
    emitChange,
    setMonth,
    isBlocked,
  } = options;

  if (parsed === undefined) {
    setInputError(null);

    if (value) emitChange(undefined);

    return;
  }

  const error = resolveTypedDateError(parsed, {
    isBlocked,
    today,
    locale,
    inputPattern,
    isDatetime,
    timePattern,
  });

  if (error || parsed === null) {
    setInputError(error);

    return;
  }

  const merged = mergeTypedDateTime(
    parsed,
    value,
    isDatetime,
    /(\d{1,2}:\d{2})/.test(inputText),
  );

  setInputError(null);

  const unchanged =
    value instanceof Date &&
    (isDatetime
      ? value.getTime() === merged.getTime()
      : isSameDay(value, merged));

  if (unchanged) {
    const formattedDate = formatDateValue(merged, {
      locale,
      timeZone,
      pattern: inputPattern,
    });

    setInputText(
      isDatetime
        ? `${formattedDate} ${format(merged, timePattern ?? "HH:mm")}`
        : formattedDate,
    );
  } else {
    emitChange(merged);
    setMonth(startOfMonth(merged));
  }
}

function useDatePickerTypedInput(options: UseDatePickerTypedInputOptions) {
  const {
    locale,
    timeZone,
    displayFormat,
    value,
    editable,
    isDatetime,
    timePattern,
  } = options;

  const inputPattern = displayFormat ?? "P";
  const [inputText, setInputText] = React.useState("");
  const [inputError, setInputError] = React.useState<string | null>(null);
  const valueKey = value instanceof Date ? value.getTime() : undefined;

  const inputPatterns = dateInputPatterns(
    inputPattern,
    isDatetime,
    timePattern,
  );

  React.useEffect(() => {
    if (!editable) return;

    if (value instanceof Date && isValid(value)) {
      const formattedDate = formatDateValue(value, {
        locale,
        timeZone,
        pattern: inputPattern,
      });

      setInputText(
        isDatetime
          ? `${formattedDate} ${format(value, timePattern ?? "HH:mm")}`
          : formattedDate,
      );
    } else {
      setInputText("");
    }

    setInputError(null);
    // valueKey stands in for `value` so a new Date with the same time doesn't reset typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    editable,
    valueKey,
    locale,
    timeZone,
    inputPattern,
    isDatetime,
    timePattern,
  ]);

  const commitInput = () => {
    const parsed = parseDateInput(inputText, {
      locale,
      timeZone,
      formats: inputPatterns,
      preserveTime: isDatetime,
    });

    commitTypedDate({
      parsed,
      inputText,
      inputPattern,
      options,
      setInputText,
      setInputError,
    });
  };

  return {
    inputPattern,
    inputText,
    setInputText,
    inputError,
    setInputError,
    commitInput,
  };
}

function useDatePickerHandlers({
  applyMode,
  effectiveCloseOnSelect,
  pendingValue,
  setPendingValue,
  setMonth,
  today,
  currentValue,
  emitChange,
  closePopover,
}: {
  applyMode: ApplyMode;
  effectiveCloseOnSelect: boolean;
  pendingValue: DateValue;
  setPendingValue: React.Dispatch<React.SetStateAction<DateValue>>;
  setMonth: React.Dispatch<React.SetStateAction<Date>>;
  today: Date;
  currentValue: DateValue;
  emitChange: (next: DateValue) => void;
  closePopover: () => void;
}) {
  const handleSelect = (next: DateValue) => {
    if (applyMode === "confirm") {
      setPendingValue(next);

      return;
    }

    emitChange(next);

    const complete =
      next instanceof Date || (isDateRange(next) && !!next.from && !!next.to);

    if (effectiveCloseOnSelect && complete) closePopover();
  };

  /** Day click in datetime mode: keep the picked time-of-day (default 00:00). */
  const handleDatetimeSelect = (day: Date | undefined) => {
    if (!day) return handleSelect(undefined);

    const source =
      currentValue instanceof Date && isValid(currentValue)
        ? currentValue
        : undefined;

    handleSelect(mergeDateAndTime(day, source));
  };

  /** Time column change in datetime mode: merge into the date part. */
  const handleDatetimeTimeChange = (time: Date | undefined) => {
    if (!time) return; // TimePicker never emits undefined from its comb

    const base =
      currentValue instanceof Date && isValid(currentValue)
        ? currentValue
        : startOfDay(today);

    handleSelect(mergeDateAndTime(base, time));
  };

  const handlePreset = (presetValue: Date | DateRange) => {
    const anchor = presetValue instanceof Date ? presetValue : presetValue.from;

    if (anchor) setMonth(startOfMonth(anchor));
    handleSelect(presetValue);
  };

  const handleApply = () => {
    emitChange(pendingValue);
    closePopover();
  };

  return {
    handleSelect,
    handleDatetimeSelect,
    handleDatetimeTimeChange,
    handlePreset,
    handleApply,
  };
}

function DatePicker(input: DatePickerProps) {
  const setup = useDatePickerSetup(input);
  const { props } = setup;

  const popover = useDatePickerPopover({
    openProp: setup.open,
    onOpenChange: setup.onOpenChange,
    value: props.value,
    today: setup.today,
    applyMode: setup.applyMode,
  });

  const { isBlocked, isPresetBlocked } = useDatePickerBlocking(
    setup.minDate,
    setup.maxDate,
    setup.disabledDays,
  );

  const emitChange = (next: DateValue) => {
    if (props.mode === "range")
      props.onChange?.(isDateRange(next) ? next : undefined);
    else props.onChange?.(next instanceof Date ? next : undefined);
  };

  const handlers = useDatePickerHandlers({
    applyMode: setup.applyMode,
    effectiveCloseOnSelect: setup.effectiveCloseOnSelect,
    pendingValue: popover.pendingValue,
    setPendingValue: popover.setPendingValue,
    setMonth: popover.setMonth,
    today: setup.today,
    currentValue: popover.currentValue,
    emitChange,
    closePopover: popover.closePopover,
  });

  const typed = useDatePickerTypedInput({
    locale: setup.locale,
    timeZone: setup.timeZone,
    displayFormat: setup.displayFormat,
    value: props.value,
    editable: setup.editable,
    isDatetime: setup.isDatetime,
    timePattern: setup.timePattern,
    today: setup.today,
    emitChange,
    setMonth: popover.setMonth,
    isBlocked,
  });

  const handleClear = () => {
    emitChange(undefined);
    typed.setInputText("");
    typed.setInputError(null);
    (setup.editable ? setup.inputRef : setup.triggerRef).current?.focus();
  };

  return renderDatePicker({
    setup,
    popover,
    handlers,
    typed,
    isPresetBlocked,
    handleClear,
  });
}

export { DatePicker, datePickerTriggerVariants, singlePresets, rangePresets };

export type {
  DatePickerProps,
  DatePickerSingleProps,
  DatePickerRangeProps,
  DatePreset,
  ApplyMode,
};

const eq = (x?: Date, y?: Date) =>
  (!x && !y) || (!!x && !!y && isSameDay(x, y));

interface DatePickerViewModel {
  setup: ReturnType<typeof useDatePickerSetup>;
  popover: ReturnType<typeof useDatePickerPopover>;
  handlers: ReturnType<typeof useDatePickerHandlers>;
  typed: ReturnType<typeof useDatePickerTypedInput>;
  isPresetBlocked: (v: Date | DateRange) => boolean;
  handleClear: () => void;
}

// oxlint-disable-next-line eslint/max-lines-per-function, eslint/complexity -- Pure compound JSX view: keeping related labels, controls, and conditional styling together makes the markup easier to review than further fragment extraction.
function renderDatePicker({
  setup,
  popover,
  handlers,
  typed,
  isPresetBlocked,
  handleClear,
}: DatePickerViewModel) {
  const {
    props,
    variant,
    size,
    placeholder,
    disabled,
    disabledDays,
    minDate,
    maxDate,
    showPresets,
    presets,
    applyMode,
    locale,
    timeZone,
    weekStartsOn,
    markers,
    displayFormat,
    required,
    invalid,
    ariaLabel,
    className,
    isRange,
    resolvedSize,
    editable,
    isDatetime,
    timeGranularity,
    timeCycle,
    timePattern,
    baseId,
    popoverId,
    errorId,
    anchorRef,
    triggerRef,
    inputRef,
    numberOfMonths,
    today,
  } = setup;

  const {
    isOpen,
    handleOpenChange,
    pendingValue,
    month,
    setMonth,
    currentValue,
    closePopover,
    openPopover,
  } = popover;

  const {
    handleSelect,
    handleDatetimeSelect,
    handleDatetimeTimeChange,
    handlePreset,
    handleApply,
  } = handlers;

  const { inputPattern, inputText, setInputText, inputError, commitInput } =
    typed;

  const { value } = props;

  const canApply = isRange
    ? isDateRange(pendingValue) && !!pendingValue.from && !!pendingValue.to
    : pendingValue instanceof Date;

  const hasValue = isDateRange(value) ? !!value.from : !!value;
  const isInvalid = invalid || !!inputError;
  const rangeNames = resolveRangeFieldNames(props);

  const label = resolveDatePickerLabel(value, {
    isDatetime,
    locale,
    timeZone,
    displayFormat,
    timePattern,
    placeholder,
  });

  const describedBy =
    [props["aria-describedby"], inputError ? errorId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  let hiddenSingleValue = "";

  if (
    props.mode !== "range" &&
    props.name &&
    value instanceof Date &&
    isValid(value)
  ) {
    hiddenSingleValue = isDatetime ? toISODateTime(value) : toISODate(value);
  }

  const calendarShared = {
    size: resolvedSize,
    minDate,
    maxDate,
    disabled: disabledDays,
    locale,
    timeZone,
    weekStartsOn,
    markers,
    numberOfMonths,
    month,
    onMonthChange: setMonth,
    autoFocus: true,
  } as const;

  return (
    <div data-slot="date-picker" className={cn("relative w-full", className)}>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        <div
          ref={anchorRef}
          className={datePickerTriggerVariants({ variant, size })}
          data-disabled={disabled || undefined}
          data-invalid={isInvalid || undefined}
        >
          {editable ? (
            <>
              <input
                ref={inputRef}
                id={baseId}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={inputText}
                placeholder={formatDateValue(today, {
                  locale,
                  pattern: inputPattern,
                })}
                disabled={disabled}
                required={required}
                aria-label={ariaLabel}
                aria-invalid={isInvalid || undefined}
                aria-describedby={describedBy}
                onChange={(e) => setInputText(e.target.value)}
                onBlur={commitInput}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitInput();
                  } else if (e.altKey && e.key === "ArrowDown") {
                    e.preventDefault();
                    openPopover();
                  }
                }}
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
              />
              <PopoverTrigger
                ref={triggerRef}
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                aria-controls={popoverId}
                aria-label="Open calendar"
                disabled={disabled}
                className="-mr-1 rounded p-1 text-muted-foreground outline-none hover:bg-muted"
              >
                <IconCalendar aria-hidden className={iconSize[resolvedSize]} />
              </PopoverTrigger>
            </>
          ) : (
            <PopoverTrigger
              ref={triggerRef}
              id={baseId}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The button is the APG date-picker combobox invoker for a calendar dialog, rather than a text input or select.
              role="combobox"
              aria-haspopup="dialog"
              aria-expanded={isOpen}
              aria-controls={popoverId}
              aria-label={`${ariaLabel ?? (isRange ? "Date range" : "Date")}: ${hasValue ? label : "not selected"}`}
              aria-describedby={describedBy}
              aria-invalid={isInvalid || undefined}
              aria-required={required || undefined}
              disabled={disabled}
              className="flex h-full min-w-0 flex-1 items-center gap-2 text-left outline-none"
            >
              <IconCalendar
                aria-hidden
                className={cn(
                  iconSize[resolvedSize],
                  "shrink-0 text-muted-foreground",
                )}
              />
              <span
                className={cn("truncate", !hasValue && "text-muted-foreground")}
              >
                {label}
              </span>
            </PopoverTrigger>
          )}

          {hasValue && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={isRange ? "Clear dates" : "Clear date"}
              className="rounded p-0.5 text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <IconX aria-hidden className={iconSize[resolvedSize]} />
            </button>
          )}
        </div>

        {inputError && (
          <p
            id={errorId}
            role="alert"
            className="mt-1.5 text-xs text-destructive"
          >
            {inputError}
          </p>
        )}

        {props.mode !== "range" && props.name && (
          <input type="hidden" name={props.name} value={hiddenSingleValue} />
        )}
        {rangeNames && (
          <>
            <input
              type="hidden"
              name={rangeNames.from}
              value={
                isDateRange(value) && value.from ? toISODate(value.from) : ""
              }
            />
            <input
              type="hidden"
              name={rangeNames.to}
              value={isDateRange(value) && value.to ? toISODate(value.to) : ""}
            />
          </>
        )}

        <PopoverContent
          id={popoverId}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Base UI Popover.Popup owns visibility and focus; ARIA dialog provides the date-picker popup semantics.
          role="dialog"
          aria-label={isRange ? "Choose date range" : "Choose date"}
          size="auto"
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={8}
          positionerProps={{ anchor: anchorRef }}
          className="max-h-[calc(100dvh-1rem)] overflow-auto rounded-xl p-0 shadow-xl"
        >
          <div className="flex flex-col">
            <div className="flex flex-col max-sm:items-center sm:flex-row">
              {showPresets && presets.length > 0 && (
                // kira-kit-ignore spacing-scale: 150px picker sidebar min-width on the documented non-change ladder
                <div
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This composite div groups controls or content without introducing fieldset form behavior, default styling, or a different public ref element.
                  role="group"
                  aria-label="Quick select"
                  className="flex gap-1 overflow-x-auto border-b border-border p-2 max-sm:w-full max-sm:scrollbar-hide sm:min-w-37.5 sm:flex-col sm:overflow-visible sm:border-r sm:border-b-0 sm:p-3"
                >
                  <p
                    aria-hidden
                    className="mb-2 hidden px-3 text-xs font-semibold text-muted-foreground sm:block"
                  >
                    Quick select
                  </p>
                  {presets.map((preset) => {
                    const presetValue = preset.getValue(today);
                    const active = sameValue(presetValue, currentValue);

                    return (
                      <button
                        key={preset.label}
                        type="button"
                        aria-pressed={active}
                        disabled={isPresetBlocked(presetValue)}
                        onClick={() => handlePreset(presetValue)}
                        className={cn(
                          "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-left font-medium transition-colors max-sm:min-h-11",
                          "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          "disabled:pointer-events-none disabled:opacity-40",
                          active && "bg-primary/10 text-primary",
                          textSize[resolvedSize],
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {props.mode === "range" ? (
                <Calendar
                  {...calendarShared}
                  mode="range"
                  selected={
                    isDateRange(currentValue) ? currentValue : undefined
                  }
                  onSelect={handleSelect}
                  minNights={props.minNights}
                  maxNights={props.maxNights}
                  excludeDisabled={props.excludeDisabled}
                  resetOnSelect={props.resetOnSelect ?? true}
                />
              ) : (
                <Calendar
                  {...calendarShared}
                  mode="single"
                  selected={
                    currentValue instanceof Date ? currentValue : undefined
                  }
                  onSelect={isDatetime ? handleDatetimeSelect : handleSelect}
                />
              )}

              {isDatetime && (
                <div className="border-t border-border sm:border-t-0 sm:border-l">
                  <TimePicker
                    popover={false}
                    value={
                      currentValue instanceof Date ? currentValue : undefined
                    }
                    onChange={handleDatetimeTimeChange}
                    granularity={timeGranularity}
                    hourCycle={timeCycle}
                    ariaLabel="Time of day"
                    size={resolvedSize}
                  />
                </div>
              )}
            </div>

            {applyMode === "confirm" && (
              <div className="flex items-center justify-between gap-2 border-t border-border p-3">
                <p
                  aria-live="polite"
                  className={cn(
                    "truncate text-muted-foreground",
                    textSize[resolvedSize],
                  )}
                >
                  {resolveDatePickerLabel(pendingValue, {
                    isDatetime,
                    locale,
                    timeZone,
                    displayFormat,
                    timePattern,
                    placeholder,
                  })}
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="ghost"
                    size={resolvedSize === "lg" ? "default" : "sm"}
                    onClick={closePopover}
                  >
                    Cancel
                  </Button>
                  <Button
                    size={resolvedSize === "lg" ? "default" : "sm"}
                    onClick={handleApply}
                    disabled={!canApply}
                  >
                    Apply
                  </Button>
                </div>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
