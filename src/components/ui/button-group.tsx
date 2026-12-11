/* oxlint-disable react/only-export-components -- compound component exports are required by the public API */
"use client";

import * as React from "react";
import {
  isFunctionProp,
  omitComponentProps,
  resolveComponentDefaults,
} from "@/lib/component-utils";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { cva } from "class-variance-authority";
import { IconLoader2 } from "@tabler/icons-react";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { useRender } from "@base-ui/react/use-render";
import { mergeProps } from "@base-ui/react/merge-props";
import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Separator, type SeparatorProps } from "@/components/ui/separator";

const buttonGroupVariants = cva(
  "inline-flex items-center [&>[data-slot=button]]:shadow-none [&>[data-slot=toggle-group-item]]:shadow-none *:focus-visible:relative *:focus-visible:z-10 [&>input]:flex-1",
  {
    variants: {
      orientation: {
        horizontal:
          "flex-row [&>[data-slot=button]]:w-auto [&>[data-slot=toggle-group-item]]:w-auto",
        vertical:
          "flex-col [&>[data-slot=button]]:w-full [&>[data-slot=toggle-group-item]]:w-full",
      },
      connected: {
        true: "gap-0",
        false: "gap-1",
      },

      // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
      shape: {
        default: "",
        pill: "rounded-full [&>[data-slot=button]]:rounded-full [&>[data-slot=toggle-group-item]]:rounded-full",
      },
    },
    defaultVariants: {
      orientation: "horizontal",
      connected: true,

      // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
      shape: "default",
    },
  },
);

const buttonGroupSizeVariants = cva("inline-flex", {
  variants: {
    size: {
      xs: "[&>[data-slot=button]]:h-6 [&>[data-slot=button]]:px-2 [&>[data-slot=button]]:text-xs [&>[data-slot=toggle-group-item]]:h-6 [&>[data-slot=toggle-group-item]]:px-2 [&>[data-slot=toggle-group-item]]:text-xs",
      // kira-kit-ignore arbitrary-values: compact button-group keeps 12.8px text (documented inconsistency, PR follow-up)
      // kira-kit-ignore spacing-scale: compact button-group ladder is a documented non-change (PR follow-up)
      sm: "[&>[data-slot=button]]:h-7 [&>[data-slot=button]]:px-2.5 [&>[data-slot=button]]:text-[0.8rem] [&>[data-slot=toggle-group-item]]:h-7 [&>[data-slot=toggle-group-item]]:px-2.5 [&>[data-slot=toggle-group-item]]:text-[0.8rem]",
      default:
        // kira-kit-ignore spacing-scale: compact button-group ladder is a documented non-change (PR follow-up)
        "[&>[data-slot=button]]:h-8 [&>[data-slot=button]]:px-2.5 [&>[data-slot=button]]:text-sm [&>[data-slot=toggle-group-item]]:h-8 [&>[data-slot=toggle-group-item]]:px-2.5 [&>[data-slot=toggle-group-item]]:text-sm",
      lg: "[&>[data-slot=button]]:h-9 [&>[data-slot=button]]:px-3 [&>[data-slot=button]]:text-base [&>[data-slot=toggle-group-item]]:h-9 [&>[data-slot=toggle-group-item]]:px-3 [&>[data-slot=toggle-group-item]]:text-base",
    },
    gap: {
      none: "gap-0",
      // kira-kit-ignore spacing-scale: compact button-group ladder is a documented non-change (PR follow-up)
      sm: "gap-0.5",
      default: "gap-1",
      lg: "gap-2",
    },
    justify: {
      start: "justify-start",
      center: "justify-center",
      end: "justify-end",
      between: "justify-between",
      around: "justify-around",
    },
  },
  defaultVariants: {
    size: "default",
    gap: undefined,
    justify: "start",
  },
});

