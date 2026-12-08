"use client";

import * as React from "react";
import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";
import { cva, type VariantProps } from "class-variance-authority";

import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "cn";
import { isFunctionProp, omitComponentProps } from "@/lib/component-utils";

const separatorVariants = cva(
  "shrink-0 data-[orientation=horizontal]:h-[var(--separator-size)] data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-[var(--separator-size)] data-[orientation=vertical]:self-stretch",
  {
    variants: {
      size: {
        xs: "[--separator-size:1px]",
        sm: "[--separator-size:1px]",
        default: "[--separator-size:1px]",
        md: "[--separator-size:2px]",
        lg: "[--separator-size:4px]",
        xl: "[--separator-size:6px]",
      },
      lineStyle: {
        solid: "bg-[var(--separator-color)]",
        dashed:
          "border-0 border-dashed border-[var(--separator-color)] data-[orientation=horizontal]:border-t-[length:var(--separator-size)] data-[orientation=vertical]:border-s-[length:var(--separator-size)]",
        dotted:
          "border-0 border-dotted border-[var(--separator-color)] data-[orientation=horizontal]:border-t-[length:var(--separator-size)] data-[orientation=vertical]:border-s-[length:var(--separator-size)]",
        gradient:
          "bg-linear-to-r from-transparent via-[var(--separator-gradient,var(--separator-color))] to-transparent data-[orientation=vertical]:bg-linear-to-b",
      },
      color: {
        default: "[--separator-color:var(--border)]",
        primary: "[--separator-color:var(--primary)]",
        secondary: "[--separator-color:var(--secondary)]",
        muted: "[--separator-color:var(--muted)]",
        destructive: "[--separator-color:var(--destructive)]",
        success: "[--separator-color:var(--success)]",
        warning: "[--separator-color:var(--warning)]",
        info: "[--separator-color:var(--info)]",
      },
      gradient: {
        none: "",
        fade: "",
        primary: "[--separator-gradient:var(--primary)]",
      },
    },
    defaultVariants: {
      size: "default",
      lineStyle: "solid",
      color: "default",
      gradient: "none",
    },
  },
);

const separatorLabelVariants = cva(
  "inline-flex min-w-0 items-center gap-2 wrap-anywhere text-xs font-medium text-muted-foreground",
);

type SeparatorLabelProps = React.ComponentProps<"span">;

function SeparatorLabel({ className, ...props }: SeparatorLabelProps) {
  return (
    <span
      data-slot="separator-label"
      className={cn(separatorLabelVariants(), className)}
      {...props}
    />
  );
}

type SeparatorSpacing = "none" | "sm" | "default" | "lg";

const spacingClasses = {
  horizontal: { none: "", sm: "my-2", default: "my-4", lg: "my-6" },
  vertical: { none: "", sm: "mx-2", default: "mx-4", lg: "mx-6" },
} satisfies Record<"horizontal" | "vertical", Record<SeparatorSpacing, string>>;

const insetClasses = {
  horizontal: {
    none: "",
    sm: "mx-2 w-auto",
    default: "mx-4 w-auto",
    lg: "mx-6 w-auto",
  },
  vertical: { none: "", sm: "my-2", default: "my-4", lg: "my-6" },
} satisfies Record<"horizontal" | "vertical", Record<SeparatorSpacing, string>>;

interface SeparatorProps
  extends
    Omit<SeparatorPrimitive.Props, "children" | "color">,
    VariantProps<typeof separatorVariants> {
  label?: React.ReactNode;
  labelAlign?: "start" | "center" | "end";
  labelIcon?: React.ReactNode;
  labelIconPosition?: "left" | "right";
  labelClassName?: string;
  lineClassName?: string;
  spacing?: SeparatorSpacing;
  inset?: SeparatorSpacing;
  /** Hide a visual rule from assistive technology. Base UI has no decorative prop. */
  decorative?: boolean;
}

