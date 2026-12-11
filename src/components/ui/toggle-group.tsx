"use client";

import * as React from "react";
import gsap from "gsap";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { mergeProps } from "@base-ui/react/merge-props";
import { cva, type VariantProps } from "class-variance-authority";
import { IconCheck, IconLoader2 } from "@tabler/icons-react";

import { cn } from "cn";
import { useOptimisticCommit } from "@/hooks/use-optimistic-commit";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { usePressBounce } from "@/hooks/use-press-bounce";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// oxlint-disable anti-slop/no-shape-in-symbol-names -- `shapeMorph` is the Material 3 Expressive term of art for the selected-item radius morph; the prop name matches the spec language (m3.material.io "button groups") users search for.
// oxlint-disable anti-slop/no-runtime-typeof -- ReactNode → string is the I/O boundary: React guarantees string children/labels; anything else has no text label.
function asText(node: React.ReactNode): string | undefined {
  return typeof node === "string" ? node.trim() : undefined;
}

const toggleGroupVariants = cva("inline-flex items-center", {
  variants: {
    variant: {
      default: "gap-1",
      outline: "gap-0 rounded-lg border border-input",
      segment: "gap-0 rounded-lg bg-muted p-1",
      pills: "gap-2",
    },
    orientation: {
      horizontal: "flex-row",
      // In a column the cross axis is horizontal, so the base `items-center`
      // shrinks each item to its label width and a short label's hover fill
      // can't span the column. `items-stretch` fills the column so the fill
      // covers the whole tab; the item's own `justify-center` centres the label.
      vertical: "flex-col items-stretch",
    },
    /**
     * Tight-width behaviour. Segments must never wrap (Michelin), so the
     * options are: keep them on one line and scroll, or drop the labels.
     */
    overflowMode: {
      none: "",
      scroll:
        "max-w-full flex-nowrap overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
      hideLabels: "flex-nowrap",
    },
    size: {
      sm: "",
      default: "",
      lg: "",
    },
    radius: {
      default: "",
      pill: "rounded-full",
    },
  },
  compoundVariants: [
    {
      orientation: "vertical",
      variant: "outline",
      className: "rounded-lg",
    },
  ],
  defaultVariants: {
    variant: "default",
    orientation: "horizontal",
    size: "default",
    radius: "default",
    overflowMode: "none",
  },
});

const toggleGroupItemVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 text-sm font-medium transition-[color,background-color,border-color,box-shadow]",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        default:
          "rounded-md hover:bg-accent hover:text-accent-foreground data-[pressed]:bg-accent data-[pressed]:text-accent-foreground",
        outline: [
          "border-r last:border-r-0 first:rounded-l-lg last:rounded-r-lg",
          "hover:bg-accent hover:text-accent-foreground",
          "data-[pressed]:bg-accent data-[pressed]:text-accent-foreground",
        ],
        segment: [
          "rounded-md",
          "hover:text-foreground",
          "data-[pressed]:bg-background data-[pressed]:text-foreground data-[pressed]:shadow-sm",
        ],
        pills: [
          "rounded-full border border-transparent",
          "hover:bg-accent hover:text-accent-foreground",
          "data-[pressed]:border-primary data-[pressed]:bg-primary/10 data-[pressed]:text-primary",
        ],
      },
      size: {
        // kira-kit-ignore spacing-scale: sm toggle keeps 14px icons to match the sm button optical exception
        sm: "h-7 px-2 text-xs [&_svg]:h-3.5 [&_svg]:w-3.5",
        default: "h-9 px-3 [&_svg]:h-4 [&_svg]:w-4",
        lg: "h-10 px-4 text-base [&_svg]:h-5 [&_svg]:w-5",
      },
      colorVariant: {
        default: "",
        success:
          "data-[pressed]:bg-success data-[pressed]:text-success-foreground",
        warning:
          "data-[pressed]:bg-warning data-[pressed]:text-warning-foreground",
        destructive:
          "data-[pressed]:bg-destructive data-[pressed]:text-destructive-foreground",
      },
      radius: {
        default: "",
        pill: "rounded-full first:rounded-l-full last:rounded-r-full",
      },
      /**
       * M3 Expressive morph: the pressed item's radius grows. Applied only
       * when the group's guards pass (see ToggleGroupProps.shapeMorph).
       */
      shapeMorph: {
        true: "data-[pressed]:rounded-xl data-[pressed]:scale-[1.03]",
        false: "",
      },
      /**
       * When a sliding indicator owns the selected fill, the item drops its own
       * pressed background so the two treatments don't stack. Weight + text
       * colour still change, so selection is never signalled by colour alone.
       */
      slide: {
        true: "data-[pressed]:bg-transparent data-[pressed]:shadow-none data-[pressed]:font-semibold data-[pressed]:text-foreground",
        false: "",
      },
      /** Icon-only collapse for tight widths (Primer's `hideLabels`). */
      hideLabel: {
        true: "gap-0 px-0 aspect-square",
        false: "",
      },
    },
    compoundVariants: [
      {
        variant: "outline",
        className:
          "data-[orientation=vertical]:border-r-0 data-[orientation=vertical]:border-b data-[orientation=vertical]:last:border-b-0 data-[orientation=vertical]:first:rounded-t-lg data-[orientation=vertical]:first:rounded-bl-none data-[orientation=vertical]:last:rounded-b-lg data-[orientation=vertical]:last:rounded-tr-none",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
      colorVariant: "default",
      radius: "default",
      shapeMorph: false,
      slide: false,
      hideLabel: false,
    },
  },
);

/**
 * The three segmented-control semantics 2026 practice genuinely splits
 * between, so it is a prop rather than a hidden decision: `"current"`
 * (Primer/eBay `aria-current`), `"radio"` (ARIA17 `role="radiogroup"`, one
 * Tab stop, arrows select), `"toggle"` (Base UI `aria-pressed` buttons).
 */
type ToggleGroupSemantics = "current" | "radio" | "toggle";

