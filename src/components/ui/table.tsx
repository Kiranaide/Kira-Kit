"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  IconArrowUp,
  IconArrowDown,
  IconArrowsSort,
  IconInbox,
} from "@tabler/icons-react";
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import {
  isBigIntProp,
  isBooleanProp,
  isNumberProp,
  isObjectProp,
  isStringProp,
  resolveComponentDefaults,
} from "@/lib/component-utils";

type AriaSort = "ascending" | "descending" | "none" | "other";

type TableDensity = "comfortable" | "compact" | "dense";

type SortDirection = "asc" | "desc" | "none";

type Align = "left" | "center" | "right";

const STICKY_CELL = [
  "data-[sticky-cell]:sticky data-[sticky-cell]:z-10",
  // Logical insets so pinning follows dir="rtl".
  "data-[sticky-cell=start]:[inset-inline-start:var(--kt-offset,0px)]",
  "data-[sticky-cell=end]:[inset-inline-end:var(--kt-offset,0px)]",
  "data-[sticky-cell]:bg-[color-mix(in_srgb,var(--muted)_var(--row-tint,0%),var(--table-surface,var(--card)))]",
  "[&[data-sticky-cell=start]:not([data-sticky-inner])]:shadow-[inset_-1px_0_0_var(--border)]",
  "[&[data-sticky-cell=end]:not([data-sticky-inner])]:shadow-[inset_1px_0_0_var(--border)]",
].join(" ");

interface StickyCellProps {
  /** Pin this column. `true` means "start" (left in LTR). */
  stickyColumn?: boolean | "start" | "end";
  /** Offset from the pinned edge, e.g. "48px" or "calc(3rem + 12rem)". */
  stickyOffset?: string;
  /** Draw the divider on the scrolling side. Disable on all but the innermost pinned column. */
  stickyEdge?: boolean;
}

function stickyAttrs(
  { stickyColumn, stickyOffset, stickyEdge = true }: StickyCellProps,
  style?: React.CSSProperties,
) {
  if (!stickyColumn) return { style };

  return {
    "data-sticky-cell": stickyColumn === true ? "start" : stickyColumn,
    "data-sticky-inner": stickyEdge ? undefined : "",
    style: stickyOffset
      ? // Object.assign: TS's CSSProperties type omits the custom-property
        // index signature, so "--kt-offset" must be assigned, not literalized.
        Object.assign({}, style, { "--kt-offset": stickyOffset })
      : style,
  };
}

// border-separate + spacing-0 instead of collapse: collapsed borders are
// painted by the table, not the cell, so they don't travel with sticky cells
// (row lines vanish under the pinned column, the sticky header loses its
// bottom line). Cells own their borders instead.
const tableVariants = cva(
  "w-full caption-bottom border-separate border-spacing-0 text-sm",
  {
    variants: {
      // Density sets padding variables; cells consume them, so per-cell
      // overrides (e.g. px-0) merge cleanly instead of losing to [&_td] rules.
      density: {
        comfortable: "[--cell-px:1rem] [--cell-py:1rem] [--head-h:3rem]",
        compact: "[--cell-px:0.75rem] [--cell-py:0.5rem] [--head-h:2.5rem]",
        dense: "[--cell-px:0.5rem] [--cell-py:0.25rem] [--head-h:2rem]",
      },
      striped: {
        true: "[&_tbody>tr:nth-child(even):not([data-stripe])]:[--kt-stripe:var(--table-stripe,40%)] [&_tbody>tr[data-stripe=even]]:[--kt-stripe:var(--table-stripe,40%)]",
        false: "",
      },
      bordered: {
        true: "[&_th]:border-r [&_td]:border-r [&_tr>*:first-child]:border-l [&_thead>tr:first-child>th]:border-t [&_tbody>tr:last-child>*]:border-b",
        false: "",
      },
    },
    defaultVariants: {
      density: "comfortable",
      striped: false,
      bordered: false,
    },
  },
);

