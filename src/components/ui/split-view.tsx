"use client";

import * as React from "react";
import {
  omitComponentProps,
  resolveComponentDefaults,
  withOccurrenceKeys,
} from "@/lib/component-utils";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import { cva } from "class-variance-authority";
import { useDefaultLayout } from "react-resizable-panels";

import { Button } from "@/components/ui/button";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
  usePanelRef,
} from "@/components/ui/resizable";
import {
  createValidatedLayoutStorage,
  unsavedLayoutStorage,
} from "@/lib/layout-storage";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";

type Orientation = "horizontal" | "vertical";

type SplitPane = "split" | "sidebar" | "main";

const splitViewVariants = cva(
  "flex size-full min-h-0 min-w-0 flex-col overflow-hidden",
  {
    variants: { variant: { default: "", bordered: "rounded-lg border" } },
    defaultVariants: { variant: "default" },
  },
);

interface SplitViewProps extends Omit<
  React.ComponentProps<typeof ResizablePanelGroup>,
  "orientation" | "children" | "className"
> {
  orientation?: Orientation;
  variant?: "default" | "bordered";
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  mainMinSize?: number;
  collapsible?: boolean;
  collapsedSize?: number;
  defaultCollapsed?: boolean;
  sidebarContent: React.ReactNode;
  mainContent: React.ReactNode;
  showToggle?: boolean;
  showResizeControls?: boolean;
  sidebarLabel?: string;
  mainLabel?: string;
  onCollapsedChange?: (collapsed: boolean) => void;
  onSidebarSizeChange?: (percentage: number) => void;
  /** Presentation only; both pane contents remain mounted. */
  pane?: SplitPane;
  disabledReason?: string;
  className?: string;
}

interface SplitViewRef {
  toggleSidebar: () => void;
  expandSidebar: () => void;
  collapseSidebar: () => void;
  resizeSidebar: (percentage: number) => void;
  getSidebarSize: () => number | undefined;
}

interface SplitViewPreset {
  label: string;
  size: number;
}

interface KiraSplitViewProps extends Omit<SplitViewProps, "pane"> {
  responsive?: boolean;
  activePane?: "sidebar" | "main";
  defaultActivePane?: "sidebar" | "main";
  onActivePaneChange?: (pane: "sidebar" | "main") => void;
  presets?: SplitViewPreset[];
  loading?: boolean;
  empty?: boolean;
  error?: string;
  onRetry?: () => void;
}

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const SPLIT_VIEW_DEFAULTS = {
  orientation: "horizontal",
  variant: "default",
  defaultSize: 25,
  minSize: 10,
  maxSize: 75,
  mainMinSize: 10,
  collapsible: true,
  collapsedSize: 0,
  defaultCollapsed: false,
  showToggle: true,
  showResizeControls: true,
  sidebarLabel: "Sidebar",
  mainLabel: "Main content",
  pane: "split",
  disabled: false,
} as const;

const SPLIT_VIEW_OMIT_KEYS = [
  "orientation",
  "variant",
  "defaultSize",
  "minSize",
  "maxSize",
  "mainMinSize",
  "collapsible",
  "collapsedSize",
  "defaultCollapsed",
  "sidebarContent",
  "mainContent",
  "showToggle",
  "showResizeControls",
  "sidebarLabel",
  "mainLabel",
  "onCollapsedChange",
  "onSidebarSizeChange",
  "pane",
  "disabled",
  "disabledReason",
  "autoSaveId",
  "className",
] as const;

const KIRA_SPLIT_VIEW_DEFAULTS = {
  responsive: true,
  defaultActivePane: "sidebar",
  presets: [
    { label: "Narrow list", size: 25 },
    { label: "Balanced", size: 50 },
    { label: "Wide list", size: 65 },
  ],
  loading: false,
  empty: false,
  sidebarLabel: "Work queue",
  mainLabel: "Review details",
} as const;

const splitLayoutStorage = createValidatedLayoutStorage({ expectedPanels: 2 });

function percentage(value: number, fallback: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;
}