/**
 * The 2–5 segment cap is near-universal (Material 3, Primer, Michelin; VA says
 * 2–4). Past it, use chips or a select instead.
 */
const MAX_SEGMENTS = 5;

type ToggleGroupContextValue = {
  variant: VariantProps<typeof toggleGroupVariants>["variant"];
  size: VariantProps<typeof toggleGroupVariants>["size"];
  orientation: VariantProps<typeof toggleGroupVariants>["orientation"];
  radius: VariantProps<typeof toggleGroupVariants>["radius"];
  disabled?: boolean;
  /** True when the group renders a sliding indicator behind the active item. */
  slide: boolean;
  /** M3 Expressive selection morph (guarded; see ToggleGroupProps.shapeMorph). */
  shapeMorph: boolean;
  /**
   * `"current"` → `aria-current`; `"radio"` → `role="radio"` + `aria-checked`;
   * `"toggle"` → `aria-pressed`.
   */
  semantics: ToggleGroupSemantics;
  /** Render `IconCheck` on the selected item (Material 3's default affordance). */
  showSelectedIcon: boolean;
  /** Collapse items to icon-only. */
  hideLabels: boolean;
  /** Values currently selected — items read this for `aria-current`. */
  value: readonly string[];
  /**
   * Commits a value directly, bypassing the toggle-off path. Radio mode uses
   * this for selection-follows-focus, where arrowing to a segment selects it.
   */
  selectValue: (value: string, event: Event, trigger?: HTMLElement) => void;
};

const ToggleGroupContext = React.createContext<ToggleGroupContextValue>({
  variant: "default",
  size: "default",
  orientation: "horizontal",
  radius: "default",
  disabled: false,
  slide: false,
  shapeMorph: false,
  semantics: "toggle",
  showSelectedIcon: false,
  hideLabels: false,
  value: [],
  selectValue: () => {},
});

type ToggleGroupChangeDetails = Parameters<
  NonNullable<ToggleGroupPrimitive.Props["onValueChange"]>
>[1];

/**
 * Base UI only exposes a *toggle* path for group values, and its event-details
 * factory is an internal export we can't import (a registry consumer copies
 * this file alone). Radio mode's selection-follows-focus needs to set a value
 * outright, so it hands `onValueChange` a details object of the same structure.
 */
function createSelectDetails(
  event: Event,
  trigger?: HTMLElement,
): ToggleGroupChangeDetails {
  let canceled = false;
  let propagationAllowed = false;

  // SAFETY: the literal carries every member of ToggleGroupChangeDetails;
  // duck-typed because Base UI doesn't export its event-details factory.
  return {
    reason: "none",
    event,
    trigger,
    cancel() {
      canceled = true;
    },
    allowPropagation() {
      propagationAllowed = true;
    },
    get isCanceled() {
      return canceled;
    },
    get isPropagationAllowed() {
      return propagationAllowed;
    },
  } as ToggleGroupChangeDetails;
}

const ICON_ONLY_HINT =
  "renders an icon-only item without a text label. Pass an `aria-label` (or `tooltip`) so assistive technology can announce it.";

/** Dev-only accessible-name check, run in an effect so render stays pure. */
function useAriaLabelWarning(
  componentName: string,
  { ariaLabel, children }: { ariaLabel?: string; children?: React.ReactNode },
) {
  const hasText = !!asText(children);

  React.useEffect(() => {
    if (!import.meta.env?.DEV) return;

    if (ariaLabel) return;

    if (componentName === "ToggleGroup") {
      console.warn(
        "[kira-kit] <ToggleGroup> has no `aria-label`. Screen readers announce the group without a purpose.",
      );

      return;
    }

    if (!hasText) {
      console.warn(`[kira-kit] <${componentName}> ${ICON_ONLY_HINT}`);
    }
  }, [componentName, ariaLabel, hasText]);
}

/** Dev-only nudge when a segmented control exceeds the 2–5 segment consensus. */
function useSegmentCapWarning(
  variant: ToggleGroupProps["variant"],
  count: number,
) {
  React.useEffect(() => {
    if (!import.meta.env?.DEV) return;

    if (variant !== "segment") return;

    if (count <= MAX_SEGMENTS) return;
    console.warn(
      `[kira-kit] <ToggleGroup variant="segment"> has ${count} segments. ` +
        `Segmented controls read best with 2–${MAX_SEGMENTS}; past that use chips or a select.`,
    );
  }, [variant, count]);
}

const ACTIVE_ITEM_SELECTOR =
  '[data-slot="toggle-group-item"][data-pressed], [data-slot="toggle-group-item"][aria-current="true"], [data-slot="toggle-group-item"][aria-checked="true"]';

const ITEM_SELECTOR = '[data-slot="toggle-group-item"]';
const GROUP_SELECTOR = '[data-slot="toggle-group"]';

/**
 * The pill sits at `left-0 top-0` in the group's padding box, so the target is
 * expressed there: client rects, minus the border, divided by any ancestor
 * scale, plus the group's scroll. Rects beat `offsetLeft`/`offsetTop` when the
 * item's offsetParent is a wrapper or a transform sits above the group.
 */
function measureActiveSegment(container: HTMLDivElement) {
  const active = container.querySelector<HTMLElement>(ACTIVE_ITEM_SELECTOR);

  if (!active) return null;

  const containerBox = container.getBoundingClientRect();
  const itemBox = active.getBoundingClientRect();

  if (itemBox.width === 0 || itemBox.height === 0) return null;

  // An ancestor `scale(0.8, 1.3)` unscales each axis by a different factor, so
  // the ratios are kept apart instead of sharing the width ratio.
  const scaleX =
    container.offsetWidth > 0 ? containerBox.width / container.offsetWidth : 1;

  const scaleY =
    container.offsetHeight > 0
      ? containerBox.height / container.offsetHeight
      : 1;

  const safeX = scaleX > 0 ? scaleX : 1;
  const safeY = scaleY > 0 ? scaleY : 1;

  return {
    x:
      (itemBox.left - containerBox.left) / safeX -
      container.clientLeft +
      container.scrollLeft,
    y:
      (itemBox.top - containerBox.top) / safeY -
      container.clientTop +
      container.scrollTop,
    width: itemBox.width / safeX,
    height: itemBox.height / safeY,
    autoAlpha: 1,
  };
}

