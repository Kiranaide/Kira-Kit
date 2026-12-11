import type { ComponentProps as ReactComponentProps } from "react";
import * as React from "react";
import { cn } from "cn";
import { routeLoadingViteCode } from "@/components/docs/segmented-installation-data";
import { RouteLoadingInstallationCard } from "@/components/docs/segmented-installation-guide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  createRouteLoading,
  RouteLoadingOverlay,
  RouteLoadingScreen,
  RouteLoadingStatus,
  type RouteLoadingAnnouncement,
  type RouteLoadingController,
  type RouteLoadingPhase,
} from "@/components/ui/route-loading";
import type { BootScreenVariant } from "@/lib/vite-boot-screen";
import {
  APIReference,
  Changelog,
  ComponentPage,
  DemoTabs,
  DemoWrapper,
  FeatureGrid,
  KeyboardShortcuts,
  PageHeader,
  UsageBlock,
} from "@/components/docs";

interface TimingScenario {
  id: string;
  durationMs: number;
  label: string;
  routeTitle: string;
  routeSummary: string;
  expectation: string;
}

interface TimingMetrics {
  startedAt: number | null;
  revealedAt: number | null;
  committedAt: number | null;
  hiddenAt: number | null;
  targetMs: number | null;
}

const emptyMetrics: TimingMetrics = {
  startedAt: null,
  revealedAt: null,
  committedAt: null,
  hiddenAt: null,
  targetMs: null,
};

const timingScenarios: TimingScenario[] = [
  {
    id: "fast",
    durationMs: 500,
    label: "500 ms (fast)",
    routeTitle: "Overview",
    routeSummary: "Committed under the 3000 ms delay without showing status.",
    expectation: "Stays idle for the entire navigation (0 ms visible).",
  },
  {
    id: "boundary",
    durationMs: 3050,
    label: "3050 ms (boundary)",
    routeTitle: "Billing",
    routeSummary:
      "Committed 50 ms after reveal. Dim ends immediately while status settles.",
    expectation:
      "Enters loading at 3000 ms, drops dim at 3050 ms, settles until ~3250 ms (~250 ms visible).",
  },
  {
    id: "long",
    durationMs: 4500,
    label: "4500 ms (long)",
    routeTitle: "Audit Log",
    routeSummary:
      "Visible for 1500 ms before commit, so finish skips settling and returns to idle.",
    expectation:
      "Enters loading at 3000 ms, returns directly to idle at 4500 ms — and still announces ready.",
  },
];

function phaseBadgeVariant(
  phase: RouteLoadingPhase,
): "default" | "secondary" | "outline" {
  if (phase === "loading") return "default";

  if (phase === "settling") return "secondary";

  return "outline";
}

function formatDuration(start: number | null, end: number | null): string {
  if (start === null || end === null) return "0 ms";

  return `${Math.max(0, Math.round(end - start))} ms`;
}

function TimingMetricsGrid({ metrics }: { metrics: TimingMetrics }) {
  const revealedAfter =
    metrics.revealedAt === null
      ? "Not shown"
      : formatDuration(metrics.startedAt, metrics.revealedAt);

  const dimDuration =
    metrics.revealedAt === null
      ? "0 ms"
      : formatDuration(metrics.revealedAt, metrics.committedAt);

  const totalVisible =
    metrics.revealedAt === null
      ? "0 ms"
      : formatDuration(metrics.revealedAt, metrics.hiddenAt);

  return (
    <dl className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
      <div className="space-y-1">
        <dt className="text-muted-foreground">Status revealed</dt>
        <dd className="font-mono font-medium tabular-nums text-foreground">
          {revealedAfter}
        </dd>
      </div>
      <div className="space-y-1">
        <dt className="text-muted-foreground">Dim / busy time</dt>
        <dd className="font-mono font-medium tabular-nums text-foreground">
          {dimDuration}
        </dd>
      </div>
      <div className="space-y-1">
        <dt className="text-muted-foreground">Total visible</dt>
        <dd className="font-mono font-medium tabular-nums text-foreground">
          {totalVisible}
        </dd>
      </div>
    </dl>
  );
}

interface TimingRouteCardProps {
  phase: RouteLoadingPhase;
  announcement: RouteLoadingAnnouncement;
  title: string;
  summary: string;
  activeId: string | null;
  targetMs: number | null;
}

function TimingRouteCard({
  phase,
  announcement,
  title,
  summary,
  activeId,
  targetMs,
}: TimingRouteCardProps) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-card">
      <div
        aria-busy={phase === "loading"}
        inert={phase === "loading"}
        className={cn(
          "min-h-36 space-y-2 p-5 transition-opacity duration-150 motion-reduce:transition-none",
          phase === "loading" && "opacity-50",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <Badge variant={phaseBadgeVariant(phase)}>{phase}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{summary}</p>
        <p className="text-xs text-muted-foreground">
          {activeId === null
            ? "Idle. Route commit is never delayed for settling."
            : `Navigating (${targetMs ?? 0} ms simulated load)...`}
        </p>
        <p className="font-mono text-xs text-muted-foreground">
          {`Announced: ${announcement === null ? "silent" : announcement}`}
        </p>
      </div>
      <RouteLoadingOverlay phase={phase} position="contained" />
      <RouteLoadingStatus
        phase={phase}
        announcement={announcement}
        position="contained"
      />
    </div>
  );
}

/** Both snapshots a surface reads: the visual phase and what it announces. */
function useLoadingSnapshot(controller: RouteLoadingController) {
  const phase = React.useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );

  const announcement = React.useSyncExternalStore(
    controller.subscribe,
    controller.getAnnouncement,
    () => null,
  );

  return { phase, announcement };
}

