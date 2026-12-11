"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { useVirtualizer } from "@tanstack/react-virtual";

import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  IconCheck,
  IconChevronUp,
  IconChevronDown,
  IconX,
  IconSearch,
  IconLoader2,
} from "@tabler/icons-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { isStringProp, resolveComponentDefaults } from "@/lib/component-utils";

const Select = SelectPrimitive.Root;

type SelectSize = "xs" | "sm" | "default" | "lg" | "xl";

const COMBOBOX_SIZE_CLASSES: Record<SelectSize, string> = {
  xs: "min-h-7 px-2",
  sm: "min-h-8 px-3",
  default: "min-h-9 px-4",
  lg: "min-h-10 px-5",
  xl: "min-h-11 px-5",
};

const COMBOBOX_VARIANT_CLASSES = {
  default: "border-input dark:bg-input/30 dark:hover:bg-input/50",
  ghost: "border-transparent hover:bg-muted",
  outline: "border-input bg-transparent hover:bg-muted/50",
} as const;

const COMBOBOX_ITEM_CLASSES = cn(
  "group flex w-full items-center gap-2 rounded-md px-2 py-1.5 min-h-8 text-sm outline-none cursor-pointer",
  "data-highlighted:bg-accent data-highlighted:text-accent-foreground",
  "data-selected:font-medium",
  "data-disabled:opacity-50 data-disabled:pointer-events-none data-disabled:cursor-not-allowed",
);

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  );
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn("flex flex-1 text-left", className)}
      {...props}
    />
  );
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: SelectPrimitive.Trigger.Props & {
  size?: SelectSize;
}) {
  return (
    // kira-kit-ignore spacing-scale: value-to-icon optical gap inside the trigger
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "flex w-full items-center justify-between rounded-lg border border-input bg-transparent py-1 text-sm transition-colors select-none gap-2",
        "dark:bg-input/30 dark:hover:bg-input/50",
        "focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-[3px]",
        "data-placeholder:text-muted-foreground",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 aria-invalid:ring-[3px]",
        "data-[size=xs]:h-7 data-[size=xs]:px-2 data-[size=sm]:h-8 data-[size=sm]:px-3 data-[size=default]:h-9 data-[size=default]:px-4 data-[size=lg]:h-10 data-[size=lg]:px-5 data-[size=xl]:h-11 data-[size=xl]:px-5",
        "*:data-[slot=select-value]:flex *:data-[slot=select-value]:gap-1.5 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:items-center",
        "[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon
        data-slot="select-icon"
        render={
          <IconChevronDown className="text-muted-foreground size-4 pointer-events-none transition-transform motion-reduce:transition-none data-popup-open:rotate-180" />
        }
      />
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "start",
  alignOffset = 0,
  alignItemWithTrigger = false,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger"
  >) {
  const reducedMotion = useReducedMotion();

  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        data-slot="select-positioner"
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        alignItemWithTrigger={alignItemWithTrigger}
        className="isolate z-50"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "bg-popover text-popover-foreground ring-foreground/10 min-w-36 rounded-lg p-1 shadow-md ring-1 duration-100 relative isolate z-50 max-h-(--available-height) w-(--anchor-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto",
            !reducedMotion &&
              "data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
            className,
          )}
          {...props}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List data-slot="select-list">
            {children}
          </SelectPrimitive.List>
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectLabel({
  className,
  ...props
}: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={cn("text-muted-foreground px-2 py-1.5 text-xs", className)}
      {...props}
    />
  );
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground gap-2 rounded-md px-2 py-1.5 pr-8 min-h-8 text-sm [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText
        data-slot="select-item-text"
        className="flex flex-1 gap-2 shrink-0 whitespace-nowrap"
      >
        {children}
      </SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator
        data-slot="select-item-indicator"
        render={
          <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center" />
        }
      >
        <IconCheck className="pointer-events-none" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

function SelectSeparator({
  className,
  ...props
}: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("bg-border -mx-1 my-1 h-px pointer-events-none", className)}
      {...props}
    />
  );
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
  return (
    <SelectPrimitive.ScrollUpArrow
      data-slot="select-scroll-up-button"
      className={cn(
        "bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4 top-0 w-full",
        className,
      )}
      {...props}
    >
      <IconChevronUp />
    </SelectPrimitive.ScrollUpArrow>
  );
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
  return (
    <SelectPrimitive.ScrollDownArrow
      data-slot="select-scroll-down-button"
      className={cn(
        "bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4 bottom-0 w-full",
        className,
      )}
      {...props}
    >
      <IconChevronDown />
    </SelectPrimitive.ScrollDownArrow>
  );
}

interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface GroupedSelectOption<T extends SelectOption = SelectOption> {
  label: string;
  options: T[];
}

