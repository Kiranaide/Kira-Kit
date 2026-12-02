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
      routeLoading.getSnapshot() === "idle" &&
      Boolean(fromLocation) &&
      pathChanged &&
      !prefersReducedMotion()
        ? ["route-change"]
        : false,
  },
});

/**
 * The one route-loading lifecycle. A real location change opens a cycle; the
 * navigation that commits closes it — `finish` on success, `cancel` on
 * unhealthy matches, so a failure never announces "page ready".
 */
router.subscribe("onBeforeLoad", ({ fromLocation, toLocation }) => {
  // Cold boot has no prior resolved location and preloads never commit one, so
  // only a real location swap can open a cycle.
  if (!fromLocation) return;

  // Compare path and search rather than href: a hash-only jump is scroll work
  // that loads nothing, while a search-only change (`?audit=1`) still fetches.
  if (
    fromLocation.pathname === toLocation.pathname &&
    fromLocation.searchStr === toLocation.searchStr
  ) {
    return;
  }

  routeLoading.start();
});

router.subscribe("onResolved", ({ toLocation }) => {
  const state = router.state;

  // Superseded (newer load in flight, or redirected): the cycle belongs to
  // whichever navigation commits.
  if (state.isLoading || toLocation.href !== state.location.href) return;

  // A 404 is not a load success. `notFound` covers a thrown `notFound()`; the
  // `_notFound` match flag is how this version marks a global (unmatched) 404.
  const unhealthy = state.matches.some(
    (match) =>
      match.status === "error" ||
      match.status === "notFound" ||
      match._notFound === true,
  );

  if (typeof document !== "undefined") {
    applyDocumentMeta(document, toLocation.pathname, !unhealthy);
  }

  if (unhealthy) {
    routeLoading.cancel();

    return;
  }

  routeLoading.finish();
});

// Type declaration for router
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