/**
 * Items change geometry while the group's box stays put (late option, reorder,
 * icon or font swap, narrowing parent), so items are observed too. `class` is
 * the only attribute watched: gsap writes the indicator's inline style every
 * frame, and observing `style` would feed this observer.
 */
function useIndicatorResync(
  containerRef: React.RefObject<HTMLDivElement | null>,
  syncPosition: (animate: boolean) => void,
) {
  React.useEffect(() => {
    const container = containerRef.current;

    if (!container || typeof ResizeObserver === "undefined") return;

    const observed = new Set<Element>();
    const observer = new ResizeObserver(() => syncPosition(false));

    const observeItems = () => {
      observer.observe(container);

      const current = new Set(container.querySelectorAll(ITEM_SELECTOR));

      for (const item of observed) {
        if (current.has(item)) continue;

        observed.delete(item);
        observer.unobserve(item);
      }

      for (const item of current) {
        if (observed.has(item)) continue;

        observed.add(item);
        observer.observe(item);
      }
    };

    observeItems();

    const mutations =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(() => {
            observeItems();
            syncPosition(false);
          });

    mutations?.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ["class"],
    });

    return () => {
      observer.disconnect();
      mutations?.disconnect();
    };
  }, [containerRef, syncPosition]);
}

/**
 * Sliding pill behind the active item — the defining 2026 segmented-control
 * affordance. Position is measured from the active item's layout offset rather
 * than guessed from an index, so it survives uneven widths, ancestor
 * transforms, controlled initial values, re-renders, and font/resize shifts.
 */
function ToggleGroupIndicator({
  containerRef,
  activeKey,
  radius,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  activeKey: string;
  radius: "default" | "pill";
}) {
  const indicatorRef = React.useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();
  const hasPositioned = React.useRef(false);
  const prevActiveKey = React.useRef<string>(activeKey);

  const lastTarget = React.useRef("");

  const syncPosition = React.useCallback(
    (animate: boolean) => {
      const container = containerRef.current;
      const indicator = indicatorRef.current;

      if (!container || !indicator) return;

      const next = measureActiveSegment(container);

      if (!next) {
        gsap.set(indicator, { autoAlpha: 0 });
        hasPositioned.current = false;
        lastTarget.current = "";

        return;
      }

      const signature = `${next.x}|${next.y}|${next.width}|${next.height}`;

      if (!animate && hasPositioned.current && signature === lastTarget.current)
        return;

      lastTarget.current = signature;

      if (!animate || !hasPositioned.current || reducedMotion) {
        // A layout change can land mid-tween (responsive parent, late item,
        // spinner swap). A zero-duration set would be overwritten by the
        // running tween, so kill it and snap to the measured geometry.
        gsap.killTweensOf(indicator);
        hasPositioned.current = true;
        gsap.set(indicator, next);

        return;
      }

      gsap.to(indicator, {
        ...next,
        duration: 0.35,
        ease: "power3.out",
        overwrite: "auto",
      });
    },
    [containerRef, reducedMotion],
  );

  React.useLayoutEffect(() => {
    const keyChanged = prevActiveKey.current !== activeKey;
    prevActiveKey.current = activeKey;
    syncPosition(keyChanged);
  });

  // Separate from the sync so a re-measure on every commit cannot cancel the
  // tween it just started.
  React.useLayoutEffect(
    () => () => {
      const indicator = indicatorRef.current;

      if (indicator) gsap.killTweensOf(indicator);
    },
    [],
  );

  useIndicatorResync(containerRef, syncPosition);

  return (
    <span
      ref={indicatorRef}
      data-slot="toggle-group-indicator"
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute left-0 top-0 z-0 bg-background shadow-sm",
        radius === "pill" ? "rounded-full" : "rounded-md",
      )}
    />
  );
}

interface ToggleGroupProps
  extends
    Omit<ToggleGroupPrimitive.Props, "children" | "orientation">,
    VariantProps<typeof toggleGroupVariants> {
  "aria-label": string;
  multiple?: boolean;
  loopFocus?: boolean;
  /**
   * Animate a sliding pill behind the active item. Single-selection only —
   * a multi-select group has no single "active" item to slide to.
   */
  slidingIndicator?: boolean;
  /**
   * ARIA model for single-select groups (multi-select is always `"toggle"`):
   * `"current"` marks the active segment with `aria-current`, `"radio"` is
   * the ARIA17 exclusive set with one Tab stop and arrow selection, and
   * `"toggle"` keeps Base UI's `aria-pressed` on/off buttons.
   */
  semantics?: ToggleGroupSemantics;
  /**
   * Allow the last selected item to be deselected. Single-select segmented
   * controls keep one item selected always (Material 3, Apple HIG, eBay, VA),
   * so deselection is vetoed by default; opt out for filter-style groups.
   * Ignored under `semantics="radio"` — a radio group has no "none" state.
   */
  allowEmpty?: boolean;
  /** Render `IconCheck` on the selected item — Material 3's default affordance. */
  showSelectedIcon?: boolean;
  /**
   * M3 Expressive button-group behaviour: the selected item's radius grows
   * and it springs into place. Inert with `variant="outline"`, `"segment"`,
   * `slidingIndicator`, or `multiple`, each of which already owns the
   * selected silhouette. Reduced motion keeps the radius, skips the spring.
   */
  shapeMorph?: boolean;
  /** Marks the group required, forwarding `aria-required`. */
  required?: boolean;
  /**
   * Marks the group invalid. Per ARIA21, set this only *after* validation has
   * run — not on mount.
   */
  invalid?: boolean;
  /** Error text rendered below the group and linked via `aria-describedby`. */
  errorMessage?: React.ReactNode;
  /**
   * Submits with the enclosing `<form>` as one hidden input per selected
   * value, so `formData.getAll(name)` returns each entry and an empty
   * selection emits none. `required` is `aria-required` only: browsers skip
   * native validation on hidden inputs, so enforce it in your submit handler.
   */
  name?: string;
  children: React.ReactNode;
}