function isGroupedOptions<T extends SelectOption>(
  options: T[] | GroupedSelectOption<T>[],
): options is GroupedSelectOption<T>[] {
  const first = options[0];

  return first !== undefined && !("value" in first) && "options" in first;
}

function flattenOptions<T extends SelectOption>(
  options: T[] | GroupedSelectOption<T>[],
): T[] {
  if (isGroupedOptions(options)) {
    return options.flatMap((group) => group.options);
  }

  return options;
}

/**
 * Accepts the `string[]` shorthand (`["Data1", "Data2"]`) alongside option
 * objects and groups; strings become `{ value: label, label }`.
 */
function normalizeOptions<T extends SelectOption>(
  options: T[] | GroupedSelectOption<T>[] | readonly string[],
): T[] | GroupedSelectOption<T>[] {
  const flat: T[] = [];
  const groups: GroupedSelectOption<T>[] = [];

  for (const option of options) {
    if (isStringProp(option)) {
      // SAFETY: T extends SelectOption, and { value: option, label: option }
      // satisfies that shape for the string-shorthand path.
      flat.push({ value: option, label: option } as T);
    } else if ("value" in option) {
      flat.push(option);
    } else {
      groups.push(option);
    }
  }

  return groups.length ? groups : flat;
}

function subsequenceMatch(label: string, query: string): boolean {
  let li = 0;
  const l = label.toLowerCase();
  const q = query.toLowerCase();

  for (let qi = 0; qi < q.length; qi++) {
    li = l.indexOf(q[qi], li);

    if (li === -1) {
      return false;
    }

    li++;
  }

  return true;
}

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = React.useState<T>(value);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

const SUBSEQUENCE_FILTER = (item: SelectOption, query: string) =>
  subsequenceMatch(item.label, query);

const EMPTY_MULTI_VALUE: string[] = [];

function KiraSelect<T extends SelectOption = SelectOption>(
  input: KiraSelectProps<T>,
) {
  const props = resolveComponentDefaults(input, KIRA_SELECT_DEFAULTS);
  const ctrl = useKiraSelectController(props);

  const rootValue =
    ctrl.currentValue ?? (props.multiple ? EMPTY_MULTI_VALUE : null);

  return (
    <ComboboxPrimitive.Root
      id={props.id}
      readOnly={props.readOnly}
      multiple={props.multiple}
      items={ctrl.collection}
      /* SAFETY: createItems() makes the primitive's Value the derived string, matching the KiraSelect contract. */
      value={rootValue as never}
      /* SAFETY: handler receives derived string values; runtime shape is guarded in the handler body. */
      onValueChange={ctrl.handleValueChange as never}
      inputValue={ctrl.isOpen ? ctrl.inputValue : ctrl.closedLabel}
      onInputValueChange={ctrl.setInputValue}
      /* SAFETY: filter receives source items (T) per the collection contract; `null` disables internal filtering for async. */
      filter={(props.async ? null : SUBSEQUENCE_FILTER) as never}
      virtualized={props.virtualized}
      disabled={props.disabled}
      required={props.required}
      name={props.name}
      onOpenChange={ctrl.setIsOpen}
    >
      <SelectFieldTrigger
        props={props}
        selectedOptions={ctrl.selectedOptions}
        closedLabel={ctrl.closedLabel}
        isOpen={ctrl.isOpen}
        isLoading={ctrl.isLoading}
      />
      <SelectFieldPopup
        props={props}
        popupEl={ctrl.popupEl}
        setPopupEl={ctrl.setPopupEl}
        isOpen={ctrl.isOpen}
        reducedMotion={ctrl.reducedMotion}
        isLoading={ctrl.isLoading}
        trimmedQuery={ctrl.trimmedQuery}
        flatOptionsList={ctrl.flatOptionsList}
        isGrouped={ctrl.isGrouped}
      />
    </ComboboxPrimitive.Root>
  );
}

interface KiraSelectProps<T extends SelectOption = SelectOption> {
  /** Options to display. A `string[]` shorthand maps each entry to `{ value, label }`. */
  options: T[] | GroupedSelectOption<T>[] | readonly string[];
  value?: string | string[];
  defaultValue?: string | string[];
  onChange?: (value: string | string[], option: T | T[] | null) => void;
  multiple?: boolean;
  searchable?: boolean;
  async?: boolean;
  onSearch?: (query: string) => Promise<T[]>;
  creatable?: boolean;
  onCreateOption?: (inputValue: string) => void;
  createLabel?: string;
  placeholder?: string;
  id?: string;
  readOnly?: boolean;
  disabled?: boolean;
  size?: SelectSize;
  variant?: "default" | "ghost" | "outline";
  leftIcon?: React.ReactNode;
  hideChevron?: boolean;
  clearable?: boolean;
  maxDisplayedTags?: number;
  /** Windowed rendering for very long lists. Renders a flat window; grouping is ignored. */
  virtualized?: boolean;
  emptyMessage?: string | React.ReactNode;
  loadingMessage?: string | React.ReactNode;
  searchingMessage?: string | React.ReactNode;
  /** Marks the control invalid: sets aria-invalid + destructive ring. */
  invalid?: boolean;
  required?: boolean;
  name?: string;
  className?: string;
  "data-slot"?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  KiraSelect,
};

