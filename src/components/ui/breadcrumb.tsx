"use client";

import * as React from "react";
import { useRender } from "@base-ui/react/use-render";
import { mergeProps } from "@base-ui/react/merge-props";
import { Menu } from "@base-ui/react/menu";
import {
  IconChevronRight,
  IconSlash,
  IconDots,
  IconHome,
  IconLink,
  IconCheck,
} from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { isStringProp, resolveComponentDefaults } from "@/lib/component-utils";

const breadcrumbListVariants = cva(
  // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
  "flex flex-wrap items-center gap-1.5 break-words text-sm",
  {
    variants: {
      size: {
        sm: "text-xs gap-1",
        // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
        default: "text-sm gap-1.5",
        lg: "text-base gap-2",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

const breadcrumbLinkVariants = cva(
  // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
  "inline-flex items-center gap-1.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm",
  {
    variants: {
      variant: {
        default: "text-muted-foreground",
        underline:
          "text-muted-foreground underline decoration-dotted underline-offset-4 hover:underline",
        ghost:
          "text-muted-foreground hover:bg-accent px-2 py-1 rounded-md -mx-2",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const breadcrumbSeparatorVariants = cva(
  "flex items-center text-muted-foreground",
  {
    variants: {
      variant: {
        default: "",
        slash: "text-muted-foreground/50",
        chevron: "text-muted-foreground/70",
        dot: "",
      },
      size: {
        sm: "[&>svg]:h-3 [&>svg]:w-3",
        default: "[&>svg]:h-4 [&>svg]:w-4",
        lg: "[&>svg]:h-5 [&>svg]:w-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

interface BreadcrumbProps extends React.ComponentPropsWithoutRef<"nav"> {
  separator?: React.ReactNode;
  maxItems?: number;
  itemsBeforeCollapse?: number;
  itemsAfterCollapse?: number;
}

interface BreadcrumbListProps
  extends
    React.ComponentPropsWithoutRef<"ol">,
    VariantProps<typeof breadcrumbListVariants> {}

type BreadcrumbItemProps = React.ComponentPropsWithoutRef<"li">;

interface BreadcrumbLinkProps
  extends
    React.ComponentPropsWithoutRef<"a">,
    VariantProps<typeof breadcrumbLinkVariants> {
  render?: useRender.RenderProp;
}

type BreadcrumbPageProps = React.ComponentPropsWithoutRef<"span">;

interface BreadcrumbEllipsisProps extends React.ComponentPropsWithoutRef<"span"> {
  items?: { href: string; label: string }[];
  onExpand?: () => void;
}

interface BreadcrumbSeparatorProps
  extends
    React.ComponentPropsWithoutRef<"li">,
    VariantProps<typeof breadcrumbSeparatorVariants> {}

interface BreadcrumbHomeProps extends React.ComponentPropsWithoutRef<"a"> {
  render?: useRender.RenderProp;
  showLabel?: boolean;
  label?: string;
}

interface BreadcrumbJsonLdProps {
  items: { name: string; href: string }[];
}

interface KiraBreadcrumbItem {
  href: string;
  label: string;
  current?: boolean;
  icon?: React.ReactNode;
}

type BreadcrumbEntry = Pick<
  KiraBreadcrumbItem,
  "href" | "label" | "current" | "icon"
>;

interface BreadcrumbCollapsibleProps {
  items: BreadcrumbEntry[];
  maxItems?: number;
  itemsBeforeCollapse?: number;
  itemsAfterCollapse?: number;
  separator?: React.ReactNode;
  size?: "sm" | "default" | "lg";
  linkVariant?: "default" | "underline" | "ghost";
  homeIcon?: boolean;
}

interface UseBreadcrumbsOptions {
  labels?: Record<string, string>;

  includeHome?: boolean;

  homeLabel?: string;

  basePath?: string;
}

interface BreadcrumbItem {
  href: string;
  label: string;
  current: boolean;
}

interface BreadcrumbContextValue {
  separator?: React.ReactNode;
  size?: "sm" | "default" | "lg";
}

const BreadcrumbContext = React.createContext<BreadcrumbContextValue>({});

const useBreadcrumbContext = () => React.useContext(BreadcrumbContext);

/**
 * Fixed-width middle truncation for long crumb labels: `start…end`, keeping
 * ~10 chars per side. Labels ≤ max pass through untouched.
 */
function truncateMiddle(label: string, max = 24): string {
  if (label.length <= max) return label;
  const keep = Math.floor((max - 1) / 2);

  return `${label.slice(0, keep)}…${label.slice(-keep)}`;
}

function useBreadcrumbs(
  pathname: string,
  options: UseBreadcrumbsOptions = {},
): BreadcrumbItem[] {
  const { labels, includeHome, homeLabel, basePath } = resolveComponentDefaults(
    options,
    { labels: {}, includeHome: true, homeLabel: "Home", basePath: "" },
  );

  return React.useMemo(() => {
    let path = pathname;

    if (basePath && path.startsWith(basePath)) {
      path = path.slice(basePath.length);
    }

    const segments = path.split("/").filter(Boolean);

    const items: BreadcrumbItem[] = [];

    if (includeHome) {
      items.push({
        href: basePath || "/",
        label: homeLabel,
        current: segments.length === 0,
      });
    }

    let currentPath = basePath || "";
    segments.forEach((segment, index) => {
      currentPath += `/${segment}`;

      const label =
        labels[segment] ||
        segment
          .replace(/-/g, " ")
          .replace(/\b\w/g, (char) => char.toUpperCase());

      items.push({
        href: currentPath,
        label,
        current: index === segments.length - 1,
      });
    });

    return items;
  }, [pathname, labels, includeHome, homeLabel, basePath]);
}

function useBreadcrumbsFromMatches(
  matches: {
    pathname: string;
    meta?: { title?: string; breadcrumb?: string };
  }[],
): BreadcrumbItem[] {
  return React.useMemo(() => {
    return matches.map((match, index) => ({
      href: match.pathname,
      label: match.meta?.breadcrumb || match.meta?.title || match.pathname,
      current: index === matches.length - 1,
    }));
  }, [matches]);
}

const Breadcrumb = React.forwardRef<HTMLElement, BreadcrumbProps>(
  ({ className, separator, children, ...props }, ref) => {
    return (
      <BreadcrumbContext.Provider value={{ separator }}>
        <nav
          ref={ref}
          data-slot="breadcrumb"
          className={cn("relative", className)}
          aria-label="Breadcrumb"
          {...props}
        >
          {children}
        </nav>
      </BreadcrumbContext.Provider>
    );
  },
);

Breadcrumb.displayName = "Breadcrumb";

const BreadcrumbList = React.forwardRef<HTMLOListElement, BreadcrumbListProps>(
  ({ className, size, ...props }, ref) => (
    <ol
      ref={ref}
      data-slot="breadcrumb-list"
      itemScope
      itemType="https://schema.org/BreadcrumbList"
      className={cn(breadcrumbListVariants({ size, className }))}
      {...props}
    />
  ),
);

BreadcrumbList.displayName = "BreadcrumbList";

const BreadcrumbItem = React.forwardRef<HTMLLIElement, BreadcrumbItemProps>(
  ({ className, ...props }, ref) => (
    // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
    <li
      ref={ref}
      data-slot="breadcrumb-item"
      itemScope
      itemProp="itemListElement"
      itemType="https://schema.org/ListItem"
      className={cn("inline-flex items-center gap-1.5", className)}
      {...props}
    />
  ),
);

BreadcrumbItem.displayName = "BreadcrumbItem";

const BreadcrumbLink = React.forwardRef<HTMLAnchorElement, BreadcrumbLinkProps>(
  ({ className, variant, render, children, ...props }, ref) => {
    const reduced = useReducedMotion();

    return useRender({
      defaultTagName: "a",
      render,
      ref,
      props: mergeProps<"a">(
        // SAFETY: The default data-slot object is a valid anchor-props object.
        {
          "data-slot": "breadcrumb-link",
        } as React.AnchorHTMLAttributes<HTMLAnchorElement>,
        {
          itemProp: "item",
          className: cn(
            breadcrumbLinkVariants({ variant, className }),
            !reduced && "transition-colors",
          ),
          children: (
            <>
              {children}
              <meta
                itemProp="name"
                content={isStringProp(children) ? children : ""}
              />
            </>
          ),
        },
        props,
      ),
    });
  },
);

BreadcrumbLink.displayName = "BreadcrumbLink";

const BreadcrumbPage = React.forwardRef<HTMLSpanElement, BreadcrumbPageProps>(
  ({ className, children, ...props }, ref) => (
    <span
      ref={ref}
      data-slot="breadcrumb-page"
      aria-current="page"
      itemProp="item"
      className={cn("font-medium text-foreground", className)}
      {...props}
    >
      {children}
      <meta itemProp="name" content={isStringProp(children) ? children : ""} />
    </span>
  ),
);

BreadcrumbPage.displayName = "BreadcrumbPage";

const BreadcrumbEllipsis = React.forwardRef<
  HTMLSpanElement,
  BreadcrumbEllipsisProps
>(({ className, items, onExpand: _onExpand, ...props }, ref) => {
  if (items && items.length > 0) {
    return (
      <Menu.Root>
        <span
          ref={ref}
          data-slot="breadcrumb-ellipsis"
          className={cn("relative", className)}
          {...props}
        >
          <Menu.Trigger
            aria-label="Show hidden breadcrumbs"
            className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <IconDots className="h-4 w-4" aria-hidden="true" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner align="start" sideOffset={4}>
              <Menu.Popup
                data-slot="breadcrumb-ellipsis-menu"
                className="z-50 min-w-32 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg max-h-(--available-height) overflow-y-auto origin-(--transform-original) outline-none data-open:animate-in data-closed:animate-out data-open:fade-in-0 data-closed:fade-out-0 data-open:zoom-in-95 data-closed:zoom-out-95"
              >
                {items.map((item) => (
                  <Menu.Item
                    key={item.href}
                    data-slot="breadcrumb-ellipsis-item"
                    className="block rounded-sm px-3 py-2 text-sm text-popover-foreground outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground cursor-default"
                  >
                    <a href={item.href}>{item.label}</a>
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </span>
      </Menu.Root>
    );
  }

  return (
    <span
      ref={ref}
      data-slot="breadcrumb-ellipsis"
      className={cn("flex h-9 w-9 items-center justify-center", className)}
      {...props}
    >
      <IconDots className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">More</span>
    </span>
  );
});

BreadcrumbEllipsis.displayName = "BreadcrumbEllipsis";

const BreadcrumbSeparator = React.forwardRef<
  HTMLLIElement,
  BreadcrumbSeparatorProps
>(({ className, variant = "default", size, children, ...props }, ref) => {
  const context = useBreadcrumbContext();

  const renderSeparator = () => {
    if (children) return children;

    if (context.separator) return context.separator;

    switch (variant) {
      case "dot":
        return (
          // kira-kit-ignore spacing-scale: non-control indicator dot on the compact ladder
          <span
            className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50"
            aria-hidden="true"
          />
        );
      case "slash":
        return <IconSlash aria-hidden="true" />;
      case "chevron":
      default:
        return <IconChevronRight aria-hidden="true" />;
    }
  };

  return (
    <li
      ref={ref}
      data-slot="breadcrumb-separator"
      className={cn(breadcrumbSeparatorVariants({ variant, size, className }))}
      aria-hidden="true"
      {...props}
    >
      {renderSeparator()}
    </li>
  );
});

BreadcrumbSeparator.displayName = "BreadcrumbSeparator";

const BreadcrumbHome = React.forwardRef<HTMLAnchorElement, BreadcrumbHomeProps>(
  ({ className, render, showLabel = false, label = "Home", ...props }, ref) => {
    const reduced = useReducedMotion();

    return useRender({
      defaultTagName: "a",
      render,
      ref,
      props: mergeProps<"a">(
        // SAFETY: The default data-slot object is a valid anchor-props object.
        {
          "data-slot": "breadcrumb-home",
        } as React.AnchorHTMLAttributes<HTMLAnchorElement>,
        {
          itemProp: "item",
          className: cn(
            // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
            "inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm",
            !reduced && "transition-colors",
            className,
          ),
          "aria-label": showLabel ? undefined : label,
          children: (
            <>
              <IconHome className="h-4 w-4" aria-hidden="true" />
              {showLabel && <span itemProp="name">{label}</span>}
              {!showLabel && (
                <span className="sr-only" itemProp="name">
                  {label}
                </span>
              )}
            </>
          ),
        },
        props,
      ),
    });
  },
);

BreadcrumbHome.displayName = "BreadcrumbHome";

function BreadcrumbJsonLd({ items }: BreadcrumbJsonLdProps) {
  const jsonLd = React.useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item:
          item.href.startsWith("http") || typeof window === "undefined"
            ? item.href
            : `${window.location.origin}${item.href}`,
      })),
    }),
    [items],
  );

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

function renderBreadcrumbEntry({
  item,
  position,
  showSeparator,
  size,
  separator,
  separatorClassName,
  itemClassName,
  linkVariant,
  isHome,
  homeShowLabel,
  currentDataAttr,
  truncate,
}: {
  item: BreadcrumbEntry;
  position: number;
  showSeparator: boolean;
  size: "sm" | "default" | "lg" | undefined;
  separator: React.ReactNode;
  separatorClassName?: string;
  itemClassName?: string;
  linkVariant: "default" | "underline" | "ghost" | undefined;
  isHome: boolean;
  homeShowLabel?: boolean;
  currentDataAttr?: boolean;
  truncate?: boolean;
}) {
  let content: React.ReactNode;

  if (item.current) {
    content = (
      <BreadcrumbPage data-current={currentDataAttr ? "" : undefined}>
        {item.icon}
        {item.label}
      </BreadcrumbPage>
    );
  } else if (isHome) {
    content = (
      <BreadcrumbHome
        href={item.href}
        showLabel={homeShowLabel ?? true}
        label={item.label}
      />
    );
  } else {
    const displayLabel =
      truncate === false ? item.label : truncateMiddle(item.label);

    content = (
      <BreadcrumbLink
        href={item.href}
        variant={linkVariant}
        title={displayLabel === item.label ? undefined : item.label}
      >
        {item.icon}
        {displayLabel}
      </BreadcrumbLink>
    );
  }

  return (
    <React.Fragment key={item.href}>
      {showSeparator && (
        <BreadcrumbSeparator size={size} className={separatorClassName}>
          {separator}
        </BreadcrumbSeparator>
      )}
      <BreadcrumbItem className={itemClassName}>
        <meta itemProp="position" content={String(position)} />
        {content}
      </BreadcrumbItem>
    </React.Fragment>
  );
}

function BreadcrumbCollapsible({
  items,
  maxItems = 4,
  itemsBeforeCollapse = 1,
  itemsAfterCollapse = 2,
  separator,
  size,
  linkVariant,
  homeIcon = false,
}: BreadcrumbCollapsibleProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const shouldCollapse = items.length > maxItems && !isExpanded;

  const collapsed = React.useMemo(() => {
    if (!shouldCollapse) return null;

    return {
      beforeItems: items.slice(0, itemsBeforeCollapse),
      afterItems: items.slice(-itemsAfterCollapse),
      hiddenItems: items.slice(itemsBeforeCollapse, -itemsAfterCollapse),
    };
  }, [items, shouldCollapse, itemsBeforeCollapse, itemsAfterCollapse]);

  const entry = (
    item: BreadcrumbEntry,
    position: number,
    showSeparator: boolean,
    isHome: boolean,
  ) =>
    renderBreadcrumbEntry({
      item,
      position,
      showSeparator,
      size,
      separator,
      linkVariant,
      isHome,
      homeShowLabel: false,
    });

  return (
    <Breadcrumb separator={separator}>
      <BreadcrumbJsonLd
        items={items.map((i) => ({ name: i.label, href: i.href }))}
      />
      <BreadcrumbList size={size}>
        {collapsed ? (
          <>
            {collapsed.beforeItems.map((item, index) =>
              entry(item, index + 1, index > 0, homeIcon && index === 0),
            )}

            <BreadcrumbSeparator size={size}>{separator}</BreadcrumbSeparator>
            <BreadcrumbItem>
              <BreadcrumbEllipsis
                items={collapsed.hiddenItems}
                onExpand={() => setIsExpanded(true)}
              />
            </BreadcrumbItem>

            {collapsed.afterItems.map((item, index) =>
              entry(
                item,
                items.length - itemsAfterCollapse + index + 1,
                true,
                false,
              ),
            )}
          </>
        ) : (
          items.map((item, index) =>
            entry(item, index + 1, index > 0, homeIcon && index === 0),
          )
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

interface BreadcrumbResponsiveProps {
  items: BreadcrumbEntry[];

  mobileItems?: number;
  separator?: React.ReactNode;
  size?: "sm" | "default" | "lg";
  linkVariant?: "default" | "underline" | "ghost";
  homeIcon?: boolean;
}

function BreadcrumbResponsive({
  items,
  mobileItems = 2,
  separator,
  size,
  linkVariant,
  homeIcon = false,
}: BreadcrumbResponsiveProps) {
  const mobileHiddenItems = items.slice(0, -mobileItems);

  return (
    <Breadcrumb separator={separator}>
      <BreadcrumbJsonLd
        items={items.map((i) => ({ name: i.label, href: i.href }))}
      />
      <BreadcrumbList size={size}>
        {mobileHiddenItems.length > 0 && (
          <>
            <BreadcrumbItem className="md:hidden">
              <BreadcrumbEllipsis items={mobileHiddenItems} />
            </BreadcrumbItem>
            <BreadcrumbSeparator size={size} className="md:hidden">
              {separator}
            </BreadcrumbSeparator>
          </>
        )}

        {items.map((item, index) =>
          renderBreadcrumbEntry({
            item,
            position: index + 1,
            showSeparator: index > 0,
            size,
            separator,
            separatorClassName:
              index < items.length - mobileItems ? "hidden md:flex" : undefined,
            itemClassName:
              index < items.length - mobileItems
                ? "hidden md:inline-flex"
                : undefined,
            linkVariant,
            isHome: homeIcon && index === 0,
          }),
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

interface BreadcrumbMobileMenuProps {
  items: BreadcrumbEntry[];
  className?: string;
}

function BreadcrumbMobileMenu({ items, className }: BreadcrumbMobileMenuProps) {
  const current = items[items.length - 1];
  const ancestors = items.slice(0, -1);

  if (!current) return null;

  return (
    <Menu.Root>
      <div className={cn("md:hidden", className)}>
        {/* kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept */}
        <Menu.Trigger
          aria-label={`Navigate to ancestors of ${current.label}`}
          className="inline-flex items-center gap-1.5 rounded-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {current.icon}
          {truncateMiddle(current.label)}
          <IconChevronRight
            className="h-4 w-4 rotate-90 text-muted-foreground"
            aria-hidden="true"
          />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="start" sideOffset={4}>
            <Menu.Popup
              data-slot="breadcrumb-mobile-menu"
              className="z-50 min-w-32 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg max-h-(--available-height) overflow-y-auto origin-(--transform-original) outline-none data-open:animate-in data-closed:animate-out data-open:fade-in-0 data-closed:fade-out-0 data-open:zoom-in-95 data-closed:zoom-out-95"
            >
              {ancestors.length === 0 ? (
                <Menu.Item
                  disabled
                  className="block rounded-sm px-3 py-2 text-sm text-muted-foreground"
                >
                  No ancestors
                </Menu.Item>
              ) : (
                ancestors.map((item) => (
                  <Menu.Item
                    key={item.href}
                    data-slot="breadcrumb-mobile-menu-item"
                    className="block rounded-sm px-3 py-2 text-sm text-popover-foreground outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground cursor-default"
                  >
                    <a href={item.href}>
                      {item.icon}
                      {item.label}
                    </a>
                  </Menu.Item>
                ))
              )}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </div>
    </Menu.Root>
  );
}

type BreadcrumbActionsProps = React.ComponentPropsWithoutRef<"div">;

function BreadcrumbActions({
  className,
  children,
  ...props
}: BreadcrumbActionsProps) {
  return (
    <div
      data-slot="breadcrumb-actions"
      className={cn("ml-auto flex items-center gap-1", className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface BreadcrumbCopyProps extends Omit<
  React.ComponentPropsWithoutRef<"button">,
  "value"
> {
  /** Full path/URL to copy. Defaults to `window.location.href`. */
  value?: string;
  label?: string;
}

function BreadcrumbCopy({
  value,
  label = "Copy path",
  className,
  ...props
}: BreadcrumbCopyProps) {
  const [copied, setCopied] = React.useState(false);
  const [copyError, setCopyError] = React.useState(false);
  const resetTimer = React.useRef<number | undefined>(undefined);
  const reduced = useReducedMotion();

  React.useEffect(
    () => () => {
      window.clearTimeout(resetTimer.current);
    },
    [],
  );

  const handleCopy = () => {
    const text =
      value ?? (typeof window === "undefined" ? "" : window.location.href);

    if (!text || typeof navigator === "undefined" || !navigator.clipboard)
      return;
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        setCopyError(false);
        window.clearTimeout(resetTimer.current);
        resetTimer.current = window.setTimeout(
          () => setCopied(false),
          reduced ? 0 : 1500,
        );
      },
      () => {
        // Clipboard write rejected (permissions/focus): surface an sr-only hint instead of failing silently.
        setCopied(false);
        setCopyError(true);
        window.clearTimeout(resetTimer.current);
        resetTimer.current = window.setTimeout(() => setCopyError(false), 3000);
      },
    );
  };

  let statusMessage = label;

  if (copied) {
    statusMessage = "Path copied";
  } else if (copyError) {
    statusMessage =
      "Copy failed — press Ctrl+C to copy the path from the address bar";
  }

  return (
    <button
      type="button"
      data-slot="breadcrumb-copy"
      onClick={handleCopy}
      aria-label={label}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        !reduced && "transition-colors",
        className,
      )}
      {...props}
    >
      {copied ? (
        <IconCheck className="h-4 w-4 text-success" aria-hidden="true" />
      ) : (
        <IconLink className="h-4 w-4" aria-hidden="true" />
      )}
      <output className="sr-only">{statusMessage}</output>
    </button>
  );
}

interface KiraBreadcrumbProps {
  items: KiraBreadcrumbItem[];
  separator?: React.ReactNode;
  size?: "sm" | "default" | "lg";
  linkVariant?: "default" | "underline" | "ghost";
  homeIcon?: boolean;
  /** Collapse the middle of a long trail behind an ellipsis. */
  collapse?: boolean;
  maxItems?: number;
  itemsBeforeCollapse?: number;
  itemsAfterCollapse?: number;
  /** Mobile-first: hide all but the last N crumbs behind an ellipsis. */
  responsive?: boolean;
  /** Emit SEO JSON-LD (default true). */
  jsonLd?: boolean;
  /** "collapse" (default) or "scroll" — a horizontally scrollable row. */
  overflow?: "collapse" | "scroll";
  /** Right-aligned trailing actions region. */
  actions?: React.ReactNode;
  /** Show a copy-current-path affordance in the actions region. */
  copyPath?: boolean;
  /**
   * Mobile-first ancestor menu: on <md, collapse the trail to the current
   * page with a chevron trigger listing all ancestors (Base UI Menu).
   */
  mobileMenu?: boolean;
  className?: string;
}

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const KIRA_BREADCRUMB_DEFAULTS = {
  homeIcon: false,
  collapse: false,
  responsive: false,
  jsonLd: true,
  overflow: "collapse",
  copyPath: false,
  mobileMenu: false,
} as const;

const BREADCRUMB_LIST_MODE_CLASSES = {
  mobileMenu:
    // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
    "hidden md:flex flex-wrap items-center gap-1.5 wrap-break-word text-sm",
  scroll:
    "flex-nowrap overflow-x-auto overscroll-contain scrollbar-none [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden mask-[linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-1.5rem),transparent)]",
  collapse: undefined,
} as const;

function KiraBreadcrumb(input: KiraBreadcrumbProps) {
  const p = resolveComponentDefaults(input, KIRA_BREADCRUMB_DEFAULTS);

  const trailing =
    p.actions || p.copyPath ? (
      <BreadcrumbActions>
        {p.actions}
        {p.copyPath && <BreadcrumbCopy />}
      </BreadcrumbActions>
    ) : null;

  // Collapse / responsive delegate to the existing rich sub-components.
  if (p.responsive || p.collapse) {
    return (
      <div className={cn("flex items-center", p.className)}>
        {p.responsive ? (
          <BreadcrumbResponsive
            items={p.items}
            separator={p.separator}
            size={p.size}
            linkVariant={p.linkVariant}
            homeIcon={p.homeIcon}
          />
        ) : (
          <BreadcrumbCollapsible
            items={p.items}
            separator={p.separator}
            size={p.size}
            linkVariant={p.linkVariant}
            homeIcon={p.homeIcon}
            maxItems={p.maxItems}
            itemsBeforeCollapse={p.itemsBeforeCollapse}
            itemsAfterCollapse={p.itemsAfterCollapse}
          />
        )}
        {trailing}
      </div>
    );
  }

  // Flat trail. In "scroll" mode the list is a horizontally scrollable row
  // with edge fade masks instead of collapsing.
  const listMode = p.mobileMenu ? "mobileMenu" : p.overflow;

  return (
    <Breadcrumb
      separator={p.separator}
      className={cn("flex items-center", p.className)}
    >
      {p.jsonLd && (
        <BreadcrumbJsonLd
          items={p.items.map((i) => ({ name: i.label, href: i.href }))}
        />
      )}
      {p.mobileMenu && <BreadcrumbMobileMenu items={p.items} />}
      <BreadcrumbList
        size={p.size}
        className={BREADCRUMB_LIST_MODE_CLASSES[listMode]}
      >
        {p.items.map((item, index) =>
          renderBreadcrumbEntry({
            item,
            position: index + 1,
            showSeparator: index > 0,
            size: p.size,
            separator: p.separator,
            itemClassName: listMode === "scroll" ? "shrink-0" : undefined,
            linkVariant: p.linkVariant,
            isHome: p.homeIcon && index === 0,
            currentDataAttr: true,
            truncate: !p.mobileMenu,
          }),
        )}
      </BreadcrumbList>
      {trailing}
    </Breadcrumb>
  );
}

export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbEllipsis,
  BreadcrumbSeparator,
  BreadcrumbHome,
  BreadcrumbJsonLd,
  BreadcrumbCollapsible,
  BreadcrumbResponsive,
  BreadcrumbActions,
  BreadcrumbCopy,
  BreadcrumbMobileMenu,
  KiraBreadcrumb,
  useBreadcrumbs,
  useBreadcrumbsFromMatches,
  useBreadcrumbContext,
  breadcrumbListVariants,
  breadcrumbLinkVariants,
  breadcrumbSeparatorVariants,
  truncateMiddle,
};

export type {
  BreadcrumbProps,
  BreadcrumbListProps,
  BreadcrumbItemProps,
  BreadcrumbLinkProps,
  BreadcrumbPageProps,
  BreadcrumbEllipsisProps,
  BreadcrumbSeparatorProps,
  BreadcrumbHomeProps,
  BreadcrumbJsonLdProps,
  BreadcrumbCollapsibleProps,
  BreadcrumbResponsiveProps,
  BreadcrumbActionsProps,
  BreadcrumbCopyProps,
  BreadcrumbMobileMenuProps,
  KiraBreadcrumbProps,
  KiraBreadcrumbItem,
  UseBreadcrumbsOptions,
  BreadcrumbItem as BreadcrumbItemType,
};
