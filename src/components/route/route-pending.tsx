import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  createRouteLoading,
  RouteLoadingScreen,
  RouteLoadingStatus,
  type RouteLoadingAnnouncement,
  type RouteLoadingPhase,
} from "@/components/ui/route-loading";
import { NavigationProgress } from "@/components/ui/route-transition";

/**
 * The route-loading controller. `src/router.tsx` is its single lifecycle
 * owner (open on a real location change, close on the committed resolution);
 * here only reads it.
 */
export const routeLoading = createRouteLoading();

const LOADING_SUBTITLE = "Loading page…";
const SETTLING_SUBTITLE = "Page ready";

function useLastFocusedWithin(contentRef: React.RefObject<HTMLElement | null>) {
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const node = contentRef.current;

    if (node === null) return undefined;

    // Recorded on focusin because `inert` blurs the focused control before any
    // effect can read `document.activeElement` — the target has to be known in
    // advance to be restored.
    const record = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) {
        lastFocusedRef.current = event.target;
      }
    };

    node.addEventListener("focusin", record);

    return () => node.removeEventListener("focusin", record);
  }, [contentRef]);

  return lastFocusedRef;
}

export function RoutePending({ children }: { children: ReactNode }) {
  const phase = useSyncExternalStore<RouteLoadingPhase>(
    routeLoading.subscribe,
    routeLoading.getSnapshot,
    () => "idle",
  );

  // Announces through the controller, not the phase: a revealed load returns
  // to idle without a settling pass and still has to say the page is ready.
  const announcement = useSyncExternalStore<RouteLoadingAnnouncement>(
    routeLoading.subscribe,
    routeLoading.getAnnouncement,
    () => null,
  );

  const navigating = useRouterState({
    select: (state) => state.isLoading && state.resolvedLocation !== undefined,
  });

  const contentRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useLastFocusedWithin(contentRef);
  const busy = phase === "loading";

  // `inert` drops the route from the tab order and the a11y tree while it is
  // covered; focus returns to where the user was once the page is live again,
  // unless they have since moved it themselves.
  useEffect(() => {
    if (busy) return;

    const target = lastFocusedRef.current;
    lastFocusedRef.current = null;

    if (target === null || !target.isConnected) return;

    const current = document.activeElement;

    if (current !== null && current !== document.body) return;

    target.focus({ preventScroll: true });
  }, [busy, lastFocusedRef]);

  return (
    <>
      <div
        ref={contentRef}
        data-slot="route-content"
        aria-busy={busy || undefined}
        inert={busy}
      >
        {children}
      </div>
      {phase === "idle" && (
        <NavigationProgress
          active={navigating}
          className="motion-reduce:w-1/4 motion-reduce:animate-none motion-reduce:transition-none!"
        />
      )}
      {/*
        One page-level live region: it survives the visual swap from the
        full-screen loading surface to the settling pill, so a long load's
        completion is actually announced.
      */}
      <output aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement === "loading" ? LOADING_SUBTITLE : ""}
        {announcement === "ready" ? SETTLING_SUBTITLE : ""}
      </output>
      {busy && (
        <RouteLoadingScreen
          phase={phase}
          mark="K"
          title="Kira Kit"
          subtitle={LOADING_SUBTITLE}
          settlingSubtitle={SETTLING_SUBTITLE}
          announce={false}
        />
      )}
      {/* Settling means the page is committed and live: a pill, not a screen. */}
      {phase === "settling" && (
        <RouteLoadingStatus
          phase={phase}
          label={LOADING_SUBTITLE}
          settlingLabel={SETTLING_SUBTITLE}
          getElapsedMs={routeLoading.getElapsedMs}
          announce={false}
        />
      )}
    </>
  );
}
