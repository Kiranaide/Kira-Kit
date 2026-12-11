import type { ComponentProps as ReactComponentProps } from "react";
import * as React from "react";
import {
  KiraChart,
  type ChartSelection,
  type ChartType,
} from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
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
import {
  LATENCY_RANGE_DATA,
  LATENCY_RANGE_SERIES,
  LINE_DEMO_DATA,
  REGION_BAR_DATA,
  REGION_BAR_SERIES,
  STRESS_DATA,
  STRESS_SERIES,
  THROUGHPUT_SERIES,
  TRAFFIC_SHARE_DATA,
  TRAFFIC_SHARE_SERIES,
  formatLatencyMs,
  formatRps,
  formatUtcStamp,
} from "@/components/docs/chart/chart-demo-data";
import { LegendInteractionDemo } from "@/components/docs/chart/legend-interaction-demo";
import { isNumberProp } from "@/lib/component-utils";

const DenseDataDemo = React.lazy(() =>
  import("@/components/docs/chart/dense-data-demo").then((module) => ({
    default: module.DenseDataDemo,
  })),
);

const OperationsDashboardDemo = React.lazy(() =>
  import("@/components/docs/chart/operations-dashboard").then((module) => ({
    default: module.OperationsDashboardDemo,
  })),
);

const ChartAnnotationDemo = React.lazy(() =>
  import("@/components/docs/chart/chart-interaction-demos").then((module) => ({
    default: module.ChartAnnotationDemo,
  })),
);

const ChartLinkedViewportDemo = React.lazy(() =>
  import("@/components/docs/chart/chart-interaction-demos").then((module) => ({
    default: module.ChartLinkedViewportDemo,
  })),
);

const ChartStreamingDemo = React.lazy(() =>
  import("@/components/docs/chart/chart-interaction-demos").then((module) => ({
    default: module.ChartStreamingDemo,
  })),
);

const ChartCompositionDemo = React.lazy(() =>
  import("@/components/docs/chart/chart-geometry-demos").then((module) => ({
    default: module.ChartCompositionDemo,
  })),
);

const ChartScatterDemo = React.lazy(() =>
  import("@/components/docs/chart/chart-geometry-demos").then((module) => ({
    default: module.ChartScatterDemo,
  })),
);

const ChartCandlestickDemo = React.lazy(() =>
  import("@/components/docs/chart/chart-geometry-demos").then((module) => ({
    default: module.ChartCandlestickDemo,
  })),
);

const ChartHeatmapDemo = React.lazy(() =>
  import("@/components/docs/chart/chart-geometry-demos").then((module) => ({
    default: module.ChartHeatmapDemo,
  })),
);

const ChartRadarDemo = React.lazy(() =>
  import("@/components/docs/chart/chart-geometry-demos").then((module) => ({
    default: module.ChartRadarDemo,
  })),
);

function formatLineSelection(selection: ChartSelection | null): string {
  if (selection === null) {
    return "Select a point or open View data to inspect values.";
  }

  if (selection.type === "point") {
    const label = isNumberProp(selection.x)
      ? formatUtcStamp(selection.x)
      : selection.x;

    return `Selected bucket: ${label}`;
  }

  return `Selected range: ${formatUtcStamp(selection.start)} – ${formatUtcStamp(selection.end)}`;
}

function LineChartDemo() {
  const [selection, setSelection] = React.useState<ChartSelection | null>(null);
  const selectionSummary = formatLineSelection(selection);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs text-muted-foreground">
          {selectionSummary}
        </span>
        {selection !== null && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSelection(null)}
          >
            Clear selection
          </Button>
        )}
      </div>
      <KiraChart
        type="line"
        title="Edge Gateway Throughput"
        description="6-hour UTC window including a collector drain gap and release traffic surge."
        xKey="timestamp"
        xType="time"
        timeZone="UTC"
        series={THROUGHPUT_SERIES}
        data={LINE_DEMO_DATA}
        formatValue={formatRps}
        selection={selection}
        onSelectionChange={setSelection}
        className="min-w-0"
      />
    </div>
  );
}

function BarChartDemo() {
  return (
    <KiraChart
      type="bar"
      title="Regional Request Volume"
      description="Served vs edge-cached volume in thousands of requests per minute."
      xKey="region"
      xType="category"
      series={REGION_BAR_SERIES}
      data={REGION_BAR_DATA}
      formatValue={(value) => `${value.toLocaleString("en-US")}k/min`}
      className="min-w-0"
    />
  );
}

function AreaChartDemo() {
  return (
    <KiraChart
      type="area"
      title="Edge Gateway Throughput Area"
      description="Gradient-filled throughput volume over UTC time with preserved collector drain gaps."
      xKey="timestamp"
      xType="time"
      timeZone="UTC"
      series={THROUGHPUT_SERIES}
      data={LINE_DEMO_DATA}
      formatValue={formatRps}
      className="min-w-0"
    />
  );
}

function PieChartDemo() {
  return (
    <KiraChart
      type="pie"
      title="Ingress Protocol Share"
      description="Daily request distribution by transport protocol in millions of requests."
      xKey="protocol"
      xType="category"
      series={TRAFFIC_SHARE_SERIES}
      data={TRAFFIC_SHARE_DATA}
      formatValue={(value) => `${value.toFixed(1)}M`}
      className="min-w-0"
    />
  );
}

function RangeChartDemo() {
  return (
    <KiraChart
      type="range"
      title="Edge Latency Envelope (p10–p95)"
      description="Shaded p10–p95 latency band with p50 median line and null outage break."
      xKey="timestamp"
      xType="time"
      timeZone="UTC"
      series={LATENCY_RANGE_SERIES}
      data={LATENCY_RANGE_DATA}
      formatValue={formatLatencyMs}
      className="min-w-0"
    />
  );
}

const LOADING_MODE_OPTIONS: readonly {
  readonly id: "loading" | "empty" | "ready";
  readonly label: string;
}[] = [
  { id: "loading", label: "Loading" },
  { id: "empty", label: "Empty" },
  { id: "ready", label: "Populated" },
];