// Connected-group seam: flatten the inner edges of buttons/toggle items with
// logical properties (RTL-safe) instead of cloneElement position classes.
// Scoped to buttons/items only so separators keep their own borders.
const connectedRoundingClasses = {
  horizontal:
    "[&>[data-slot=button]:not(:last-child)]:rounded-e-none [&>[data-slot=toggle-group-item]:not(:last-child)]:rounded-e-none [&>[data-slot=button]+[data-slot=button]]:rounded-s-none [&>[data-slot=button]+[data-slot=button]]:border-s-0 [&>[data-slot=toggle-group-item]+[data-slot=toggle-group-item]]:rounded-s-none [&>[data-slot=toggle-group-item]+[data-slot=toggle-group-item]]:border-s-0",
  vertical:
    "[&>[data-slot=button]:not(:last-child)]:rounded-b-none [&>[data-slot=toggle-group-item]:not(:last-child)]:rounded-b-none [&>[data-slot=button]+[data-slot=button]]:rounded-t-none [&>[data-slot=button]+[data-slot=button]]:border-t-0 [&>[data-slot=toggle-group-item]+[data-slot=toggle-group-item]]:rounded-t-none [&>[data-slot=toggle-group-item]+[data-slot=toggle-group-item]]:border-t-0",
};

type ButtonGroupOrientation = "horizontal" | "vertical";

type ButtonGroupSize = "xs" | "sm" | "default" | "lg";

type ButtonGroupGap = "none" | "sm" | "default" | "lg";

type ButtonGroupJustify = "start" | "center" | "end" | "between" | "around";

// oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
type ButtonGroupShape = "default" | "pill";

type SelectionMode = "none" | "single" | "multiple";

/** Deselecting the active single-select item emits `null` (was `""`). */
type ButtonGroupValue = string | string[] | null;

interface ButtonGroupContextValue {
  selectable: boolean;
  variant?: ButtonProps["variant"];
  disabled?: boolean;
  segmented?: boolean;
}

const ButtonGroupContext = React.createContext<ButtonGroupContextValue | null>(
  null,
);

const useButtonGroupContext = () => {
  const context = React.useContext(ButtonGroupContext);

  if (!context) {
    throw new Error(
      "ButtonGroup compound components must be used within a ButtonGroup",
    );
  }

  return context;
};

interface ButtonGroupProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "onChange" | "defaultValue"
> {
  orientation?: ButtonGroupOrientation;
  size?: ButtonGroupSize;
  gap?: ButtonGroupGap;
  justify?: ButtonGroupJustify;

  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
  shape?: ButtonGroupShape;
  value?: ButtonGroupValue;
  onChange?: (value: ButtonGroupValue) => void;
  selectionMode?: SelectionMode;
  connected?: boolean;
  /**
   * Segmented-control mode: renders an animated sliding pill behind the
   * selected item. Only meaningful with `selectionMode="single"`.
   */
  segmented?: boolean;
  animated?: boolean;
  animationStagger?: number;
  variant?: ButtonProps["variant"];
  disabled?: boolean;
  loop?: boolean;
  dir?: "ltr" | "rtl";
  ref?: React.Ref<HTMLDivElement>;
}

/** Entrance stagger for group buttons; no-op unless animated and motion allowed. */
function useEntranceAnimation(
  containerRef: React.RefObject<HTMLDivElement | null>,
  {
    animated,
    orientation,
    animationStagger,
    reducedMotion,
  }: {
    animated: boolean;
    orientation: ButtonGroupOrientation;
    animationStagger: number;
    reducedMotion: boolean;
  },
) {
  useGSAP(
    () => {
      if (!animated || reducedMotion || !containerRef.current) return;

      const buttons = containerRef.current.querySelectorAll(
        "[data-slot=button], [data-slot=toggle-group-item]",
      );

      if (buttons.length > 0) {
        gsap.set(buttons, { transition: "none" });
        gsap.fromTo(
          buttons,
          {
            opacity: 0,
            y: orientation === "vertical" ? -10 : 0,
            x: orientation === "horizontal" ? -10 : 0,
          },
          {
            opacity: 1,
            y: 0,
            x: 0,
            stagger: Math.max(0, animationStagger) / 1000,
            duration: 0.3,
            ease: "power2.out",
            clearProps: "opacity,transform,transition",
          },
        );
      }
    },
    {
      scope: containerRef,
      dependencies: [animated, orientation, animationStagger, reducedMotion],
    },
  );
}

