import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  KiraChart,
  type ChartAxis,
  type ChartRow,
  type ChartSeries,
  type ChartSeriesLayout,
  type HeatmapVisualMapConfig,
  type RadarIndicatorBoundsMap,
} from "@/components/ui/chart";

type CompositionMode = "combo" | "bar" | "area";

const COMPOSITION_MODES: readonly {
  readonly id: CompositionMode;
  readonly label: string;
}[] = [
  { id: "combo", label: "Dual-Axis Combo" },
  { id: "bar", label: "Bar Layouts" },
  { id: "area", label: "Area Layouts" },
];

const LAYOUT_OPTIONS: readonly {
  readonly id: ChartSeriesLayout;
  readonly label: string;
}[] = [
  { id: "grouped", label: "Grouped" },
  { id: "stacked", label: "Stacked" },
  { id: "percent", label: "100% Stacked" },
];

function formatKRequests(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")}k/min`;
}

function formatMs(value: number): string {
  return `${value.toFixed(1)} ms`;
}

function formatUsd(value: number): string {
  return `$${value.toFixed(2)}`;
}

function formatErrorRate(value: number): string {
  return `${value.toFixed(1)}%`;
}

function formatScore(value: number): string {
  return `${Math.round(value)}`;
}

const COMBO_AXES: readonly ChartAxis[] = [
  {
    id: "volume",
    label: "Volume (k/min)",
    position: "left",
    formatValue: formatKRequests,
  },
  {
    id: "latency",
    label: "p95 Latency",
    position: "right",
    formatValue: formatMs,
  },
];

const COMBO_SERIES: readonly ChartSeries[] = [
  {
    key: "served",
    label: "Edge Served",
    color: "var(--chart-1)",
    axis: "volume",
    geometry: "bar",
    stack: "requests",
  },
  {
    key: "origin",
    label: "Origin Fill",
    color: "var(--chart-3)",
    axis: "volume",
    geometry: "bar",
    stack: "requests",
  },
  {
    key: "p95",
    label: "p95 Latency",
    color: "var(--chart-2)",
    axis: "latency",
    geometry: "line",
  },
];

const COMBO_DATA: readonly ChartRow[] = [
  { region: "us-east", served: 142, origin: 34, p95: 28.4 },
  { region: "us-west", served: 118, origin: 26, p95: 24.1 },
  { region: "eu-west", served: 131, origin: 39, p95: 32.8 },
  { region: "ap-south", served: 89, origin: 22, p95: 41.2 },
  { region: "ap-northeast", served: 108, origin: 29, p95: 30.5 },
];

const LAYOUT_SERIES: readonly ChartSeries[] = [
  { key: "edge", label: "Edge Cache", color: "var(--chart-1)" },
  { key: "shield", label: "Origin Shield", color: "var(--chart-2)" },
  { key: "compute", label: "Compute", color: "var(--chart-4)" },
];

const LAYOUT_DATA: readonly ChartRow[] = [
  { bucket: "08:00", edge: 120, shield: 48, compute: 22 },
  { bucket: "10:00", edge: 156, shield: 61, compute: 31 },
  { bucket: "12:00", edge: 184, shield: 74, compute: 0 },
  { bucket: "14:00", edge: null, shield: null, compute: null },
  { bucket: "16:00", edge: 168, shield: 58, compute: 29 },
  { bucket: "18:00", edge: 144, shield: 45, compute: 19 },
];

function CompositionControls({
  mode,
  layout,
  onModeChange,
  onLayoutChange,
}: {
  mode: CompositionMode;
  layout: ChartSeriesLayout;
  onModeChange: (next: CompositionMode) => void;
  onLayoutChange: (next: ChartSeriesLayout) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <fieldset
        aria-label="Composition mode"
        className="flex flex-wrap items-center gap-2"
      >
        {COMPOSITION_MODES.map((option) => (
          <Button
            key={option.id}
            type="button"
            size="sm"
            variant={mode === option.id ? "default" : "outline"}
            aria-pressed={mode === option.id}
            className="pointer-coarse:min-h-11"
            onClick={() => onModeChange(option.id)}
          >
            {option.label}
          </Button>
        ))}
      </fieldset>

      {mode !== "combo" && (
        <fieldset
          aria-label="Series stacking layout"
          className="flex flex-wrap items-center gap-1"
        >
          {LAYOUT_OPTIONS.map((option) => (
            <Button
              key={option.id}
              type="button"
              size="xs"
              variant={layout === option.id ? "secondary" : "ghost"}
              aria-pressed={layout === option.id}
              className="pointer-coarse:min-h-11"
              onClick={() => onLayoutChange(option.id)}
            >
              {option.label}
            </Button>
          ))}
        </fieldset>
      )}
    </div>
  );
}