interface ToggleGroupItemProps
  extends
    Omit<TogglePrimitive.Props, "children">,
    Omit<
      VariantProps<typeof toggleGroupItemVariants>,
      "variant" | "radius" | "shapeMorph" | "slide"
    > {
  value: string;
  colorVariant?: VariantProps<typeof toggleGroupItemVariants>["colorVariant"];
  loading?: boolean;
  /** Tooltip content — the accessible companion to icon-only dense items. */
  tooltip?: React.ReactNode;
  tooltipSide?: "top" | "right" | "bottom" | "left";
  /** Tooltip shown only while this item is disabled, explaining why. */
  disabledReason?: React.ReactNode;
  children?: React.ReactNode;
  "aria-label"?: string;
}

/**
 * Group value state: controlled/uncontrolled resolution, the one-selected-always
 * veto, and the radio-mode `selectValue` commit. Returns everything the
 * context memo needs.
 */
function useToggleGroupState({
  value,
  defaultValue,
  multiple,
  allowEmpty,
  onValueChange,
}: {
  value: readonly string[] | undefined;
  defaultValue: readonly string[] | undefined;
  multiple: boolean;
  allowEmpty: boolean;
  onValueChange: ToggleGroupProps["onValueChange"];
}) {
  const isControlled = value !== undefined;

  const [internalValue, setInternalValue] = React.useState<readonly string[]>(
    defaultValue ?? [],
  );

  const resolvedValue = isControlled ? value : internalValue;

  const handleValueChange: NonNullable<
    ToggleGroupPrimitive.Props["onValueChange"]
  > = (next, eventDetails) => {
    // One-selected-always: in single-select, pressing the active item would
    // clear the group (Base UI yields `[]`). Veto it so selection can only
    // move, never empty.
    if (!multiple && !allowEmpty && next.length === 0) {
      eventDetails.cancel();

      return;
    }

    onValueChange?.(next, eventDetails);

    // `resolvedValue` is the single authority Base UI, the pill, the hidden
    // inputs, and the ARIA state all read, so a cancelled change must not
    // commit here either — mirroring Base UI's own ordering.
    if (eventDetails.isCanceled) return;

    if (!isControlled) setInternalValue(next);
  };

  // Radio mode's selection-follows-focus needs to *set* a value, not toggle it.
  // Base UI only exposes the toggle path, so this drives the same commit with a
  // details object carrying the originating event.
  const selectValue = React.useCallback(
    (next: string, event: Event, trigger?: HTMLElement) => {
      const details = createSelectDetails(event, trigger);
      onValueChange?.([next], details);

      if (details.isCanceled) return;

      if (!isControlled) setInternalValue([next]);
    },
    [isControlled, onValueChange],
  );

  return { resolvedValue, handleValueChange, selectValue };
}

/** One hidden input per selected value so `formData.getAll(name)` yields each entry. */
function GroupInputs({
  name,
  resolvedValue,
}: {
  name: string | undefined;
  resolvedValue: readonly string[];
}) {
  if (!name) return null;

  return (
    <>
      {resolvedValue.map((selected) => (
        <input
          key={selected}
          type="hidden"
          name={name}
          value={selected}
          data-slot="toggle-group-input"
        />
      ))}
    </>
  );
}

/**
 * One Tab stop per radio group, on the checked item, so Tab lands on the
 * selection instead of changing it. Base UI's composite writes `tabindex` from
 * its own highlight index after the render props, so a render-prop `tabIndex`
 * never reaches the DOM — the observer re-asserts the stop after its writes.
 */