/** Segmented sliding pill: measure the selected item and slide behind it. */
function useSegmentedIndicator(
  containerRef: React.RefObject<HTMLDivElement | null>,
  indicatorRef: React.RefObject<HTMLDivElement | null>,
  {
    enabled,
    selectedValue,
    reducedMotion,
  }: {
    enabled: boolean;
    selectedValue: string | null;
    reducedMotion: boolean;
  },
) {
  useGSAP(
    () => {
      const container = containerRef.current;
      const indicator = indicatorRef.current;

      if (!enabled || !container || !indicator) return;

      const selected = container.querySelector<HTMLElement>(
        '[data-slot="toggle-group-item"][data-pressed]',
      );

      if (!selected) {
        gsap.to(indicator, { autoAlpha: 0, duration: 0 });

        return;
      }

      const cRect = container.getBoundingClientRect();
      const sRect = selected.getBoundingClientRect();

      gsap.to(indicator, {
        autoAlpha: 1,
        x: sRect.left - cRect.left,
        y: sRect.top - cRect.top,
        width: sRect.width,
        height: sRect.height,
        duration: reducedMotion ? 0 : 0.25,
        ease: "power3.out",
        overwrite: "auto",
      });
    },
    {
      scope: containerRef,
      dependencies: [enabled, selectedValue, reducedMotion],
    },
  );
}

/** Shared visual classes for the group container (both plain and primitive). */
function buildContainerClasses({
  orientation,
  size,
  gap,
  justify,

  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
  shape: cornerStyle,
  connected,
  segmented,
  className,
}: Pick<
  ButtonGroupProps,
  | "orientation"
  | "size"
  | "gap"
  | "justify"
  | "shape"
  | "connected"
  | "segmented"
  | "className"
>): string {
  return cn(
    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
    buttonGroupVariants({ orientation, connected, shape: cornerStyle }),
    buttonGroupSizeVariants({
      size,
      gap: connected && !gap ? undefined : gap,
      justify,
    }),
    connected &&
      !segmented &&
      connectedRoundingClasses[orientation ?? "horizontal"],
    segmented &&
      "relative bg-muted p-1 rounded-lg gap-1 data-[connected=true]:gap-1",
    segmented && cornerStyle === "pill" && "rounded-full",
    className,
  );
}

/** Sliding pill behind the selected item in segmented mode. */
function SegmentedIndicator({
  indicatorRef,
  pill,
}: {
  indicatorRef: React.RefObject<HTMLDivElement | null>;
  pill: boolean;
}) {
  return (
    <div
      ref={indicatorRef}
      data-slot="segmented-indicator"
      aria-hidden="true"
      className={cn(
        "invisible absolute left-0 top-0 z-0 rounded-md bg-background shadow-sm",
        pill && "rounded-full",
      )}
    />
  );
}

// Public defaults; merged instead of inline destructuring defaults so the
// component body stays within the complexity budget.
const GROUP_DEFAULTS = {
  orientation: "horizontal",

  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Shape names denote the intentional public geometric corner API and CVA variant keys; renaming them would break consumers.
  shape: "default",
  value: null,
  selectionMode: "none",
  connected: true,
  segmented: false,
  animated: false,
  animationStagger: 50,
  disabled: false,
  loop: true,
} as const;