function calculateSplitViewSizes({
  mainMinSize,
  maxSize,
  minSize,
  collapsedSize,
  defaultSize,
}: {
  mainMinSize: number;
  maxSize: number;
  minSize: number;
  collapsedSize: number;
  defaultSize: number;
}) {
  const mainMinimum = Math.min(90, percentage(mainMinSize, 10));

  const maximum = Math.max(
    1,
    Math.min(percentage(maxSize, 75), 100 - mainMinimum),
  );

  const minimum = Math.max(1, Math.min(percentage(minSize, 10), maximum));

  const collapseSize = Math.min(percentage(collapsedSize, 0), minimum - 0.1);

  const initialSize = Math.max(
    minimum,
    Math.min(maximum, percentage(defaultSize, 25)),
  );

  return { mainMinimum, maximum, minimum, collapseSize, initialSize };
}

function isValidSplitViewLayout(
  layout: Record<string, number> | undefined,
  sidebarId: string,
  mainId: string,
) {
  return (
    layout &&
    Object.keys(layout).length === 2 &&
    Number.isFinite(layout[sidebarId]) &&
    Number.isFinite(layout[mainId])
  );
}

function getHiddenSplitPane(
  pane: SplitPane,
  sidebarHidden: boolean,
  sidebarContentRef: React.RefObject<HTMLDivElement | null>,
  mainContentRef: React.RefObject<HTMLDivElement | null>,
) {
  if (sidebarHidden) return sidebarContentRef.current;

  if (pane === "sidebar") return mainContentRef.current;

  return null;
}

function useSplitViewFocusManagement({
  pane,
  isCollapsed,
  focusedPaneRef,
  sidebarContentRef,
  mainContentRef,
}: {
  pane: SplitPane;
  isCollapsed: boolean;
  focusedPaneRef: React.RefObject<HTMLElement | null>;
  sidebarContentRef: React.RefObject<HTMLDivElement | null>;
  mainContentRef: React.RefObject<HTMLDivElement | null>;
}) {
  React.useLayoutEffect(() => {
    const focused = focusedPaneRef.current;
    const sidebarHidden = pane === "main" || (pane === "split" && isCollapsed);

    const hiddenPane = getHiddenSplitPane(
      pane,
      sidebarHidden,
      sidebarContentRef,
      mainContentRef,
    );

    if (!focused || !hiddenPane?.contains(focused)) return;

    // Browsers can reset activeElement to body when the focused pane becomes inert.
    if (
      document.activeElement !== focused &&
      document.activeElement !== document.body
    )
      return;

    const destination = sidebarHidden
      ? mainContentRef.current
      : sidebarContentRef.current;

    destination?.focus({ preventScroll: true });
  }, [pane, isCollapsed, focusedPaneRef, sidebarContentRef, mainContentRef]);
}

function focusSplitToggleIfContained(
  sidebarContentRef: React.RefObject<HTMLDivElement | null>,
  rootRef: React.RefObject<HTMLDivElement | null>,
) {
  if (!sidebarContentRef.current?.contains(document.activeElement)) return;

  const toggle = rootRef.current?.querySelector<HTMLElement>(
    '[data-slot="split-view-toggle"]',
  );

  (toggle ?? rootRef.current)?.focus();
}

function handleSplitSidebarResize({
  size,
  pane,
  collapsible,
  collapseSize,
  sidebarContentRef,
  rootRef,
  setIsCollapsed,
  isCollapsed,
  setLastExpandedSize,
  onCollapsedChange,
  onSidebarSizeChange,
}: {
  size: number;
  pane: SplitPane;
  collapsible: boolean;
  collapseSize: number;
  sidebarContentRef: React.RefObject<HTMLDivElement | null>;
  rootRef: React.RefObject<HTMLDivElement | null>;
  setIsCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  isCollapsed: boolean;
  setLastExpandedSize: React.Dispatch<React.SetStateAction<number>>;
  onCollapsedChange?: (collapsed: boolean) => void;
  onSidebarSizeChange?: (size: number) => void;
}) {
  if (pane !== "split") return;

  const next = collapsible && size <= collapseSize + 0.01;

  if (next) focusSplitToggleIfContained(sidebarContentRef, rootRef);

  setIsCollapsed(next);

  if (!next) setLastExpandedSize(size);

  if (next !== isCollapsed) onCollapsedChange?.(next);

  onSidebarSizeChange?.(size);
}