export function ChartCompositionDemo() {
  const [mode, setMode] = React.useState<CompositionMode>("combo");
  const [layout, setLayout] = React.useState<ChartSeriesLayout>("stacked");

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <CompositionControls
        mode={mode}
        layout={layout}
        onModeChange={setMode}
        onLayoutChange={setLayout}
      />

      <div className="min-h-80">
        {mode === "combo" ? (
          <KiraChart
            type="combo"
            title="Regional Volume vs Tail Latency"
            description="Stacked request bars on the left axis paired with a p95 latency line on the right axis."
            xKey="region"
            xType="category"
            axes={COMBO_AXES}
            layout="stacked"
            series={COMBO_SERIES}
            data={COMBO_DATA}
            formatValue={formatKRequests}
            className="min-w-0"
          />
        ) : (
          <KiraChart
            type={mode}
            layout={layout}
            title={
              mode === "bar"
                ? "Traffic Mix by Tier (Bar)"
                : "Traffic Mix by Tier (Area)"
            }
            description="Switch between grouped, stacked, and 100% normalized modes with preserved zero and null gaps."
            xKey="bucket"
            xType="category"
            series={LAYOUT_SERIES}
            data={LAYOUT_DATA}
            formatValue={formatKRequests}
            className="min-w-0"
          />
        )}
      </div>
    </div>
  );
}

const SCATTER_SERIES: readonly ChartSeries[] = [
  { key: "edgePop", label: "Edge PoP (ms)", color: "var(--chart-1)" },
  { key: "originPool", label: "Origin Pool (ms)", color: "var(--chart-2)" },
];

const SCATTER_DATA: readonly ChartRow[] = [
  { concurrency: 0, edgePop: 11.2, originPool: 28.5 },
  { concurrency: 25, edgePop: 14.8, originPool: 34.0 },
  { concurrency: 50, edgePop: 18.4, originPool: 41.6 },
  { concurrency: 50, edgePop: 19.1, originPool: 43.2 },
  { concurrency: 75, edgePop: 22.9, originPool: null },
  { concurrency: 100, edgePop: 27.5, originPool: 56.4 },
  { concurrency: 125, edgePop: 31.8, originPool: 64.9 },
  { concurrency: 150, edgePop: 38.2, originPool: 79.3 },
  { concurrency: 175, edgePop: 44.6, originPool: 92.0 },
  { concurrency: 200, edgePop: 52.1, originPool: 112.4 },
];

export function ChartScatterDemo() {
  return (
    <div className="min-h-80">
      <KiraChart
        type="scatter"
        title="Concurrency vs Response Latency"
        description="Numeric X/Y scatter with distinct series shapes, coincident coordinates, zero baseline, and missing points."
        xKey="concurrency"
        series={SCATTER_SERIES}
        data={SCATTER_DATA}
        formatValue={formatMs}
        className="min-w-0"
      />
    </div>
  );
}

const HOUR_MS = 3_600_000;
const CANDLE_ORIGIN = Date.UTC(2026, 11, 4, 9, 0);

const CANDLESTICK_SERIES: readonly ChartSeries[] = [
  {
    key: "close",
    label: "KIRA / USD",
    openKey: "open",
    highKey: "high",
    lowKey: "low",
    closeKey: "close",
  },
];

const CANDLESTICK_DATA: readonly ChartRow[] = [
  {
    timestamp: CANDLE_ORIGIN,
    open: 142.2,
    high: 145.6,
    low: 141.4,
    close: 144.8,
  },
  {
    timestamp: CANDLE_ORIGIN + HOUR_MS,
    open: 144.8,
    high: 147.2,
    low: 143.9,
    close: 146.5,
  },
  {
    timestamp: CANDLE_ORIGIN + 2 * HOUR_MS,
    open: 146.5,
    high: 146.9,
    low: 143.1,
    close: 143.8,
  },
  {
    timestamp: CANDLE_ORIGIN + 3 * HOUR_MS,
    open: 143.8,
    high: 145.0,
    low: 142.5,
    close: 143.8,
  },
  {
    timestamp: CANDLE_ORIGIN + 4 * HOUR_MS,
    open: null,
    high: null,
    low: null,
    close: null,
  },
  {
    timestamp: CANDLE_ORIGIN + 5 * HOUR_MS,
    open: 144.1,
    high: 148.4,
    low: 143.7,
    close: 147.9,
  },
  {
    timestamp: CANDLE_ORIGIN + 6 * HOUR_MS,
    open: 147.9,
    high: 149.3,
    low: 146.2,
    close: 146.8,
  },
  {
    timestamp: CANDLE_ORIGIN + 7 * HOUR_MS,
    open: 146.8,
    high: 151.1,
    low: 146.4,
    close: 150.4,
  },
];

