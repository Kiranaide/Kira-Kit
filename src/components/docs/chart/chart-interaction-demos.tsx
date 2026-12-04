import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  createChartSync,
  KiraChart,
  type ChartAnnotation,
  type ChartRow,
  type ChartSeries,
} from "@/components/ui/chart";

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 4, 1);

const transferSeries = [
  { key: "transfer", label: "Transferred" },
  { key: "projected", label: "Projected" },
] satisfies readonly ChartSeries[];

const transferData = Array.from({ length: 24 }, (_, index) => ({
  time: START + index * MINUTE * 15,
  transfer: index === 8 ? null : 0.38 + index * 0.039,
  projected: 0.48 + index * 0.026,
}));

const transferAnnotations = [
  { type: "threshold", value: 1, label: "Limit · 1B IDR" },
  { type: "event", x: START + 180 * MINUTE, label: "Settlement" },
  {
    type: "region",
    start: START + 45 * MINUTE,
    end: START + 90 * MINUTE,
    label: "Processing window",
  },
] satisfies readonly ChartAnnotation[];

function formatBillions(value: number) {
  return `${value.toFixed(2)}B IDR`;
}

export function ChartAnnotationDemo() {
  return (
    <KiraChart
      type="line"
      title="Settlement transfers"
      description="Compare settlement volume with the daily transfer limit."
      xType="time"
      xKey="time"
      data={transferData}
      series={transferSeries}
      annotations={transferAnnotations}
      formatValue={formatBillions}
    />
  );
}

export function ChartLinkedViewportDemo() {
  const [sync] = React.useState(createChartSync);

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <KiraChart
        type="line"
        title="Transfer volume"
        description="Drag to select a time range, then zoom to that range."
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
        description="The crosshair and time window follow the first chart."
        xType="time"
        xKey="time"
        data={transferData.slice(2, 22)}
        series={transferSeries.slice(0, 1)}
        sync={sync}
      />
    </div>
  );
}

const telemetrySeries = [
  { key: "rate", label: "Receive rate" },
  { key: "retry", label: "Retry rate" },
  { key: "accepted", label: "Accepted" },
  { key: "rejected", label: "Rejected" },
] satisfies readonly ChartSeries[];

const retainedRows = 100_000;
const followLatest = { windowMs: MINUTE * 10, maxPoints: retainedRows };

function telemetryRow(index: number): ChartRow {
  return {
    time: START + index * 1000,
    rate: index % 1193 === 0 ? 66 : 38 + Math.sin(index / 45) * 6,
    retry: index % 313 < 4 ? null : 16 + Math.sin(index / 21) * 5,
    accepted: 28 + Math.sin(index / 84) * 4,
    rejected: index % 1789 === 0 ? 35 : 4 + Math.sin(index / 17) * 2,
  };
}

function initialTelemetry() {
  return Array.from({ length: retainedRows }, (_, index) =>
    telemetryRow(index),
  );
}

export function ChartStreamingDemo() {
  const [running, setRunning] = React.useState(false);
  const [rows, setRows] = React.useState(initialTelemetry);
  const nextRow = React.useRef(retainedRows);

  React.useEffect(() => {
    if (!running) {
      return;
    }

    const timer = window.setInterval(() => {
      const batchStart = nextRow.current;
      nextRow.current += 5;

      const batch = Array.from({ length: 5 }, (_, index) =>
        telemetryRow(batchStart + index),
      );

      setRows((previous) => [...previous.slice(5), ...batch]);
    }, 250);

    return () => window.clearInterval(timer);
  }, [running]);

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        className="pointer-coarse:min-h-11"
        onClick={() => setRunning((previous) => !previous)}
      >
        {running ? "Pause updates" : "Start updates"}
      </Button>
      <KiraChart
        type="line"
        title="Live receive telemetry"
        description="Pan to inspect history. Resume follow to return to the latest readings."
        xType="time"
        xKey="time"
        data={rows}
        series={telemetrySeries}
        followLatest={followLatest}
        palette="colorblind"
        brush
      />
    </div>
  );
}