const BUTTON_GROUP_OWN_KEYS = [
  "className",
  "size",
  "gap",
  "justify",
  "value",
  "onChange",
  "variant",
  "dir",
  "children",
  "orientation",
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- `shape` is a published corner-style prop retained for API compatibility.
  "shape",
  "selectionMode",
  "connected",
  "segmented",
  "animated",
  "animationStagger",
  "disabled",
  "loop",
  "ref",
] as const;

function mergeElementRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (isFunctionProp(ref)) {
        ref(node);
      } else if (ref && "current" in ref) {
        ref.current = node;
      }
    }
  };
}

function toPrimitiveValue(value: ButtonGroupValue): string[] {
  if (Array.isArray(value)) return value;

  return value === null ? [] : [value];
}

function ButtonGroup(inputProps: ButtonGroupProps) {
  const resolved = resolveComponentDefaults(inputProps, GROUP_DEFAULTS);
  const props = omitComponentProps(resolved, BUTTON_GROUP_OWN_KEYS);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const indicatorRef = React.useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const isSelectable = resolved.selectionMode !== "none";
  const mergedRef = mergeElementRefs(containerRef, resolved.ref);

  useEntranceAnimation(containerRef, {
    animated: resolved.animated,
    orientation: resolved.orientation,
    animationStagger: resolved.animationStagger,
    reducedMotion,
  });

  // Base UI sets `data-pressed` on pressed items (presence attribute).
  useSegmentedIndicator(containerRef, indicatorRef, {
    enabled: resolved.segmented,
    selectedValue: Array.isArray(resolved.value) ? null : resolved.value,
    reducedMotion,
  });

  const containerClasses = buildContainerClasses(resolved);

  const indicator = resolved.segmented ? (
    <SegmentedIndicator
      indicatorRef={indicatorRef}
      // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- `shape` is a published corner-style prop retained for API compatibility.
      pill={resolved.shape === "pill"}
    />
  ) : null;

  const sharedAttrs = {
    "data-slot": "button-group",
    "data-connected": resolved.connected,
    "data-segmented": resolved.segmented || undefined,
    dir: resolved.dir,
    className: containerClasses,
  };

  return (
    <ButtonGroupContext.Provider
      value={{
        selectable: isSelectable,
        variant: resolved.variant,
        disabled: resolved.disabled,
        segmented: resolved.segmented,
      }}
    >
      {isSelectable ? (
        <ToggleGroupPrimitive
          ref={mergedRef}
          value={toPrimitiveValue(resolved.value)}
          onValueChange={(groupValue) =>
            resolved.onChange?.(
              resolved.selectionMode === "single"
                ? (groupValue[0] ?? null)
                : groupValue,
            )
          }
          multiple={resolved.selectionMode === "multiple"}
          orientation={resolved.orientation}
          loopFocus={resolved.loop}
          disabled={resolved.disabled}
          aria-orientation={resolved.orientation}
          {...sharedAttrs}
          {...props}
        >
          {indicator}
          {resolved.children}
        </ToggleGroupPrimitive>
      ) : (
        <div
          ref={mergedRef}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This composite div groups controls or content without introducing fieldset form behavior, default styling, or a different public ref element.
          role="group"
          data-orientation={resolved.orientation}
          {...sharedAttrs}
          {...props}
        >
          {indicator}
          {resolved.children}
        </div>
      )}
    </ButtonGroupContext.Provider>
  );
}

interface ToggleGroupItemProps extends Omit<ButtonProps, "ref"> {
  value: string;
}

const pressedClassByVariant: Partial<
  Record<NonNullable<ButtonProps["variant"]>, string>
> = {
  outline:
    "data-[pressed]:bg-primary data-[pressed]:text-primary-foreground data-[pressed]:hover:bg-primary/90",
  default: "data-[pressed]:bg-primary data-[pressed]:text-primary-foreground",
  secondary:
    "data-[pressed]:bg-secondary data-[pressed]:text-secondary-foreground",
  ghost: "data-[pressed]:bg-muted",
  success: "data-[pressed]:bg-success data-[pressed]:text-success-foreground",
  warning: "data-[pressed]:bg-warning data-[pressed]:text-warning-foreground",
  destructive:
    "data-[pressed]:bg-destructive data-[pressed]:text-destructive-foreground",
};