export type { SelectOption, GroupedSelectOption, KiraSelectProps };

interface ComboboxEmittedValue {
  value: string;
  label?: string;
}

interface ComboboxFilteredGroup<T> {
  label: string;
  items: T[];
}

type ComboboxEmitted = string | ComboboxEmittedValue | null;

type RawComboboxEventValue = ComboboxEmitted | ComboboxEmitted[];

function toComboboxValueString(item: ComboboxEmitted): string {
  if (isStringProp(item)) return item;

  if (item !== null && isStringProp(item.value)) return item.value;

  return String(item);
}

function normalizeComboboxEventValue(next: RawComboboxEventValue): string[] {
  let rawList: ComboboxEmitted[] = [];

  if (Array.isArray(next)) rawList = next;
  else if (next !== null && next !== undefined) rawList = [next];

  return rawList.map(toComboboxValueString);
}

function normalizePreviousValues(
  previousValue: string | string[] | undefined,
): string[] {
  if (previousValue === undefined) return [];

  return Array.isArray(previousValue) ? previousValue : [previousValue];
}

function isComboboxCreatePick<T extends SelectOption>(
  creatable: boolean,
  inputValue: string,
  options: T[],
  previousValue: string | string[] | undefined,
  values: string[],
) {
  const query = inputValue.trim();

  if (!canCreateOption(creatable, query, options) || !values.includes(query)) {
    return false;
  }

  const previous = normalizePreviousValues(previousValue);

  return !previous.includes(query);
}

function emitComboboxValueChange<T extends SelectOption>(
  multiple: boolean,
  options: T[],
  values: string[],
  onChange?: (
    value: string | string[],
    selectedOptions: T | T[] | null,
  ) => void,
) {
  if (multiple) {
    onChange?.(
      values,
      options.filter((option) => values.includes(option.value)),
    );

    return;
  }

  const value = values[0] ?? "";
  onChange?.(value, options.find((option) => option.value === value) ?? null);
}

function resolveSelectedOptions<T extends SelectOption>(
  value: string | string[] | undefined,
  options: T[],
): T[] {
  if (value === undefined || value === null) return [];

  const values = Array.isArray(value) ? value : [value];

  return values.flatMap((v) => {
    const found = options.find((o) => o.value === v);

    return found ? [found] : [];
  });
}

function resolveInputPlaceholder(
  multiple: boolean,
  selectedCount: number,
  closedLabel: string,
  placeholder: string,
) {
  if (multiple && selectedCount > 0) return "";

  if (!multiple && closedLabel) return closedLabel;

  return placeholder;
}

function resolveEmptyText(
  emptyMessage: string | React.ReactNode | undefined,
  trimmedQuery: string,
  asyncMode: boolean,
  searchingMessage: string | React.ReactNode | undefined,
) {
  if (emptyMessage) return emptyMessage;

  if (trimmedQuery) return "No results found";

  if (asyncMode) return searchingMessage || "Type to search...";

  return "No options";
}

function useSelectCollection<T extends SelectOption>(
  asyncMode: boolean,
  asyncOptions: T[],
  normalizedOptions: T[] | GroupedSelectOption<T>[],
) {
  const data = React.useMemo(() => {
    const toItem = (option: T): SelectOption => ({
      value: option.value,
      label: option.label,
      disabled: option.disabled,
    });

    if (asyncMode) {
      // Async results replace the (initially empty) options prop.
      return asyncOptions.map(toItem);
    }

    if (isGroupedOptions(normalizedOptions)) {
      return normalizedOptions.map((g) => ({
        label: g.label,
        items: g.options.map(toItem),
      }));
    }

    return normalizedOptions.map(toItem);
  }, [asyncMode, asyncOptions, normalizedOptions]);

  return React.useMemo(
    () =>
      ComboboxPrimitive.createItems<SelectOption, string>(data, {
        getValue: (o) => o.value,
        getLabel: (o) => o.label,
      }),
    [data],
  );
}