function useSplitViewHandle(
  ref: React.ForwardedRef<SplitViewRef>,
  {
    disabled,
    collapsible,
    pane,
    panelRef,
    minimum,
    maximum,
    initialSize,
    lastExpandedSize,
    toggle,
  }: {
    disabled: boolean;
    collapsible: boolean;
    pane: SplitPane;
    panelRef: ReturnType<typeof usePanelRef>;
    minimum: number;
    maximum: number;
    initialSize: number;
    lastExpandedSize: number;
    toggle: () => void;
  },
) {
  const canToggle = !disabled && collapsible && pane === "split";

  React.useImperativeHandle(ref, () => ({
    toggleSidebar: toggle,
    expandSidebar: () => {
      if (canToggle) panelRef.current?.resize(lastExpandedSize + "%");
    },
    collapseSidebar: () => {
      if (canToggle) panelRef.current?.collapse();
    },
    resizeSidebar: (value) => {
      if (!disabled && pane === "split")
        panelRef.current?.resize(
          Math.max(minimum, Math.min(maximum, percentage(value, initialSize))) +
            "%",
        );
    },
    getSidebarSize: () => panelRef.current?.getSize().asPercentage,
  }));
}

function getSplitViewGroupClass(pane: SplitPane) {
  return cn(
    "min-h-0 flex-1",
    pane !== "split" &&
      "*:data-panel:basis-full! *:data-panel:grow! *:data-panel:shrink-0! *:data-[slot=split-view-handle]:hidden!",
    pane === "main" && "*:data-[slot=split-view-sidebar]:hidden!",
    pane === "sidebar" && "*:data-[slot=split-view-main]:hidden!",
  );
}

function useSplitViewPersistence({
  autoSaveId,
  instanceId,
  orientation,
  sidebarId,
  mainId,
  propDefaultLayout,
  startSize,
}: {
  autoSaveId?: string;
  instanceId: string;
  orientation: Orientation;
  sidebarId: string;
  mainId: string;
  propDefaultLayout: SplitViewProps["defaultLayout"];
  startSize: number;
}) {
  const saved = useDefaultLayout({
    id: `kira:split-view:${autoSaveId ?? instanceId}:${orientation}`,
    storage: autoSaveId ? splitLayoutStorage : unsavedLayoutStorage,
  });

  const savedLayout = saved.defaultLayout;

  const validSavedLayout = isValidSplitViewLayout(
    savedLayout,
    sidebarId,
    mainId,
  );

  const defaultLayout = (validSavedLayout ? savedLayout : undefined) ??
    propDefaultLayout ?? {
      [sidebarId]: startSize,
      [mainId]: 100 - startSize,
    };

  return { onLayoutChanged: saved.onLayoutChanged, defaultLayout };
}

type SplitBounds = ReturnType<typeof calculateSplitViewSizes>;

type ResolvedSplitViewProps = ReturnType<
  typeof resolveComponentDefaults<SplitViewProps, typeof SPLIT_VIEW_DEFAULTS>
>;

type SplitViewRefs = {
  rootRef: React.RefObject<HTMLDivElement | null>;
  sidebarContentRef: React.RefObject<HTMLDivElement | null>;
  mainContentRef: React.RefObject<HTMLDivElement | null>;
  focusedPaneRef: React.RefObject<HTMLElement | null>;
  panelRef: ReturnType<typeof usePanelRef>;
};

type SplitViewToolbarProps = {
  resolved: ResolvedSplitViewProps;
  isCollapsed: boolean;
  panelRef: ReturnType<typeof usePanelRef>;
  bounds: SplitBounds;
  contentId: string;
  toggle: () => void;
};