const LOADING_TYPE_OPTIONS: readonly {
  readonly id: ChartType;
  readonly label: string;
}[] = [
  { id: "line", label: "Line" },
  { id: "bar", label: "Bar" },
  { id: "area", label: "Area" },
  { id: "pie", label: "Pie" },
  { id: "range", label: "Range" },
];

function resolveLoadingDemoProps(chartType: ChartType) {
  if (chartType === "bar") {
    return {
      xKey: "region",
      xType: "category" as const,
      series: REGION_BAR_SERIES,
      data: REGION_BAR_DATA,
      formatValue: (value: number) => `${value.toLocaleString("en-US")}k/min`,
    };
  }

  if (chartType === "pie") {
    return {
      xKey: "protocol",
      xType: "category" as const,
      series: TRAFFIC_SHARE_SERIES,
      data: TRAFFIC_SHARE_DATA,
      formatValue: (value: number) => `${value.toFixed(1)}M`,
    };
  }

  if (chartType === "range") {
    return {
      xKey: "timestamp",
      xType: "time" as const,
      series: LATENCY_RANGE_SERIES,
      data: LATENCY_RANGE_DATA,
      formatValue: formatLatencyMs,
    };
  }

  return {
    xKey: "timestamp",
    xType: "time" as const,
    series: THROUGHPUT_SERIES,
    data: LINE_DEMO_DATA,
    formatValue: formatRps,
  };
}

function LoadingEmptyDemo() {
  const [mode, setMode] = React.useState<"loading" | "empty" | "ready">(
    "loading",
  );

  const [chartType, setChartType] = React.useState<ChartType>("line");
  const config = resolveLoadingDemoProps(chartType);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <fieldset
          aria-label="Chart state"
          className="flex flex-wrap items-center gap-2"
        >
          {LOADING_MODE_OPTIONS.map((option) => (
            <Button
              key={option.id}
              size="sm"
              variant={mode === option.id ? "default" : "outline"}
              aria-pressed={mode === option.id}
              onClick={() => setMode(option.id)}
            >
              {option.label}
            </Button>
          ))}
        </fieldset>

        <fieldset
          aria-label="Chart geometry"
          className="flex flex-wrap items-center gap-1"
        >
          {LOADING_TYPE_OPTIONS.map((option) => (
            <Button
              key={option.id}
              size="xs"
              variant={chartType === option.id ? "secondary" : "ghost"}
              aria-pressed={chartType === option.id}
              onClick={() => setChartType(option.id)}
            >
              {option.label}
            </Button>
          ))}
        </fieldset>
      </div>

      <div className="min-h-80">
        <KiraChart
          type={chartType}
          title="Ingest Pipeline Telemetry"
          description="Geometry-matched loading skeletons preserve height and replay entrance animations when populated."
          xKey={config.xKey}
          xType={config.xType}
          timeZone="UTC"
          series={config.series}
          data={mode === "empty" ? [] : config.data}
          loading={mode === "loading"}
          formatValue={config.formatValue}
          className="min-w-0"
        />
      </div>
    </div>
  );
}

function StressDemo() {
  return (
    <div className="max-w-xs">
      <KiraChart
        type="bar"
        title="Multi-Region Ingress With Null Gaps and Long Cluster Identifiers"
        description="Verifies truncation, zero/null handling, and large numeric formatting inside a narrow container."
        xKey="cluster"
        xType="category"
        series={STRESS_SERIES}
        data={STRESS_DATA}
        formatValue={formatRps}
        className="min-w-0"
      />
    </div>
  );
}

export default function ChartPage() {
  return (
    <ComponentPage>
      <PageHeader
        title="Chart"
        description="Bounded time-series, categorical, and multi-axis charts (line, bar, area, pie, range, combo, scatter, candlestick, heatmap, and radar) with interactive legends, annotations, brush and wheel zoom, synced viewports, streaming follow-latest, and keyboard inspection."
        version="v1.3.1"
      />

      <FeatureGrid
        features={chartPageFeatures}
        description="Designed for operational telemetry, dense time-series, and predictable browser performance."
      />

      <DemoTabs defaultValue="line" tabs={chartPageDemoTabs} />

      <KeyboardShortcuts
        shortcuts={chartPageShortcuts}
        description="Keyboard navigation and selection bindings on the interactive chart surface."
      />

      <UsageBlock
        code={usageCode}
        title="Usage"
        description="Pass inline rows via data for small datasets, or a ChartDataSource via source for bounded multi-million-point projections."
        notes={usageNotes}
      />

      <APIReference
        sections={chartPageAPISections}
        description="Props and TypeScript interfaces exported from @/components/ui/chart."
      />

      <Changelog
        entries={chartPageChangelogEntries}
        title="Changelog"
        description="Version history for KiraChart."
      />
    </ComponentPage>
  );
}

const lineCode = `import * as React from "react";
import { KiraChart, type ChartSelection, type ChartSeries } from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  { key: "throughput", label: "Edge Throughput", color: "var(--chart-1)" },
];

export function EdgeThroughputChart() {
  const [selection, setSelection] = React.useState<ChartSelection | null>(null);

  return (
    <KiraChart
      type="line"
      title="Edge Gateway Throughput"
      xKey="timestamp"
      xType="time"
      timeZone="UTC"
      series={series}
      data={rows}
      formatValue={(value) => \`\${Math.round(value).toLocaleString("en-US")} req/s\`}
      selection={selection}
      onSelectionChange={setSelection}
    />
  );
}`;

const barCode = `import { KiraChart, type ChartRow, type ChartSeries } from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  { key: "served", label: "Served (k req/min)", color: "var(--chart-1)" },
  { key: "cached", label: "Edge Cached (k req/min)", color: "var(--chart-4)" },
];

const data: readonly ChartRow[] = [
  { region: "us-east", served: 148, cached: 121 },
  { region: "eu-west", served: 134, cached: 109 },
  { region: "ap-northeast", served: 105, cached: 88 },
];

export function RegionalVolumeChart() {
  return (
    <KiraChart
      type="bar"
      title="Regional Request Volume"
      xKey="region"
      xType="category"
      series={series}
      data={data}
      formatValue={(value) => \`\${value.toLocaleString("en-US")}k/min\`}
    />
  );
}`;

