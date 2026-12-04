import * as React from "react";
import { IconClock, IconFilterOff } from "@tabler/icons-react";
import {
  KiraChart,
  type ChartRow,
  type ChartSelection,
} from "@/components/ui/chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  LATENCY_SERIES,
  OPS_WINDOW_PRESETS,
  THROUGHPUT_SERIES,
  computeOpsSummary,
  filterRowsBySelection,
  formatErrorPct,
  formatLatencyMs,
  formatRps,
  formatUtcStamp,
  getNumeric as readNumber,
  type OpsSummary,
  type OpsWindowPreset,
} from "@/components/docs/chart/chart-demo-data";
import { isNumberProp } from "@/lib/component-utils";

function describeSelection(selection: ChartSelection | null): string {
  if (selection === null) {
    return "All buckets in window";
  }

  if (selection.type === "point") {
    return isNumberProp(selection.x)
      ? `Point: ${formatUtcStamp(selection.x)}`
      : `Point: ${selection.x}`;
  }

  return `${formatUtcStamp(selection.start)} – ${formatUtcStamp(selection.end)}`;
}

function BucketStatusBadge({ row }: { row: ChartRow }) {
  const throughput = readNumber(row, "throughput");
  const latency = readNumber(row, "p95Latency");

  if (throughput === null || latency === null) {
    return (
      <Badge variant="outline" size="sm">
        Gap
      </Badge>
    );
  }

  if (latency >= 120) {
    return (
      <Badge variant="destructive-soft" size="sm">
        Spike
      </Badge>
    );
  }

  return (
    <Badge variant="success-soft" size="sm">
      Nominal
    </Badge>
  );
}

function OpsKpiStrip({ summary }: { summary: OpsSummary }) {
  const cards = [
    {
      id: "throughput",
      label: "Avg Throughput",
      value:
        summary.avgThroughput === null
          ? "No signal"
          : formatRps(summary.avgThroughput),
      detail: `${summary.validBuckets}/${summary.totalBuckets} active buckets`,
    },
    {
      id: "latency",
      label: "Peak p95 Latency",
      value:
        summary.peakLatency === null
          ? "No signal"
          : formatLatencyMs(summary.peakLatency),
      detail: "SLO ceiling 120.0 ms",
    },
    {
      id: "error-rate",
      label: "Avg Error Rate",
      value:
        summary.avgErrorRate === null
          ? "No signal"
          : formatErrorPct(summary.avgErrorRate),
      detail: "5xx edge responses",
    },
    {
      id: "coverage",
      label: "Collector Coverage",
      value: `${summary.coveragePct.toFixed(1)}%`,
      detail: "Non-null telemetry share",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((item) => (
        <Card
          key={item.id}
          size="sm"
          variant="default"
          className="min-w-0 gap-1"
        >
          <span className="text-xs font-medium text-muted-foreground">
            {item.label}
          </span>
          <span className="font-mono text-lg font-semibold tracking-tight text-foreground tabular-nums">
            {item.value}
          </span>
          <span className="text-xs text-muted-foreground">{item.detail}</span>
        </Card>
      ))}
    </div>
  );
}

