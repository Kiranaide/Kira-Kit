export const moduleSegments = [
  "theme-provider",
  "tooltip",
  "sidebar",
  "toast",
  "route-transition",
  "route-loading",
  "full-stack",
] as const;

export type ModuleSegment = (typeof moduleSegments)[number];

export const routerAdapters = [
  "native",
  "tanstack",
  "nextjs",
  "react-router",
] as const;

export type RouterAdapter = (typeof routerAdapters)[number];

export const routeTransitionRouters = [
  "tanstack",
  "nextjs",
  "react-router",
] as const;

export type RouteTransitionRouter = (typeof routeTransitionRouters)[number];

export function formatAddCommand(items: readonly string[]): string {
  return `{runner} kira-kit add ${items.join(" ")}`;
}

export interface ModuleSegmentMeta {
  id: ModuleSegment;
  label: string;
  shortLabel: string;
  tagline: string;
  /** Registry items installed by this segment's command. */
  items: readonly string[];
  command: string;
  depsLabel: string;
  scope: string;
}

const SEGMENT_ITEMS: Record<ModuleSegment, readonly string[]> = {
  "theme-provider": ["theme-provider"],
  tooltip: ["tooltip"],
  sidebar: ["sidebar"],
  toast: ["toast"],
  "route-transition": ["route-transition", "view-transition"],
  "route-loading": ["route-loading"],
  "full-stack": [
    "theme-provider",
    "tooltip",
    "sidebar",
    "toast",
    "use-optimistic-commit",
    "route-transition",
    "route-loading",
  ],
};

export const TOAST_OPTIMISTIC_EXTRA_ITEMS = ["use-optimistic-commit"] as const;

export const toastOptimisticAddCommand = formatAddCommand(
  TOAST_OPTIMISTIC_EXTRA_ITEMS,
);

export const moduleMeta: Record<ModuleSegment, ModuleSegmentMeta> = {
  "theme-provider": {
    id: "theme-provider",
    label: "Theme Provider",
    shortLabel: "Theme",
    tagline:
      "SSR-safe light, dark, and system theme context with live OS tracking, controlled cookie support, pre-paint bootstrap script, and ThemeToggle.",
    items: SEGMENT_ITEMS["theme-provider"],
    command: formatAddCommand(SEGMENT_ITEMS["theme-provider"]),
    depsLabel: "1 UI dep · button",
    scope: "App root",
  },
  tooltip: {
    id: "tooltip",
    label: "Tooltip Provider",
    shortLabel: "Tooltip",
    tagline:
      "Root Base UI Tooltip.Provider that coordinates delay grouping, 400ms skip windows, keyboard shortcut keycaps, and shared toolbar tooltips across the app.",
    items: SEGMENT_ITEMS.tooltip,
    command: formatAddCommand(SEGMENT_ITEMS.tooltip),
    depsLabel: "Base UI Tooltip · 0 UI deps",
    scope: "App root",
  },
  sidebar: {
    id: "sidebar",
    label: "Sidebar",
    shortLabel: "Sidebar",
    tagline:
      "Responsive navigation shell with collapsible icon rail, mobile Base UI drawer, keyboard shortcut, and a router-agnostic adapter seam.",
    items: SEGMENT_ITEMS.sidebar,
    command: formatAddCommand(SEGMENT_ITEMS.sidebar),
    depsLabel: "Zero router lock-in",
    scope: "App shell",
  },
  toast: {
    id: "toast",
    label: "Toast",
    shortLabel: "Toast",
    tagline:
      "Base UI stacked and trigger-anchored notifications with swipe-to-dismiss, promise tracking, and optional optimistic-commit error wiring.",
    items: SEGMENT_ITEMS.toast,
    command: formatAddCommand(SEGMENT_ITEMS.toast),
    depsLabel: "Base UI Toast · 0 Sonner",
    scope: "App root",
  },
  "route-transition": {
    id: "route-transition",
    label: "Route Transition",
    shortLabel: "Routes",
    tagline:
      "Composite-only route entrances, a 120ms-debounced 2px navigation progress bar, and a reduced-motion-aware View Transitions helper.",
    items: SEGMENT_ITEMS["route-transition"],
    command: formatAddCommand(SEGMENT_ITEMS["route-transition"]),
    depsLabel: "Zero router lock-in",
    scope: "App shell",
  },
  "route-loading": {
    id: "route-loading",
    label: "Route Loading",
    shortLabel: "Loading",
    tagline:
      "Framework-agnostic Vite cold-boot plugin plus unified RouteNavigationShell, router adapter seam, progress hairline, and polite status announcements.",
    items: SEGMENT_ITEMS["route-loading"],
    command: formatAddCommand(SEGMENT_ITEMS["route-loading"]),
    depsLabel: "Vite plugin + UI · 0 router lock-in",
    scope: "Vite + App shell",
  },
  "full-stack": {
    id: "full-stack",
    label: "Full Stack",
    shortLabel: "Stack",
    tagline:
      "Compose theme, tooltips, toast, optimistic feedback, sidebar, route transitions, and slow-navigation feedback in one app shell.",
    items: SEGMENT_ITEMS["full-stack"],
    command: formatAddCommand(SEGMENT_ITEMS["full-stack"]),
    depsLabel: "Complete shell",
    scope: "Root + Shell",
  },
};