function ToggleGroupItem({
  value,
  className,
  variant: localVariant,
  disabled: localDisabled,
  ...props
}: ToggleGroupItemProps) {
  const {
    selectable,
    variant: groupVariant,
    disabled: groupDisabled,
    segmented,
  } = useButtonGroupContext();

  const isDisabled = Boolean(groupDisabled || localDisabled);
  const effectiveVariant = localVariant ?? groupVariant ?? "outline";

  const buttonVariant = segmented ? "ghost" : effectiveVariant;

  const itemClasses = segmented
    ? "z-10 bg-transparent hover:bg-transparent text-muted-foreground data-[pressed]:text-foreground"
    : pressedClassByVariant[effectiveVariant ?? "outline"];

  const button = (
    <Button
      data-slot="toggle-group-item"
      variant={buttonVariant}
      className={cn("relative overflow-hidden", itemClasses, className)}
      disabled={isDisabled}
      {...props}
    />
  );

  if (!selectable) {
    return button;
  }

  // The Base UI Toggle consumes the group context, supplies `data-pressed`
  // and `aria-pressed`, and merges its props onto the rendered Button
  // (render's props merge last, so `data-slot` survives).
  return (
    <TogglePrimitive value={value} disabled={isDisabled} render={button} />
  );
}

function ButtonGroupSeparator({
  className,
  orientation = "vertical",
  ...props
}: SeparatorProps) {
  return (
    <Separator
      data-slot="button-group-separator"
      orientation={orientation}
      className={cn("mx-1 self-stretch", className)}
      {...props}
    />
  );
}

interface ButtonGroupTextProps extends useRender.ComponentProps<"div"> {}

function ButtonGroupText({
  className,
  render,
  ...props
}: ButtonGroupTextProps) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      // SAFETY: The default data-slot and className object is a valid div-props object.
      {
        "data-slot": "button-group-text",
        className: cn(
          "flex items-center [&_svg]:pointer-events-none px-2 text-sm text-muted-foreground",
          className,
        ),
      } as React.ComponentPropsWithoutRef<"div">,
      // SAFETY: ButtonGroupTextProps extends useRender.ComponentProps<"div">.
      props as React.ComponentPropsWithoutRef<"div">,
    ),
    render,
  });
}

interface ButtonGroupToolbarProps extends ButtonGroupProps {
  label?: string;
}

function ButtonGroupToolbar({
  label,
  className,
  children,
  "aria-label": ariaLabelProp,
  ...props
}: ButtonGroupToolbarProps) {
  const toolbarId = React.useId();
  const labelId = label ? `${toolbarId}-label` : undefined;

  const ariaLabel = label
    ? undefined
    : (ariaLabelProp ?? "Button group toolbar");

  return (
    <div
      role="toolbar"
      aria-labelledby={labelId}
      aria-label={ariaLabel}
      className={cn("flex flex-col gap-2", className)}
    >
      {label && (
        <span
          id={labelId}
          className="text-sm font-medium text-muted-foreground"
        >
          {label}
        </span>
      )}
      <ButtonGroup {...props}>{children}</ButtonGroup>
    </div>
  );
}

interface KiraButtonGroupItem {
  value: string;
  label: string;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  variant?: ButtonProps["variant"];
  className?: string;
  "aria-label"?: string;
}

interface KiraButtonGroupProps extends Omit<
  ButtonGroupProps,
  "children" | "onChange" | "defaultValue"