export function ChartCandlestickDemo() {
  return (
    <div className="min-h-80">
      <KiraChart
        type="candlestick"
        title="Hourly Settlement Price (OHLC)"
        description="Hollow bullish and solid bearish candles with flat-doji cues, validated bounds, and a trading halt gap."
        xKey="timestamp"
        xType="time"
        timeZone="UTC"
        series={CANDLESTICK_SERIES}
        data={CANDLESTICK_DATA}
        formatValue={formatUsd}
        className="min-w-0"
      />
    </div>
  );
}

const HEATMAP_SERIES: readonly ChartSeries[] = [
  { key: "errorRate", label: "Error Rate" },
];

const HEATMAP_VISUAL_MAP: HeatmapVisualMapConfig = {
  min: 0,
  max: 5,
  calculable: true,
};

const HEATMAP_DATA: readonly ChartRow[] = [
  { window: "00:00", day: "Mon", errorRate: 0.4 },
  { window: "06:00", day: "Mon", errorRate: 0.9 },
  { window: "12:00", day: "Mon", errorRate: 2.1 },
  { window: "18:00", day: "Mon", errorRate: 1.4 },
  { window: "00:00", day: "Tue", errorRate: 0 },
  { window: "06:00", day: "Tue", errorRate: 1.2 },
  { window: "12:00", day: "Tue", errorRate: 3.4 },
  { window: "18:00", day: "Tue", errorRate: 2.0 },
  { window: "00:00", day: "Wed", errorRate: 0.6 },
  { window: "06:00", day: "Wed", errorRate: null },
  { window: "12:00", day: "Wed", errorRate: 4.6 },
  { window: "18:00", day: "Wed", errorRate: 1.8 },
  { window: "00:00", day: "Thu", errorRate: 0.3 },
  { window: "06:00", day: "Thu", errorRate: 0.8 },
  { window: "12:00", day: "Thu", errorRate: 1.9 },
  { window: "18:00", day: "Thu", errorRate: 1.1 },
];

export function ChartHeatmapDemo() {
  return (
    <div className="min-h-80">
      <KiraChart
        type="heatmap"
        title="Gateway Error Rate Matrix"
        description="Two-axis categorical grid distinguishing 0.0% cells from dashed missing maintenance windows."
        xKey="window"
        yKey="day"
        series={HEATMAP_SERIES}
        data={HEATMAP_DATA}
        heatmapVisualMap={HEATMAP_VISUAL_MAP}
        formatValue={formatErrorRate}
        className="min-w-0"
      />
    </div>
  );
}

const RADAR_SERIES: readonly ChartSeries[] = [
  { key: "edgeUs", label: "Edge US", color: "var(--chart-1)" },
  { key: "edgeEu", label: "Edge EU", color: "var(--chart-2)" },
  { key: "origin", label: "Origin Fallback", color: "var(--chart-4)" },
];

const RADAR_INDICATORS: RadarIndicatorBoundsMap = {
  throughput: { min: 0, max: 100, label: "Throughput" },
  latency: { min: 0, max: 100, label: "Latency SLA" },
  cacheHit: { min: 0, max: 100, label: "Cache Hit" },
  availability: { min: 0, max: 100, label: "Availability" },
  efficiency: { min: 0, max: 100, label: "Cost Score" },
  headroom: { min: 0, max: 100, label: "Headroom" },
};

const RADAR_DATA: readonly ChartRow[] = [
  { metric: "throughput", edgeUs: 94, edgeEu: 86, origin: 68 },
  { metric: "latency", edgeUs: 91, edgeEu: 88, origin: 62 },
  { metric: "cacheHit", edgeUs: 89, edgeEu: 82, origin: null },
  { metric: "availability", edgeUs: 99, edgeEu: 98, origin: 95 },
  { metric: "efficiency", edgeUs: 84, edgeEu: 79, origin: 74 },
  { metric: "headroom", edgeUs: 78, edgeEu: 85, origin: 90 },
];

export function ChartRadarDemo() {
  return (
    <div className="min-h-80">
      <KiraChart
        type="radar"
        title="Cluster Readiness Profile"
        description="Six bounded indicators across cluster tiers with distinct stroke styles, legend toggles, and null tolerance."
        xKey="metric"
        series={RADAR_SERIES}
        data={RADAR_DATA}
        radarIndicators={RADAR_INDICATORS}
        formatValue={formatScore}
        className="min-w-0"
      />
    </div>
  );
}