function Separator({
  className,
  orientation = "horizontal",
  size,
  lineStyle,
  color,
  gradient,
  label,
  labelAlign,
  labelIcon,
  labelIconPosition,
  labelClassName,
  lineClassName,
  spacing,
  inset,
  decorative,
  role,
  "aria-hidden": ariaHidden,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  ...props
}: SeparatorProps) {
  const id = React.useId();
  const hasLabel = hasSeparatorLabel(label);
  const horizontal = orientation === "horizontal";

  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      {...props}
      role={decorative ? "presentation" : (role ?? "separator")}
      aria-hidden={decorative ? true : ariaHidden}
      aria-label={ariaLabel}
      aria-labelledby={
        labelledBy ?? (hasLabel && !decorative && !ariaLabel ? id : undefined)
      }
      className={(state) =>
        cn(
          hasLabel
            ? "flex min-w-0 items-center gap-3"
            : separatorVariants({ size, lineStyle, color, gradient }),
          hasLabel &&
            (horizontal ? "w-full" : "h-full min-h-0 w-auto flex-col"),
          spacing && spacingClasses[orientation][spacing],
          inset && insetClasses[orientation][inset],
          {
            "data-[orientation=horizontal]:w-auto":
              !hasLabel && inset && inset !== "none" && horizontal,
          },
          isFunctionProp(className) ? className(state) : className,
        )
      }
    >
      {hasLabel && (
        <SeparatorLabeledContent
          id={id}
          orientation={orientation}
          horizontal={horizontal}
          size={size}
          lineStyle={lineStyle}
          color={color}
          gradient={gradient}
          lineClassName={lineClassName}
          label={label}
          labelAlign={labelAlign}
          labelIcon={labelIcon}
          labelIconPosition={labelIconPosition}
          labelClassName={labelClassName}
        />
      )}
    </SeparatorPrimitive>
  );
}

interface SeparatorAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  disabledReason?: string;
  pending?: boolean;
}

interface KiraSeparatorBaseProps
  extends
    Omit<React.ComponentProps<"div">, "children" | "color">,
    VariantProps<typeof separatorVariants> {
  label: React.ReactNode;
  labelAlign?: "start" | "center" | "end";
  labelIcon?: React.ReactNode;
  labelIconPosition?: "left" | "right";
  labelClassName?: string;
  lineClassName?: string;
  orientation?: "horizontal" | "vertical";
  spacing?: SeparatorSpacing;
  inset?: SeparatorSpacing;
  count?: number;
  countLabel?: string;
  description?: React.ReactNode;
  disabled?: boolean;
  disabledReason?: string;
}

type KiraSeparatorProps = KiraSeparatorBaseProps &
  (
    | {
        collapsible?: false;
        action?: SeparatorAction;
        children?: never;
        open?: never;
        defaultOpen?: never;
        onOpenChange?: never;
        keepMounted?: never;
        motion?: never;
      }
    | {
        collapsible: true;
        action?: never;
        children: React.ReactNode;
        open?: boolean;
        defaultOpen?: boolean;
        onOpenChange?: React.ComponentProps<typeof Collapsible>["onOpenChange"];
        keepMounted?: boolean;
        motion?: boolean;
      }
  );

const KIRA_SEPARATOR_BOUNDARY_KEYS = [
  "label",
  "labelAlign",
  "labelIcon",
  "labelIconPosition",
  "labelClassName",
  "lineClassName",
  "size",
  "lineStyle",
  "color",
  "gradient",
  "count",
  "countLabel",
] as const;

function KiraSeparator({
  orientation = "horizontal",
  spacing,
  inset,
  description,
  disabled = false,
  disabledReason,
  collapsible = false,
  action,
  children,
  open,
  defaultOpen,
  onOpenChange,
  keepMounted,
  motion,
  className,
  "aria-describedby": describedBy,
  ...rest
}: KiraSeparatorProps) {
  const id = React.useId();
  const reason = disabledReason ?? action?.disabledReason;
  const isDisabled = Boolean(disabled || action?.disabled === true);
  const props = omitComponentProps(rest, KIRA_SEPARATOR_BOUNDARY_KEYS);

  const details = separatorDetailsId(
    id,
    describedBy,
    description,
    isDisabled,
    reason,
  );

  const rootClass = separatorRootClass(orientation, spacing, inset, className);

  return (
    <KiraSeparatorRoot
      id={id}
      props={props}
      details={details}
      rootClass={rootClass}
      collapsible={collapsible}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      disabled={disabled}
      keepMounted={keepMounted}
      motion={motion}
      description={description}
      isDisabled={isDisabled}
      reason={reason}
      panelChildren={children}
    >
      <KiraSeparatorBoundary
        id={id}
        orientation={orientation}
        collapsible={collapsible}
        disabled={disabled}
        isDisabled={isDisabled}
        reason={reason}
        details={details}
        action={action}
        boundary={rest}
      />
    </KiraSeparatorRoot>
  );
}