interface TableProps
  extends React.ComponentProps<"table">, VariantProps<typeof tableVariants> {
  striped?: boolean;
  bordered?: boolean;
  density?: TableDensity;
  /** role="grid" promises arrow-key navigation — only set it if you implement that. */
  isGrid?: boolean;
  /** Freeze the header while the body scrolls (give containerClassName a max-h). */
  stickyHeader?: boolean;
  /** Accessible name for the scroll region; makes the wrapper focusable (WCAG 2.1.1). */
  label?: string;
  ariaColCount?: number;
  ariaRowCount?: number;
  containerClassName?: string;
  containerRef?: React.Ref<HTMLDivElement>;
  containerStyle?: React.CSSProperties;
}

const STICKY_SCROLL_PADDING: Record<TableDensity, string> = {
  comfortable: "scroll-pt-12",
  compact: "scroll-pt-10",
  dense: "scroll-pt-8",
};

function Table(input: TableProps) {
  const {
    className,
    containerClassName,
    containerStyle,
    containerRef,
    striped,
    bordered,
    density,
    isGrid,
    stickyHeader,
    label,
    ariaColCount,
    ariaRowCount,
    ...props
  } = resolveComponentDefaults(input, {
    striped: false,
    bordered: false,
    density: "comfortable",
    isGrid: false,
    stickyHeader: false,
  });

  return (
    <div
      ref={containerRef}
      data-slot="table-container"
      role={label ? "region" : undefined}
      aria-label={label}
      tabIndex={label ? 0 : undefined}
      style={containerStyle}
      className={cn(
        "relative w-full overflow-auto",
        stickyHeader && STICKY_SCROLL_PADDING[density],
        label &&
          "rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        containerClassName,
      )}
    >
      <table
        data-slot="table"
        data-striped={striped}
        data-bordered={bordered}
        data-density={density}
        role={isGrid ? "grid" : undefined}
        aria-colcount={ariaColCount}
        aria-rowcount={ariaRowCount}
        className={cn(
          tableVariants({ density, striped, bordered }),
          stickyHeader &&
            // Corner cell (pinned + sticky header) must sit above both the
            // scrolling header cells (z-20) and the pinned body cells (z-10).
            "[&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-20 [&_thead_th]:bg-(--table-surface,var(--card)) [&_thead_th[data-sticky-cell]]:z-30",
          className,
        )}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_th]:border-b", className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn(
        "[&>tr:hover]:[--kt-hover:var(--table-hover,65%)]",
        "[&>tr>*]:border-b [&>tr:last-child>*]:border-b-0",
        className,
      )}
      {...props}
    />
  );
}

function TableFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tfoot
      data-slot="table-footer"
      // Tint via the row model so pinned footer cells match the footer row.
      className={cn(
        "font-medium [&>tr]:[--kt-stripe:50%] [&>tr>*]:border-t",
        className,
      )}
      {...props}
    />
  );
}

interface TableRowProps extends React.ComponentProps<"tr"> {
  isSelected?: boolean;
  isGridRow?: boolean;
  stripe?: "even" | "odd";
}

function TableRow({
  className,
  isSelected,
  isGridRow = false,
  stripe,
  ...props
}: TableRowProps) {
  return (
    <tr
      data-slot="table-row"
      data-state={isSelected ? "selected" : undefined}
      data-stripe={stripe}
      role={isGridRow ? "row" : undefined}
      // aria-selected is only valid on grid/treegrid rows.
      aria-selected={isGridRow ? isSelected : undefined}
      className={cn(
        // Reset so a nested table doesn't inherit its parent row's state.
        "[--kt-stripe:initial] [--kt-hover:initial] [--kt-sel:initial]",
        "[--row-tint:var(--kt-sel,var(--kt-hover,var(--kt-stripe,0%)))]",
        "data-[state=selected]:[--kt-sel:100%]",
        "bg-[color-mix(in_oklab,var(--muted)_var(--row-tint,0%),transparent)] motion-safe:transition-colors",
        className,
      )}
      {...props}
    />
  );
}

interface TableHeadProps
  extends React.ThHTMLAttributes<HTMLTableCellElement>, StickyCellProps {
  scope?: "col" | "row" | "colgroup" | "rowgroup";
  ariaSort?: AriaSort;
  isGridCell?: boolean;
}

