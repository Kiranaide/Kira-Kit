import * as React from "react";
import {
  KiraChart,
  type ChartRow,
  type ChartSeries,
  type ChartType,
} from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import {
  TRAFFIC_SHARE_DATA,
  TRAFFIC_SHARE_SERIES,
  formatLatencyMs,
  formatRps,
} from "@/components/docs/chart/chart-demo-data";

type LegendDemoMode = "line" | "bar" | "pie" | "range";

interface LegendDemoOption {
  readonly id: LegendDemoMode;
  readonly label: string;
}

const LEGEND_DEMO_OPTIONS: readonly LegendDemoOption[] = [
  { id: "line", label: "Multi-Series Line" },
  { id: "bar", label: "Category Bar" },
  { id: "pie", label: "Pie Slices" },
  { id: "range", label: "Range Envelopes" },
];

const MULTI_LINE_SERIES: readonly ChartSeries[] = [
  { key: "edgeServed", label: "Edge Served", color: "var(--chart-1)" },
  { key: "originFill", label: "Origin Fill", color: "var(--chart-2)" },
  { key: "blockedWaf", label: "Blocked (WAF)", color: "var(--chart-4)" },
];

const MULTI_LINE_DATA: readonly ChartRow[] = [
  {
    timestamp: Date.UTC(2026, 10, 27, 12, 0),
    edgeServed: 2420,
    originFill: 610,
    blockedWaf: 84,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 12, 30),
    edgeServed: 2580,
    originFill: 645,
    blockedWaf: 0,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 13, 0),
    edgeServed: 2710,
    originFill: 690,
    blockedWaf: 112,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 13, 30),
    edgeServed: 2640,
    originFill: 675,
    blockedWaf: 95,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 14, 0),
    edgeServed: null,
    originFill: null,
    blockedWaf: null,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 14, 30),
    edgeServed: 2890,
    originFill: 740,
    blockedWaf: 140,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 15, 0),
    edgeServed: 3180,
    originFill: 820,
    blockedWaf: 215,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 15, 30),
    edgeServed: 3040,
    originFill: 775,
    blockedWaf: 162,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 16, 0),
    edgeServed: 2810,
    originFill: 705,
    blockedWaf: 0,
  },
];

const POOL_BAR_SERIES: readonly ChartSeries[] = [
  { key: "primaryPool", label: "Primary Pool", color: "var(--chart-1)" },
  { key: "standbyPool", label: "Standby Pool", color: "var(--chart-3)" },
  { key: "canaryPool", label: "Canary Pool", color: "var(--chart-5)" },
];

const POOL_BAR_DATA: readonly ChartRow[] = [
  { region: "us-east", primaryPool: 148, standbyPool: 64, canaryPool: 18 },
  { region: "eu-west", primaryPool: 134, standbyPool: 58, canaryPool: 0 },
  { region: "ap-south", primaryPool: 92, standbyPool: null, canaryPool: 11 },
  { region: "ap-northeast", primaryPool: 118, standbyPool: 49, canaryPool: 14 },
];

const DUAL_RANGE_SERIES: readonly ChartSeries[] = [
  {
    key: "edgeP50",
    minKey: "edgeP10",
    maxKey: "edgeP95",
    label: "Edge PoP (p10–p95)",
    color: "var(--chart-2)",
  },
  {
    key: "originP50",
    minKey: "originP10",
    maxKey: "originP95",
    label: "Origin Shield (p10–p95)",
    color: "var(--chart-1)",
  },
];

const DUAL_RANGE_DATA: readonly ChartRow[] = [
  {
    timestamp: Date.UTC(2026, 10, 27, 12, 0),
    edgeP10: 12.4,
    edgeP50: 21.8,
    edgeP95: 42.6,
    originP10: 34.2,
    originP50: 54.0,
    originP95: 91.5,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 13, 0),
    edgeP10: 13.1,
    edgeP50: 23.5,
    edgeP95: 47.2,
    originP10: 36.8,
    originP50: 58.4,
    originP95: 98.1,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 14, 0),
    edgeP10: null,
    edgeP50: null,
    edgeP95: null,
    originP10: null,
    originP50: null,
    originP95: null,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 15, 0),
    edgeP10: 15.2,
    edgeP50: 28.4,
    edgeP95: 61.8,
    originP10: 41.0,
    originP50: 66.2,
    originP95: 118.4,
  },
  {
    timestamp: Date.UTC(2026, 10, 27, 16, 0),
    edgeP10: 13.6,
    edgeP50: 24.1,
    edgeP95: 49.0,
    originP10: 35.5,
    originP50: 55.8,
    originP95: 94.2,
  },
];

