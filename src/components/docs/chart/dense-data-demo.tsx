import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  KiraChart,
  type ChartSelection,
  type ChartSeries,
} from "@/components/ui/chart";
import {
  DENSE_DATA_PRESETS,
  THROUGHPUT_SERIES,
  formatCompactCount,
  formatErrorPct,
  formatLatencyMs,
  formatRps,
} from "@/components/docs/chart/chart-demo-data";
import {
  FIXTURE_TOTAL_READINGS,
  SCALE_FIXTURE_METADATA,
  createAnalyticChartSource,
} from "@/lib/chart-scale-fixture";

const denseMetrics = [
  {
    title: "Edge throughput",
    key: "throughput",
    label: "Ingress",
    color: "var(--chart-1)",
    formatValue: formatRps,
  },
  {
    title: "Tail latency",
    key: "p95Latency",
    label: "p95",
    color: "var(--chart-2)",
    formatValue: formatLatencyMs,
  },
  {
    title: "Error rate",
    key: "errorRate",
    label: "Errors",
    color: "var(--chart-3)",
    formatValue: formatErrorPct,
  },
  {
    title: "Throughput extrema",
    key: "throughputPeak",
    label: "Peak",
    color: "var(--chart-4)",
    formatValue: formatRps,
  },
] as const;

function resolveDenseSeries(index: number, series: ChartSeries) {
  if (index === 0) return THROUGHPUT_SERIES;

  if (series.key === "throughputPeak") {
    return [
      series,
      { key: "throughputMin", label: "Low", color: "var(--chart-5)" },
    ];
  }

  return [series];
}

function createDenseSource(
  preset: (typeof DENSE_DATA_PRESETS)[number] | undefined,
  onCountChange: (count: number) => void,
) {
  const source = createAnalyticChartSource({
    onLoad: ({ returnedRows }) => onCountChange(returnedRows),
  });

  return { ...source, range: preset ?? source.range };
}

export function DenseDataDemo() {
  const [presetIndex, setPresetIndex] = React.useState(0);
  const [selection, setSelection] = React.useState<ChartSelection | null>(null);
  const [projectionCount, setProjectionCount] = React.useState(0);
  const preset = DENSE_DATA_PRESETS[presetIndex];

  const [dataSource, setDataSource] = React.useState(() =>
    createDenseSource(DENSE_DATA_PRESETS[0], setProjectionCount),
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          {formatCompactCount(FIXTURE_TOTAL_READINGS)} synthetic readings.
          Latest response returned {projectionCount.toLocaleString("en-US")}{" "}
          rows.
        </p>
        <p className="text-xs text-muted-foreground">
          {SCALE_FIXTURE_METADATA.workloadNotice}
        </p>
        <fieldset
          aria-label="Time range"
          className="flex min-w-0 flex-wrap gap-2"
        >
          {DENSE_DATA_PRESETS.map((item, index) => (
            <Button
              key={item.id}
              size="sm"
              variant={index === presetIndex ? "default" : "outline"}
              aria-pressed={index === presetIndex}
              onClick={() => {
                setSelection(null);
                setPresetIndex(index);
                setDataSource(createDenseSource(item, setProjectionCount));
              }}
            >
              {item.label}
            </Button>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{preset?.note}</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setDataSource((source) => ({ ...source }))}
          >
            Refresh readings
          </Button>
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {denseMetrics.map(
          ({ title, key, label, color, formatValue }, index) => (
            <KiraChart
              key={title}
              type="line"
              title={title}
              xKey="timestamp"
              xType="time"
              series={resolveDenseSeries(index, { key, label, color })}
              source={dataSource}
              formatValue={formatValue}
              selection={selection}
              onSelectionChange={setSelection}
            />
          ),
        )}
      </div>
    </div>
  );
}