function SplitViewToolbar({ panelRef, resolved, ...p }: SplitViewToolbarProps) {
  const resizeDisabled = resolved.disabled || p.isCollapsed;

  const stepResize = (delta: number) => {
    const current =
      panelRef.current?.getSize().asPercentage ?? p.bounds.initialSize;

    const target =
      delta < 0
        ? Math.max(p.bounds.minimum, current + delta)
        : Math.min(p.bounds.maximum, current + delta);

    panelRef.current?.resize(target + "%");
  };

  return (
    <div
      data-slot="split-view-toolbar"
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
    >
      <span
        data-slot="split-view-label"
        className="min-w-0 wrap-break-word text-sm font-medium"
      >
        {resolved.sidebarLabel}
      </span>
      <div data-slot="split-view-actions" className="flex flex-wrap gap-1">
        {resolved.showResizeControls && (
          <>
            <Button
              data-slot="split-view-narrower"
              type="button"
              variant="ghost"
              size="sm"
              disabled={resizeDisabled}
              onClick={() => stepResize(-5)}
            >
              Narrower
            </Button>
            <Button
              data-slot="split-view-wider"
              type="button"
              variant="ghost"
              size="sm"
              disabled={resizeDisabled}
              onClick={() => stepResize(5)}
            >
              Wider
            </Button>
          </>
        )}
        {resolved.showToggle && resolved.collapsible && (
          <Button
            data-slot="split-view-toggle"
            type="button"
            variant="ghost"
            size="sm"
            disabled={resolved.disabled}
            aria-label={
              (p.isCollapsed ? "Show " : "Hide ") + resolved.sidebarLabel
            }
            aria-expanded={!p.isCollapsed}
            aria-controls={p.contentId}
            onClick={p.toggle}
          >
            {p.isCollapsed ? (
              <IconChevronDown aria-hidden="true" className="size-4" />
            ) : (
              <IconChevronUp aria-hidden="true" className="size-4" />
            )}
            {p.isCollapsed ? "Show sidebar" : "Hide sidebar"}
          </Button>
        )}
      </div>
    </div>
  );
}

type SplitViewPanelsProps = {
  props: Omit<SplitViewProps, (typeof SPLIT_VIEW_OMIT_KEYS)[number]>;
  resolved: ResolvedSplitViewProps;
  onPersistLayout: ReturnType<typeof useDefaultLayout>["onLayoutChanged"];
  defaultLayout: Record<string, number>;
  sidebarId: string;
  mainId: string;
  contentId: string;
  startSize: number;
  bounds: SplitBounds;
  isCollapsed: boolean;
  panelRef: ReturnType<typeof usePanelRef>;
  sidebarContentRef: React.RefObject<HTMLDivElement | null>;
  mainContentRef: React.RefObject<HTMLDivElement | null>;
  onSidebarResize: (size: number) => void;
};

function SplitViewMainPanel({
  mainContentRef,
  mainId,
  minSize,
  mainLabel,
  hidden,
  mainContent,
}: {
  mainContentRef: React.RefObject<HTMLDivElement | null>;
  mainId: string;
  minSize: number;
  mainLabel: string;
  hidden: boolean;
  mainContent: React.ReactNode;
}) {
  return (
    <ResizablePanel
      data-slot="split-view-main"
      id={mainId}
      minSize={minSize + "%"}
    >
      <div
        ref={mainContentRef}
        tabIndex={-1}
        data-slot="split-view-main-content"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The named region preserves the component's div root, layout, and public DOM ref contract.
        role="region"
        aria-label={mainLabel}
        inert={hidden}
        aria-hidden={hidden || undefined}
        className="h-full min-h-0 min-w-0 overflow-auto"
      >
        {mainContent}
      </div>
    </ResizablePanel>
  );
}

function SplitViewPanels({
  panelRef,
  sidebarContentRef,
  mainContentRef,
  resolved,
  ...p
}: SplitViewPanelsProps) {
  const sidebarHidden =
    resolved.pane === "main" || (resolved.pane === "split" && p.isCollapsed);

  return (
    <ResizablePanelGroup
      {...p.props}
      data-slot="split-view-group"
      data-pane={resolved.pane}
      orientation={resolved.orientation}
      disabled={resolved.disabled || resolved.pane !== "split"}
      onLayoutChange={(layout) => {
        if (resolved.pane === "split") p.props.onLayoutChange?.(layout);
      }}
      onLayoutChanged={(layout, meta) => {
        if (resolved.pane === "split") {
          p.onPersistLayout(layout, meta);
          p.props.onLayoutChanged?.(layout, meta);
        }
      }}
      className={getSplitViewGroupClass(resolved.pane)}
      defaultLayout={p.defaultLayout}
    >
      <ResizablePanel
        data-slot="split-view-sidebar"
        id={p.sidebarId}
        panelRef={panelRef}
        collapsible={resolved.collapsible}
        collapsedSize={p.bounds.collapseSize + "%"}
        defaultSize={p.startSize + "%"}
        minSize={p.bounds.minimum + "%"}
        maxSize={p.bounds.maximum + "%"}
        onResize={(size) => p.onSidebarResize(size.asPercentage)}
      >
        <div
          ref={sidebarContentRef}
          tabIndex={-1}
          id={p.contentId}
          data-slot="split-view-sidebar-content"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The named region preserves the component's div root, layout, and public DOM ref contract.
          role="region"
          aria-label={resolved.sidebarLabel}
          inert={sidebarHidden}
          aria-hidden={sidebarHidden || undefined}
          className={cn(
            "h-full min-h-0 min-w-0 overflow-auto",
            resolved.pane === "split" && p.isCollapsed && "invisible",
          )}
        >
          {resolved.sidebarContent}
        </div>
      </ResizablePanel>
      <ResizableHandle
        data-slot="split-view-handle"
        aria-label={"Resize " + resolved.sidebarLabel}
      />
      <SplitViewMainPanel
        mainContentRef={mainContentRef}
        mainId={p.mainId}
        minSize={p.bounds.mainMinimum}
        mainLabel={resolved.mainLabel}
        hidden={resolved.pane === "sidebar"}
        mainContent={resolved.mainContent}
      />
    </ResizablePanelGroup>
  );
}