type KiraSeparatorRootProps = {
  id: string;
  props: Omit<React.ComponentProps<"div">, "children" | "color">;
  details: string | undefined;
  rootClass: string;
  collapsible: boolean;
  open: boolean | undefined;
  defaultOpen: boolean | undefined;
  onOpenChange: KiraSeparatorProps["onOpenChange"];
  disabled: boolean;
  keepMounted: boolean | undefined;
  motion: boolean | undefined;
  description: React.ReactNode;
  isDisabled: boolean;
  reason: string | undefined;
  panelChildren: React.ReactNode;
  children: React.ReactNode;
};

function KiraSeparatorRoot({
  id,
  props,
  details,
  rootClass,
  collapsible,
  open,
  defaultOpen = false,
  onOpenChange,
  disabled,
  keepMounted = false,
  motion = true,
  description,
  isDisabled,
  reason,
  panelChildren,
  children,
}: KiraSeparatorRootProps) {
  const detailNodes = (
    <KiraSeparatorDetails
      id={id}
      description={description}
      isDisabled={isDisabled}
      reason={reason}
    />
  );

  if (collapsible) {
    return (
      <Collapsible
        data-slot="kira-separator"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
        role="group"
        {...props}
        aria-labelledby={id + "-label"}
        aria-describedby={details}
        className={rootClass}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        disabled={disabled}
        motion={motion}
      >
        {children}
        {detailNodes}
        <CollapsibleContent
          data-slot="kira-separator-panel"
          size="none"
          keepMounted={keepMounted}
          className="mt-3"
        >
          {panelChildren}
        </CollapsibleContent>
      </Collapsible>
    );
  }

  return (
    <div
      data-slot="kira-separator"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
      role="group"
      {...props}
      aria-labelledby={id + "-label"}
      aria-describedby={details}
      className={rootClass}
    >
      {children}
      {detailNodes}
    </div>
  );
}

export {
  Separator,
  SeparatorLabel,
  KiraSeparator,
  separatorVariants,
  separatorLabelVariants,
};

export type {
  SeparatorProps,
  SeparatorLabelProps,
  SeparatorSpacing,
  SeparatorAction,
  KiraSeparatorProps,
};

function hasSeparatorLabel(label: React.ReactNode) {
  return (
    label !== undefined && label !== null && label !== false && label !== ""
  );
}

function separatorRootClass(
  orientation: "horizontal" | "vertical",
  spacing: SeparatorSpacing | undefined,
  inset: SeparatorSpacing | undefined,
  className: string | undefined,
) {
  return cn(
    "min-w-0",
    spacing && spacingClasses[orientation][spacing],
    inset && insetClasses[orientation][inset],
    className,
  );
}