export const themeProviderRootCode = `import { ThemeProvider } from "@/components/ui/theme-provider";

export function Root({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      // Defaults to "system" (tracks prefers-color-scheme live)
      defaultTheme="system"
      // Set storageKey={null} with value={cookieTheme} + onThemeChange for SSR cookies
      storageKey="kira-theme"
    >
      {children}
    </ThemeProvider>
  );
}`;

export const themeProviderUsageCode = `import { ThemeToggle, useTheme } from "@/components/ui/theme-provider";

export function HeaderActions() {
  const { theme, preference, setTheme } = useTheme();

  return (
    <div className="flex items-center gap-2">
      {/* Compact icon-only toggle or full-width sidebar button (showLabel={true}) */}
      <ThemeToggle showLabel={false} />
      <button type="button" onClick={() => setTheme("system")}>
        {preference} ({theme})
      </button>
    </div>
  );
}`;

export const themeFoucScriptCode = `import { getThemeBootstrapScript } from "@/components/ui/theme-provider";

// Render inside <head> in SSR frameworks (TanStack Start, Next.js, Remix):
<script
  dangerouslySetInnerHTML={{
    __html: getThemeBootstrapScript({
      // Pass initialTheme={cookieTheme} and storageKey={null} for cookie-backed SSR
      defaultTheme: "system",
      storageKey: "kira-theme",
    }),
  }}
/>`;

export const themeChecklist = [
  {
    title: "Decoupled from Sidebar",
    description:
      "Mount ThemeProvider at the root route so auth, landing, and marketing pages without a sidebar still receive theming.",
  },
  {
    title: "Sandboxed storage safe",
    description:
      "localStorage reads and writes are wrapped in try/catch so embedded iframes or strict privacy modes never throw.",
  },
  {
    title: "Tailwind dark variant ready",
    description:
      "Applies .light or .dark directly to document.documentElement, matching Kira Kit's CSS token cascade.",
  },
] as const;

export const tooltipProviderRootCode = `import { TooltipProvider } from "@/components/ui/tooltip";

export function Root({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider
      // Shared defaults for every Tooltip, SimpleTooltip, and SharedTooltip below
      delay={500}
      closeDelay={200}
      timeout={400}
    >
      {children}
    </TooltipProvider>
  );
}`;

export const tooltipProviderUsageCode = `import {
  SharedTooltip,
  SharedTooltipTrigger,
  SimpleTooltip,
  createTooltipHandle,
  type SharedTooltipPayload,
} from "@/components/ui/tooltip";

// 1. Everyday trigger — inherits provider delay grouping automatically
<SimpleTooltip content="Save changes" shortcut={["⌘", "S"]}>
  <button type="button" className="rounded-md border border-border px-3 py-1.5 text-sm">
    Save
  </button>
</SimpleTooltip>;

// 2. Shared toolbar popup — one instance glides across buttons
const toolbarTip = createTooltipHandle<SharedTooltipPayload>();

export function FormattingToolbar() {
  return (
    <div role="toolbar" aria-label="Formatting" className="flex gap-1">
      <SharedTooltipTrigger
        handle={toolbarTip}
        label="Bold"
        shortcut={["⌘", "B"]}
        aria-keyshortcuts="Meta+B"
        render={<button type="button" className="inline-flex size-9 items-center justify-center rounded-md hover:bg-accent" />}
      >
        <BoldIcon aria-hidden />
      </SharedTooltipTrigger>
      <SharedTooltip handle={toolbarTip} side="bottom" />
    </div>
  );
}`;