function useSplitViewController(
  resolved: ResolvedSplitViewProps,
  ref: React.ForwardedRef<SplitViewRef>,
  refs: SplitViewRefs,
) {
  const instanceId = React.useId();
  const initialCollapsed = resolved.defaultCollapsed && resolved.collapsible;
  const [isCollapsed, setIsCollapsed] = React.useState(initialCollapsed);

  const bounds = calculateSplitViewSizes(resolved);

  const [lastExpandedSize, setLastExpandedSize] = React.useState(
    bounds.initialSize,
  );

  const idPrefix = resolved.autoSaveId ?? instanceId;
  const sidebarId = idPrefix + ":sidebar";
  const mainId = idPrefix + ":main";
  const startSize = initialCollapsed ? bounds.collapseSize : bounds.initialSize;

  const persistence = useSplitViewPersistence({
    autoSaveId: resolved.autoSaveId,
    instanceId,
    orientation: resolved.orientation,
    sidebarId,
    mainId,
    propDefaultLayout: resolved.defaultLayout,
    startSize,
  });

  const toggle = () => {
    if (resolved.disabled || !resolved.collapsible || resolved.pane !== "split")
      return;

    if (refs.panelRef.current?.isCollapsed())
      refs.panelRef.current.resize(lastExpandedSize + "%");
    else refs.panelRef.current?.collapse();
  };

  const onSidebarResize = (size: number) =>
    handleSplitSidebarResize({
      size,
      pane: resolved.pane,
      collapsible: resolved.collapsible,
      collapseSize: bounds.collapseSize,
      sidebarContentRef: refs.sidebarContentRef,
      rootRef: refs.rootRef,
      setIsCollapsed,
      isCollapsed,
      setLastExpandedSize,
      onCollapsedChange: resolved.onCollapsedChange,
      onSidebarSizeChange: resolved.onSidebarSizeChange,
    });

  useSplitViewFocusManagement({
    pane: resolved.pane,
    isCollapsed,
    focusedPaneRef: refs.focusedPaneRef,
    sidebarContentRef: refs.sidebarContentRef,
    mainContentRef: refs.mainContentRef,
  });

  useSplitViewHandle(ref, {
    ...resolved,
    panelRef: refs.panelRef,
    ...bounds,
    lastExpandedSize,
    toggle,
  });

  return {
    reasonId: instanceId + ":reason",
    contentId: instanceId + ":sidebar-content",
    sidebarId,
    mainId,
    bounds,
    isCollapsed,
    ...persistence,
    toggle,
    onSidebarResize,
    startSize,
    showToolbar:
      (resolved.showResizeControls ||
        (resolved.showToggle && resolved.collapsible)) &&
      resolved.pane === "split",
  };
}

