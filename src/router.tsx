import type { ComponentType } from "react";
import {
  createRouter,
  createRoute,
  createRootRoute,
  lazyRouteComponent,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { RootProviders } from "@/components/site/root-providers";
import {
  applyDocumentMeta,
  SITE_CATALOG,
} from "@/components/site/site-catalog-data";
import { routeLoading } from "@/components/route/route-pending";
import { RouteError } from "@/components/route/route-error";
import {
  bindNavigationLifecycle,
  shouldRunRouteViewTransition,
} from "@/components/ui/route-loading";
import { prefersReducedMotion } from "@/hooks/use-reduced-motion";
import { supportsViewTransitionTypes } from "@/lib/view-transition";

type PageModuleLoader = () => Promise<{ default: ComponentType }>;

const PAGE_LOADERS = import.meta.glob<{ default: ComponentType }>(
  "./pages/**/*.tsx",
);

function resolvePageLoader(pageFile: string): PageModuleLoader {
  const key = `./pages/${pageFile}.tsx`;
  const loader = PAGE_LOADERS[key];

  if (!loader) {
    throw new Error(`Missing page module for catalog entry: ${key}`);
  }

  return loader;
}

// Root route: providers only, so the landing page can own the full viewport.
const rootRoute = createRootRoute({
  component: RootProviders,
  errorComponent: (props: ErrorComponentProps) => <RouteError {...props} />,
});

// Marketing landing page (lazy loaded)
const landingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: lazyRouteComponent(resolvePageLoader("landing")),
});

// App shell: sidebar + scrolling content area for docs and component pages.
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "_app",
  component: lazyRouteComponent(
    () => import("@/components/site/app-layout"),
    "AppLayout",
  ),
});

const appChildRoutes = SITE_CATALOG.flatMap((entry) =>
  entry.to === "/"
    ? []
    : [
        createRoute({
          getParentRoute: () => appRoute,
          path: entry.to,
          component: lazyRouteComponent(resolvePageLoader(entry.pageFile)),
        }),
      ],
);

const routeTree = rootRoute.addChildren([
  landingRoute,
  appRoute.addChildren(appChildRoutes),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  scrollRestoration: true,
  scrollToTopSelectors: ["#app-main"],
  // Crossfade only real client navigations; never trigger on initial load, and
  // never over a revealed loading surface. Read-only: this predicate runs
  // before the commit, so finishing a cycle here would race the owner below.
  defaultViewTransition: supportsViewTransitionTypes() && {
    types: ({ fromLocation, pathChanged }) =>
      shouldRunRouteViewTransition(routeLoading, {
        fromLocation,
        pathChanged,
        reducedMotion: prefersReducedMotion(),
      })
        ? ["route-change"]
        : false,
  },
});

function hasUnhealthyMatch(
  matches: ReadonlyArray<{
    status?: string;
    _notFound?: boolean;
  }>,
): boolean {
  return matches.some(
    (match) =>
      match.status === "error" ||
      match.status === "notFound" ||
      match._notFound === true,
  );
}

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

      const unhealthy = hasUnhealthyMatch(state.matches);

      listener({ superseded, unhealthy });

      if (!superseded && typeof document !== "undefined") {
        applyDocumentMeta(document, toLocation.pathname, !unhealthy);
      }
    }),
});

// Type declaration for router
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