function useAsyncSelectSearch<T extends SelectOption>(
  asyncMode: boolean,
  debouncedQuery: string,
  isOpen: boolean,
  onSearch?: (query: string) => Promise<T[]>,
) {
  const [asyncOptions, setAsyncOptions] = React.useState<T[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const cacheRef = React.useRef<Map<string, T[]>>(new Map());
  const lastOnSearchRef = React.useRef(onSearch);

  React.useEffect(() => {
    if (lastOnSearchRef.current !== onSearch) {
      lastOnSearchRef.current = onSearch;
      cacheRef.current.clear();
    }

    if (!asyncMode || !onSearch || (!debouncedQuery && !isOpen)) return;

    if (cacheRef.current.has(debouncedQuery)) {
      setAsyncOptions(cacheRef.current.get(debouncedQuery) ?? []);

      return;
    }

    let cancelled = false;
    setIsLoading(true);

    onSearch(debouncedQuery)
      .then((results) => {
        if (cancelled) return;

        setAsyncOptions(results);
        cacheRef.current.set(debouncedQuery, results);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;

        setAsyncOptions([]);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
      setIsLoading(false);
    };
  }, [asyncMode, debouncedQuery, isOpen, onSearch]);

  return { asyncOptions, isLoading };
}

function useSelectStaggerAnimation(
  isOpen: boolean,
  popupEl: HTMLDivElement | null,
  isLoading: boolean,
  reducedMotion: boolean,
) {
  useGSAP(
    () => {
      if (!isOpen || !popupEl || isLoading || reducedMotion) return;

      // Base UI syncs item indices right after open; target the post-sync DOM.
      let mm: gsap.MatchMedia | undefined;

      const raf = requestAnimationFrame(() => {
        mm = gsap.matchMedia();
        mm.add("(prefers-reduced-motion: no-preference)", () => {
          const items = popupEl.querySelectorAll(
            "[data-slot=select-field-option], [data-slot=select-field-create]",
          );

          if (items.length === 0) return;

          gsap.from(items, {
            y: -10,
            opacity: 0,
            duration: 0.2,
            ease: "power2.out",
            stagger: {
              amount: Math.min(0.25, Math.max(0, items.length - 1) * 0.03),
            },
          });
        });
      });

      return () => {
        cancelAnimationFrame(raf);
        mm?.revert();
      };
    },
    {
      dependencies: [isOpen, popupEl, isLoading, reducedMotion],
      revertOnUpdate: true,
    },
  );
}

function SelectFieldOption({
  option,
  multiple,
  index,
  setSize,
}: {
  option: SelectOption;
  multiple: boolean;
  index?: number;
  setSize?: number;
}) {
  return (
    <ComboboxPrimitive.Item
      data-slot="select-field-option"
      value={option.value}
      index={index}
      aria-setsize={setSize}
      aria-posinset={index === undefined ? undefined : index + 1}
      disabled={option.disabled}
      className={COMBOBOX_ITEM_CLASSES}
    >
      {multiple && (
        <span
          aria-hidden="true"
          className={cn(
            "flex size-4 shrink-0 items-center justify-center rounded-sm border border-input bg-background shadow-2xs transition-[color,background-color,border-color] duration-150 motion-reduce:transition-none",
            "has-[svg]:border-primary has-[svg]:bg-primary has-[svg]:text-primary-foreground",
          )}
        >
          <ComboboxPrimitive.ItemIndicator>
            <IconCheck className="size-3 stroke-[2.5]" />
          </ComboboxPrimitive.ItemIndicator>
        </span>
      )}
      <span className="flex-1 text-left truncate">{option.label}</span>
      {!multiple && (
        <ComboboxPrimitive.ItemIndicator>
          <IconCheck className="h-4 w-4 text-primary shrink-0" />
        </ComboboxPrimitive.ItemIndicator>
      )}
    </ComboboxPrimitive.Item>
  );
}

// Renders the Base UI-derived (filtered) items inside the popup. Lives in a
// child component because useFilteredItems is a context hook.
function FilteredItemsList({
  grouped,
  multiple,
}: {
  grouped: boolean;
  multiple: boolean;
}) {
  // SAFETY: filteredItems holds source items (T) — with a createItems()
  // collection the root filters source items via the collection's getLabel.
  const filtered = ComboboxPrimitive.useFilteredItems<
    SelectOption | ComboboxFilteredGroup<SelectOption>
  >();

  if (grouped) {
    // A grouped collection emits group entries; narrow that union before rendering.
    return (
      <>
        {filtered.map((group) => {
          if (!("items" in group)) return null;

          return (
            <ComboboxPrimitive.Group key={group.label}>
              <ComboboxPrimitive.GroupLabel
                data-slot="select-field-group-label"
                className="text-muted-foreground px-2 py-1.5 text-xs"
              >
                {group.label}
              </ComboboxPrimitive.GroupLabel>
              {group.items.map((option) => (
                <SelectFieldOption
                  key={option.value}
                  option={option}
                  multiple={multiple}
                />
              ))}
            </ComboboxPrimitive.Group>
          );
        })}
      </>
    );
  }

  return (
    <>
      {filtered.map((option) =>
        "items" in option ? null : (
          <SelectFieldOption
            key={option.value}
            option={option}
            multiple={multiple}
          />
        ),
      )}
    </>
  );
}

function useSelectVirtualWindow(
  options: readonly SelectOption[],
  popupEl: HTMLDivElement | null,
  enabled: boolean,
) {
  // Keep measurements and scroll position across popup mounts.
  "use no memo";

  // oxlint-disable-next-line react/incompatible-library -- TanStack Virtual exposes mutable getters; this caller uses the documented use no memo compiler opt-out to preserve live measurements.
  const virtualizer = useVirtualizer({
    count: options.length,
    getScrollElement: () => popupEl,
    estimateSize: () => 32,
    overscan: 8,
    getItemKey: (i) => options[i]?.value ?? i,
    enabled,
  });

  return {
    items: virtualizer.getVirtualItems(),
    height: virtualizer.getTotalSize(),
  };
}

function VirtualizedOptionsList({
  popupEl,
  isOpen,
  multiple,
}: {
  popupEl: HTMLDivElement | null;
  isOpen: boolean;
  multiple: boolean;
}) {
  const filtered = ComboboxPrimitive.useFilteredItems<
    SelectOption | ComboboxFilteredGroup<SelectOption>
  >();

  const options = React.useMemo(
    () =>
      filtered.flatMap((entry) => ("items" in entry ? entry.items : [entry])),
    [filtered],
  );

  const virtualWindow = useSelectVirtualWindow(options, popupEl, isOpen);

  if (options.length === 0) return null;

  return (
    <div
      style={{
        height: virtualWindow.height,
        position: "relative",
        width: "100%",
      }}
    >
      {virtualWindow.items.map((vItem) => {
        const option = options[vItem.index];

        if (!option) return null;

        return (
          <div
            key={vItem.key}
            data-index={vItem.index}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              transform: `translateY(${vItem.start}px)`,
              width: "100%",
            }}
          >
            <SelectFieldOption
              option={option}
              multiple={multiple}
              index={vItem.index}
              setSize={options.length}
            />
          </div>
        );
      })}
    </div>
  );
}