const SplitView = React.forwardRef<SplitViewRef, SplitViewProps>(
  function SplitView(input, ref) {
    const resolved = resolveComponentDefaults(input, SPLIT_VIEW_DEFAULTS);
    const props = omitComponentProps(resolved, SPLIT_VIEW_OMIT_KEYS);

    const rootRef = React.useRef<HTMLDivElement>(null);
    const sidebarContentRef = React.useRef<HTMLDivElement>(null);
    const mainContentRef = React.useRef<HTMLDivElement>(null);
    const focusedPaneRef = React.useRef<HTMLElement | null>(null);
    const panelRef = usePanelRef();

    const s = useSplitViewController(resolved, ref, {
      rootRef,
      sidebarContentRef,
      mainContentRef,
      focusedPaneRef,
      panelRef,
    });

    return (
      <div
        ref={rootRef}
        onFocusCapture={(event) => {
          focusedPaneRef.current = event.target;
        }}
        tabIndex={-1}
        data-slot="split-view"
        data-orientation={resolved.orientation}
        data-collapsed={s.isCollapsed || undefined}
        data-disabled={resolved.disabled || undefined}
        aria-describedby={resolved.disabledReason ? s.reasonId : undefined}
        className={cn(
          splitViewVariants({ variant: resolved.variant }),
          resolved.className,
        )}
      >
        {s.showToolbar && (
          <SplitViewToolbar
            resolved={resolved}
            isCollapsed={s.isCollapsed}
            panelRef={panelRef}
            bounds={s.bounds}
            contentId={s.contentId}
            toggle={s.toggle}
          />
        )}
        {resolved.disabledReason && (
          <p
            id={s.reasonId}
            data-slot="split-view-disabled-reason"
            className="border-b px-3 py-2 text-sm text-muted-foreground"
          >
            {resolved.disabledReason}
          </p>
        )}
        <SplitViewPanels
          props={props}
          resolved={resolved}
          onPersistLayout={s.onLayoutChanged}
          defaultLayout={s.defaultLayout}
          sidebarId={s.sidebarId}
          mainId={s.mainId}
          contentId={s.contentId}
          startSize={s.startSize}
          bounds={s.bounds}
          isCollapsed={s.isCollapsed}
          panelRef={panelRef}
          sidebarContentRef={sidebarContentRef}
          mainContentRef={mainContentRef}
          onSidebarResize={s.onSidebarResize}
        />
      </div>
    );
  },
);

function KiraSplitViewToolbar({
  singlePane,
  activePane,
  sidebarLabel,
  mainLabel,
  presets,
  disabled,
  size,
  selectPane,
  onResizePreset,
}: {
  singlePane: boolean;
  activePane: "main" | "sidebar";
  sidebarLabel: string;
  mainLabel: string;
  presets: readonly SplitViewPreset[];
  disabled: boolean | undefined;
  size: number;
  selectPane: (pane: "sidebar" | "main") => void;
  onResizePreset: (size: number) => void;
}) {
  return (
    <div
      data-slot="kira-split-view-toolbar"
      className="flex shrink-0 flex-wrap items-center gap-2 border-b p-2"
    >
      {singlePane ? (
        <>
          <Button
            type="button"
            size="sm"
            variant={activePane === "sidebar" ? "secondary" : "ghost"}
            aria-label={sidebarLabel}
            aria-pressed={activePane === "sidebar"}
            onClick={() => selectPane("sidebar")}
          >
            {activePane === "main" ? "Back to queue" : "Queue"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activePane === "main" ? "secondary" : "ghost"}
            aria-label={mainLabel}
            aria-pressed={activePane === "main"}
            onClick={() => selectPane("main")}
          >
            Details
          </Button>
        </>
      ) : (
        withOccurrenceKeys(
          presets,
          (preset) => `${preset.label}:${preset.size}`,
        ).map(({ item: preset, key }) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            aria-pressed={Math.abs(size - preset.size) < 0.5}
            onClick={() => onResizePreset(preset.size)}
          >
            {preset.label}
          </Button>
        ))
      )}
    </div>
  );
}

