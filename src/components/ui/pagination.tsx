"use client";

import * as React from "react";
import type { BaseUIEvent } from "@base-ui/react/types";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import {
  IconAlertCircle,
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
  IconDots,
} from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  usePagination,
  calculatePageRange,
  type UsePaginationOptions,
  type UsePaginationReturn,
  type PageRangeItem,
} from "@/hooks/use-pagination";
import { KiraSelect } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  isStringProp,
  omitComponentProps,
  resolveComponentDefaults,
} from "@/lib/component-utils";

const paginationVariants = cva(
  "@container/pagination flex min-w-0 w-full flex-wrap items-center gap-3",
  {
    variants: { size: { sm: "text-xs", default: "text-sm", lg: "text-base" } },
    defaultVariants: { size: "default" },
  },
);

const paginationLinkVariants = cva(
  "inline-flex shrink-0 touch-manipulation select-none items-center justify-center border border-transparent font-medium tabular-nums data-active:font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      size: {
        sm: "min-h-8 min-w-8 px-2 text-xs",
        // kira-kit-ignore spacing-scale: pagination cell keeps 10px optical side padding
        default: "min-h-9 min-w-9 px-2.5 text-sm",
        lg: "min-h-11 min-w-11 px-3 text-base",
      },
      variant: {
        default:
          "rounded-md hover:bg-muted active:bg-accent data-active:border-primary data-active:bg-primary data-active:text-primary-foreground",
        outline:
          "rounded-md hover:border-border hover:bg-muted data-active:border-primary data-active:bg-primary/10 data-active:text-primary",
        pills:
          "rounded-full hover:bg-muted active:bg-accent data-active:border-primary data-active:bg-primary data-active:text-primary-foreground",
        ghost:
          "rounded-md hover:bg-muted data-active:font-semibold data-active:underline data-active:decoration-2 data-active:underline-offset-4",
        rounded:
          "rounded-lg hover:bg-muted active:bg-accent data-active:border-primary data-active:bg-primary data-active:text-primary-foreground",
      },
      color: {
        default: "",
        primary: "",
        success: "",
        warning: "",
        destructive: "",
      },
    },
    compoundVariants: [
      {
        variant: "ghost",
        color: "success",
        className: "data-active:decoration-success",
      },
      {
        variant: "ghost",
        color: "warning",
        className: "data-active:decoration-warning",
      },
      {
        variant: "ghost",
        color: "destructive",
        className: "data-active:decoration-destructive",
      },
      {
        variant: ["default", "pills", "rounded"],
        color: "success",
        className:
          "data-active:border-success data-active:bg-success/15 data-active:text-foreground",
      },
      {
        variant: ["default", "pills", "rounded"],
        color: "warning",
        className:
          "data-active:border-warning data-active:bg-warning/15 data-active:text-foreground",
      },
      {
        variant: ["default", "pills", "rounded"],
        color: "destructive",
        className:
          "data-active:border-destructive data-active:bg-destructive data-active:text-destructive-foreground",
      },
      {
        variant: "outline",
        color: "success",
        className:
          "data-active:border-success data-active:bg-success/10 data-active:text-foreground",
      },
      {
        variant: "outline",
        color: "warning",
        className:
          "data-active:border-warning data-active:bg-warning/10 data-active:text-foreground",
      },
      {
        variant: "outline",
        color: "destructive",
        className:
          "data-active:border-destructive data-active:bg-destructive/10 data-active:text-destructive",
      },
    ],
    defaultVariants: { size: "default", variant: "default", color: "default" },
  },
);

interface PaginationContextValue extends UsePaginationReturn {
  size: "sm" | "default" | "lg";
  variant: "default" | "outline" | "pills" | "ghost" | "rounded";
  color: "default" | "primary" | "success" | "warning" | "destructive";
  disabled: boolean;
  loading: boolean;
  error?: React.ReactNode;
  hasRetry: boolean;
  managed: boolean;
  paginationId: string;
  descriptionId?: string;
  controlsId?: string;
  formatNumber: (value: number) => string;
}

const PaginationContext = React.createContext<PaginationContextValue | null>(
  null,
);

function usePaginationContext() {
  return React.useContext(PaginationContext);
}

interface PaginationJumpPayload {
  getPageHref?: (page: number) => string;
}

const PAGINATION_DEFAULTS = {
  size: "default",
  variant: "default",
  color: "default",
  disabled: false,
  loading: false,
  loadingText: "Loading results…",
  locale: "en-US",
  "aria-label": "Pagination",
} as const;

const KIRA_CURSOR_DEFAULTS = {
  hasPreviousPage: false,
  size: "default",
  variant: "outline",
  color: "default",
  loading: false,
  loadingText: "Loading results…",
  disabled: false,
  locale: "en-US",
  "aria-label": "Results pagination",
} as const;

const KIRA_PAGE_DEFAULTS = {
  showInfo: true,
  showSizeSelector: false,
  showJump: false,
  showEdges: false,
  showLabels: false,
  mobileMaxPages: 1,
} as const;

// SAFETY: Lists non-DOM pagination options omitted before spreading onto <nav>.
const PAGINATION_DOM_OMIT_KEYS = [
  "className",
  "children",
  "id",
  "error",
  "onRetry",
  "disabledReason",
  "disabled",
  "loading",
  "loadingText",
  "controlsId",
  "locale",
  "size",
  "variant",
  "color",
  "total",
  "defaultTotal",
  "pageSize",
  "defaultPageSize",
  "defaultPage",
  "page",
  "onPageChange",
  "onPageSizeChange",
  "onTotalChange",
  "onPaginationChange",
  "maxPages",
  "keepInBounds",
  "aria-label",
] as const;

function joinAriaIds(...ids: (string | false | undefined)[]) {
  return ids.filter(Boolean).join(" ") || undefined;
}

function pickToken<T>(
  prop: T | null | undefined,
  fallback: T | undefined,
  base: T,
): T {
  return prop ?? fallback ?? base;
}

function paginationUnavailable(
  disabled: boolean | undefined,
  context: PaginationContextValue | null,
) {
  return Boolean(disabled || context?.disabled || context?.loading);
}

function isNativePaginationLink(element: HTMLElement) {
  return element.tagName === "A" && element.hasAttribute("href");
}