const areaCode = `import { KiraChart, type ChartSeries } from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  { key: "throughput", label: "Edge Throughput", color: "var(--chart-1)" },
];

export function ThroughputAreaChart() {
  return (
    <KiraChart
      type="area"
      title="Edge Gateway Throughput Area"
      xKey="timestamp"
      xType="time"
      timeZone="UTC"
      series={series}
      data={rows}
      formatValue={(value) => \`\${Math.round(value).toLocaleString("en-US")} req/s\`}
    />
  );
}`;

const pieCode = `import { KiraChart, type ChartRow, type ChartSeries } from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  { key: "share", label: "Traffic Share (M req/day)" },
];

const data: readonly ChartRow[] = [
  { protocol: "HTTP/3 (QUIC)", share: 48.4 },
  { protocol: "HTTP/2", share: 36.1 },
  { protocol: "WebSockets", share: 9.2 },
  { protocol: "gRPC", share: 4.8 },
  { protocol: "HTTP/1.1", share: 1.5 },
];

export function ProtocolShareChart() {
  return (
    <KiraChart
      type="pie"
      title="Ingress Protocol Share"
      xKey="protocol"
      xType="category"
      series={series}
      data={data}
      formatValue={(value) => \`\${value.toFixed(1)}M\`}
    />
  );
}`;

const rangeCode = `import { KiraChart, type ChartRow, type ChartSeries } from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  {
    key: "p50",
    minKey: "p10",
    maxKey: "p95",
    label: "Edge Latency (p10–p95)",
    color: "var(--chart-2)",
  },
];

const data: readonly ChartRow[] = [
  { timestamp: Date.UTC(2026, 10, 27, 12, 0), p10: 14.2, p50: 24.5, p95: 46.8 },
  { timestamp: Date.UTC(2026, 10, 27, 13, 0), p10: 14.8, p50: 25.0, p95: 48.9 },
  { timestamp: Date.UTC(2026, 10, 27, 14, 0), p10: 17.9, p50: 33.4, p95: 74.5 },
];

export function LatencyEnvelopeChart() {
  return (
    <KiraChart
      type="range"
      title="Edge Latency Envelope (p10–p95)"
      xKey="timestamp"
      xType="time"
      timeZone="UTC"
      series={series}
      data={data}
      formatValue={(value) => \`\${value.toFixed(1)} ms\`}
    />
  );
}`;

const operationsCode = `import * as React from "react";
import {
  KiraChart,
  type ChartSelection,
  type ChartType,
} from "@/components/ui/chart";

export function OperationsDashboard() {
  const [selection, setSelection] = React.useState<ChartSelection | null>(null);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <KiraChart
        type="line"
        title="Edge Throughput"
        xKey="timestamp"
        xType="time"
        timeZone="UTC"
        series={throughputSeries}
        data={rows}
        formatValue={(v) => \`\${Math.round(v).toLocaleString("en-US")} req/s\`}
        selection={selection}
        onSelectionChange={setSelection}
      />
      <KiraChart
        type="bar"
        title="Tail Latency (p95)"
        xKey="timestamp"
        xType="time"
        timeZone="UTC"
        series={latencySeries}
        data={rows}
        formatValue={(v) => \`\${v.toFixed(1)} ms\`}
        selection={selection}
        onSelectionChange={setSelection}
      />
    </div>
  );
}`;

const denseDataCode = `import * as React from "react";
import {
  KiraChart,
  type ChartSelection,
  type ChartType,
} from "@/components/ui/chart";
import { createAnalyticChartSource } from "@/lib/chart-scale-fixture";

export function DenseTelemetryChart() {
  const [selection, setSelection] = React.useState<ChartSelection | null>(null);
  const source = React.useMemo(() => createAnalyticChartSource(), []);

  return (
    <KiraChart
      type="line"
      title="120-Day Edge Ingress (10.37M Source Readings)"
      xKey="timestamp"
      xType="time"
      timeZone="UTC"
      series={[{ key: "throughput", label: "Edge Throughput", color: "var(--chart-1)" }]}
      source={source}
      formatValue={(v) => \`\${Math.round(v).toLocaleString("en-US")} req/s\`}
      selection={selection}
      onSelectionChange={setSelection}
    />
  );
}`;

const legendCode = `import { KiraChart, type ChartRow, type ChartSeries } from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  { key: "edgeServed", label: "Edge Served", color: "var(--chart-1)" },
  { key: "originFill", label: "Origin Fill", color: "var(--chart-2)" },
  { key: "blockedWaf", label: "Blocked (WAF)", color: "var(--chart-4)" },
];

export function InteractiveLegendChart({ data }: { data: readonly ChartRow[] }) {
  return (
    <KiraChart
      type="line"
      title="Edge Traffic Breakdown"
      xKey="timestamp"
      xType="time"
      timeZone="UTC"
      series={series}
      data={data}
      formatValue={(v) => \`\${Math.round(v).toLocaleString("en-US")} req/s\`}
    />
  );
}`;

const loadingEmptyCode = `import { KiraChart } from "@/components/ui/chart";

<KiraChart
  type="line"
  title="Ingest Pipeline Throughput"
  xKey="timestamp"
  xType="time"
  timeZone="UTC"
  series={series}
  data={[]}
  loading={isLoading}
/>`;

const stressCode = `import { KiraChart } from "@/components/ui/chart";

// Long cluster names, null collector gaps, and large values inside a max-w-xs column
<div className="max-w-xs">
  <KiraChart
    type="bar"
    title="Multi-Region Ingress With Null Gaps and Long Cluster Identifiers"
    xKey="cluster"
    xType="category"
    series={stressSeries}
    data={stressData}
    formatValue={(v) => \`\${Math.round(v).toLocaleString("en-US")} req/s\`}
  />
</div>`;

const annotationsCode = `import { KiraChart, type ChartAnnotation, type ChartSeries } from "@/components/ui/chart";

const annotations: readonly ChartAnnotation[] = [
  { type: "threshold", value: 1, label: "Limit · 1B IDR" },
  { type: "event", x: settlementMs, label: "Settlement" },
  { type: "region", start: windowStart, end: windowEnd, label: "Processing window" },
];

<KiraChart
  type="line"
  title="Settlement transfers"
  xType="time"
  xKey="time"
  data={transferData}
  series={transferSeries}
  annotations={annotations}
  formatValue={(value) => \`\${value.toFixed(2)}B IDR\`}
/>`;

