import uiRegistry from "../../components/ui/registry.json" with { type: "json" };

export const SITE_ORIGIN = "https://kit.kiranaide.my.id";

export const DEFAULT_SITE_TITLE =
  "Kira Kit — Accessible React Component Registry";

export const DEFAULT_SITE_DESCRIPTION =
  "Accessible React components built on Base UI, Tailwind CSS v4, and TypeScript. Install the source into your repo with OKLCH theme presets and WCAG AA contrast.";

export const NOT_FOUND_SITE_TITLE = "Not Found — Kira Kit";

export const UNROUTED_UI_REGISTRY_ALLOWLIST = ["otp-input", "rating"] as const;

export type SiteRouteSection = "primary" | "docs" | "layout" | "components";

export interface SiteCatalogEntry {
  readonly to: string;
  readonly label: string;
  readonly section: SiteRouteSection;
  /** Path under `src/pages/` without the `.tsx` extension. */
  readonly pageFile: string;
  /** Optional `registry:ui` item name whose description backs this route's metadata. */
  readonly registryName?: string;
  /** Explicit meta description (required when `registryName` is omitted). */
  readonly description?: string;
  /** Full `<title>` override; falls back to a section-aware format from `label`. */
  readonly title?: string;
  readonly changefreq?: "weekly" | "monthly";
  readonly priority?: string;
}

export interface SiteRouteMeta {
  readonly title: string;
  readonly description: string;
  readonly canonicalUrl: string;
}

export interface SiteSectionCrumb {
  readonly label: string;
  readonly to: "/docs/introduction" | "/components/box" | "/components/button";
}

export interface DocNeighborLink {
  readonly to: string;
  readonly label: string;
}

export interface DocNeighbors {
  readonly previous?: DocNeighborLink;
  readonly next?: DocNeighborLink;
}

const REGISTRY_DESCRIPTIONS = new Map<string, string>(
  uiRegistry.items.map((item) => [item.name, item.description]),
);

const PRIMARY_ROUTES = [
  {
    to: "/",
    label: "Home",
    section: "primary",
    pageFile: "landing",
    title: DEFAULT_SITE_TITLE,
    description: DEFAULT_SITE_DESCRIPTION,
    changefreq: "weekly",
    priority: "1.0",
  },
  {
    to: "/overview",
    label: "Overview",
    section: "primary",
    pageFile: "overview",
    description:
      "Explore the Kira Kit component catalog, architecture pillars, 4px spacing contract, and quickstart CLI commands.",
    changefreq: "weekly",
    priority: "0.9",
  },
  {
    to: "/ui-preview",
    label: "UI Preview",
    section: "primary",
    pageFile: "ui-preview",
    description:
      "Interactive playground comparing the 4px control ladder, inputs, overlays, and live light/dark OKLCH theme presets.",
    changefreq: "weekly",
    priority: "0.8",
  },
] as const satisfies readonly SiteCatalogEntry[];

