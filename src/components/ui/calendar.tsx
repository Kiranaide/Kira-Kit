/* kira-kit-ignore-file spacing-scale: calendar day-grid and picker chrome keep compact optical metrics (documented non-change) */
/* kira-kit-ignore-file arbitrary-values: sub-12px weekday/week-number micro type (documented exception) */
"use client";

import * as React from "react";
import {
  DayPicker,
  dateMatchModifiers,
  useDayPicker,
  type ClassNames,
  type DateRange,
  type DayButtonProps,
  type DayPickerProps,
  type Matcher,
  type MonthCaptionProps,
} from "react-day-picker";
import { TZDate } from "@date-fns/tz";
import { cva } from "class-variance-authority";
import {
  addDays,
  addMonths,
  endOfMonth,
  format,
  isSameDay,
  setMonth,
  setYear,
  startOfDay,
  startOfMonth,
  type Locale,
} from "date-fns";
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconX,
} from "@tabler/icons-react";
import { cn } from "cn";
import { isObjectProp } from "@/lib/component-utils";

const calendarNavigationIcons = {
  left: IconChevronLeft,
  right: IconChevronRight,
  up: IconChevronUp,
  down: IconChevronDown,
};

/*                                    Types                                   */

type CalendarSize = "sm" | "default" | "lg";

type CalendarMode = "single" | "multiple" | "range";

type WeekStartsOn = 0 | 1 | 2 | 3 | 4 | 5 | 6;

interface CalendarMarker {
  /** Days that get this marker (any DayPicker matcher). */
  match: Matcher | Matcher[];
  /** Appended to the day's accessible name and shown in the legend. */
  label: string;
  tone?: "default" | "success" | "warning" | "destructive";
}

interface CalendarBaseProps {
  size?: CalendarSize;
  /** Days that cannot be selected. Accepts any DayPicker matcher (function, Date, range, dayOfWeek…). */
  disabled?: Matcher | Matcher[];
  minDate?: Date;
  maxDate?: Date;
  /** Uncontrolled initial month. Defaults to the selection, then today. */
  defaultMonth?: Date;
  /** Controlled displayed month. */
  month?: Date;
  onMonthChange?: (month: Date) => void;
  numberOfMonths?: number;
  /** Defaults to `true` for one month, `false` for multi-month layouts. */
  showOutsideDays?: boolean;
  locale?: Locale;
  weekStartsOn?: WeekStartsOn;
  /** IANA time zone, e.g. "America/New_York". */
  timeZone?: string;
  markers?: CalendarMarker[];
  /** Defaults to `true` when markers are provided. */
  showLegend?: boolean;
  showTodayButton?: boolean;
  todayLabel?: string;
  showWeekNumber?: boolean;
  fixedWeeks?: boolean;
  autoFocus?: boolean;
  /** Month transition animation. The keyframes ship with the calendar registry item's CSS. */
  animate?: boolean;
  "aria-label"?: string;
  /** Live-region content announced politely by DayPicker. Defaults to an sr-only selection summary. */
  footer?: React.ReactNode;
  /** Extra controls rendered below the grid, next to "Today". */
  actions?: React.ReactNode;
  className?: string;
  classNames?: Partial<ClassNames>;
}

interface CalendarSingleProps extends CalendarBaseProps {
  mode?: "single";
  selected?: Date;
  onSelect?: (date: Date | undefined) => void;
  required?: boolean;
}

interface CalendarMultipleProps extends CalendarBaseProps {
  mode: "multiple";
  selected?: Date[];
  onSelect?: (dates: Date[] | undefined) => void;
  required?: boolean;
  min?: number;
  max?: number;
}

interface CalendarRangeProps extends CalendarBaseProps {
  mode: "range";
  selected?: DateRange;
  onSelect?: (range: DateRange | undefined) => void;
  required?: boolean;
  minNights?: number;
  maxNights?: number;
  /** Reset the range when it would include a disabled day. */
  excludeDisabled?: boolean;
  /** Start a fresh range when clicking after a completed one. */
  resetOnSelect?: boolean;
}

type CalendarProps =
  CalendarSingleProps | CalendarMultipleProps | CalendarRangeProps;

/*                                 Size tokens                                */

const calendarSizeConfig = {
  sm: {
    root: "p-2",
    text: "text-xs",
    cell: "size-7 text-xs",
    weekday: "h-6 w-7 text-[10px]",
    caption: "h-7",
    nav: "size-6",
    navIcon: "size-3.5",
    toggle: "h-5 min-w-10 px-1.5 text-[11px]",
    grid: "h-8 text-[11px]",
  },
  default: {
    root: "p-3",
    text: "text-sm",
    cell: "size-9 text-sm",
    weekday: "h-7 w-9 text-xs",
    caption: "h-9",
    nav: "size-7",
    navIcon: "size-4",
    toggle: "h-7 min-w-12 px-2.5 text-xs",
    grid: "h-10 text-xs",
  },
  lg: {
    root: "p-4",
    text: "text-base",
    cell: "size-11 text-base",
    weekday: "h-8 w-11 text-sm",
    caption: "h-10",
    nav: "size-8",
    navIcon: "size-5",
    toggle: "h-8 min-w-14 px-3 text-sm",
    grid: "h-12 text-sm",
  },
} as const;

const markerToneClass: Record<NonNullable<CalendarMarker["tone"]>, string> = {
  default: "bg-muted-foreground",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  destructive: "bg-destructive",
};

/*                                  Variants                                  */

const calendarButtonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "hover:bg-muted",
        selected: "bg-primary text-primary-foreground hover:bg-primary/90",
      },
      size: {
        sm: "h-6 text-xs",
        default: "h-8 text-sm",
        lg: "h-10 text-base",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

const toggleButtonVariants = cva(
  "flex h-7 min-w-16 items-center justify-center rounded px-2 text-xs font-medium transition-[color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  {
    variants: {
      active: {
        true: "bg-background font-bold text-primary shadow-sm ring-1 ring-black/5 dark:ring-white/10",
        false:
          "text-muted-foreground hover:bg-background/50 hover:text-foreground",
      },
    },
    defaultVariants: { active: false },
  },
);