function KiraSplitViewDetail({
  loading,
  error,
  empty,
  onRetry,
  mainContent,
}: {
  loading: boolean;
  error: string | undefined;
  empty: boolean;
  onRetry: (() => void) | undefined;
  mainContent: React.ReactNode;
}) {
  let feedbackText = "Choose an item from the queue to begin a review.";

  if (loading) feedbackText = "Refreshing details; your draft stays available.";
  else if (error) feedbackText = error;

  return (
    <div
      data-slot="kira-split-view-detail"
      aria-busy={loading}
      className="flex min-h-full min-w-0 flex-col"
    >
      {(loading || error || empty) && (
        <div
          data-slot="kira-split-view-feedback"
          className="shrink-0 space-y-2 border-b p-3"
        >
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This
          existing live region preserves its block layout and div ref contract;
          output introduces form-associated semantics. //
          oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This
          existing live region preserves its block layout and div ref contract;
          output introduces form-associated semantics. //
          oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This
          existing live region preserves its block layout and div ref contract;
          output introduces form-associated semantics. //
          oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This
          existing live region preserves its block layout and div ref contract;
          output introduces form-associated semantics.
          <output className="text-sm text-muted-foreground" aria-live="polite">
            {feedbackText}
          </output>
          {error && onRetry && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={onRetry}
            >
              Retry details
            </Button>
          )}
          {loading && empty && (
            <Skeleton animated={false} className="h-20 w-full" />
          )}
        </div>
      )}
      <div
        data-slot="kira-split-view-detail-content"
        className="min-h-0 min-w-0 flex-1"
      >
        {mainContent}
      </div>
    </div>
  );
}

function useCompactSplitViewport(
  wrapperRef: React.RefObject<HTMLDivElement | null>,
) {
  const [compact, setCompact] = React.useState(false);

  React.useEffect(() => {
    const element = wrapperRef.current;

    if (!element) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0)
        setCompact(entry.contentRect.width < 640);
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [wrapperRef]);

  return compact;
}

function useForwardSplitViewRef(
  ref: React.Ref<SplitViewRef> | undefined,
  splitRef: React.RefObject<SplitViewRef | null>,
) {
  React.useImperativeHandle(ref, () => ({
    toggleSidebar: () => splitRef.current?.toggleSidebar(),
    expandSidebar: () => splitRef.current?.expandSidebar(),
    collapseSidebar: () => splitRef.current?.collapseSidebar(),
    resizeSidebar: (value) => splitRef.current?.resizeSidebar(value),
    getSidebarSize: () => splitRef.current?.getSidebarSize(),
  }));
}

function KiraSplitView(
  input: KiraSplitViewProps & { ref?: React.Ref<SplitViewRef> },
) {
  const {
    responsive,
    activePane: controlledPane,
    defaultActivePane,
    onActivePaneChange,
    presets,
    loading,
    empty,
    error,
    onRetry,
    ref,
    className,
    sidebarLabel,
    mainLabel,
    mainContent,
    onSidebarSizeChange,
    ...props
  } = resolveComponentDefaults(input, KIRA_SPLIT_VIEW_DEFAULTS);

  const [localPane, setLocalPane] = React.useState(defaultActivePane);
  const activePane = controlledPane ?? localPane;
  const [size, setSize] = React.useState(props.defaultSize ?? 25);

  const splitRef = React.useRef<SplitViewRef>(null);
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const compact = useCompactSplitViewport(wrapperRef);

  useForwardSplitViewRef(ref, splitRef);

  const selectPane = (pane: "sidebar" | "main") => {
    if (controlledPane === undefined) setLocalPane(pane);
    onActivePaneChange?.(pane);
  };

  const singlePane = responsive && compact;

  return (
    <div
      ref={wrapperRef}
      data-slot="kira-split-view"
      data-compact={singlePane || undefined}
      className={cn(
        "flex size-full min-h-0 min-w-0 flex-col overflow-hidden",
        className,
      )}
    >
      <KiraSplitViewToolbar
        singlePane={singlePane}
        activePane={activePane}
        sidebarLabel={sidebarLabel}
        mainLabel={mainLabel}
        presets={presets}
        disabled={props.disabled}
        size={size}
        selectPane={selectPane}
        onResizePreset={(presetSize) =>
          splitRef.current?.resizeSidebar(presetSize)
        }
      />
      <SplitView
        {...props}
        ref={splitRef}
        className="min-h-0 flex-1"
        sidebarLabel={sidebarLabel}
        mainLabel={mainLabel}
        pane={singlePane ? activePane : "split"}
        mainContent={
          <KiraSplitViewDetail
            loading={loading}
            error={error}
            empty={empty}
            onRetry={onRetry}
            mainContent={mainContent}
          />
        }
        onSidebarSizeChange={(value) => {
          setSize(value);
          onSidebarSizeChange?.(value);
        }}
      />
    </div>
  );
}

export { SplitView, KiraSplitView, splitViewVariants };

export type {
  SplitViewProps,
  SplitViewRef,
  SplitViewPreset,
  KiraSplitViewProps,
};