const DOC_ROUTES = [
  {
    to: "/docs/introduction",
    label: "Introduction",
    section: "docs",
    pageFile: "docs/introduction",
    description:
      "Learn how Kira Kit combines Base UI primitives, Tailwind CSS v4, OKLCH theming, and a copy-ready source registry.",
    changefreq: "monthly",
    priority: "0.9",
  },
  {
    to: "/docs/installation",
    label: "Installation",
    section: "docs",
    pageFile: "docs/installation",
    description:
      "Install Kira Kit in a new or existing React, Vite, Next.js, or TanStack app and wire core providers step by step.",
    changefreq: "monthly",
    priority: "0.9",
  },
  {
    to: "/docs/theming",
    label: "Theming",
    section: "docs",
    pageFile: "docs/theming",
    description:
      "Customize WCAG AA OKLCH theme presets, base colors, radius, surface elevation, and dark mode tokens in Kira Kit.",
    changefreq: "monthly",
    priority: "0.8",
  },
  {
    to: "/docs/transitions",
    label: "Transitions",
    section: "docs",
    pageFile: "docs/transitions",
    description:
      "Configure View Transitions, reduced-motion-safe entrances, and route loading feedback across Kira Kit apps.",
    changefreq: "monthly",
    priority: "0.8",
  },
  {
    to: "/docs/cli",
    label: "CLI",
    section: "docs",
    pageFile: "docs/cli",
    description:
      "Reference for the kira-kit CLI: init, create, add, theme, check, migrate, search, list, view, and registry build.",
    changefreq: "monthly",
    priority: "0.8",
  },
  {
    to: "/docs/typeset",
    label: "Typeset",
    section: "docs",
    pageFile: "docs/typeset",
    description:
      "Typography scale, curated Fontsource font pairings, heading tracking recipes, and code typography in Kira Kit.",
    changefreq: "monthly",
    priority: "0.7",
  },
  {
    to: "/docs/form",
    label: "Form",
    section: "docs",
    pageFile: "docs/form",
    description:
      "Build validated, accessible forms in Kira Kit using TanStack Form, Zod schemas, Field, and composable controls.",
    changefreq: "monthly",
    priority: "0.8",
  },
  {
    to: "/docs/changelog",
    label: "Changelog",
    section: "docs",
    pageFile: "docs/changelog",
    description:
      "Track Kira Kit registry releases, CLI improvements, accessibility upgrades, and breaking changes over time.",
    changefreq: "weekly",
    priority: "0.7",
  },
] as const satisfies readonly SiteCatalogEntry[];

function uiRoute<const TSlug extends string>(
  slug: TSlug,
  label: string,
  section: "layout" | "components" = "components",
  override?: { registryName?: string; description?: string },
) {
  const hasExplicitDescription = override?.description !== undefined;

  return {
    to: `/components/${slug}` as const,
    label,
    section,
    pageFile: `components/${slug}` as const,
    registryName: hasExplicitDescription
      ? override.registryName
      : (override?.registryName ?? slug),
    description: override?.description,
    changefreq: "monthly" as const,
    priority: "0.7" as const,
  } satisfies SiteCatalogEntry;
}

const LAYOUT_ROUTES = [
  uiRoute("box", "Box", "layout"),
  uiRoute("center", "Center", "layout"),
  uiRoute("container", "Container", "layout"),
  uiRoute("flex", "Flex", "layout"),
  uiRoute("grid", "Grid", "layout"),
  uiRoute("spacer", "Spacer", "layout"),
  uiRoute("stack", "Stack", "layout"),
  uiRoute("scroll-area", "Scroll Area", "layout"),
  uiRoute("layout-utilities", "Utilities", "layout", {
    description:
      "Responsive Tailwind CSS v4 layout utility classes, spacing scales, and container helpers used across Kira Kit.",
  }),
] as const satisfies readonly SiteCatalogEntry[];

