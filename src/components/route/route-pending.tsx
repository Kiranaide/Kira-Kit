import type { ReactNode } from "react";
import {
  createRouteLoading,
  RouteNavigationShell,
} from "@/components/ui/route-loading";

/**
 * The route-loading controller. `src/router.tsx` binds its router events via
 * `bindNavigationLifecycle(routeLoading, ...)`; here only renders the shell.
 */
export const routeLoading = createRouteLoading();

export function RoutePending({ children }: { children: ReactNode }) {
  return (
    <RouteNavigationShell
      controller={routeLoading}
      mark="K"
      title="Kira Kit"
      loadingLabel="Loading page…"
      settlingLabel="Page ready"
    >
      {children}
    </RouteNavigationShell>
  );
}