const linkedViewportCode = `import * as React from "react";
import { createChartSync, KiraChart } from "@/components/ui/chart";

export function LinkedCharts() {
  const [sync] = React.useState(createChartSync);

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <KiraChart
        type="line"
        title="Transfer volume"
        xType="time"
        xKey="time"
        data={transferData}
        series={transferSeries}
        brush
        wheelZoom
        sync={sync}
      />
      <KiraChart
        type="bar"
        title="Confirmed transfers"
        xType="time"
        xKey="time"
        data={confirmedData}
        series={confirmedSeries}
        sync={sync}
      />
    </div>
  );
}`;

const streamingCode = `import { KiraChart } from "@/components/ui/chart";

<KiraChart
  type="line"
  title="Live receive telemetry"
  xType="time"
  xKey="time"
  data={rows}
  series={telemetrySeries}
  followLatest={{ windowMs: 600_000, maxPoints: 100_000 }}
  palette="colorblind"
  brush
/>`;

const compositionCode = `import { KiraChart, type ChartAxis, type ChartSeries } from "@/components/ui/chart";

const axes: readonly ChartAxis[] = [
  { id: "volume", label: "Volume (k/min)", position: "left" },
  { id: "latency", label: "p95 Latency", position: "right", formatValue: (v) => \`\${v.toFixed(1)} ms\` },
];

const series: readonly ChartSeries[] = [
  { key: "served", label: "Edge Served", axis: "volume", geometry: "bar", stack: "requests" },
  { key: "origin", label: "Origin Fill", axis: "volume", geometry: "bar", stack: "requests" },
  { key: "p95", label: "p95 Latency", axis: "latency", geometry: "line" },
];

<KiraChart
  type="combo"
  title="Regional Volume vs Tail Latency"
  xKey="region"
  xType="category"
  axes={axes}
  layout="stacked"
  series={series}
  data={rows}
/>`;

const scatterCode = `import { KiraChart, type ChartSeries } from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  { key: "edgePop", label: "Edge PoP (ms)", color: "var(--chart-1)" },
  { key: "originPool", label: "Origin Pool (ms)", color: "var(--chart-2)" },
];

<KiraChart
  type="scatter"
  title="Concurrency vs Response Latency"
  xKey="concurrency"
  series={series}
  data={rows}
  formatValue={(value) => \`\${value.toFixed(1)} ms\`}
/>`;

const candlestickCode = `import { KiraChart, type ChartSeries } from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  { key: "close", label: "KIRA / USD", openKey: "open", highKey: "high", lowKey: "low", closeKey: "close" },
];

<KiraChart
  type="candlestick"
  title="Hourly Settlement Price (OHLC)"
  xKey="timestamp"
  xType="time"
  timeZone="UTC"
  series={series}
  data={candles}
  formatValue={(value) => \`$\${value.toFixed(2)}\`}
/>`;

const heatmapCode = `import { KiraChart } from "@/components/ui/chart";

<KiraChart
  type="heatmap"
  title="Gateway Error Rate Matrix"
  xKey="window"
  yKey="day"
  series={[{ key: "errorRate", label: "Error Rate" }]}
  data={cells}
  heatmapVisualMap={{ min: 0, max: 5, calculable: true }}
  formatValue={(value) => \`\${value.toFixed(1)}%\`}
/>`;

const radarCode = `import { KiraChart } from "@/components/ui/chart";

<KiraChart
  type="radar"
  title="Cluster Readiness Profile"
  xKey="metric"
  series={clusterSeries}
  data={profileRows}
  radarIndicators={{
    throughput: { min: 0, max: 100, label: "Throughput" },
    latency: { min: 0, max: 100, label: "Latency SLA" },
    cacheHit: { min: 0, max: 100, label: "Cache Hit" },
  }}
/>`;

const usageCode = `import * as React from "react";
import {
  KiraChart,
  type ChartRow,
  type ChartSelection,
  type ChartSeries,
} from "@/components/ui/chart";

const series: readonly ChartSeries[] = [
  { key: "throughput", label: "Edge Throughput", color: "var(--chart-1)" },
];

const data: readonly ChartRow[] = [
  { timestamp: Date.UTC(2026, 10, 27, 12, 0), throughput: 2410 },
  { timestamp: Date.UTC(2026, 10, 27, 13, 0), throughput: 2680 },
  { timestamp: Date.UTC(2026, 10, 27, 14, 0), throughput: null },
  { timestamp: Date.UTC(2026, 10, 27, 15, 0), throughput: 3120 },
];

export function TelemetryOverview() {
  const [selection, setSelection] = React.useState<ChartSelection | null>(null);

  return (
    <KiraChart
      type="line"
      title="Edge Throughput"
      xKey="timestamp"
      xType="time"
      timeZone="UTC"
      series={series}
      data={data}
      selection={selection}
      onSelectionChange={setSelection}
    />
  );
}`;

const usageNotes = [
  {
    label: "data vs source",
    body: "Use data for inline arrays (local time charts automatically downsample dense series while keeping exact raw rows in View data). Pass source (ChartDataSource) for multi-million-row backends with bounded load() buckets and paginated loadPage() readings.",
  },
  {
    label: "Shared selection & linked viewports",
    body: "Lift selection and onSelectionChange to sync committed picks across charts, KPIs, and tables. Pass a shared createChartSync() instance via sync (or controlled viewport and onViewportChange) to link hover crosshairs and zoom windows across time charts.",
  },
  {
    label: "Interactive legend",
    body: "Enabled by default with native aria-pressed toggle buttons keyed by ChartSeries.key (or slice ID for pie). Control visibility externally with hiddenSeries, defaultHiddenSeries, and onHiddenSeriesChange; View data always retains all raw columns.",
  },
  {
    label: "Annotations, streaming & extra geometries",
    body: "Overlay independent annotations (threshold, event, region), enable brush/wheelZoom and maxGapMs cadence breaks, anchor live local time feeds with followLatest, or configure axes/layout/geometry for combo and scatter, candlestick, heatmap (yKey, heatmapVisualMap), and radar (radarIndicators).",
  },
  {
    label: "Local Bun fixture server",
    body: "Run `bun scripts/chart-fixture-server.ts` and pass `createRemoteChartSource('http://localhost:4318')` to test real HTTP bounded projections and paginated slices against the 10.37M-reading analytic fixture.",
  },
] satisfies ReactComponentProps<typeof UsageBlock>["notes"];