function TableHead({
  className,
  scope = "col",
  ariaSort,
  isGridCell = false,
  stickyColumn,
  stickyOffset,
  stickyEdge,
  style,
  ...props
}: TableHeadProps) {
  return (
    <th
      data-slot="table-head"
      {...stickyAttrs({ stickyColumn, stickyOffset, stickyEdge }, style)}
      scope={scope}
      role={isGridCell ? "columnheader" : undefined}
      aria-sort={ariaSort}
      className={cn(
        "h-(--head-h,3rem) px-(--cell-px,1rem) text-left align-middle font-medium text-muted-foreground has-[[role=checkbox]]:pr-0 motion-safe:transition-colors whitespace-nowrap",
        STICKY_CELL,
        className,
      )}
      {...props}
    />
  );
}

interface TableCellProps
  extends React.TdHTMLAttributes<HTMLTableCellElement>, StickyCellProps {
  isGridCell?: boolean;
}

function TableCell({
  className,
  isGridCell = false,
  stickyColumn,
  stickyOffset,
  stickyEdge,
  style,
  ...props
}: TableCellProps) {
  return (
    <td
      data-slot="table-cell"
      {...stickyAttrs({ stickyColumn, stickyOffset, stickyEdge }, style)}
      role={isGridCell ? "gridcell" : undefined}
      className={cn(
        "px-(--cell-px,1rem) py-(--cell-py,1rem) align-middle has-[[role=checkbox]]:pr-0 motion-safe:transition-colors",
        "whitespace-nowrap",
        STICKY_CELL,
        className,
      )}
      {...props}
    />
  );
}