function SelectFieldChips<T extends SelectOption>({
  displayedTags,
  remainingCount,
}: {
  displayedTags: T[];
  remainingCount: number;
}) {
  return (
    <ComboboxPrimitive.Chips
      data-slot="select-field-chips"
      className="contents"
    >
      {displayedTags.map((opt) => (
        <ComboboxPrimitive.Chip
          key={opt.value}
          data-slot="select-field-tag"
          className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted px-2 py-0.5 text-xs font-medium text-foreground shrink-0"
        >
          {opt.label}
          <ComboboxPrimitive.ChipRemove
            render={
              <button
                type="button"
                aria-label={`Remove ${opt.label}`}
                className="inline-flex -my-1 -me-1 size-6 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              />
            }
          >
            <IconX className="size-3" />
          </ComboboxPrimitive.ChipRemove>
        </ComboboxPrimitive.Chip>
      ))}
      {remainingCount > 0 && (
        <span
          data-slot="select-field-overflow"
          className="inline-flex items-center rounded-md border border-border/60 bg-muted/50 px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums shrink-0"
        >
          +{remainingCount} more
        </span>
      )}
    </ComboboxPrimitive.Chips>
  );
}

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const KIRA_SELECT_DEFAULTS = {
  multiple: false,
  searchable: false,
  async: false,
  creatable: false,
  createLabel: "Create",
  placeholder: "Select...",
  readOnly: false,
  disabled: false,
  size: "default",
  variant: "default",
  hideChevron: false,
  clearable: true,
  maxDisplayedTags: 3,
  virtualized: false,
} as const;

type ResolvedKiraSelectProps<T extends SelectOption> = ReturnType<
  typeof resolveComponentDefaults<
    KiraSelectProps<T>,
    typeof KIRA_SELECT_DEFAULTS
  >
>;

function mergeKnownOptions<T extends SelectOption>(
  prev: Map<string, T>,
  incoming: T[],
): Map<string, T> | null {
  const next = new Map(prev);
  let changed = false;

  for (const option of incoming) {
    if (next.get(option.value) !== option) {
      next.set(option.value, option);
      changed = true;
    }
  }

  return changed ? next : null;
}

function useResolvableSelectOptions<T extends SelectOption>(
  asyncMode: boolean,
  asyncOptions: T[],
  flat: T[],
): T[] {
  const [knownAsyncOptions, setKnownAsyncOptions] = React.useState<
    Map<string, T>
  >(() => new Map());

  const [prevAsyncOptions, setPrevAsyncOptions] = React.useState(asyncOptions);

  if (prevAsyncOptions !== asyncOptions) {
    setPrevAsyncOptions(asyncOptions);

    if (asyncMode && asyncOptions.length > 0) {
      const merged = mergeKnownOptions(knownAsyncOptions, asyncOptions);

      if (merged) setKnownAsyncOptions(merged);
    }
  }

  return React.useMemo(() => {
    if (!asyncMode) return flat;

    const byValue = new Map<string, T>(knownAsyncOptions);

    for (const option of flat) {
      if (!byValue.has(option.value)) byValue.set(option.value, option);
    }

    for (const option of asyncOptions) {
      byValue.set(option.value, option);
    }

    return Array.from(byValue.values());
  }, [asyncMode, flat, knownAsyncOptions, asyncOptions]);
}