const chartPageFeatures = [
  {
    title: "Bounded Projections & Local Downsampling",
    description:
      "Queries ChartDataSource.load with AbortSignal for remote feeds and projects dense local time series while preserving exact raw rows in View data.",
  },
  {
    title: "Interactive Legend",
    description:
      "Native aria-pressed toggles for series or pie slices with controlled hiddenSeries state, hover/focus emphasis, stable styles, and an all-hidden state.",
  },
  {
    title: "Annotations, Brush & Linked Viewports",
    description:
      "Independent thresholds, events, and shaded regions coexist with brush range selection, wheel zoom, controlled viewports, and createChartSync() peer linking.",
  },
  {
    title: "Streaming & Follow Latest",
    description:
      "Anchors local time charts to the newest window via followLatest, pauses automatically on manual pan or brush, and offers explicit resume.",
  },
  {
    title: "Multi-Axis, Stacking & Extra Geometries",
    description:
      "Supports dual axes, grouped/stacked/100% layouts, bar-line combos, scatter, OHLC candlestick, categorical heatmaps, and bounded radar charts.",
  },
  {
    title: "Keyboard Point Inspection",
    description:
      "Step points with ArrowUp/ArrowDown and Home/End, pin with Enter, capture two-endpoint ranges with Shift+Enter, and zoom/pan without a pointer.",
  },
  {
    title: "Time & Gap Fidelity",
    description:
      "Formats epoch-ms timestamps across IANA time zones, preserves explicit null gaps, and breaks lines when intervals exceed maxGapMs.",
  },
] satisfies ReactComponentProps<typeof FeatureGrid>["features"];