const gridCellVariants = cva(
  "h-10 rounded-lg text-xs font-medium transition-[color,background-color,box-shadow,opacity] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-not-allowed aria-disabled:line-through aria-disabled:opacity-40 aria-disabled:hover:bg-transparent",
  {
    variants: {
      state: {
        default: "text-muted-foreground hover:bg-muted hover:text-foreground",
        selected:
          "bg-primary font-bold text-primary-foreground shadow-sm ring-1 ring-primary",
        today:
          "border border-primary bg-primary/5 font-bold text-primary hover:bg-primary/10",
        outside: "font-normal text-muted-foreground/50 hover:bg-muted",
      },
    },
    defaultVariants: { state: "default" },
  },
);

/*                                   Helpers                                  */

/** Start of "today", in the given IANA time zone when provided. */
function getToday(timeZone?: string): Date {
  return startOfDay(timeZone ? TZDate.tz(timeZone) : new Date());
}

/** Date-only ISO string (yyyy-MM-dd). Safe for forms/APIs; maps 1:1 to Temporal.PlainDate later. */
function toISODate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function isDateRange(value: unknown): value is DateRange {
  return (
    !!value &&
    isObjectProp(value) &&
    !(value instanceof Date) &&
    "from" in value
  );
}

interface FormatDateValueOptions {
  locale?: Locale;
  timeZone?: string;
  /** date-fns pattern. When omitted, uses Intl (locale-aware, incl. formatRange). */
  pattern?: string;
  placeholder?: string;
}

/** UTC day index for DST-safe calendar-day arithmetic and comparisons. */
function toDayIndex(date: Date): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
}

function isValidDate(date: Date | undefined): date is Date {
  return date instanceof Date && Number.isFinite(date.getTime());
}

function formatDateValue(
  value: Date | DateRange | undefined,
  { locale, timeZone, pattern, placeholder = "" }: FormatDateValueOptions = {},
): string {
  if (!value) return placeholder;

  const intl = new Intl.DateTimeFormat(locale?.code, {
    dateStyle: "medium",
    timeZone,
  });

  const fmt = (d: Date) =>
    pattern ? format(d, pattern, { locale }) : intl.format(d);

  if (value instanceof Date)
    return isValidDate(value) ? fmt(value) : placeholder;

  if (!isValidDate(value.from)) return placeholder;

  if (!isValidDate(value.to)) return `${fmt(value.from)} – …`;

  return pattern
    ? `${fmt(value.from)} – ${fmt(value.to)}`
    : intl.formatRange(value.from, value.to);
}

function getSelectionAnchor(props: CalendarProps): Date | undefined {
  switch (props.mode) {
    case "range":
      return props.selected?.from;
    case "multiple":
      return props.selected?.[0];
    default:
      return props.selected;
  }
}

/** Keeps Tab inside an overlay container. */
function trapFocus(event: React.KeyboardEvent<HTMLElement>) {
  if (event.key !== "Tab") return;

  const nodes = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not([disabled]):not([tabindex="-1"]), [tabindex="0"]',
    ),
  );

  if (nodes.length === 0) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/*                                   Context                                  */

interface ResolvedMarker extends CalendarMarker {
  key: string;
}

interface CalendarContextValue {
  size: CalendarSize;
  mode: CalendarMode;
  locale?: Locale;
  minDate?: Date;
  maxDate?: Date;
  markers: ResolvedMarker[];
  /** Range mode: the picked start while the range has no end yet. */
  pendingFrom: Date | undefined;
  /** Range mode: the day the pointer is over (hover preview end). */
  hoveredDay: Date | undefined;
}

const CalendarContext = React.createContext<CalendarContextValue | null>(null);

function useCalendarContext() {
  const ctx = React.useContext(CalendarContext);

  if (!ctx)
    throw new Error("Calendar sub-components must render inside <Calendar>.");

  return ctx;
}

/*                         DayPicker custom components                        */
/* (module-level so their identity is stable — no remounts on every render)   */

function CalendarChevron({
  orientation = "down",
  className,
}: {
  orientation?: "up" | "down" | "left" | "right";
  className?: string;
  size?: number;
  disabled?: boolean;
}) {
  const { size } = useCalendarContext();

  const Icon = calendarNavigationIcons[orientation ?? "down"];

  return (
    <Icon
      aria-hidden
      className={cn(calendarSizeConfig[size].navIcon, className)}
    />
  );
}

function getDateBandPosition(
  a: number,
  b: number,
  day: number,
): "start" | "middle" | "end" | undefined {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  if (day > lo && day < hi) return "middle";

  if (day === lo && day !== hi) return "start";

  if (day === hi && day !== lo) return "end";

  return undefined;
}

function getCalendarHoverBand(
  mode: CalendarMode,
  pendingFrom: Date | undefined,
  hoveredDay: Date | undefined,
  disabled: boolean | undefined,
  day: Date,
): "start" | "middle" | "end" | undefined {
  if (mode !== "range" || !pendingFrom || !hoveredDay || disabled)
    return undefined;

  return getDateBandPosition(
    toDayIndex(pendingFrom),
    toDayIndex(hoveredDay),
    toDayIndex(day),
  );
}