const COMPONENT_ROUTES = [
  uiRoute("accordion", "Accordion"),
  uiRoute("alert", "Alert"),
  uiRoute("alert-dialog", "Alert Dialog"),
  uiRoute("announcement-bar", "Announcement Bar"),
  uiRoute("aspect-ratio", "Aspect Ratio"),
  uiRoute("avatar", "Avatar"),
  uiRoute("badge", "Badge"),
  uiRoute("button", "Button"),
  uiRoute("button-group", "Button Group"),
  uiRoute("breadcrumb", "Breadcrumb"),
  uiRoute("calendar", "Calendar"),
  uiRoute("card", "Card"),
  uiRoute("camera", "Camera"),
  uiRoute("carousel", "Carousel"),
  uiRoute("chart", "Chart"),
  uiRoute("checkbox", "Checkbox"),
  uiRoute("collapsible", "Collapsible"),
  uiRoute("code-block", "Code Block"),
  uiRoute("color-usage", "Color System", "components", {
    description:
      "Semantic OKLCH color token guide covering surfaces, foreground pairings, status accents, and WCAG AA contrast rules.",
  }),
  uiRoute("color-picker", "Color Picker"),
  uiRoute("command", "Command"),
  uiRoute("context-menu", "Context Menu"),
  uiRoute("data-table", "Data Table"),
  uiRoute("date-picker", "Date Picker"),
  uiRoute("dialog", "Dialog"),
  uiRoute("drawer", "Drawer"),
  uiRoute("dropdown-menu", "Dropdown Menu"),
  uiRoute("empty", "Empty"),
  uiRoute("field", "Field"),
  uiRoute("file-upload", "File Upload"),
  uiRoute("hover-card", "Hover Card"),
  uiRoute("image", "Image", "components", {
    description:
      "Responsive image patterns combining AspectRatio, lazy loading, fallback states, and rounded framing with Tailwind CSS v4.",
  }),
  uiRoute("input", "Input"),
  uiRoute("input-group", "Input Group"),
  uiRoute("kanban", "Kanban"),
  uiRoute("kbd", "Kbd"),
  uiRoute("label", "Label"),
  uiRoute("menubar", "Menubar"),
  uiRoute("modal", "Modal", "components", {
    description:
      "Comparison and composition patterns for modal dialogs, alert dialogs, sheets, and drawers built on Base UI.",
  }),
  uiRoute("navigation-menu", "Navigation Menu"),
  uiRoute("pagination", "Pagination"),
  uiRoute("popover", "Popover"),
  uiRoute("progress", "Progress"),
  uiRoute("progress-indicator", "Progress Indicator"),
  uiRoute("radio-group", "Radio Group"),
  uiRoute("resizable", "Resizable"),
  uiRoute("route-loading", "Route Loading"),
  uiRoute("route-transition", "Route Transition"),
  uiRoute("select", "Select"),
  uiRoute("separator", "Separator"),
  uiRoute("sheet", "Sheet"),
  uiRoute("skeleton", "Skeleton"),
  uiRoute("slider", "Slider"),
  uiRoute("sidebar", "Sidebar"),
  uiRoute("spinner", "Spinner"),
  uiRoute("split-view", "Split View"),
  uiRoute("spotlight", "Spotlight"),
  uiRoute("stepper", "Stepper"),
  uiRoute("stats-card", "Stats Card"),
  uiRoute("switch", "Switch"),
  uiRoute("table", "Table"),
  uiRoute("tabs", "Tabs"),
  uiRoute("textarea", "Textarea"),
  uiRoute("theme-provider", "Theme Provider"),
  uiRoute("timeline", "Timeline"),
  uiRoute("time-picker", "Time Picker"),
  uiRoute("toast", "Toast"),
  uiRoute("toggle", "Toggle"),
  uiRoute("toggle-group", "Toggle Group"),
  uiRoute("tooltip", "Tooltip"),
  uiRoute("tree-view", "Tree View"),
  uiRoute("typography", "Typography", "components", {
    description:
      "Semantic heading, prose, lead, muted, and inline code typography scale styled with Kira Kit CSS tokens.",
  }),
  uiRoute("video-player", "Video Player", "components", {
    description:
      "Accessible media and responsive video embed patterns with aspect-ratio locking, posters, and reduced-motion defaults.",
  }),
] as const satisfies readonly SiteCatalogEntry[];

export const SITE_CATALOG = [
  ...PRIMARY_ROUTES,
  ...DOC_ROUTES,
  ...LAYOUT_ROUTES,
  ...COMPONENT_ROUTES,
] as const satisfies readonly SiteCatalogEntry[];

export type SiteRoutePath = (typeof SITE_CATALOG)[number]["to"];

export type AppRoutePath = Exclude<SiteRoutePath, "/">;

export const SITE_CATALOG_BY_PATH: ReadonlyMap<string, SiteCatalogEntry> =
  new Map(SITE_CATALOG.map((entry) => [entry.to, entry]));

export const COMPONENT_PAGE_COUNT: number =
  LAYOUT_ROUTES.length + COMPONENT_ROUTES.length;

export function normalizeSitePath(pathname: string): string {
  if (pathname === "/" || pathname.length === 0) return "/";

  return pathname.replace(/\/+$/, "");
}

export function getSiteCatalogEntry(
  pathname: string,
): SiteCatalogEntry | undefined {
  return SITE_CATALOG_BY_PATH.get(normalizeSitePath(pathname));
}

export function resolveEntryTitle(entry: SiteCatalogEntry): string {
  if (entry.title) return entry.title;

  if (entry.section === "docs") return `${entry.label} — Kira Kit Docs`;

  return `${entry.label} — Kira Kit`;
}