interface PaginationProps
  extends
    Omit<React.ComponentProps<"nav">, "color">,
    UsePaginationOptions,
    VariantProps<typeof paginationVariants> {
  variant?: PaginationContextValue["variant"];
  color?: PaginationContextValue["color"];
  disabled?: boolean;
  disabledReason?: React.ReactNode;
  loading?: boolean;
  loadingText?: string;
  error?: React.ReactNode;
  onRetry?: () => void;
  controlsId?: string;
  locale?: string;
}

function createPaginationContext(
  input: ReturnType<
    typeof resolveComponentDefaults<PaginationProps, typeof PAGINATION_DEFAULTS>
  >,
  pagination: UsePaginationReturn,
  paginationId: string,
): PaginationContextValue {
  const formatter = new Intl.NumberFormat(input.locale);

  return {
    ...pagination,
    size: input.size ?? "default",
    variant: input.variant,
    color: input.color,
    disabled: input.disabled,
    loading: input.loading,
    error: input.error,
    hasRetry: input.onRetry !== undefined,
    managed: input.total !== undefined || input.defaultTotal !== undefined,
    paginationId,
    descriptionId:
      input.disabled && input.disabledReason
        ? `${paginationId}-reason`
        : undefined,
    controlsId: input.controlsId,
    formatNumber: (value) => formatter.format(value),
  };
}

function PaginationErrorView({
  error,
  onRetry,
  disabled,
  size,
}: {
  error: React.ReactNode;
  onRetry: (() => void) | undefined;
  disabled: boolean;
  size: "default" | "sm" | "lg" | null;
}) {
  return (
    <div
      data-slot="pagination-error"
      className="flex w-full flex-wrap items-center gap-2 text-sm text-destructive"
    >
      <IconAlertCircle
        data-slot="pagination-error-icon"
        className="size-4 shrink-0"
        aria-hidden="true"
      />
      <span
        data-slot="pagination-error-message"
        className="min-w-0 wrap-anywhere"
      >
        {error}
      </span>
      {onRetry && (
        <ButtonPrimitive
          type="button"
          data-slot="pagination-retry"
          disabled={disabled}
          onClick={onRetry}
          className={cn(
            paginationLinkVariants({
              size: size ?? "default",
              variant: "outline",
            }),
            "text-foreground",
          )}
        >
          Try again
        </ButtonPrimitive>
      )}
    </div>
  );
}

function Pagination(input: PaginationProps) {
  const resolved = resolveComponentDefaults(input, PAGINATION_DEFAULTS);
  const props = omitComponentProps(resolved, PAGINATION_DOM_OMIT_KEYS);
  const generatedId = React.useId();
  const paginationId = resolved.id ?? generatedId;
  const [jumpOpen, setJumpOpen] = React.useState(false);
  const [jumped, setJumped] = React.useState(false);
  const pagination = usePagination(resolved);
  const context = createPaginationContext(resolved, pagination, paginationId);

  return (
    <PaginationContext.Provider value={context}>
      <PopoverPrimitive.Root<PaginationJumpPayload>
        open={jumpOpen}
        onOpenChange={(open) => {
          if (open) setJumped(false);
          setJumpOpen(open);
        }}
      >
        {({ payload }) => (
          <>
            <nav
              {...props}
              id={paginationId}
              tabIndex={props.tabIndex ?? -1}
              data-slot="pagination"
              data-size={resolved.size}
              data-disabled={resolved.disabled || undefined}
              data-loading={resolved.loading || undefined}
              aria-label={resolved["aria-label"]}
              aria-busy={resolved.loading || undefined}
              className={cn(
                paginationVariants({ size: resolved.size }),
                "rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                resolved.className,
              )}
            >
              {resolved.children}
              {resolved.loading && (
                <p
                  data-slot="pagination-loading"
                  className="flex w-full items-center gap-2 text-sm text-muted-foreground"
                >
                  <Spinner size="sm" variant="muted" />
                  {resolved.loadingText}
                </p>
              )}
              {!resolved.loading && resolved.error && (
                <PaginationErrorView
                  error={resolved.error}
                  onRetry={resolved.onRetry}
                  disabled={resolved.disabled}
                  size={resolved.size}
                />
              )}
              {context.descriptionId && (
                <p
                  data-slot="pagination-disabled-reason"
                  id={context.descriptionId}
                  className="w-full text-sm text-muted-foreground"
                >
                  {resolved.disabledReason}
                </p>
              )}
            </nav>
            <PaginationEllipsisPopup
              getPageHref={payload?.getPageHref}
              focusCurrentPage={jumped}
              onJump={() => {
                setJumped(true);
                setJumpOpen(false);
              }}
            />
          </>
        )}
      </PopoverPrimitive.Root>
    </PaginationContext.Provider>
  );
}

function PaginationContent({
  className,
  ...props
}: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="pagination-content"
      className={cn(
        "flex min-w-0 max-w-full items-center gap-1 overflow-x-auto p-1",
        className,
      )}
      {...props}
    />
  );
}

interface PaginationItemProps extends React.ComponentProps<"li"> {
  mobileHide?: boolean;
}

function PaginationItem({
  className,
  mobileHide,
  ...props
}: PaginationItemProps) {
  return (
    <li
      data-slot="pagination-item"
      data-mobile-hide={mobileHide || undefined}
      className={cn(
        "flex shrink-0",
        { "hidden @sm/pagination:flex": mobileHide },
        className,
      )}
      {...props}
    />
  );
}

interface PaginationLinkProps
  extends
    Omit<ButtonPrimitive.Props, "className" | "color" | "ref">,
    VariantProps<typeof paginationLinkVariants> {
  className?: string;
  ref?: React.Ref<HTMLElement>;
  isActive?: boolean;
  page?: number;
  href?: string;
  target?: React.HTMLAttributeAnchorTarget;
  rel?: string;
  download?: boolean | string;
}

function paginationAnchorProps({
  linkHref,
  disabled,
  target,
  rel,
  download,
}: {
  linkHref: string | undefined;
  disabled: boolean;
  target: React.ComponentProps<"a">["target"];
  rel: React.ComponentProps<"a">["rel"];
  download: React.ComponentProps<"a">["download"];
}): Pick<
  React.ComponentProps<"a">,
  "href" | "target" | "rel" | "download" | "onClick"
> {
  const props: Pick<
    React.ComponentProps<"a">,
    "href" | "target" | "rel" | "download" | "onClick"
  > = {};

  if (linkHref !== undefined || disabled)
    props.href = disabled ? undefined : linkHref;

  if (target !== undefined) props.target = target;

  if (rel !== undefined) props.rel = rel;

  if (download !== undefined) props.download = download;

  if (disabled) props.onClick = undefined;

  return props;
}