function TableCaption({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableCaptionElement>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("py-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

interface SortableTableHeadProps extends Omit<
  TableHeadProps,
  "onClick" | "aria-sort" | "ariaSort"
> {
  sortState?: SortDirection;
  onSort?: () => void;
  align?: Align;
  /** Column name for the button label when children isn't a plain string. */
  sortLabel?: string;
}

const SORT_TO_ARIA: Record<Exclude<SortDirection, "none">, AriaSort> = {
  asc: "ascending",
  desc: "descending",
};

const SORT_META: Record<
  SortDirection,
  { nextLabel: string; Icon: typeof IconArrowUp; iconClass?: string }
> = {
  asc: { nextLabel: "descending", Icon: IconArrowUp },
  desc: { nextLabel: "clear sort", Icon: IconArrowDown },
  none: {
    nextLabel: "ascending",
    Icon: IconArrowsSort,
    iconClass: "opacity-50",
  },
};

const SORT_ALIGN_CLASSES: Record<Align, string> = {
  left: "justify-start text-left",
  center: "justify-center text-center",
  right: "justify-end text-right",
};

function SortableTableHead({
  className,
  children,
  sortState = "none",
  onSort,
  align,
  sortLabel,
  ...props
}: SortableTableHeadProps) {
  const {
    nextLabel,
    Icon: SortIcon,
    iconClass,
  } = SORT_META[
    sortState === "asc" || sortState === "desc" ? sortState : "none"
  ];

  const name = sortLabel ?? (isStringProp(children) ? children : undefined);

  return (
    <TableHead
      // Padding moves onto the button so the whole cell is the hit target.
      className={cn("px-0", className)}
      // APG: aria-sort belongs on the one sorted header only.
      ariaSort={sortState === "none" ? undefined : SORT_TO_ARIA[sortState]}
      {...props}
    >
      {/* kira-kit-ignore spacing-scale: sort-header icon gap keeps the compact optical metric */}
      <button
        type="button"
        onClick={onSort}
        aria-label={name ? `${name}, sort ${nextLabel}` : `Sort ${nextLabel}`}
        className={cn(
          "flex min-h-(--head-h,3rem) w-full items-center gap-1.5 px-(--cell-px,1rem) font-medium hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-safe:transition-colors",
          SORT_ALIGN_CLASSES[
            align === "center" || align === "right" ? align : "left"
          ],
        )}
      >
        {children}
        <span className="shrink-0 text-muted-foreground" aria-hidden="true">
          {/* kira-kit-ignore spacing-scale: 14px icon optically matches sm/compact controls; documented half-step exception */}
          <SortIcon className={cn("size-3.5", iconClass)} />
        </span>
      </button>
    </TableHead>
  );
}

interface TableEmptyProps extends React.HTMLAttributes<HTMLTableRowElement> {
  colSpan: number;
  message?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

function TableEmpty({
  colSpan,
  message = "No results.",
  icon,
  action,
  className,
  ...props
}: TableEmptyProps) {
  return (
    <tr data-slot="table-empty" className={className} {...props}>
      <TableCell colSpan={colSpan} className="h-32 text-center">
        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <span aria-hidden="true">
            {icon ?? <IconInbox className="size-8 opacity-50" />}
          </span>
          <span className="text-sm">{message}</span>
          {action}
        </div>
      </TableCell>
    </tr>
  );
}

interface TableSkeletonProps extends React.HTMLAttributes<HTMLTableSectionElement> {
  rows?: number;
  columns: number;
}

const TABLE_SKELETON_WIDTHS = [65, 85, 50, 75, 90, 60] as const;

function TableSkeleton({
  rows = 5,
  columns,
  className,
  ...props
}: TableSkeletonProps) {
  return (
    <tbody
      data-slot="table-skeleton"
      aria-hidden="true"
      className={cn(
        "[&>tr>*]:border-b [&>tr:last-child>*]:border-b-0",
        className,
      )}
      {...props}
    >
      {Array.from({ length: rows }, (_, r) => (
        <TableRow key={r}>
          {Array.from({ length: columns }, (__, c) => (
            <TableCell key={c}>
              <div
                className="h-4 rounded bg-muted animate-skeleton-wave motion-reduce:animate-none"
                style={{
                  width: `${TABLE_SKELETON_WIDTHS[(r + c) % TABLE_SKELETON_WIDTHS.length]}%`,
                }}
              />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </tbody>
  );
}

// numeric: "item 2" < "item 10"; base sensitivity: case/accent-insensitive.
const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function compareBigInts(left: bigint, right: bigint) {
  if (left < right) return -1;

  if (left > right) return 1;

  return 0;
}

function compareNumbers(left: number, right: number) {
  const leftNaN = Number.isNaN(left);
  const rightNaN = Number.isNaN(right);

  if (leftNaN && rightNaN) return 0;

  if (leftNaN) return 1;

  if (rightNaN) return -1;

  if (left === right) return 0;

  return left < right ? -1 : 1;
}

function compareValues<Value>(a: Value, b: Value): number {
  if (isNumberProp(a) && isNumberProp(b)) return compareNumbers(a, b);

  if (isBigIntProp(a) && isBigIntProp(b)) return compareBigInts(a, b);

  if (a instanceof Date && b instanceof Date)
    return compareNumbers(a.getTime(), b.getTime());

  if (isBooleanProp(a) && isBooleanProp(b)) return Number(a) - Number(b);

  return collator.compare(String(a), String(b));
}

const NEXT_SORT_DIR: Record<SortDirection, SortDirection> = {
  asc: "desc",
  desc: "none",
  none: "asc",
};

function useTableSort<T>(
  data: T[],
  initial?: { key: keyof T; dir: SortDirection },
) {
  const [sortKey, setSortKey] = React.useState<keyof T | null>(
    initial?.key ?? null,
  );

  const [sortDir, setSortDir] = React.useState<SortDirection>(
    initial?.dir ?? "none",
  );

  const sorted = React.useMemo(() => {
    if (!sortKey || sortDir === "none") return data;
    const sign = sortDir === "asc" ? 1 : -1;

    return data.slice().sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];

      // Empty values stay last in BOTH directions (previously flipped to first on desc).
      if (av == null && bv == null) return 0;

      if (av == null) return 1;

      if (bv == null) return -1;

      return sign * compareValues(av, bv);
    });
  }, [data, sortKey, sortDir]);

  const toggle = React.useCallback(
    (key: keyof T) => {
      if (sortKey !== key) {
        setSortKey(key);
        setSortDir("asc");

        return;
      }

      setSortDir((prev) =>
        prev === "asc" || prev === "desc" ? NEXT_SORT_DIR[prev] : "asc",
      );
    },
    [sortKey],
  );

  return { sorted, sortKey, sortDir, toggle };
}

function useRowSelection<T>(rows: T[], getId: (row: T) => string) {
  const [selected, setSelected] = React.useState<Set<string>>(() => new Set());

  const ids = React.useMemo(() => rows.map(getId), [rows, getId]);
  const idSet = React.useMemo(() => new Set(ids), [ids]);

  // Compare by content, not array identity: an inline getId / columns array
  // otherwise produces a new `ids` every render and an extra render pass.
  const idsKey = ids.join("\u0000");
  const [prevKey, setPrevKey] = React.useState(idsKey);

  if (idsKey !== prevKey) {
    setPrevKey(idsKey);
    setSelected((prev) => {
      let changed = false;
      const next = new Set<string>();

      for (const id of prev) {
        if (idSet.has(id)) next.add(id);
        else changed = true;
      }

      return changed ? next : prev;
    });
  }

  let selectedCount = 0;

  for (const id of ids) if (selected.has(id)) selectedCount++;
  const isAllSelected = ids.length > 0 && selectedCount === ids.length;
  const isSomeSelected = selectedCount > 0 && !isAllSelected;

  const toggle = React.useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);

      if (!next.delete(id)) next.add(id);

      return next;
    });
  }, []);

  const toggleAll = React.useCallback(() => {
    setSelected((prev) =>
      ids.length > 0 && ids.every((id) => prev.has(id))
        ? new Set()
        : new Set(ids),
    );
  }, [ids]);

  const clear = React.useCallback(() => setSelected(new Set()), []);

  return {
    selected,
    selectedCount,
    isAllSelected,
    isSomeSelected,
    toggle,
    toggleAll,
    clear,
  };
}

const STORAGE_PREFIX = "kira-table:";
const storageListeners = new Set<() => void>();

function subscribeStorage(cb: () => void) {
  storageListeners.add(cb);
  window.addEventListener("storage", cb);

  return () => {
    storageListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function readRaw(key: string | null): string | null {
  if (!key) return null;

  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parseDensity(raw: string | null): TableDensity | undefined {
  if (!raw) return undefined;

  try {
    const d: unknown = JSON.parse(raw)?.density;

    return d === "comfortable" || d === "compact" || d === "dense"
      ? d
      : undefined;
  } catch {
    return undefined;
  }
}

function parseStoredRecord(raw: string | null) {
  if (!raw) return {};

  try {
    const parsed: unknown = JSON.parse(raw);

    return isObjectProp(parsed) && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function useDensityPersistence(
  persistKey: string | undefined,
  density: TableDensity | undefined,
) {
  const storageKey = persistKey ? `${STORAGE_PREFIX}${persistKey}` : null;

  // Server snapshot is null, so hydration matches; the client then re-renders
  // with the stored value instead of reading localStorage during render.
  const raw = React.useSyncExternalStore(
    subscribeStorage,
    () => readRaw(storageKey),
    () => null,
  );

  // Only persist *changes* to the prop. Writing on mount would overwrite the
  // user's stored choice with the default every page load.
  const prevDensity = React.useRef(density);
  React.useEffect(() => {
    if (!storageKey || !density || prevDensity.current === density) return;
    prevDensity.current = density;

    try {
      const record = parseStoredRecord(localStorage.getItem(storageKey));
      localStorage.setItem(
        storageKey,
        JSON.stringify({ ...record, version: 1, density }),
      );
      storageListeners.forEach((l) => l()); // same-tab "storage" events don't fire
    } catch {
      // Storage unavailable — never crash the table.
    }
  }, [storageKey, density]);

  return parseDensity(raw);
}

interface KiraTableColumn<T> {
  key: keyof T;
  header: React.ReactNode;
  align?: Align;
  /** Pin to the left. Pinned columns should be leading and contiguous. */
  stickyColumn?: boolean;
  /** CSS width. Required on every pinned column except the last, to offset the next one. */
  width?: string;
  sortable?: boolean;
  /** Custom cell renderer; defaults to the stringified value ("—" when empty). */
  cell?: (row: T) => React.ReactNode;
}

interface KiraTableProps<T> {
  columns: KiraTableColumn<T>[];
  data: T[];
  caption?: React.ReactNode;
  density?: TableDensity;
  striped?: boolean;
  bordered?: boolean;
  stickyHeader?: boolean;
  label?: string;
  loading?: boolean;
  loadingRows?: number;
  empty?: React.ReactNode;
  selectable?: boolean;
  getRowId?: (row: T) => string;
  onSelectionChange?: (ids: string[]) => void;
  defaultSort?: { key: keyof T; dir: SortDirection };
  /** Persist the density preference under this localStorage key. */
  persistKey?: string;
  className?: string;
  containerClassName?: string;
}

const SELECT_COL_WIDTH = "3rem"; // matches w-12 on the select cells
const SELECT_CELL_CLASS = "w-12 min-w-12 max-w-12 px-0 text-center";

const ALIGN_CLASSES: Partial<Record<Align, string>> = {
  center: "text-center",
  right: "text-right tabular-nums",
};

const alignClass = (a?: Align) =>
  a === "center" || a === "right" ? ALIGN_CLASSES[a] : undefined;

const headerText = <T,>(col: KiraTableColumn<T>) =>
  isStringProp(col.header) ? col.header : String(col.key);

const widthStyle = (
  width: string | undefined,
  exact: boolean,
): React.CSSProperties | undefined =>
  width
    ? { width, minWidth: width, maxWidth: exact ? width : undefined }
    : undefined;

const formatCell = <Value,>(v: Value) =>
  v == null || v === "" ? "—" : String(v);

function getPinnedColumns<T>(
  columns: KiraTableColumn<T>[],
  selectable: boolean,
) {
  const sticky = columns.filter((c) => c.stickyColumn);
  const select = selectable && sticky.length > 0;
  const widths: string[] = select ? [SELECT_COL_WIDTH] : [];
  const byKey = new Map<keyof T, StickyCellProps>();

  sticky.forEach((col, i) => {
    const isLast = i === sticky.length - 1;
    byKey.set(col.key, {
      stickyColumn: true,
      stickyOffset: widths.length ? `calc(${widths.join(" + ")})` : undefined,
      stickyEdge: isLast,
    });

    if (col.width) widths.push(col.width);
    else if (!isLast && import.meta.env.DEV) {
      console.warn(
        `[KiraTable] Pinned column "${String(col.key)}" needs a \`width\` so later pinned columns can be offset.`,
      );
    }
  });

  return { select, byKey };
}

function useKiraTableState<T>({
  columns,
  data,
  density,
  getRowId,
  onSelectionChange,
  defaultSort,
  persistKey,
  selectable,
}: KiraTableProps<T> & { selectable: boolean }) {
  const storedDensity = useDensityPersistence(persistKey, density);
  const effectiveDensity = storedDensity ?? density ?? "comfortable";

  const idOf = React.useCallback(
    (row: T) => {
      if (getRowId) return getRowId(row);
      const firstColumn = columns[0];

      return firstColumn ? String(row[firstColumn.key]) : "";
    },
    [getRowId, columns],
  );

  const { sorted, sortKey, sortDir, toggle } = useTableSort(data, defaultSort);

  const {
    selected,
    isAllSelected,
    isSomeSelected,
    toggle: toggleRow,
    toggleAll,
  } = useRowSelection(sorted, idOf);

  const selectAllChecked: boolean | "indeterminate" =
    isAllSelected || (isSomeSelected ? "indeterminate" : false);

  // React 19.2 stable: an inline onSelectionChange no longer re-fires the effect.
  const emitSelection = React.useEffectEvent((next: Set<string>) =>
    onSelectionChange?.([...next]),
  );

  const lastEmitted = React.useRef(selected);
  // skips the mount (and StrictMode re-mount) emit
  React.useEffect(() => {
    if (lastEmitted.current === selected) return;
    lastEmitted.current = selected;
    emitSelection(selected);
  }, [selected]);

  // Debounced sr-only sort announcement (WCAG 4.1.3), only after user action.
  const userSorted = React.useRef(false);
  const [announce, setAnnounce] = React.useState("");

  const sortMessage = React.useEffectEvent(() => {
    const col = columns.find((c) => c.key === sortKey);

    if (!col || sortDir === "none") return "Sort cleared";

    return `Sorted by ${headerText(col)}, ${sortDir === "asc" ? "ascending" : "descending"}`;
  });

  React.useEffect(() => {
    if (!userSorted.current) return;
    const t = setTimeout(() => setAnnounce(sortMessage()), 400);

    return () => clearTimeout(t);
  }, [sortKey, sortDir]);

  const onSort = React.useCallback(
    (key: keyof T) => {
      userSorted.current = true;
      toggle(key);
    },
    [toggle],
  );

  // Pinned layout: the select column pins with the data columns, and each
  // pinned column is offset by the widths of those before it.
  const pin = React.useMemo(
    () => getPinnedColumns(columns, selectable),
    [columns, selectable],
  );

  return {
    effectiveDensity,
    idOf,
    sorted,
    sortKey,
    sortDir,
    onSort,
    selected,
    selectAllChecked,
    toggleRow,
    toggleAll,
    announce,
    pin,
    totalCols: columns.length + (selectable ? 1 : 0),
  };
}

function KiraTableHeader<T>({
  selectable,
  isEmpty,
  pin,
  selectAllChecked,
  toggleAll,
  columns,
  sortKey,
  sortDir,
  onSort,
}: {
  selectable: boolean;
  isEmpty: boolean;
  pin: { select: boolean; byKey: Map<keyof T, StickyCellProps> };
  selectAllChecked: boolean | "indeterminate";
  toggleAll: () => void;
  columns: KiraTableColumn<T>[];
  sortKey: keyof T | null;
  sortDir: SortDirection;
  onSort: (key: keyof T) => void;
}) {
  return (
    <TableHeader>
      <TableRow>
        {selectable && (
          <TableHead
            className={SELECT_CELL_CLASS}
            stickyColumn={pin.select}
            stickyEdge={false}
          >
            <Checkbox
              aria-label="Select all rows"
              checked={selectAllChecked}
              disabled={isEmpty}
              onCheckedChange={() => toggleAll()}
            />
          </TableHead>
        )}
        {columns.map((col) => {
          const sticky = pin.byKey.get(col.key);
          const style = widthStyle(col.width, !!sticky);

          return col.sortable ? (
            <SortableTableHead
              key={String(col.key)}
              {...sticky}
              style={style}
              align={col.align}
              sortLabel={headerText(col)}
              sortState={sortKey === col.key ? sortDir : "none"}
              onSort={() => onSort(col.key)}
            >
              {col.header}
            </SortableTableHead>
          ) : (
            <TableHead
              key={String(col.key)}
              {...sticky}
              style={style}
              className={alignClass(col.align)}
            >
              {col.header}
            </TableHead>
          );
        })}
      </TableRow>
    </TableHeader>
  );
}

function KiraTableRefetchBar({ visible }: { visible: boolean }) {
  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      data-slot="table-refetch-bar"
      className="pointer-events-none absolute inset-x-0 top-0 z-30 h-1 overflow-hidden bg-primary/20"
    >
      <div className="h-full w-1/2 bg-primary animate-shimmer motion-reduce:animate-none" />
    </div>
  );
}

function KiraTableBody<T>({
  sorted,
  totalCols,
  empty,
  idOf,
  selected,
  selectable,
  isRefetching,
  animateReveal,
  pin,
  toggleRow,
  columns,
}: {
  sorted: T[];
  totalCols: number;
  empty: React.ReactNode;
  idOf: (row: T) => string;
  selected: Set<string>;
  selectable: boolean;
  isRefetching: boolean;
  animateReveal: boolean;
  pin: { select: boolean; byKey: Map<keyof T, StickyCellProps> };
  toggleRow: (id: string) => void;
  columns: KiraTableColumn<T>[];
}) {
  return (
    <TableBody
      className={cn(
        isRefetching && "opacity-60 motion-safe:transition-opacity",
        animateReveal && "motion-safe:animate-table-reveal",
      )}
    >
      {sorted.length === 0 ? (
        <TableEmpty colSpan={totalCols} message={empty} />
      ) : (
        sorted.map((row) => {
          const id = idOf(row);
          const isSel = selected.has(id);

          return (
            <TableRow key={id} isSelected={selectable ? isSel : undefined}>
              {selectable && (
                <TableCell
                  className={SELECT_CELL_CLASS}
                  stickyColumn={pin.select}
                  stickyEdge={false}
                >
                  <Checkbox
                    aria-label={`Select row ${id}`}
                    checked={isSel}
                    onCheckedChange={() => toggleRow(id)}
                  />
                </TableCell>
              )}
              {columns.map((col) => {
                const sticky = pin.byKey.get(col.key);

                return (
                  <TableCell
                    key={String(col.key)}
                    {...sticky}
                    style={widthStyle(col.width, !!sticky)}
                    className={alignClass(col.align)}
                  >
                    {col.cell ? col.cell(row) : formatCell(row[col.key])}
                  </TableCell>
                );
              })}
            </TableRow>
          );
        })
      )}
    </TableBody>
  );
}

function KiraTable<T>(inputProps: KiraTableProps<T>) {
  const props = resolveComponentDefaults(inputProps, {
    loading: false,
    loadingRows: 5,
    selectable: false,
  });

  const {
    effectiveDensity,
    idOf,
    sorted,
    sortKey,
    sortDir,
    onSort,
    selected,
    selectAllChecked,
    toggleRow,
    toggleAll,
    announce,
    pin,
    totalCols,
  } = useKiraTableState(props);

  const showInitialSkeleton = props.loading && sorted.length === 0;
  const isRefetching = props.loading && sorted.length > 0;
  const [wasSkeleton, setWasSkeleton] = React.useState(showInitialSkeleton);
  const [animateReveal, setAnimateReveal] = React.useState(false);

  if (showInitialSkeleton !== wasSkeleton) {
    setWasSkeleton(showInitialSkeleton);
    setAnimateReveal(wasSkeleton && !showInitialSkeleton);
  }

  return (
    <div className="relative min-w-0">
      <output className="sr-only" aria-live="polite">
        {announce}
      </output>
      <KiraTableRefetchBar visible={isRefetching} />
      <Table
        density={effectiveDensity}
        striped={props.striped}
        bordered={props.bordered}
        stickyHeader={props.stickyHeader}
        label={props.label}
        aria-busy={props.loading || undefined}
        className={props.className}
        containerClassName={props.containerClassName}
      >
        {props.caption && <TableCaption>{props.caption}</TableCaption>}
        <KiraTableHeader
          selectable={props.selectable}
          isEmpty={sorted.length === 0}
          pin={pin}
          selectAllChecked={selectAllChecked}
          toggleAll={toggleAll}
          columns={props.columns}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={onSort}
        />
        {showInitialSkeleton ? (
          <TableSkeleton rows={props.loadingRows} columns={totalCols} />
        ) : (
          <KiraTableBody
            sorted={sorted}
            totalCols={totalCols}
            empty={props.empty}
            idOf={idOf}
            selected={selected}
            selectable={props.selectable}
            isRefetching={isRefetching}
            animateReveal={animateReveal}
            pin={pin}
            toggleRow={toggleRow}
            columns={props.columns}
          />
        )}
      </Table>
    </div>
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
  SortableTableHead,
  TableEmpty,
  TableSkeleton,
  KiraTable,
  useTableSort,
  useRowSelection,
  tableVariants,
};

export type {
  TableProps,
  TableRowProps,
  TableHeadProps,
  TableCellProps,
  StickyCellProps,
  SortableTableHeadProps,
  TableEmptyProps,
  TableSkeletonProps,
  KiraTableColumn,
  KiraTableProps,
  TableDensity,
  SortDirection,
  AriaSort,
};