export function resolveEntryDescription(entry: SiteCatalogEntry): string {
  if (entry.description) return entry.description;

  if (entry.registryName) {
    const fromRegistry = REGISTRY_DESCRIPTIONS.get(entry.registryName);

    if (fromRegistry) return fromRegistry;
  }

  return DEFAULT_SITE_DESCRIPTION;
}

export function getRouteMeta(
  pathname: string,
  origin: string = SITE_ORIGIN,
): SiteRouteMeta | null {
  const entry = getSiteCatalogEntry(pathname);

  if (!entry) return null;

  const cleanOrigin = origin.replace(/\/+$/, "");

  const canonicalUrl =
    entry.to === "/" ? `${cleanOrigin}/` : `${cleanOrigin}${entry.to}`;

  return {
    title: resolveEntryTitle(entry),
    description: resolveEntryDescription(entry),
    canonicalUrl,
  };
}

export function getSectionCrumb(pathname: string): SiteSectionCrumb | null {
  const entry = getSiteCatalogEntry(pathname);

  if (entry?.section === "docs") {
    return { label: "Documentation", to: "/docs/introduction" };
  }

  if (entry?.section === "layout") {
    return { label: "Layout", to: "/components/box" };
  }

  if (entry?.section === "components") {
    return { label: "Components", to: "/components/button" };
  }

  return null;
}

export function getDocNeighbors(pathname: string): DocNeighbors {
  const clean = normalizeSitePath(pathname);
  const index = DOC_ROUTES.findIndex((entry) => entry.to === clean);

  if (index < 0) return {};

  const prevEntry = index > 0 ? DOC_ROUTES[index - 1] : undefined;

  const nextEntry =
    index + 1 < DOC_ROUTES.length ? DOC_ROUTES[index + 1] : undefined;

  return {
    previous: prevEntry
      ? { to: prevEntry.to, label: prevEntry.label }
      : undefined,
    next: nextEntry ? { to: nextEntry.to, label: nextEntry.label } : undefined,
  };
}

export interface MetaTagLike {
  content: string;
}

export interface LinkTagLike {
  href: string;
}

export interface MetaDocumentLike {
  title: string;
  querySelector: (selector: string) => MetaTagLike | LinkTagLike | null;
}

function setMetaContent(
  doc: MetaDocumentLike,
  selector: string,
  value: string,
): void {
  const tag = doc.querySelector(selector);

  if (tag && "content" in tag) {
    tag.content = value;
  }
}

/**
 * Sync document title, description, canonical link, Open Graph, and Twitter
 * tags from the site catalog. On error/404 routes, sets the Not Found title
 * without writing a 404 URL into canonical or Open Graph metadata.
 */
export function applyDocumentMeta(
  doc: MetaDocumentLike,
  pathname: string,
  isHealthy: boolean,
  origin: string = SITE_ORIGIN,
): void {
  if (!isHealthy) {
    doc.title = NOT_FOUND_SITE_TITLE;

    return;
  }

  const meta = getRouteMeta(pathname, origin);

  if (!meta) {
    doc.title = NOT_FOUND_SITE_TITLE;

    return;
  }

  doc.title = meta.title;
  setMetaContent(doc, 'meta[name="description"]', meta.description);
  setMetaContent(doc, 'meta[property="og:title"]', meta.title);
  setMetaContent(doc, 'meta[property="og:description"]', meta.description);
  setMetaContent(doc, 'meta[property="og:url"]', meta.canonicalUrl);
  setMetaContent(doc, 'meta[name="twitter:title"]', meta.title);
  setMetaContent(doc, 'meta[name="twitter:description"]', meta.description);

  const canonical = doc.querySelector('link[rel="canonical"]');

  if (canonical && "href" in canonical) {
    canonical.href = meta.canonicalUrl;
  }
}

export function renderSitemapXml(origin: string = SITE_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, "");

  const urls = SITE_CATALOG.map((entry) => {
    const loc =
      entry.to === "/" ? `${cleanOrigin}/` : `${cleanOrigin}${entry.to}`;

    const changefreq = entry.changefreq ?? "monthly";
    const priority = entry.priority ?? "0.7";

    return `  <url>\n    <loc>${loc}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