function paginationLinkTarget({
  linkHref,
  nativeButton,
  render,
  linkProps,
  children,
  role,
}: {
  linkHref: string | undefined;
  nativeButton: boolean | undefined;
  render: PaginationLinkProps["render"];
  linkProps: ReturnType<typeof paginationAnchorProps>;
  children: React.ReactNode;
  role: React.AriaRole | undefined;
}) {
  const renderedElement = React.isValidElement(render)
    ? React.cloneElement(render, linkProps)
    : render;

  return {
    type: linkHref === undefined ? ("button" as const) : undefined,
    nativeButton: nativeButton ?? (linkHref === undefined && !render),
    render:
      renderedElement ??
      (linkHref === undefined ? undefined : <a href={linkHref}>{children}</a>),
    role: linkHref === undefined ? role : "link",
  };
}

type PaginationKeyboardEvent = Parameters<
  NonNullable<PaginationLinkProps["onKeyDown"]>
>[0];

function getAnchorHref(
  render: PaginationLinkProps["render"],
  href: string | undefined,
) {
  const anchor =
    React.isValidElement<React.ComponentProps<"a">>(render) &&
    render.type === "a"
      ? render
      : undefined;

  return href ?? anchor?.props.href;
}

function paginationLinkMeta({
  disabledProp,
  isActive,
  page,
  href,
  render,
  ariaLabel,
  context,
}: {
  disabledProp: boolean | undefined;
  isActive: boolean | undefined;
  page: number | undefined;
  href: string | undefined;
  render: PaginationLinkProps["render"];
  ariaLabel: string | undefined;
  context: PaginationContextValue | null;
}) {
  const active =
    isActive ?? (page !== undefined && context?.isCurrentPage(page));

  const pageContent =
    page === undefined ? undefined : (context?.formatNumber(page) ?? page);

  const defaultLabel =
    pageContent === undefined
      ? undefined
      : `${active ? "Current page," : "Go to page"} ${pageContent}`;

  return {
    disabled: paginationUnavailable(disabledProp, context),
    active,
    linkHref: getAnchorHref(render, href),
    pageContent,
    ariaLabel: ariaLabel ?? defaultLabel,
  };
}

function handlePaginationLinkKey(
  event: PaginationKeyboardEvent,
  callback: PaginationLinkProps["onKeyDown"] | PaginationLinkProps["onKeyUp"],
) {
  callback?.(event);

  if (isNativePaginationLink(event.currentTarget) && event.key === " ")
    event.preventBaseUIHandler();
}

function handlePaginationLinkClick(
  event: BaseUIEvent<React.MouseEvent<HTMLButtonElement, MouseEvent>>,
  disabled: boolean,
  onClick: PaginationLinkProps["onClick"],
  page: number | undefined,
  context: PaginationContextValue | null,
) {
  if (disabled) {
    event.preventDefault();

    return;
  }

  onClick?.(event);

  if (
    !event.defaultPrevented &&
    !isNativePaginationLink(event.currentTarget) &&
    page !== undefined
  )
    context?.setPage(page);
}

function PaginationLink({
  className,
  isActive,
  size: sizeProp,
  variant: variantProp,
  color: colorProp,
  page,
  onClick,
  onKeyDown,
  onKeyUp,
  children,
  disabled: disabledProp,
  href,
  render,
  nativeButton,
  target,
  rel,
  download,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  ...props
}: PaginationLinkProps) {
  const context = usePaginationContext();

  const meta = paginationLinkMeta({
    disabledProp,
    isActive,
    page,
    href,
    render,
    ariaLabel,
    context,
  });

  const linkProps = paginationAnchorProps({
    linkHref: meta.linkHref,
    disabled: meta.disabled,
    target,
    rel,
    download,
  });

  const targetProps = paginationLinkTarget({
    linkHref: meta.linkHref,
    nativeButton,
    render,
    linkProps,
    children,
    role: props.role,
  });

  const classes = paginationLinkVariants({
    size: pickToken(sizeProp, context?.size, "default"),
    variant: pickToken(variantProp, context?.variant, "default"),
    color: pickToken(colorProp, context?.color, "default"),
  });

  return (
    <ButtonPrimitive
      data-slot="pagination-link"
      {...props}
      {...linkProps}
      {...targetProps}
      data-active={meta.active || undefined}
      aria-current={meta.active ? "page" : undefined}
      aria-label={meta.ariaLabel}
      aria-controls={props["aria-controls"] ?? context?.controlsId}
      aria-describedby={joinAriaIds(describedBy, context?.descriptionId)}
      disabled={meta.disabled}
      className={cn(
        classes,
        "pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        className,
      )}
      onClick={(event) =>
        handlePaginationLinkClick(event, meta.disabled, onClick, page, context)
      }
      onKeyDown={(event) => handlePaginationLinkKey(event, onKeyDown)}
      onKeyUp={(event) => handlePaginationLinkKey(event, onKeyUp)}
    >
      {children ?? meta.pageContent}
    </ButtonPrimitive>
  );
}

const NAVIGATION_META = {
  first: { Icon: IconChevronsLeft, label: "First", leading: true },
  previous: { Icon: IconChevronLeft, label: "Previous", leading: true },
  next: { Icon: IconChevronRight, label: "Next", leading: false },
  last: { Icon: IconChevronsRight, label: "Last", leading: false },
} as const;

function getNavigationControl(
  direction: "first" | "previous" | "next" | "last",
  context: PaginationContextValue | null,
) {
  const meta = NAVIGATION_META[direction];

  const atBoundary =
    context?.managed && (meta.leading ? !context.hasPrev : !context.hasNext);

  const action = {
    first: context?.firstPage,
    previous: context?.prevPage,
    next: context?.nextPage,
    last: context?.lastPage,
  }[direction];

  return { ...meta, atBoundary, action };
}

type PaginationNavigationProps = Omit<
  PaginationLinkProps,
  "page" | "isActive"
> & { showLabel?: boolean; text?: string };