export const tooltipProviderChecklist = [
  {
    title: "Mount once at the app root",
    description:
      "TooltipProvider wraps Base UI's Tooltip.Provider so adjacent tooltips skip the initial open delay while moving within the 400ms timeout window.",
  },
  {
    title: "Shared by kit controls",
    description:
      "Accordion, Checkbox, Slider, Switch, Toggle, ToggleGroup, and DataTable rely on Tooltip for disabled-reason hints and icon labels.",
  },
  {
    title: "WCAG 2.2 AA & reduced motion",
    description:
      "Hoverable popups, Escape dismissal, focus triggers, and instant non-animated transitions under prefers-reduced-motion work out of the box.",
  },
] as const;

export const routerAdapterMeta: Record<
  RouterAdapter,
  { label: string; summary: string; code: string }
> = {
  native: {
    label: "Native <a>",
    summary:
      "Zero router setup required. SidebarItem renders a native <a href={to}> and matches window.location.pathname automatically.",
    code: `import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div className="flex h-screen overflow-hidden">
        <Sidebar>
          <SidebarHeader />
          <SidebarContent>
            <SidebarGroup label="Workspace">
              <SidebarItem to="/overview">Overview</SidebarItem>
              <SidebarItem to="/settings">Settings</SidebarItem>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>
        <main className="flex-1 overflow-y-auto">
          <SidebarTrigger className="md:hidden" />
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}`,
  },
  tanstack: {
    label: "TanStack Router",
    summary:
      "Bind TanStack Router's Link and useMatchRoute once at your layout shell — Sidebar itself stays 100% router-agnostic.",
    code: `import { Link, useMatchRoute } from "@tanstack/react-router";
import {
  SidebarProvider,
  SidebarRouterProvider,
  type SidebarLinkProps,
  type SidebarRouterAdapter,
} from "@/components/ui/sidebar";

function TanStackLink({ to, disabled, ...props }: SidebarLinkProps) {
  return <Link {...props} to={to} disabled={disabled} />;
}

function useTanStackActive(to: string) {
  const matchRoute = useMatchRoute();

  return Boolean(matchRoute({ to, fuzzy: false }));
}

const adapter: SidebarRouterAdapter = {
  Link: TanStackLink,
  useIsActive: useTanStackActive,
};

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarRouterProvider adapter={adapter}>
      <SidebarProvider>{children}</SidebarProvider>
    </SidebarRouterProvider>
  );
}`,
  },
  nextjs: {
    label: "Next.js App Router",
    summary:
      "Adapt next/link and usePathname() inside a client shell component for instant App Router prefetching and active highlighting.",
    code: `"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SidebarProvider,
  SidebarRouterProvider,
  type SidebarLinkProps,
  type SidebarRouterAdapter,
} from "@/components/ui/sidebar";

function NextLink({ to, disabled, ...props }: SidebarLinkProps) {
  if (disabled) return <span {...props} aria-disabled="true" />;

  return <Link {...props} href={to} />;
}

function useNextActive(to: string) {
  const pathname = usePathname();

  return pathname === to;
}

const adapter: SidebarRouterAdapter = {
  Link: NextLink,
  useIsActive: useNextActive,
};

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarRouterProvider adapter={adapter}>
      <SidebarProvider>{children}</SidebarProvider>
    </SidebarRouterProvider>
  );
}`,
  },
  "react-router": {
    label: "React Router",
    summary:
      "Connect react-router's Link and useMatch() so SidebarItem preserves SPA navigation and exact route matching.",
    code: `import { Link, useMatch } from "react-router";
import {
  SidebarProvider,
  SidebarRouterProvider,
  type SidebarLinkProps,
  type SidebarRouterAdapter,
} from "@/components/ui/sidebar";

function ReactRouterLink({ to, disabled, ...props }: SidebarLinkProps) {
  if (disabled) return <span {...props} aria-disabled="true" />;

  return <Link {...props} to={to} />;
}

function useReactRouterActive(to: string) {
  return Boolean(useMatch({ path: to, end: true }));
}

const adapter: SidebarRouterAdapter = {
  Link: ReactRouterLink,
  useIsActive: useReactRouterActive,
};

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarRouterProvider adapter={adapter}>
      <SidebarProvider>{children}</SidebarProvider>
    </SidebarRouterProvider>
  );
}`,
  },
};