// oxlint-disable-next-line eslint/complexity -- Pure JSX presentation keeps these related slots and accessibility attributes together.
function CalendarDayButton({
  day,
  modifiers,
  className,
  children,
  ...props
}: DayButtonProps) {
  const { mode, markers, pendingFrom, hoveredDay } = useCalendarContext();
  const ref = React.useRef<HTMLButtonElement>(null);

  // We render our own <button>, so mirror DayPicker's focus management.
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  const isRangeEdge =
    mode === "range" && (modifiers.range_start || modifiers.range_end);

  const isSolid = mode === "range" ? isRangeEdge : modifiers.selected;

  // Hover preview: while the range waits for its end, paint the band between
  // the picked start and the hovered day (DayPicker v10 has no built-in preview).
  const hoverBand = getCalendarHoverBand(
    mode,
    pendingFrom,
    hoveredDay,
    modifiers.disabled,
    day.date,
  );

  const isHoverEdge = hoverBand === "start" || hoverBand === "end";
  const activeMarkers = markers.filter((m) => modifiers[m.key]);
  const markerText = activeMarkers.map((m) => m.label).join(", ");
  const baseLabel = props["aria-label"];

  return (
    <button
      ref={ref}
      {...props}
      aria-label={
        baseLabel && markerText ? `${baseLabel}, ${markerText}` : baseLabel
      }
      className={cn(
        "relative inline-flex size-full items-center justify-center rounded-md font-normal tabular-nums outline-none transition-colors",
        "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
        {
          "text-muted-foreground/50": modifiers.outside,
          "font-semibold text-primary": modifiers.today,
          "rounded-none text-foreground hover:bg-primary/15":
            modifiers.range_middle,
          "rounded-none bg-primary/10": hoverBand === "middle",
          "bg-primary/10": isHoverEdge,
          "bg-primary font-medium text-primary-foreground hover:bg-primary/90":
            isSolid,
          "cursor-not-allowed text-muted-foreground line-through opacity-50 hover:bg-transparent":
            modifiers.disabled,
        },
        className,
      )}
    >
      {children}
      {!baseLabel && markerText && (
        <span className="sr-only">, {markerText}</span>
      )}
      {modifiers.today && (
        // currentColor → primary normally, primary-foreground when selected
        <span
          aria-hidden
          className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-current"
        />
      )}
      {activeMarkers.length > 0 && (
        <span aria-hidden className="absolute top-1 right-1 flex gap-0.5">
          {activeMarkers.slice(0, 3).map((m) => (
            <span
              key={m.key}
              className={cn(
                "size-1 rounded-full ring-1 ring-background",
                markerToneClass[m.tone ?? "default"],
              )}
            />
          ))}
        </span>
      )}
    </button>
  );
}

const CAPTION_TOGGLE_CLASS =
  "inline-flex items-center justify-center rounded-md font-medium text-foreground transition-colors hover:bg-background/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-background aria-expanded:font-semibold aria-expanded:text-primary aria-expanded:shadow-sm";

function handleCaptionOverlayKeyDown(
  event: React.KeyboardEvent<HTMLDivElement>,
  close: () => void,
) {
  if (event.key === "Escape") {
    // preventDefault stops the surrounding native popover from closing too.
    event.preventDefault();
    event.stopPropagation();
    close();

    return;
  }

  trapFocus(event);
}

function MonthCaptionOverlay({
  overlayId,
  view,
  date,
  size,
  locale,
  minDate,
  maxDate,
  displayIndex,
  openedFrom,
  goToMonth,
  close,
}: {
  overlayId: string;
  view: "month" | "year";
  date: Date;
  size: CalendarSize;
  locale: Locale | undefined;
  minDate: Date | undefined;
  maxDate: Date | undefined;
  displayIndex: number;
  openedFrom: React.RefObject<"month" | "year">;
  goToMonth: (month: Date) => void;
  close: () => void;
}) {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- The composite popup delegates bubbling keyboard navigation and focus trapping from its buttons.
    <div
      id={overlayId}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The native popover already owns visibility; this ARIA dialog provides the custom focus-trapped popup semantics.
      role="dialog"
      aria-label={view === "month" ? "Choose month" : "Choose year"}
      className="absolute inset-0 z-20 flex rounded-md bg-popover"
      onKeyDown={(event) => handleCaptionOverlayKeyDown(event, close)}
    >
      <MonthYearPicker
        value={date}
        defaultView={view}
        size={size}
        locale={locale}
        minDate={minDate}
        maxDate={maxDate}
        autoFocus
        onClose={close}
        className="size-full rounded-md border-0 shadow-none"
        onChange={(picked, part) => {
          // In multi-month layouts, keep the clicked caption's month in place.
          goToMonth(addMonths(startOfMonth(picked), -displayIndex));

          if (part === "month" || openedFrom.current === "year") close();
        }}
      />
    </div>
  );
}

function CalendarMonthCaption({
  calendarMonth,
  displayIndex,
  children,
  className,
  ...divProps
}: MonthCaptionProps) {
  const { goToMonth } = useDayPicker();
  const { size, locale, minDate, maxDate } = useCalendarContext();
  const overlayId = React.useId();
  const [view, setView] = React.useState<"month" | "year" | null>(null);
  const openedFrom = React.useRef<"month" | "year">("month");
  const monthButtonRef = React.useRef<HTMLButtonElement>(null);
  const yearButtonRef = React.useRef<HTMLButtonElement>(null);
  const date = calendarMonth.date;

  const toggle = (next: "month" | "year") => {
    openedFrom.current = next;
    setView((current) => (current === next ? null : next));
  };

  const close = () => {
    const target =
      openedFrom.current === "year" ? yearButtonRef : monthButtonRef;

    setView(null);
    requestAnimationFrame(() => target.current?.focus());
  };

  const toggleClass = cn(calendarSizeConfig[size].toggle, CAPTION_TOGGLE_CLASS);

  return (
    <div {...divProps} className={className}>
      {/* Keep DayPicker's caption label: the grid's aria-labelledby and month-change announcements use it. */}
      <span className="sr-only">{children}</span>

      <div className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/50 p-0.5">
        <button
          ref={monthButtonRef}
          type="button"
          aria-expanded={view === "month"}
          aria-controls={view ? overlayId : undefined}
          aria-label={`Choose month, ${format(date, "LLLL", { locale })}`}
          onClick={() => toggle("month")}
          className={toggleClass}
        >
          {format(date, "LLL", { locale })}
        </button>
        <span aria-hidden className="h-4 w-px bg-border" />
        <button
          ref={yearButtonRef}
          type="button"
          aria-expanded={view === "year"}
          aria-controls={view ? overlayId : undefined}
          aria-label={`Choose year, ${format(date, "yyyy", { locale })}`}
          onClick={() => toggle("year")}
          className={toggleClass}
        >
          {format(date, "yyyy", { locale })}
        </button>
      </div>

      {view && (
        <MonthCaptionOverlay
          overlayId={overlayId}
          view={view}
          date={date}
          size={size}
          locale={locale}
          minDate={minDate}
          maxDate={maxDate}
          displayIndex={displayIndex}
          openedFrom={openedFrom}
          goToMonth={goToMonth}
          close={close}
        />
      )}
    </div>
  );
}

/*                               MonthYearPicker                              */

interface MonthYearPickerProps {
  value?: Date;
  /** `part` tells you whether a month or a year was picked. */
  onChange?: (date: Date, part: "month" | "year") => void;
  onClose?: () => void;
  size?: CalendarSize;
  defaultView?: "month" | "year";
  minDate?: Date;
  maxDate?: Date;
  locale?: Locale;
  autoFocus?: boolean;
  className?: string;
}