function PaginationNavigation({
  direction,
  showLabel = false,
  text,
  className,
  disabled,
  onClick,
  children,
  ...props
}: PaginationNavigationProps & {
  direction: "first" | "previous" | "next" | "last";
}) {
  const context = usePaginationContext();

  const { Icon, label, leading, atBoundary, action } = getNavigationControl(
    direction,
    context,
  );

  const icon = (
    <Icon
      data-slot="pagination-navigation-icon"
      className="size-4 rtl:rotate-180"
      aria-hidden="true"
    />
  );

  return (
    // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
    <PaginationLink
      {...props}
      data-slot={`pagination-${direction}`}
      disabled={Boolean(disabled || atBoundary)}
      aria-label={props["aria-label"] ?? `Go to ${direction} page`}
      className={cn("gap-1.5", className)}
      onClick={(event) => {
        onClick?.(event);

        if (
          !event.defaultPrevented &&
          !isNativePaginationLink(event.currentTarget)
        )
          action?.();
      }}
    >
      {children ?? (
        <>
          {leading && icon}
          {showLabel && (
            <span
              data-slot="pagination-navigation-label"
              className="hidden @sm/pagination:inline"
            >
              {text ?? label}
            </span>
          )}
          {!leading && icon}
        </>
      )}
    </PaginationLink>
  );
}

function PaginationFirst(props: PaginationNavigationProps) {
  return <PaginationNavigation direction="first" {...props} />;
}

function PaginationPrevious(props: PaginationNavigationProps) {
  return <PaginationNavigation direction="previous" {...props} />;
}

function PaginationNext(props: PaginationNavigationProps) {
  return <PaginationNavigation direction="next" {...props} />;
}

function PaginationLast(props: PaginationNavigationProps) {
  return <PaginationNavigation direction="last" {...props} />;
}

interface PaginationEllipsisProps extends Omit<
  PopoverPrimitive.Trigger.Props<PaginationJumpPayload>,
  | "className"
  | "children"
  | "payload"
  | "handle"
  | "render"
  | "nativeButton"
  | "type"
> {
  className?: string;
  getPageHref?: (page: number) => string;
}

function PaginationEllipsis({
  className,
  getPageHref,
  disabled,
  "aria-label": ariaLabel = "Go to page",
  "aria-describedby": describedBy,
  ...props
}: PaginationEllipsisProps) {
  const context = usePaginationContext();

  if (!context) return null;

  return (
    <PopoverPrimitive.Trigger
      {...props}
      type="button"
      data-slot="pagination-ellipsis"
      payload={{ getPageHref }}
      disabled={
        disabled || context.disabled || context.loading || !context.pageCount
      }
      aria-label={ariaLabel}
      aria-describedby={joinAriaIds(describedBy, context.descriptionId)}
      className={cn(
        paginationLinkVariants({
          size: context.size,
          variant: context.variant,
        }),
        "text-muted-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        className,
      )}
    >
      <IconDots
        data-slot="pagination-ellipsis-icon"
        className="size-4"
        aria-hidden="true"
      />
    </PopoverPrimitive.Trigger>
  );
}

function focusActivePageOrNav(paginationId: string) {
  const nav = document.getElementById(paginationId);

  const active = Array.from(
    nav?.querySelectorAll<HTMLElement>('[aria-current="page"]') ?? [],
  ).find(
    (element) =>
      element.getClientRects().length > 0 &&
      element.tabIndex >= 0 &&
      !element.matches(":disabled, [aria-disabled=true]"),
  );

  if (active) return active;

  if (!nav) return true;
  // Returning a non-tabbable nav lets Base UI choose its first
  // tabbable child. Focus it explicitly without adding a tab stop.
  nav.focus({ preventScroll: true });

  return false;
}