function useTimingSimulation() {
  const [controller] = React.useState(() =>
    createRouteLoading({ delayMs: 3000, minimumVisibleMs: 250 }),
  );

  const { phase, announcement } = useLoadingSnapshot(controller);

  const [route, setRoute] = React.useState({
    title: "Dashboard",
    summary: "Pick a simulated load duration below to watch each threshold.",
  });

  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [metrics, setMetrics] = React.useState<TimingMetrics>(emptyMetrics);
  const navTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    const unsubscribe = controller.subscribe(() => {
      const next = controller.getSnapshot();
      const timestamp = performance.now();

      if (next === "loading") {
        setMetrics((current) => ({ ...current, revealedAt: timestamp }));
      } else if (next === "idle") {
        setMetrics((current) =>
          current.revealedAt === null
            ? current
            : { ...current, hiddenAt: timestamp },
        );
      }
    });

    return () => {
      unsubscribe();

      if (navTimerRef.current !== null) {
        globalThis.clearTimeout(navTimerRef.current);
      }

      controller.cancel();
    };
  }, [controller]);

  const runScenario = (scenario: TimingScenario) => {
    if (navTimerRef.current !== null) {
      globalThis.clearTimeout(navTimerRef.current);
    }

    setActiveId(scenario.id);
    setMetrics({
      startedAt: performance.now(),
      revealedAt: null,
      committedAt: null,
      hiddenAt: null,
      targetMs: scenario.durationMs,
    });
    // Keep the handle: it belongs to this navigation, so a later start()
    // supersedes it instead of the two fighting over one pill.
    const cycle = controller.start();

    navTimerRef.current = globalThis.setTimeout(() => {
      navTimerRef.current = null;
      const committedAt = performance.now();
      setRoute({ title: scenario.routeTitle, summary: scenario.routeSummary });
      setActiveId(null);
      setMetrics((current) => ({ ...current, committedAt }));
      cycle.finish();
    }, scenario.durationMs);
  };

  const cancelRun = () => {
    if (navTimerRef.current !== null) {
      globalThis.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }

    setActiveId(null);
    controller.cancel();
  };

  return {
    phase,
    announcement,
    route,
    activeId,
    metrics,
    runScenario,
    cancelRun,
  };
}