interface GridCell {
  key: string;
  label: string;
  ariaLabel: string;
  selected: boolean;
  current: boolean;
  outside: boolean;
  disabled: boolean;
  value: number;
}

const GRID_KEY_DELTA = new Map([
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
  ["ArrowUp", -3],
  ["ArrowDown", 3],
]);

const TWELVE = Array.from({ length: 12 }, (_, i) => i);

function getCalendarDaySnapshot(): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return today.getTime();
}

function subscribeToCalendarDay(onStoreChange: () => void) {
  if (typeof document === "undefined") return () => undefined;
  let active = true;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const schedule = () => {
    if (!active) return;
    const now = new Date();
    const nextDay = new Date(now);
    nextDay.setHours(24, 0, 0, 0);
    timeoutId = setTimeout(
      () => {
        if (!active) return;
        onStoreChange();
        schedule();
      },
      nextDay.getTime() - now.getTime() + 1,
    );
  };

  const onVisibilityChange = () => {
    if (document.visibilityState !== "visible") return;
    clearTimeout(timeoutId);
    onStoreChange();
    schedule();
  };

  schedule();
  document.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    active = false;
    clearTimeout(timeoutId);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

function useCalendarToday(): Date {
  const day = React.useSyncExternalStore(
    subscribeToCalendarDay,
    getCalendarDaySnapshot,
    getCalendarDaySnapshot,
  );

  return new Date(day);
}

function useDisplayedCalendarYear(value: Date | undefined, now: Date) {
  const [displayYear, setDisplayYear] = React.useState(() =>
    (value ?? now).getFullYear(),
  );

  const valueYear = value?.getFullYear();
  const [previousValueYear, setPreviousValueYear] = React.useState(valueYear);

  if (!Object.is(valueYear, previousValueYear)) {
    setPreviousValueYear(valueYear);

    if (valueYear !== undefined) setDisplayYear(valueYear);
  }

  return { displayYear, setDisplayYear };
}

function getYearBounds(
  view: "month" | "year",
  displayYear: number,
  minDate: Date | undefined,
  maxDate: Date | undefined,
) {
  const startDecade = Math.floor(displayYear / 10) * 10;
  const minYear = minDate?.getFullYear();
  const maxYear = maxDate?.getFullYear();

  const prevDisabled =
    minYear !== undefined &&
    (view === "year" ? startDecade <= minYear : displayYear - 1 < minYear);

  const nextDisabled =
    maxYear !== undefined &&
    (view === "year" ? startDecade + 10 > maxYear : displayYear + 1 > maxYear);

  return { startDecade, minYear, maxYear, prevDisabled, nextDisabled };
}

function useMonthYearNavigation({
  value,
  onChange,
  defaultView = "month",
  minDate,
  maxDate,
  autoFocus = false,
}: MonthYearPickerProps) {
  const [view, setView] = React.useState<"month" | "year">(defaultView);
  const cellRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const pendingFocus = React.useRef(autoFocus);
  const now = useCalendarToday();
  const { displayYear, setDisplayYear } = useDisplayedCalendarYear(value, now);

  const { startDecade, minYear, maxYear, prevDisabled, nextDisabled } =
    getYearBounds(view, displayYear, minDate, maxDate);

  const handleMonthClick = React.useCallback(
    (monthIndex: number) => {
      onChange?.(
        setMonth(setYear(value ?? new Date(), displayYear), monthIndex),
        "month",
      );
    },
    [value, onChange, displayYear],
  );

  const handleYearClick = React.useCallback(
    (year: number) => {
      onChange?.(setYear(value ?? new Date(), year), "year");
      setDisplayYear(year);
      setView("month");
      pendingFocus.current = true;
    },
    [value, onChange, setDisplayYear],
  );

  const page = (direction: -1 | 1, moveFocusIntoGrid = false) => {
    if (direction < 0 ? prevDisabled : nextDisabled) return;
    pendingFocus.current = moveFocusIntoGrid;
    setDisplayYear((y) => y + direction * (view === "year" ? 10 : 1));
  };

  const consumePendingFocus = () => {
    const pending = pendingFocus.current;
    pendingFocus.current = false;

    return pending;
  };

  const focusAt = (index: number) => cellRefs.current[index]?.focus();

  return {
    consumePendingFocus,
    focusAt,
    view,
    setView,
    cellRefs,
    now,
    displayYear,
    startDecade,
    minYear,
    maxYear,
    prevDisabled,
    nextDisabled,
    handleMonthClick,
    handleYearClick,
    page,
  };
}

function buildMonthYearCells({
  view,
  displayYear,
  startDecade,
  minYear,
  maxYear,
  value,
  now,
  minDate,
  maxDate,
  locale,
}: Pick<MonthYearPickerProps, "value" | "minDate" | "maxDate" | "locale"> & {
  view: "month" | "year";
  displayYear: number;
  startDecade: number;
  minYear: number | undefined;
  maxYear: number | undefined;
  now: Date;
}): GridCell[] {
  return view === "month"
    ? TWELVE.map((m) => {
        const d = new Date(displayYear, m, 1);

        return {
          key: `m-${m}`,
          label: format(d, "LLL", { locale }),
          ariaLabel: format(d, "LLLL yyyy", { locale }),
          selected:
            !!value &&
            value.getFullYear() === displayYear &&
            value.getMonth() === m,
          current: now.getFullYear() === displayYear && now.getMonth() === m,
          outside: false,
          disabled:
            (!!minDate && endOfMonth(d).getTime() < minDate.getTime()) ||
            (!!maxDate && d.getTime() > maxDate.getTime()),
          value: m,
        };
      })
    : TWELVE.map((i) => {
        const year = startDecade - 1 + i;

        return {
          key: `y-${year}`,
          label: String(year),
          ariaLabel: String(year),
          selected: value?.getFullYear() === year,
          current: now.getFullYear() === year,
          outside: year < startDecade || year > startDecade + 9,
          disabled:
            (minYear !== undefined && year < minYear) ||
            (maxYear !== undefined && year > maxYear),
          value: year,
        };
      });
}

function handleMonthYearGridKeyDown(
  event: React.KeyboardEvent,
  focusCell: (index: number) => void,
  focusIndex: number,
  page: (direction: -1 | 1, moveFocusIntoGrid?: boolean) => void,
) {
  const delta = GRID_KEY_DELTA.get(event.key);

  if (delta !== undefined) {
    event.preventDefault();
    focusCell(focusIndex + delta);
  } else if (event.key === "Home") {
    event.preventDefault();
    focusCell(0);
  } else if (event.key === "End") {
    event.preventDefault();
    focusCell(11);
  } else if (event.key === "PageUp" || event.key === "PageDown") {
    event.preventDefault();
    page(event.key === "PageUp" ? -1 : 1, true);
  }
}

function useMonthYearGridFocus({
  view,
  displayYear,
  startDecade,
  cells,
  consumePendingFocus,
  focusAt,
  page,
}: {
  view: "month" | "year";
  displayYear: number;
  startDecade: number;
  cells: GridCell[];
  consumePendingFocus: () => boolean;
  focusAt: (index: number) => void;
  page: (direction: -1 | 1, moveFocusIntoGrid?: boolean) => void;
}) {
  // Roving tabindex, derived per grid page (no effect needed to reset it).
  const gridKey = `${view}:${view === "month" ? displayYear : startDecade}`;

  const fallbackFocus =
    [
      cells.findIndex((c) => c.selected),
      cells.findIndex((c) => c.current),
      cells.findIndex((c) => !c.disabled),
    ].find((i) => i >= 0) ?? 0;

  const [focusState, setFocusState] = React.useState({
    key: gridKey,
    index: fallbackFocus,
  });

  const focusIndex =
    focusState.key === gridKey ? focusState.index : fallbackFocus;

  React.useEffect(() => {
    if (consumePendingFocus()) focusAt(focusIndex);
  });

  const focusCell = (index: number) => {
    const next = Math.max(0, Math.min(11, index));
    setFocusState({ key: gridKey, index: next });
    focusAt(next);
  };

  const onGridKeyDown = (event: React.KeyboardEvent) =>
    handleMonthYearGridKeyDown(event, focusCell, focusIndex, page);

  return { focusIndex, setFocusState, gridKey, onGridKeyDown };
}

function getGridCellState(cell: GridCell) {
  if (cell.selected) return "selected" as const;

  if (cell.current) return "today" as const;

  if (cell.outside) return "outside" as const;

  return "default" as const;
}

interface MonthYearPickerHeaderProps {
  page: (direction: -1 | 1, moveFocusIntoGrid?: boolean) => void;
  prevDisabled: boolean;
  navClass: string;
  navIconClass: string;
  view: "month" | "year";
  setView: React.Dispatch<React.SetStateAction<"month" | "year">>;
  startDecade: number;
  displayYear: number;
  nextDisabled: boolean;
  onClose?: () => void;
}

function MonthYearPickerHeader({
  page,
  prevDisabled,
  navClass,
  navIconClass,
  view,
  setView,
  startDecade,
  displayYear,
  nextDisabled,
  onClose,
}: MonthYearPickerHeaderProps) {
  const unit = view === "year" ? "decade" : "year";

  const headerNavClass = cn(
    navClass,
    "flex items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    "aria-disabled:pointer-events-none aria-disabled:opacity-40",
  );

  return (
    <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-2">
      <button
        type="button"
        onClick={() => page(-1)}
        aria-disabled={prevDisabled || undefined}
        aria-label={`Previous ${unit}`}
        className={headerNavClass}
      >
        <IconChevronLeft aria-hidden className={navIconClass} />
      </button>

      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
        role="group"
        aria-label="Picker view"
        className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1"
      >
        <button
          type="button"
          aria-pressed={view === "month"}
          onClick={() => setView("month")}
          className={toggleButtonVariants({ active: view === "month" })}
        >
          Month
        </button>
        <span aria-hidden className="mx-0.5 h-4 w-px bg-border" />
        <button
          type="button"
          aria-pressed={view === "year"}
          onClick={() => setView("year")}
          className={toggleButtonVariants({ active: view === "year" })}
        >
          {view === "year" ? `${startDecade}–${startDecade + 9}` : displayYear}
        </button>
      </div>

      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => page(1)}
          aria-disabled={nextDisabled || undefined}
          aria-label={`Next ${unit}`}
          className={headerNavClass}
        >
          <IconChevronRight aria-hidden className={navIconClass} />
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close month and year picker"
            className={headerNavClass}
          >
            <IconX aria-hidden className={navIconClass} />
          </button>
        )}
      </div>
    </div>
  );
}