function PaginationEllipsisPopup({
  getPageHref,
  onJump,
  focusCurrentPage,
}: PaginationJumpPayload & {
  onJump: (page: number) => void;
  focusCurrentPage: boolean;
}) {
  const context = usePaginationContext();
  const reduced = useReducedMotion();

  if (!context) return null;

  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        data-slot="pagination-ellipsis-positioner"
        side="bottom"
        sideOffset={6}
        collisionPadding={16}
        className="z-50"
      >
        <PopoverPrimitive.Popup
          data-slot="pagination-ellipsis-popup"
          initialFocus
          finalFocus={
            focusCurrentPage
              ? () => focusActivePageOrNav(context.paginationId)
              : undefined
          }
          className={cn(
            "max-w-[min(var(--available-width),calc(100vw-2rem))] rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-md outline-none",
            {
              "origin-(--transform-origin) transition-[opacity,scale] duration-200 ease-out data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0":
                !reduced,
            },
          )}
        >
          <PopoverPrimitive.Title
            data-slot="pagination-ellipsis-title"
            className="sr-only"
          >
            Go to page
          </PopoverPrimitive.Title>
          <PaginationJump
            showLabel={false}
            aria-label={`Page number, 1 to ${context.formatNumber(context.pageCount)}`}
            getPageHref={getPageHref}
            onJump={onJump}
          />
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

interface PaginationPagesProps {
  renderPage?: (item: PageRangeItem, index: number) => React.ReactNode;
  renderEllipsis?: (key: string) => React.ReactNode;
  /** 1 shows only the current page in narrow containers; 3+ shows a range. */
  mobileMaxPages?: number;
  getPageHref?: (page: number) => string;
}

function PaginationPages({
  renderPage,
  renderEllipsis,
  mobileMaxPages = 1,
  getPageHref,
}: PaginationPagesProps) {
  const context = usePaginationContext();

  if (!context || context.pageCount === 0) return null;
  const desktop = context.getPageRange();

  const mobile =
    mobileMaxPages < 3
      ? [{ type: "page" as const, page: context.page, isActive: true }]
      : calculatePageRange(context.page, context.pageCount, mobileMaxPages);

  const renderItem = (item: PageRangeItem, index: number) =>
    renderPage?.(item, index) ??
    (item.type === "ellipsis" ? (
      (renderEllipsis?.(item.key) ?? (
        <PaginationEllipsis
          getPageHref={getPageHref}
          aria-label={
            item.key === "ellipsis-start"
              ? "Go to an earlier page"
              : "Go to a later page"
          }
        />
      ))
    ) : (
      <PaginationLink
        page={item.page}
        isActive={item.isActive}
        href={getPageHref?.(item.page)}
      />
    ));

  return (
    <>
      {desktop.map((item, index) => (
        <PaginationItem
          key={item.type === "page" ? item.page : item.key}
          mobileHide
        >
          {renderItem(item, index)}
        </PaginationItem>
      ))}
      {mobile.map((item, index) => (
        <PaginationItem
          key={`mobile-${item.type === "page" ? item.page : item.key}`}
          className="@sm/pagination:hidden"
        >
          {renderItem(item, index)}
        </PaginationItem>
      ))}
    </>
  );
}

interface PaginationInfoProps extends React.ComponentProps<"div"> {
  format?: string;
  emptyText?: string;
  mobileCompact?: boolean;
}

function PaginationInfo({
  className,
  format = "Showing {start}–{end} of {total}",
  emptyText = "No results",
  mobileCompact = false,
  ...props
}: PaginationInfoProps) {
  const context = usePaginationContext();

  if (!context) return null;

  const values = {
    start: context.startItem,
    end: context.endItem,
    total: context.total,
    page: context.page,
    pageCount: context.pageCount,
  };

  const text =
    context.total === 0
      ? emptyText
      : Object.entries(values).reduce(
          (template, [token, number]) =>
            template.replaceAll(`{${token}}`, context.formatNumber(number)),
          format,
        );

  return (
    <div
      data-slot="pagination-info"
      className={cn(
        "min-w-0 text-sm text-muted-foreground tabular-nums wrap-anywhere",
        className,
      )}
      {...props}
    >
      {mobileCompact && context.total > 0 ? (
        <>
          <span
            data-slot="pagination-info-full"
            className="hidden @sm/pagination:inline"
          >
            {text}
          </span>
          <span
            data-slot="pagination-info-compact"
            className="@sm/pagination:hidden"
          >
            Page {context.formatNumber(context.page)} of{" "}
            {context.formatNumber(context.pageCount)}
          </span>
        </>
      ) : (
        text
      )}
    </div>
  );
}

interface PaginationSizeSelectorProps {
  className?: string;
  options?: readonly number[];
  label?: string;
  suffix?: string;
  showLabel?: boolean;
  onSizeChange?: (size: number) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

function paginationSizeChoices(
  options: readonly number[],
  context: PaginationContextValue | null,
) {
  const format = (value: number) =>
    context?.formatNumber(value) ?? String(value);

  const values = Array.from(
    new Set(
      [...options, context?.pageSize ?? 10].filter(
        (value) => Number.isSafeInteger(value) && value > 0,
      ),
    ),
  );

  const selected = context?.pageSize ?? values[0] ?? 10;

  return {
    sizes: values.map((value) => ({
      value: String(value),
      label: format(value),
    })),
    selected,
    selectedLabel: format(selected),
  };
}

function PaginationSizeSelector({
  className,
  options = [10, 20, 50, 100],
  label = "Rows per page",
  suffix,
  showLabel = true,
  onSizeChange,
  disabled,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
}: PaginationSizeSelectorProps) {
  const context = usePaginationContext();
  const generatedId = React.useId();
  const selectId = id ?? generatedId;
  const suffixId = `${selectId}-suffix`;

  const { sizes, selected, selectedLabel } = paginationSizeChoices(
    options,
    context,
  );

  return (
    <div
      data-slot="pagination-size-selector"
      className={cn("flex min-w-0 flex-wrap items-center gap-2", className)}
    >
      {showLabel && (
        <label
          data-slot="pagination-size-label"
          htmlFor={selectId}
          className="text-sm text-muted-foreground"
        >
          {label}
        </label>
      )}
      <KiraSelect
        id={selectId}
        name={name}
        data-slot="pagination-size-control"
        options={sizes}
        value={String(selected)}
        placeholder={selectedLabel}
        disabled={paginationUnavailable(disabled, context)}
        aria-label={ariaLabel ?? label}
        aria-describedby={joinAriaIds(
          describedBy,
          suffix && suffixId,
          context?.descriptionId,
        )}
        size="xs"
        className={cn(
          "w-fit max-w-full motion-reduce:transition-none pointer-coarse:min-h-11",
          "**:data-[slot=select-field-input]:w-[5ch] **:data-[slot=select-field-input]:flex-none **:data-[slot=select-field-input]:tabular-nums",
          "supports-[field-sizing:content]:**:data-[slot=select-field-input]:w-auto supports-[field-sizing:content]:**:data-[slot=select-field-input]:min-w-[3ch] supports-[field-sizing:content]:[&_[data-slot=select-field-input]]:field-sizing-content",
          "**:data-[slot=select-field-clear]:hidden",
        )}
        onChange={(value) => {
          if (!isStringProp(value) || !value) return;
          const next = Number(value);
          onSizeChange?.(next);
          context?.setPageSize(next);
        }}
      />
      {suffix && (
        <span id={suffixId} className="text-sm text-muted-foreground">
          {suffix}
        </span>
      )}
    </div>
  );
}

interface PaginationJumpProps extends Omit<
  InputPrimitive.Props,
  "className" | "value" | "defaultValue" | "onValueChange" | "type"
> {
  className?: string;
  label?: string;
  showLabel?: boolean;
  onJump?: (page: number) => void;
  getPageHref?: (page: number) => string;
}

function getValidJumpPage(value: string, pageCount: number) {
  const page = Number(value);

  return /^[1-9]\d*$/.test(value) &&
    Number.isSafeInteger(page) &&
    page <= pageCount
    ? page
    : null;
}

function submitJumpPage(
  event: BaseUIEvent<React.MouseEvent<HTMLButtonElement, MouseEvent>>,
  nextPage: number | null,
  context: PaginationContextValue | null,
  setError: React.Dispatch<React.SetStateAction<string>>,
  onJump: ((page: number) => void) | undefined,
  setValue: React.Dispatch<React.SetStateAction<string>>,
) {
  if (nextPage === null || !context) {
    event.preventDefault();
    setError(
      `Enter a page from 1 to ${context?.formatNumber(context.pageCount) ?? 0}.`,
    );

    return;
  }

  // Leave native URL activation and modified clicks untouched.
  if (isNativePaginationLink(event.currentTarget)) return;
  setError("");
  onJump?.(nextPage);
  setValue("");
}

type PaginationJumpInputNativeProps = Omit<
  PaginationJumpProps,
  | "className"
  | "label"
  | "showLabel"
  | "onJump"
  | "getPageHref"
  | "disabled"
  | "id"
  | "onKeyDown"
  | "aria-label"
  | "aria-describedby"
>;

interface PaginationJumpInputProps {
  inputId: string;
  value: string;
  placeholder: string;
  unavailable: boolean;
  hasError: boolean;
  ariaLabel: string;
  describedBy: string | undefined;
  onKeyDown: PaginationJumpProps["onKeyDown"];
  onValueChange: (next: string) => void;
  onEnter: () => void;
  props: PaginationJumpInputNativeProps;
}

function PaginationJumpInput({
  inputId,
  value,
  placeholder,
  unavailable,
  hasError,
  ariaLabel,
  describedBy,
  onKeyDown,
  onValueChange,
  onEnter,
  props,
}: PaginationJumpInputProps) {
  return (
    <InputPrimitive
      {...props}
      id={inputId}
      data-slot="pagination-jump-input"
      type="text"
      inputMode="numeric"
      value={value}
      onValueChange={onValueChange}
      onKeyDown={(event) => {
        onKeyDown?.(event);

        if (!event.defaultPrevented && event.key === "Enter") {
          event.preventDefault();
          onEnter();
        }
      }}
      disabled={unavailable}
      placeholder={placeholder}
      aria-label={ariaLabel}
      aria-invalid={hasError || undefined}
      aria-describedby={describedBy}
      className="min-h-9 w-16 rounded-md border border-input bg-background px-2 text-center text-base tabular-nums outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-invalid:border-destructive sm:text-sm pointer-coarse:min-h-11"
    />
  );
}

function getJumpState(
  value: string,
  disabled: boolean | undefined,
  context: PaginationContextValue | null,
  getPageHref: ((page: number) => string) | undefined,
) {
  const nextPage = getValidJumpPage(value, context?.pageCount ?? 0);

  const unavailable =
    paginationUnavailable(disabled, context) || !context?.pageCount;

  const submitHref =
    !unavailable && nextPage !== null ? getPageHref?.(nextPage) : undefined;

  return {
    nextPage,
    unavailable,
    submitHref,
    placeholder: String(context?.page ?? 1),
  };
}

interface PaginationJumpControlsProps {
  showLabel: boolean;
  label: string;
  inputId: string;
  errorId: string | undefined;
  describedBy: string | undefined;
  ariaLabel: string | undefined;
  value: string;
  error: string;
  onValueChange: (next: string) => void;
  onKeyDown: PaginationJumpProps["onKeyDown"];
  onJump: PaginationJumpProps["onJump"];
  getPageHref: PaginationJumpProps["getPageHref"];
  disabled: boolean | undefined;
  setError: React.Dispatch<React.SetStateAction<string>>;
  setValue: React.Dispatch<React.SetStateAction<string>>;
  props: PaginationJumpInputNativeProps;
}

function PaginationJumpControls({
  showLabel,
  label,
  inputId,
  errorId,
  describedBy,
  ariaLabel,
  value,
  error,
  onValueChange,
  onKeyDown,
  onJump,
  getPageHref,
  disabled,
  setError,
  setValue,
  props,
}: PaginationJumpControlsProps) {
  const context = usePaginationContext();
  const goRef = React.useRef<HTMLElement>(null);
  const jump = getJumpState(value, disabled, context, getPageHref);

  return (
    <div
      data-slot="pagination-jump-controls"
      className="flex min-w-0 flex-wrap items-center gap-2"
    >
      {showLabel && (
        <label
          data-slot="pagination-jump-label"
          htmlFor={inputId}
          className="text-sm text-muted-foreground"
        >
          {label}
        </label>
      )}
      <PaginationJumpInput
        props={props}
        inputId={inputId}
        value={value}
        placeholder={jump.placeholder}
        unavailable={jump.unavailable}
        hasError={Boolean(error)}
        ariaLabel={ariaLabel ?? label}
        describedBy={joinAriaIds(describedBy, context?.descriptionId, errorId)}
        onKeyDown={onKeyDown}
        onValueChange={onValueChange}
        onEnter={() => goRef.current?.click()}
      />
      <PaginationLink
        ref={goRef}
        data-slot="pagination-jump-submit"
        aria-label="Go"
        page={jump.nextPage ?? undefined}
        href={jump.submitHref}
        disabled={jump.unavailable}
        variant="outline"
        onClick={(event) =>
          submitJumpPage(
            event,
            jump.nextPage,
            context,
            setError,
            onJump,
            setValue,
          )
        }
      >
        Go
      </PaginationLink>
    </div>
  );
}

function PaginationJump({
  className,
  label = "Go to page",
  showLabel = true,
  onJump,
  getPageHref,
  disabled,
  id,
  onKeyDown,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  ...props
}: PaginationJumpProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const [value, setValue] = React.useState("");
  const [error, setError] = React.useState("");
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div
      data-slot="pagination-jump"
      className={cn("flex min-w-0 flex-col gap-2", className)}
    >
      <PaginationJumpControls
        showLabel={showLabel}
        label={label}
        inputId={inputId}
        errorId={errorId}
        describedBy={describedBy}
        ariaLabel={ariaLabel}
        value={value}
        error={error}
        onValueChange={(next) => {
          setValue(next);
          setError("");
        }}
        onKeyDown={onKeyDown}
        onJump={onJump}
        getPageHref={getPageHref}
        disabled={disabled}
        setError={setError}
        setValue={setValue}
        props={props}
      />
      {error && (
        <p
          data-slot="pagination-jump-error"
          id={errorId}
          className="text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function getPaginationAnnouncement(
  context: PaginationContextValue,
  loadingText: string,
) {
  if (context.loading) return loadingText;

  if (context.error)
    return (
      <>
        {context.error} {context.hasRetry && "Try again is available."}
      </>
    );

  if (context.total === 0) return "No results.";

  return `Page ${context.formatNumber(context.page)} of ${context.formatNumber(context.pageCount)}. Showing items ${context.formatNumber(context.startItem)} to ${context.formatNumber(context.endItem)} of ${context.formatNumber(context.total)}.`;
}

interface PaginationStatusProps extends React.ComponentProps<"div"> {
  loadingText?: string;
}

function PaginationStatus({
  className,
  children,
  loadingText = "Loading results…",
  ...props
}: PaginationStatusProps) {
  const context = usePaginationContext();

  if (!context) return null;

  return (
    <div
      data-slot="pagination-status"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This live status container preserves the surrounding custom layout.
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn("sr-only", className)}
      {...props}
    >
      {children ?? getPaginationAnnouncement(context, loadingText)}
    </div>
  );
}

interface KiraPagePaginationProps extends PaginationProps {
  mode?: "pages";
  showInfo?: boolean;
  infoFormat?: string;
  emptyInfoText?: string;
  /** Compact "Page x of y" info in narrow containers instead of the full range. */
  infoMobileCompact?: boolean;
  showSizeSelector?: boolean;
  pageSizeOptions?: readonly number[];
  pageSizeLabel?: string;
  pageSizeSuffix?: string;
  showJump?: boolean;
  showEdges?: boolean;
  showLabels?: boolean;
  mobileMaxPages?: number;
  getPageHref?: (page: number) => string;
}

interface KiraCursorPaginationProps extends Omit<
  React.ComponentProps<"nav">,
  "color" | "onChange"
> {
  mode: "cursor";
  hasPreviousPage?: boolean;
  hasNextPage: boolean;
  onPreviousPage?: () => void;
  onNextPage?: () => void;
  previousHref?: string;
  nextHref?: string;
  /** Optional known batch ordinal. No total or last-page count is inferred. */
  page?: number;
  itemCount?: number;
  size?: PaginationContextValue["size"];
  variant?: PaginationContextValue["variant"];
  color?: PaginationContextValue["color"];
  loading?: boolean;
  loadingText?: string;
  error?: React.ReactNode;
  onRetry?: () => void;
  disabled?: boolean;
  disabledReason?: React.ReactNode;
  controlsId?: string;
  locale?: string;
}

type KiraPaginationProps = KiraPagePaginationProps | KiraCursorPaginationProps;

function pageHrefIf(
  enabled: boolean,
  page: number,
  getPageHref: ((page: number) => string) | undefined,
) {
  return enabled ? getPageHref?.(page) : undefined;
}

function KiraPaginationNavigation({
  getPageHref,
  showEdges,
  showLabels,
  mobileMaxPages,
}: Pick<
  KiraPagePaginationProps,
  "getPageHref" | "showEdges" | "showLabels" | "mobileMaxPages"
>) {
  const context = usePaginationContext();

  if (!context) return null;

  return (
    <PaginationContent>
      {showEdges && (
        <PaginationItem mobileHide>
          <PaginationFirst href={pageHrefIf(context.hasPrev, 1, getPageHref)} />
        </PaginationItem>
      )}
      <PaginationItem>
        <PaginationPrevious
          showLabel={showLabels}
          href={pageHrefIf(context.hasPrev, context.page - 1, getPageHref)}
        />
      </PaginationItem>
      <PaginationPages
        getPageHref={getPageHref}
        mobileMaxPages={mobileMaxPages}
      />
      <PaginationItem>
        <PaginationNext
          showLabel={showLabels}
          href={pageHrefIf(context.hasNext, context.page + 1, getPageHref)}
        />
      </PaginationItem>
      {showEdges && (
        <PaginationItem mobileHide>
          <PaginationLast
            href={pageHrefIf(context.hasNext, context.pageCount, getPageHref)}
          />
        </PaginationItem>
      )}
    </PaginationContent>
  );
}

function cursorPaginationStatus({
  loading,
  loadingText,
  error,
  onRetry,
  page,
  itemCount,
  hasNextPage,
  format,
}: {
  loading: boolean;
  loadingText: string;
  error: React.ReactNode;
  onRetry: (() => void) | undefined;
  page: number | undefined;
  itemCount: number | undefined;
  hasNextPage: boolean;
  format: (value: number) => string;
}) {
  if (loading) return loadingText;

  if (error) {
    return (
      <>
        {error} {onRetry && "Try again is available."}
      </>
    );
  }

  return (
    <>
      {page !== undefined && `Page ${format(Math.max(1, page))}. `}
      {itemCount !== undefined && `Showing ${format(itemCount)} results. `}
      {!hasNextPage && "End of results."}
    </>
  );
}

function CursorPaginationError({
  error,
  onRetry,
  disabled,
  size,
}: {
  error: React.ReactNode;
  onRetry: (() => void) | undefined;
  disabled: boolean;
  size: PaginationContextValue["size"];
}) {
  return (
    <div
      data-slot="pagination-error"
      className="flex flex-wrap items-center gap-2 text-sm text-destructive"
    >
      <IconAlertCircle
        data-slot="pagination-error-icon"
        className="size-4 shrink-0"
        aria-hidden="true"
      />
      <span
        data-slot="pagination-error-message"
        className="min-w-0 wrap-anywhere"
      >
        {error}
      </span>
      {onRetry && (
        <PaginationLink
          data-slot="pagination-retry"
          onClick={onRetry}
          disabled={disabled}
          size={size}
          variant="outline"
        >
          Try again
        </PaginationLink>
      )}
    </div>
  );
}

function CursorPaginationFeedback(options: {
  loading: boolean;
  loadingText: string;
  error: React.ReactNode;
  onRetry: (() => void) | undefined;
  disabled: boolean;
  size: PaginationContextValue["size"];
  reasonId: string | undefined;
  disabledReason: React.ReactNode;
  page: number | undefined;
  itemCount: number | undefined;
  hasNextPage: boolean;
  format: (value: number) => string;
}) {
  const status = cursorPaginationStatus(options);

  return (
    <>
      {options.loading && (
        <p
          data-slot="pagination-loading"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner size="sm" variant="muted" />
          {options.loadingText}
        </p>
      )}
      {!options.loading && options.error && (
        <CursorPaginationError
          error={options.error}
          onRetry={options.onRetry}
          disabled={options.disabled}
          size={options.size}
        />
      )}
      {options.reasonId && (
        <p
          data-slot="pagination-disabled-reason"
          id={options.reasonId}
          className="text-sm text-muted-foreground"
        >
          {options.disabledReason}
        </p>
      )}
      <output
        data-slot="pagination-status"
        aria-live="polite"
        aria-atomic="true"
        className="block sr-only"
      >
        {status}
      </output>
    </>
  );
}

const KIRA_CURSOR_OMIT_KEYS = [
  "mode",
  "hasPreviousPage",
  "hasNextPage",
  "onPreviousPage",
  "onNextPage",
  "previousHref",
  "nextHref",
  "page",
  "itemCount",
  "size",
  "variant",
  "color",
  "loading",
  "loadingText",
  "error",
  "onRetry",
  "disabled",
  "disabledReason",
  "controlsId",
  "locale",
  "className",
  "id",
  "children",
  "aria-label",
] as const;

function CursorPaginationNav({
  unavailable,
  resolved,
  reasonId,
  format,
}: {
  unavailable: boolean;
  resolved: ReturnType<
    typeof resolveComponentDefaults<
      KiraCursorPaginationProps,
      typeof KIRA_CURSOR_DEFAULTS
    >
  >;
  reasonId: string | undefined;
  format: (value: number) => string;
}) {
  const linkShared = {
    size: resolved.size,
    variant: resolved.variant,
    color: resolved.color,
    "aria-controls": resolved.controlsId,
    "aria-describedby": reasonId,
    // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
    className: "gap-1.5",
  };

  return (
    <PaginationContent>
      <PaginationItem>
        <PaginationLink
          {...linkShared}
          data-slot="pagination-previous"
          disabled={unavailable || !resolved.hasPreviousPage}
          href={resolved.previousHref}
          aria-label="Previous results"
          onClick={resolved.onPreviousPage}
        >
          <IconChevronLeft
            data-slot="pagination-navigation-icon"
            className="size-4 rtl:rotate-180"
            aria-hidden="true"
          />
          <span data-slot="pagination-navigation-label">Previous</span>
        </PaginationLink>
      </PaginationItem>
      <PaginationItem>
        <span
          data-slot="pagination-cursor-position"
          className="px-2 text-sm text-muted-foreground tabular-nums"
        >
          {resolved.page === undefined
            ? "Results"
            : `Page ${format(Math.max(1, resolved.page))}`}
        </span>
      </PaginationItem>
      <PaginationItem>
        <PaginationLink
          {...linkShared}
          data-slot="pagination-next"
          disabled={unavailable || !resolved.hasNextPage}
          href={resolved.nextHref}
          aria-label="Next results"
          onClick={resolved.onNextPage}
        >
          <span data-slot="pagination-navigation-label">Next</span>
          <IconChevronRight
            data-slot="pagination-navigation-icon"
            className="size-4 rtl:rotate-180"
            aria-hidden="true"
          />
        </PaginationLink>
      </PaginationItem>
    </PaginationContent>
  );
}

function KiraCursorPagination(input: KiraCursorPaginationProps) {
  const resolved = resolveComponentDefaults(input, KIRA_CURSOR_DEFAULTS);
  const props = omitComponentProps(resolved, KIRA_CURSOR_OMIT_KEYS);
  const generatedId = React.useId();
  const rootId = resolved.id ?? generatedId;
  const formatter = new Intl.NumberFormat(resolved.locale);

  const format = (value: number) =>
    formatter.format(
      Math.max(0, Math.floor(Number.isFinite(value) ? value : 0)),
    );

  const reasonId =
    resolved.disabled && resolved.disabledReason
      ? `${rootId}-reason`
      : undefined;

  const unavailable = resolved.disabled || resolved.loading;

  return (
    <nav
      {...props}
      id={rootId}
      data-slot="pagination"
      data-kira-pagination=""
      data-mode={resolved.mode}
      data-loading={resolved.loading || undefined}
      aria-label={resolved["aria-label"]}
      aria-busy={resolved.loading || undefined}
      className={cn(
        paginationVariants({ size: resolved.size }),
        "flex-col items-start",
        resolved.className,
      )}
    >
      {resolved.itemCount !== undefined && (
        <p
          data-slot="pagination-info"
          className="text-sm text-muted-foreground tabular-nums"
        >
          {resolved.itemCount === 0
            ? "No results in this batch"
            : `${format(resolved.itemCount)} results in this batch`}
        </p>
      )}
      <CursorPaginationNav
        unavailable={unavailable}
        resolved={resolved}
        reasonId={reasonId}
        format={format}
      />
      <CursorPaginationFeedback
        loading={resolved.loading}
        loadingText={resolved.loadingText}
        error={resolved.error}
        onRetry={resolved.onRetry}
        disabled={resolved.disabled}
        size={resolved.size}
        reasonId={reasonId}
        disabledReason={resolved.disabledReason}
        page={resolved.page}
        itemCount={resolved.itemCount}
        hasNextPage={resolved.hasNextPage}
        format={format}
      />
      {resolved.children}
    </nav>
  );
}

function KiraPagination(props: KiraPaginationProps) {
  if (props.mode === "cursor") return <KiraCursorPagination {...props} />;

  const {
    mode: _mode,
    showInfo,
    infoFormat,
    emptyInfoText,
    infoMobileCompact,
    showSizeSelector,
    pageSizeOptions,
    pageSizeLabel,
    pageSizeSuffix,
    showJump,
    showEdges,
    showLabels,
    mobileMaxPages,
    getPageHref,
    children,
    error,
    onRetry,
    ...paginationProps
  } = resolveComponentDefaults(props, KIRA_PAGE_DEFAULTS);

  return (
    <Pagination
      {...paginationProps}
      error={error}
      onRetry={onRetry}
      data-kira-pagination=""
      data-mode="pages"
    >
      <div
        data-slot="pagination-overview"
        className="flex min-w-0 w-full flex-wrap items-center justify-between gap-3"
      >
        {showInfo ? (
          <PaginationInfo
            format={infoFormat}
            emptyText={emptyInfoText}
            mobileCompact={infoMobileCompact}
          />
        ) : null}
        <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-3">
          {showSizeSelector && (
            <PaginationSizeSelector
              options={pageSizeOptions}
              label={pageSizeLabel}
              suffix={pageSizeSuffix}
            />
          )}
          <KiraPaginationNavigation
            getPageHref={getPageHref}
            showEdges={showEdges}
            showLabels={showLabels}
            mobileMaxPages={mobileMaxPages}
          />
        </div>
      </div>
      {showJump && (
        <div data-slot="pagination-options" className="w-full">
          <PaginationJump getPageHref={getPageHref} />
        </div>
      )}
      {children}
      <PaginationStatus loadingText={paginationProps.loadingText} />
    </Pagination>
  );
}

export {
  KiraPagination,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationFirst,
  PaginationPrevious,
  PaginationNext,
  PaginationLast,
  PaginationEllipsis,
  PaginationPages,
  PaginationInfo,
  PaginationSizeSelector,
  PaginationJump,
  PaginationStatus,
  paginationVariants,
  paginationLinkVariants,
  usePaginationContext,
};

export type {
  KiraPaginationProps,
  KiraPagePaginationProps,
  KiraCursorPaginationProps,
  PaginationProps,
  PaginationContextValue,
  PaginationItemProps,
  PaginationLinkProps,
  PaginationNavigationProps,
  PaginationEllipsisProps,
  PaginationPagesProps,
  PaginationInfoProps,
  PaginationSizeSelectorProps,
  PaginationJumpProps,
  PaginationStatusProps,
};

export {
  usePagination,
  useUrlPagination,
  calculatePageRange,
} from "@/hooks/use-pagination";

export type {
  PaginationState,
  UsePaginationOptions,
  UsePaginationReturn,
  UseUrlPaginationOptions,
  UseUrlPaginationReturn,
  PageRangeItem,
  PaginationRangeItem,
} from "@/hooks/use-pagination";