interface LegendChartConfig {
  readonly type: ChartType;
  readonly title: string;
  readonly description: string;
  readonly xKey: string;
  readonly xType: "category" | "time";
  readonly series: readonly ChartSeries[];
  readonly data: readonly ChartRow[];
  readonly formatValue: (value: number) => string;
  readonly guidance: string;
}

function formatKPerMin(value: number): string {
  return `${value.toLocaleString("en-US")}k/min`;
}

function formatMillions(value: number): string {
  return `${value.toFixed(1)}M`;
}

function resolveLegendChartConfig(mode: LegendDemoMode): LegendChartConfig {
  if (mode === "bar") {
    return {
      type: "bar",
      title: "Regional Pool Throughput",
      description:
        "Toggle pools on or off in the legend. Zero and null cells remain distinct in shared tooltips and View data.",
      xKey: "region",
      xType: "category",
      series: POOL_BAR_SERIES,
      data: POOL_BAR_DATA,
      formatValue: formatKPerMin,
      guidance:
        "Hover or Tab to a pool in the legend to emphasize its bars; press Enter or Space to toggle visibility.",
    };
  }

  if (mode === "pie") {
    return {
      type: "pie",
      title: "Ingress Protocol Share",
      description:
        "Slice-keyed legend buttons toggle individual protocols while keeping slice colors and View data rows intact.",
      xKey: "protocol",
      xType: "category",
      series: TRAFFIC_SHARE_SERIES,
      data: TRAFFIC_SHARE_DATA,
      formatValue: formatMillions,
      guidance:
        "Toggle every protocol slice off to inspect the all-hidden state, then press any legend button to restore it.",
    };
  }

  if (mode === "range") {
    return {
      type: "range",
      title: "Edge vs Origin Latency Envelopes",
      description:
        "Each legend toggle hides or restores both the p10–p95 band and its p50 median line across the null outage gap.",
      xKey: "timestamp",
      xType: "time",
      series: DUAL_RANGE_SERIES,
      data: DUAL_RANGE_DATA,
      formatValue: formatLatencyMs,
      guidance:
        "Focus or hover a range legend item to emphasize its band and median without changing visibility.",
    };
  }

  return {
    type: "line",
    title: "Edge Traffic Breakdown",
    description:
      "Multi-series UTC throughput with explicit zero readings, a collector drain gap, and interactive legend controls.",
    xKey: "timestamp",
    xType: "time",
    series: MULTI_LINE_SERIES,
    data: MULTI_LINE_DATA,
    formatValue: formatRps,
    guidance:
      "Hover or Tab-focus a legend button to emphasize one series; click or press Space/Enter to hide it without removing columns from View data.",
  };
}

export function LegendInteractionDemo() {
  const [mode, setMode] = React.useState<LegendDemoMode>("line");
  const config = resolveLegendChartConfig(mode);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <fieldset
          aria-label="Legend demo geometry"
          className="flex flex-wrap items-center gap-2"
        >
          {LEGEND_DEMO_OPTIONS.map((option) => (
            <Button
              key={option.id}
              size="sm"
              variant={mode === option.id ? "default" : "outline"}
              aria-pressed={mode === option.id}
              className="pointer-coarse:min-h-11"
              onClick={() => setMode(option.id)}
            >
              {option.label}
            </Button>
          ))}
        </fieldset>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {config.guidance}
        </p>
      </div>

      <div className="min-h-80">
        <KiraChart
          type={config.type}
          title={config.title}
          description={config.description}
          xKey={config.xKey}
          xType={config.xType}
          timeZone="UTC"
          series={config.series}
          data={config.data}
          formatValue={config.formatValue}
          className="min-w-0"
        />
      </div>
    </div>
  );
}