function MonthYearPickerGrid({
  view,
  displayYear,
  startDecade,
  cells,
  cellRefs,
  focusIndex,
  gridKey,
  gridClass,
  onGridKeyDown,
  setFocusState,
  onSelectCell,
}: {
  view: "month" | "year";
  displayYear: number;
  startDecade: number;
  cells: GridCell[];
  cellRefs: React.RefObject<Array<HTMLButtonElement | null>>;
  focusIndex: number;
  gridKey: string;
  gridClass: string;
  onGridKeyDown: (event: React.KeyboardEvent) => void;
  setFocusState: React.Dispatch<
    React.SetStateAction<{ key: string; index: number }>
  >;
  onSelectCell: (value: number) => void;
}) {
  return (
    <div className="flex flex-1 items-center p-3">
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- The composite popup delegates bubbling keyboard navigation and focus trapping from its buttons. */}
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
        role="group"
        aria-label={
          view === "month"
            ? `Months of ${displayYear}`
            : `Years ${startDecade}–${startDecade + 9}`
        }
        onKeyDown={onGridKeyDown}
        className="grid w-full grid-cols-3 gap-2"
      >
        {cells.map((cell, i) => (
          <button
            key={cell.key}
            ref={(el) => {
              cellRefs.current[i] = el;
            }}
            type="button"
            tabIndex={i === focusIndex ? 0 : -1}
            aria-label={cell.ariaLabel}
            aria-pressed={cell.selected}
            aria-current={cell.current ? "date" : undefined}
            // aria-disabled (not disabled) keeps the cell focusable for keyboard users
            aria-disabled={cell.disabled || undefined}
            onFocus={() => setFocusState({ key: gridKey, index: i })}
            onClick={() => {
              if (!cell.disabled) onSelectCell(cell.value);
            }}
            className={cn(
              gridCellVariants({ state: getGridCellState(cell) }),
              gridClass,
            )}
          >
            {cell.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function MonthYearPicker(props: MonthYearPickerProps) {
  const {
    value,
    size = "default",
    minDate,
    maxDate,
    locale,
    className,
  } = props;

  const sizeConfig = calendarSizeConfig[size];
  const nav = useMonthYearNavigation(props);
  const { view, displayYear, startDecade, minYear, maxYear, now } = nav;

  const cells = buildMonthYearCells({
    view,
    displayYear,
    startDecade,
    minYear,
    maxYear,
    value,
    now,
    minDate,
    maxDate,
    locale,
  });

  const { focusIndex, setFocusState, gridKey, onGridKeyDown } =
    useMonthYearGridFocus({ ...nav, cells });

  return (
    <div
      data-slot="month-year-picker"
      className={cn(
        "flex w-70 flex-col rounded-xl border border-border bg-popover shadow-lg",
        className,
      )}
    >
      <MonthYearPickerHeader
        page={nav.page}
        prevDisabled={nav.prevDisabled}
        navClass={sizeConfig.nav}
        navIconClass={sizeConfig.navIcon}
        view={view}
        setView={nav.setView}
        startDecade={startDecade}
        displayYear={displayYear}
        nextDisabled={nav.nextDisabled}
        onClose={props.onClose}
      />

      <MonthYearPickerGrid
        view={view}
        displayYear={displayYear}
        startDecade={startDecade}
        cells={cells}
        cellRefs={nav.cellRefs}
        focusIndex={focusIndex}
        gridKey={gridKey}
        gridClass={sizeConfig.grid}
        onGridKeyDown={onGridKeyDown}
        setFocusState={setFocusState}
        onSelectCell={
          view === "month" ? nav.handleMonthClick : nav.handleYearClick
        }
      />
    </div>
  );
}

/*                                  Calendar                                  */

function buildBaseDisabledMatchers(
  minDate: Date | undefined,
  maxDate: Date | undefined,
  disabled: Matcher | Matcher[] | undefined,
) {
  const list: Matcher[] = [];

  if (minDate) list.push({ before: minDate });

  if (maxDate) list.push({ after: maxDate });

  if (disabled) list.push(...(Array.isArray(disabled) ? disabled : [disabled]));

  return list.length > 0 ? list : undefined;
}

function buildRangeEndDisabledMatcher(
  pendingFrom: Date | undefined,
  minNights: number,
  maxNights: number | undefined,
  excludeDisabled: boolean,
  baseDisabledMatchers: Matcher[] | undefined,
) {
  if (!pendingFrom) return undefined;

  if (!excludeDisabled && !maxNights && minNights === 0) return undefined;

  const fromDay = startOfDay(pendingFrom);
  const fromIndex = toDayIndex(fromDay);
  const maxSpanDays = maxNights ?? undefined;

  // Disabled-day lookup over a bounded window around the pending start.
  let disabledDayIndices: Set<number> | undefined;

  if (excludeDisabled && baseDisabledMatchers) {
    disabledDayIndices = new Set<number>();

    for (let offset = -400; offset <= 400; offset += 1) {
      const probe = addDays(fromDay, offset);

      // Skip probes that the base matchers already reject on bounds —
      // dateMatchModifiers doesn't consult startMonth/endMonth.
      if (dateMatchModifiers(probe, baseDisabledMatchers)) {
        disabledDayIndices.add(toDayIndex(probe));
      }
    }
  }

  return (day: Date) => {
    const dayIndex = toDayIndex(day);
    const lo = Math.min(fromIndex, dayIndex);
    const hi = Math.max(fromIndex, dayIndex);

    if (maxSpanDays !== undefined && hi - lo > maxSpanDays) return true;

    if (disabledDayIndices) {
      for (let d = lo; d <= hi; d += 1) {
        if (d !== fromIndex && disabledDayIndices.has(d)) return true;
      }
    }

    return false;
  };
}

function getPendingRange(props: CalendarProps) {
  if (props.mode !== "range") {
    return {
      pendingFrom: undefined,
      minNights: 0,
      maxNights: undefined,
      excludeDisabled: false,
    };
  }

  const selected = props.selected;

  return {
    pendingFrom: selected?.from && !selected.to ? selected.from : undefined,
    minNights: props.minNights ?? 0,
    maxNights: props.maxNights,
    excludeDisabled: props.excludeDisabled ?? false,
  };
}

function useCalendarNavigation(props: CalendarProps) {
  const {
    defaultMonth,
    timeZone,
    month: monthProp,
    onMonthChange,
    minDate,
    maxDate,
    disabled,
  } = props;

  const [uncontrolledMonth, setUncontrolledMonth] = React.useState<Date>(() =>
    startOfMonth(
      defaultMonth ?? getSelectionAnchor(props) ?? getToday(timeZone),
    ),
  );

  const month = monthProp ?? uncontrolledMonth;

  const handleMonthChange = (next: Date) => {
    if (monthProp === undefined) setUncontrolledMonth(next);
    onMonthChange?.(next);
  };

  const baseDisabledMatchers = React.useMemo(
    () => buildBaseDisabledMatchers(minDate, maxDate, disabled),
    [minDate, maxDate, disabled],
  );

  const { pendingFrom, minNights, maxNights, excludeDisabled } =
    getPendingRange(props);

  const validEndMatcher = React.useMemo<Matcher | undefined>(
    () =>
      buildRangeEndDisabledMatcher(
        pendingFrom,
        minNights,
        maxNights,
        excludeDisabled,
        baseDisabledMatchers,
      ),
    [pendingFrom, minNights, maxNights, excludeDisabled, baseDisabledMatchers],
  );

  const disabledMatchers = React.useMemo(() => {
    const list = baseDisabledMatchers ? [...baseDisabledMatchers] : [];

    if (validEndMatcher) list.push(validEndMatcher);

    return list.length > 0 ? list : undefined;
  }, [baseDisabledMatchers, validEndMatcher]);

  return {
    month,
    handleMonthChange,
    baseDisabledMatchers,
    disabledMatchers,
    pendingFrom,
  };
}

function useCalendarHover() {
  const [hoveredDay, setHoveredDay] = React.useState<Date | undefined>(
    undefined,
  );

  // Native delegation on the calendar root: day cells carry data-day
  // (YYYY-MM-DD). Synthetic mouseenter needs React's over/out pairing,
  // which is fragile under automated pointers; raw listeners are not. A
  // ref callback re-attaches them whenever the wrapper node is replaced.
  const hoveredRef = React.useRef<Date | undefined>(undefined);

  const rootRefCallback = React.useCallback((el: HTMLDivElement | null) => {
    if (!el) return;

    const parse = (target: EventTarget | null): Date | undefined => {
      const cell =
        target instanceof Element
          ? target.closest<HTMLElement>("[data-day]")
          : null;

      const value = cell?.dataset.day;

      if (!value) return undefined;

      const [y, m, d] = value.split("-").map(Number);

      if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
        return undefined;
      }

      return new Date(y, m - 1, d);
    };

    const onOver = (event: MouseEvent) => {
      const day = parse(event.target);
      const prev = hoveredRef.current;

      if (prev?.getTime() === day?.getTime()) return;
      hoveredRef.current = day;
      setHoveredDay(day);
    };

    const onOut = (event: MouseEvent) => {
      if (parse(event.relatedTarget)) return;

      if (parse(event.target)) {
        hoveredRef.current = undefined;
        setHoveredDay(undefined);
      }
    };

    el.addEventListener("mouseover", onOver);
    el.addEventListener("mouseout", onOut);

    return () => {
      el.removeEventListener("mouseover", onOver);
      el.removeEventListener("mouseout", onOut);
    };
  }, []);

  return { hoveredDay, rootRefCallback };
}

function resolveCalendarMarkers(markers: CalendarMarker[] | undefined) {
  const resolvedMarkers: ResolvedMarker[] = (markers ?? []).map((m, i) => ({
    ...m,
    key: `marker${i}`,
  }));

  const markerModifiers: Record<string, Matcher | Matcher[]> = {};
  const seen = new Set<string>();
  const legendItems: ResolvedMarker[] = [];

  for (const m of resolvedMarkers) {
    markerModifiers[m.key] = m.match;
    const id = `${m.tone ?? "default"}:${m.label}`;

    if (!seen.has(id)) {
      seen.add(id);
      legendItems.push(m);
    }
  }

  return { resolvedMarkers, markerModifiers, legendItems };
}

function getSelectionSummary(
  props: CalendarProps,
  locale: Locale | undefined,
  timeZone: string | undefined,
) {
  if (props.mode === "multiple") {
    return props.selected?.length
      ? `${props.selected.length} dates selected`
      : "";
  }

  return formatDateValue(props.selected, { locale, timeZone });
}

function getCalendarClassNames(
  sizeConfig: (typeof calendarSizeConfig)[CalendarSize],
  classNamesProp?: Partial<ClassNames>,
): Partial<ClassNames> {
  const navButtonClass = cn(
    sizeConfig.nav,
    "pointer-events-auto inline-flex items-center justify-center rounded-md text-muted-foreground transition-colors",
    "hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    "disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40",
  );

  return {
    root: cn("relative w-fit", sizeConfig.text),
    months: "relative flex flex-col gap-4 sm:flex-row",
    month: "relative flex flex-col gap-2",
    month_caption: cn("flex items-center justify-center", sizeConfig.caption),
    nav: cn(
      "pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between",
      sizeConfig.caption,
    ),
    button_previous: navButtonClass,
    button_next: navButtonClass,
    month_grid: "border-collapse",
    weekdays: "flex",
    weekday: cn(
      sizeConfig.weekday,
      "flex items-center justify-center font-medium text-muted-foreground",
    ),
    week: "mt-1 flex",
    week_number_header: cn(
      sizeConfig.weekday,
      "flex items-center justify-center text-muted-foreground",
    ),
    week_number: cn(
      sizeConfig.cell,
      "flex items-center justify-center text-[0.7em] text-muted-foreground",
    ),
    day: cn(sizeConfig.cell, "relative p-0 text-center"),
    day_button: "",
    // Day visuals are computed in CalendarDayButton from modifiers; cells only paint the range band.
    selected: "",
    today: "",
    outside: "",
    disabled: "",
    focused: "",
    range_start: "rounded-l-md bg-primary/10",
    range_middle: "bg-primary/10",
    range_end: "rounded-r-md bg-primary/10",
    hidden: "invisible",
    // Month transition classes — styled by the calendar item's registry CSS,
    // so `animate` works without importing react-day-picker/style.css.
    weeks_before_enter: "kira-calendar-weeks-before-enter",
    weeks_before_exit: "kira-calendar-weeks-before-exit",
    weeks_after_enter: "kira-calendar-weeks-after-enter",
    weeks_after_exit: "kira-calendar-weeks-after-exit",
    caption_before_enter: "kira-calendar-caption-before-enter",
    caption_before_exit: "kira-calendar-caption-before-exit",
    caption_after_enter: "kira-calendar-caption-after-enter",
    caption_after_exit: "kira-calendar-caption-after-exit",
    ...classNamesProp,
  };
}

function buildDayPickerProps(
  props: CalendarProps,
  month: Date,
  handleMonthChange: (next: Date) => void,
  disabledMatchers: Matcher[] | undefined,
  markerModifiers: Record<string, Matcher | Matcher[]>,
  classNames: Partial<ClassNames>,
  selectionSummary: string,
): DayPickerProps {
  const {
    numberOfMonths = 1,
    showOutsideDays = numberOfMonths === 1,
    autoFocus = false,
    animate = false,
  } = props;

  const common = {
    month,
    onMonthChange: handleMonthChange,
    startMonth: props.minDate,
    endMonth: props.maxDate,
    disabled: disabledMatchers,
    modifiers: markerModifiers,
    locale: props.locale,
    weekStartsOn: props.weekStartsOn,
    timeZone: props.timeZone,
    numberOfMonths,
    showOutsideDays,
    fixedWeeks: props.fixedWeeks,
    showWeekNumber: props.showWeekNumber,
    autoFocus,
    animate,
    "aria-label": props["aria-label"],
    footer: props.footer ?? <span className="sr-only">{selectionSummary}</span>,
    classNames,
    components: {
      Chevron: CalendarChevron,
      DayButton: CalendarDayButton,
      MonthCaption: CalendarMonthCaption,
    },
  };

  // The public API is a strict discriminated union. DayPicker additionally discriminates on
  // `required: true`, so this one internal assertion is localized here.
  switch (props.mode) {
    case "range":
      // SAFETY: the switch narrows props to CalendarRangeProps, so mode/
      // selected/onSelect pairs match DayPicker's range branch.
      return {
        ...common,
        mode: "range",
        selected: props.selected,
        onSelect: props.onSelect,
        required: props.required,
        min: props.minNights,
        max: props.maxNights,
        excludeDisabled: props.excludeDisabled,
        resetOnSelect: props.resetOnSelect,
      } as DayPickerProps;
    case "multiple":
      // SAFETY: narrowed to CalendarMultipleProps; multiple-mode prop pairs
      // match DayPicker's multiple branch.
      return {
        ...common,
        mode: "multiple",
        selected: props.selected,
        onSelect: props.onSelect,
        required: props.required,
        min: props.min,
        max: props.max,
      } as DayPickerProps;
    default:
      // SAFETY: narrowed to CalendarSingleProps; single-mode prop pairs match
      // DayPicker's single branch.
      return {
        ...common,
        mode: "single",
        selected: props.selected,
        onSelect: props.onSelect,
        required: props.required,
      } as DayPickerProps;
  }
}

function selectTodayMultiple(
  selected: Date[] | undefined,
  max: number | undefined,
  today: Date,
  onSelect: ((dates: Date[] | undefined) => void) | undefined,
) {
  const current = selected ?? [];
  const atMax = max !== undefined && current.length >= max;

  if (!atMax && !current.some((d) => isSameDay(d, today))) {
    onSelect?.([...current, today]);
  }
}

function handleTodaySelection(
  handleMonthChange: (next: Date) => void,
  today: Date,
  props: CalendarProps,
) {
  handleMonthChange(startOfMonth(today));

  switch (props.mode) {
    case "range":
      props.onSelect?.(
        props.minNights
          ? { from: today, to: undefined }
          : { from: today, to: today },
      );
      break;
    case "multiple":
      selectTodayMultiple(props.selected, props.max, today, props.onSelect);
      break;

    default:
      props.onSelect?.(today);
  }
}

function CalendarFooter({
  shouldShowLegend,
  legendItems,
  showTodayButton,
  actions,
  handleToday,
  todayDisabled,
  todayLabel,
  textClass,
}: {
  shouldShowLegend: boolean;
  legendItems: ResolvedMarker[];
  showTodayButton: boolean;
  actions: React.ReactNode;
  handleToday: () => void;
  todayDisabled: boolean;
  todayLabel: string;
  textClass: string;
}) {
  if (!shouldShowLegend && !showTodayButton && !actions) return null;

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
      {shouldShowLegend && (
        <ul
          aria-label="Legend"
          className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground"
        >
          {legendItems.map((m) => (
            <li key={m.key} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn(
                  "size-1.5 rounded-full",
                  markerToneClass[m.tone ?? "default"],
                )}
              />
              {m.label}
            </li>
          ))}
        </ul>
      )}
      {(showTodayButton || actions) && (
        <div className="flex items-center gap-2">
          {showTodayButton && (
            <button
              type="button"
              onClick={handleToday}
              disabled={todayDisabled}
              className={cn(
                "flex-1 rounded-md py-1.5 font-medium transition-colors hover:bg-muted",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "disabled:pointer-events-none disabled:opacity-40",
                textClass,
              )}
            >
              {todayLabel}
            </button>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}

function Calendar(props: CalendarProps) {
  const {
    size = "default",
    locale,
    timeZone,
    markers,
    showTodayButton = true,
    todayLabel = "Today",
  } = props;

  const mode: CalendarMode = props.mode ?? "single";
  const sizeConfig = calendarSizeConfig[size];

  const nav = useCalendarNavigation(props);

  const { resolvedMarkers, markerModifiers, legendItems } = React.useMemo(
    () => resolveCalendarMarkers(markers),
    [markers],
  );

  const { hoveredDay, rootRefCallback } = useCalendarHover();

  const contextValue = React.useMemo<CalendarContextValue>(
    () => ({
      size,
      mode,
      locale,
      minDate: props.minDate,
      maxDate: props.maxDate,
      markers: resolvedMarkers,
      pendingFrom: nav.pendingFrom,
      hoveredDay,
    }),
    [
      size,
      mode,
      locale,
      props.minDate,
      props.maxDate,
      resolvedMarkers,
      nav.pendingFrom,
      hoveredDay,
    ],
  );

  const dayPickerProps = buildDayPickerProps(
    props,
    nav.month,
    nav.handleMonthChange,
    nav.disabledMatchers,
    markerModifiers,
    getCalendarClassNames(sizeConfig, props.classNames),
    getSelectionSummary(props, locale, timeZone),
  );

  const today = getToday(timeZone);

  return (
    <CalendarContext.Provider value={contextValue}>
      <div
        ref={rootRefCallback}
        data-slot="calendar"
        className={cn("w-fit", sizeConfig.root, props.className)}
      >
        <DayPicker {...dayPickerProps} />

        <CalendarFooter
          shouldShowLegend={
            props.showLegend !== false && legendItems.length > 0
          }
          legendItems={legendItems}
          showTodayButton={showTodayButton}
          actions={props.actions}
          handleToday={() =>
            handleTodaySelection(nav.handleMonthChange, today, props)
          }
          todayDisabled={
            !!nav.baseDisabledMatchers &&
            dateMatchModifiers(today, nav.baseDisabledMatchers)
          }
          todayLabel={todayLabel}
          textClass={sizeConfig.text}
        />
      </div>
    </CalendarContext.Provider>
  );
}

export {
  Calendar,
  MonthYearPicker,
  calendarSizeConfig,
  calendarButtonVariants,
  toggleButtonVariants,
  gridCellVariants,
  formatDateValue,
  getToday,
  toISODate,
  isDateRange,
};

export type {
  CalendarProps,
  CalendarSingleProps,
  CalendarMultipleProps,
  CalendarRangeProps,
  CalendarMarker,
  CalendarSize,
  MonthYearPickerProps,
};