function useKiraSelectController<T extends SelectOption>(
  props: ResolvedKiraSelectProps<T>,
) {
  const reducedMotion = useReducedMotion();

  const [internalValue, setInternalValue] = React.useState<
    string | string[] | undefined
  >(props.defaultValue);

  const [inputValue, setInputValue] = React.useState("");
  const [isOpen, setIsOpen] = React.useState(false);
  const [popupEl, setPopupEl] = React.useState<HTMLDivElement | null>(null);

  // Opening starts a fresh query so the full list shows; the closed trigger
  // displays the selected label instead.
  const [prevIsOpen, setPrevIsOpen] = React.useState(false);

  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);

    if (isOpen && inputValue) setInputValue("");
  }

  const currentValue = props.value === undefined ? internalValue : props.value;
  const debouncedQuery = useDebounce(inputValue, 300);

  const normalizedOptions = React.useMemo(
    () => normalizeOptions(props.options),
    [props.options],
  );

  const flat = React.useMemo(
    () => flattenOptions(normalizedOptions),
    [normalizedOptions],
  );

  const { asyncOptions, isLoading } = useAsyncSelectSearch(
    props.async,
    debouncedQuery,
    isOpen,
    props.onSearch,
  );

  const flatOptionsList = props.async ? asyncOptions : flat;

  const resolvableOptions = useResolvableSelectOptions(
    props.async,
    asyncOptions,
    flat,
  );

  const selectedOptions = React.useMemo(
    () => resolveSelectedOptions(currentValue, resolvableOptions),
    [currentValue, resolvableOptions],
  );

  const collection = useSelectCollection(
    props.async,
    asyncOptions,
    normalizedOptions,
  );

  useSelectStaggerAnimation(isOpen, popupEl, isLoading, reducedMotion);

  const handleValueChange = useSelectValueChangeHandler({
    isControlled: props.value !== undefined,
    currentValue,
    multiple: props.multiple,
    creatable: props.creatable,
    inputValue,
    options: resolvableOptions,
    visibleOptions: flatOptionsList,
    onChange: props.onChange,
    onCreateOption: props.onCreateOption,
    setInternalValue,
    setInputValue,
    setIsOpen,
  });

  return {
    reducedMotion,
    currentValue,
    inputValue,
    setInputValue,
    isOpen,
    setIsOpen,
    popupEl,
    setPopupEl,
    isLoading,
    flatOptionsList,
    selectedOptions,
    collection,
    handleValueChange,
    trimmedQuery: inputValue.trim(),
    closedLabel: props.multiple ? "" : (selectedOptions[0]?.label ?? ""),
    isGrouped: isGroupedOptions(normalizedOptions),
  };
}