function TimingThresholdsDemo() {
  const {
    phase,
    announcement,
    route,
    activeId,
    metrics,
    runScenario,
    cancelRun,
  } = useTimingSimulation();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {timingScenarios.map((scenario) => (
          <Button
            key={scenario.id}
            size="sm"
            variant={activeId === scenario.id ? "default" : "outline"}
            onClick={() => runScenario(scenario)}
          >
            {scenario.label}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={cancelRun}>
          Cancel
        </Button>
      </div>
      <TimingRouteCard
        phase={phase}
        announcement={announcement}
        title={route.title}
        summary={route.summary}
        activeId={activeId}
        targetMs={metrics.targetMs}
      />
      <TimingMetricsGrid metrics={metrics} />
    </div>
  );
}

interface LogEntry {
  id: number;
  text: string;
}

function TransitionLogCard({ logs }: { logs: LogEntry[] }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        Transition log
      </p>
      {logs.length === 0 ? (
        <p className="font-mono text-xs text-muted-foreground">
          No events yet.
        </p>
      ) : (
        <ul className="space-y-1 font-mono text-xs text-foreground">
          {logs.map((entry) => (
            <li key={entry.id}>{entry.text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CancelReplaceStage({
  phase,
  target,
}: {
  phase: RouteLoadingPhase;
  target: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-card">
      <div
        aria-busy={phase === "loading"}
        inert={phase === "loading"}
        className={cn(
          "min-h-32 space-y-2 p-5 transition-opacity duration-150 motion-reduce:transition-none",
          phase === "loading" && "opacity-50",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-foreground">
            Active target: {target}
          </span>
          <Badge variant={phaseBadgeVariant(phase)}>{phase}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Configured with delayMs 1200 and minimumVisibleMs 600 so you can click
          Replace, Cancel, or Finish twice mid-flight.
        </p>
      </div>
      <RouteLoadingStatus
        phase={phase}
        position="contained"
        label={`Loading ${target}`}
        settlingLabel={`${target} ready`}
      />
    </div>
  );
}

function CancelReplaceDemo() {
  const [controller] = React.useState(() =>
    createRouteLoading({ delayMs: 1200, minimumVisibleMs: 600 }),
  );

  const phase = React.useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );

  const [target, setTarget] = React.useState("Route A");
  const [logs, setLogs] = React.useState<LogEntry[]>([]);
  const nextIdRef = React.useRef(1);

  const appendLog = React.useCallback((text: string) => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setLogs((current) => [{ id, text }, ...current].slice(0, 5));
  }, []);

  React.useEffect(() => {
    const unsubscribe = controller.subscribe(() => {
      appendLog(`phase -> ${controller.getSnapshot()}`);
    });

    return () => {
      unsubscribe();
      controller.cancel();
    };
  }, [controller, appendLog]);

  const startRoute = (name: string) => {
    setTarget(name);
    appendLog(`start(${name}) resets prior timer and phase`);
    controller.start();
  };

  const finishRoute = () => {
    appendLog(`finish() while phase=${controller.getSnapshot()}`);
    controller.finish();
  };

  const cancelRoute = () => {
    appendLog("cancel() clears timer and phase immediately");
    controller.cancel();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => startRoute("Route A")}>
          Start Route A
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => startRoute("Route B")}
        >
          Replace with Route B
        </Button>
        <Button size="sm" variant="secondary" onClick={finishRoute}>
          Finish (idempotent)
        </Button>
        <Button size="sm" variant="ghost" onClick={cancelRoute}>
          Cancel
        </Button>
      </div>
      <CancelReplaceStage phase={phase} target={target} />
      <TransitionLogCard logs={logs} />
    </div>
  );
}

const phaseOrder: RouteLoadingPhase[] = ["idle", "loading", "settling"];

function analyticsAnnouncement(phase: RouteLoadingPhase): string {
  if (phase === "loading") return "Loading analytics";

  if (phase === "settling") return "Analytics ready";

  return "";
}

function StatusOverlayDemo() {
  const [phase, setPhase] = React.useState<RouteLoadingPhase>("loading");
  const [clicks, setClicks] = React.useState(0);
  const [customContent, setCustomContent] = React.useState(false);
  const liveAnnouncement = analyticsAnnouncement(phase);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {phaseOrder.map((value) => (
          <Button
            key={value}
            size="sm"
            variant={phase === value ? "default" : "outline"}
            onClick={() => setPhase(value)}
          >
            {value}
          </Button>
        ))}
        <Button
          size="sm"
          variant={customContent ? "secondary" : "ghost"}
          onClick={() => setCustomContent((current) => !current)}
        >
          {customContent ? "Using custom children" : "Use default pill"}
        </Button>
      </div>

      <div className="relative overflow-hidden rounded-lg border border-border bg-card">
        <div className="min-h-36 space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-foreground">
              Interactive route content
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setClicks((count) => count + 1)}
            >
              Underlying button ({clicks})
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            RouteLoadingStatus adds no dim scrim and uses pointer-events-none so
            clicks pass straight through to the route underneath.
          </p>
        </div>

        <RouteLoadingStatus
          phase={phase}
          position="contained"
          label="Loading analytics"
          settlingLabel="Analytics ready"
        >
          {customContent ? (
            <span className="text-xs font-medium text-popover-foreground">
              {phase === "settling"
                ? "Analytics synced"
                : "Fetching analytics chunk..."}
            </span>
          ) : undefined}
        </RouteLoadingStatus>
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
        <span className="font-medium text-muted-foreground">
          Persistent polite live region text:{" "}
        </span>
        <span className="font-mono text-foreground">
          {liveAnnouncement.length > 0 ? `"${liveAnnouncement}"` : '"" (empty)'}
        </span>
      </div>
    </div>
  );
}

const bootVariants: BootScreenVariant[] = ["branded", "minimal", "editorial"];

type BootStage = "booting" | "exiting" | "mounted";

function ColdBootVisual({
  variant,
  stage,
}: {
  variant: BootScreenVariant;
  stage: BootStage;
}) {
  if (stage === "mounted") {
    return (
      <div className="space-y-2 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Framework mounted
          </h3>
          <Badge variant="secondary">Ready</Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Once Vite&apos;s mount observer detects children inside{" "}
          <code className="font-mono text-foreground">#root</code>,{" "}
          <code className="font-mono text-foreground">#app</code>, or{" "}
          <code className="font-mono text-foreground">#svelte</code>, the boot
          screen fades out and removes itself from the DOM.
        </p>
      </div>
    );
  }

  return (
    <RouteLoadingScreen
      phase="loading"
      position="contained"
      backdrop="solid"
      variant={variant}
      title="Kira Kit"
      subtitle="Loading component registry…"
      announce={false}
      className={
        stage === "exiting" ? "opacity-0 motion-safe:animate-none!" : undefined
      }
    />
  );
}

function ColdBootDemo() {
  const [variant, setVariant] = React.useState<BootScreenVariant>("branded");
  const [stage, setStage] = React.useState<BootStage>("booting");
  const timersRef = React.useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = React.useCallback(() => {
    for (const id of timersRef.current) {
      globalThis.clearTimeout(id);
    }

    timersRef.current = [];
  }, []);

  React.useEffect(() => clearTimers, [clearTimers]);

  const replayBoot = () => {
    clearTimers();
    setStage("booting");
    const exitId = globalThis.setTimeout(() => setStage("exiting"), 1300);
    const doneId = globalThis.setTimeout(() => setStage("mounted"), 1520);
    timersRef.current = [exitId, doneId];
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {bootVariants.map((value) => (
          <Button
            key={value}
            size="sm"
            variant={variant === value ? "default" : "outline"}
            onClick={() => {
              clearTimers();
              setVariant(value);
              setStage("booting");
            }}
          >
            {value}
          </Button>
        ))}
        <Button size="sm" variant="secondary" onClick={replayBoot}>
          Replay cold boot
        </Button>
      </div>

      <div className="relative min-h-44 overflow-hidden rounded-lg border border-border bg-card">
        <ColdBootVisual variant={variant} stage={stage} />
      </div>
    </div>
  );
}

type StatusVariant = "screen" | "pill" | "bar" | "minimal";

const statusVariants: StatusVariant[] = ["screen", "pill", "bar", "minimal"];

function StatusVariantsPreviewCard({
  phase,
  variant,
  showProgress,
  showElapsed,
  blur,
}: {
  phase: RouteLoadingPhase;
  variant: StatusVariant;
  showProgress: boolean;
  showElapsed: boolean;
  blur: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-card">
      <div
        aria-busy={phase === "loading"}
        className={cn(
          "min-h-48 space-y-2 p-5 transition-opacity duration-150 motion-reduce:transition-none",
          phase === "loading" && "opacity-60",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Workspace Billing
          </h3>
          <Badge variant={phaseBadgeVariant(phase)}>{phase}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Compare the unified RouteLoadingScreen (boot screen style) against
          compact pill, bar, and minimal status surfaces.
        </p>
      </div>
      {variant === "screen" ? (
        <RouteLoadingScreen
          phase={phase}
          position="contained"
          mark="K"
          title="Kira Kit"
          subtitle="Loading invoices…"
          settlingSubtitle="Invoices ready"
        />
      ) : (
        <>
          <RouteLoadingOverlay phase={phase} position="contained" blur={blur} />
          <RouteLoadingStatus
            phase={phase}
            variant={variant}
            position="contained"
            showProgress={showProgress}
            showElapsed={showElapsed}
            label="Loading invoices"
            settlingLabel="Invoices ready"
          />
        </>
      )}
    </div>
  );
}

function StatusVariantsDemo() {
  const [variant, setVariant] = React.useState<StatusVariant>("screen");
  const [phase, setPhase] = React.useState<RouteLoadingPhase>("loading");
  const [showProgress, setShowProgress] = React.useState(true);
  const [showElapsed, setShowElapsed] = React.useState(true);
  const [blur, setBlur] = React.useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {statusVariants.map((value) => (
          <Button
            key={value}
            size="sm"
            variant={variant === value ? "default" : "outline"}
            onClick={() => setVariant(value)}
          >
            {value}
          </Button>
        ))}
        {phaseOrder.map((value) => (
          <Button
            key={value}
            size="sm"
            variant={phase === value ? "secondary" : "ghost"}
            onClick={() => setPhase(value)}
          >
            {value}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={showProgress ? "secondary" : "outline"}
          onClick={() => setShowProgress((current) => !current)}
        >
          {showProgress ? "Progress: on" : "Progress: off"}
        </Button>
        <Button
          size="sm"
          variant={showElapsed ? "secondary" : "outline"}
          onClick={() => setShowElapsed((current) => !current)}
        >
          {showElapsed ? "Elapsed: on" : "Elapsed: off"}
        </Button>
        <Button
          size="sm"
          variant={blur ? "secondary" : "outline"}
          onClick={() => setBlur((current) => !current)}
        >
          {blur ? "Overlay blur: on" : "Overlay blur: off"}
        </Button>
      </div>

      <StatusVariantsPreviewCard
        phase={phase}
        variant={variant}
        showProgress={showProgress}
        showElapsed={showElapsed}
        blur={blur}
      />
    </div>
  );
}

function StressDemo() {
  const [phase, setPhase] = React.useState<RouteLoadingPhase>("loading");
  const [mode, setMode] = React.useState<"long" | "empty">("long");

  const label =
    mode === "long"
      ? "Loading_Enterprise_Analytics_Workspace_Configuration_Report_2026_Final"
      : "";

  const settlingLabel =
    mode === "long"
      ? "Enterprise_Analytics_Workspace_Configuration_Report_2026_Ready"
      : "";

  return (
    <div className="max-w-xs space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={mode === "long" ? "default" : "outline"}
          onClick={() => setMode("long")}
        >
          Long label
        </Button>
        <Button
          size="sm"
          variant={mode === "empty" ? "default" : "outline"}
          onClick={() => setMode("empty")}
        >
          Empty label
        </Button>
        <Button size="sm" variant="outline" disabled>
          Disabled nav
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {phaseOrder.map((value) => (
          <Button
            key={value}
            size="sm"
            variant={phase === value ? "secondary" : "ghost"}
            onClick={() => setPhase(value)}
          >
            {value}
          </Button>
        ))}
      </div>

      <div className="relative overflow-hidden rounded-lg border border-border bg-card">
        <div
          aria-busy={phase === "loading"}
          className={cn(
            "min-h-32 space-y-1 p-4 transition-opacity duration-150 motion-reduce:transition-none",
            phase === "loading" && "opacity-50",
          )}
        >
          <p className="text-sm font-medium text-foreground">
            Narrow container (max-w-xs)
          </p>
          <p className="text-xs text-muted-foreground">
            Long unbroken labels truncate cleanly inside the floating pill and
            empty labels render an icon-only badge.
          </p>
        </div>
        <RouteLoadingStatus
          phase={phase}
          position="contained"
          label={label}
          settlingLabel={settlingLabel}
        />
      </div>
    </div>
  );
}

export default function RouteLoadingPage() {
  return (
    <ComponentPage>
      <PageHeader
        title="Route Loading"
        description="Framework-agnostic Vite cold-boot plugin plus unified RouteNavigationShell, bindNavigationLifecycle router seam, delayed loading controller, passive scrim overlay, and status indicator for slow navigations."
        version="v1.4.2"
      />

      <FeatureGrid
        features={routeLoadingFeatures}
        description="Unified cold-boot and page-to-page loading with zero-FOUC theme matching, composite-only motion, and accessible announcements."
      />

      <DemoTabs defaultValue="cold-boot" tabs={routeLoadingDemoTabs} />

      <RouteLoadingInstallationCard />

      <KeyboardShortcuts
        shortcuts={routeLoadingShortcuts}
        description="RouteLoadingStatus is passive and non-focusable so keyboard navigation and pointer targets remain uninterrupted."
      />

      <UsageBlock
        code={usageCode}
        title="Usage"
        description="Drive createRouteLoading from any router lifecycle and mount RouteLoadingStatus outside the busy main region."
        notes={[
          {
            label: "Never hold route commit",
            body: "Call finish() as soon as the new route commits. Dimming and aria-busy end immediately while RouteLoadingStatus finishes any remaining minimumVisibleMs in the settling phase.",
          },
          {
            label: "Skip native View Transitions",
            body: "In your router adapter, return false from View Transition checks while controller.getSnapshot() is loading or settling so slow loads never double-animate.",
          },
          {
            label: "Live region placement",
            body: "Mount RouteLoadingStatus as a sibling outside <main aria-busy={phase === 'loading'}> so assistive tech receives polite status updates without waiting for the busy region.",
          },
        ]}
      />

      <APIReference
        sections={routeLoadingAPISections}
        description="Types, controller methods, component props, and exported variants."
      />

      <Changelog
        entries={routeLoadingChangelogEntries}
        title="Changelog"
        description="Version history for Route Loading."
      />
    </ComponentPage>
  );
}

const timingDemoCode = `import * as React from "react"
import { cn } from "cn"
import {
  createRouteLoading,
  RouteLoadingStatus,
} from "@/components/ui/route-loading"

const routeLoading = createRouteLoading({
  delayMs: 3000,
  minimumVisibleMs: 250,
})

export function TimingExample() {
  const phase = React.useSyncExternalStore(
    routeLoading.subscribe,
    routeLoading.getSnapshot,
    routeLoading.getSnapshot,
  )

  return (
    <div className="relative">
      <section
        aria-busy={phase === "loading"}
        className={cn(
          "transition-opacity duration-150 motion-reduce:transition-none",
          phase === "loading" && "opacity-50",
        )}
      >
        {/* Previous route stays interactive; new route commits immediately on finish(). */}
      </section>
      <RouteLoadingStatus phase={phase} position="contained" />
    </div>
  )
}`;

const cancelReplaceCode = `import { createRouteLoading } from "@/components/ui/route-loading"

const controller = createRouteLoading({
  delayMs: 1200,
  minimumVisibleMs: 600,
})

const cycle = controller.start() // Opens a cycle; any older handle goes inert
controller.start()               // A newer navigation owns the surface now
cycle.finish()                   // No-op: superseded, so it cannot end the new one
controller.finish()              // Ends this one; settles if under minimum
controller.finish()              // Idempotent while settling or idle
controller.cancel()              // Clears timers, copy, and phase immediately`;

const variantsDemoCode = `import {
  RouteLoadingScreen,
  RouteLoadingOverlay,
  RouteLoadingStatus,
} from "@/components/ui/route-loading"

// Unified boot-screen style for slow page-to-page loads:
<RouteLoadingScreen
  phase={phase}
  mark="K"
  title="Kira Kit"
  subtitle="Loading invoices…"
  settlingSubtitle="Invoices ready"
/>

// Or compact corner status + passive scrim:
<RouteLoadingOverlay phase={phase} position="contained" />
<RouteLoadingStatus
  phase={phase}
  variant="pill"
  position="contained"
  showProgress
  showElapsed
  label="Loading invoices"
  settlingLabel="Invoices ready"
/>`;

const statusOverlayCode = `import { RouteLoadingStatus } from "@/components/ui/route-loading"

// Mount outside the aria-busy main region so the persistent polite live region
// announces loading and settling changes cleanly.
<RouteLoadingStatus
  phase={phase}
  position="contained"
  label="Loading analytics"
  settlingLabel="Analytics ready"
/>`;

const stressCode = `import { RouteLoadingStatus } from "@/components/ui/route-loading"

<div className="relative max-w-xs overflow-hidden rounded-lg border border-border">
  <div aria-busy={phase === "loading"} className="min-h-32 p-4">
    Narrow container
  </div>
  <RouteLoadingStatus
    phase={phase}
    position="contained"
    label="Loading_Enterprise_Analytics_Workspace_Configuration_Report_2026_Final"
    settlingLabel="Enterprise_Analytics_Workspace_Configuration_Report_2026_Ready"
  />
</div>`;

const usageCode = `import * as React from "react"
import { cn } from "cn"
import {
  createRouteLoading,
  RouteLoadingStatus,
} from "@/components/ui/route-loading"

export const routeLoading = createRouteLoading({
  delayMs: 3000,
  minimumVisibleMs: 250,
})

export function Layout({ children }: { children: React.ReactNode }) {
  const phase = React.useSyncExternalStore(
    routeLoading.subscribe,
    routeLoading.getSnapshot,
    routeLoading.getSnapshot,
  )
  // Announcements outlive the visual: a long load returns to idle without a
  // settling pass, and its completion still has to be spoken.
  const announcement = React.useSyncExternalStore(
    routeLoading.subscribe,
    routeLoading.getAnnouncement,
    () => null,
  )

  return (
    <>
      <main
        aria-busy={phase === "loading"}
        inert={phase === "loading"}
        className={cn(
          "transition-opacity duration-150 motion-reduce:transition-none",
          phase === "loading" && "opacity-50",
        )}
      >
        {children}
      </main>
      <RouteLoadingStatus phase={phase} announcement={announcement} />
    </>
  )
}`;

const routeLoadingFeatures = [
  {
    title: "Vite-native cold boot (all frameworks)",
    description:
      "kiraBootScreen() injects the theme bootstrap, orbital emblem, hairline progress, and mount observer via Vite transformIndexHtml — zero index.html edits across React, Vue, Svelte, Solid, and TanStack Start.",
  },
  {
    title: "Silent fast navigations & no commit hold",
    description:
      "Loads under 3000 ms stay invisible; slower loads reveal RouteLoadingOverlay + RouteLoadingStatus and settle smoothly for 250 ms without ever blocking route commit.",
  },
  {
    title: "Composable variants & elapsed telemetry",
    description:
      "Switch between pill, bar, and minimal status surfaces with optional composite-only progress hairline, tabular-nums elapsed counter, and passive scrim blur.",
  },
  {
    title: "Persistent polite live region & reduced motion",
    description:
      "An sr-only polite live region stays mounted outside aria-busy content, switches to ready copy during settling, and respects prefers-reduced-motion everywhere.",
  },
] satisfies ReactComponentProps<typeof FeatureGrid>["features"];

const routeLoadingDemoTabs = [
  {
    value: "cold-boot",
    label: "Cold boot (Vite)",
    group: "Cold Boot",
    demo: (
      <DemoWrapper
        title="Framework-agnostic Vite cold-boot screen"
        description="Preview branded, minimal, and editorial boot presets and replay the mount handoff. Injected in vite.config.ts with zero index.html edits."
        code={routeLoadingViteCode}
        language="ts"
      >
        <ColdBootDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "variants",
    label: "Status variants",
    group: "Between Pages",
    demo: (
      <DemoWrapper
        title="Status variants, progress hairline & scrim overlay"
        description="Compare pill, bar, and minimal surfaces, toggle the bottom shimmer hairline, elapsed counter, and passive RouteLoadingOverlay."
        code={variantsDemoCode}
      >
        <StatusVariantsDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "timing",
    label: "Timing thresholds",
    group: "Between Pages",
    demo: (
      <DemoWrapper
        title="500 ms, 3050 ms, and 4500 ms thresholds"
        description="Run all three timing bands against the default 3000 ms delay and 250 ms minimum visible window."
        code={timingDemoCode}
      >
        <TimingThresholdsDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "status-states",
    label: "Status overlay & a11y",
    group: "Between Pages",
    demo: (
      <DemoWrapper
        title="Passive status overlay and live region"
        description="Inspect loading vs settling copy, composable children, and non-intercepting pointer behavior."
        code={statusOverlayCode}
      >
        <StatusOverlayDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "cancel-replace",
    label: "Cancel & replacement",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Cancellation, replacement, and duplicate finish"
        description="Calling start() resets older timers and settling state, cancel() clears immediately, and duplicate finish() calls are idempotent."
        code={cancelReplaceCode}
      >
        <CancelReplaceDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "stress",
    label: "Stress Cases",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Stress Cases"
        description="Long unbroken labels, empty labels, and disabled controls inside a max-w-xs container."
        code={stressCode}
      >
        <StressDemo />
      </DemoWrapper>
    ),
  },
] satisfies ReactComponentProps<typeof DemoTabs>["tabs"];

const routeLoadingShortcuts = [
  {
    keys: "Tab / Shift + Tab",
    description:
      "Focus moves through route content uninterrupted. RouteLoadingStatus renders no focusable elements and sets pointer-events-none.",
  },
  {
    keys: "Screen Reader (aria-live)",
    description:
      "A persistent polite output region announces label while loading and settlingLabel on readiness — including a long load that returns straight to idle without a settling pass.",
  },
  {
    keys: "Reduced Motion",
    description:
      "prefers-reduced-motion: reduce stops spinner rotation and flattens opacity transitions while keeping the static arc visible.",
  },
] satisfies ReactComponentProps<typeof KeyboardShortcuts>["shortcuts"];

const routeLoadingAPISections = [
  {
    title: "kiraBootScreen (Vite Plugin)",
    props: [
      {
        prop: "mark",
        type: "string",
        default: '"K"',
        description:
          "Monogram text rendered inside the boot emblem when logoSvg is omitted.",
      },
      {
        prop: "logoSvg",
        type: "string",
        default: "-",
        description:
          "Optional trusted inline SVG markup rendered inside the boot emblem instead of mark.",
      },
      {
        prop: "title",
        type: "string",
        default: '"Loading"',
        description: "Primary brand or status title shown beneath the emblem.",
      },
      {
        prop: "subtitle",
        type: "string",
        default: '""',
        description: "Optional secondary helper text rendered below title.",
      },
      {
        prop: "variant",
        type: '"branded" | "minimal" | "editorial"',
        default: '"branded"',
        description:
          "Visual presentation preset: orbital emblem + track, spinner-only minimal, or editorial typography.",
      },
      {
        prop: "mountSelector",
        type: "string",
        default: '"#root, #app, #svelte"',
        description:
          "CSS selector(s) observed for framework mount so the plugin works across React, Vue, Svelte, Solid, and TanStack Start without editing index.html.",
      },
      {
        prop: "themeStorageKey",
        type: "string | null",
        default: '"kira-theme"',
        description:
          "localStorage key read before first paint for light/dark matching. Pass null to follow OS preference only.",
      },
      {
        prop: "colorPreferences",
        type: "readonly BootScreenColorPreference[]",
        default: "[]",
        description:
          "Maps saved preset values to light and dark palettes. Later preferences override earlier ones so the boot screen can match runtime palette overrides.",
      },
      {
        prop: "autoDismiss",
        type: "boolean",
        default: "true",
        description:
          "Automatically fades out and removes the boot screen once mountSelector receives children. Set false to call dismissBootScreen() manually.",
      },
      {
        prop: "exitDurationMs",
        type: "number",
        default: "200",
        description:
          "Composite-only opacity and scale exit duration in milliseconds (flattens to instant under prefers-reduced-motion).",
      },
      {
        prop: "safetyTimeoutMs",
        type: "number",
        default: "12000",
        description:
          "Fallback timeout so a failed entry bundle never leaves the user behind a permanent overlay.",
      },
    ],
  },
  {
    title: "createRouteLoading",
    props: [
      {
        prop: "options.delayMs",
        type: "number",
        default: "3000",
        description:
          "Milliseconds to wait after start() before entering the loading phase. Non-finite values fall back to 3000 and negative values clamp to 0.",
      },
      {
        prop: "options.minimumVisibleMs",
        type: "number",
        default: "250",
        description:
          "Minimum milliseconds the status stays visible once revealed. If finish() runs earlier, the controller enters settling for the remaining duration.",
      },
      {
        prop: "options.onPhaseChange",
        type: "(phase: RouteLoadingPhase) => void",
        default: "-",
        description:
          'Optional observer invoked only on real transitions between idle, loading, and settling — never for announcement-only updates such as clearing "ready".',
      },
      {
        prop: "returns",
        type: "RouteLoadingController",
        default: "-",
        description:
          "Controller object exposing start(), finish(), cancel(), subscribe(listener), getSnapshot(), getAnnouncement(), and getElapsedMs().",
      },
    ],
  },
  {
    title: "RouteLoadingController",
    props: [
      {
        prop: "start()",
        type: "() => RouteLoadingCycle",
        default: "-",
        description:
          'Begins a navigation cycle and returns its handle. Calling it again while a cycle is active continues that cycle (the surface stays visible) and supersedes the previous handle; starting from idle clears a leftover "ready" announcement.',
      },
      {
        prop: "finish()",
        type: "() => void",
        default: "-",
        description:
          "Ends the active navigation immediately. Clears delay timers if still idle, transitions loading to settling for remaining minimumVisibleMs (or straight to idle if already met), announces ready, and is idempotent if called again.",
      },
      {
        prop: "cancel()",
        type: "() => void",
        default: "-",
        description:
          "Cancels pending timers, invalidates stale callbacks, clears the announcement so nothing claims the page is ready, and resets phase to idle immediately.",
      },
      {
        prop: "subscribe(listener)",
        type: "(listener: () => void) => () => void",
        default: "-",
        description:
          'Registers a listener for phase or announcement changes for React.useSyncExternalStore and returns an unsubscribe cleanup function. Clearing a leftover "ready" notifies even though the phase stays idle.',
      },
      {
        prop: "getSnapshot()",
        type: "() => RouteLoadingPhase",
        default: "-",
        description:
          'Returns the current phase ("idle" | "loading" | "settling") for React.useSyncExternalStore and router View Transition guards.',
      },
      {
        prop: "getAnnouncement()",
        type: "() => RouteLoadingAnnouncement",
        default: "-",
        description:
          'Returns what the live region should say ("loading" | "ready" | null). Tracked apart from phase so a revealed load still announces ready after returning to idle; notified through the same subscribe().',
      },
      {
        prop: "getElapsedMs()",
        type: "() => number",
        default: "-",
        description:
          "Milliseconds since the current cycle began, settling included; 0 when idle.",
      },
    ],
  },
  {
    title: "RouteLoadingCycle",
    props: [
      {
        prop: "finish()",
        type: "() => void",
        default: "-",
        description:
          "Completes this navigation. Inert once a newer start() or cancel() has superseded the handle, so a stale timer cannot end the current cycle.",
      },
      {
        prop: "cancel()",
        type: "() => void",
        default: "-",
        description:
          "Aborts this navigation without announcing ready. Inert once superseded.",
      },
    ],
  },
  {
    title: "RouteLoadingPhase",
    props: [
      {
        prop: "idle",
        type: '"idle"',
        default: "-",
        description:
          "No slow-load UI is shown. Includes fast loads still inside the delayMs grace window.",
      },
      {
        prop: "loading",
        type: '"loading"',
        default: "-",
        description:
          "Navigation exceeded delayMs. Apply opacity dimming and aria-busy on the previous route container and show RouteLoadingStatus.",
      },
      {
        prop: "settling",
        type: '"settling"',
        default: "-",
        description:
          "New route committed before minimumVisibleMs elapsed. Dim and aria-busy end immediately while RouteLoadingStatus finishes the remaining visible window with updated ready copy.",
      },
    ],
  },
  {
    title: "RouteLoadingStatus",
    props: [
      {
        prop: "phase",
        type: "RouteLoadingPhase",
        default: "-",
        description:
          "Current phase from createRouteLoading(). Keeps the polite live region mounted in idle and shows the passive overlay during loading and settling.",
      },
      {
        prop: "announcement",
        type: "RouteLoadingAnnouncement",
        default: "-",
        description:
          "From controller.getAnnouncement(). Lets the live region still say ready after a long load returns to idle; omit it to derive the copy from phase.",
      },
      {
        prop: "label",
        type: "string",
        default: '"Loading page"',
        description:
          "Loading copy for the pill and live region. Pass an empty string for an icon-only pill with the default announcement.",
      },
      {
        prop: "settlingLabel",
        type: "string",
        default: '"Page ready"',
        description:
          "Completion copy for the pill and live region. Pass an empty string to keep only the icon and default announcement.",
      },
      {
        prop: "variant",
        type: '"pill" | "bar" | "minimal"',
        default: '"pill"',
        description: "Surface style for the passive status indicator.",
      },
      {
        prop: "position",
        type: '"viewport" | "contained" | "inline"',
        default: '"viewport"',
        description:
          "Layout placement for the passive overlay. viewport fixes to bottom-right, contained positions inside a relative frame, inline flows normally.",
      },
      {
        prop: "showProgress",
        type: "boolean",
        default: 'variant !== "minimal"',
        description:
          "Renders a 2px composite-only shimmer hairline during loading that switches to success during settling.",
      },
      {
        prop: "showElapsed",
        type: "boolean",
        default: "false",
        description:
          "Displays a quiet tabular-nums elapsed seconds counter during long loads.",
      },
      {
        prop: "children",
        type: "React.ReactNode",
        default: "-",
        description:
          "Optional custom visual content rendered inside the status pill while keeping the persistent polite live region intact.",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description:
          "Additional classes merged onto the visual status pill element.",
      },
    ],
  },
  {
    title: "RouteLoadingScreen",
    props: [
      {
        prop: "phase",
        type: "RouteLoadingPhase",
        default: "-",
        description:
          "Active phase from createRouteLoading(). Mirrors kiraBootScreen() visuals during slow page-to-page loads and switches to a success ring during settling.",
      },
      {
        prop: "announcement",
        type: "RouteLoadingAnnouncement",
        default: "-",
        description:
          "From controller.getAnnouncement(). Lets the live region still say ready after a long load returns to idle; omit it to derive the copy from phase.",
      },
      {
        prop: "variant",
        type: '"branded" | "minimal" | "editorial"',
        default: '"branded"',
        description:
          "Visual preset matching kiraBootScreen() so cold boot and slow navigations share one identity.",
      },
      {
        prop: "position",
        type: '"viewport" | "contained"',
        default: '"viewport"',
        description:
          "Covers the full viewport (fixed) or a relative frame (absolute).",
      },
      {
        prop: "backdrop",
        type: '"translucent" | "solid"',
        default: '"translucent"',
        description:
          "Frosted translucent backdrop over the previous route or solid background fill.",
      },
      {
        prop: "mark / logo",
        type: "string / React.ReactNode",
        default: '"K"',
        description:
          "Brand monogram or custom React logo element rendered inside the orbital emblem.",
      },
      {
        prop: "title / subtitle / settlingSubtitle",
        type: "string",
        default: '"Loading" / "Loading page" / "Page ready"',
        description:
          "Heading and live-region status copy for loading and settling phases.",
      },
    ],
  },
  {
    title: "RouteLoadingOverlay",
    props: [
      {
        prop: "phase",
        type: "RouteLoadingPhase",
        default: "-",
        description:
          'Renders a passive pointer-events-none scrim only during the "loading" phase.',
      },
      {
        prop: "position",
        type: '"viewport" | "contained"',
        default: '"viewport"',
        description:
          "Covers either the full viewport (fixed) or a relative container (absolute).",
      },
      {
        prop: "blur",
        type: "boolean",
        default: "false",
        description:
          "Optionally adds a subtle backdrop blur over the dimmed previous route.",
      },
    ],
  },
  {
    title: "RouteNavigationShell",
    props: [
      {
        prop: "controller",
        type: "RouteLoadingController",
        default: "-",
        description:
          "Unified controller driving the 120ms top hairline, 3s slow-load screen, settling pill, inert subtree lock, focus restoration, and polite live announcements.",
      },
      {
        prop: "mark / title / variant",
        type: "string / string / BootScreenVariant",
        default: '"K" / "Loading" / "branded"',
        description:
          "Visual identity passed to RouteLoadingScreen so slow navigations mirror kiraBootScreen().",
      },
      {
        prop: "loadingLabel / settlingLabel",
        type: "string",
        default: '"Loading page…" / "Page ready"',
        description:
          "Visible subtitle and polite live-region copy for loading and completion announcements.",
      },
      {
        prop: "showProgress",
        type: "boolean",
        default: "true",
        description:
          "Renders the controller-driven 2px NavigationProgress bar during medium-length loads.",
      },
    ],
  },
  {
    title: "bindNavigationLifecycle & shouldRunRouteViewTransition",
    props: [
      {
        prop: "bindNavigationLifecycle(controller, binding)",
        type: "(RouteLoadingController, NavigationRouterBinding) => () => void",
        default: "-",
        description:
          "Zero-router-import adapter seam: filters out cold boot, hash-only jumps, superseded redirects, and unhealthy 404/error commits.",
      },
      {
        prop: "shouldRunRouteViewTransition(controller, ctx)",
        type: "(RouteLoadingController, { fromLocation?, pathChanged, reducedMotion? }) => boolean",
        default: "-",
        description:
          "Read-only predicate that gates native View Transitions while a slow-load surface is active or motion is reduced.",
      },
      {
        prop: "getProgressPhase() / progressDelayMs / progressFinishMs",
        type: "() => NavigationProgressPhase / number / number",
        default: "120ms / 320ms",
        description:
          "Unified hairline timeline snapshot and timing options on createRouteLoading().",
      },
    ],
  },
  {
    title: "routeLoadingStatusVariants",
    props: [
      {
        prop: "position",
        type: '"viewport" | "contained" | "inline"',
        default: '"viewport"',
        description:
          "Exported CVA helper for styling custom passive route loading surfaces.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof APIReference>["sections"];

const routeLoadingChangelogEntries = [
  {
    version: "1.4.2",
    date: "11 December 2026",
    changes: [
      {
        type: "fixed",
        title: "Immediate elapsed counter sync and idle finish guard",
        description:
          "Synced the elapsed seconds counter immediately when the status surface reveals instead of waiting for the first 500ms interval tick, and ignored duplicate finish() calls while idle so in-flight hairline completion animations are not cut short.",
      },
    ],
  },
  {
    version: "1.4.1",
    date: "03 December 2026",
    changes: [
      {
        type: "fixed",
        title: "Elapsed time and loading announcements",
        description:
          "The elapsed counter keeps running when the progress bar hands off to the loading screen. Empty labels hide visual copy and keep default announcements. A failed page import clears the loading status.",
      },
      {
        type: "fixed",
        title: "Boot screen dismissal",
        description:
          "Whitespace and placeholder comments no longer dismiss the boot screen. Next.js keeps its server-rendered boot markup through hydration. Omitted color preferences use the default palette.",
      },
    ],
  },
  {
    version: "1.4.0",
    date: "02 December 2026",
    changes: [
      {
        type: "added",
        title: "Unified RouteNavigationShell & bindNavigationLifecycle seam",
        description:
          "Added RouteNavigationShell, bindNavigationLifecycle, shouldRunRouteViewTransition, and unified 120ms hairline progress timing (getProgressPhase, progressDelayMs, progressFinishMs) on createRouteLoading().",
      },
      {
        type: "fixed",
        title: "Single-timeline hairline handoff & canonical theme bootstrap",
        description:
          "Eliminated cut-off finish animations between NavigationProgress and RouteLoadingScreen, removed dead settling props, and unified vite-boot-screen with @kira-kit/theme-bootstrap.",
      },
    ],
  },
  {
    version: "1.3.0",
    date: "01 December 2026",
    changes: [
      {
        type: "added",
        title: "Saved palettes on cold boot",
        description:
          "Pass colorPreferences to apply saved light and dark palettes before mount. Kira Kit uses this option for the saved preset, base color, and surface.",
      },
      {
        type: "fixed",
        title: "Theme matching in the cold-boot demo",
        description:
          "The demo uses RouteLoadingScreen and reads the same theme tokens as the kit.",
      },
    ],
  },
  {
    version: "1.2.0",
    date: "01 December 2026",
    changes: [
      {
        type: "added",
        title: "Navigation handles and completion announcements",
        description:
          "start() returns a RouteLoadingCycle whose finish() and cancel() apply only to that cycle. Use getAnnouncement() with the announcement prop to announce readiness after every successful load that showed the screen.",
      },
      {
        type: "fixed",
        title: "Continuous loading and accurate outcomes",
        description:
          "Slow path and query changes show the screen, which stays visible through redirects and replacement navigations. Covered content is inert during loading. The committed page is interactive during settling. Errors and not-found pages clear the announcement. The elapsed counter reads from the controller clock.",
      },
    ],
  },
  {
    version: "1.1.0",
    date: "30 November 2026",
    changes: [
      {
        type: "added",
        title: "Framework-agnostic Vite cold-boot plugin & SSR helpers",
        description:
          "Added kiraBootScreen(), getBootScreenParts(), and dismissBootScreen() in src/lib/vite-boot-screen.ts so React, Vue, Svelte, Solid, TanStack Start, Next.js, and Astro apps get zero-FOUC cold-boot screens without editing index.html.",
      },
      {
        type: "added",
        title:
          "RouteLoadingScreen, RouteLoadingOverlay & enhanced RouteLoadingStatus",
        description:
          "Added unified RouteLoadingScreen (mirroring the boot screen during slow page-to-page loads), passive RouteLoadingOverlay scrim, pill/bar/minimal status variants, composite-only bottom progress hairline, optional elapsed seconds counter, settling checkmark entrance, and controller getElapsedMs() / onPhaseChange.",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "29 November 2026",
    changes: [
      {
        type: "added",
        title: "createRouteLoading timing controller",
        description:
          "Added router-agnostic idle, loading, and settling state machine with 3000 ms default delay, 250 ms minimum visible duration, idempotent finish(), immediate cancel(), and useSyncExternalStore compatibility.",
      },
      {
        type: "added",
        title: "RouteLoadingStatus passive overlay",
        description:
          "Added non-intercepting status pill with a persistent polite live region, distinct settling copy, reduced-motion-safe spinner, and viewport, contained, and inline position variants.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof Changelog>["entries"];