> {
  items?: KiraButtonGroupItem[];
  children?: React.ReactNode;
  value?: ButtonGroupValue;
  defaultValue?: ButtonGroupValue;
  onChange?: (value: ButtonGroupValue) => void;
  onValueChange?: (value: ButtonGroupValue) => void;
  selectionMode?: SelectionMode;
  type?: "single" | "multiple";
  required?: boolean;
  dir?: "ltr" | "rtl";
  fullWidth?: boolean;
  toolbar?: boolean;
  toolbarLabel?: string;
  allowEmpty?: boolean;
  onItemClick?: (value: string) => void;
}

function shouldRejectSelectionChange(
  newValue: ButtonGroupValue,
  selectionMode: SelectionMode,
  required: boolean,
  allowEmpty: boolean,
): boolean {
  if (selectionMode === "single" && newValue === null) {
    return required || !allowEmpty;
  }

  return (
    required &&
    selectionMode === "multiple" &&
    Array.isArray(newValue) &&
    newValue.length === 0
  );
}

function renderButtonGroupItems(
  items: KiraButtonGroupItem[],
  onItemClick: ((value: string) => void) | undefined,
) {
  return items.map((item) => (
    <ToggleGroupItem
      key={item.value}
      value={item.value}
      disabled={item.disabled || item.loading}
      leftIcon={
        item.loading ? (
          <IconLoader2
            className="size-4 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          item.icon
        )
      }
      rightIcon={item.rightIcon}
      variant={item.variant}
      className={item.className}
      aria-label={item["aria-label"]}
      aria-busy={item.loading || undefined}
      onClick={() => onItemClick?.(item.value)}
    >
      {item.label}
    </ToggleGroupItem>
  ));
}

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const KIRA_BUTTON_GROUP_DEFAULTS = {
  selectionMode: "none",
  required: false,
  fullWidth: false,
  allowEmpty: true,
  toolbar: false,
} as const;

function KiraButtonGroup(input: KiraButtonGroupProps) {
  const {
    items,
    children,
    value,
    defaultValue,
    onChange,
    onValueChange,
    selectionMode,
    type,
    required,
    dir,
    fullWidth,
    allowEmpty,
    toolbar,
    toolbarLabel,
    onItemClick,
    className,
    ...props
  } = resolveComponentDefaults(input, KIRA_BUTTON_GROUP_DEFAULTS);

  const [internalValue, setInternalValue] = React.useState<ButtonGroupValue>(
    defaultValue ?? null,
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;
  const resolvedSelectionMode = type ?? selectionMode;

  const handleChange = (newValue: ButtonGroupValue) => {
    if (
      shouldRejectSelectionChange(
        newValue,
        resolvedSelectionMode,
        required,
        allowEmpty,
      )
    ) {
      return;
    }

    if (!isControlled) setInternalValue(newValue);

    onChange?.(newValue);
    onValueChange?.(newValue);
  };

  const content =
    items && items.length > 0
      ? renderButtonGroupItems(items, onItemClick)
      : children;

  if (toolbar) {
    return (
      <ButtonGroupToolbar
        label={toolbarLabel}
        className={cn(fullWidth && "w-full", className)}
        value={currentValue}
        onChange={handleChange}
        selectionMode={resolvedSelectionMode}
        dir={dir}
        {...props}
      >
        {content}
      </ButtonGroupToolbar>
    );
  }

  return (
    <ButtonGroup
      value={currentValue}
      onChange={handleChange}
      selectionMode={resolvedSelectionMode}
      className={cn(fullWidth && "w-full", className)}
      dir={dir}
      {...props}
    >
      {content}
    </ButtonGroup>
  );
}

export {
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
  ButtonGroupToolbar,
  ToggleGroupItem,
  KiraButtonGroup,
  buttonGroupVariants,
  buttonGroupSizeVariants,
};

export type {
  ButtonGroupProps,
  ButtonGroupToolbarProps,
  ToggleGroupItemProps,
  ButtonGroupTextProps,
  KiraButtonGroupProps,
  KiraButtonGroupItem,
  SelectionMode,
};