export const sidebarChecklist = [
  {
    title: "Mobile drawer built in",
    description:
      "Below md, SidebarTrigger opens an accessible Base UI drawer with focus management and Escape dismissal.",
  },
  {
    title: "Zero router dependency in source",
    description:
      "Switching routers only touches your adapter — no edits inside src/components/ui/sidebar.tsx.",
  },
  {
    title: "Scoped badge export",
    description:
      "Navigation count pills export sidebarBadgeVariants so they never collide with Badge's badgeVariants.",
  },
] as const;

export const toastRootCode = `import { KiraToastProvider } from "@/components/ui/toast";

export function Root({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Mount once at root: renders both the stacked viewport and anchored toaster */}
      <KiraToastProvider />
      {children}
    </>
  );
}`;

export const toastOptimisticCode = `import { KiraToastProvider, toast } from "@/components/ui/toast";
import { OptimisticFeedbackProvider } from "@/hooks/use-optimistic-commit";

export function Root({ children }: { children: React.ReactNode }) {
  return (
    <OptimisticFeedbackProvider
      onError={({ title, description }) => {
        toast.error(title, description ? { description } : undefined);
      }}
    >
      <KiraToastProvider />
      {children}
    </OptimisticFeedbackProvider>
  );
}`;

export const toastUsageCode = `import { toast } from "@/components/ui/toast";

// Imperative calls from anywhere — event handlers, mutations, or utilities
toast.success("Changes saved", { description: "Synced across all sessions." });
toast.error("Couldn't save", { description: "Check your connection and retry." });

// Track an async task with automatic loading -> success/error transitions
toast.promise(saveDraft(), {
  loading: "Saving draft…",
  success: "Draft published",
  error: "Failed to publish draft",
});

// Anchor a toast directly beside the triggering button
toast.info("Copied link", { position: { anchor: buttonEl, side: "top" } });`;

export const toastChecklist = [
  {
    title: "Stacked & anchored viewports",
    description:
      "KiraToastProvider mounts both the bottom-right stacked deck and the anchored positioner automatically.",
  },
  {
    title: "Decoupled optimistic rollback",
    description:
      "Wiring OptimisticFeedbackProvider once connects KiraButton, CheckboxCard, Switch, Toggle, and ToggleGroup error rollbacks to toast.error.",
  },
  {
    title: "Reduced-motion & pause aware",
    description:
      "Hovering or focusing pauses the countdown bar; prefers-reduced-motion disables motion and progress animation.",
  },
] as const;

export const routeTransitionRouterMeta: Record<
  RouteTransitionRouter,
  { label: string; summary: string; code: string }
> = {
  tanstack: {
    label: "TanStack Router",
    summary:
      "Key RouteTransition by pathname (ignoring search/hash filter updates), pair with native View Transitions when supported, and bind NavigationProgress to router isLoading.",
    code: `import { Outlet, useRouterState } from "@tanstack/react-router";
import {
  NavigationProgress,
  RouteTransition,
} from "@/components/ui/route-transition";
import { supportsViewTransitionTypes } from "@/lib/view-transition";

export function RouteOutlet() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const isLoading = useRouterState({ select: (state) => state.isLoading });

  return (
    <>
      <NavigationProgress active={isLoading} />
      <RouteTransition
        transitionKey={pathname}
        variant={supportsViewTransitionTypes() ? "none" : "fade"}
      >
        <Outlet />
      </RouteTransition>
    </>
  );
}`,
  },
  nextjs: {
    label: "Next.js App Router",
    summary:
      "Wrap route children in a client layout shell keyed by usePathname() so route segment swaps animate cleanly while keeping server components intact.",
    code: `"use client";

import { usePathname } from "next/navigation";
import {
  NavigationProgress,
  RouteTransition,
} from "@/components/ui/route-transition";

export function RouteOutlet({
  children,
  isPending = false,
}: {
  children: React.ReactNode;
  isPending?: boolean;
}) {
  const pathname = usePathname();

  return (
    <>
      <NavigationProgress active={isPending} />
      <RouteTransition transitionKey={pathname} variant="fade">
        {children}
      </RouteTransition>
    </>
  );
}`,
  },
  "react-router": {
    label: "React Router",
    summary:
      "Bind useLocation().pathname to RouteTransition and useNavigation().state to NavigationProgress so slow loaders surface the 2px top bar automatically.",
    code: `import { Outlet, useLocation, useNavigation } from "react-router";
import {
  NavigationProgress,
  RouteTransition,
} from "@/components/ui/route-transition";

export function RouteOutlet() {
  const { pathname } = useLocation();
  const navigation = useNavigation();

  return (
    <>
      <NavigationProgress active={navigation.state === "loading"} />
      <RouteTransition transitionKey={pathname} variant="fade">
        <Outlet />
      </RouteTransition>
    </>
  );
}`,
  },
};