function separatorDetailsId(
  id: string,
  describedBy: string | undefined,
  description: React.ReactNode,
  isDisabled: boolean,
  reason: string | undefined,
) {
  return (
    [
      describedBy,
      description == null ? undefined : id + "-description",
      isDisabled && reason ? id + "-reason" : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

function SeparatorIconSlot({
  slot,
  icon,
  position,
  target,
}: {
  slot: "separator-icon" | "kira-separator-icon";
  icon: React.ReactNode;
  position: "left" | "right";
  target: "left" | "right";
}) {
  if (icon == null || position !== target) return null;

  return (
    <span
      data-slot={slot}
      aria-hidden="true"
      className="flex shrink-0 items-center [&_svg]:size-4"
    >
      {icon}
    </span>
  );
}

function SeparatorLabeledContent({
  id,
  orientation,
  horizontal,
  size,
  lineStyle,
  color,
  gradient,
  lineClassName,
  label,
  labelAlign = "center",
  labelIcon,
  labelIconPosition = "left",
  labelClassName,
}: {
  id: string;
  orientation: "horizontal" | "vertical";
  horizontal: boolean;
  size: SeparatorProps["size"];
  lineStyle: SeparatorProps["lineStyle"];
  color: SeparatorProps["color"];
  gradient: SeparatorProps["gradient"];
  lineClassName: string | undefined;
  label: React.ReactNode;
  labelAlign: SeparatorProps["labelAlign"];
  labelIcon: React.ReactNode;
  labelIconPosition: SeparatorProps["labelIconPosition"];
  labelClassName: string | undefined;
}) {
  const renderLine = (position: "start" | "end") => (
    <span
      key={position}
      data-slot="separator-line"
      data-orientation={orientation}
      aria-hidden="true"
      className={cn(
        separatorVariants({ size, lineStyle, color, gradient }),
        "flex-1",
        horizontal ? "data-[orientation=horizontal]:w-auto" : "min-h-4",
        lineClassName,
      )}
    />
  );

  return (
    <>
      {labelAlign !== "start" && renderLine("start")}
      <SeparatorLabel id={id} className={labelClassName}>
        <SeparatorIconSlot
          slot="separator-icon"
          icon={labelIcon}
          position={labelIconPosition}
          target="left"
        />
        <span
          data-slot="separator-label-text"
          className="min-w-0 wrap-anywhere"
        >
          {label}
        </span>
        <SeparatorIconSlot
          slot="separator-icon"
          icon={labelIcon}
          position={labelIconPosition}
          target="right"
        />
      </SeparatorLabel>
      {labelAlign !== "end" && renderLine("end")}
    </>
  );
}

function KiraSeparatorLabel({
  id,
  label,
  labelIcon,
  labelIconPosition = "left",
  labelClassName,
  count,
  countLabel = "items",
}: {
  id: string;
  label: React.ReactNode;
  labelIcon: React.ReactNode;
  labelIconPosition: KiraSeparatorProps["labelIconPosition"];
  labelClassName: string | undefined;
  count: number | undefined;
  countLabel: KiraSeparatorProps["countLabel"];
}) {
  const validCount =
    count != null && Number.isFinite(count)
      ? Math.max(0, Math.floor(count))
      : undefined;

  return (
    <SeparatorLabel
      id={id + "-label"}
      className={cn("text-foreground", labelClassName)}
    >
      <SeparatorIconSlot
        slot="kira-separator-icon"
        icon={labelIcon}
        position={labelIconPosition}
        target="left"
      />
      <span
        data-slot="kira-separator-label-text"
        className="min-w-0 wrap-anywhere"
      >
        {label}
      </span>
      {validCount !== undefined && (
        // kira-kit-ignore spacing-scale: separator label chip uses badge-tier padding
        <span
          data-slot="kira-separator-count"
          aria-label={validCount.toLocaleString() + " " + countLabel}
          className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground tabular-nums"
        >
          {validCount.toLocaleString()}
        </span>
      )}
      <SeparatorIconSlot
        slot="kira-separator-icon"
        icon={labelIcon}
        position={labelIconPosition}
        target="right"
      />
    </SeparatorLabel>
  );
}

type KiraSeparatorBoundaryProps = {
  id: string;
  orientation: "horizontal" | "vertical";
  collapsible: boolean;
  disabled: boolean;
  isDisabled: boolean;
  reason: string | undefined;
  details: string | undefined;
  action: SeparatorAction | undefined;
  boundary: Pick<
    KiraSeparatorBaseProps,
    (typeof KIRA_SEPARATOR_BOUNDARY_KEYS)[number]
  >;
};

function KiraSeparatorBoundary({
  id,
  orientation,
  collapsible,
  disabled,
  isDisabled,
  reason,
  details,
  action,
  boundary: {
    label,
    labelAlign = "center",
    labelIcon,
    labelIconPosition,
    labelClassName,
    lineClassName,
    size,
    lineStyle,
    color,
    gradient,
    count,
    countLabel,
  },
}: KiraSeparatorBoundaryProps) {
  const horizontal = orientation === "horizontal";

  const renderLine = (position: "start" | "end") => (
    <Separator
      key={position}
      decorative
      orientation={orientation}
      size={size}
      lineStyle={lineStyle}
      color={color}
      gradient={gradient}
      data-slot="kira-separator-line"
      className={cn(
        "min-w-4 flex-1",
        horizontal ? "data-[orientation=horizontal]:w-auto" : "min-h-4",
        lineClassName,
      )}
    />
  );

  return (
    <div
      data-slot="kira-separator-boundary"
      className={cn(
        "flex min-w-0 items-center gap-3",
        horizontal ? "w-full" : "h-full flex-col",
      )}
    >
      {labelAlign !== "start" && renderLine("start")}
      <KiraSeparatorControl
        id={id}
        collapsible={collapsible}
        disabled={disabled}
        isDisabled={isDisabled}
        reason={reason}
        details={details}
        action={action}
        labelNode={
          <KiraSeparatorLabel
            id={id}
            label={label}
            labelIcon={labelIcon}
            labelIconPosition={labelIconPosition}
            labelClassName={labelClassName}
            count={count}
            countLabel={countLabel}
          />
        }
      />
      {labelAlign !== "end" && renderLine("end")}
    </div>
  );
}

function KiraSeparatorControl({
  id,
  collapsible,
  disabled,
  isDisabled,
  reason,
  details,
  action,
  labelNode,
}: {
  id: string;
  collapsible: boolean;
  disabled: boolean;
  isDisabled: boolean;
  reason: string | undefined;
  details: string | undefined;
  action: SeparatorAction | undefined;
  labelNode: React.JSX.Element;
}) {
  if (collapsible) {
    const hasReason = disabled && Boolean(reason);

    return (
      <div
        data-slot="kira-separator-trigger-proxy"
        role={hasReason ? "group" : undefined}
        tabIndex={hasReason ? 0 : undefined}
        aria-labelledby={hasReason ? id + "-label" : undefined}
        aria-describedby={hasReason ? details : undefined}
        className="min-w-0 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <CollapsibleTrigger
          data-slot="kira-separator-trigger"
          size="xs"
          showArrow
          disabled={disabled}
          aria-describedby={details}
          className="h-auto min-h-8 w-auto max-w-full flex-wrap px-2 py-1 text-start focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          {labelNode}
        </CollapsibleTrigger>
      </div>
    );
  }

  return (
    <div
      data-slot="kira-separator-content"
      className="flex min-w-0 flex-wrap items-center justify-center gap-2"
    >
      {labelNode}
      {action && (
        <KiraSeparatorActionButton
          action={action}
          isDisabled={isDisabled}
          reason={reason}
          details={details}
        />
      )}
    </div>
  );
}

function KiraSeparatorActionButton({
  action,
  isDisabled,
  reason,
  details,
}: {
  action: SeparatorAction;
  isDisabled: boolean;
  reason: string | undefined;
  details: string | undefined;
}) {
  return (
    <Button
      type="button"
      data-slot="kira-separator-action"
      variant="ghost"
      size="xs"
      disabled={isDisabled || action.pending}
      focusableWhenDisabled={Boolean(isDisabled && reason) || action.pending}
      aria-busy={action.pending || undefined}
      aria-describedby={details}
      className="h-auto min-h-7 max-w-full py-1 whitespace-normal"
      onClick={() => {
        if (!isDisabled && !action.pending) action.onClick();
      }}
    >
      {action.pending && (
        <Spinner className="text-current" style={{ animationName: "none" }} />
      )}
      {action.label}
    </Button>
  );
}

function KiraSeparatorDetails({
  id,
  description,
  isDisabled,
  reason,
}: {
  id: string;
  description: React.ReactNode;
  isDisabled: boolean;
  reason: string | undefined;
}) {
  return (
    <>
      {description != null && (
        <div
          id={id + "-description"}
          data-slot="kira-separator-description"
          className="mt-2 wrap-anywhere text-xs text-muted-foreground"
        >
          {description}
        </div>
      )}
      {isDisabled && reason && (
        <p
          id={id + "-reason"}
          data-slot="kira-separator-reason"
          className="mt-2 wrap-anywhere text-xs text-muted-foreground"
        >
          {reason}
        </p>
      )}
    </>
  );
}