function useSelectValueChangeHandler<T extends SelectOption>({
  isControlled,
  currentValue,
  multiple,
  creatable,
  inputValue,
  options,
  visibleOptions,
  onChange,
  onCreateOption,
  setInternalValue,
  setInputValue,
  setIsOpen,
}: {
  isControlled: boolean;
  currentValue: string | string[] | undefined;
  multiple: boolean;
  creatable: boolean;
  inputValue: string;
  options: T[];
  visibleOptions: T[];
  onChange?: (value: string | string[], option: T | T[] | null) => void;
  onCreateOption?: (inputValue: string) => void;
  setInternalValue: React.Dispatch<
    React.SetStateAction<string | string[] | undefined>
  >;
  setInputValue: React.Dispatch<React.SetStateAction<string>>;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  return React.useCallback(
    (
      next: RawComboboxEventValue,
      eventDetails: { cancel: () => void; reason?: string },
    ) => {
      // Base UI clears the selection on Escape while closed (a search-combobox
      // habit); a select keeps its value unless cleared explicitly.
      if (eventDetails.reason === "escape-key") {
        eventDetails.cancel();

        return;
      }

      // Base UI's onValueChange delivers: derived string(s) from the
      // createItems() collection, or the create pseudo-item's { value, label }
      // object, or null (clear). Normalize to a flat list of strings.
      const nextList = normalizeComboboxEventValue(next);

      if (
        isComboboxCreatePick(
          creatable,
          inputValue,
          visibleOptions,
          currentValue,
          nextList,
        )
      ) {
        onCreateOption?.(inputValue.trim());
        setInputValue("");
        setIsOpen(false);
        eventDetails.cancel();

        return;
      }

      emitComboboxValueChange(multiple, options, nextList, (val, opt) => {
        if (!isControlled) setInternalValue(val);
        onChange?.(val, opt);
      });

      if (multiple) setInputValue("");
    },
    [
      creatable,
      currentValue,
      inputValue,
      isControlled,
      multiple,
      onChange,
      onCreateOption,
      options,
      setInputValue,
      setInternalValue,
      setIsOpen,
      visibleOptions,
    ],
  );
}

function selectTriggerClassName<T extends SelectOption>(
  props: ResolvedKiraSelectProps<T>,
) {
  return cn(
    "flex items-center gap-2 py-1 rounded-lg border bg-transparent cursor-default w-full transition-colors",
    COMBOBOX_SIZE_CLASSES[props.size || "default"],
    "pe-2",
    COMBOBOX_VARIANT_CLASSES[props.variant],
    "focus-within:border-ring focus-within:ring-ring focus-within:ring-[3px]",
    props.invalid &&
      "border-destructive ring-destructive/20 focus-within:border-destructive focus-within:ring-destructive/30",
    props.disabled && "opacity-50 pointer-events-none cursor-not-allowed",
    props.className,
  );
}

function shouldShowSearchIcon<T extends SelectOption>(
  props: ResolvedKiraSelectProps<T>,
) {
  return (
    (props.searchable || props.async || props.creatable) && !props.leftIcon
  );
}

function SelectFieldInput<T extends SelectOption>({
  props,
  inputPlaceholder,
  invalid,
  isOpen,
}: {
  props: ResolvedKiraSelectProps<T>;
  inputPlaceholder: string;
  invalid: true | undefined;
  isOpen: boolean;
}) {
  return (
    <ComboboxPrimitive.Input
      data-slot="select-field-input"
      placeholder={inputPlaceholder}
      aria-label={props["aria-label"]}
      aria-describedby={props["aria-describedby"]}
      aria-invalid={invalid}
      onFocus={(event) => {
        // Closed triggers show the selected label; select it so the first
        // keystroke replaces it instead of appending to it.
        if (!isOpen) event.currentTarget.select();
      }}
      className={cn(
        "flex-1 bg-transparent text-base md:text-sm placeholder:text-muted-foreground outline-none",
        props.multiple ? "min-w-12" : "min-w-0",
      )}
    />
  );
}

function SelectFieldTrigger<T extends SelectOption>({
  props,
  selectedOptions,
  closedLabel,
  isOpen,
  isLoading,
}: {
  props: ResolvedKiraSelectProps<T>;
  selectedOptions: T[];
  closedLabel: string;
  isOpen: boolean;
  isLoading: boolean;
}) {
  const maxDisplayedTags = Math.max(0, props.maxDisplayedTags);
  const displayedTags = selectedOptions.slice(0, maxDisplayedTags);
  const remainingCount = selectedOptions.length - maxDisplayedTags;
  const invalid = props.invalid || undefined;

  const inputPlaceholder = resolveInputPlaceholder(
    props.multiple,
    selectedOptions.length,
    closedLabel,
    props.placeholder,
  );

  const inputEl = (
    <SelectFieldInput
      props={props}
      inputPlaceholder={inputPlaceholder}
      invalid={invalid}
      isOpen={isOpen}
    />
  );

  return (
    <ComboboxPrimitive.InputGroup
      data-slot={props["data-slot"] ?? "select-field-trigger"}
      className={selectTriggerClassName(props)}
      aria-invalid={invalid}
    >
      {props.leftIcon && (
        <span className="shrink-0 text-muted-foreground">{props.leftIcon}</span>
      )}
      {shouldShowSearchIcon(props) && (
        <IconSearch
          className="h-4 w-4 text-muted-foreground shrink-0"
          data-slot="select-field-search-icon"
        />
      )}
      {props.multiple ? (
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            selectedOptions.length > 0 &&
              "pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]",
          )}
        >
          <SelectFieldChips
            displayedTags={displayedTags}
            remainingCount={remainingCount}
          />
          {inputEl}
        </div>
      ) : (
        inputEl
      )}
      <SelectFieldTrailingControls
        isLoading={isLoading}
        clearable={props.clearable}
        hasSelection={selectedOptions.length > 0}
        multiple={props.multiple}
        hideChevron={props.hideChevron}
        isOpen={isOpen}
      />
    </ComboboxPrimitive.InputGroup>
  );
}