function OpsTelemetryTable({
  rows,
  hasSelection,
  onClearSelection,
}: {
  rows: readonly ChartRow[];
  hasSelection: boolean;
  onClearSelection: () => void;
}) {
  const hasValidSample = rows.some(
    (row) => readNumber(row, "throughput") !== null,
  );

  if (rows.length === 0 || !hasValidSample) {
    return (
      <Empty
        variant="outline"
        size="sm"
        icon="alert"
        title="No numeric telemetry in this slice"
        description="The selected range falls inside a collector drain gap where readings are null."
        action={
          hasSelection ? (
            <Button variant="outline" size="sm" onClick={onClearSelection}>
              Clear selection
            </Button>
          ) : undefined
        }
      />
    );
  }

  const visibleRows = rows.slice(0, 8);

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <Table density="compact">
        <TableHeader>
          <TableRow>
            <TableHead>Bucket (UTC)</TableHead>
            <TableHead className="text-right">Throughput</TableHead>
            <TableHead className="text-right">p95 Latency</TableHead>
            <TableHead className="text-right">Error Rate</TableHead>
            <TableHead className="text-right">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibleRows.map((row) => {
            const ts = readNumber(row, "timestamp") ?? 0;
            const throughput = readNumber(row, "throughput");
            const latency = readNumber(row, "p95Latency");
            const errorRate = readNumber(row, "errorRate");

            return (
              <TableRow key={ts}>
                <TableCell className="font-mono text-xs text-foreground tabular-nums">
                  {formatUtcStamp(ts)}
                </TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">
                  {throughput === null ? "—" : formatRps(throughput)}
                </TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">
                  {latency === null ? "—" : formatLatencyMs(latency)}
                </TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">
                  {errorRate === null ? "—" : formatErrorPct(errorRate)}
                </TableCell>
                <TableCell className="text-right">
                  <BucketStatusBadge row={row} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function OpsWindowToolbar({
  presetId,
  selection,
  onPresetChange,
  onClear,
}: {
  presetId: OpsWindowPreset["id"];
  selection: ChartSelection | null;
  onPresetChange: (id: OpsWindowPreset["id"]) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <fieldset
          aria-label="Operations window"
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1"
        >
          {OPS_WINDOW_PRESETS.map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={item.id === presetId ? "default" : "ghost"}
              aria-pressed={item.id === presetId}
              onClick={() => onPresetChange(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </fieldset>
        <Badge variant="outline" size="sm">
          <IconClock aria-hidden className="size-3" />
          UTC
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-muted-foreground">
          {describeSelection(selection)}
        </span>
        {selection !== null && (
          <Button size="sm" variant="outline" onClick={onClear}>
            <IconFilterOff aria-hidden className="size-4" />
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}

export function OperationsDashboardDemo() {
  const [presetId, setPresetId] = React.useState<OpsWindowPreset["id"]>("6h");
  const [selection, setSelection] = React.useState<ChartSelection | null>(null);

  const preset =
    OPS_WINDOW_PRESETS.find((item) => item.id === presetId) ??
    OPS_WINDOW_PRESETS[0];

  const rows = preset?.rows ?? [];
  const activeRows = filterRowsBySelection(rows, selection);
  const summary = computeOpsSummary(activeRows);

  const handlePresetChange = (nextId: OpsWindowPreset["id"]) => {
    setPresetId(nextId);
    setSelection(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <OpsWindowToolbar
        presetId={presetId}
        selection={selection}
        onPresetChange={handlePresetChange}
        onClear={() => setSelection(null)}
      />

      <OpsKpiStrip summary={summary} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <KiraChart
          type="line"
          title="Edge Throughput"
          description={preset?.description}
          xKey="timestamp"
          xType="time"
          timeZone="UTC"
          series={THROUGHPUT_SERIES}
          data={rows}
          formatValue={formatRps}
          selection={selection}
          onSelectionChange={setSelection}
          className="min-w-0"
        />
        <KiraChart
          type="bar"
          title="Tail Latency (p95)"
          description="Shared selection highlights matching buckets across both charts."
          xKey="timestamp"
          xType="time"
          timeZone="UTC"
          series={LATENCY_SERIES}
          data={rows}
          formatValue={formatLatencyMs}
          selection={selection}
          onSelectionChange={setSelection}
          className="min-w-0"
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Bucket Telemetry
          </h3>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            Showing {Math.min(activeRows.length, 8)} of {activeRows.length}{" "}
            buckets
          </span>
        </div>
        <OpsTelemetryTable
          rows={activeRows}
          hasSelection={selection !== null}
          onClearSelection={() => setSelection(null)}
        />
      </div>
    </div>
  );
}