const chartPageDemoTabs = [
  {
    value: "line",
    label: "Line",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Time-Series Line Chart"
        description="Operational throughput over UTC time with null gap handling and controlled selection."
        code={lineCode}
      >
        <LineChartDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "bar",
    label: "Bar",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Categorical Bar Chart"
        description="Multi-series regional request volume comparing total served and edge-cached traffic."
        code={barCode}
      >
        <BarChartDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "area",
    label: "Area",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Time-Series Area Chart"
        description="Gradient-filled area geometry over UTC time with gap fidelity and hover crosshairs."
        code={areaCode}
      >
        <AreaChartDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "pie",
    label: "Pie",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Proportional Pie Chart"
        description="Categorical share breakdown with interactive slice legend toggles, percentage tooltips, and accessible table view."
        code={pieCode}
      >
        <PieChartDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "range",
    label: "Range",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Range Envelope Chart"
        description="Min-max shaded band with optional center line via minKey and maxKey on ChartSeries."
        code={rangeCode}
      >
        <RangeChartDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "composition",
    label: "Combo & Layouts",
    group: "Geometries",
    demo: (
      <DemoWrapper
        title="Multi-Axis Combo & Stacking Layouts"
        description="Pair per-series bar/line geometries across left and right axes, or toggle grouped, stacked, and 100% bar and area modes."
        code={compositionCode}
      >
        <React.Suspense fallback={<div className="min-h-80" />}>
          <ChartCompositionDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "scatter",
    label: "Scatter",
    group: "Geometries",
    demo: (
      <DemoWrapper
        title="Numeric Scatter Plot"
        description="Item-level numeric X/Y inspection with distinct marker shapes, coincident coordinates, zero baseline, and null tolerance."
        code={scatterCode}
      >
        <React.Suspense fallback={<div className="min-h-80" />}>
          <ChartScatterDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "candlestick",
    label: "Candlestick",
    group: "Geometries",
    demo: (
      <DemoWrapper
        title="OHLC Candlestick Chart"
        description="Validated open/high/low/close candles with non-color hollow vs solid direction cues and halt gap handling."
        code={candlestickCode}
      >
        <React.Suspense fallback={<div className="min-h-80" />}>
          <ChartCandlestickDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "heatmap",
    label: "Heatmap",
    group: "Geometries",
    demo: (
      <DemoWrapper
        title="Categorical Heatmap Matrix"
        description="Two-axis matrix configured via yKey and heatmapVisualMap, distinguishing zero values from dashed missing cells."
        code={heatmapCode}
      >
        <React.Suspense fallback={<div className="min-h-80" />}>
          <ChartHeatmapDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "radar",
    label: "Radar",
    group: "Geometries",
    demo: (
      <DemoWrapper
        title="Multi-Indicator Radar Chart"
        description="Bounded indicator spokes via radarIndicators with non-color line dash/marker differentiation and legend toggles."
        code={radarCode}
      >
        <React.Suspense fallback={<div className="min-h-80" />}>
          <ChartRadarDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "annotations",
    label: "Annotations",
    group: "Interactions",
    demo: (
      <DemoWrapper
        title="Independent Chart Annotations"
        description="Overlay horizontal thresholds, x-axis event markers, and shaded regions independently of user selection."
        code={annotationsCode}
      >
        <React.Suspense fallback={<div className="min-h-80" />}>
          <ChartAnnotationDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "linked-viewport",
    label: "Linked & Brush",
    group: "Interactions",
    demo: (
      <DemoWrapper
        title="Brush, Wheel Zoom & Linked Viewports"
        description="Brush a range, zoom with the wheel or double-click reset, and mirror crosshairs and viewports across peer charts via createChartSync()."
        code={linkedViewportCode}
      >
        <React.Suspense fallback={<div className="min-h-96" />}>
          <ChartLinkedViewportDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "streaming",
    label: "Streaming",
    group: "Interactions",
    demo: (
      <DemoWrapper
        title="Streaming Append & Follow Latest"
        description="Append local batches with a trailing followLatest window, pause follow on manual pan or brush, and resume to the live edge."
        code={streamingCode}
      >
        <React.Suspense fallback={<div className="min-h-96" />}>
          <ChartStreamingDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "operations",
    label: "Operations",
    group: "Dashboard",
    demo: (
      <DemoWrapper
        title="Operations Telemetry Dashboard"
        description="Coordinated KPIs, synchronized throughput and p95 latency charts sharing host selection state, and a bucket drilldown table."
        code={operationsCode}
      >
        <React.Suspense fallback={<div className="min-h-80" />}>
          <OperationsDashboardDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "dense-data",
    label: "Dense Data",
    group: "Dashboard",
    demo: (
      <DemoWrapper
        title="Bounded 10.37M-Reading Scale Fixture"
        description="Analytic synthetic ChartDataSource serving bounded projections and exact paginated 1-second readings with gaps and spikes."
        code={denseDataCode}
      >
        <React.Suspense fallback={<div className="min-h-80" />}>
          <DenseDataDemo />
        </React.Suspense>
      </DemoWrapper>
    ),
  },
  {
    value: "legend",
    label: "Interactive Legend",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Interactive Legend & Emphasis"
        description="Toggle Cartesian series or pie slices with native pressed-state buttons, emphasize on hover or keyboard focus, inspect the all-hidden state, and verify raw columns remain intact in View data."
        code={legendCode}
      >
        <LegendInteractionDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "loading-empty",
    label: "Loading & Empty",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Loading and Empty States"
        description="Toggle between loading, empty, and populated states with reserved height to avoid layout shift."
        code={loadingEmptyCode}
      >
        <LoadingEmptyDemo />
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
        description="Long cluster names, null collector gaps, zero values, and large magnitudes inside a max-w-xs container."
        code={stressCode}
      >
        <StressDemo />
      </DemoWrapper>
    ),
  },
] satisfies ReactComponentProps<typeof DemoTabs>["tabs"];

const chartPageShortcuts = [
  {
    keys: "Tab",
    group: "Focus",
    description:
      "Move between chart controls, interactive legend buttons, the focusable plot surface, and data actions. Focusing a visible legend button emphasizes that series or slice without toggling it.",
  },
  {
    keys: "ArrowUp / ArrowDown",
    group: "Inspection",
    description:
      "Step keyboard point inspection across data points on the focused plot and announce date, series names, values, and missing readings.",
  },
  {
    keys: "Home / End",
    group: "Inspection",
    description:
      "Jump keyboard point inspection to the first or last visible data point.",
  },
  {
    keys: "Enter",
    group: "Inspection",
    description: "Pin the currently inspected point as the active selection.",
  },
  {
    keys: "Shift + Enter",
    group: "Inspection",
    description:
      "Capture two range endpoints in sequence to commit a time range selection without pointer drag.",
  },
  {
    keys: "Enter / Space",
    group: "Legend",
    description:
      "Toggle the focused series or pie slice on or off (aria-pressed) while keeping View data table columns unchanged.",
  },
  {
    keys: "+ / −",
    group: "Zoom",
    description: "Zoom in or out while the plot has focus.",
  },
  {
    keys: "Left / Right",
    group: "Zoom",
    description: "Pan a zoomed plot left or right while it has focus.",
  },
  {
    keys: "0 / Escape",
    group: "Zoom",
    description: "Reset the viewport with 0 or clear selection with Escape.",
  },
  {
    keys: "Enter / Space",
    group: "Actions",
    description:
      "Activate a focused toolbar button such as Reset, Brush, Resume follow, or View data.",
  },
] satisfies ReactComponentProps<typeof KeyboardShortcuts>["shortcuts"];

const chartPageAPISections = [
  {
    title: "KiraChart",
    props: [
      {
        prop: "type",
        type: '"line" | "bar" | "area" | "pie" | "range" | "combo" | "scatter" | "candlestick" | "heatmap" | "radar"',
        default: "-",
        description:
          "Visualization geometry. Use combo with per-series ChartSeries.geometry for mixed bar, line, and area plots.",
      },
      {
        prop: "title",
        type: "string",
        default: "-",
        description: "Accessible chart title displayed in the card header.",
      },
      {
        prop: "description",
        type: "string",
        default: "-",
        description: "Optional subtitle describing scope, cadence, or units.",
      },
      {
        prop: "xKey",
        type: "string",
        default: "-",
        description: "Row key used for the horizontal axis values.",
      },
      {
        prop: "xType",
        type: '"category" | "time"',
        default: '"category"',
        description: "Axis scale mode. Use time for epoch-ms timestamps.",
      },
      {
        prop: "yKey",
        type: "string",
        default: '"y"',
        description:
          'Category row key for the vertical axis on type="heatmap" charts.',
      },
      {
        prop: "series",
        type: "readonly ChartSeries[]",
        default: "-",
        description:
          "Series definitions specifying stable data keys, labels, optional semantic colors, axis/stack/geometry, or range/OHLC keys.",
      },
      {
        prop: "data",
        type: "readonly ChartRow[]",
        default: "-",
        description:
          "Inline rows for client-side charts. Dense local time series are downsampled automatically while View data stays exact.",
      },
      {
        prop: "source",
        type: "ChartDataSource",
        default: "-",
        description:
          "Async bounded data source for remote projections and paginated drilldowns.",
      },
      {
        prop: "loading",
        type: "boolean",
        default: "false",
        description:
          "Displays an accessible loading state without collapsing layout height.",
      },
      {
        prop: "timeZone",
        type: "string",
        default: '"UTC"',
        description:
          "IANA time zone used to format epoch-ms timestamps when xType is time.",
      },
      {
        prop: "formatValue",
        type: "(value: number) => string",
        default: "-",
        description:
          "Formatter for y-axis ticks, tooltips, and selection readouts.",
      },
      {
        prop: "selection",
        type: "ChartSelection | null",
        default: "-",
        description:
          "Controlled point or range selection shared across host charts.",
      },
      {
        prop: "onSelectionChange",
        type: "(selection: ChartSelection | null) => void",
        default: "-",
        description:
          "Callback fired when the user selects a point, brushes a range, or clears selection.",
      },
      {
        prop: "annotations",
        type: "readonly ChartAnnotation[]",
        default: "-",
        description:
          "Independent threshold lines, x-axis events or point markers, and shaded regions kept separate from selection.",
      },
      {
        prop: "axes",
        type: "readonly ChartAxis[]",
        default: "-",
        description:
          "Named y-axis definitions (left/right position, label, and per-axis formatValue) targeted by ChartSeries.axis.",
      },
      {
        prop: "layout",
        type: '"grouped" | "stacked" | "percent"',
        default: '"grouped"',
        description:
          "Series stacking mode for bar and area charts (percent normalizes each axis and stack group to 100%).",
      },
      {
        prop: "brush",
        type: "boolean",
        default: "false",
        description:
          "Adds a brush toggle on time charts to drag-select a time range and zoom to selection.",
      },
      {
        prop: "wheelZoom",
        type: "boolean",
        default: "false",
        description:
          "Enables unmodified mouse-wheel zooming on time charts (Ctrl+wheel remains supported when false).",
      },
      {
        prop: "maxGapMs",
        type: "number",
        default: "-",
        description:
          "Breaks lines on local time charts when adjacent timestamps exceed this interval in milliseconds.",
      },
      {
        prop: "viewport",
        type: "ChartRange | null",
        default: "-",
        description: "Controlled epoch-ms visible time window for time charts.",
      },
      {
        prop: "onViewportChange",
        type: "(range: ChartRange) => void",
        default: "-",
        description:
          "Callback fired when the user pans, zooms, brushes, or resets the time viewport.",
      },
      {
        prop: "sync",
        type: "ChartSync",
        default: "-",
        description:
          "Shared synchronization bus from createChartSync() linking hover crosshairs and time viewports across peer charts.",
      },
      {
        prop: "followLatest",
        type: "ChartFollowLatest",
        default: "-",
        description:
          "Local time-chart streaming window ({ windowMs, maxPoints? }) that tracks appended readings until manual pan or brush.",
      },
      {
        prop: "radarIndicators",
        type: "RadarIndicatorBoundsMap",
        default: "-",
        description:
          'Optional per-indicator bounds ({ min?, max, label? }) keyed by row xKey value for type="radar".',
      },
      {
        prop: "heatmapVisualMap",
        type: "HeatmapVisualMapConfig",
        default: "-",
        description:
          'Optional continuous color-scale configuration for type="heatmap" (show, min, max, calculable, inRangeColors).',
      },
      {
        prop: "palette",
        type: '"theme" | "colorblind"',
        default: '"theme"',
        description:
          "Color palette preset. Use colorblind for color-vision-safe series colors paired with non-color stroke and marker encodings.",
      },
      {
        prop: "hiddenSeries",
        type: "readonly string[]",
        default: "-",
        description:
          "Controlled list of hidden series keys (or pie slice IDs) synchronized with interactive legend buttons.",
      },
      {
        prop: "defaultHiddenSeries",
        type: "readonly string[]",
        default: "-",
        description:
          "Initial hidden series keys (or pie slice IDs) when legend visibility is uncontrolled.",
      },
      {
        prop: "onHiddenSeriesChange",
        type: "(hiddenSeries: readonly string[]) => void",
        default: "-",
        description:
          "Callback fired when legend toggles update the hidden series or pie slice set.",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes applied to the root container.",
      },
    ],
  },
  {
    title: "ChartSparkline",
    props: [
      {
        prop: "data",
        type: "readonly number[]",
        default: "-",
        description: "Values in draw order.",
      },
      {
        prop: "color",
        type: "string",
        default: "-",
        description: "CSS color or theme token for the line and area.",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Layout classes for the compact plot.",
      },
    ],
  },
  {
    title: "ChartSeries",
    props: [
      {
        prop: "key",
        type: "string",
        default: "-",
        description:
          "Property name in each ChartRow containing the numeric value or null, also used as the stable identity for interactive legend visibility.",
      },
      {
        prop: "label",
        type: "string",
        default: "-",
        description:
          "Human-readable series label shown in interactive legend buttons and shared tooltips.",
      },
      {
        prop: "color",
        type: "string",
        default: "-",
        description:
          "Optional CSS token or color value (for example var(--chart-1)).",
      },
      {
        prop: "axis",
        type: "string",
        default: "-",
        description: "Targets a ChartAxis.id when rendering multiple y-axes.",
      },
      {
        prop: "geometry",
        type: '"line" | "bar" | "area"',
        default: "-",
        description:
          'Per-series geometry override used with type="combo" charts.',
      },
      {
        prop: "stack",
        type: "string",
        default: "-",
        description:
          "Optional stack group identifier for stacked or percent bar/area series.",
      },
      {
        prop: "minKey",
        type: "string",
        default: "-",
        description:
          'Lower bound row key for type="range" charts (defaults to key).',
      },
      {
        prop: "maxKey",
        type: "string",
        default: "-",
        description: 'Upper bound row key for type="range" charts.',
      },
      {
        prop: "openKey",
        type: "string",
        default: '"open"',
        description: 'Opening price row key for type="candlestick" charts.',
      },
      {
        prop: "highKey",
        type: "string",
        default: '"high"',
        description: 'High price row key for type="candlestick" charts.',
      },
      {
        prop: "lowKey",
        type: "string",
        default: '"low"',
        description: 'Low price row key for type="candlestick" charts.',
      },
      {
        prop: "closeKey",
        type: "string",
        default: '"close"',
        description:
          'Closing price row key for type="candlestick" charts (falls back to key).',
      },
    ],
  },
  {
    title: "ChartAnnotation",
    props: [
      {
        prop: "threshold",
        type: '{ type: "threshold"; label: string; value: number; axis?: string }',
        default: "-",
        description:
          "Horizontal reference line on the named axis, or the first visible axis by default.",
      },
      {
        prop: "event",
        type: '{ type: "event"; label: string; x: number | string; y?: number }',
        default: "-",
        description:
          "Vertical event line at x, or a point marker when y is also supplied.",
      },
      {
        prop: "region",
        type: '{ type: "region"; label: string; start: number | string; end: number | string }',
        default: "-",
        description:
          "Shaded interval spanning start through end on the x-axis.",
      },
    ],
  },
  {
    title: "ChartAxis",
    props: [
      {
        prop: "id",
        type: "string",
        default: "-",
        description: "Stable axis identifier referenced by ChartSeries.axis.",
      },
      {
        prop: "label",
        type: "string",
        default: "-",
        description: "Optional axis title displaying metric or unit.",
      },
      {
        prop: "position",
        type: '"left" | "right"',
        default: '"left"',
        description: "Side of the plot where the axis is rendered.",
      },
      {
        prop: "formatValue",
        type: "(value: number) => string",
        default: "-",
        description:
          "Per-axis tick and tooltip formatter overriding the chart-level formatValue.",
      },
    ],
  },
  {
    title: "ChartFollowLatest & ChartSync",
    props: [
      {
        prop: "windowMs",
        type: "number",
        default: "-",
        description:
          "ChartFollowLatest trailing visible span in milliseconds anchored to the latest timestamp.",
      },
      {
        prop: "maxPoints",
        type: "number",
        default: "-",
        description:
          "Optional ChartFollowLatest retention cap for newest local readings.",
      },
      {
        prop: "createChartSync()",
        type: "() => ChartSync",
        default: "-",
        description:
          "Creates a shared pub/sub bus (subscribe, publish) passed to sibling charts via sync.",
      },
    ],
  },
  {
    title: "RadarIndicatorBounds & HeatmapVisualMapConfig",
    props: [
      {
        prop: "RadarIndicatorBounds",
        type: "{ min?: number; max: number; label?: string }",
        default: "-",
        description:
          "Bounds and optional display label for each indicator in radarIndicators.",
      },
      {
        prop: "HeatmapVisualMapConfig",
        type: "{ show?: boolean; min?: number; max?: number; calculable?: boolean; inRangeColors?: readonly string[] }",
        default: "-",
        description:
          "Scale endpoints, visibility, drag handles, and color ramp for heatmapVisualMap.",
      },
    ],
  },
  {
    title: "ChartDataSource",
    props: [
      {
        prop: "range",
        type: "ChartRange",
        default: "-",
        description:
          "Total available epoch-ms bounds { start, end } for the remote dataset.",
      },
      {
        prop: "load",
        type: "(query: ChartQuery) => Promise<readonly ChartRow[]>",
        default: "-",
        description:
          "Loads bounded bucket rows (optionally including bucketEnd epoch-ms) for the viewport range and resolution.",
      },
      {
        prop: "loadPage",
        type: "(query: ChartRange & { offset: number; limit: number; signal: AbortSignal }) => Promise<ChartPage>",
        default: "-",
        description: "Loads exact paginated raw readings for a selected range.",
      },
    ],
  },
  {
    title: "ChartSelection",
    props: [
      {
        prop: "point",
        type: '{ type: "point"; x: string | number }',
        default: "-",
        description: "Single selected category label or epoch-ms timestamp.",
      },
      {
        prop: "range",
        type: '{ type: "range"; start: number; end: number }',
        default: "-",
        description: "Selected epoch-ms time range inclusive of start and end.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof APIReference>["sections"];

const chartPageChangelogEntries = [
  {
    version: "1.3.1",
    date: "9 December 2026",
    changes: [
      {
        type: "fixed",
        title:
          "Renderer recovery, sparkline load error guard, and single-module cleanup",
        description:
          "Cleared rendererFailed when a subsequent ECharts module load succeeds, guarded ChartSparkline dynamic import rejections, and removed internal test-only chart exports and unit test files.",
      },
    ],
  },
  {
    version: "1.3.0",
    date: "4 December 2026",
    changes: [
      {
        type: "added",
        title: "Annotations, Brush, Linked Viewports & Streaming Follow-Latest",
        description:
          "Added independent annotations (threshold, event, region), time-axis brush and wheelZoom gestures, controlled viewport/onViewportChange, createChartSync() peer linking, maxGapMs cadence breaks, and local streaming followLatest.",
      },
      {
        type: "added",
        title: "Multi-Axis Composition, Stacking & Extra Geometries",
        description:
          "Added multi-axis definitions (axes), grouped/stacked/percent layouts, bar-line combo charts, and lazy-loaded scatter, OHLC candlestick, heatmap (yKey, heatmapVisualMap), and radar (radarIndicators) geometries.",
      },
      {
        type: "added",
        title: "Keyboard Point Inspection & Controlled Legend Visibility",
        description:
          "Added ArrowUp/ArrowDown and Home/End point inspection, Enter point pinning, Shift+Enter two-endpoint range capture, and controlled hiddenSeries/defaultHiddenSeries/onHiddenSeriesChange legend props.",
      },
    ],
  },
  {
    version: "1.2.0",
    date: "4 December 2026",
    changes: [
      {
        type: "added",
        title: "Interactive Legend Toggles & Emphasis",
        description:
          "Enabled native aria-pressed legend buttons by default for Cartesian series (keyed by ChartSeries.key) and pie slices, with hover and keyboard focus emphasis, stable colors and dash styles across toggles, an all-hidden state, and unaffected View data table columns.",
      },
      {
        type: "changed",
        title: "Shared Tooltip & Crosshair Regression Coverage",
        description:
          "Verified shared-x tooltip readouts across category, time, and range charts (including zero values, explicit null gaps, duplicate series labels, and range center lines) while preserving pie item tooltips.",
      },
    ],
  },
  {
    version: "1.1.0",
    date: "3 December 2026",
    changes: [
      {
        type: "added",
        title: "Area, Pie, and Range Chart Types",
        description:
          "Added area, pie, and range (minKey/maxKey band with optional center line) chart geometries, slice legends, range tooltips, and table formatting.",
      },
      {
        type: "changed",
        title: "Replay-on-Open Animations & Geometry-Matched Loading States",
        description:
          "Replays quartic-out entrance animations whenever a chart is opened or revealed, with staggered bars/series, reduced-motion opacity fallback, and geometry-specific loading skeletons for line, bar, area, pie, and range.",
      },
      {
        type: "fixed",
        title: "Line Disappearing on Hover with OKLCH Theme Tokens",
        description:
          "Normalized CSS Color 4 tokens (such as oklch) to zrender-compatible rgb/rgba values and preserved explicit emphasis line strokes so hovered lines stay visible.",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "3 December 2026",
    changes: [
      {
        type: "added",
        title: "Initial KiraChart Documentation & Operations Dashboard",
        description:
          "Added Line, Bar, synchronized Operations dashboard, Loading/Empty, Stress Cases, and 10.37M-reading analytic scale fixture demos.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof Changelog>["entries"];