export const routeTransitionViewTransitionCode = `import { startViewTransition } from "@/lib/view-transition";

// Crossfade in-page layout swaps (e.g. grid <-> list) where supported.
// Falls back to an instant state update under prefers-reduced-motion or older browsers.
function handleToggleView() {
  startViewTransition(() => {
    setView((current) => (current === "grid" ? "list" : "grid"));
  });
}`;

export const routeTransitionChecklist = [
  {
    title: "Never double-animate",
    description:
      "When enabling native View Transitions in your router, pass variant={supportsViewTransitionTypes() ? 'none' : 'fade'} so browsers never blink twice.",
  },
  {
    title: "120ms anti-flash grace period",
    description:
      "NavigationProgress stays invisible during fast preloaded transitions and only mounts when a navigation outlives 120ms.",
  },
  {
    title: "Reduced-motion & composite-only",
    description:
      "All entrance variants animate opacity/transform only, settle within 250ms, and disable automatically under prefers-reduced-motion.",
  },
] as const;

export const fullStackCode = `import { ThemeProvider, ThemeToggle } from "@/components/ui/theme-provider";
import { KiraToastProvider, toast } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { OptimisticFeedbackProvider } from "@/hooks/use-optimistic-commit";
import {
  RouteNavigationShell,
  type RouteLoadingController,
} from "@/components/ui/route-loading";
import { RouteTransition } from "@/components/ui/route-transition";
import { supportsViewTransitionTypes } from "@/lib/view-transition";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarItem,
  SidebarProvider,
  SidebarRouterProvider,
} from "@/components/ui/sidebar";

export function RootProviders({
  routeLoading,
  children,
}: {
  routeLoading: RouteLoadingController;
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <OptimisticFeedbackProvider
        onError={({ title, description }) => {
          toast.error(title, description ? { description } : undefined);
        }}
      >
        <TooltipProvider>
          <KiraToastProvider />
          <RouteNavigationShell controller={routeLoading} mark="K" title="My App">
            {children}
          </RouteNavigationShell>
        </TooltipProvider>
      </OptimisticFeedbackProvider>
    </ThemeProvider>
  );
}

export function AppShell({
  pathname,
  children,
}: {
  pathname: string;
  children: React.ReactNode;
}) {
  return (
    <SidebarRouterProvider adapter={yourRouterAdapter}>
      <SidebarProvider>
        <div className="flex h-dvh overflow-hidden">
          <Sidebar>
            <SidebarHeader />
            <SidebarContent>
              <SidebarItem to="/overview">Overview</SidebarItem>
            </SidebarContent>
            <SidebarFooter>
              <ThemeToggle />
            </SidebarFooter>
          </Sidebar>
          <main className="flex-1 overflow-y-auto">
            <RouteTransition
              transitionKey={pathname}
              variant={supportsViewTransitionTypes() ? "none" : "fade"}
            >
              {children}
            </RouteTransition>
          </main>
        </div>
      </SidebarProvider>
    </SidebarRouterProvider>
  );
}`;

