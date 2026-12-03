import { describe, expect, it } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  bindNavigationLifecycle,
  createRouteLoading,
  RouteLoadingScreen,
  RouteLoadingStatus,
  shouldRunRouteViewTransition,
  type NavigationLocationLike,
} from "@/components/ui/route-loading";

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

describe("createRouteLoading unified timeline", () => {
  it("keeps fast navigations completely silent before progressDelayMs", async () => {
    const controller = createRouteLoading({
      progressDelayMs: 40,
      delayMs: 120,
      progressFinishMs: 30,
      minimumVisibleMs: 30,
    });

    controller.start();
    expect(controller.getSnapshot()).toBe("idle");
    expect(controller.getProgressPhase()).toBe("idle");

    await wait(10);
    controller.finish();

    expect(controller.getSnapshot()).toBe("idle");
    expect(controller.getProgressPhase()).toBe("idle");
    expect(controller.getAnnouncement()).toBeNull();
  });

  it("drives hairline loading and 320ms finish animation for medium loads", async () => {
    const controller = createRouteLoading({
      progressDelayMs: 15,
      delayMs: 120,
      progressFinishMs: 25,
      minimumVisibleMs: 20,
    });

    controller.start();
    await wait(30);

    expect(controller.getSnapshot()).toBe("idle");
    expect(controller.getProgressPhase()).toBe("loading");

    controller.finish();
    expect(controller.getProgressPhase()).toBe("finishing");

    await wait(40);
    expect(controller.getProgressPhase()).toBe("idle");
  });

  it("hands off hairline to slow-load screen at delayMs and settles cleanly", async () => {
    const controller = createRouteLoading({
      progressDelayMs: 10,
      delayMs: 35,
      progressFinishMs: 20,
      minimumVisibleMs: 30,
    });

    controller.start();
    await wait(50);

    expect(controller.getSnapshot()).toBe("loading");
    expect(controller.getProgressPhase()).toBe("idle");
    expect(controller.getAnnouncement()).toBe("loading");
    expect(controller.getElapsedMs()).toBeGreaterThanOrEqual(35);

    controller.finish();
    expect(controller.getSnapshot()).toBe("settling");
    expect(controller.getAnnouncement()).toBe("ready");
    expect(controller.getElapsedMs()).toBeGreaterThanOrEqual(35);

    await wait(45);
    expect(controller.getSnapshot()).toBe("idle");
    expect(controller.getAnnouncement()).toBe("ready");
    expect(controller.getElapsedMs()).toBe(0);
  });

  it("cancels silently on error/404 without announcing ready", async () => {
    const controller = createRouteLoading({
      progressDelayMs: 10,
      delayMs: 25,
    });

    controller.start();
    await wait(40);
    expect(controller.getSnapshot()).toBe("loading");

    controller.cancel();
    expect(controller.getSnapshot()).toBe("idle");
    expect(controller.getProgressPhase()).toBe("idle");
    expect(controller.getAnnouncement()).toBeNull();
  });
});

describe("RouteLoading empty label announcements", () => {
  it("announces loading and completion when the visible labels are empty", () => {
    const loading = renderToStaticMarkup(
      createElement(RouteLoadingStatus, { phase: "loading", label: "" }),
    );

    const settling = renderToStaticMarkup(
      createElement(RouteLoadingScreen, {
        phase: "settling",
        settlingSubtitle: "",
      }),
    );

    expect(loading).toContain(">Loading page</output>");
    expect(loading).not.toContain('data-slot="route-loading-label"');
    expect(settling).toContain(">Page ready</output>");
    expect(settling).not.toContain(">Page ready</p>");
  });
});

describe("bindNavigationLifecycle & view-transition guard", () => {
  it("ignores cold boot, hash-only jumps, and superseded resolves, and cancels unhealthy commits", async () => {
    const controller = createRouteLoading({
      progressDelayMs: 0,
      delayMs: 20,
      progressFinishMs: 0,
    });

    let beforeCb:
      | ((e: {
          from?: NavigationLocationLike | null;
          to: NavigationLocationLike;
        }) => void)
      | undefined;

    let settledCb:
      ((e: { superseded?: boolean; unhealthy?: boolean }) => void) | undefined;

    const unbind = bindNavigationLifecycle(controller, {
      onBeforeNavigate: (listener) => {
        beforeCb = listener;

        return () => {
          beforeCb = undefined;
        };
      },
      onNavigateSettled: (listener) => {
        settledCb = listener;

        return () => {
          settledCb = undefined;
        };
      },
    });

    // Cold boot: ignored.
    beforeCb?.({ from: null, to: { pathname: "/docs/cli" } });
    expect(controller.getProgressPhase()).toBe("idle");

    // Hash-only jump (same pathname + search): ignored.
    beforeCb?.({
      from: { pathname: "/docs/cli", searchStr: "" },
      to: { pathname: "/docs/cli", searchStr: "" },
    });
    expect(controller.getProgressPhase()).toBe("idle");

    // Real navigation: starts timeline.
    beforeCb?.({
      from: { pathname: "/docs/cli", searchStr: "" },
      to: { pathname: "/docs/theming", searchStr: "" },
    });
    expect(controller.getProgressPhase()).toBe("loading");

    // Superseded resolve: does not stop active cycle.
    settledCb?.({ superseded: true, unhealthy: false });
    expect(controller.getProgressPhase()).toBe("loading");

    // Unhealthy 404/error resolve: cancels silently.
    await wait(30);
    expect(controller.getSnapshot()).toBe("loading");
    expect(
      shouldRunRouteViewTransition(controller, {
        fromLocation: { pathname: "/docs/cli" },
        pathChanged: true,
        reducedMotion: false,
      }),
    ).toBe(false);

    settledCb?.({ superseded: false, unhealthy: true });
    expect(controller.getSnapshot()).toBe("idle");
    expect(controller.getAnnouncement()).toBeNull();
    expect(
      shouldRunRouteViewTransition(controller, {
        fromLocation: { pathname: "/docs/cli" },
        pathChanged: true,
        reducedMotion: false,
      }),
    ).toBe(true);
    expect(
      shouldRunRouteViewTransition(controller, {
        fromLocation: { pathname: "/docs/cli" },
        pathChanged: true,
        reducedMotion: true,
      }),
    ).toBe(false);

    unbind();
  });
});
