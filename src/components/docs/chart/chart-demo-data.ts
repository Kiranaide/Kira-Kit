import type {
  ChartRow,
  ChartSelection,
  ChartSeries,
} from "@/components/ui/chart";
import {
  FIXTURE_GAP_WINDOWS,
  FIXTURE_ORIGIN_MS,
  FIXTURE_RANGE,
  FIXTURE_SPIKE_WINDOWS,
  queryScaleFixtureProjection,
} from "@/lib/chart-scale-fixture";
import { isNumberProp } from "@/lib/component-utils";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export function formatRps(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} req/s`;
}

export function formatLatencyMs(value: number): string {
  return `${value.toFixed(1)} ms`;
}

export function formatErrorPct(value: number): string {
  return `${value.toFixed(2)}%`;
}

export function formatCompactCount(value: number): string {
  return value.toLocaleString("en-US");
}

const UTC_STAMP_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

export function formatUtcStamp(epochMs: number): string {
  return `${UTC_STAMP_FORMATTER.format(new Date(epochMs))} UTC`;
}

export const THROUGHPUT_SERIES: readonly ChartSeries[] = [
  {
    key: "throughput",
    label: "Edge Throughput",
    color: "var(--chart-1)",
  },
];

export const LATENCY_SERIES: readonly ChartSeries[] = [
  {
    key: "p95Latency",
    label: "p95 Latency",
    color: "var(--chart-2)",
  },
];

export const MULTI_METRIC_SERIES: readonly ChartSeries[] = [
  {
    key: "throughput",
    label: "Throughput (req/s)",
    color: "var(--chart-1)",
  },
  {
    key: "p95Latency",
    label: "p95 Latency (ms)",
    color: "var(--chart-2)",
  },
];

export const REGION_BAR_SERIES: readonly ChartSeries[] = [
  {
    key: "served",
    label: "Served (k req/min)",
    color: "var(--chart-1)",
  },
  {
    key: "cached",
    label: "Edge Cached (k req/min)",
    color: "var(--chart-4)",
  },
];

export const REGION_BAR_DATA: readonly ChartRow[] = [
  { region: "us-east", served: 148, cached: 121 },
  { region: "us-west", served: 112, cached: 94 },
  { region: "eu-west", served: 134, cached: 109 },
  { region: "eu-central", served: 96, cached: 78 },
  { region: "ap-south", served: 84, cached: 63 },
  { region: "ap-northeast", served: 105, cached: 88 },
];

export const TRAFFIC_SHARE_SERIES: readonly ChartSeries[] = [
  {
    key: "share",
    label: "Traffic Share (M req/day)",
  },
];

export const TRAFFIC_SHARE_DATA: readonly ChartRow[] = [
  { protocol: "HTTP/3 (QUIC)", share: 48.4 },
  { protocol: "HTTP/2", share: 36.1 },
  { protocol: "WebSockets", share: 9.2 },
  { protocol: "gRPC", share: 4.8 },
  { protocol: "HTTP/1.1", share: 1.5 },
];

export const LATENCY_RANGE_SERIES: readonly ChartSeries[] = [
  {
    key: "p50",
    minKey: "p10",
    maxKey: "p95",
    label: "Edge Latency (p10–p95)",
    color: "var(--chart-2)",
  },
];

export const LATENCY_RANGE_DATA: readonly ChartRow[] = [
  { timestamp: Date.UTC(2026, 10, 27, 12, 0), p10: 14.2, p50: 24.5, p95: 46.8 },
  {
    timestamp: Date.UTC(2026, 10, 27, 12, 30),
    p10: 15.1,
    p50: 26.2,
    p95: 51.4,
  },
  { timestamp: Date.UTC(2026, 10, 27, 13, 0), p10: 14.8, p50: 25.0, p95: 48.9 },
  {
    timestamp: Date.UTC(2026, 10, 27, 13, 30),
    p10: 16.4,
    p50: 29.8,
    p95: 62.1,
  },
  { timestamp: Date.UTC(2026, 10, 27, 14, 0), p10: 17.9, p50: 33.4, p95: 74.5 },
  {
    timestamp: Date.UTC(2026, 10, 27, 14, 30),
    p10: null,
    p50: null,
    p95: null,
  },
  { timestamp: Date.UTC(2026, 10, 27, 15, 0), p10: 15.6, p50: 27.1, p95: 54.0 },
  {
    timestamp: Date.UTC(2026, 10, 27, 15, 30),
    p10: 14.9,
    p50: 25.8,
    p95: 49.7,
  },
  { timestamp: Date.UTC(2026, 10, 27, 16, 0), p10: 19.2, p50: 38.6, p95: 89.3 },
  {
    timestamp: Date.UTC(2026, 10, 27, 16, 30),
    p10: 16.8,
    p50: 31.2,
    p95: 67.4,
  },
  { timestamp: Date.UTC(2026, 10, 27, 17, 0), p10: 14.5, p50: 24.9, p95: 47.2 },
  {
    timestamp: Date.UTC(2026, 10, 27, 17, 30),
    p10: 13.8,
    p50: 23.4,
    p95: 44.1,
  },
];

const RECENT_ANCHOR_END = FIXTURE_ORIGIN_MS + 118 * DAY_MS + 18 * HOUR_MS;

export const LINE_DEMO_DATA: readonly ChartRow[] = queryScaleFixtureProjection({
  start: RECENT_ANCHOR_END - 6 * HOUR_MS,
  end: RECENT_ANCHOR_END,
  resolution: 36,
});

export interface OpsWindowPreset {
  readonly id: "6h" | "24h" | "7d";
  readonly label: string;
  readonly description: string;
  readonly rows: readonly ChartRow[];
}

export const OPS_WINDOW_PRESETS: readonly OpsWindowPreset[] = [
  {
    id: "6h",
    label: "6h",
    description:
      "Includes the 14:15 collector drain gap and 16:05 release surge.",
    rows: queryScaleFixtureProjection({
      start: RECENT_ANCHOR_END - 6 * HOUR_MS,
      end: RECENT_ANCHOR_END,
      resolution: 48,
    }),
  },
  {
    id: "24h",
    label: "24h",
    description: "Full diurnal traffic cycle across all edge regions (UTC).",
    rows: queryScaleFixtureProjection({
      start: RECENT_ANCHOR_END - 24 * HOUR_MS,
      end: RECENT_ANCHOR_END,
      resolution: 64,
    }),
  },
  {
    id: "7d",
    label: "7d",
    description: "Weekly weekday/weekend throughput modulation (UTC).",
    rows: queryScaleFixtureProjection({
      start: RECENT_ANCHOR_END - 7 * DAY_MS,
      end: RECENT_ANCHOR_END,
      resolution: 84,
    }),
  },
];

export interface OpsSummary {
  readonly avgThroughput: number | null;
  readonly peakLatency: number | null;
  readonly avgErrorRate: number | null;
  readonly coveragePct: number;
  readonly validBuckets: number;
  readonly totalBuckets: number;
}

export function getNumeric(row: ChartRow, key: string): number | null {
  const value = row[key];

  return isNumberProp(value) && Number.isFinite(value) ? value : null;
}

export function filterRowsBySelection(
  rows: readonly ChartRow[],
  selection: ChartSelection | null,
): readonly ChartRow[] {
  if (selection === null) {
    return rows;
  }

  if (selection.type === "point") {
    return rows.filter((row) => row.timestamp === selection.x);
  }

  const low = Math.min(selection.start, selection.end);
  const high = Math.max(selection.start, selection.end);

  return rows.filter((row) => {
    const ts = getNumeric(row, "timestamp");

    return ts !== null && ts >= low && ts <= high;
  });
}

export function computeOpsSummary(rows: readonly ChartRow[]): OpsSummary {
  let throughputSum = 0;
  let errorSum = 0;
  let peakLatency: number | null = null;
  let validBuckets = 0;

  for (const row of rows) {
    const throughput = getNumeric(row, "throughput");
    const latency = getNumeric(row, "p95Latency");
    const errorRate = getNumeric(row, "errorRate");

    if (throughput !== null && latency !== null && errorRate !== null) {
      validBuckets += 1;
      throughputSum += throughput;
      errorSum += errorRate;

      if (peakLatency === null || latency > peakLatency) {
        peakLatency = latency;
      }
    }
  }

  const totalBuckets = rows.length;

  const coveragePct =
    totalBuckets > 0
      ? Math.round((validBuckets / totalBuckets) * 1000) / 10
      : 0;

  return {
    avgThroughput: validBuckets > 0 ? throughputSum / validBuckets : null,
    peakLatency,
    avgErrorRate: validBuckets > 0 ? errorSum / validBuckets : null,
    coveragePct,
    validBuckets,
    totalBuckets,
  };
}

export interface DensePreset {
  readonly id: string;
  readonly label: string;
  readonly start: number;
  readonly end: number;
  readonly note: string;
}

const FIRST_SPIKE = FIXTURE_SPIKE_WINDOWS[0];
const RECENT_GAP = FIXTURE_GAP_WINDOWS[2];

export const DENSE_DATA_PRESETS: readonly DensePreset[] = [
  {
    id: "full-120d",
    label: "Full 120d",
    start: FIXTURE_RANGE.start,
    end: FIXTURE_RANGE.end,
    note: "All 10,368,000 logical 1-second readings projected into bounded buckets.",
  },
  {
    id: "spike-window",
    label: "Cache Stampede",
    start: (FIRST_SPIKE?.start ?? FIXTURE_RANGE.start) - 30 * 60_000,
    end: (FIRST_SPIKE?.end ?? FIXTURE_RANGE.end) + 30 * 60_000,
    note: "Zoomed 78-minute window around the deterministic 2.3x throughput spike.",
  },
  {
    id: "gap-window",
    label: "Collector Gap",
    start: (RECENT_GAP?.start ?? FIXTURE_RANGE.start) - 20 * 60_000,
    end: (RECENT_GAP?.end ?? FIXTURE_RANGE.end) + 20 * 60_000,
    note: "60-minute window containing a 20-minute null collector drain gap.",
  },
  {
    id: "zoom-15m",
    label: "15m Zoom",
    start: RECENT_ANCHOR_END - 15 * 60_000,
    end: RECENT_ANCHOR_END,
    note: "900 raw 1-second readings in the latest operational slice.",
  },
];

export const STRESS_SERIES: readonly ChartSeries[] = [
  {
    key: "primaryIngress",
    label: "Primary Multi-Region Edge Gateway Ingress Throughput (req/s)",
    color: "var(--chart-1)",
  },
  {
    key: "failoverIngress",
    label: "Secondary Disaster-Recovery Failover Ingress Pool (req/s)",
    color: "var(--chart-3)",
  },
];

export const STRESS_DATA: readonly ChartRow[] = [
  {
    cluster: "prod-eu-central-frankfurt-edge-pool-01",
    primaryIngress: 1_240_500,
    failoverIngress: 420_000,
  },
  {
    cluster: "prod-us-east-ashburn-collector-drain-gap",
    primaryIngress: null,
    failoverIngress: null,
  },
  {
    cluster: "prod-ap-northeast-tokyo-burst-canary",
    primaryIngress: 0,
    failoverIngress: 18_400,
  },
  {
    cluster: "prod-sa-east-saopaulo-standby-replica",
    primaryIngress: 89_200,
    failoverIngress: null,
  },
];