export const providerStackLayers = [
  {
    name: "ThemeProvider",
    layer: "Root · Outer",
    role: "Owns .light / .dark class on <html> and persists kira-theme.",
  },
  {
    name: "OptimisticFeedbackProvider",
    layer: "Root · Feedback Seam",
    role: "Routes rejected optimistic commits from controls to toast.error.",
  },
  {
    name: "TooltipProvider",
    layer: "Root · Delay Group",
    role: "Coordinates shared open/close delays and 400ms skip windows across all tooltips.",
  },
  {
    name: "KiraToastProvider",
    layer: "Root · Portals",
    role: "Mounts Base UI stacked and anchored toast viewports once.",
  },
  {
    name: "SidebarRouterProvider",
    layer: "Shell · Adapter",
    role: "Optional router seam for TanStack, Next.js, or React Router links.",
  },
  {
    name: "SidebarProvider",
    layer: "Shell · Layout",
    role: "Manages desktop collapse state, mobile drawer, and keyboard toggle.",
  },
  {
    name: "RouteTransition + NavigationProgress",
    layer: "Shell · Outlet",
    role: "Animates pathname changes inside <main> and shows a 2px progress bar on loads over 120ms.",
  },
  {
    name: "RouteLoadingStatus",
    layer: "Shell · Feedback",
    role: "Shows a polite loading status after three seconds and leaves sidebar links clickable.",
  },
] as const;

export const routeLoadingStartShellCode = `// src/routes/__root.tsx
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useRouter,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  RouteNavigationShell,
  type RouteLoadingController,
} from "@/components/ui/route-loading";
import { buildThemeBootstrapScript } from "@/lib/theme-bootstrap";

export const Route = createRootRouteWithContext<{ routeLoading: RouteLoadingController }>()({
  component: RootContent,
  shellComponent: RootDocument,
});

function RootContent() {
  const router = useRouter();
  const isShell = router.isShell();

  if (isShell) {
    return (
      <div role="status" className="grid min-h-dvh place-items-center bg-background text-foreground">
        <div className="grid justify-items-center gap-4">
          <span aria-hidden="true" className="grid size-10 place-items-center rounded-lg bg-primary font-bold text-primary-foreground">
            K
          </span>
          <span>Loading Kira Kit</span>
        </div>
      </div>
    );
  }

  return (
    <RouteNavigationShell controller={router.options.context.routeLoading} mark="K" title="Kira Kit">
      <Outlet />
    </RouteNavigationShell>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: buildThemeBootstrapScript() }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}`;

export const routeLoadingTanStackCode = `// src/router.tsx
import { createRouter } from "@tanstack/react-router";
import {
  bindNavigationLifecycle,
  createRouteLoading,
  shouldRunRouteViewTransition,
} from "@/components/ui/route-loading";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const routeLoading = createRouteLoading();
  const router = createRouter({
    routeTree,
    context: { routeLoading },
    defaultViewTransition:
      typeof CSS !== "undefined" &&
      CSS.supports("selector(:active-view-transition-type(route-change))") && {
        types: ({ fromLocation, pathChanged }) =>
          shouldRunRouteViewTransition(routeLoading, {
            fromLocation,
            pathChanged,
            reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          })
            ? ["route-change"]
            : false,
      },
  });

  bindNavigationLifecycle(routeLoading, {
    onBeforeNavigate: (listener) =>
      router.subscribe("onBeforeLoad", ({ fromLocation, toLocation }) => {
        listener({
          from: fromLocation
            ? {
                pathname: fromLocation.pathname,
                searchStr: fromLocation.searchStr,
              }
            : null,
          to: {
            pathname: toLocation.pathname,
            searchStr: toLocation.searchStr,
          },
        });
      }),
    onNavigateSettled: (listener) =>
      router.subscribe("onResolved", ({ toLocation }) => {
        const state = router.state;
        const superseded =
          state.isLoading || toLocation.href !== state.location.href;
        const unhealthy = state.matches.some(
          (match) =>
            match.status === "error" ||
            match.status === "notFound" ||
            match._notFound === true,
        );

        listener({ superseded, unhealthy });
      }),
  });

  return router;
}`;

export const bootScreenFrameworks = [
  "react",
  "vue",
  "svelte",
  "solid",
  "tanstack-start",
  "nextjs",
  "astro",
] as const;

export type BootScreenFramework = (typeof bootScreenFrameworks)[number];

export const routeLoadingViteCode = `// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { kiraBootScreen } from "./src/lib/vite-boot-screen.ts";

export default defineConfig({
  plugins: [
    kiraBootScreen({
      mark: "K",
      title: "Kira Kit",
      subtitle: "Loading workspace…",
      variant: "branded",
      mountSelector: "#root",
      themeStorageKey: "kira-theme",
      // Set colorPreferences when your app saves additional palette choices.
    }),
    react(),
  ],
});`;