function useRadioTabStop(
  containerRef: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
) {
  React.useEffect(() => {
    const container = containerRef.current;

    if (!enabled || !container) return undefined;

    const sync = () => {
      const items = [
        ...container.querySelectorAll<HTMLElement>(ITEM_SELECTOR),
      ].filter((item) => item.closest(GROUP_SELECTOR) === container);

      const enabledItems = items.filter(
        (item) => !item.matches(":disabled, [aria-disabled='true']"),
      );

      const checked = items.find(
        (item) => item.getAttribute("aria-checked") === "true",
      );

      if (!checked) return;

      const tabStop = enabledItems.includes(checked)
        ? checked
        : enabledItems[0];

      for (const item of items) {
        const stop = item === tabStop ? 0 : -1;

        if (item.tabIndex !== stop) item.tabIndex = stop;
      }
    };

    sync();

    if (typeof MutationObserver === "undefined") return undefined;

    const observer = new MutationObserver(sync);
    observer.observe(container, {
      attributes: true,
      attributeFilter: [
        "tabindex",
        "aria-checked",
        "disabled",
        "aria-disabled",
      ],
      childList: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, [containerRef, enabled]);
}

/** Inline validation text below the group when `invalid` + `errorMessage`. */
function GroupErrorWrapper({
  invalid,
  errorMessage,
  errorId,
  children,
}: {
  invalid: boolean;
  errorMessage: ToggleGroupProps["errorMessage"];
  errorId: string;
  children: React.ReactNode;
}) {
  if (!invalid || !errorMessage) return <>{children}</>;

  return (
    <div data-slot="toggle-group-wrapper" className="space-y-1.5">
      {children}
      <span
        id={errorId}
        data-slot="toggle-group-error"
        className="block text-xs text-destructive"
      >
        {errorMessage}
      </span>
    </div>
  );
}

/** Builds the memoized context value shared by every ToggleGroupItem. */
function useToggleGroupContext({
  variant,
  size,
  orientation,
  radius,
  disabled,
  slide,
  shapeMorph,
  multiple,
  semantics,
  showSelectedIcon,
  hideLabels,
  value,
  selectValue,
}: Omit<ToggleGroupContextValue, "semantics"> & {
  multiple: boolean;
  semantics: ToggleGroupSemantics;
}) {
  // A formatting bar of independent toggles is `aria-pressed` per the APG;
  // only mutually-exclusive segments get the `aria-current`/radio set models.
  const resolvedSemantics: ToggleGroupSemantics = multiple
    ? "toggle"
    : semantics;

  return React.useMemo<ToggleGroupContextValue>(
    () => ({
      variant,
      size,
      orientation,
      radius,
      disabled,
      slide,
      shapeMorph,
      semantics: resolvedSemantics,
      showSelectedIcon,
      hideLabels,
      value,
      selectValue,
    }),
    [
      variant,
      size,
      orientation,
      radius,
      disabled,
      slide,
      shapeMorph,
      resolvedSemantics,
      showSelectedIcon,
      hideLabels,
      value,
      selectValue,
    ],
  );
}

function useToggleGroup({
  className: _className,
  variant,
  size,
  orientation,
  radius,
  multiple,
  slidingIndicator,
  overflowMode,
  semantics = "current",
  allowEmpty,
  showSelectedIcon,
  shapeMorph,
  required,
  invalid,
  errorMessage,
  name: _name,
  disabled,
  value,
  defaultValue,
  onValueChange,
  children,
  ...rest
}: ToggleGroupProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const errorId = `${React.useId()}-error`;
  const resolvedOrientation = orientation ?? "horizontal";
  const isMultiple = Boolean(multiple);
  const isInvalid = Boolean(invalid);
  const isRadio = semantics === "radio" && !isMultiple;
  const slide = Boolean(slidingIndicator) && !isMultiple;

  useAriaLabelWarning("ToggleGroup", { ariaLabel: rest["aria-label"] });
  useSegmentCapWarning(variant, React.Children.count(children));
  useRadioTabStop(containerRef, isRadio);

  const { resolvedValue, handleValueChange, selectValue } = useToggleGroupState(
    {
      value,
      defaultValue,
      multiple: isMultiple,
      allowEmpty: Boolean(allowEmpty),
      onValueChange,
    },
  );

  const contextValue = useToggleGroupContext({
    variant,
    size,
    orientation: resolvedOrientation,
    radius,
    disabled,
    slide,
    shapeMorph: Boolean(shapeMorph),
    multiple: isMultiple,
    semantics,
    showSelectedIcon: Boolean(showSelectedIcon),
    hideLabels: overflowMode === "hideLabels",
    value: resolvedValue,
    selectValue,
  });

  const describedBy =
    [rest["aria-describedby"], isInvalid && errorMessage ? errorId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  return {
    containerRef,
    errorId,
    resolvedOrientation,
    isMultiple,
    isInvalid,
    isRequired: Boolean(required),
    isRadio,
    slide,
    rest,
    resolvedValue,
    handleValueChange,
    contextValue,
    describedBy,
  };
}

function ToggleGroup(props: ToggleGroupProps) {
  const {
    containerRef,
    errorId,
    resolvedOrientation,
    isMultiple,
    isInvalid,
    isRequired,
    isRadio,
    slide,
    rest,
    resolvedValue,
    handleValueChange,
    contextValue,
    describedBy,
  } = useToggleGroup(props);

  const groupClassName = cn(
    toggleGroupVariants({
      variant: props.variant,
      orientation: resolvedOrientation,
      radius: props.radius,
      overflowMode: props.overflowMode,
    }),
    slide && "relative isolate",
  );

  return (
    <GroupErrorWrapper
      invalid={isInvalid}
      errorMessage={props.errorMessage}
      errorId={errorId}
    >
      <ToggleGroupContext.Provider value={contextValue}>
        <ToggleGroupPrimitive
          ref={containerRef}
          data-slot="toggle-group"
          data-orientation={resolvedOrientation}
          // ARIA17: "For a group of radio buttons, one should use
          // `role="radiogroup"` instead of `role="group"`." Base UI hard-codes
          // `role="group"`; `render`'s props merge last, so this overrides it.
          // A caller-supplied `role` wins — `toolbar` is a legitimate override.
          render={
            isRadio && rest.role === undefined ? (
              <div role="radiogroup" />
            ) : undefined
          }
          aria-required={isRequired || undefined}
          aria-invalid={isInvalid || undefined}
          className={(state) =>
            cn(
              groupClassName,
              typeof props.className === "function"
                ? props.className(state)
                : props.className,
            )
          }
          multiple={isMultiple}
          disabled={props.disabled}
          orientation={resolvedOrientation}
          // Base UI is driven by the same resolved value the pill, the hidden
          // inputs, and the ARIA state read, so a cancelled or vetoed change
          // cannot leave one of them ahead of the others.
          value={resolvedValue}
          onValueChange={handleValueChange}
          {...rest}
          aria-describedby={describedBy}
        >
          <GroupInputs name={props.name} resolvedValue={resolvedValue} />
          {slide && (
            <ToggleGroupIndicator
              containerRef={containerRef}
              activeKey={resolvedValue.join("|")}
              radius={props.radius ?? "default"}
            />
          )}
          {props.children}
        </ToggleGroupPrimitive>
      </ToggleGroupContext.Provider>
    </GroupErrorWrapper>
  );
}

/** Focusable wrapper so a disabled group item can host a tooltip (§9). */
function DisabledReasonWrapper({
  reason,
  children,
}: {
  reason: React.ReactNode;
  children: React.ReactNode;
}) {
  // Focus proxy for a native-disabled trigger (Base UI's documented pattern
  // for tooltips on disabled controls): the span is hit-tested where the
  // disabled button is not, and Tab reaches it so keyboard users can read the
  // reason. `role="button"` is avoided — aria-disabled already announces it.
  const anchorProps = {
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focus proxy required for disabled-control tooltip reachability (WCAG 2.2 §9)
    tabIndex: 0,
    "aria-disabled": true,
    "aria-label": asText(reason),
  } as const;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            data-slot="toggle-group-item-reason-anchor"
            {...anchorProps}
            className="inline-flex cursor-not-allowed rounded-md outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-[3px]"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{reason}</TooltipContent>
    </Tooltip>
  );
}

/** Collapsed-label / disabled-reason tooltip wrapper for a group item. */
function ItemTooltip({
  children,
  isDisabled,
  disabledReason,
  tooltip,
  hideLabel,
  textLabel,
  tooltipSide,
}: {
  children: React.ReactElement;
  isDisabled: boolean;
  disabledReason: React.ReactNode;
  tooltip: React.ReactNode;
  hideLabel: boolean;
  textLabel: string | undefined;
  tooltipSide: "top" | "right" | "bottom" | "left";
}) {
  // A collapsed label must reappear somewhere — Primer/Spectrum both pair
  // hidden labels with a tooltip.
  const tooltipContent =
    isDisabled && disabledReason
      ? disabledReason
      : (tooltip ?? (hideLabel ? textLabel : undefined));

  if (!tooltipContent) return children;

  // A disabled button emits no pointer events, so the disabled-reason tooltip
  // needs a focusable anchor to carry the hover/focus target (§9).
  const trigger =
    isDisabled && disabledReason ? (
      <DisabledReasonWrapper reason={disabledReason}>
        {children}
      </DisabledReasonWrapper>
    ) : (
      children
    );

  return (
    <Tooltip>
      <TooltipTrigger render={trigger} />
      <TooltipContent side={tooltipSide}>{tooltipContent}</TooltipContent>
    </Tooltip>
  );
}

/** Item focus/click/press handlers (radio-mode selection + press bounce). */
/** True when focus came from an item inside the same group (an arrow key). */
function isFocusFromItem(event: React.FocusEvent<HTMLButtonElement>) {
  const { currentTarget, relatedTarget } = event;

  return (
    relatedTarget instanceof Node &&
    currentTarget.closest(GROUP_SELECTOR)?.contains(relatedTarget) === true
  );
}

function useToggleGroupItemHandlers({
  derived,
  value,
  itemRef,
  bounceEnabled,
  onPressedChange,
  onFocus,
  onClick,
}: {
  derived: ReturnType<typeof useToggleGroupItemDerived>;
  value: string;
  itemRef: React.RefObject<HTMLButtonElement | null>;
  bounceEnabled: boolean;
  onPressedChange: TogglePrimitive.Props["onPressedChange"];
  onFocus: TogglePrimitive.Props["onFocus"];
  onClick: TogglePrimitive.Props["onClick"];
}) {
  const { isDisabled, isSelected, useRadio, useCurrent, morphActive, context } =
    derived;

  const pressBounce = usePressBounce(itemRef, bounceEnabled);

  // M3 Expressive selection spring: render stays pure — the flip is detected
  // with the render-time previous-value pattern (playbook §4) and the tween
  // runs from the effect, interruptible and reduced-motion gated.
  const [prevSelected, setPrevSelected] = React.useState(isSelected);
  const justSelected = isSelected && !prevSelected;

  if (isSelected !== prevSelected) {
    setPrevSelected(isSelected);
  }

  const reducedMotion = useReducedMotion();

  React.useEffect(() => {
    if (!justSelected || !morphActive || reducedMotion || !itemRef.current) {
      return;
    }

    gsap.fromTo(
      itemRef.current,
      { scale: 0.92 },
      { scale: 1, duration: 0.35, ease: "back.out(2)", overwrite: "auto" },
    );
  }, [justSelected, morphActive, reducedMotion, itemRef]);

  /**
   * Selection-follows-focus (APG): Base UI owns arrow-key focus movement, so
   * selection only follows it — guarded on `isSelected` for idempotence and on
   * `disabled` so a skipped item cannot select. Focus arriving from outside the
   * group is a Tab entry and must not change the value.
   */
  const handleFocus: NonNullable<TogglePrimitive.Props["onFocus"]> = (
    event,
  ) => {
    onFocus?.(event);

    if (!useRadio || isSelected || isDisabled) return;

    if (!isFocusFromItem(event)) return;

    context.selectValue(value, event.nativeEvent, event.currentTarget);
  };

  /**
   * Space/Enter/click on a radio selects and must never deselect, but Base
   * UI's handler toggles and would emit `[]` for the checked item. Ours runs
   * first, so `preventBaseUIHandler()` suppresses it and we commit outright;
   * `preventDefault()` would not stop it — Base UI gates on its own flag.
   */
  const handleClick: NonNullable<TogglePrimitive.Props["onClick"]> = (
    event,
  ) => {
    onClick?.(event);

    if (!useRadio) return;
    event.preventBaseUIHandler();

    if (isDisabled || isSelected) return;
    context.selectValue(value, event.nativeEvent, event.currentTarget);
  };

  const handlePressedChange: NonNullable<
    TogglePrimitive.Props["onPressedChange"]
  > = (pressed, eventDetails) => {
    onPressedChange?.(pressed, eventDetails);

    // Skipped when a sliding indicator already carries the feedback.
    pressBounce();
  };

  // `aria-current` and `aria-pressed` are never both present (§3 seam note).
  // The radio group's Tab stop is owned by `useRadioTabStop`.
  // SAFETY: aria-* and role are valid button attributes; the casts exist
  // because mergeProps' generic rejects a bare literal (playbook §3).
  const renderState = mergeProps<"button">(
    {
      "aria-pressed": useCurrent || useRadio ? undefined : isSelected,
      "aria-current": useCurrent && isSelected ? "true" : undefined,
    } as React.ButtonHTMLAttributes<HTMLButtonElement>,
    (useRadio
      ? { role: "radio", "aria-checked": isSelected }
      : {}) as React.ButtonHTMLAttributes<HTMLButtonElement>,
  );

  return { handleFocus, handleClick, handlePressedChange, renderState };
}

/** M3 morph guards: joined borders / sliding pill / set-model conflicts make
 * the morph visually inert — the spring stays off with them. */
function isShapeMorphActive(context: ToggleGroupContextValue) {
  return (
    context.shapeMorph &&
    !context.slide &&
    context.semantics !== "current" &&
    (context.variant === "pills" || context.variant === "default")
  );
}

/** Accessible name for a group item: explicit label > collapsed text > tooltip. */
function itemAriaLabel(
  explicitLabel: string | undefined,
  hideLabel: boolean,
  textLabel: string | undefined,
  children: React.ReactNode,
  tooltip: React.ReactNode,
) {
  return (
    explicitLabel ??
    (hideLabel ? textLabel : undefined) ??
    (children ? undefined : asText(tooltip))
  );
}

function useToggleGroupItemDerived({
  size,
  colorVariant,
  loading,
  disabled,
  value,
  children,
  tooltip,
  ariaLabel,
}: {
  size: VariantProps<typeof toggleGroupItemVariants>["size"];
  colorVariant: VariantProps<typeof toggleGroupItemVariants>["colorVariant"];
  loading: boolean;
  disabled: boolean | undefined;
  value: string;
  children: React.ReactNode;
  tooltip: React.ReactNode;
  ariaLabel: string | undefined;
}) {
  const context = React.useContext(ToggleGroupContext);

  const resolvedSize = size ?? context.size ?? "default";
  const resolvedVariant = context.variant ?? "default";
  const isDisabled = Boolean(disabled) || Boolean(context.disabled) || loading;
  const isSelected = context.value.includes(value);
  const morphActive = isShapeMorphActive(context);

  // In `"current"` mode the item is one of a mutually-exclusive set, not an
  // on/off button — `aria-current` replaces `aria-pressed` rather than joining
  // it (never expose both; see the eBay/Primer pattern).
  const useCurrent = context.semantics === "current";

  // Radio mode swaps the button's whole role, so `aria-pressed` must go too:
  // `role="radio"` carries state via `aria-checked`.
  const useRadio = context.semantics === "radio";

  // Labels are hidden visually, so the text must survive as the accessible name.
  const textLabel = asText(children);
  const hideLabel = context.hideLabels && Boolean(textLabel);

  // A non-string tooltip can't stand in as the accessible name, so it doesn't
  // silence the warning — only a real name does.
  useAriaLabelWarning("ToggleGroupItem", {
    ariaLabel: ariaLabel ?? asText(tooltip),
    children,
  });

  const baseClassName = cn(
    toggleGroupItemVariants({
      variant: resolvedVariant,
      size: resolvedSize,
      colorVariant,
      radius: context.radius,
      shapeMorph: morphActive,
      slide: context.slide,
      hideLabel,
    }),
    context.slide && "z-10",
  );

  return {
    context,
    isDisabled,
    isSelected,
    useCurrent,
    useRadio,
    morphActive,
    textLabel,
    hideLabel,
    baseClassName,
    resolvedAriaLabel: itemAriaLabel(
      ariaLabel,
      hideLabel,
      textLabel,
      children,
      tooltip,
    ),
  };
}

/** ToggleGroupItem body: loading spinner, selected check, collapsed-label gate. */
function ItemContent({
  loading,
  showSelectedIcon,
  isSelected,
  hideLabel,
  children,
}: {
  loading: boolean;
  showSelectedIcon: boolean;
  isSelected: boolean;
  hideLabel: boolean;
  children: React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <>
      {loading && (
        <IconLoader2
          data-slot="toggle-group-item-spinner"
          className={cn(!reducedMotion && "animate-spin")}
          aria-hidden="true"
        />
      )}
      {showSelectedIcon && isSelected && !loading && (
        <IconCheck data-slot="toggle-group-item-indicator" aria-hidden="true" />
      )}
      {hideLabel ? null : children}
    </>
  );
}

function ToggleGroupItem({
  className,
  value,
  size,
  colorVariant = "default",
  loading = false,
  tooltip,
  tooltipSide = "top",
  disabledReason,
  disabled,
  children,
  onPressedChange,
  ...props
}: ToggleGroupItemProps) {
  const itemRef = React.useRef<HTMLButtonElement>(null);

  const derived = useToggleGroupItemDerived({
    size,
    colorVariant,
    loading,
    disabled,
    value,
    children,
    tooltip,
    ariaLabel: props["aria-label"],
  });

  const handlers = useToggleGroupItemHandlers({
    derived,
    value,
    itemRef,
    bounceEnabled: !loading && !derived.context.slide,
    onPressedChange,
    onFocus: props.onFocus,
    onClick: props.onClick,
  });

  return (
    <ItemTooltip
      isDisabled={derived.isDisabled}
      disabledReason={disabledReason}
      tooltip={tooltip}
      hideLabel={derived.hideLabel}
      textLabel={derived.textLabel}
      tooltipSide={tooltipSide}
    >
      <TogglePrimitive
        ref={itemRef}
        data-slot="toggle-group-item"
        data-orientation={derived.context.orientation}
        data-loading={loading || undefined}
        className={(state) =>
          cn(
            derived.baseClassName,
            typeof className === "function" ? className(state) : className,
          )
        }
        value={value}
        disabled={derived.isDisabled}
        aria-label={derived.resolvedAriaLabel}
        aria-busy={loading || undefined}
        onPressedChange={handlers.handlePressedChange}
        {...props}
        onFocus={handlers.handleFocus}
        onClick={handlers.handleClick}
        // Base UI hard-codes button semantics and `aria-pressed` on the item.
        // `useRender`/`mergeProps` is the documented polymorphism route and
        // `render`'s props merge last, so this is a supported override seam, not
        // a spread-order accident: one state attribute per mode.
        render={<button type="button" {...handlers.renderState} />}
      >
        <ItemContent
          loading={loading}
          showSelectedIcon={derived.context.showSelectedIcon}
          isSelected={derived.isSelected}
          hideLabel={derived.hideLabel}
        >
          {children}
        </ItemContent>
      </TogglePrimitive>
    </ItemTooltip>
  );
}

interface KiraToggleGroupItem {
  value: string;
  label?: React.ReactNode;
  icon?: React.ReactNode;
  tooltip?: React.ReactNode;
  disabled?: boolean;
  disabledReason?: React.ReactNode;
  loading?: boolean;
  colorVariant?: ToggleGroupItemProps["colorVariant"];
}

interface KiraToggleGroupProps extends Omit<
  ToggleGroupProps,
  "children" | "onValueChange"
> {
  /** Items as data — each becomes a `ToggleGroupItem`. */
  items: KiraToggleGroupItem[];
  onValueChange?: (value: string[]) => void;
  /**
   * Async selection handler. Selection flips instantly (`useOptimistic`) and
   * rolls back if this rejects.
   */
  onValueChangeAsync?: (value: string[]) => Promise<void>;
  /**
   * Toast text shown when `onValueChangeAsync` rejects. Distinct from the
   * inherited `errorMessage`, which is the inline validation text rendered
   * below the group.
   */
  asyncErrorMessage?: string;
  /** Render labels as tooltips only, for an icon-only dense bar. */
  dense?: boolean;
  /** Label rendered above the group, wired via `aria-labelledby`. */
  label?: React.ReactNode;
  description?: React.ReactNode;
}

/** Optimistic async group value: flips instantly, commits on resolve, notifies on reject. */
function useOptimisticGroupValue({
  value,
  defaultValue,
  onValueChange,
  onValueChangeAsync,
  asyncErrorMessage,
}: {
  value: readonly string[] | undefined;
  defaultValue: readonly string[] | undefined;
  onValueChange: ((value: string[]) => void) | undefined;
  onValueChangeAsync: ((value: string[]) => Promise<void>) | undefined;
  asyncErrorMessage: string;
}) {
  const isControlled = value !== undefined;

  const [valueState, setValueState] = React.useState<readonly string[]>(
    defaultValue ?? [],
  );

  const committed = isControlled ? value : valueState;
  const [pending, setPending] = React.useState<string[]>([]);

  const { optimisticValue: optimistic, runCommit } = useOptimisticCommit({
    value: committed,
    onCommit: onValueChangeAsync
      ? async (next) => {
          await onValueChangeAsync([...next]);
        }
      : undefined,
    onCommitted: (next) => {
      if (!isControlled) setValueState([...next]);
    },
    errorTitle: asyncErrorMessage,
  });

  const handleValueChange = (next: string[]) => {
    if (onValueChangeAsync) {
      setPending(next.filter((v) => !committed.includes(v)));
      React.startTransition(async () => {
        try {
          await runCommit(next);
        } finally {
          setPending([]);
        }
      });
    } else if (!isControlled) {
      setValueState(next);
    }

    onValueChange?.(next);
  };

  return {
    optimistic,
    pending,
    handleValueChange,
    asyncActive: !!onValueChangeAsync,
    isControlled,
  };
}

function KiraToggleGroup({
  items,
  value,
  defaultValue,
  onValueChange,
  onValueChangeAsync,
  asyncErrorMessage = "Couldn't update",
  dense = false,
  label,
  description,
  multiple,
  className,
  ...props
}: KiraToggleGroupProps) {
  const generatedId = React.useId();
  const labelId = `${generatedId}-label`;
  const descriptionId = `${generatedId}-description`;

  const { optimistic, pending, handleValueChange, asyncActive, isControlled } =
    useOptimisticGroupValue({
      value,
      defaultValue,
      onValueChange,
      onValueChangeAsync,
      asyncErrorMessage,
    });

  return (
    <KiraGroupField
      label={label}
      labelId={labelId}
      description={description}
      descriptionId={descriptionId}
    >
      <ToggleGroup
        className={className}
        multiple={multiple}
        value={asyncActive || isControlled ? optimistic : undefined}
        defaultValue={asyncActive || isControlled ? undefined : defaultValue}
        onValueChange={handleValueChange}
        aria-labelledby={label ? labelId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        {...props}
      >
        <KiraGroupItems items={items} dense={dense} pending={pending} />
      </ToggleGroup>
    </KiraGroupField>
  );
}

/** Label + description chrome above/below the KiraToggleGroup group. */
function KiraGroupField({
  children,
  label,
  labelId,
  description,
  descriptionId,
}: {
  children: React.ReactElement;
  label: React.ReactNode;
  labelId: string;
  description: React.ReactNode;
  descriptionId: string;
}) {
  if (!label && !description) return children;

  return (
    <div data-slot="toggle-group-field" className="space-y-2">
      {label && (
        <span id={labelId} className="block text-sm font-medium leading-none">
          {label}
        </span>
      )}
      {children}
      {description && (
        <span
          id={descriptionId}
          className="block text-xs text-muted-foreground"
        >
          {description}
        </span>
      )}
    </div>
  );
}

/** Renders the item-driven ToggleGroupItems for KiraToggleGroup. */
function KiraGroupItems({
  items,
  dense,
  pending,
}: {
  items: KiraToggleGroupItem[];
  dense: boolean;
  pending: readonly string[];
}) {
  return (
    <>
      {items.map((item) => (
        <ToggleGroupItem
          key={item.value}
          value={item.value}
          colorVariant={item.colorVariant}
          disabled={item.disabled}
          disabledReason={item.disabledReason}
          loading={item.loading || pending.includes(item.value)}
          tooltip={item.tooltip ?? (dense ? item.label : undefined)}
          aria-label={dense ? asText(item.label) : undefined}
        >
          {item.icon}
          {!dense && item.label}
        </ToggleGroupItem>
      ))}
    </>
  );
}

export {
  ToggleGroup,
  ToggleGroupItem,
  KiraToggleGroup,
  toggleGroupVariants,
  toggleGroupItemVariants,
};

export type {
  ToggleGroupProps,
  ToggleGroupItemProps,
  ToggleGroupSemantics,
  KiraToggleGroupProps,
  KiraToggleGroupItem,
};