function SelectFieldTrailingControls({
  isLoading,
  clearable,
  hasSelection,
  multiple,
  hideChevron,
  isOpen,
}: {
  isLoading: boolean;
  clearable: boolean;
  hasSelection: boolean;
  multiple: boolean;
  hideChevron: boolean;
  isOpen: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      {isLoading && (
        <IconLoader2
          aria-hidden="true"
          className="h-4 w-4 animate-spin motion-reduce:animate-none text-muted-foreground shrink-0"
          data-slot="select-field-loading-icon"
        />
      )}
      {!isLoading && clearable && hasSelection && (
        <ComboboxPrimitive.Clear
          render={
            <button
              type="button"
              aria-label={multiple ? "Clear all selections" : "Clear selection"}
              className="inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
              data-slot="select-field-clear"
            />
          }
        >
          <IconX className="size-4" />
        </ComboboxPrimitive.Clear>
      )}
      {!isLoading && !hideChevron && (
        <ComboboxPrimitive.Trigger
          render={
            <button
              type="button"
              aria-label={isOpen ? "Close options" : "Open options"}
              className="inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
              data-slot="select-field-chevron-trigger"
            />
          }
        >
          <ComboboxPrimitive.Icon
            render={
              <IconChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none",
                  isOpen && "rotate-180",
                )}
                data-slot="select-field-chevron"
              />
            }
          />
        </ComboboxPrimitive.Trigger>
      )}
    </div>
  );
}

function SelectFieldSkeleton() {
  return (
    <div data-slot="select-field-skeleton" className="space-y-1 p-1">
      {["first", "second", "third"].map((slot) => (
        <div
          key={slot}
          className="h-8 rounded-md bg-muted animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

function canCreateOption<T extends SelectOption>(
  creatable: boolean,
  trimmedQuery: string,
  options: T[],
) {
  if (!creatable || trimmedQuery === "") return false;

  const target = trimmedQuery.toLowerCase();

  return !options.some(
    (opt) =>
      opt.label.toLowerCase() === target || opt.value.toLowerCase() === target,
  );
}

interface SelectFieldPopupProps<T extends SelectOption> {
  props: ResolvedKiraSelectProps<T>;
  popupEl: HTMLDivElement | null;
  setPopupEl: React.Dispatch<React.SetStateAction<HTMLDivElement | null>>;
  isOpen: boolean;
  reducedMotion: boolean;
  isLoading: boolean;
  trimmedQuery: string;
  flatOptionsList: T[];
  isGrouped: boolean;
}

function SelectFieldPopup<T extends SelectOption>({
  props,
  popupEl,
  setPopupEl,
  isOpen,
  reducedMotion,
  isLoading,
  trimmedQuery,
  flatOptionsList,
  isGrouped,
}: SelectFieldPopupProps<T>) {
  const statusText = isLoading ? props.loadingMessage || "Loading..." : "";

  const emptyText = resolveEmptyText(
    props.emptyMessage,
    trimmedQuery,
    props.async,
    props.searchingMessage,
  );

  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        data-slot="select-field-positioner"
        sideOffset={4}
        className="z-50"
      >
        <ComboboxPrimitive.Popup
          ref={setPopupEl}
          data-slot="select-field-list"
          className={cn(
            "z-50 max-h-60 overflow-auto overscroll-contain origin-(--transform-origin) rounded-lg border border-border bg-popover p-1 shadow-md min-w-36 w-(--anchor-width)",
            !reducedMotion &&
              "data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95",
          )}
        >
          <ComboboxPrimitive.Status
            data-slot="select-field-status"
            className="sr-only"
          >
            {statusText}
          </ComboboxPrimitive.Status>
          {isLoading && <SelectFieldSkeleton />}
          <ComboboxPrimitive.Empty
            data-slot="select-field-empty"
            // Base UI keeps this root div mounted even when the list is
            // non-empty (children null); `empty:hidden` collapses the
            // otherwise-padding gap above the list.
            className="py-4 text-center text-sm text-muted-foreground empty:hidden"
          >
            {!isLoading && emptyText}
          </ComboboxPrimitive.Empty>
          {canCreateOption(props.creatable, trimmedQuery, flatOptionsList) && (
            <ComboboxPrimitive.Item
              data-slot="select-field-create"
              value={{ value: trimmedQuery, label: trimmedQuery }}
              className={cn(COMBOBOX_ITEM_CLASSES, "text-primary")}
            >
              <span className="flex-1 text-left">
                {props.createLabel} "{trimmedQuery}"
              </span>
            </ComboboxPrimitive.Item>
          )}
          {!isLoading && (
            <ComboboxPrimitive.List data-slot="select-field-options">
              {props.virtualized ? (
                <VirtualizedOptionsList
                  popupEl={popupEl}
                  isOpen={isOpen}
                  multiple={props.multiple}
                />
              ) : (
                <FilteredItemsList
                  grouped={isGrouped && !props.async}
                  multiple={props.multiple}
                />
              )}
            </ComboboxPrimitive.List>
          )}
        </ComboboxPrimitive.Popup>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}