export const bootScreenFrameworkMeta: Record<
  BootScreenFramework,
  { label: string; summary: string; code: string }
> = {
  react: {
    label: "React",
    summary:
      "Injects the theme script, boot markup, and mount observer at build/dev time via Vite — zero edits to index.html. Auto-dismisses when #root mounts.",
    code: routeLoadingViteCode,
  },
  vue: {
    label: "Vue 3",
    summary:
      "Works identically with @vitejs/plugin-vue. Point mountSelector at #app (or leave the default '#root, #app, #svelte') for automatic dismissal on mount.",
    code: `// vite.config.ts
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { kiraBootScreen } from "./src/lib/vite-boot-screen.ts";

export default defineConfig({
  plugins: [
    kiraBootScreen({
      mark: "V",
      title: "Acme Studio",
      subtitle: "Preparing workspace…",
      variant: "branded",
      mountSelector: "#app",
    }),
    vue(),
  ],
});`,
  },
  svelte: {
    label: "Svelte",
    summary:
      "Supports Svelte + Vite SPAs with zero HTML boilerplate. Dismisses smoothly once #app receives its first rendered child.",
    code: `// vite.config.ts
import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { kiraBootScreen } from "./src/lib/vite-boot-screen.ts";

export default defineConfig({
  plugins: [
    kiraBootScreen({
      mark: "S",
      title: "Acme App",
      variant: "editorial",
      mountSelector: "#app",
    }),
    svelte(),
  ],
});`,
  },
  solid: {
    label: "SolidJS",
    summary:
      "Pairs with vite-plugin-solid. For async auth or initial data hydration, set autoDismiss: false and call dismissBootScreen() once ready.",
    code: `// vite.config.ts
import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import { kiraBootScreen } from "./src/lib/vite-boot-screen.ts";

export default defineConfig({
  plugins: [
    kiraBootScreen({
      mark: "S",
      title: "Solid Workspace",
      variant: "minimal",
      mountSelector: "#root",
      // Optional: set autoDismiss: false and call dismissBootScreen() after auth
      autoDismiss: true,
    }),
    solid(),
  ],
});`,
  },
  "tanstack-start": {
    label: "TanStack Start",
    summary:
      "Add kiraBootScreen() to Vite for SPA/client shells, or pair with Start's root shellComponent when prerendering SSR documents.",
    code: `// vite.config.ts
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { kiraBootScreen } from "./src/lib/vite-boot-screen.ts";

export default defineConfig({
  plugins: [
    kiraBootScreen({
      mark: "K",
      title: "Kira Kit",
      subtitle: "Starting app…",
      variant: "branded",
      mountSelector: "#root",
    }),
    tanstackStart(),
  ],
});`,
  },
  nextjs: {
    label: "Next.js",
    summary:
      "For Next.js App Router (no Vite index.html), call getBootScreenParts() in app/layout.tsx to inject the exact same zero-FOUC theme script, styles, and mount observer.",
    code: `// app/layout.tsx
import { getBootScreenParts } from "@/lib/vite-boot-screen";

const boot = getBootScreenParts({
  mark: "K",
  title: "Kira Kit",
  subtitle: "Loading workspace…",
  variant: "branded",
  mountSelector: "#app-root",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot.themeScript }} />
        <style dangerouslySetInnerHTML={{ __html: boot.styles }} />
      </head>
      <body>
        <div
          id="kira-boot"
          data-kira-boot={boot.variant}
          role="status"
          aria-live="polite"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: boot.markup }}
        />
        <div id="app-root">{children}</div>
        <script dangerouslySetInnerHTML={{ __html: boot.dismissScript }} />
      </body>
    </html>
  );
}`,
  },
  astro: {
    label: "Astro",
    summary:
      "Works via Vite plugin in astro.config.mjs for SPA islands or getBootScreenParts() directly inside your Astro layout shell.",
    code: `// astro.config.mjs
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import { kiraBootScreen } from "./src/lib/vite-boot-screen.ts";

export default defineConfig({
  integrations: [react()],
  vite: {
    plugins: [
      kiraBootScreen({
        mark: "K",
        title: "Kira Kit",
        variant: "branded",
        mountSelector: "#root, main",
      }),
    ],
  },
});`,
  },
};
