"use client";

import * as React from "react";
import { cva } from "class-variance-authority";
import {
  IconChevronLeft,
  IconChevronRight,
  IconRefresh,
  IconTable,
  IconX,
  IconZoomIn,
  IconZoomOut,
  IconZoomReset,
} from "@tabler/icons-react";
import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonRoot } from "@/components/ui/skeleton";

interface TimeRange {
  start: number;
  end: number;
}

export type ChartSyncEvent =
  | { type: "crosshair"; source: symbol; x: number | null }
  | { type: "viewport"; source: symbol; range: TimeRange };

type ChartSyncListener = (event: ChartSyncEvent) => void;

type CrosshairEvent = Extract<ChartSyncEvent, { type: "crosshair" }>;

function isNewCrosshair(
  event: CrosshairEvent,
  current: CrosshairEvent | undefined,
): boolean {
  if (event.x === null) {
    return current?.source === event.source && current.x !== null;
  }

  return current?.source !== event.source || current.x !== event.x;
}

export interface ChartSync {
  subscribe(listener: ChartSyncListener): () => void;
  publish(event: ChartSyncEvent): void;
}

/** Share one instance between charts that use the same time axis. */
export function createChartSync(): ChartSync {
  const listeners = new Set<ChartSyncListener>();
  let crosshair: CrosshairEvent | undefined;
  let viewport: TimeRange | undefined;
  let publishing = false;

  return {
    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);

        if (listeners.size === 0) {
          crosshair = undefined;
          viewport = undefined;
        }
      };
    },
    publish(event) {
      if (publishing) {
        return;
      }

      if (event.type === "crosshair") {
        if (!isNewCrosshair(event, crosshair)) {
          return;
        }

        crosshair = event;
      } else {
        const { start, end } = event.range;

        if (viewport?.start === start && viewport.end === end) {
          return;
        }

        viewport = { start, end };
      }

      publishing = true;

      try {
        for (const listener of listeners) {
          listener(event);
        }
      } finally {
        publishing = false;
      }
    },
  };
}

type ChartCoordinate = number | string;

export type ChartAnnotation =
  | { type: "threshold"; label: string; value: number; axis?: string }
  | { type: "event"; label: string; x: ChartCoordinate; y?: number }
  | {
      type: "region";
      label: string;
      start: ChartCoordinate;
      end: ChartCoordinate;
    };

type ChartLineMarker =
  { name?: string; xAxis: ChartCoordinate } | { name: string; yAxis: number };

type ChartRegionMarker = readonly [
  { name?: string; xAxis: ChartCoordinate },
  { xAxis: ChartCoordinate },
];

interface ChartPointMarker {
  name: string;
  coord: readonly [ChartCoordinate, number];
}

function normalizeX(value: ChartCoordinate, xType: "category" | "time") {
  if (xType === "category") {
    return String(value) || null;
  }

  return Number.isFinite(value) ? Number(value) : null;
}

function eventMarker(
  annotation: Extract<ChartAnnotation, { type: "event" }>,
  xType: "category" | "time",
  lines: ChartLineMarker[],
  points: ChartPointMarker[],
): boolean {
  const x = normalizeX(annotation.x, xType);

  if (x === null) {
    return false;
  }

  if (annotation.y === undefined) {
    lines.push({ name: annotation.label, xAxis: x });

    return true;
  }

  if (Number.isFinite(annotation.y)) {
    points.push({ name: annotation.label, coord: [x, annotation.y] });

    return true;
  }

  return false;
}

function buildAnnotationMarkers(
  annotations: readonly ChartAnnotation[],
  xType: "category" | "time",
) {
  const lines: ChartLineMarker[] = [];
  const regions: ChartRegionMarker[] = [];
  const points: ChartPointMarker[] = [];
  const labels: string[] = [];

  for (const annotation of annotations) {
    switch (annotation.type) {
      case "threshold":
        if (Number.isFinite(annotation.value)) {
          lines.push({ name: annotation.label, yAxis: annotation.value });
          labels.push(annotation.label);
        }

        break;
      case "event":
        if (eventMarker(annotation, xType, lines, points)) {
          labels.push(annotation.label);
        }

        break;
      case "region": {
        const start = normalizeX(annotation.start, xType);
        const end = normalizeX(annotation.end, xType);

        if (start !== null && end !== null) {
          const [first, last] = orderRegion(start, end, xType);
          regions.push([
            { name: annotation.label, xAxis: first },
            { xAxis: last },
          ]);
          labels.push(annotation.label);
        }

        break;
      }
    }
  }

  return { lines, regions, points, labels };
}

function orderRegion(
  start: ChartCoordinate,
  end: ChartCoordinate,
  xType: "category" | "time",
): readonly [ChartCoordinate, ChartCoordinate] {
  return xType === "time" && Number(start) > Number(end)
    ? [end, start]
    : [start, end];
}

export interface ChartAxis {
  id: string;
  label?: string;
  position?: "left" | "right";
  formatValue?: (value: number) => string;
}

export type ChartSeriesGeometry = "line" | "bar" | "area";

export type ChartSeriesLayout = "grouped" | "stacked" | "percent";

interface StackSeries {
  key: string;
  axis?: string;
  stack?: string;
  geometry?: ChartSeriesGeometry;
}

type MetricValues = Readonly<Record<string, number | null>>;

type StackTotal = { positive: number; negative: number };

interface StackValue {
  key: string;
  group?: string;
  value: number | null;
}

function resolveStackId(
  series: StackSeries,
  geometry: ChartSeriesGeometry,
): string | undefined {
  const stackGeometry = series.geometry ?? geometry;

  if (stackGeometry === "line") {
    return undefined;
  }

  return JSON.stringify([
    series.axis ?? null,
    stackGeometry,
    series.stack ?? null,
  ]);
}

function totalStackValues(dimensions: readonly StackValue[]) {
  const totals = new Map<string, StackTotal>();

  for (const { group, value } of dimensions) {
    if (group === undefined || value === null) {
      continue;
    }

    const total = totals.get(group) ?? { positive: 0, negative: 0 };

    if (value >= 0) {
      total.positive += value;
    } else {
      total.negative -= value;
    }

    totals.set(group, total);
  }

  return totals;
}

function normalizeStackValues(
  values: MetricValues,
  series: readonly StackSeries[],
  geometry: ChartSeriesGeometry,
) {
  const dimensions = series.map((item) => ({
    key: item.key,
    group: resolveStackId(item, geometry),
    value: values[item.key] ?? null,
  }));

  const totals = totalStackValues(dimensions);
  const percentages = { ...values };

  for (const { key, group, value } of dimensions) {
    if (group === undefined || value === null) {
      continue;
    }

    const total = totals.get(group);
    const denominator = value >= 0 ? total?.positive : total?.negative;
    percentages[key] =
      denominator !== undefined && denominator > 0
        ? (value / denominator) * 100
        : 0;
  }

  return percentages;
}

interface TimeWindow {
  start: number;
  end: number;
}

export interface ChartFollowLatest {
  /** Duration of the trailing viewport in milliseconds. */
  windowMs: number;
  /** Maximum number of newest local readings kept available to the chart. */
  maxPoints?: number;
}

function followTimeWindow(bounds: TimeWindow, windowMs: number): TimeWindow {
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    return bounds;
  }

  return {
    start: Math.max(bounds.start, bounds.end - windowMs),
    end: bounds.end,
  };
}

function zoomTimeWindowAt(
  range: TimeWindow,
  bounds: TimeWindow,
  anchor: number,
  factor: number,
  minSpan: number,
): TimeWindow {
  const fullSpan = bounds.end - bounds.start;
  const currentSpan = range.end - range.start;

  if (fullSpan <= 0 || currentSpan <= 0) {
    return bounds;
  }

  const span = Math.min(fullSpan, Math.max(minSpan, currentSpan * factor));

  const fraction = Math.min(
    1,
    Math.max(0, (anchor - range.start) / currentSpan),
  );

  const start = Math.min(
    bounds.end - span,
    Math.max(bounds.start, anchor - span * fraction),
  );

  return { start, end: start + span };
}

function resolveDragRange(
  start: number,
  end: number,
  bounds: TimeWindow,
): TimeWindow | null {
  const first = Math.max(bounds.start, Math.min(start, end));
  const last = Math.min(bounds.end, Math.max(start, end));

  return first < last ? { start: first, end: last } : null;
}

type ChartGesturePosition = Pick<MouseEvent, "clientX" | "clientY">;

type GridX = (position: ChartGesturePosition) => number | null;

interface ViewportGestureOptions {
  readGridX: GridX;
  onReset: () => void;
  onZoom: (anchor: number, factor: number) => void;
  wheelZoom: boolean;
}

function bindViewportGestures(
  element: HTMLElement,
  { readGridX, onReset, onZoom, wheelZoom }: ViewportGestureOptions,
): () => void {
  let frame = 0;
  let delta = 0;
  let anchor = 0;

  function queueZoom(x: number, zoomDelta: number) {
    anchor = x;
    delta += zoomDelta;

    if (frame === 0) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        const factor = Math.exp(Math.min(600, Math.max(-600, delta)) * 0.002);
        delta = 0;
        onZoom(anchor, factor);
      });
    }
  }

  function handleReset(event: MouseEvent) {
    if (readGridX(event) !== null) {
      onReset();
    }
  }

  function handleWheel(event: WheelEvent) {
    if (!event.ctrlKey && !wheelZoom) {
      return;
    }

    const x = readGridX(event);

    if (x === null || event.deltaY === 0) {
      return;
    }

    event.preventDefault();
    queueZoom(x, Math.min(300, Math.max(-300, event.deltaY)));
  }

  const unbindPinch = bindTouchPinch(element, readGridX, queueZoom);
  element.addEventListener("dblclick", handleReset, { capture: true });
  element.addEventListener("wheel", handleWheel, {
    capture: true,
    passive: false,
  });

  return () => {
    unbindPinch();
    element.removeEventListener("dblclick", handleReset, { capture: true });
    element.removeEventListener("wheel", handleWheel, { capture: true });
    cancelAnimationFrame(frame);
  };
}

const pinchDistances = new WeakMap<HTMLElement, number>();

function bindTouchPinch(
  element: HTMLElement,
  readGridX: GridX,
  onZoom: (anchor: number, delta: number) => void,
): () => void {
  const clearPinch = () => pinchDistances.delete(element);

  function trackPinch(event: TouchEvent) {
    const first = event.touches.item(0);
    const second = event.touches.item(1);

    if (!first || !second || event.touches.length !== 2) {
      clearPinch();

      return;
    }

    const x = readGridX({
      clientX: (first.clientX + second.clientX) / 2,
      clientY: (first.clientY + second.clientY) / 2,
    });

    if (x === null) {
      clearPinch();

      return;
    }

    const distance = Math.hypot(
      first.clientX - second.clientX,
      first.clientY - second.clientY,
    );

    const previous = pinchDistances.get(element);
    pinchDistances.set(element, distance);
    event.preventDefault();
    event.stopPropagation();

    if (previous && distance > 0 && event.type === "touchmove") {
      onZoom(x, Math.log(previous / distance) / 0.002);
    }
  }

  const options = { capture: true, passive: false };
  element.addEventListener("touchstart", trackPinch, options);
  element.addEventListener("touchmove", trackPinch, options);
  element.addEventListener("touchend", clearPinch, options);
  element.addEventListener("touchcancel", clearPinch, options);

  return () => {
    element.removeEventListener("touchstart", trackPinch, options);
    element.removeEventListener("touchmove", trackPinch, options);
    element.removeEventListener("touchend", clearPinch, options);
    element.removeEventListener("touchcancel", clearPinch, options);
  };
}

type ChartInstance = ReturnType<(typeof import("echarts/core"))["init"]>;

interface Range {
  start: number;
  end: number;
}

interface TimeCanvasOptions {
  chart: ChartInstance;
  element: HTMLElement;
  bounds: Range;
  wheelZoom: boolean;
  brushActive: boolean;
  onBrush: (range: Range) => void;
  onReset: () => void;
  onZoom: (anchor: number, factor: number) => void;
}

type ChartEventHandler = (
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- ECharts chart.on/off listener signature emits untyped payloads at the renderer boundary.
  ...args: unknown[]
) => void;

interface EChartsBrushArea {
  coordRange?: unknown;
}

interface EChartsBrushEndEvent {
  areas?: unknown;
}

interface EChartsAxisPointerInfo {
  axisDim?: string;
  value?: number;
}

interface EChartsAxisPointerEvent {
  axesInfo?: unknown;
}

function readMouseTime(
  chart: ChartInstance,
  element: HTMLElement,
  event: ChartGesturePosition,
) {
  const { left, top } = element.getBoundingClientRect();
  const x = event.clientX - left;
  const y = event.clientY - top;

  if (!chart.containPixel({ gridIndex: 0 }, [x, y])) {
    return null;
  }

  const time = chart.convertFromPixel({ xAxisIndex: 0 }, x);

  return Number.isFinite(time) ? Number(time) : null;
}

function extractBrushCoordRange(
  event: EChartsBrushEndEvent,
): readonly [number, number] | null {
  const firstArea: EChartsBrushArea | undefined = Array.isArray(event.areas)
    ? event.areas[0]
    : undefined;

  const pair = firstArea?.coordRange;

  if (
    !Array.isArray(pair) ||
    !Number.isFinite(pair[0]) ||
    !Number.isFinite(pair[1])
  ) {
    return null;
  }

  return [Number(pair[0]), Number(pair[1])];
}

function readBrushRange(
  event: EChartsBrushEndEvent,
  bounds: Range,
): Range | null {
  const pair = extractBrushCoordRange(event);

  if (pair === null) {
    return null;
  }

  return resolveDragRange(pair[0], pair[1], bounds);
}

function bindTimeCanvasControls({
  chart,
  element,
  bounds,
  brushActive,
  wheelZoom,
  onReset,
  onZoom,
  onBrush,
}: TimeCanvasOptions): () => void {
  const unbindGestures = bindViewportGestures(element, {
    readGridX: (event) => readMouseTime(chart, element, event),
    onReset,
    onZoom,
    wheelZoom,
  });

  const setBrushActive = (isActive: boolean) => {
    chart.dispatchAction({
      type: "takeGlobalCursor",
      key: "brush",
      brushOption: {
        brushType: isActive ? "lineX" : false,
        brushMode: "single",
      },
    });
  };

  const handleBrushEnd: ChartEventHandler = (raw) => {
    let range: Range | null = null;

    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- ECharts brushEnd listener emits an untyped event object at the library boundary.
    if (typeof raw === "object" && raw !== null && "areas" in raw) {
      range = readBrushRange(raw, bounds);
    }

    if (!chart.isDisposed()) {
      chart.dispatchAction({ type: "brush", areas: [] }, { silent: true });
    }

    if (range !== null) {
      onBrush(range);
    }
  };

  if (brushActive) {
    setBrushActive(true);
    chart.on("brushEnd", handleBrushEnd);
  }

  return () => {
    unbindGestures();

    if (brushActive && !chart.isDisposed()) {
      chart.off("brushEnd", handleBrushEnd);
      setBrushActive(false);
    }
  };
}

function readPointerTime(event: EChartsAxisPointerEvent): number | null {
  if (!Array.isArray(event.axesInfo)) {
    return null;
  }

  const entries: readonly (EChartsAxisPointerInfo | null | undefined)[] =
    event.axesInfo;

  for (const axis of entries) {
    if (axis?.axisDim === "x" && Number.isFinite(axis.value)) {
      return Number(axis.value);
    }
  }

  return null;
}

function focusChartTime(chart: ChartInstance, time: number, silent = false) {
  const x = chart.convertToPixel({ xAxisIndex: 0 }, time);

  if (Number.isFinite(x)) {
    const payload = {
      type: "updateAxisPointer",
      x: Number(x),
      y: chart.getHeight() / 2,
      axesInfo: [{ axisDim: "x", axisIndex: 0, value: time }],
    };

    if (silent) {
      chart.dispatchAction(payload, { silent: true });
    } else {
      chart.dispatchAction(payload);
    }
  }
}

function bindChartCrosshair(
  chart: ChartInstance,
  sync: ChartSync,
  source: symbol,
  range: Range,
  onPeerPointer?: (time: number | null) => void,
): () => void {
  let forwarding = false;

  const handlePointer: ChartEventHandler = (raw) => {
    if (forwarding) {
      return;
    }

    let x: number | null = null;

    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- ECharts updateAxisPointer listener emits an untyped event object at the library boundary.
    if (typeof raw === "object" && raw !== null && "axesInfo" in raw) {
      x = readPointerTime(raw);
    }

    sync.publish({ type: "crosshair", source, x });
  };

  const unsubscribe = sync.subscribe((event) => {
    if (
      event.type !== "crosshair" ||
      event.source === source ||
      chart.isDisposed()
    ) {
      return;
    }

    forwarding = true;
    const x = event.x;

    if (onPeerPointer) {
      onPeerPointer(x);
    } else if (x !== null && x >= range.start && x <= range.end) {
      focusChartTime(chart, x, true);
    } else {
      chart.dispatchAction(
        { type: "updateAxisPointer", currTrigger: "leave" },
        { silent: true },
      );
    }

    forwarding = false;
  });

  chart.on("updateAxisPointer", handlePointer);

  return () => {
    unsubscribe();

    if (!chart.isDisposed()) {
      chart.off("updateAxisPointer", handlePointer);
    }

    sync.publish({ type: "crosshair", source, x: null });
  };
}

interface ChartTimeRange {
  readonly start: number;
  readonly end: number;
}

export interface ChartTimePoint {
  readonly x: string | number;
  readonly timeMs: number | null;
  readonly bucketEnd: number | null;
  readonly values: Readonly<Record<string, number | null>>;
  readonly rawRow?: Readonly<Record<string, string | number | null>>;
}

interface ChartGapPoint {
  readonly x: number;
  readonly timeMs: number;
  readonly bucketEnd: null;
  readonly values: Readonly<Record<string, null>>;
  readonly rawRow: Readonly<Record<string, null>>;
  readonly isGap: true;
}

export type ProjectedChartPoint<T extends ChartTimePoint = ChartTimePoint> =
  T | ChartGapPoint;

interface SortedTimeIndex<T extends ChartTimePoint = ChartTimePoint> {
  readonly points: readonly T[];
  readonly times: Float64Array;
  readonly bounds: ChartTimeRange | null;
}

interface InsertTimeGapsOptions {
  /** Maximum allowed interval (ms) between consecutive points before inserting a gap sentinel. */
  readonly maxGapMs?: number | null;
  /** Metric keys to populate as `null` on synthetic gap sentinels. Inferred from adjacent points if omitted. */
  readonly metricKeys?: readonly string[];
}

interface ProjectTimeSeriesOptions {
  /** Visible time window `[start, end]`. Defaults to the index's full `bounds`. */
  readonly viewport?: ChartTimeRange | null;
  /** Plot width in CSS pixels. Controls the render row budget (`widthPx * rowsPerPixel`). */
  readonly widthPx: number;
  /** Metric keys to preserve extrema and explicit null boundaries for (visible series + range bounds). */
  readonly metricKeys: readonly string[];
  /** Maximum data rows per plot pixel before gap sentinels. Defaults to 4. */
  readonly rowsPerPixel?: number;
  /** Opt-in maximum interval (ms) between adjacent raw points before inserting a gap sentinel. */
  readonly maxGapMs?: number | null;
  /** Include 1 raw point immediately before/after the viewport when available. Defaults to true. */
  readonly includeEdgeContext?: boolean;
}

interface ProjectedTimeSeries<T extends ChartTimePoint = ChartTimePoint> {
  readonly points: readonly ProjectedChartPoint<T>[];
  readonly visibleStartIndex: number;
  readonly visibleEndIndex: number;
  readonly rawVisibleCount: number;
  readonly dataRowCount: number;
  readonly gapSentinelCount: number;
  readonly downsampled: boolean;
}

interface IndexSliceBounds {
  readonly startIdx: number;
  readonly endIdx: number;
}

interface GapBoundary {
  readonly beforeIdx: number;
  readonly afterIdx: number;
}

interface BucketCandidate {
  readonly index: number;
  readonly priority: number;
}

interface KeyExtremaScan {
  readonly minIdx: number;
  readonly maxIdx: number;
  readonly priority: number;
  readonly firstNullIdx: number;
}

interface SeriesExtremaScan {
  readonly extrema: readonly BucketCandidate[];
  readonly nullIndices: readonly number[];
  readonly anyFinite: boolean;
}

interface BucketScanResult {
  readonly indices: readonly number[];
  readonly allNull: boolean;
}

interface BucketPlan {
  readonly bucketCount: number;
  readonly slotsPerBucket: number;
}

interface MaterializedProjection<T extends ChartTimePoint> {
  readonly points: readonly ProjectedChartPoint<T>[];
  readonly gapSentinelCount: number;
}

interface EdgeContextIndices {
  readonly leftIdx: number;
  readonly rightIdx: number;
  readonly count: number;
}

const DEFAULT_WIDTH_PX = 240;
const DEFAULT_ROWS_PER_PIXEL = 4;
const MIN_DATA_ROW_BUDGET = 4;
const EMPTY_GAP_RAW_ROW: Readonly<Record<string, null>> = Object.freeze({});

function isChartGapPoint<T extends ChartTimePoint>(
  point: ProjectedChartPoint<T>,
): point is ChartGapPoint {
  return "isGap" in point && point.isGap;
}

function getFiniteTime(point: ChartTimePoint): number | null {
  if (point.timeMs === null || !Number.isFinite(point.timeMs)) {
    return null;
  }

  return point.timeMs;
}

function getPointEndTime(point: ChartTimePoint, startMs: number): number {
  if (
    point.bucketEnd !== null &&
    Number.isFinite(point.bucketEnd) &&
    point.bucketEnd > startMs
  ) {
    return point.bucketEnd;
  }

  return startMs;
}

function getGapMidpoint(startMs: number, endMs: number): number {
  const delta = endMs - startMs;

  if (delta >= 2) {
    return startMs + Math.floor(delta / 2);
  }

  return startMs + delta / 2;
}

function createGapPoint(
  timeMs: number,
  metricKeys: readonly string[],
): ChartGapPoint {
  const values: Record<string, null> = {};

  for (const key of metricKeys) {
    values[key] = null;
  }

  return {
    x: timeMs,
    timeMs,
    bucketEnd: null,
    values,
    rawRow: EMPTY_GAP_RAW_ROW,
    isGap: true,
  };
}

function collectUniqueKeys(keys: readonly string[]): readonly string[] {
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const key of keys) {
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(key);
    }
  }

  return unique;
}

function inferMetricKeys(
  points: readonly ChartTimePoint[],
  explicitKeys?: readonly string[],
): readonly string[] {
  if (explicitKeys !== undefined && explicitKeys.length > 0) {
    return collectUniqueKeys(explicitKeys);
  }

  const seen = new Set<string>();
  const inferred: string[] = [];

  for (const point of points) {
    for (const key of Object.keys(point.values)) {
      if (!seen.has(key)) {
        seen.add(key);
        inferred.push(key);
      }
    }

    if (inferred.length > 0) {
      break;
    }
  }

  return inferred;
}

function isFiniteMetric(value: number | null | undefined): value is number {
  return value !== undefined && value !== null && Number.isFinite(value);
}

function hasAnyFiniteMetric(
  point: ChartTimePoint,
  metricKeys: readonly string[],
): boolean {
  if (metricKeys.length === 0) {
    return Object.values(point.values).some(isFiniteMetric);
  }

  for (const key of metricKeys) {
    if (isFiniteMetric(point.values[key])) {
      return true;
    }
  }

  return false;
}

function normalizeValidRange(range: ChartTimeRange): ChartTimeRange | null {
  if (!Number.isFinite(range.start) || !Number.isFinite(range.end)) {
    return null;
  }

  return range.start <= range.end
    ? { start: range.start, end: range.end }
    : { start: range.end, end: range.start };
}

function isPositiveFinite(value: number | null | undefined): value is number {
  return (
    value !== undefined && value !== null && Number.isFinite(value) && value > 0
  );
}

function extractValidSortedPoints<T extends ChartTimePoint>(
  points: readonly T[],
): readonly T[] {
  const valid: T[] = [];
  let isSorted = true;
  let prevTime = Number.NEGATIVE_INFINITY;

  for (const point of points) {
    const time = getFiniteTime(point);

    if (time === null) {
      continue;
    }

    if (time < prevTime) {
      isSorted = false;
    }

    prevTime = time;
    valid.push(point);
  }

  if (!isSorted) {
    valid.sort((left, right) => (left.timeMs ?? 0) - (right.timeMs ?? 0));
  }

  return valid;
}

function buildTimesAndBounds<T extends ChartTimePoint>(
  valid: readonly T[],
): SortedTimeIndex<T> {
  const times = new Float64Array(valid.length);
  let maxEnd = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < valid.length; i += 1) {
    const point = valid[i];

    if (point === undefined || point.timeMs === null) {
      continue;
    }

    times[i] = point.timeMs;

    const end = getPointEndTime(point, point.timeMs);

    if (end > maxEnd) {
      maxEnd = end;
    }
  }

  const start = times[0] ?? 0;

  return {
    points: valid,
    times,
    bounds: { start, end: Math.max(start, maxEnd) },
  };
}

/**
 * Build a stable ascending time index over points with finite `timeMs`.
 * Preserves duplicate timestamps in input order and keeps a contiguous `Float64Array`
 * for fast binary-search lookups.
 */
function createSortedTimeIndex<T extends ChartTimePoint>(
  points: readonly T[],
): SortedTimeIndex<T> {
  if (points.length === 0) {
    return { points: [], times: new Float64Array(0), bounds: null };
  }

  const valid = extractValidSortedPoints(points);

  if (valid.length === 0) {
    return { points: [], times: new Float64Array(0), bounds: null };
  }

  return buildTimesAndBounds(valid);
}

function lowerBoundInSlice(
  times: Float64Array,
  targetMs: number,
  startIdx: number,
  endIdx: number,
): number {
  if (Number.isNaN(targetMs)) {
    return endIdx;
  }

  let low = startIdx;
  let high = endIdx;

  while (low < high) {
    const mid = low + ((high - low) >>> 1);

    if ((times[mid] ?? 0) < targetMs) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return low;
}

function upperBoundInSlice(
  times: Float64Array,
  targetMs: number,
  startIdx: number,
  endIdx: number,
): number {
  if (Number.isNaN(targetMs)) {
    return endIdx;
  }

  let low = startIdx;
  let high = endIdx;

  while (low < high) {
    const mid = low + ((high - low) >>> 1);

    if ((times[mid] ?? 0) <= targetMs) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return low;
}

/** Smallest index `i` in `[0, length]` with `times[i] >= targetMs`. */
function lowerBoundTimeIndex<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  targetMs: number,
): number {
  return lowerBoundInSlice(index.times, targetMs, 0, index.times.length);
}

/** Smallest index `i` in `[0, length]` with `times[i] > targetMs`. */
function upperBoundTimeIndex<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  targetMs: number,
): number {
  return upperBoundInSlice(index.times, targetMs, 0, index.times.length);
}

function resolveSearchSlice<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  range?: ChartTimeRange | null,
): IndexSliceBounds | null {
  if (range === undefined || range === null) {
    return { startIdx: 0, endIdx: index.times.length };
  }

  const normalized = normalizeValidRange(range);

  if (normalized === null) {
    return null;
  }

  return {
    startIdx: lowerBoundTimeIndex(index, normalized.start),
    endIdx: upperBoundTimeIndex(index, normalized.end),
  };
}

function pickNearestTimeInSlice(
  times: Float64Array,
  targetMs: number,
  startIdx: number,
  endIdx: number,
): number {
  const pos = lowerBoundInSlice(times, targetMs, startIdx, endIdx);

  if (pos <= startIdx) {
    return times[startIdx] ?? 0;
  }

  if (pos >= endIdx) {
    return times[endIdx - 1] ?? 0;
  }

  const leftTime = times[pos - 1] ?? 0;
  const rightTime = times[pos] ?? 0;
  const leftDist = Math.abs(targetMs - leftTime);
  const rightDist = Math.abs(rightTime - targetMs);

  return leftDist <= rightDist ? leftTime : rightTime;
}

/**
 * Find the index of the point nearest to `targetMs`, optionally constrained to `range`.
 * On equidistant or duplicate-timestamp ties, returns the first matching index.
 */
function findNearestTimeIndex<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  targetMs: number,
  range?: ChartTimeRange | null,
): number {
  if (index.times.length === 0 || Number.isNaN(targetMs)) {
    return -1;
  }

  const slice = resolveSearchSlice(index, range);

  if (slice === null || slice.startIdx >= slice.endIdx) {
    return -1;
  }

  const winningTime = pickNearestTimeInSlice(
    index.times,
    targetMs,
    slice.startIdx,
    slice.endIdx,
  );

  return lowerBoundInSlice(
    index.times,
    winningTime,
    slice.startIdx,
    slice.endIdx,
  );
}

/** Convenience lookup returning the nearest point (or `null` if none exists). */
function findNearestTimePoint<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  targetMs: number,
  range?: ChartTimeRange | null,
): T | null {
  const nearestIdx = findNearestTimeIndex(index, targetMs, range);

  if (nearestIdx < 0) {
    return null;
  }

  return index.points[nearestIdx] ?? null;
}

function maybeBuildGapSentinel(
  prev: ChartTimePoint,
  curr: ChartTimePoint,
  maxGapMs: number,
  metricKeys: readonly string[],
): ChartGapPoint | null {
  if (isChartGapPoint(prev) || isChartGapPoint(curr)) {
    return null;
  }

  const prevTime = getFiniteTime(prev);
  const currTime = getFiniteTime(curr);

  if (prevTime === null || currTime === null) {
    return null;
  }

  const prevEnd = getPointEndTime(prev, prevTime);

  if (currTime - prevEnd <= maxGapMs) {
    return null;
  }

  if (
    !hasAnyFiniteMetric(prev, metricKeys) ||
    !hasAnyFiniteMetric(curr, metricKeys)
  ) {
    return null;
  }

  return createGapPoint(getGapMidpoint(prevEnd, currTime), metricKeys);
}

/**
 * Insert synthetic `ChartGapPoint` sentinels wherever consecutive points exceed `maxGapMs`
 * without mutating the input array or its rows.
 */
function insertTimeGapSentinels<T extends ChartTimePoint>(
  points: readonly T[],
  options?: InsertTimeGapsOptions,
): readonly ProjectedChartPoint<T>[] {
  const maxGapMs = options?.maxGapMs;

  if (!isPositiveFinite(maxGapMs) || points.length < 2) {
    return points;
  }

  const metricKeys = inferMetricKeys(points, options?.metricKeys);
  const first = points[0];

  if (first === undefined) {
    return points;
  }

  const result: ProjectedChartPoint<T>[] = [first];
  let prev: T = first;
  let inserted = false;

  for (let i = 1; i < points.length; i += 1) {
    const curr = points[i];

    if (curr === undefined) {
      continue;
    }

    const sentinel = maybeBuildGapSentinel(prev, curr, maxGapMs, metricKeys);

    if (sentinel !== null) {
      result.push(sentinel);
      inserted = true;
    }

    result.push(curr);
    prev = curr;
  }

  return inserted ? result : points;
}

function findBucketGapBoundary(
  points: readonly ChartTimePoint[],
  times: Float64Array,
  bucketStart: number,
  bucketEnd: number,
  maxGapMs: number | null,
): GapBoundary | null {
  if (maxGapMs === null) {
    return null;
  }

  let bestDelta = maxGapMs;
  let beforeIdx = -1;
  let afterIdx = -1;

  for (let i = bucketStart + 1; i < bucketEnd; i += 1) {
    const prev = points[i - 1];

    if (prev === undefined) {
      continue;
    }

    const prevEnd = getPointEndTime(prev, times[i - 1] ?? 0);
    const delta = (times[i] ?? 0) - prevEnd;

    if (delta > bestDelta) {
      bestDelta = delta;
      beforeIdx = i - 1;
      afterIdx = i;
    }
  }

  return beforeIdx >= 0 ? { beforeIdx, afterIdx } : null;
}

function scanKeyExtrema(
  points: readonly ChartTimePoint[],
  bucketStart: number,
  bucketEnd: number,
  key: string,
): KeyExtremaScan {
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  let minIdx = -1;
  let maxIdx = -1;
  let firstNullIdx = -1;

  for (let i = bucketStart; i < bucketEnd; i += 1) {
    const value = points[i]?.values[key];

    if (!isFiniteMetric(value)) {
      if (firstNullIdx < 0) {
        firstNullIdx = i;
      }

      continue;
    }

    if (value < minVal) {
      minVal = value;
      minIdx = i;
    }

    if (value > maxVal) {
      maxVal = value;
      maxIdx = i;
    }
  }

  const span = minIdx >= 0 ? maxVal - minVal : 0;
  const mid = minIdx >= 0 ? minVal + span / 2 : 0;
  const priority = span / Math.max(Math.abs(mid), 1);

  return { minIdx, maxIdx, priority, firstNullIdx };
}

function collectSeriesExtremaCandidates(
  points: readonly ChartTimePoint[],
  bucketStart: number,
  bucketEnd: number,
  metricKeys: readonly string[],
): SeriesExtremaScan {
  const extrema: BucketCandidate[] = [];
  const nullIndices: number[] = [];
  let anyFinite = false;

  for (const key of metricKeys) {
    const scan = scanKeyExtrema(points, bucketStart, bucketEnd, key);

    if (scan.minIdx >= 0 && scan.maxIdx >= 0) {
      anyFinite = true;
      extrema.push({ index: scan.minIdx, priority: scan.priority });

      if (scan.maxIdx !== scan.minIdx) {
        extrema.push({ index: scan.maxIdx, priority: scan.priority });
      }
    }

    if (scan.firstNullIdx >= 0 && scan.minIdx >= 0) {
      nullIndices.push(scan.firstNullIdx);
    }
  }

  return { extrema, nullIndices, anyFinite };
}

function addUniqueIndex(
  selected: Set<number>,
  index: number,
  capacity: number,
): void {
  if (selected.size < capacity) {
    selected.add(index);
  }
}

function selectSmallBucketIndices(
  points: readonly ChartTimePoint[],
  bucketStart: number,
  bucketEnd: number,
  metricKeys: readonly string[],
  previousBucketWasAllNull: boolean,
): BucketScanResult {
  const all: number[] = [];
  let anyFinite = false;

  for (let i = bucketStart; i < bucketEnd; i += 1) {
    const point = points[i];

    if (point !== undefined && hasAnyFiniteMetric(point, metricKeys)) {
      anyFinite = true;
    }

    all.push(i);
  }

  if (!anyFinite) {
    return previousBucketWasAllNull
      ? { indices: [], allNull: true }
      : { indices: [bucketStart], allNull: true };
  }

  return { indices: all, allNull: false };
}

function addExtremaCandidates(
  selected: Set<number>,
  extrema: readonly BucketCandidate[],
  capacity: number,
): void {
  if (selected.size + extrema.length <= capacity) {
    for (const candidate of extrema) {
      selected.add(candidate.index);
    }

    return;
  }

  const ranked = [...extrema].sort(
    (left, right) => right.priority - left.priority,
  );

  for (const candidate of ranked) {
    addUniqueIndex(selected, candidate.index, capacity);
  }
}

function selectBucketIndices(
  points: readonly ChartTimePoint[],
  times: Float64Array,
  bucketStart: number,
  bucketEnd: number,
  metricKeys: readonly string[],
  slotsPerBucket: number,
  maxGapMs: number | null,
  previousBucketWasAllNull: boolean,
): BucketScanResult {
  const count = bucketEnd - bucketStart;

  if (count <= 0) {
    return { indices: [], allNull: previousBucketWasAllNull };
  }

  if (count <= slotsPerBucket) {
    return selectSmallBucketIndices(
      points,
      bucketStart,
      bucketEnd,
      metricKeys,
      previousBucketWasAllNull,
    );
  }

  const { extrema, nullIndices, anyFinite } = collectSeriesExtremaCandidates(
    points,
    bucketStart,
    bucketEnd,
    metricKeys,
  );

  if (!anyFinite) {
    return previousBucketWasAllNull
      ? { indices: [], allNull: true }
      : { indices: [bucketStart], allNull: true };
  }

  const selected = new Set<number>();
  addUniqueIndex(selected, bucketStart, slotsPerBucket);
  addUniqueIndex(selected, bucketEnd - 1, slotsPerBucket);

  const gapBoundary = findBucketGapBoundary(
    points,
    times,
    bucketStart,
    bucketEnd,
    maxGapMs,
  );

  if (gapBoundary !== null) {
    addUniqueIndex(selected, gapBoundary.beforeIdx, slotsPerBucket);
    addUniqueIndex(selected, gapBoundary.afterIdx, slotsPerBucket);
  }

  addExtremaCandidates(selected, extrema, slotsPerBucket);

  for (const nullIdx of nullIndices) {
    addUniqueIndex(selected, nullIdx, slotsPerBucket);
  }

  const sorted = [...selected].sort((left, right) => left - right);

  return { indices: sorted, allNull: false };
}

function isRawIntervalGap(
  points: readonly ChartTimePoint[],
  times: Float64Array,
  idx: number,
  maxGapMs: number,
  metricKeys: readonly string[],
): boolean {
  const curr = points[idx];
  const next = points[idx + 1];

  if (curr === undefined || next === undefined) {
    return false;
  }

  const currEnd = getPointEndTime(curr, times[idx] ?? 0);

  if ((times[idx + 1] ?? 0) - currEnd <= maxGapMs) {
    return false;
  }

  return (
    hasAnyFiniteMetric(curr, metricKeys) && hasAnyFiniteMetric(next, metricKeys)
  );
}

function collectRawGapPositions(
  points: readonly ChartTimePoint[],
  times: Float64Array,
  scanStart: number,
  scanEnd: number,
  maxGapMs: number | null,
  metricKeys: readonly string[],
): readonly number[] {
  if (maxGapMs === null || scanEnd - scanStart < 2) {
    return [];
  }

  const gapAfter: number[] = [];

  for (let i = scanStart; i < scanEnd - 1; i += 1) {
    if (isRawIntervalGap(points, times, i, maxGapMs, metricKeys)) {
      gapAfter.push(i);
    }
  }

  return gapAfter;
}

function advanceGapCursor(
  rawGapPositions: readonly number[],
  cursor: number,
  limitIdx: number,
): number {
  let nextCursor = cursor;

  while (
    nextCursor < rawGapPositions.length &&
    (rawGapPositions[nextCursor] ?? -1) < limitIdx
  ) {
    nextCursor += 1;
  }

  return nextCursor;
}

function buildProjectedGapBetween<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  prevRawIdx: number,
  currRawIdx: number,
  metricKeys: readonly string[],
): ChartGapPoint {
  const prevPoint = index.points[prevRawIdx];
  const prevTime = index.times[prevRawIdx] ?? 0;

  const prevEnd =
    prevPoint === undefined ? prevTime : getPointEndTime(prevPoint, prevTime);

  const currTime = index.times[currRawIdx] ?? prevEnd;

  return createGapPoint(getGapMidpoint(prevEnd, currTime), metricKeys);
}

function materializeProjectedPoints<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  selectedIndices: readonly number[],
  rawGapPositions: readonly number[],
  metricKeys: readonly string[],
): MaterializedProjection<T> {
  const output: ProjectedChartPoint<T>[] = [];
  let gapCursor = 0;
  let gapSentinelCount = 0;

  for (let s = 0; s < selectedIndices.length; s += 1) {
    const rawIdx = selectedIndices[s];

    if (rawIdx === undefined) {
      continue;
    }

    const point = index.points[rawIdx];

    if (point === undefined) {
      continue;
    }

    if (s > 0 && rawGapPositions.length > 0) {
      const prevRawIdx = selectedIndices[s - 1] ?? -1;
      gapCursor = advanceGapCursor(rawGapPositions, gapCursor, prevRawIdx);

      const nextGapIdx = rawGapPositions[gapCursor];

      if (nextGapIdx !== undefined && nextGapIdx < rawIdx) {
        output.push(
          buildProjectedGapBetween(index, prevRawIdx, rawIdx, metricKeys),
        );
        gapSentinelCount += 1;
        gapCursor = advanceGapCursor(rawGapPositions, gapCursor, rawIdx);
      }
    }

    output.push(point);
  }

  return { points: output, gapSentinelCount };
}

function resolveBucketPlan(
  innerBudget: number,
  metricKeyCount: number,
): BucketPlan {
  const idealSlots = Math.max(MIN_DATA_ROW_BUDGET, 2 * metricKeyCount + 2);

  if (innerBudget >= idealSlots) {
    const bucketCount = Math.max(1, Math.floor(innerBudget / idealSlots));

    return { bucketCount, slotsPerBucket: idealSlots };
  }

  return { bucketCount: 1, slotsPerBucket: Math.max(2, innerBudget) };
}

function resolveBucketEnd(
  times: Float64Array,
  bucketIndex: number,
  bucketCount: number,
  bucketStart: number,
  visibleStart: number,
  visibleEnd: number,
  viewRange: ChartTimeRange,
): number {
  if (bucketIndex === bucketCount - 1) {
    return visibleEnd;
  }

  const viewSpan = viewRange.end - viewRange.start;

  if (viewSpan > 0) {
    const boundaryMs =
      viewRange.start + ((bucketIndex + 1) / bucketCount) * viewSpan;

    return lowerBoundInSlice(times, boundaryMs, bucketStart, visibleEnd);
  }

  const visibleCount = visibleEnd - visibleStart;

  return (
    visibleStart + Math.floor(((bucketIndex + 1) * visibleCount) / bucketCount)
  );
}

function downsampleSliceIndices<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  visibleStart: number,
  visibleEnd: number,
  viewRange: ChartTimeRange,
  innerBudget: number,
  metricKeys: readonly string[],
  maxGapMs: number | null,
): readonly number[] {
  const { bucketCount, slotsPerBucket } = resolveBucketPlan(
    innerBudget,
    metricKeys.length,
  );

  const selected: number[] = [];
  let previousWasAllNull = false;
  let cursor = visibleStart;

  for (let b = 0; b < bucketCount && cursor < visibleEnd; b += 1) {
    const bucketStart = cursor;

    const bucketEnd = resolveBucketEnd(
      index.times,
      b,
      bucketCount,
      bucketStart,
      visibleStart,
      visibleEnd,
      viewRange,
    );

    if (bucketEnd <= bucketStart) {
      continue;
    }

    const scan = selectBucketIndices(
      index.points,
      index.times,
      bucketStart,
      bucketEnd,
      metricKeys,
      slotsPerBucket,
      maxGapMs,
      previousWasAllNull,
    );

    previousWasAllNull = scan.allNull;

    for (const idx of scan.indices) {
      selected.push(idx);
    }

    cursor = bucketEnd;
  }

  return selected;
}

function resolveProjectionBudget(options: ProjectTimeSeriesOptions): number {
  const safeWidthPx = Number.isFinite(options.widthPx)
    ? Math.max(1, Math.floor(options.widthPx))
    : DEFAULT_WIDTH_PX;

  const rowsPerPixel = isPositiveFinite(options.rowsPerPixel)
    ? options.rowsPerPixel
    : DEFAULT_ROWS_PER_PIXEL;

  return Math.max(MIN_DATA_ROW_BUDGET, Math.floor(safeWidthPx * rowsPerPixel));
}

function resolveEdgeContext(
  includeEdgeContext: boolean,
  visibleStartIndex: number,
  visibleEndIndex: number,
  totalLength: number,
): EdgeContextIndices {
  const leftIdx =
    includeEdgeContext && visibleStartIndex > 0 ? visibleStartIndex - 1 : -1;

  const rightIdx =
    includeEdgeContext && visibleEndIndex < totalLength ? visibleEndIndex : -1;

  const count = (leftIdx >= 0 ? 1 : 0) + (rightIdx >= 0 ? 1 : 0);

  return { leftIdx, rightIdx, count };
}

function assembleSelectedIndices(
  edge: EdgeContextIndices,
  innerIndices: readonly number[],
): readonly number[] {
  const selectedIndices: number[] = [];

  if (edge.leftIdx >= 0) {
    selectedIndices.push(edge.leftIdx);
  }

  for (const idx of innerIndices) {
    selectedIndices.push(idx);
  }

  if (edge.rightIdx >= 0) {
    selectedIndices.push(edge.rightIdx);
  }

  return selectedIndices;
}

function buildEmptyProjection(
  visibleStartIndex: number,
  visibleEndIndex: number,
): ProjectedTimeSeries<never> {
  return {
    points: [],
    visibleStartIndex,
    visibleEndIndex,
    rawVisibleCount: 0,
    dataRowCount: 0,
    gapSentinelCount: 0,
    downsampled: false,
  };
}

function resolveViewRange(
  bounds: ChartTimeRange,
  viewport?: ChartTimeRange | null,
): ChartTimeRange {
  if (viewport === undefined || viewport === null) {
    return bounds;
  }

  return normalizeValidRange(viewport) ?? bounds;
}

function selectInnerIndices<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  visibleStartIndex: number,
  visibleEndIndex: number,
  viewRange: ChartTimeRange,
  downsampled: boolean,
  innerBudget: number,
  metricKeys: readonly string[],
  maxGapMs: number | null,
): readonly number[] {
  if (downsampled) {
    return downsampleSliceIndices(
      index,
      visibleStartIndex,
      visibleEndIndex,
      viewRange,
      innerBudget,
      metricKeys,
      maxGapMs,
    );
  }

  return Array.from(
    { length: visibleEndIndex - visibleStartIndex },
    (_, offset) => visibleStartIndex + offset,
  );
}

function isProjectionEmpty(
  rawVisibleCount: number,
  includeEdgeContext: boolean,
  visibleStartIndex: number,
  visibleEndIndex: number,
  totalLength: number,
): boolean {
  if (rawVisibleCount > 0) {
    return false;
  }

  return (
    !includeEdgeContext ||
    visibleStartIndex <= 0 ||
    visibleEndIndex >= totalLength
  );
}

/**
 * Derive a viewport- and width-bounded shared-row projection from a `SortedTimeIndex`.
 * Preserves shared timestamps across all series, multiseries/range extrema, explicit null
 * boundaries, and opt-in `maxGapMs` sentinels evaluated against raw adjacency.
 */
function projectTimeSeries<T extends ChartTimePoint>(
  index: SortedTimeIndex<T>,
  options: ProjectTimeSeriesOptions,
): ProjectedTimeSeries<T> {
  if (index.points.length === 0 || index.bounds === null) {
    return buildEmptyProjection(0, 0);
  }

  const viewRange = resolveViewRange(index.bounds, options.viewport);
  const visibleStartIndex = lowerBoundTimeIndex(index, viewRange.start);
  const visibleEndIndex = upperBoundTimeIndex(index, viewRange.end);
  const rawVisibleCount = visibleEndIndex - visibleStartIndex;
  const includeEdgeContext = options.includeEdgeContext ?? true;

  if (
    isProjectionEmpty(
      rawVisibleCount,
      includeEdgeContext,
      visibleStartIndex,
      visibleEndIndex,
      index.points.length,
    )
  ) {
    return buildEmptyProjection(visibleStartIndex, visibleEndIndex);
  }

  const edge = resolveEdgeContext(
    includeEdgeContext,
    visibleStartIndex,
    visibleEndIndex,
    index.points.length,
  );

  const maxDataRows = resolveProjectionBudget(options);
  const metricKeys = inferMetricKeys(index.points, options.metricKeys);
  const maxGapMs = isPositiveFinite(options.maxGapMs) ? options.maxGapMs : null;
  const downsampled = rawVisibleCount + edge.count > maxDataRows;

  const innerIndices = selectInnerIndices(
    index,
    visibleStartIndex,
    visibleEndIndex,
    viewRange,
    downsampled,
    Math.max(2, maxDataRows - edge.count),
    metricKeys,
    maxGapMs,
  );

  const selectedIndices = assembleSelectedIndices(edge, innerIndices);
  const scanStart = edge.leftIdx >= 0 ? edge.leftIdx : visibleStartIndex;
  const scanEnd = edge.rightIdx >= 0 ? edge.rightIdx + 1 : visibleEndIndex;

  const rawGapPositions = collectRawGapPositions(
    index.points,
    index.times,
    scanStart,
    scanEnd,
    maxGapMs,
    metricKeys,
  );

  const { points, gapSentinelCount } = materializeProjectedPoints(
    index,
    selectedIndices,
    rawGapPositions,
    metricKeys,
  );

  return {
    points,
    visibleStartIndex,
    visibleEndIndex,
    rawVisibleCount,
    dataRowCount: selectedIndices.length,
    gapSentinelCount,
    downsampled,
  };
}

type ExactHoverAxisInfo =
  | {
      readonly axisDim: "x";
      readonly axisIndex: number;
      readonly value: number;
    }
  | { readonly axisDim: "y"; readonly axisIndex: number };

type ExactHoverActionPayload =
  | {
      readonly type: "updateAxisPointer";
      readonly x: number;
      readonly y: number;
      readonly axesInfo: readonly ExactHoverAxisInfo[];
    }
  | {
      readonly type: "updateAxisPointer";
      readonly currTrigger: "leave";
    };

interface ExactHoverChart {
  containPixel(finder: { gridIndex: number }, value: [number, number]): boolean;
  convertFromPixel(
    finder: { xAxisIndex: number },
    value: number,
  ): number | number[];
  convertToPixel(
    finder: { xAxisIndex: number },
    value: number,
  ): number | number[];
  dispatchAction(
    payload: ExactHoverActionPayload,
    opt?: { silent?: boolean },
  ): void;
  getHeight(): number;
  isDisposed(): boolean;
}

type ExactHoverPointResolver<T extends ChartTimePoint = ChartTimePoint> = (
  timeMs: number,
  range: ChartTimeRange | null,
) => T | null;

interface ExactHoverPointSource<T extends ChartTimePoint = ChartTimePoint> {
  index?: SortedTimeIndex<T> | null;
  findPoint?: ExactHoverPointResolver<T>;
}

interface ExactHoverDisplayOptions<T extends ChartTimePoint = ChartTimePoint> {
  y?: number;
  cursorMs?: number;
  range?: ChartTimeRange | null;
  silent?: boolean;
  onPointChange?: (point: T | null) => void;
}

interface ExactHoverTimeDisplayOptions<
  T extends ChartTimePoint = ChartTimePoint,
>
  extends ExactHoverPointSource<T>, ExactHoverDisplayOptions<T> {}

interface ExactHoverClearOptions<T extends ChartTimePoint = ChartTimePoint> {
  silent?: boolean;
  onPointChange?: (point: T | null) => void;
}

interface ExactTimeHoverBindingOptions<
  T extends ChartTimePoint = ChartTimePoint,
> extends ExactHoverPointSource<T> {
  chart: ExactHoverChart;
  element: HTMLElement;
  range?: ChartTimeRange | null;
  getRange?: () => ChartTimeRange | null;
  onPointChange?: (point: T | null) => void;
}

interface ResolvedPointerHit<T extends ChartTimePoint> {
  readonly point: T;
  readonly y: number;
  readonly range: ChartTimeRange | null;
}

/**
 * Option overrides for projected local Cartesian time charts.
 * Apply only when exact hover is active; leave unsampled charts untouched.
 */
const EXACT_HOVER_X_AXIS_POINTER = {
  snap: false,
  animation: false,
} as const;

const EXACT_HOVER_TOOLTIP_OPTION = {
  triggerOn: "none",
  transitionDuration: 0,
} as const;

function readFiniteNumber(value: number | number[]): number | null {
  return Number.isFinite(value) ? Number(value) : null;
}

function isTimeInRange(
  timeMs: number,
  range: ChartTimeRange | null | undefined,
): boolean {
  if (!range) {
    return true;
  }

  return timeMs >= range.start && timeMs <= range.end;
}

function dispatchHoverAction(
  chart: ExactHoverChart,
  payload: ExactHoverActionPayload,
  silent: boolean,
): void {
  if (silent) {
    chart.dispatchAction(payload, { silent: true });
  } else {
    chart.dispatchAction(payload);
  }
}

function resolveDisplayPixelX(
  chart: ExactHoverChart,
  exactTime: number | null,
  range: ChartTimeRange | null | undefined,
): number | null {
  if (
    exactTime === null ||
    !Number.isFinite(exactTime) ||
    !isTimeInRange(exactTime, range)
  ) {
    return null;
  }

  return readFiniteNumber(chart.convertToPixel({ xAxisIndex: 0 }, exactTime));
}

function buildExactHoverPayload(
  chart: ExactHoverChart,
  exactTime: number,
  pixelX: number,
  y: number | undefined,
): ExactHoverActionPayload {
  const hasPointerY = y !== undefined && Number.isFinite(y);
  const pixelY = hasPointerY ? y : chart.getHeight() / 2;

  const axesInfo: readonly ExactHoverAxisInfo[] = hasPointerY
    ? [
        { axisDim: "x", axisIndex: 0, value: exactTime },
        { axisDim: "y", axisIndex: 0 },
      ]
    : [{ axisDim: "x", axisIndex: 0, value: exactTime }];

  return {
    type: "updateAxisPointer",
    x: pixelX,
    y: pixelY,
    axesInfo,
  };
}

function resolvePointerHit<T extends ChartTimePoint>(
  chart: ExactHoverChart,
  element: HTMLElement,
  clientX: number,
  clientY: number,
  source: ExactHoverPointSource<T>,
  range: ChartTimeRange | null,
): ResolvedPointerHit<T> | null {
  const { left, top } = element.getBoundingClientRect();
  const x = clientX - left;
  const y = clientY - top;

  if (!chart.containPixel({ gridIndex: 0 }, [x, y])) {
    return null;
  }

  const rawTime = readFiniteNumber(
    chart.convertFromPixel({ xAxisIndex: 0 }, x),
  );

  if (rawTime === null) {
    return null;
  }

  const point = resolveExactTimePoint(rawTime, range, source);

  return point ? { point, y, range } : null;
}

function resolveExactTimePoint<T extends ChartTimePoint>(
  timeMs: number,
  range: ChartTimeRange | null,
  source: ExactHoverPointSource<T>,
): T | null {
  if (!Number.isFinite(timeMs)) {
    return null;
  }

  if (source.findPoint) {
    return source.findPoint(timeMs, range);
  }

  if (source.index) {
    return findNearestTimePoint(source.index, timeMs, range);
  }

  return null;
}

function clearExactTimeHover<T extends ChartTimePoint>(
  chart: ExactHoverChart,
  options: ExactHoverClearOptions<T> = {},
): void {
  options.onPointChange?.(null);

  if (chart.isDisposed()) {
    return;
  }

  dispatchHoverAction(
    chart,
    { type: "updateAxisPointer", currTrigger: "leave" },
    options.silent === true,
  );
}

/**
 * Render the axis pointer and tooltip at an exact raw time point.
 * Updates the mutable tooltip handoff callback synchronously before dispatching
 * so ECharts tooltip.formatter reads the exact raw point with zero React re-renders.
 */
function displayExactTimePoint<T extends ChartTimePoint>(
  chart: ExactHoverChart,
  point: T,
  options: ExactHoverDisplayOptions<T> = {},
): boolean {
  if (chart.isDisposed()) {
    options.onPointChange?.(null);

    return false;
  }

  const exactTime = options.cursorMs ?? point.timeMs;
  const pixelX = resolveDisplayPixelX(chart, exactTime, options.range);

  if (pixelX === null || exactTime === null) {
    clearExactTimeHover(chart, {
      silent: options.silent,
      onPointChange: options.onPointChange,
    });

    return false;
  }

  options.onPointChange?.(point);

  dispatchHoverAction(
    chart,
    buildExactHoverPayload(chart, exactTime, pixelX, options.y),
    options.silent === true,
  );

  return true;
}

/**
 * Resolve the nearest raw time point for `timeMs` and render it on the chart.
 * Useful for keyboard exact-date navigation and silent peer crosshair forwarding.
 */
function displayExactTime<T extends ChartTimePoint>(
  chart: ExactHoverChart,
  timeMs: number,
  options: ExactHoverTimeDisplayOptions<T>,
): T | null {
  const range = options.range ?? null;

  if (!Number.isFinite(timeMs) || !isTimeInRange(timeMs, range)) {
    clearExactTimeHover(chart, {
      silent: options.silent,
      onPointChange: options.onPointChange,
    });

    return null;
  }

  const point = resolveExactTimePoint(timeMs, range, options);

  if (!point) {
    clearExactTimeHover(chart, {
      silent: options.silent,
      onPointChange: options.onPointChange,
    });

    return null;
  }

  return displayExactTimePoint(chart, point, { ...options, cursorMs: timeMs })
    ? point
    : null;
}

interface HoverTrackerState<T extends ChartTimePoint> {
  frame: number;
  pendingClientX: number;
  pendingClientY: number;
  active: boolean;
  lastPoint: T | null;
  lastY: number;
}

function resetTrackerState<T extends ChartTimePoint>(
  state: HoverTrackerState<T>,
): void {
  state.active = false;
  state.lastPoint = null;
  state.lastY = Number.NaN;
}

function isSamePointerHit<T extends ChartTimePoint>(
  state: HoverTrackerState<T>,
  hit: ResolvedPointerHit<T>,
): boolean {
  return (
    state.active &&
    hit.point === state.lastPoint &&
    Math.abs(hit.y - state.lastY) < 0.5
  );
}

function clearTrackerHover<T extends ChartTimePoint>(
  state: HoverTrackerState<T>,
  chart: ExactHoverChart,
  silent: boolean,
  onPointChange: ((point: T | null) => void) | undefined,
): void {
  if (!state.active) {
    return;
  }

  resetTrackerState(state);
  clearExactTimeHover(chart, { silent, onPointChange });
}

function flushTrackerPointer<T extends ChartTimePoint>(
  state: HoverTrackerState<T>,
  options: ExactTimeHoverBindingOptions<T>,
  source: ExactHoverPointSource<T>,
): void {
  state.frame = 0;

  if (options.chart.isDisposed()) {
    resetTrackerState(state);
    options.onPointChange?.(null);

    return;
  }

  const currentRange = options.getRange
    ? options.getRange()
    : (options.range ?? null);

  const hit = resolvePointerHit(
    options.chart,
    options.element,
    state.pendingClientX,
    state.pendingClientY,
    source,
    currentRange,
  );

  if (!hit) {
    clearTrackerHover(state, options.chart, false, options.onPointChange);

    return;
  }

  if (isSamePointerHit(state, hit)) {
    return;
  }

  const shown = displayExactTimePoint(options.chart, hit.point, {
    y: hit.y,
    range: hit.range,
    silent: false,
    onPointChange: options.onPointChange,
  });

  state.active = shown;
  state.lastPoint = shown ? hit.point : null;
  state.lastY = shown ? hit.y : Number.NaN;
}

/**
 * Bind rAF-coalesced exact pointer tracking for projected local Cartesian time charts.
 * Performs no React state updates per move and clears pointer state on leave and cleanup.
 */
function bindExactTimeHover<T extends ChartTimePoint>(
  options: ExactTimeHoverBindingOptions<T>,
): () => void {
  const { chart, element, index, findPoint, onPointChange } = options;
  const source: ExactHoverPointSource<T> = { index, findPoint };

  const state: HoverTrackerState<T> = {
    frame: 0,
    pendingClientX: 0,
    pendingClientY: 0,
    active: false,
    lastPoint: null,
    lastY: Number.NaN,
  };

  function cancelPendingFrame() {
    if (state.frame !== 0) {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
    }
  }

  function handlePointerMove(event: PointerEvent) {
    if (event.pointerType === "mouse" && event.buttons !== 0) {
      return;
    }

    state.pendingClientX = event.clientX;
    state.pendingClientY = event.clientY;

    if (state.frame === 0) {
      state.frame = requestAnimationFrame(() =>
        flushTrackerPointer(state, options, source),
      );
    }
  }

  function handlePointerLeave() {
    cancelPendingFrame();
    clearTrackerHover(state, chart, false, onPointChange);
  }

  element.addEventListener("pointermove", handlePointerMove, { passive: true });
  element.addEventListener("pointerleave", handlePointerLeave);
  element.addEventListener("pointercancel", handlePointerLeave);

  return () => {
    element.removeEventListener("pointermove", handlePointerMove);
    element.removeEventListener("pointerleave", handlePointerLeave);
    element.removeEventListener("pointercancel", handlePointerLeave);
    cancelPendingFrame();

    if (state.active) {
      clearTrackerHover(state, chart, true, onPointChange);
    } else {
      onPointChange?.(null);
    }
  };
}

export type ChartRow = Readonly<Record<string, string | number | null>>;

export type ChartType =
  "line" | "bar" | "area" | "pie" | "range" | "combo" | ExtraChartType;

export interface ChartSeries extends ExtraChartSeries {
  key: string;
  label: string;
  color?: string;
  axis?: string;
  geometry?: ChartSeriesGeometry;
  stack?: string;
  /** Lower bound row key for `type="range"` charts (defaults to `key`). */
  minKey?: string;
  /** Upper bound row key for `type="range"` charts. */
  maxKey?: string;
}

export interface ChartRange {
  start: number;
  end: number;
}

export interface ChartQuery extends ChartRange {
  resolution: number;
  signal: AbortSignal;
}

export type ChartSelection =
  | { type: "point"; x: string | number }
  | { type: "range"; start: number; end: number };

export interface ChartPage {
  rows: readonly ChartRow[];
  total: number;
}

/**
 * Remote time-series provider contract: `range` gives `[start, end]` epoch-ms bounds,
 * `load` returns bounded rows (`xKey` is bucket start, optional `bucketEnd: number`),
 * and `loadPage` returns exact paginated raw rows for "View data".
 */
export interface ChartDataSource {
  range: ChartRange;
  load(query: ChartQuery): Promise<readonly ChartRow[]>;
  loadPage(
    query: ChartRange & { offset: number; limit: number; signal: AbortSignal },
  ): Promise<ChartPage>;
}

interface KiraChartBaseProps {
  type: ChartType;
  title: string;
  description?: string;
  xKey: string;
  series: readonly ChartSeries[];
  loading?: boolean;
  timeZone?: string;
  formatValue?: (value: number) => string;
  selection?: ChartSelection | null;
  onSelectionChange?: (selection: ChartSelection | null) => void;
  annotations?: readonly ChartAnnotation[];
  yKey?: string;
  radarIndicators?: RadarIndicatorBoundsMap;
  heatmapVisualMap?: HeatmapVisualMapConfig;
  palette?: "theme" | "colorblind";
  axes?: readonly ChartAxis[];
  layout?: ChartSeriesLayout;
  /** Adds a toggle for brushing a range on a time chart. */
  brush?: boolean;
  /** Enables wheel zoom without a modifier on time charts. */
  wheelZoom?: boolean;
  /** Inserts a gap on local time charts when adjacent readings exceed this interval. */
  maxGapMs?: number;
  viewport?: ChartRange | null;
  onViewportChange?: (range: ChartRange) => void;
  sync?: ChartSync;
  /** Controlled list of hidden series keys (or pie slice IDs). */
  hiddenSeries?: readonly string[];
  /** Initial hidden series keys (or pie slice IDs) when uncontrolled. */
  defaultHiddenSeries?: readonly string[];
  /** Called when legend visibility toggles change the hidden set. */
  onHiddenSeriesChange?: (hiddenSeries: readonly string[]) => void;
  className?: string;
}

export interface KiraLocalChartProps extends KiraChartBaseProps {
  data?: readonly ChartRow[];
  source?: never;
  xType?: "category" | "time";
  followLatest?: ChartFollowLatest;
}

export interface KiraRemoteChartProps extends KiraChartBaseProps {
  source: ChartDataSource;
  data?: never;
  xType?: "time";
  followLatest?: never;
}

export type KiraChartProps = KiraLocalChartProps | KiraRemoteChartProps;

export interface ChartSparklineProps {
  data: readonly number[];
  color: string;
  className?: string;
}

interface NormalizedChartPoint {
  x: string | number;
  timeMs: number | null;
  bucketEnd: number | null;
  values: Readonly<Record<string, number | null>>;
  rawRow: ChartRow;
}

export interface ResolvedChartTheme {
  palette: readonly string[];
  foreground: string;
  mutedForeground: string;
  border: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  card: string;
  fontSans: string;
  fontMono: string;
}

interface SparklineEChartsCore {
  graphic: (typeof import("echarts/core"))["graphic"];
  init: (typeof import("echarts/core"))["init"];
}

interface FullEChartsCore {
  init: (typeof import("echarts/core"))["init"];
}

let sparklineEnginePromise: Promise<SparklineEChartsCore> | null = null;
let fullEnginePromise: Promise<FullEChartsCore> | null = null;

async function initSparklineECharts(): Promise<SparklineEChartsCore> {
  try {
    const [core, canvasRenderer] = await Promise.all([
      import("echarts/core").then(({ graphic, init, use }) => ({
        graphic,
        init,
        use,
      })),
      import("echarts/renderers").then(({ CanvasRenderer }) => CanvasRenderer),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/chart/line"),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/component/grid"),
    ]);

    core.use([canvasRenderer]);

    return { graphic: core.graphic, init: core.init };
  } catch (error) {
    sparklineEnginePromise = null;
    throw error;
  }
}

function loadSparklineECharts(): Promise<SparklineEChartsCore> {
  if (sparklineEnginePromise === null) {
    sparklineEnginePromise = initSparklineECharts();
  }

  return sparklineEnginePromise;
}

async function initFullECharts(): Promise<FullEChartsCore> {
  try {
    const [base] = await Promise.all([
      loadSparklineECharts(),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/component/aria"),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/component/dataZoomInside"),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/component/markArea"),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/component/markLine"),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/component/markPoint"),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/component/tooltip"),
    ]);

    return { init: base.init };
  } catch (error) {
    fullEnginePromise = null;
    throw error;
  }
}

function loadKiraECharts(): Promise<FullEChartsCore> {
  if (fullEnginePromise === null) {
    fullEnginePromise = initFullECharts();
  }

  return fullEnginePromise;
}

async function loadChartGeometry(type: ChartType): Promise<void> {
  if (isExtraChartType(type)) {
    await loadExtraChartEChartsModules(type);
  } else if (type === "bar" || type === "combo") {
    // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
    await import("echarts/lib/chart/bar");
  } else if (type === "range") {
    // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
    await import("echarts/lib/chart/custom");
  } else if (type === "pie") {
    // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
    await import("echarts/lib/chart/pie");
  }
}

const DEFAULT_LIGHT_PALETTE = [
  // kira-kit-ignore raw-colors: Canvas fallback palette when host theme tokens are unavailable.
  "#149691",
  // kira-kit-ignore raw-colors: Canvas fallback palette when host theme tokens are unavailable.
  "#dc6a35",
  // kira-kit-ignore raw-colors: Canvas fallback palette when host theme tokens are unavailable.
  "#b89328",
  // kira-kit-ignore raw-colors: Canvas fallback palette when host theme tokens are unavailable.
  "#7c6cc4",
  // kira-kit-ignore raw-colors: Canvas fallback palette when host theme tokens are unavailable.
  "#3e9a78",
] as const;

const DEFAULT_FALLBACK_THEME: ResolvedChartTheme = {
  palette: DEFAULT_LIGHT_PALETTE,
  // kira-kit-ignore raw-colors: Canvas fallback foreground when host theme tokens are unavailable.
  foreground: "#171717",
  // kira-kit-ignore raw-colors: Canvas fallback muted foreground when host theme tokens are unavailable.
  mutedForeground: "#737373",
  // kira-kit-ignore raw-colors: Canvas fallback border when host theme tokens are unavailable.
  border: "#e5e5e5",
  // kira-kit-ignore raw-colors: Canvas fallback popover background when host theme tokens are unavailable.
  popover: "#ffffff",
  // kira-kit-ignore raw-colors: Canvas fallback popover foreground when host theme tokens are unavailable.
  popoverForeground: "#171717",
  // kira-kit-ignore raw-colors: Canvas fallback primary when host theme tokens are unavailable.
  primary: "#be185d",
  // kira-kit-ignore raw-colors: Canvas fallback card surface when host theme tokens are unavailable.
  card: "#ffffff",
  fontSans: "ui-sans-serif, system-ui, sans-serif",
  fontMono: "ui-monospace, monospace",
};

const VAR_FUNCTION_PATTERN = /^var\(\s*(--[^,\s)]+)\s*(?:,\s*([^)]+))?\)$/;

/** Color formats natively parsed by ECharts / zrender (e.g. during hover emphasis liftColor). */
const ZRENDER_SAFE_COLOR_PATTERN =
  /^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?)\([^)]+\))$/i;

let colorProbeContext: CanvasRenderingContext2D | null | undefined;
const colorResolutionCache = new Map<string, string>();
const MAX_COLOR_CACHE_ENTRIES = 256;

let themeMutationEpoch = 0;
const themeListeners = new Set<() => void>();
let sharedThemeObserver: MutationObserver | null = null;

interface CachedThemeEntry {
  epoch: number;
  theme: ResolvedChartTheme;
}

const elementThemeCache = new WeakMap<Element, CachedThemeEntry>();

function getColorProbeContext(): CanvasRenderingContext2D | null {
  if (colorProbeContext !== undefined) {
    return colorProbeContext;
  }

  if (typeof document === "undefined") {
    colorProbeContext = null;

    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  colorProbeContext = canvas.getContext("2d", { willReadFrequently: true });

  return colorProbeContext;
}

function cacheResolvedColor(key: string, value: string): string {
  if (colorResolutionCache.size >= MAX_COLOR_CACHE_ENTRIES) {
    colorResolutionCache.clear();
  }

  colorResolutionCache.set(key, value);

  return value;
}

function probeCanvasColor(trimmed: string, fallback: string): string {
  const ctx = getColorProbeContext();

  if (!ctx) {
    return fallback;
  }

  // kira-kit-ignore raw-colors: Sentinel color to detect whether Canvas accepted the CSS color string.
  const sentinel = "#010203";
  ctx.fillStyle = sentinel;
  ctx.fillStyle = trimmed;

  if (ctx.fillStyle === sentinel && trimmed.toLowerCase() !== sentinel) {
    return fallback;
  }

  ctx.clearRect(0, 0, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  const pixel = ctx.getImageData(0, 0, 1, 1).data;
  const red = pixel[0] ?? 0;
  const green = pixel[1] ?? 0;
  const blue = pixel[2] ?? 0;
  const alpha = pixel[3] ?? 255;

  if (alpha >= 255) {
    // kira-kit-ignore raw-colors: Canvas pixel readback serialized as zrender-safe color string.
    return cacheResolvedColor(trimmed, `rgb(${red}, ${green}, ${blue})`);
  }

  // kira-kit-ignore raw-colors: Canvas pixel readback serialized as zrender-safe translucent color string.
  const translucent = `rgba(${red}, ${green}, ${blue}, ${Number((alpha / 255).toFixed(3))})`;

  return cacheResolvedColor(trimmed, translucent);
}

/**
 * Convert any CSS color (including CSS Color 4 formats like oklch or color-mix)
 * into a zrender-parseable sRGB color string for ECharts hover emphasis.
 */
function toZRenderColor(color: string, fallback: string): string {
  const trimmed = color.trim();

  if (trimmed.length === 0) {
    return fallback;
  }

  if (trimmed.toLowerCase() === "transparent") {
    // kira-kit-ignore raw-colors: Canonical transparent RGBA string for zrender.
    return "rgba(0, 0, 0, 0)";
  }

  if (ZRENDER_SAFE_COLOR_PATTERN.test(trimmed)) {
    return trimmed;
  }

  const cached = colorResolutionCache.get(trimmed);

  if (cached !== undefined) {
    return cached;
  }

  return probeCanvasColor(trimmed, fallback);
}

function unwrapCssVar(
  current: string,
  computed: CSSStyleDeclaration,
): string | null {
  const match = VAR_FUNCTION_PATTERN.exec(current);

  if (!match) {
    return current;
  }

  const tokenName = match[1];
  const resolved = tokenName ? computed.getPropertyValue(tokenName).trim() : "";

  if (resolved.length > 0) {
    return resolved;
  }

  const tokenFallback = match[2]?.trim() ?? "";

  return tokenFallback.length > 0 ? tokenFallback : null;
}

function resolveCssColorWithComputed(
  trimmed: string,
  computed: CSSStyleDeclaration,
  fallback: string,
): string {
  let current = trimmed;

  for (let depth = 0; depth < 5; depth += 1) {
    if (!current.startsWith("var(")) {
      return toZRenderColor(current, fallback);
    }

    const next = unwrapCssVar(current, computed);

    if (next === null) {
      return fallback;
    }

    current = next;
  }

  return fallback;
}

/** Resolve CSS custom properties (e.g. `var(--color-success)`) into Canvas/zrender-paintable colors. */
function resolveCssColor(
  value: string,
  element: Element | null,
  fallback: string = DEFAULT_FALLBACK_THEME.primary,
): string {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return fallback;
  }

  if (typeof window === "undefined" || element === null) {
    return trimmed.startsWith("var(")
      ? fallback
      : toZRenderColor(trimmed, fallback);
  }

  return resolveCssColorWithComputed(
    trimmed,
    window.getComputedStyle(element),
    fallback,
  );
}

function readToken(
  computed: CSSStyleDeclaration,
  token: string,
  fallback: string,
): string {
  const value = computed.getPropertyValue(token).trim();

  return value.length > 0 ? value : fallback;
}

function readColorToken(
  computed: CSSStyleDeclaration,
  token: string,
  fallback: string,
): string {
  return resolveCssColorWithComputed(
    readToken(computed, token, fallback),
    computed,
    fallback,
  );
}

function resolveChartTheme(element: Element | null): ResolvedChartTheme {
  if (typeof window === "undefined") {
    return DEFAULT_FALLBACK_THEME;
  }

  const target = element ?? document.documentElement;
  const cached = elementThemeCache.get(target);

  if (cached !== undefined && cached.epoch === themeMutationEpoch) {
    return cached.theme;
  }

  const computed = window.getComputedStyle(target);

  const theme: ResolvedChartTheme = {
    palette: [
      readColorToken(computed, "--chart-1", DEFAULT_LIGHT_PALETTE[0]),
      readColorToken(computed, "--chart-2", DEFAULT_LIGHT_PALETTE[1]),
      readColorToken(computed, "--chart-3", DEFAULT_LIGHT_PALETTE[2]),
      readColorToken(computed, "--chart-4", DEFAULT_LIGHT_PALETTE[3]),
      readColorToken(computed, "--chart-5", DEFAULT_LIGHT_PALETTE[4]),
    ],
    foreground: readColorToken(
      computed,
      "--foreground",
      DEFAULT_FALLBACK_THEME.foreground,
    ),
    mutedForeground: readColorToken(
      computed,
      "--muted-foreground",
      DEFAULT_FALLBACK_THEME.mutedForeground,
    ),
    border: readColorToken(computed, "--border", DEFAULT_FALLBACK_THEME.border),
    popover: readColorToken(
      computed,
      "--popover",
      DEFAULT_FALLBACK_THEME.popover,
    ),
    popoverForeground: readColorToken(
      computed,
      "--popover-foreground",
      DEFAULT_FALLBACK_THEME.popoverForeground,
    ),
    primary: readColorToken(
      computed,
      "--primary",
      DEFAULT_FALLBACK_THEME.primary,
    ),
    card: readColorToken(computed, "--card", DEFAULT_FALLBACK_THEME.card),
    fontSans: readToken(
      computed,
      "--font-sans",
      DEFAULT_FALLBACK_THEME.fontSans,
    ),
    fontMono: readToken(
      computed,
      "--font-mono",
      DEFAULT_FALLBACK_THEME.fontMono,
    ),
  };

  elementThemeCache.set(target, { epoch: themeMutationEpoch, theme });

  return theme;
}

/** Shared singleton MutationObserver so N mounted charts share 1 DOM observer. */
function observeThemeChanges(onChange: () => void): () => void {
  if (
    typeof document === "undefined" ||
    typeof MutationObserver === "undefined"
  ) {
    return () => {};
  }

  themeListeners.add(onChange);

  if (sharedThemeObserver === null) {
    sharedThemeObserver = new MutationObserver(() => {
      themeMutationEpoch += 1;

      for (const listener of themeListeners) {
        listener();
      }
    });

    sharedThemeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
  }

  return () => {
    themeListeners.delete(onChange);

    if (themeListeners.size === 0 && sharedThemeObserver !== null) {
      sharedThemeObserver.disconnect();
      sharedThemeObserver = null;
    }
  };
}

const DEFAULT_TIME_ZONE = "UTC";
const MIN_REMOTE_RESOLUTION = 60;
const MAX_REMOTE_RESOLUTION = 1200;
const REMOTE_PAGE_SIZE = 20;

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;
const MS_PER_YEAR = 365 * MS_PER_DAY;
const MIN_ZOOM_SPAN_MS = 1000;
const NUMERIC_STRING_PATTERN = /^-?\d+(\.\d+)?$/;

type ChartCell = string | number | null | undefined;

function isStringCell(value: ChartCell): value is string {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- ChartRow cells are string | number | null and must be decoded at the chart boundary.
  return typeof value === "string";
}

function isNumberCell(value: ChartCell): value is number {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- ChartRow cells are string | number | null and must be decoded at the chart boundary.
  return typeof value === "number";
}

/** Decode a cell into a finite epoch-millisecond timestamp, or null when missing/invalid. */
function normalizeTimeValue(value: ChartCell): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (isNumberCell(value)) {
    return Number.isFinite(value) ? value : null;
  }

  if (isStringCell(value)) {
    const trimmed = value.trim();

    if (trimmed.length === 0) {
      return null;
    }

    const numeric = Number(trimmed);

    if (Number.isFinite(numeric) && NUMERIC_STRING_PATTERN.test(trimmed)) {
      return numeric;
    }

    const parsed = Date.parse(trimmed);

    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

/** Decode a metric cell into a finite number, preserving 0 and treating null/non-finite as missing. */
function normalizeMetricValue(value: ChartCell): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (isNumberCell(value)) {
    return Number.isFinite(value) ? value : null;
  }

  return null;
}

function getRowBucketEnd(row: ChartRow): number | null {
  return normalizeTimeValue(row.bucketEnd);
}

function getRowXValue(
  row: ChartRow,
  xKey: string,
  xType: "category" | "time",
): string | number | null {
  const raw = row[xKey];

  if (raw === null || raw === undefined) {
    return null;
  }

  if (xType === "time") {
    return normalizeTimeValue(raw);
  }

  if (isStringCell(raw) || isNumberCell(raw)) {
    return raw;
  }

  return null;
}

function collectMetricKeys(series: readonly ChartSeries[]): readonly string[] {
  const seen = new Set<string>();
  const keys: string[] = [];

  for (const item of series) {
    if (!seen.has(item.key)) {
      seen.add(item.key);
      keys.push(item.key);
    }

    if (item.minKey !== undefined && !seen.has(item.minKey)) {
      seen.add(item.minKey);
      keys.push(item.minKey);
    }

    if (item.maxKey !== undefined && !seen.has(item.maxKey)) {
      seen.add(item.maxKey);
      keys.push(item.maxKey);
    }
  }

  return keys;
}

function extractRowValuesByKeys(row: ChartRow, metricKeys: readonly string[]) {
  const values: Record<string, number | null> = {};

  for (const key of metricKeys) {
    values[key] = normalizeMetricValue(row[key]);
  }

  return values;
}

function normalizeRows(
  rows: readonly ChartRow[],
  xKey: string,
  xType: "category" | "time",
  series: readonly ChartSeries[],
  pointCache?: WeakMap<ChartRow, NormalizedChartPoint>,
): readonly NormalizedChartPoint[] {
  if (rows.length === 0) {
    return [];
  }

  const metricKeys = collectMetricKeys(series);
  const isTime = xType === "time";
  const points: NormalizedChartPoint[] = [];

  for (const row of rows) {
    const cached = pointCache?.get(row);

    if (cached !== undefined) {
      points.push(cached);
      continue;
    }

    const x = getRowXValue(row, xKey, xType);

    if (x === null) {
      continue;
    }

    const timeMs = isTime && isNumberCell(x) ? x : null;

    const point = {
      x,
      timeMs,
      bucketEnd: isTime ? getRowBucketEnd(row) : null,
      values: extractRowValuesByKeys(row, metricKeys),
      rawRow: row,
    };

    pointCache?.set(row, point);
    points.push(point);
  }

  return points;
}

function normalizeRange(range: ChartRange): ChartRange {
  const start = Number.isFinite(range.start) ? range.start : 0;
  const end = Number.isFinite(range.end) ? range.end : start;

  return start <= end ? { start, end } : { start: end, end: start };
}

function clampRangeToBounds(range: ChartRange, bounds: ChartRange): ChartRange {
  const normalizedBounds = normalizeRange(bounds);
  const normalizedRange = normalizeRange(range);
  const start = Math.max(normalizedBounds.start, normalizedRange.start);
  const end = Math.min(normalizedBounds.end, normalizedRange.end);

  if (start > end) {
    return normalizedBounds;
  }

  return { start, end };
}

function isRangeZoomed(range: ChartRange, bounds: ChartRange): boolean {
  const normalizedBounds = normalizeRange(bounds);
  const normalizedRange = normalizeRange(range);
  const totalSpan = normalizedBounds.end - normalizedBounds.start;

  if (totalSpan <= 0) {
    return false;
  }

  const epsilon = Math.max(1, totalSpan * 0.001);

  return (
    normalizedRange.start - normalizedBounds.start > epsilon ||
    normalizedBounds.end - normalizedRange.end > epsilon
  );
}

/** Zoom around the center of the current range by `factor` (< 1 zooms in, > 1 zooms out). */
function zoomRange(
  range: ChartRange,
  bounds: ChartRange,
  factor: number,
): ChartRange {
  const normalizedBounds = normalizeRange(bounds);
  const normalizedRange = clampRangeToBounds(range, normalizedBounds);
  const totalSpan = normalizedBounds.end - normalizedBounds.start;

  if (totalSpan <= 0) {
    return normalizedBounds;
  }

  const currentSpan = normalizedRange.end - normalizedRange.start;

  const minSpan = Math.min(
    totalSpan,
    Math.max(MIN_ZOOM_SPAN_MS, totalSpan / 1000),
  );

  const nextSpan = Math.min(totalSpan, Math.max(minSpan, currentSpan * factor));
  const center = (normalizedRange.start + normalizedRange.end) / 2;

  let nextStart = Math.round(center - nextSpan / 2);
  let nextEnd = Math.round(center + nextSpan / 2);

  if (nextStart < normalizedBounds.start) {
    nextStart = normalizedBounds.start;
    nextEnd = Math.min(normalizedBounds.end, Math.round(nextStart + nextSpan));
  }

  if (nextEnd > normalizedBounds.end) {
    nextEnd = normalizedBounds.end;
    nextStart = Math.max(
      normalizedBounds.start,
      Math.round(nextEnd - nextSpan),
    );
  }

  return { start: nextStart, end: nextEnd };
}

/** Pan the current zoomed window left (-1) or right (+1) by 25% of its span. */
function panRange(
  range: ChartRange,
  bounds: ChartRange,
  direction: -1 | 1,
): ChartRange {
  const normalizedBounds = normalizeRange(bounds);
  const normalizedRange = clampRangeToBounds(range, normalizedBounds);
  const span = normalizedRange.end - normalizedRange.start;

  if (span <= 0) {
    return normalizedBounds;
  }

  const step = Math.max(1, Math.round(span * 0.25)) * direction;
  let nextStart = normalizedRange.start + step;
  let nextEnd = normalizedRange.end + step;

  if (nextStart < normalizedBounds.start) {
    nextStart = normalizedBounds.start;
    nextEnd = Math.min(normalizedBounds.end, nextStart + span);
  }

  if (nextEnd > normalizedBounds.end) {
    nextEnd = normalizedBounds.end;
    nextStart = Math.max(normalizedBounds.start, nextEnd - span);
  }

  return { start: nextStart, end: nextEnd };
}

function computeRemoteResolution(containerWidthPx: number): number {
  if (!Number.isFinite(containerWidthPx) || containerWidthPx <= 0) {
    return 240;
  }

  const buckets = Math.round(containerWidthPx / 2);

  return Math.max(
    MIN_REMOTE_RESOLUTION,
    Math.min(MAX_REMOTE_RESOLUTION, buckets),
  );
}

const defaultNumberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

function formatChartValue(
  value: number | null,
  formatValue?: (value: number) => string,
): string {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }

  return formatValue
    ? formatValue(value)
    : defaultNumberFormatter.format(value);
}

type DateFormatPreset = "sec" | "hour" | "day" | "date" | "month" | "tooltip";

const DATE_FORMAT_OPTIONS: Readonly<
  Record<DateFormatPreset, Intl.DateTimeFormatOptions>
> = {
  sec: {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  },
  hour: {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  },
  day: {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  },
  date: {
    month: "short",
    day: "numeric",
  },
  month: {
    year: "numeric",
    month: "short",
  },
  tooltip: {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  },
};

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();
const MAX_DATE_FORMATTER_CACHE = 64;

function getDateFormatter(
  timeZone: string,
  preset: DateFormatPreset,
): Intl.DateTimeFormat {
  const cacheKey = `${timeZone}\0${preset}`;
  const cached = dateFormatterCache.get(cacheKey);

  if (cached !== undefined) {
    return cached;
  }

  const options = DATE_FORMAT_OPTIONS[preset];
  let formatter: Intl.DateTimeFormat;

  try {
    formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone });
  } catch {
    formatter = new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone: DEFAULT_TIME_ZONE,
    });
  }

  if (dateFormatterCache.size >= MAX_DATE_FORMATTER_CACHE) {
    dateFormatterCache.clear();
  }

  dateFormatterCache.set(cacheKey, formatter);

  return formatter;
}

function formatTimeLabel(
  epochMs: number,
  timeZone: string,
  spanMs: number,
): string {
  if (!Number.isFinite(epochMs)) {
    return "—";
  }

  if (spanMs <= 2 * MS_PER_MINUTE) {
    return getDateFormatter(timeZone, "sec").format(epochMs);
  }

  if (spanMs <= MS_PER_DAY / 4) {
    return getDateFormatter(timeZone, "hour").format(epochMs);
  }

  if (spanMs <= 2 * MS_PER_DAY) {
    return getDateFormatter(timeZone, "day").format(epochMs);
  }

  if (spanMs <= MS_PER_YEAR / 4) {
    return getDateFormatter(timeZone, "date").format(epochMs);
  }

  return getDateFormatter(timeZone, "month").format(epochMs);
}

function formatTimeTooltip(
  epochMs: number,
  timeZone: string,
  bucketEnd?: number | null,
): string {
  if (!Number.isFinite(epochMs)) {
    return "—";
  }

  const formatter = getDateFormatter(timeZone, "tooltip");
  const startText = formatter.format(epochMs);

  if (bucketEnd !== null && bucketEnd !== undefined && bucketEnd > epochMs) {
    const endText = formatter.format(bucketEnd);

    return `${startText} – ${endText} (${timeZone})`;
  }

  return `${startText} (${timeZone})`;
}

function formatXValue(
  x: string | number,
  xType: "category" | "time",
  timeZone: string,
  bucketEnd?: number | null,
): string {
  if (xType === "time" && isNumberCell(x)) {
    return formatTimeTooltip(x, timeZone, bucketEnd);
  }

  return String(x);
}

const HTML_ESCAPE_TEST_PATTERN = /[&<>"']/;
const HTML_ESCAPE_REPLACE_PATTERN = /[&<>"']/g;

function escapeHtmlChar(ch: string): string {
  switch (ch) {
    case "&":
      return "&amp;";
    case "<":
      return "&lt;";
    case ">":
      return "&gt;";
    case '"':
      return "&quot;";
    case "'":
      return "&#39;";
    default:
      return ch;
  }
}

function escapeHtml(text: string): string {
  if (!HTML_ESCAPE_TEST_PATTERN.test(text)) {
    return text;
  }

  return text.replace(HTML_ESCAPE_REPLACE_PATTERN, escapeHtmlChar);
}

function normalizeSelection(
  selection: ChartSelection | null | undefined,
): ChartSelection | null {
  if (!selection) {
    return null;
  }

  if (selection.type === "range") {
    const normalized = normalizeRange({
      start: selection.start,
      end: selection.end,
    });

    return { type: "range", start: normalized.start, end: normalized.end };
  }

  return selection;
}

function areSelectionsEqual(
  left: ChartSelection | null,
  right: ChartSelection | null,
): boolean {
  if (left === right) {
    return true;
  }

  if (left === null || right === null || left.type !== right.type) {
    return false;
  }

  if (left.type === "point" && right.type === "point") {
    return left.x === right.x;
  }

  if (left.type === "range" && right.type === "range") {
    return left.start === right.start && left.end === right.end;
  }

  return false;
}

function isSelectionValidForLocalPoints(
  selection: ChartSelection | null,
  points: readonly NormalizedChartPoint[],
  xType: "category" | "time",
): boolean {
  if (selection === null) {
    return true;
  }

  if (points.length === 0) {
    return false;
  }

  if (selection.type === "point") {
    const target =
      xType === "time" ? normalizeTimeValue(selection.x) : selection.x;

    if (target === null) {
      return false;
    }

    return points.some((point) => point.x === target);
  }

  if (xType !== "time") {
    return false;
  }

  if (!Number.isFinite(selection.start) || !Number.isFinite(selection.end)) {
    return false;
  }

  const normalized = normalizeRange({
    start: selection.start,
    end: selection.end,
  });

  return points.some((point) => {
    if (point.timeMs === null) {
      return false;
    }

    const pointEnd = point.bucketEnd ?? point.timeMs;

    return pointEnd >= normalized.start && point.timeMs <= normalized.end;
  });
}

function isSelectionValidForRemoteRange(
  selection: ChartSelection | null,
  bounds: ChartRange,
): boolean {
  if (selection === null) {
    return true;
  }

  const normalizedBounds = normalizeRange(bounds);

  if (selection.type === "point") {
    const timestamp = normalizeTimeValue(selection.x);

    return (
      timestamp !== null &&
      timestamp >= normalizedBounds.start &&
      timestamp <= normalizedBounds.end
    );
  }

  if (!Number.isFinite(selection.start) || !Number.isFinite(selection.end)) {
    return false;
  }

  const normalized = normalizeRange({
    start: selection.start,
    end: selection.end,
  });

  return (
    normalized.end >= normalizedBounds.start &&
    normalized.start <= normalizedBounds.end
  );
}

interface StaleRequestGuard {
  next(): { id: number; signal: AbortSignal };
  isCurrent(id: number): boolean;
  cancel(): void;
}

/** Monotonic request-id + AbortController guard to prevent stale async responses from committing. */
function createStaleRequestGuard(): StaleRequestGuard {
  let latestId = 0;
  let activeController: AbortController | null = null;

  return {
    next() {
      activeController?.abort();
      latestId += 1;
      activeController = new AbortController();

      return { id: latestId, signal: activeController.signal };
    },
    isCurrent(id: number) {
      return id === latestId && !(activeController?.signal.aborted ?? true);
    },
    cancel() {
      latestId += 1;
      activeController?.abort();
      activeController = null;
    },
  };
}

function formatRequestError(
  error: Error | DOMException | null,
  fallback: string,
): string {
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }

  return fallback;
}

function isAbortError(error: Error | DOMException | null): boolean {
  if (error instanceof DOMException && error.name === "AbortError") {
    return true;
  }

  if (error instanceof Error && error.name === "AbortError") {
    return true;
  }

  return false;
}

const LINE_STYLES: readonly (string | number[])[] = [
  "solid",
  "dashed",
  "dotted",
  [8, 3, 2, 3],
  [4, 4],
];

const SERIES_MARKER_SYMBOLS = [
  "circle",
  "rect",
  "triangle",
  "diamond",
  "roundRect",
] as const;

export type ExtraChartType = "scatter" | "candlestick" | "heatmap" | "radar";

type ExtraChartRow = Readonly<Record<string, string | number | null>>;

export interface ExtraChartSeries {
  key: string;
  label: string;
  color?: string;
  minKey?: string;
  maxKey?: string;
  /** Opening price row key for `type="candlestick"` (defaults to `"open"`). */
  openKey?: string;
  /** High price row key for `type="candlestick"` (defaults to `"high"`). */
  highKey?: string;
  /** Low price row key for `type="candlestick"` (defaults to `"low"`). */
  lowKey?: string;
  /** Closing price row key for `type="candlestick"` (defaults to `"close"`, then `key`). */
  closeKey?: string;
}

export interface ExtraNormalizedChartPoint {
  x: string | number;
  timeMs: number | null;
  bucketEnd: number | null;
  values: Readonly<Record<string, number | null>>;
  rawRow: ExtraChartRow;
}

interface ExtraChartRange {
  start: number;
  end: number;
}

type ExtraChartSelection =
  | { type: "point"; x: string | number }
  | { type: "range"; start: number; end: number };

/** Structurally compatible with `ResolvedChartTheme` in `chart.tsx`, with optional semantic status colors. */
export interface ExtraChartTheme {
  palette: readonly string[];
  foreground: string;
  mutedForeground: string;
  border: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  card: string;
  fontSans: string;
  fontMono: string;
  success?: string;
  destructive?: string;
}

interface RadarIndicatorBounds {
  min?: number;
  max: number;
  label?: string;
}

export type RadarIndicatorBoundsMap = Readonly<
  Record<string, RadarIndicatorBounds>
>;

export interface HeatmapVisualMapConfig {
  show?: boolean;
  min?: number;
  max?: number;
  calculable?: boolean;
  inRangeColors?: readonly string[];
}

export interface ExtraChartOptionParams {
  type: ExtraChartType;
  xType: "category" | "time";
  xKey?: string;
  /** Category row key for the y-axis on `type="heatmap"` charts (defaults to `"y"`). */
  yKey?: string;
  points: readonly ExtraNormalizedChartPoint[];
  series: readonly ExtraChartSeries[];
  theme: ExtraChartTheme;
  timeZone: string;
  reducedMotion: boolean;
  formatValue?: (value: number) => string;
  selection: ExtraChartSelection | null;
  viewportRange: ExtraChartRange | null;
  categoryWindow: { start: number; end: number } | null;
  hiddenKeys?: ReadonlySet<string>;
  /** Pre-resolved series colors; falls back to `series.color` or `theme.palette`. */
  resolvedColors?: readonly string[];
  /** Optional per-indicator bounds keyed by `String(point.x)` for `type="radar"`. */
  radarIndicators?: RadarIndicatorBoundsMap;
  /** Optional visualMap overrides for `type="heatmap"`. */
  heatmapVisualMap?: HeatmapVisualMapConfig;
  /** Optional plot width in pixels for responsive label density (defaults to 640). */
  containerWidth?: number;
}

/** ECharts canonical candlestick tuple order: `[open, close, lowest, highest]`. */
type CandleTuple = readonly [number, number, number, number];

type CandleDirection = "up" | "down" | "flat";

interface ParsedCandle {
  open: number;
  high: number;
  low: number;
  close: number;
  echartsTuple: CandleTuple;
  direction: CandleDirection;
  delta: number;
}

interface ExtraChartEChartsModuleSpec {
  readonly charts: readonly string[];
  readonly components: readonly string[];
}

/** Lazy ECharts 6 module names required beyond the base `chart.tsx` bundle per extra chart type. */
const EXTRA_CHART_ECHARTS_MODULES: Readonly<
  Record<ExtraChartType, ExtraChartEChartsModuleSpec>
> = {
  scatter: {
    charts: ["ScatterChart"],
    components: [
      "GridComponent",
      "TooltipComponent",
      "DataZoomInsideComponent",
    ],
  },
  candlestick: {
    charts: ["CandlestickChart"],
    components: [
      "GridComponent",
      "TooltipComponent",
      "DataZoomInsideComponent",
      "MarkLineComponent",
      "MarkAreaComponent",
    ],
  },
  heatmap: {
    charts: ["HeatmapChart"],
    components: ["GridComponent", "TooltipComponent", "VisualMapComponent"],
  },
  radar: {
    charts: ["RadarChart"],
    components: ["RadarComponent", "TooltipComponent"],
  },
};

const EXTRA_CHART_TYPE_SET = new Set<string>([
  "scatter",
  "candlestick",
  "heatmap",
  "radar",
]);

function isExtraChartType(type: string): type is ExtraChartType {
  return EXTRA_CHART_TYPE_SET.has(type);
}

const loadedModulePromises = new Map<ExtraChartType, Promise<void>>();

async function registerExtraChartModules(type: ExtraChartType): Promise<void> {
  if (type === "scatter") {
    // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
    await import("echarts/lib/chart/scatter");

    return;
  }

  if (type === "candlestick") {
    // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
    await import("echarts/lib/chart/candlestick");

    return;
  }

  if (type === "heatmap") {
    await Promise.all([
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/chart/heatmap"),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      import("echarts/lib/component/visualMapContinuous"),
    ]);

    return;
  }

  await Promise.all([
    // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
    import("echarts/lib/chart/radar"),
    // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
    import("echarts/lib/component/radar"),
  ]);
}

async function loadAndCacheExtraModules(type: ExtraChartType): Promise<void> {
  try {
    await registerExtraChartModules(type);
  } catch (error) {
    loadedModulePromises.delete(type);
    throw error;
  }
}

/** Lazily import and register ECharts modules required for one extra chart type (cached per type). */
function loadExtraChartEChartsModules(type: ExtraChartType): Promise<void> {
  const existing = loadedModulePromises.get(type);

  if (existing !== undefined) {
    return existing;
  }

  const pending = loadAndCacheExtraModules(type);
  loadedModulePromises.set(type, pending);

  return pending;
}

const COMPACT_WIDTH_PX = 420;
const SCATTER_ANIMATION_MAX_POINTS = 1500;
const CANDLE_ANIMATION_MAX_POINTS = 400;
const HEATMAP_ANIMATION_MAX_CELLS = 400;
const HEATMAP_LABEL_MAX_CELLS = 144;

function escapeExtraTooltipHtml(text: string): string {
  if (!HTML_ESCAPE_TEST_PATTERN.test(text)) {
    return text;
  }

  return text.replace(HTML_ESCAPE_REPLACE_PATTERN, escapeHtmlChar);
}

type CellInput = string | number | null | undefined;

/** Parse a finite number from a raw cell (number or strict numeric string), preserving 0. */
function parseNumericCell(value: CellInput): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- ChartRow cells are string | number | null and must be decoded at the chart boundary.
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- ChartRow cells are string | number | null and must be decoded at the chart boundary.
  if (typeof value === "string") {
    const trimmed = value.trim();

    if (trimmed.length === 0 || !NUMERIC_STRING_PATTERN.test(trimmed)) {
      return null;
    }

    const parsed = Number(trimmed);

    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function readSeriesNumericValue(
  point: ExtraNormalizedChartPoint,
  key: string,
): number | null {
  if (key in point.values) {
    const normalized = point.values[key];

    if (
      normalized !== null &&
      normalized !== undefined &&
      Number.isFinite(normalized)
    ) {
      return normalized;
    }

    return null;
  }

  return parseNumericCell(point.rawRow[key]);
}

function formatNumericValue(
  value: number | null,
  formatValue?: (value: number) => string,
): string {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }

  return formatValue
    ? formatValue(value)
    : defaultNumberFormatter.format(value);
}

type DatePreset = "sec" | "day" | "year" | "month" | "tooltip";

const DATE_PRESETS: Readonly<Record<DatePreset, Intl.DateTimeFormatOptions>> = {
  sec: {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  },
  day: {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  },
  year: { month: "short", day: "numeric" },
  month: { year: "numeric", month: "short" },
  tooltip: {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  },
};

const extraDateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getExtraDateFormatter(
  timeZone: string,
  preset: DatePreset,
): Intl.DateTimeFormat {
  const cacheKey = `${timeZone}\0${preset}`;
  const cached = extraDateFormatterCache.get(cacheKey);

  if (cached !== undefined) {
    return cached;
  }

  const options = DATE_PRESETS[preset];
  let formatter: Intl.DateTimeFormat;

  try {
    formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone });
  } catch {
    formatter = new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone: DEFAULT_TIME_ZONE,
    });
  }

  if (extraDateFormatterCache.size >= 64) {
    extraDateFormatterCache.clear();
  }

  extraDateFormatterCache.set(cacheKey, formatter);

  return formatter;
}

function formatTimeAxisTick(
  epochMs: number,
  timeZone: string,
  spanMs: number,
): string {
  if (!Number.isFinite(epochMs)) {
    return "—";
  }

  if (spanMs <= 2 * MS_PER_MINUTE) {
    return getExtraDateFormatter(timeZone, "sec").format(epochMs);
  }

  if (spanMs <= 2 * MS_PER_DAY) {
    return getExtraDateFormatter(timeZone, "day").format(epochMs);
  }

  if (spanMs <= MS_PER_YEAR) {
    return getExtraDateFormatter(timeZone, "year").format(epochMs);
  }

  return getExtraDateFormatter(timeZone, "month").format(epochMs);
}

function formatTimeHeader(
  epochMs: number,
  timeZone: string,
  bucketEnd?: number | null,
): string {
  if (!Number.isFinite(epochMs)) {
    return "—";
  }

  const formatter = getExtraDateFormatter(timeZone, "tooltip");
  const startText = formatter.format(epochMs);

  if (bucketEnd !== null && bucketEnd !== undefined && bucketEnd > epochMs) {
    return `${startText} – ${formatter.format(bucketEnd)} (${timeZone})`;
  }

  return `${startText} (${timeZone})`;
}

interface EscapedTooltipStyle {
  fontSans: string;
  fontMono: string;
  mutedForeground: string;
  popoverForeground: string;
  primary: string;
}

function buildEscapedTooltipStyle(theme: ExtraChartTheme): EscapedTooltipStyle {
  return {
    fontSans: escapeExtraTooltipHtml(theme.fontSans),
    fontMono: escapeExtraTooltipHtml(theme.fontMono),
    mutedForeground: escapeExtraTooltipHtml(theme.mutedForeground),
    popoverForeground: escapeExtraTooltipHtml(theme.popoverForeground),
    primary: escapeExtraTooltipHtml(theme.primary),
  };
}

function buildBaseTooltipContainer(theme: ExtraChartTheme) {
  return {
    confine: true,
    backgroundColor: theme.popover,
    borderColor: theme.border,
    borderWidth: 1,
    padding: [8, 10] as const,
    textStyle: {
      color: theme.popoverForeground,
      fontFamily: theme.fontSans,
      fontSize: 12,
    },
  };
}

function formatKeyValueTooltipRow(
  label: string,
  valueText: string,
  style: EscapedTooltipStyle,
  swatchColor?: string,
): string {
  const safeLabel = escapeExtraTooltipHtml(label);
  const safeValue = escapeExtraTooltipHtml(valueText);

  const dotHtml =
    swatchColor === undefined
      ? ""
      : `<span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:${escapeExtraTooltipHtml(swatchColor)};flex-shrink:0;"></span>`;

  return (
    `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:4px;">` +
    `<span style="display:inline-flex;align-items:center;gap:6px;min-width:0;">` +
    dotHtml +
    `<span style="color:${style.mutedForeground};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${safeLabel}</span>` +
    `</span>` +
    `<span style="font-family:${style.fontMono};font-variant-numeric:tabular-nums;font-weight:600;color:${style.popoverForeground};">${safeValue}</span>` +
    `</div>`
  );
}

function wrapTooltipCard(
  headerText: string,
  rowsHtml: string,
  style: EscapedTooltipStyle,
): string {
  const safeHeader = escapeExtraTooltipHtml(headerText);

  return (
    `<div style="min-width:140px;font-family:${style.fontSans};">` +
    `<div style="font-weight:600;color:${style.popoverForeground};margin-bottom:2px;">${safeHeader}</div>` +
    rowsHtml +
    `</div>`
  );
}

function resolveColorForSeries(
  params: ExtraChartOptionParams,
  seriesIndex: number,
  item: ExtraChartSeries,
): string {
  const preResolved = params.resolvedColors?.[seriesIndex];

  if (preResolved !== undefined && preResolved.length > 0) {
    return preResolved;
  }

  const trimmed = item.color?.trim() ?? "";

  if (trimmed.length > 0 && !trimmed.startsWith("var(")) {
    return trimmed;
  }

  return (
    params.theme.palette[seriesIndex % params.theme.palette.length] ??
    params.theme.primary
  );
}

function isCompactPlot(params: ExtraChartOptionParams): boolean {
  return (params.containerWidth ?? 640) <= COMPACT_WIDTH_PX;
}

function buildStandardGrid(bottomPadding = 32) {
  return {
    top: 16,
    right: 16,
    bottom: bottomPadding,
    left: 12,
    outerBoundsMode: "same" as const,
    outerBoundsContain: "axisLabel" as const,
  };
}

function buildValueYAxis(
  theme: ExtraChartTheme,
  compact: boolean,
  scale: boolean,
  formatValue?: (value: number) => string,
) {
  return {
    type: "value" as const,
    scale,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: {
      show: true,
      lineStyle: {
        color: theme.border,
        type: "dashed" as const,
        opacity: 0.65,
      },
    },
    axisLabel: {
      color: theme.mutedForeground,
      fontFamily: theme.fontMono,
      fontSize: compact ? 10 : 11,
      formatter: (value: number) => formatNumericValue(value, formatValue),
    },
  };
}

function buildAxisPointerStyle(
  theme: ExtraChartTheme,
  formatY?: (value: number) => string,
) {
  return {
    type: "cross" as const,
    lineStyle: {
      color: theme.mutedForeground,
      width: 1,
      type: "dashed" as const,
    },
    crossStyle: {
      color: theme.mutedForeground,
      width: 1,
      type: "dashed" as const,
    },
    label: {
      backgroundColor: theme.card,
      color: theme.foreground,
      borderColor: theme.border,
      borderWidth: 1,
      fontFamily: theme.fontMono,
      fontSize: 11,
      formatter: (pointer: { axisDimension?: string; value?: unknown }) => {
        if (
          pointer.axisDimension === "y" &&
          Number.isFinite(Number(pointer.value))
        ) {
          return formatNumericValue(Number(pointer.value), formatY);
        }

        return String(pointer.value ?? "");
      },
    },
  };
}

interface InsideZoomConfig {
  id: string;
  type: "inside";
  xAxisIndex: number;
  filterMode: "none";
  zoomOnMouseWheel: false;
  moveOnMouseWheel: false;
  moveOnMouseMove: false;
  pinch: true;
  start?: number;
  end?: number;
}

function buildInsideZoom(
  categoryWindow: { start: number; end: number } | null,
): readonly InsideZoomConfig[] {
  const config: InsideZoomConfig = {
    id: "kira-inside-zoom",
    type: "inside",
    xAxisIndex: 0,
    filterMode: "none",
    zoomOnMouseWheel: false,
    moveOnMouseWheel: false,
    moveOnMouseMove: false,
    pinch: true,
  };

  if (categoryWindow !== null) {
    config.start = categoryWindow.start;
    config.end = categoryWindow.end;
  }

  return [config];
}

interface ScatterDatum {
  readonly value: readonly [number, number];
  readonly pointIndex: number;
}

interface ScatterTooltipItem {
  seriesName?: string;
  color?: string;
  value?: readonly [number, number];
  data?: { pointIndex?: number; value?: readonly [number, number] };
}

function extractScatterX(
  point: ExtraNormalizedChartPoint,
  xKey?: string,
): number | null {
  if (xKey !== undefined) {
    const fromRaw = parseNumericCell(point.rawRow[xKey]);

    if (fromRaw !== null) {
      return fromRaw;
    }
  }

  return parseNumericCell(point.x);
}

function resolveScatterSymbolSize(dense: boolean, compact: boolean): number {
  if (dense) {
    return 5;
  }

  return compact ? 7 : 8;
}

function buildScatterSeriesList(params: ExtraChartOptionParams) {
  const compact = isCompactPlot(params);
  const seriesOptions = [];
  let totalPoints = 0;

  for (const [index, item] of params.series.entries()) {
    if (params.hiddenKeys?.has(item.key)) {
      continue;
    }

    const color = resolveColorForSeries(params, index, item);
    const data: ScatterDatum[] = [];

    for (const [pointIndex, point] of params.points.entries()) {
      const xVal = extractScatterX(point, params.xKey);
      const yVal = readSeriesNumericValue(point, item.key);

      if (xVal !== null && yVal !== null) {
        data.push({ value: [xVal, yVal], pointIndex });
      }
    }

    totalPoints += data.length;
    seriesOptions.push({
      id: item.key,
      name: item.label,
      type: "scatter" as const,
      data,
      symbol: SERIES_MARKER_SYMBOLS[index % SERIES_MARKER_SYMBOLS.length],
      symbolSize: 8,
      itemStyle: {
        color,
        opacity: 0.85,
        borderColor: params.theme.card,
        borderWidth: 1,
      },
      emphasis: { focus: "series" as const, scale: 1.35 },
      blur: { itemStyle: { opacity: 0.2 } },
      progressive: 2000,
      progressiveThreshold: 3000,
    });
  }

  const dense = totalPoints > 1000;
  const symbolSize = resolveScatterSymbolSize(dense, compact);

  for (const s of seriesOptions) {
    s.symbolSize = symbolSize;
    s.itemStyle.opacity = dense ? 0.65 : 0.85;
    s.itemStyle.borderWidth = dense ? 0 : 1;
  }

  return { seriesOptions, totalPoints };
}

function formatScatterTooltip(
  item: ScatterTooltipItem,
  style: EscapedTooltipStyle,
  formatValue?: (value: number) => string,
): string {
  const tuple = item.data?.value ?? item.value;
  const xVal = tuple ? parseNumericCell(tuple[0]) : null;
  const yVal = tuple ? parseNumericCell(tuple[1]) : null;
  const header = item.seriesName ?? "Point";
  const color = item.color ?? style.primary;

  const rowsHtml =
    formatKeyValueTooltipRow(
      "X",
      formatNumericValue(xVal, formatValue),
      style,
      color,
    ) +
    formatKeyValueTooltipRow("Y", formatNumericValue(yVal, formatValue), style);

  return wrapTooltipCard(header, rowsHtml, style);
}

function buildScatterOption(params: ExtraChartOptionParams) {
  const compact = isCompactPlot(params);
  const style = buildEscapedTooltipStyle(params.theme);
  const { seriesOptions, totalPoints } = buildScatterSeriesList(params);

  const shouldAnimate =
    !params.reducedMotion && totalPoints <= SCATTER_ANIMATION_MAX_POINTS;

  return {
    animation: shouldAnimate,
    animationDuration: shouldAnimate ? 260 : 0,
    animationEasing: "quarticOut" as const,
    animationDurationUpdate: 0,
    color: [...params.theme.palette],
    grid: buildStandardGrid(32),
    tooltip: {
      ...buildBaseTooltipContainer(params.theme),
      trigger: "item" as const,
      axisPointer: buildAxisPointerStyle(params.theme, params.formatValue),
      formatter: (raw: ScatterTooltipItem) =>
        formatScatterTooltip(raw, style, params.formatValue),
    },
    xAxis: {
      type: "value" as const,
      scale: true,
      axisLine: { lineStyle: { color: params.theme.border } },
      axisTick: { lineStyle: { color: params.theme.border } },
      splitLine: {
        show: true,
        lineStyle: {
          color: params.theme.border,
          type: "dashed" as const,
          opacity: 0.45,
        },
      },
      axisLabel: {
        color: params.theme.mutedForeground,
        fontFamily: params.theme.fontMono,
        fontSize: compact ? 10 : 11,
        hideOverlap: true,
        formatter: (value: number) =>
          formatNumericValue(value, params.formatValue),
      },
    },
    yAxis: buildValueYAxis(params.theme, compact, true, params.formatValue),
    dataZoom: buildInsideZoom(params.categoryWindow),
    series: seriesOptions,
  };
}

function resolveCandleCloseKey(
  point: ExtraNormalizedChartPoint,
  series: ExtraChartSeries,
): string {
  if (series.closeKey !== undefined) {
    return series.closeKey;
  }

  return "close" in point.values || "close" in point.rawRow
    ? "close"
    : series.key;
}

function isValidCandleBounds(
  open: number,
  high: number,
  low: number,
  close: number,
): boolean {
  return (
    low <= high && low <= Math.min(open, close) && high >= Math.max(open, close)
  );
}

function resolveCandleDirection(delta: number): CandleDirection {
  if (delta > 0) {
    return "up";
  }

  return delta < 0 ? "down" : "flat";
}

/**
 * Parse and validate an OHLC candle from a normalized point.
 * Returns null if any OHLC component is missing/non-finite or violates `low <= min(open, close)` / `high >= max(open, close)`.
 */
function parseCandleFromPoint(
  point: ExtraNormalizedChartPoint,
  series: ExtraChartSeries,
): ParsedCandle | null {
  const open = readSeriesNumericValue(point, series.openKey ?? "open");
  const high = readSeriesNumericValue(point, series.highKey ?? "high");
  const low = readSeriesNumericValue(point, series.lowKey ?? "low");

  const close = readSeriesNumericValue(
    point,
    resolveCandleCloseKey(point, series),
  );

  if (open === null || high === null || low === null || close === null) {
    return null;
  }

  if (!isValidCandleBounds(open, high, low, close)) {
    return null;
  }

  const delta = close - open;

  return {
    open,
    high,
    low,
    close,
    echartsTuple: [open, close, low, high],
    direction: resolveCandleDirection(delta),
    delta,
  };
}

interface CandleDatum {
  readonly value: CandleTuple | readonly [null, null, null, null];
  readonly pointIndex: number;
}

interface CandleTooltipItem {
  seriesName?: string;
  dataIndex?: number;
  axisValue?: string | number;
  data?: CandleDatum;
}

interface CandleMarkLineOption {
  silent: boolean;
  symbol: readonly ["none", "none"];
  animation: boolean;
  lineStyle: { color: string; width: number; type: "dashed" };
  label: { show: boolean };
  data: readonly { xAxis: string }[];
}

interface CandleSeriesOption {
  id: string;
  name: string;
  type: "candlestick";
  data: readonly CandleDatum[];
  itemStyle: {
    color: string;
    color0: string;
    borderColor: string;
    borderColor0: string;
    borderColorDoji: string;
    borderWidth: number;
  };
  emphasis: { itemStyle: { borderWidth: number } };
  markLine?: CandleMarkLineOption;
}

function formatCandleDirectionCue(candle: ParsedCandle): string {
  if (candle.direction === "up") {
    return "▲ Up";
  }

  return candle.direction === "down" ? "▼ Down" : "— Flat";
}

function formatSignedDelta(
  delta: number,
  formatValue?: (value: number) => string,
): string {
  const formatted = formatNumericValue(Math.abs(delta), formatValue);

  if (delta > 0) {
    return `+${formatted}`;
  }

  return delta < 0 ? `-${formatted}` : formatted;
}

function resolveCandleCueColor(
  direction: CandleDirection,
  upColor: string,
  downColor: string,
  flatColor: string,
): string {
  if (direction === "up") {
    return upColor;
  }

  return direction === "down" ? downColor : flatColor;
}

function resolveCandleHeader(
  first: CandleTooltipItem,
  pointIndex: number,
  params: ExtraChartOptionParams,
): string {
  const point = params.points[pointIndex];

  if (
    params.xType === "time" &&
    point?.timeMs !== null &&
    point?.timeMs !== undefined
  ) {
    return formatTimeHeader(point.timeMs, params.timeZone, point.bucketEnd);
  }

  return String(point?.x ?? first.axisValue ?? "—");
}

function formatSingleCandleRows(
  label: string,
  candle: ParsedCandle | null,
  params: ExtraChartOptionParams,
  style: EscapedTooltipStyle,
  colors: { up: string; down: string },
): string {
  if (candle === null) {
    return formatKeyValueTooltipRow(label || "OHLC", "—", style);
  }

  const cueColor = resolveCandleCueColor(
    candle.direction,
    colors.up,
    colors.down,
    params.theme.mutedForeground,
  );

  const prefix = label.length > 0 ? `${label} · ` : "";

  return (
    formatKeyValueTooltipRow(
      `${prefix}${formatCandleDirectionCue(candle)}`,
      formatSignedDelta(candle.delta, params.formatValue),
      style,
      cueColor,
    ) +
    formatKeyValueTooltipRow(
      "Open",
      formatNumericValue(candle.open, params.formatValue),
      style,
    ) +
    formatKeyValueTooltipRow(
      "High",
      formatNumericValue(candle.high, params.formatValue),
      style,
    ) +
    formatKeyValueTooltipRow(
      "Low",
      formatNumericValue(candle.low, params.formatValue),
      style,
    ) +
    formatKeyValueTooltipRow(
      "Close",
      formatNumericValue(candle.close, params.formatValue),
      style,
    )
  );
}

function formatCandleTooltip(
  rawItems: CandleTooltipItem | readonly CandleTooltipItem[],
  params: ExtraChartOptionParams,
  parsedBySeries: ReadonlyMap<string, readonly (ParsedCandle | null)[]>,
  style: EscapedTooltipStyle,
  colors: { up: string; down: string },
): string {
  const items = Array.isArray(rawItems) ? rawItems : [rawItems];
  const first = items[0];

  if (!first) {
    return "";
  }

  const pointIndex = first.data?.pointIndex ?? first.dataIndex ?? -1;
  const header = resolveCandleHeader(first, pointIndex, params);
  let rowsHtml = "";

  for (const item of items) {
    const label = item.seriesName ?? "";
    const candle = parsedBySeries.get(label)?.[pointIndex] ?? null;
    rowsHtml += formatSingleCandleRows(label, candle, params, style, colors);
  }

  return wrapTooltipCard(header, rowsHtml, style);
}

function buildCandleSelectionMarkLine(
  params: ExtraChartOptionParams,
): CandleMarkLineOption | undefined {
  if (params.selection?.type !== "point") {
    return undefined;
  }

  return {
    silent: true,
    symbol: ["none", "none"],
    animation: false,
    lineStyle: { color: params.theme.primary, width: 1.5, type: "dashed" },
    label: { show: false },
    data: [{ xAxis: String(params.selection.x) }],
  };
}

function buildCandleSeriesList(
  params: ExtraChartOptionParams,
  upColor: string,
  downColor: string,
) {
  const parsedBySeries = new Map<string, readonly (ParsedCandle | null)[]>();
  const seriesOptions: CandleSeriesOption[] = [];
  const markLine = buildCandleSelectionMarkLine(params);

  for (const item of params.series) {
    if (params.hiddenKeys?.has(item.key)) {
      continue;
    }

    const parsedList: (ParsedCandle | null)[] = [];
    const data: CandleDatum[] = [];

    for (const [pointIndex, point] of params.points.entries()) {
      const parsed = parseCandleFromPoint(point, item);
      parsedList.push(parsed);
      data.push({
        value: parsed ? parsed.echartsTuple : [null, null, null, null],
        pointIndex,
      });
    }

    parsedBySeries.set(item.label, parsedList);

    // Hollow bullish body (`card` fill + `upColor` outline) vs solid bearish body (`downColor`)
    // preserves direction legibility in grayscale and color-vision deficiency.
    const seriesEntry: CandleSeriesOption = {
      id: item.key,
      name: item.label,
      type: "candlestick",
      data,
      itemStyle: {
        color: params.theme.card,
        color0: downColor,
        borderColor: upColor,
        borderColor0: downColor,
        borderColorDoji: params.theme.mutedForeground,
        borderWidth: 1.5,
      },
      emphasis: { itemStyle: { borderWidth: 2 } },
    };

    if (seriesOptions.length === 0 && markLine !== undefined) {
      seriesEntry.markLine = markLine;
    }

    seriesOptions.push(seriesEntry);
  }

  return { parsedBySeries, seriesOptions };
}

function buildCandlestickOption(params: ExtraChartOptionParams) {
  const compact = isCompactPlot(params);
  const style = buildEscapedTooltipStyle(params.theme);

  const upColor =
    params.theme.success ??
    params.theme.palette[4] ??
    params.theme.palette[0] ??
    params.theme.primary;

  const downColor =
    params.theme.destructive ?? params.theme.palette[1] ?? params.theme.primary;

  const spanMs = params.viewportRange
    ? Math.max(0, params.viewportRange.end - params.viewportRange.start)
    : 0;

  const shouldAnimate =
    !params.reducedMotion &&
    params.points.length <= CANDLE_ANIMATION_MAX_POINTS;

  const { parsedBySeries, seriesOptions } = buildCandleSeriesList(
    params,
    upColor,
    downColor,
  );

  const categoryData = params.points.map((point) =>
    point.timeMs === null ? String(point.x) : String(point.timeMs),
  );

  return {
    animation: shouldAnimate,
    animationDuration: shouldAnimate ? 260 : 0,
    animationEasing: "quarticOut" as const,
    animationDurationUpdate: 0,
    color: [upColor, downColor],
    grid: buildStandardGrid(32),
    tooltip: {
      ...buildBaseTooltipContainer(params.theme),
      trigger: "axis" as const,
      axisPointer: buildAxisPointerStyle(params.theme, params.formatValue),
      formatter: (raw: CandleTooltipItem | readonly CandleTooltipItem[]) =>
        formatCandleTooltip(raw, params, parsedBySeries, style, {
          up: upColor,
          down: downColor,
        }),
    },
    xAxis: {
      type: "category" as const,
      boundaryGap: true,
      data: categoryData,
      axisLine: { lineStyle: { color: params.theme.border } },
      axisTick: { lineStyle: { color: params.theme.border } },
      splitLine: { show: false },
      axisLabel: {
        color: params.theme.mutedForeground,
        fontFamily: params.theme.fontMono,
        fontSize: compact ? 10 : 11,
        hideOverlap: true,
        formatter: (value: string) => {
          if (params.xType === "time" && Number.isFinite(Number(value))) {
            return formatTimeAxisTick(Number(value), params.timeZone, spanMs);
          }

          return value;
        },
      },
    },
    yAxis: buildValueYAxis(params.theme, compact, true, params.formatValue),
    dataZoom: buildInsideZoom(getCandleCategoryWindow(params)),
    series: seriesOptions,
  };
}

function getCandleCategoryWindow(params: ExtraChartOptionParams) {
  const range = params.viewportRange;

  if (params.xType !== "time" || !range || params.points.length < 2) {
    return params.categoryWindow;
  }

  const start = params.points.findIndex(
    (point) => (point.timeMs ?? -Infinity) >= range.start,
  );

  const last = params.points.length - 1;
  let end = last;

  while (end >= 0 && (params.points[end]?.timeMs ?? Infinity) > range.end) {
    end -= 1;
  }

  if (start < 0 || end < start) {
    return null;
  }

  return { start: (100 * start) / last, end: (100 * end) / last };
}

interface HeatmapDatum {
  readonly value: readonly [number, number, number];
  readonly pointIndex: number;
  readonly missing?: true;
  readonly visualMap?: false;
  readonly itemStyle?: {
    readonly color: string;
    readonly borderColor: string;
    readonly borderWidth: number;
    readonly borderType: "dashed";
  };
}

interface HeatmapTooltipItem {
  seriesName?: string;
  color?: string;
  value?: readonly [number, number, number];
  data?: HeatmapDatum;
}

interface ExtractedHeatmapGrid {
  readonly xCategories: readonly string[];
  readonly yCategories: readonly string[];
  readonly cells: readonly HeatmapDatum[];
  readonly minValue: number;
  readonly maxValue: number;
}

function ensureCategoryIndex(
  label: string,
  indexMap: Map<string, number>,
  list: string[],
): number {
  const existing = indexMap.get(label);

  if (existing !== undefined) {
    return existing;
  }

  const next = list.length;
  indexMap.set(label, next);
  list.push(label);

  return next;
}

function buildHeatmapCellDatum(
  xIndex: number,
  yIndex: number,
  cellValue: number | null,
  pointIndex: number,
  borderColor: string,
): HeatmapDatum {
  if (cellValue === null) {
    return {
      value: [xIndex, yIndex, 0],
      pointIndex,
      missing: true,
      visualMap: false,
      itemStyle: {
        color: "transparent",
        borderColor,
        borderWidth: 1,
        borderType: "dashed",
      },
    };
  }

  return { value: [xIndex, yIndex, cellValue], pointIndex };
}

function resolveHeatmapYLabel(
  point: ExtraNormalizedChartPoint,
  yKey: string,
): string | null {
  const rawY = point.rawRow[yKey];

  if (rawY === null || rawY === undefined) {
    return null;
  }

  const label = String(rawY);

  return label.length > 0 ? label : null;
}

function resolveHeatmapBounds(
  minFound: number,
  maxFound: number,
  config: HeatmapVisualMapConfig | undefined,
) {
  const hasFinite = Number.isFinite(minFound) && Number.isFinite(maxFound);
  const rawMin = config?.min ?? (hasFinite ? minFound : 0);
  const rawMax = config?.max ?? (hasFinite ? maxFound : 1);

  return {
    minValue: rawMin,
    maxValue: rawMax > rawMin ? rawMax : rawMin + 1,
  };
}

function extractHeatmapGrid(
  params: ExtraChartOptionParams,
  primarySeries: ExtraChartSeries | undefined,
): ExtractedHeatmapGrid {
  const yKey = params.yKey ?? "y";
  const xMap = new Map<string, number>();
  const yMap = new Map<string, number>();
  const xCategories: string[] = [];
  const yCategories: string[] = [];
  const cells: HeatmapDatum[] = [];

  let minFound = Number.POSITIVE_INFINITY;
  let maxFound = Number.NEGATIVE_INFINITY;

  for (const [pointIndex, point] of params.points.entries()) {
    const yLabel = resolveHeatmapYLabel(point, yKey);

    if (yLabel === null) {
      continue;
    }

    const xIndex = ensureCategoryIndex(String(point.x), xMap, xCategories);
    const yIndex = ensureCategoryIndex(yLabel, yMap, yCategories);

    if (primarySeries === undefined) {
      continue;
    }

    const cellValue = readSeriesNumericValue(point, primarySeries.key);

    if (cellValue !== null) {
      minFound = Math.min(minFound, cellValue);
      maxFound = Math.max(maxFound, cellValue);
    }

    cells.push(
      buildHeatmapCellDatum(
        xIndex,
        yIndex,
        cellValue,
        pointIndex,
        params.theme.border,
      ),
    );
  }

  const { minValue, maxValue } = resolveHeatmapBounds(
    minFound,
    maxFound,
    params.heatmapVisualMap,
  );

  return { xCategories, yCategories, cells, minValue, maxValue };
}

function formatHeatmapTooltip(
  item: HeatmapTooltipItem,
  grid: ExtractedHeatmapGrid,
  style: EscapedTooltipStyle,
  formatValue?: (value: number) => string,
): string {
  const tuple = item.data?.value ?? item.value;

  if (!tuple) {
    return "";
  }

  const xLabel = grid.xCategories[tuple[0]];
  const yLabel = grid.yCategories[tuple[1]];
  const missing = item.data?.missing === true;

  const formatted = missing
    ? "— (missing)"
    : formatNumericValue(tuple[2], formatValue);

  const swatch = missing ? undefined : (item.color ?? style.primary);

  const rowsHtml = formatKeyValueTooltipRow(
    item.seriesName ?? "Value",
    formatted,
    style,
    swatch,
  );

  return wrapTooltipCard(`${xLabel} × ${yLabel}`, rowsHtml, style);
}

function buildHeatmapSeries(
  params: ExtraChartOptionParams,
  primarySeries: ExtraChartSeries | undefined,
  grid: ExtractedHeatmapGrid,
  compact: boolean,
) {
  if (primarySeries === undefined) {
    return [];
  }

  const cellCount = grid.cells.length;

  return [
    {
      id: primarySeries.key,
      name: primarySeries.label,
      type: "heatmap" as const,
      data: grid.cells,
      label: {
        show: !compact && cellCount <= HEATMAP_LABEL_MAX_CELLS,
        color: params.theme.foreground,
        fontFamily: params.theme.fontMono,
        fontSize: 11,
        formatter: (cell: HeatmapTooltipItem) => {
          const val = cell.value?.[2];

          return val === undefined || cell.data?.missing === true
            ? "—"
            : formatNumericValue(val, params.formatValue);
        },
      },
      itemStyle: {
        borderColor: params.theme.card,
        borderWidth: cellCount <= HEATMAP_ANIMATION_MAX_CELLS ? 1 : 0,
        borderRadius: cellCount <= HEATMAP_LABEL_MAX_CELLS ? 2 : 0,
      },
      emphasis: {
        itemStyle: { borderColor: params.theme.foreground, borderWidth: 1.5 },
      },
    },
  ];
}

function buildHeatmapVisualMap(
  params: ExtraChartOptionParams,
  grid: ExtractedHeatmapGrid,
  compact: boolean,
  showVisualMap: boolean,
) {
  const rampColors = params.heatmapVisualMap?.inRangeColors ?? [
    params.theme.card,
    params.theme.palette[0] ?? params.theme.primary,
    params.theme.primary,
  ];

  return {
    type: "continuous" as const,
    show: showVisualMap,
    min: grid.minValue,
    max: grid.maxValue,
    calculable: params.heatmapVisualMap?.calculable ?? !compact,
    orient: "horizontal" as const,
    left: "center" as const,
    bottom: 0,
    itemWidth: compact ? 10 : 12,
    itemHeight: compact ? 96 : 140,
    inRange: { color: [...rampColors] },
    textStyle: {
      color: params.theme.mutedForeground,
      fontFamily: params.theme.fontMono,
      fontSize: 11,
    },
    formatter: (value: number) => formatNumericValue(value, params.formatValue),
  };
}

function buildHeatmapCategoryAxis(
  data: readonly string[],
  theme: ExtraChartTheme,
  compact: boolean,
  labelWidth: number,
) {
  return {
    type: "category" as const,
    data: [...data],
    axisLine: { lineStyle: { color: theme.border } },
    axisTick: { show: false },
    splitArea: { show: false },
    axisLabel: {
      color: theme.mutedForeground,
      fontFamily: theme.fontMono,
      fontSize: compact ? 10 : 11,
      hideOverlap: true,
      overflow: "truncate" as const,
      width: labelWidth,
    },
  };
}

function buildHeatmapOption(params: ExtraChartOptionParams) {
  const compact = isCompactPlot(params);
  const style = buildEscapedTooltipStyle(params.theme);

  const primarySeries = params.series.find(
    (item) => !params.hiddenKeys?.has(item.key),
  );

  const grid = extractHeatmapGrid(params, primarySeries);
  const showVisualMap = params.heatmapVisualMap?.show ?? true;

  const shouldAnimate =
    !params.reducedMotion && grid.cells.length <= HEATMAP_ANIMATION_MAX_CELLS;

  return {
    animation: shouldAnimate,
    animationDuration: shouldAnimate ? 240 : 0,
    animationEasing: "quarticOut" as const,
    animationDurationUpdate: 0,
    grid: buildStandardGrid(showVisualMap ? 56 : 32),
    tooltip: {
      ...buildBaseTooltipContainer(params.theme),
      trigger: "item" as const,
      formatter: (raw: HeatmapTooltipItem) =>
        formatHeatmapTooltip(raw, grid, style, params.formatValue),
    },
    xAxis: buildHeatmapCategoryAxis(
      grid.xCategories,
      params.theme,
      compact,
      compact ? 56 : 96,
    ),
    yAxis: buildHeatmapCategoryAxis(
      grid.yCategories,
      params.theme,
      compact,
      compact ? 64 : 112,
    ),
    visualMap: buildHeatmapVisualMap(params, grid, compact, showVisualMap),
    series: buildHeatmapSeries(params, primarySeries, grid, compact),
  };
}

interface ResolvedRadarIndicator {
  readonly key: string;
  readonly name: string;
  readonly min: number;
  readonly max: number;
}

interface RadarTooltipItem {
  seriesName?: string;
  name?: string;
  color?: string;
  value?: readonly (number | null)[];
  data?: { value?: readonly (number | null)[]; pointIndex?: number };
}

function resolveOverrideRadarIndicator(
  key: string,
  override: RadarIndicatorBounds,
): ResolvedRadarIndicator {
  const min =
    override.min !== undefined && Number.isFinite(override.min)
      ? override.min
      : 0;

  const max =
    Number.isFinite(override.max) && override.max > min
      ? override.max
      : min + 1;

  return { key, name: override.label ?? key, min, max };
}

function resolveSingleRadarIndicator(
  point: ExtraNormalizedChartPoint,
  series: readonly ExtraChartSeries[],
  boundsMap: RadarIndicatorBoundsMap | undefined,
): ResolvedRadarIndicator {
  const key = String(point.x);
  const override = boundsMap?.[key];

  if (override !== undefined) {
    return resolveOverrideRadarIndicator(key, override);
  }

  let dataMin = Number.POSITIVE_INFINITY;
  let dataMax = Number.NEGATIVE_INFINITY;

  for (const item of series) {
    const val = readSeriesNumericValue(point, item.key);

    if (val !== null) {
      dataMin = Math.min(dataMin, val);
      dataMax = Math.max(dataMax, val);
    }
  }

  if (!Number.isFinite(dataMin) || !Number.isFinite(dataMax)) {
    return { key, name: key, min: 0, max: 100 };
  }

  const min = dataMin < 0 ? Math.floor(dataMin * 1.1) : 0;

  return { key, name: key, min, max: dataMax > min ? dataMax : min + 1 };
}

function resolveRadarIndicators(
  params: ExtraChartOptionParams,
): readonly ResolvedRadarIndicator[] {
  return params.points.map((point) =>
    resolveSingleRadarIndicator(point, params.series, params.radarIndicators),
  );
}

function formatRadarTooltip(
  item: RadarTooltipItem,
  indicators: readonly ResolvedRadarIndicator[],
  style: EscapedTooltipStyle,
  formatValue?: (value: number) => string,
): string {
  const values = item.data?.value ?? item.value ?? [];
  const header = item.name ?? item.seriesName ?? "Series";
  const color = item.color ?? style.primary;
  let rowsHtml = "";

  for (const [index, indicator] of indicators.entries()) {
    const raw = values[index] ?? null;
    const swatch = index === 0 ? color : undefined;

    rowsHtml += formatKeyValueTooltipRow(
      indicator.name,
      formatNumericValue(raw, formatValue),
      style,
      swatch,
    );
  }

  return wrapTooltipCard(header, rowsHtml, style);
}

function extractRadarSeriesValues(
  points: readonly ExtraNormalizedChartPoint[],
  seriesKey: string,
) {
  const values: (number | null)[] = [];
  let firstValidPointIndex = 0;
  let foundValid = false;

  for (const [pointIndex, point] of points.entries()) {
    const numeric = readSeriesNumericValue(point, seriesKey);
    values.push(numeric);

    if (!foundValid && numeric !== null) {
      firstValidPointIndex = pointIndex;
      foundValid = true;
    }
  }

  return { values, firstValidPointIndex };
}

function buildRadarSeriesList(
  params: ExtraChartOptionParams,
  compact: boolean,
) {
  const seriesOptions = [];

  for (const [index, item] of params.series.entries()) {
    if (params.hiddenKeys?.has(item.key)) {
      continue;
    }

    const color = resolveColorForSeries(params, index, item);

    const { values, firstValidPointIndex } = extractRadarSeriesValues(
      params.points,
      item.key,
    );

    seriesOptions.push({
      id: item.key,
      name: item.label,
      type: "radar" as const,
      radarIndex: 0,
      symbol: SERIES_MARKER_SYMBOLS[index % SERIES_MARKER_SYMBOLS.length],
      symbolSize: compact ? 5 : 6,
      itemStyle: { color },
      lineStyle: {
        color,
        width: 2,
        type: LINE_STYLES[index % LINE_STYLES.length] ?? "solid",
      },
      areaStyle: { color, opacity: 0.14 },
      emphasis: {
        focus: "series" as const,
        lineStyle: { color, width: 2.5 },
        areaStyle: { opacity: 0.24 },
      },
      blur: { lineStyle: { opacity: 0.2 }, areaStyle: { opacity: 0.05 } },
      data: [
        { name: item.label, value: values, pointIndex: firstValidPointIndex },
      ],
    });
  }

  return seriesOptions;
}

function buildRadarOption(params: ExtraChartOptionParams) {
  const compact = isCompactPlot(params);
  const style = buildEscapedTooltipStyle(params.theme);
  const indicators = resolveRadarIndicators(params);
  const shouldAnimate = !params.reducedMotion;

  return {
    animation: shouldAnimate,
    animationDuration: shouldAnimate ? 280 : 0,
    animationEasing: "quarticOut" as const,
    animationDurationUpdate: 0,
    color: [...params.theme.palette],
    tooltip: {
      ...buildBaseTooltipContainer(params.theme),
      trigger: "item" as const,
      formatter: (raw: RadarTooltipItem) =>
        formatRadarTooltip(raw, indicators, style, params.formatValue),
    },
    radar: {
      center: ["50%", "52%"] as const,
      radius: compact ? "56%" : "68%",
      splitNumber: compact ? 3 : 4,
      axisName: {
        color: params.theme.mutedForeground,
        fontFamily: params.theme.fontSans,
        fontSize: compact ? 10 : 12,
        overflow: "truncate" as const,
        width: compact ? 68 : 112,
      },
      axisLine: { lineStyle: { color: params.theme.border } },
      splitLine: {
        lineStyle: {
          color: params.theme.border,
          type: "dashed" as const,
          opacity: 0.7,
        },
      },
      splitArea: { show: false },
      indicator: indicators.map(({ name, min, max }) => ({ name, min, max })),
    },
    series: buildRadarSeriesList(params, compact),
  };
}

/**
 * Build a complete ECharts option for `"scatter"`, `"candlestick"`, `"heatmap"`, or `"radar"`,
 * shaped to merge cleanly with `KiraChart`'s grid, axis formatting, theme, visibility, and tooltip conventions.
 */
function buildExtraChartOption(params: ExtraChartOptionParams) {
  switch (params.type) {
    case "scatter":
      return buildScatterOption(params);
    case "candlestick":
      return buildCandlestickOption(params);
    case "heatmap":
      return buildHeatmapOption(params);
    case "radar":
      return buildRadarOption(params);
  }
}

type ChartDisplayOptions = Pick<
  KiraChartBaseProps,
  | "annotations"
  | "axes"
  | "layout"
  | "brush"
  | "xKey"
  | "yKey"
  | "radarIndicators"
  | "heatmapVisualMap"
  | "palette"
>;

interface BuildChartOptionParams extends Partial<ChartDisplayOptions> {
  type: ChartType;
  xType: "category" | "time";
  points: readonly NormalizedChartPoint[];
  getExactHoverPoint?: () => NormalizedChartPoint | null;
  series: readonly ChartSeries[];
  theme: ResolvedChartTheme;
  container: Element | null;
  timeZone: string;
  reducedMotion: boolean;
  formatValue?: (value: number) => string;
  selection: ChartSelection | null;
  viewportRange: ChartRange | null;
  categoryWindow: { start: number; end: number } | null;
  hiddenKeys?: ReadonlySet<string>;
}

interface TooltipAxisItem {
  seriesId?: string;
  seriesName?: string;
  name?: string;
  color?: string;
  dataIndex?: number;
  axisValue?: string | number;
  percent?: number;
  value?: number | null | readonly (string | number | null)[];
}

interface TooltipSeriesFormat {
  key: string;
  formatValue?: (value: number) => string;
  isPercent: boolean;
}

interface TooltipFormatContext {
  seriesFormats?: ReadonlyMap<string, TooltipSeriesFormat>;
  rawPoints?: readonly NormalizedChartPoint[];
}

interface AxisPointerLabelParams {
  axisDimension?: string;
  axisIndex?: number;
  value?: string | number;
}

interface EChartsMarkLineOption {
  silent: boolean;
  symbol: readonly [string, string];
  animation: boolean;
  lineStyle: { color: string; width: number; type: "dashed" };
  label: { show: boolean; formatter?: string; color?: string };
  data: readonly ChartLineMarker[];
}

interface EChartsMarkAreaOption {
  silent: boolean;
  animation: boolean;
  itemStyle: {
    color: string;
    opacity: number;
    borderColor: string;
    borderWidth: number;
  };
  label?: { show: boolean; formatter: string; color: string };
  data: readonly ChartRegionMarker[];
}

interface EChartsLinearGradient {
  type: "linear";
  x: number;
  y: number;
  x2: number;
  y2: number;
  colorStops: readonly { offset: number; color: string }[];
}

interface CustomRenderParams {
  dataIndex: number;
}

interface CustomRenderApi {
  coord(value: readonly [number, number]): readonly [number, number];
}

type RangeDataTuple = readonly [number | null, number | null, number | null];

type ValidRangeTuple = readonly [number, number, number];

type ChartCoord = readonly [number, number];

interface CustomPolygonGraphic {
  type: "polygon";
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- ECharts CustomSeries graphic primitives require the "shape" key.
  shape: { points: readonly ChartCoord[] };
  style: { fill: string; opacity: number };
}

interface CustomLineGraphic {
  type: "line";
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- ECharts CustomSeries graphic primitives require the "shape" key.
  shape: { x1: number; y1: number; x2: number; y2: number };
  style: { stroke: string; lineWidth: number; opacity: number };
}

interface CustomGroupGraphic {
  type: "group";
  children: readonly (CustomPolygonGraphic | CustomLineGraphic)[];
}

type CustomRangeGraphic = CustomGroupGraphic | CustomLineGraphic;

interface PieSliceEntry {
  id: string;
  name: string;
  value: number;
  pointIndex: number;
  colorIndex: number;
  selected: boolean;
}

interface PieSliceDatum {
  id: string;
  value: number;
  name: string;
  pointIndex: number;
  selected: boolean;
  itemStyle: { color: string };
}

interface LegendEmphasisAction {
  type: "highlight";
  seriesId?: string | readonly string[];
  seriesIndex?: number;
  dataIndex?: number;
}

interface EChartsSeriesOption {
  id: string;
  name: string;
  type: "line" | "bar" | "pie" | "custom";
  data: readonly (
    number | null | readonly (number | null)[] | RangeDataTuple | PieSliceDatum
  )[];
  itemStyle?: {
    color?: string;
    borderColor?: string;
    borderWidth?: number;
    borderRadius?: number | readonly [number, number, number, number];
  };
  emphasis?: {
    focus?: "series" | "self";
    scale?: boolean;
    scaleSize?: number;
    lineStyle?: { color: string; width: number };
  };
  blur?: {
    itemStyle?: { opacity?: number };
    lineStyle?: { opacity?: number };
  };
  showSymbol?: boolean;
  symbol?: string;
  symbolSize?: number;
  smooth?: boolean;
  connectNulls?: boolean;
  lineStyle?: { color: string; width: number; type: string | number[] };
  areaStyle?: { color: EChartsLinearGradient; opacity: number };
  barMaxWidth?: number;
  animationDuration?: number;
  animationEasing?: string;
  animationDelay?: number | ((dataIndex: number) => number);
  animationType?: "expansion" | "scale";
  clip?: boolean;
  encode?: { x: number; y: readonly [number, number] };
  renderItem?: (
    params: CustomRenderParams,
    api: CustomRenderApi,
  ) => CustomRangeGraphic | null;
  radius?: string;
  center?: readonly [string, string];
  selectedMode?: "single";
  selectedOffset?: number;
  avoidLabelOverlap?: boolean;
  label?: { color: string; fontFamily: string; fontSize: number };
  labelLine?: { lineStyle: { color: string } };
  markLine?: EChartsMarkLineOption;
  markArea?: EChartsMarkAreaOption;
  markPoint?: {
    silent: true;
    animation: false;
    label: { show: true; formatter: string; color: string };
    data: readonly ChartPointMarker[];
  };
  stack?: string;
  yAxisIndex?: number;
  xAxisIndex?: number;
}

interface EChartsInsideZoomOption {
  id: string;
  type: "inside";
  xAxisIndex: number;
  filterMode: "none";
  zoomOnMouseWheel: false;
  moveOnMouseWheel: false;
  moveOnMouseMove: false;
  pinch: true;
  startValue?: number;
  endValue?: number;
  start?: number;
  end?: number;
}

interface EscapedTooltipTheme {
  fontSans: string;
  fontMono: string;
  mutedForeground: string;
  popoverForeground: string;
  primary: string;
}

function escapeTooltipTheme(theme: ResolvedChartTheme): EscapedTooltipTheme {
  return {
    fontSans: escapeHtml(theme.fontSans),
    fontMono: escapeHtml(theme.fontMono),
    mutedForeground: escapeHtml(theme.mutedForeground),
    popoverForeground: escapeHtml(theme.popoverForeground),
    primary: theme.primary,
  };
}

function resolveSeriesColors(
  series: readonly ChartSeries[],
  theme: ResolvedChartTheme,
  container: Element | null,
): readonly string[] {
  let computed: CSSStyleDeclaration | null = null;

  return series.map((item, index) => {
    const paletteFallback =
      theme.palette[index % theme.palette.length] ?? theme.primary;

    if (!item.color) {
      return paletteFallback;
    }

    const trimmed = item.color.trim();

    if (trimmed.length === 0) {
      return paletteFallback;
    }

    if (typeof window === "undefined" || container === null) {
      return trimmed.startsWith("var(")
        ? paletteFallback
        : toZRenderColor(trimmed, paletteFallback);
    }

    if (computed === null) {
      computed = window.getComputedStyle(container);
    }

    return resolveCssColorWithComputed(trimmed, computed, paletteFallback);
  });
}

function isRangeTupleValue(
  raw: TooltipAxisItem["value"],
): raw is readonly [
  string | number | null,
  string | number | null,
  string | number | null,
] {
  return Array.isArray(raw) && raw.length === 3;
}

function extractTooltipNumericValue(
  raw: TooltipAxisItem["value"],
): number | null {
  if (raw === null || raw === undefined) {
    return null;
  }

  if (Array.isArray(raw)) {
    const yValue = raw[1];

    return Number.isFinite(yValue) ? Number(yValue) : null;
  }

  return Number.isFinite(raw) ? Number(raw) : null;
}

function formatTooltipMetricText(
  raw: TooltipAxisItem["value"],
  formatValue?: (value: number) => string,
): string {
  if (isRangeTupleValue(raw)) {
    const low = Number.isFinite(raw[1]) ? Number(raw[1]) : null;
    const high = Number.isFinite(raw[2]) ? Number(raw[2]) : null;

    if (low === null || high === null) {
      return "—";
    }

    return `${formatChartValue(low, formatValue)} – ${formatChartValue(high, formatValue)}`;
  }

  return formatChartValue(extractTooltipNumericValue(raw), formatValue);
}

function findTooltipPoint(
  index: number | undefined,
  points: readonly NormalizedChartPoint[],
): NormalizedChartPoint | undefined {
  if (index === undefined || index < 0 || index >= points.length) {
    return undefined;
  }

  return points[index];
}

function resolveTooltipHeader(
  first: TooltipAxisItem,
  points: readonly NormalizedChartPoint[],
  xType: "category" | "time",
  timeZone: string,
): string {
  const point = findTooltipPoint(first.dataIndex, points);

  if (xType === "category") {
    return String(point?.x ?? first.axisValue ?? "—");
  }

  const fallbackMs = Number.isFinite(first.axisValue)
    ? Number(first.axisValue)
    : null;

  const timeMs = point?.timeMs ?? fallbackMs;

  if (timeMs === null) {
    return "—";
  }

  return formatTimeTooltip(timeMs, timeZone, point?.bucketEnd);
}

function formatPercentTooltipMetric(
  item: TooltipAxisItem,
  seriesFormat: TooltipSeriesFormat,
  rawPoints?: readonly NormalizedChartPoint[],
): string {
  const percent = extractTooltipNumericValue(item.value);

  if (percent === null) {
    return "—";
  }

  const rawPoint = rawPoints
    ? findTooltipPoint(item.dataIndex, rawPoints)
    : undefined;

  const rawValue = rawPoint?.values[seriesFormat.key] ?? null;
  const percentText = `${formatChartValue(percent)}%`;

  if (rawValue === null) {
    return percentText;
  }

  return `${formatChartValue(rawValue, seriesFormat.formatValue)} (${percentText})`;
}

function resolveTooltipRowValueText(
  item: TooltipAxisItem,
  formatValue?: (value: number) => string,
  context?: TooltipFormatContext,
): string {
  const seriesFormat =
    item.seriesId === undefined
      ? undefined
      : context?.seriesFormats?.get(item.seriesId);

  if (seriesFormat?.isPercent) {
    return formatPercentTooltipMetric(item, seriesFormat, context?.rawPoints);
  }

  return formatTooltipMetricText(
    item.value,
    seriesFormat?.formatValue ?? formatValue,
  );
}

function formatTooltipRow(
  item: TooltipAxisItem,
  theme: EscapedTooltipTheme,
  formatValue?: (value: number) => string,
  context?: TooltipFormatContext,
): string {
  const formatted = escapeHtml(
    resolveTooltipRowValueText(item, formatValue, context),
  );

  const label = escapeHtml(item.seriesName ?? "");
  const swatchColor = escapeHtml(item.color ?? theme.primary);

  return (
    `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:4px;">` +
    `<span style="display:inline-flex;align-items:center;gap:6px;min-width:0;">` +
    `<span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:${swatchColor};flex-shrink:0;"></span>` +
    `<span style="color:${theme.mutedForeground};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${label}</span>` +
    `</span>` +
    `<span style="font-family:${theme.fontMono};font-variant-numeric:tabular-nums;font-weight:600;color:${theme.popoverForeground};">${formatted}</span>` +
    `</div>`
  );
}

function formatTooltipHtml(
  items: readonly TooltipAxisItem[],
  points: readonly NormalizedChartPoint[],
  xType: "category" | "time",
  timeZone: string,
  theme: EscapedTooltipTheme,
  formatValue?: (value: number) => string,
  context?: TooltipFormatContext,
): string {
  const first = items[0];

  if (!first) {
    return "";
  }

  const headerText = escapeHtml(
    resolveTooltipHeader(first, points, xType, timeZone),
  );

  let rowsHtml = "";

  for (const item of items) {
    rowsHtml += formatTooltipRow(item, theme, formatValue, context);
  }

  return (
    `<div style="font-family:${theme.fontSans};font-size:12px;line-height:1.4;min-width:160px;">` +
    `<div style="font-weight:600;color:${theme.popoverForeground};margin-bottom:4px;font-variant-numeric:tabular-nums;">${headerText}</div>` +
    rowsHtml +
    `</div>`
  );
}

function formatPieTooltipHtml(
  item: TooltipAxisItem,
  theme: EscapedTooltipTheme,
  formatValue?: (value: number) => string,
): string {
  const numericValue = extractTooltipNumericValue(item.value);
  const formatted = formatChartValue(numericValue, formatValue);

  const percentText = Number.isFinite(item.percent)
    ? ` (${Number(item.percent).toFixed(1)}%)`
    : "";

  const label = escapeHtml(item.name ?? "");
  const swatchColor = escapeHtml(item.color ?? theme.primary);
  const metricText = escapeHtml(formatted + percentText);

  return (
    `<div style="font-family:${theme.fontSans};font-size:12px;line-height:1.4;min-width:150px;">` +
    `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">` +
    `<span style="display:inline-flex;align-items:center;gap:6px;min-width:0;">` +
    `<span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:${swatchColor};flex-shrink:0;"></span>` +
    `<span style="color:${theme.mutedForeground};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${label}</span>` +
    `</span>` +
    `<span style="font-family:${theme.fontMono};font-variant-numeric:tabular-nums;font-weight:600;color:${theme.popoverForeground};">${metricText}</span>` +
    `</div>` +
    `</div>`
  );
}

interface SelectionMarkers {
  markLine?: EChartsMarkLineOption;
  markArea?: EChartsMarkAreaOption;
  markPoint?: EChartsSeriesOption["markPoint"];
}

function buildSelectionMarkers(
  selection: ChartSelection | null,
  xType: "category" | "time",
  theme: ResolvedChartTheme,
): SelectionMarkers {
  let markLine: EChartsMarkLineOption | undefined;
  let markArea: EChartsMarkAreaOption | undefined;

  if (selection?.type === "point") {
    markLine = {
      silent: true,
      symbol: ["none", "none"],
      animation: false,
      lineStyle: {
        color: theme.primary,
        width: 1.5,
        type: "dashed",
      },
      label: { show: false },
      data: [{ xAxis: selection.x }],
    };
  }

  if (selection?.type === "range" && xType === "time") {
    markArea = {
      silent: true,
      animation: false,
      itemStyle: {
        color: theme.primary,
        opacity: 0.14,
        borderColor: theme.primary,
        borderWidth: 1,
      },
      data: [[{ xAxis: selection.start }, { xAxis: selection.end }]],
    };
  }

  return { markLine, markArea };
}

function buildChartMarkers(
  params: BuildChartOptionParams,
  axis: ChartAxis | undefined,
  includeDefault: boolean,
): SelectionMarkers {
  const { theme } = params;

  const selection = buildSelectionMarkers(
    includeDefault ? params.selection : null,
    params.xType,
    theme,
  );

  const { lines, regions, points } = buildAnnotationMarkers(
    (params.annotations ?? []).filter((annotation) => {
      if (annotation.type === "threshold" && annotation.axis !== undefined) {
        return axis?.id === annotation.axis;
      }

      return includeDefault;
    }),
    params.xType,
  );

  const annotationLabel = {
    show: true,
    formatter: "{b}",
    color: theme.foreground,
  };

  return {
    markLine:
      lines.length === 0
        ? selection.markLine
        : {
            silent: true,
            symbol: ["none", "none"],
            animation: false,
            lineStyle: { color: theme.primary, width: 1.5, type: "dashed" },
            label: annotationLabel,
            data: [...(selection.markLine?.data ?? []), ...lines],
          },
    markArea:
      regions.length === 0
        ? selection.markArea
        : {
            silent: true,
            animation: false,
            itemStyle: {
              color: theme.primary,
              opacity: 0.14,
              borderColor: theme.primary,
              borderWidth: 1,
            },
            label: annotationLabel,
            data: [...(selection.markArea?.data ?? []), ...regions],
          },
    markPoint:
      points.length === 0
        ? undefined
        : {
            silent: true,
            animation: false,
            label: { show: true, formatter: "{b}", color: theme.card },
            data: points,
          },
  };
}

function buildLinearAreaGradient(color: string): EChartsLinearGradient {
  return {
    type: "linear",
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color },
      { offset: 1, color: "transparent" },
    ],
  };
}

function buildRangeTuples(
  points: readonly NormalizedChartPoint[],
  xType: "category" | "time",
  minKey: string,
  maxKey: string,
): readonly RangeDataTuple[] {
  const isTime = xType === "time";

  return points.map((point, pointIndex): RangeDataTuple => {
    const xCoord = isTime ? point.timeMs : pointIndex;
    const rawMin = point.values[minKey] ?? null;
    const rawMax = point.values[maxKey] ?? null;

    if (xCoord === null || rawMin === null || rawMax === null) {
      return [xCoord, null, null];
    }

    return [xCoord, Math.min(rawMin, rawMax), Math.max(rawMin, rawMax)];
  });
}

function isValidRangeTuple(
  tuple: RangeDataTuple | undefined,
): tuple is ValidRangeTuple {
  return Boolean(
    tuple && tuple[0] !== null && tuple[1] !== null && tuple[2] !== null,
  );
}

function makeRangeLineGraphic(
  from: ChartCoord,
  to: ChartCoord,
  color: string,
  lineWidth: number,
  opacity: number,
): CustomLineGraphic {
  return {
    type: "line",
    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- ECharts CustomSeries line graphic requires the "shape" key.
    shape: { x1: from[0], y1: from[1], x2: to[0], y2: to[1] },
    style: { stroke: color, lineWidth, opacity },
  };
}

function makeRangePolygonGraphic(
  points: readonly ChartCoord[],
  color: string,
): CustomPolygonGraphic {
  return {
    type: "polygon",
    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- ECharts CustomSeries polygon graphic requires the "shape" key.
    shape: { points },
    style: { fill: color, opacity: 0.22 },
  };
}

function createRangeBandRenderer(
  rangeData: readonly RangeDataTuple[],
  color: string,
) {
  return (
    renderParams: CustomRenderParams,
    api: CustomRenderApi,
  ): CustomRangeGraphic | null => {
    const current = rangeData[renderParams.dataIndex];

    if (!isValidRangeTuple(current)) {
      return null;
    }

    const pLow = api.coord([current[0], current[1]]);
    const pHigh = api.coord([current[0], current[2]]);
    const next = rangeData[renderParams.dataIndex + 1];

    if (isValidRangeTuple(next)) {
      const nPLow = api.coord([next[0], next[1]]);
      const nPHigh = api.coord([next[0], next[2]]);

      return {
        type: "group",
        children: [
          makeRangePolygonGraphic([pLow, nPLow, nPHigh, pHigh], color),
          makeRangeLineGraphic(pHigh, nPHigh, color, 1.5, 0.85),
          makeRangeLineGraphic(pLow, nPLow, color, 1.5, 0.65),
        ],
      };
    }

    if (isValidRangeTuple(rangeData[renderParams.dataIndex - 1])) {
      return null;
    }

    return makeRangeLineGraphic(pLow, pHigh, color, 3, 0.75);
  };
}

function attachSelectionMarkers(
  target: EChartsSeriesOption,
  markers: SelectionMarkers,
  isFirstVisible: boolean,
) {
  if (!isFirstVisible) {
    return;
  }

  if (markers.markLine) {
    target.markLine = markers.markLine;
  }

  if (markers.markArea) {
    target.markArea = markers.markArea;
  }

  if (markers.markPoint) {
    target.markPoint = markers.markPoint;
  }
}

function hasDistinctRangeCenter(
  item: ChartSeries,
  points: readonly NormalizedChartPoint[],
): boolean {
  const minKey = item.minKey ?? item.key;
  const maxKey = item.maxKey ?? item.key;

  return (
    item.key !== minKey &&
    item.key !== maxKey &&
    points.some((point) => point.values[item.key] !== null)
  );
}

function buildRangeCenterSeries(
  params: BuildChartOptionParams,
  item: ChartSeries,
  color: string,
  index: number,
): EChartsSeriesOption | null {
  if (!hasDistinctRangeCenter(item, params.points)) {
    return null;
  }

  const centerData =
    params.xType === "time"
      ? params.points.map((point) => [
          point.timeMs,
          point.values[item.key] ?? null,
        ])
      : params.points.map((point) => point.values[item.key] ?? null);

  return {
    id: `${item.key}__center`,
    name: `${item.label} (mid)`,
    type: "line",
    data: centerData,
    itemStyle: { color },
    showSymbol: params.points.length <= 24,
    symbol: SERIES_MARKER_SYMBOLS[index % SERIES_MARKER_SYMBOLS.length],
    symbolSize: 5,
    smooth: false,
    connectNulls: false,
    lineStyle: { color, width: 2, type: "solid" },
    emphasis: { focus: "series", lineStyle: { color, width: 2.5 } },
    animationDuration: params.reducedMotion ? 0 : 460,
    animationEasing: "quarticOut",
    animationDelay: params.reducedMotion ? 0 : index * 50 + 40,
  };
}

function buildRangeSeriesOptions(
  params: BuildChartOptionParams,
  resolvedColors: readonly string[],
  markers: SelectionMarkers,
): readonly EChartsSeriesOption[] {
  const result: EChartsSeriesOption[] = [];
  const hiddenKeys = params.hiddenKeys;

  for (const [index, item] of params.series.entries()) {
    if (hiddenKeys?.has(item.key)) {
      continue;
    }

    const color = resolvedColors[index] ?? params.theme.primary;
    const minKey = item.minKey ?? item.key;
    const maxKey = item.maxKey ?? item.key;

    const rangeData = buildRangeTuples(
      params.points,
      params.xType,
      minKey,
      maxKey,
    );

    const bandSeries: EChartsSeriesOption = {
      id: item.key,
      name: item.label,
      type: "custom",
      clip: true,
      data: rangeData,
      encode: { x: 0, y: [1, 2] },
      itemStyle: { color },
      emphasis: { focus: "series" },
      blur: { itemStyle: { opacity: 0.25 } },
      animationDuration: params.reducedMotion ? 0 : 420,
      animationEasing: "quarticOut",
      animationDelay: params.reducedMotion ? 0 : index * 50,
      renderItem: createRangeBandRenderer(rangeData, color),
    };

    attachSelectionMarkers(bandSeries, markers, result.length === 0);
    result.push(bandSeries);

    const centerSeries = buildRangeCenterSeries(params, item, color, index);

    if (centerSeries) {
      result.push(centerSeries);
    }
  }

  return result;
}

function applyLineSeriesStyling(
  seriesOption: EChartsSeriesOption,
  params: BuildChartOptionParams,
  index: number,
  color: string,
) {
  seriesOption.showSymbol = params.points.length <= 24;
  seriesOption.symbol =
    SERIES_MARKER_SYMBOLS[index % SERIES_MARKER_SYMBOLS.length];
  seriesOption.symbolSize = 6;
  seriesOption.smooth = false;
  seriesOption.connectNulls = false;
  seriesOption.animationDuration = params.reducedMotion ? 0 : 460;
  seriesOption.animationEasing = "quarticOut";
  seriesOption.animationDelay = params.reducedMotion ? 0 : index * 50;
  seriesOption.lineStyle = {
    color,
    width: 2,
    type: LINE_STYLES[index % LINE_STYLES.length] ?? "solid",
  };

  if (params.type === "area") {
    seriesOption.areaStyle = {
      color: buildLinearAreaGradient(color),
      opacity: 0.28,
    };
  }
}

function applyBarSeriesStyling(
  seriesOption: EChartsSeriesOption,
  reducedMotion: boolean,
  index: number,
) {
  seriesOption.barMaxWidth = 32;
  seriesOption.animationDuration = reducedMotion ? 0 : 380;
  seriesOption.animationEasing = "quarticOut";
  seriesOption.animationDelay = reducedMotion
    ? 0
    : (dataIndex: number) => Math.min(dataIndex * 35 + index * 30, 210);
}

function buildSingleCartesianSeries(
  params: BuildChartOptionParams,
  item: ChartSeries,
  index: number,
  color: string,
  markers: SelectionMarkers,
  isFirstVisible: boolean,
): EChartsSeriesOption {
  const geometry = getChartGeometry(params, item, index);
  const isLineLike = geometry !== "bar";

  const seriesData =
    params.xType === "time"
      ? params.points.map((point) => [
          point.timeMs,
          point.values[item.key] ?? null,
        ])
      : params.points.map((point) => point.values[item.key] ?? null);

  const seriesOption: EChartsSeriesOption = {
    id: item.key,
    name: item.label,
    type: isLineLike ? "line" : "bar",
    data: seriesData,
    yAxisIndex: getChartAxisIndex(params.axes, item.axis),
    stack:
      params.layout === "stacked" || params.layout === "percent"
        ? resolveStackId(
            {
              ...item,
              geometry,
              axis: params.axes?.[getChartAxisIndex(params.axes, item.axis)]
                ?.id,
            },
            geometry,
          )
        : undefined,
    itemStyle: {
      color,
      borderRadius: isLineLike ? undefined : [3, 3, 0, 0],
    },
    emphasis: isLineLike
      ? { focus: "series", lineStyle: { color, width: 2.5 } }
      : { focus: "series" },
  };

  if (isLineLike) {
    applyLineSeriesStyling(
      seriesOption,
      { ...params, type: geometry },
      index,
      color,
    );
  } else {
    applyBarSeriesStyling(seriesOption, params.reducedMotion, index);
  }

  attachSelectionMarkers(seriesOption, markers, isFirstVisible);

  return seriesOption;
}

function getChartGeometry(
  params: BuildChartOptionParams,
  item: ChartSeries,
  index: number,
): ChartSeriesGeometry {
  if (params.type === "combo") {
    return item.geometry ?? (index === 0 ? "bar" : "line");
  }

  if (params.type === "bar" || params.type === "area") {
    return params.type;
  }

  return "line";
}

function getChartAxisIndex(
  axes: readonly ChartAxis[] | undefined,
  id: string | undefined,
) {
  return Math.max(0, axes?.findIndex((axis) => axis.id === id) ?? 0);
}

function normalizePercentChart(
  params: BuildChartOptionParams,
): BuildChartOptionParams {
  if (params.layout !== "percent") {
    return params;
  }

  const denominatorSeries = params.series
    .map((item, index) => ({
      ...item,
      axis: params.axes?.[getChartAxisIndex(params.axes, item.axis)]?.id,
      geometry: getChartGeometry(params, item, index),
    }))
    .filter((item) => !params.hiddenKeys?.has(item.key));

  const points = params.points.map((point) => ({
    ...point,
    values: normalizeStackValues(point.values, denominatorSeries, "line"),
  }));

  return { ...params, points };
}

function buildCartesianSeriesOptions(
  params: BuildChartOptionParams,
  resolvedColors: readonly string[],
): readonly EChartsSeriesOption[] {
  if (params.type === "range") {
    const markers = buildChartMarkers(params, params.axes?.[0], true);

    return buildRangeSeriesOptions(params, resolvedColors, markers);
  }

  const hiddenKeys = params.hiddenKeys;
  const visibleSeries: EChartsSeriesOption[] = [];
  const decoratedAxes = new Set<number>();

  for (const [index, item] of params.series.entries()) {
    if (hiddenKeys?.has(item.key)) {
      continue;
    }

    const color = resolvedColors[index] ?? params.theme.primary;
    const axisIndex = getChartAxisIndex(params.axes, item.axis);
    const firstOnAxis = !decoratedAxes.has(axisIndex);

    const markers = firstOnAxis
      ? buildChartMarkers(
          params,
          params.axes?.[axisIndex],
          visibleSeries.length === 0,
        )
      : {};

    decoratedAxes.add(axisIndex);

    visibleSeries.push(
      buildSingleCartesianSeries(
        params,
        item,
        index,
        color,
        markers,
        firstOnAxis,
      ),
    );
  }

  return visibleSeries;
}

function buildXAxisOption(params: BuildChartOptionParams) {
  const { xType, points, theme, timeZone, viewportRange } = params;

  const commonAxisStyle = {
    axisLine: { lineStyle: { color: theme.border } },
    axisTick: { lineStyle: { color: theme.border } },
    splitLine: { show: false },
    axisLabel: {
      color: theme.mutedForeground,
      fontFamily: theme.fontMono,
      fontSize: 11,
      hideOverlap: true,
    },
  };

  if (xType === "time") {
    const spanMs = viewportRange
      ? Math.max(0, viewportRange.end - viewportRange.start)
      : 0;

    return {
      ...commonAxisStyle,
      type: "time" as const,
      axisPointer: params.getExactHoverPoint
        ? EXACT_HOVER_X_AXIS_POINTER
        : { snap: true },
      min: viewportRange ? viewportRange.start : undefined,
      max: viewportRange ? viewportRange.end : undefined,
      axisLabel: {
        ...commonAxisStyle.axisLabel,
        formatter: (value: number) => formatTimeLabel(value, timeZone, spanMs),
      },
    };
  }

  return {
    ...commonAxisStyle,
    type: "category" as const,
    boundaryGap: params.type === "bar" || params.type === "combo",
    data: points.map((point) => String(point.x)),
  };
}

function buildDataZoomOption(
  params: BuildChartOptionParams,
): readonly EChartsInsideZoomOption[] {
  const { xType, viewportRange, categoryWindow } = params;

  const insideZoom: EChartsInsideZoomOption = {
    id: "kira-inside-zoom",
    type: "inside",
    xAxisIndex: 0,
    filterMode: "none",
    zoomOnMouseWheel: false,
    moveOnMouseWheel: false,
    moveOnMouseMove: false,
    pinch: true,
  };

  if (xType === "time" && viewportRange) {
    insideZoom.startValue = viewportRange.start;
    insideZoom.endValue = viewportRange.end;
  } else if (xType === "category" && categoryWindow) {
    insideZoom.start = categoryWindow.start;
    insideZoom.end = categoryWindow.end;
  }

  return [insideZoom];
}

function isSeriesPercentNormalized(
  params: BuildChartOptionParams,
  item: ChartSeries,
  index: number,
): boolean {
  if (
    params.layout !== "percent" ||
    params.type === "range" ||
    params.type === "pie"
  ) {
    return false;
  }

  const geometry = getChartGeometry(params, item, index);
  const axisId = params.axes?.[getChartAxisIndex(params.axes, item.axis)]?.id;

  return (
    resolveStackId({ ...item, geometry, axis: axisId }, geometry) !== undefined
  );
}

function isAxisPercent(
  params: BuildChartOptionParams,
  axisIndex: number,
): boolean {
  if (params.layout !== "percent") {
    return false;
  }

  return params.series.some(
    (item, index) =>
      getChartAxisIndex(params.axes, item.axis) === axisIndex &&
      isSeriesPercentNormalized(params, item, index),
  );
}

function buildTooltipSeriesFormats(
  params: BuildChartOptionParams,
): ReadonlyMap<string, TooltipSeriesFormat> {
  const formats = new Map<string, TooltipSeriesFormat>();

  for (const [index, item] of params.series.entries()) {
    const axis = params.axes?.[getChartAxisIndex(params.axes, item.axis)];

    const entry: TooltipSeriesFormat = {
      key: item.key,
      formatValue: axis?.formatValue ?? params.formatValue,
      isPercent: isSeriesPercentNormalized(params, item, index),
    };

    formats.set(item.key, entry);

    if (params.type === "range") {
      formats.set(`${item.key}__center`, entry);
    }
  }

  return formats;
}

function formatYAxisPointerLabel(
  numericValue: number,
  axisIndex: number,
  params: BuildChartOptionParams,
): string {
  if (isAxisPercent(params, axisIndex)) {
    return `${formatChartValue(numericValue)}%`;
  }

  const axisFormatter =
    params.axes?.[axisIndex]?.formatValue ?? params.formatValue;

  return formatChartValue(numericValue, axisFormatter);
}

function formatAxisPointerLabel(
  pointerParams: AxisPointerLabelParams,
  params: BuildChartOptionParams,
  spanMs: number,
): string {
  if (!Number.isFinite(pointerParams.value)) {
    return String(pointerParams.value ?? "");
  }

  const numericValue = Number(pointerParams.value);

  if (pointerParams.axisDimension === "x" && params.xType === "time") {
    return formatTimeLabel(numericValue, params.timeZone, spanMs);
  }

  if (pointerParams.axisDimension === "y") {
    return formatYAxisPointerLabel(
      numericValue,
      pointerParams.axisIndex ?? 0,
      params,
    );
  }

  return String(pointerParams.value ?? "");
}

function buildTooltipOption(
  params: BuildChartOptionParams,
  rawPoints: readonly NormalizedChartPoint[] = params.points,
) {
  const spanMs = params.viewportRange
    ? Math.max(0, params.viewportRange.end - params.viewportRange.start)
    : 0;

  const escapedTheme = escapeTooltipTheme(params.theme);

  const tooltipContext: TooltipFormatContext = {
    seriesFormats: buildTooltipSeriesFormats(params),
    rawPoints,
  };

  const exactTooltip = params.getExactHoverPoint
    ? makeExactTooltip(params, escapedTheme, tooltipContext)
    : undefined;

  return {
    trigger: "axis" as const,
    transitionDuration: 0,
    triggerOn: "mousemove|click|mousewheel",
    ...(exactTooltip ? EXACT_HOVER_TOOLTIP_OPTION : undefined),
    confine: true,
    backgroundColor: params.theme.popover,
    borderColor: params.theme.border,
    borderWidth: 1,
    padding: [8, 10],
    textStyle: {
      color: params.theme.popoverForeground,
      fontFamily: params.theme.fontSans,
      fontSize: 12,
    },
    axisPointer: {
      type: "cross" as const,
      lineStyle: {
        color: params.theme.mutedForeground,
        width: 1,
        type: "dashed" as const,
      },
      crossStyle: {
        color: params.theme.mutedForeground,
        width: 1,
        type: "dashed" as const,
      },
      label: {
        backgroundColor: params.theme.card,
        color: params.theme.foreground,
        borderColor: params.theme.border,
        borderWidth: 1,
        fontFamily: params.theme.fontMono,
        fontSize: 11,
        formatter: (pointerParams: AxisPointerLabelParams) =>
          formatAxisPointerLabel(pointerParams, params, spanMs),
      },
    },
    formatter: (rawParams: TooltipAxisItem | readonly TooltipAxisItem[]) => {
      const exact = params.getExactHoverPoint?.();

      if (exact && exactTooltip) {
        return exactTooltip(exact);
      }

      const items = Array.isArray(rawParams) ? rawParams : [rawParams];

      return formatTooltipHtml(
        items,
        params.points,
        params.xType,
        params.timeZone,
        escapedTheme,
        params.formatValue,
        tooltipContext,
      );
    },
  };
}

function makeExactTooltip(
  params: BuildChartOptionParams,
  theme: EscapedTooltipTheme,
  context: TooltipFormatContext,
) {
  const colors = resolveSeriesColors(
    params.series,
    params.theme,
    params.container,
  );

  return (point: NormalizedChartPoint) => {
    const [displayPoint = point] = normalizePercentChart({
      ...params,
      points: [point],
    }).points;

    const items: TooltipAxisItem[] = [];

    for (const [index, item] of params.series.entries()) {
      if (params.hiddenKeys?.has(item.key)) {
        continue;
      }

      const value = displayPoint.values[item.key] ?? null;
      const color = colors[index];

      if (params.type === "range") {
        items.push(...buildExactRangeItems(displayPoint, item, color));
      } else {
        items.push({
          seriesId: item.key,
          seriesName: item.label,
          value,
          dataIndex: 0,
          color,
        });
      }
    }

    return formatTooltipHtml(
      items,
      [point],
      "time",
      params.timeZone,
      theme,
      params.formatValue,
      {
        ...context,
        rawPoints: [point],
      },
    );
  };
}

function buildExactRangeItems(
  point: NormalizedChartPoint,
  series: ChartSeries,
  color: string | undefined,
) {
  const [band] = buildRangeTuples(
    [point],
    "time",
    series.minKey ?? series.key,
    series.maxKey ?? series.key,
  );

  const entries: TooltipAxisItem[] = [
    {
      seriesId: series.key,
      seriesName: series.label,
      value: band,
      dataIndex: 0,
      color,
    },
  ];

  if (series.minKey !== series.key && series.maxKey !== series.key) {
    entries.push({
      seriesId: `${series.key}__center`,
      seriesName: `${series.label} center`,
      value: point.values[series.key] ?? null,
      dataIndex: 0,
      color,
    });
  }

  return entries;
}

function buildPieSliceEntries(
  points: readonly NormalizedChartPoint[],
  valueKey: string,
  selection: ChartSelection | null,
): readonly PieSliceEntry[] {
  const entries: PieSliceEntry[] = [];
  const labelCounts = new Map<string, number>();

  for (const [pointIndex, point] of points.entries()) {
    const numeric = point.values[valueKey] ?? null;

    if (numeric === null || numeric < 0) {
      continue;
    }

    const name = String(point.x);
    const seen = (labelCounts.get(name) ?? 0) + 1;
    labelCounts.set(name, seen);

    entries.push({
      id: seen === 1 ? name : `${name}#${seen}`,
      name,
      value: numeric,
      pointIndex,
      colorIndex: entries.length,
      selected: selection?.type === "point" && selection.x === point.x,
    });
  }

  return entries;
}

function buildPieSlices(
  params: BuildChartOptionParams,
  valueKey: string,
): readonly PieSliceDatum[] {
  const entries = buildPieSliceEntries(
    params.points,
    valueKey,
    params.selection,
  );

  const hiddenKeys = params.hiddenKeys;
  const pieData: PieSliceDatum[] = [];

  for (const entry of entries) {
    if (hiddenKeys?.has(entry.id)) {
      continue;
    }

    const sliceColor =
      params.theme.palette[entry.colorIndex % params.theme.palette.length] ??
      params.theme.primary;

    pieData.push({
      id: entry.id,
      value: entry.value,
      name: entry.name,
      pointIndex: entry.pointIndex,
      selected: entry.selected,
      itemStyle: { color: sliceColor },
    });
  }

  return pieData;
}

function buildLegendEmphasisAction({
  type,
  series,
  points,
  hiddenKeys,
  emphasizedId,
}: {
  type: ChartType;
  series: readonly ChartSeries[];
  points: readonly NormalizedChartPoint[];
  hiddenKeys: ReadonlySet<string>;
  emphasizedId: string | null;
}): LegendEmphasisAction | null {
  if (emphasizedId === null || hiddenKeys.has(emphasizedId)) {
    return null;
  }

  if (type === "pie") {
    const primaryKey = series[0]?.key ?? "";

    const visibleSlices = buildPieSliceEntries(points, primaryKey, null).filter(
      (entry) => !hiddenKeys.has(entry.id),
    );

    const dataIndex = visibleSlices.findIndex(
      (entry) => entry.id === emphasizedId,
    );

    if (dataIndex < 0) {
      return null;
    }

    return { type: "highlight", seriesIndex: 0, dataIndex };
  }

  const targetSeries = series.find((item) => item.key === emphasizedId);

  if (!targetSeries) {
    return null;
  }

  if (type === "range" && hasDistinctRangeCenter(targetSeries, points)) {
    return {
      type: "highlight",
      seriesId: [targetSeries.key, `${targetSeries.key}__center`],
    };
  }

  return { type: "highlight", seriesId: targetSeries.key };
}

function buildPieChartOption(params: BuildChartOptionParams) {
  const primarySeries = params.series[0];
  const valueKey = primarySeries?.key ?? "";
  const pieData = buildPieSlices(params, valueKey);
  const escapedTheme = escapeTooltipTheme(params.theme);

  return {
    animation: !params.reducedMotion,
    animationDuration: params.reducedMotion ? 0 : 420,
    animationEasing: "quarticOut" as const,
    animationDurationUpdate: params.reducedMotion ? 0 : 180,
    animationEasingUpdate: "cubicOut" as const,
    color: [...params.theme.palette],
    tooltip: {
      trigger: "item" as const,
      confine: true,
      backgroundColor: params.theme.popover,
      borderColor: params.theme.border,
      borderWidth: 1,
      padding: [8, 10],
      textStyle: {
        color: params.theme.popoverForeground,
        fontFamily: params.theme.fontSans,
        fontSize: 12,
      },
      formatter: (rawItem: TooltipAxisItem) =>
        formatPieTooltipHtml(rawItem, escapedTheme, params.formatValue),
    },
    series: [
      {
        id: primarySeries?.key ?? "pie",
        name: primarySeries?.label ?? "Share",
        type: "pie" as const,
        animationType: "expansion" as const,
        animationEasing: "quarticOut" as const,
        animationDuration: params.reducedMotion ? 0 : 440,
        radius: "70%",
        center: ["50%", "52%"] as const,
        selectedMode: "single" as const,
        selectedOffset: 8,
        avoidLabelOverlap: true,
        itemStyle: {
          borderColor: params.theme.card,
          borderWidth: 2,
          borderRadius: 4,
        },
        label: {
          color: params.theme.foreground,
          fontFamily: params.theme.fontSans,
          fontSize: 12,
        },
        labelLine: {
          lineStyle: { color: params.theme.border },
        },
        emphasis: {
          focus: "self" as const,
          scale: true,
          scaleSize: 6,
        },
        blur: {
          itemStyle: { opacity: 0.35 },
        },
        data: pieData,
      },
    ],
  };
}

function buildValueAxis(
  params: BuildChartOptionParams,
  axis?: ChartAxis,
  index = 0,
) {
  const position = axis?.position ?? (index === 0 ? "left" : "right");

  const countBefore =
    params.axes
      ?.slice(0, index)
      .filter(
        (item, itemIndex) =>
          (item.position ?? (itemIndex === 0 ? "left" : "right")) === position,
      ).length ?? 0;

  return {
    type: "value" as const,
    name: axis?.label,
    position,
    offset: countBefore * 44,
    nameTextStyle: { color: params.theme.mutedForeground },
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: {
      show: index === 0,
      lineStyle: {
        color: params.theme.border,
        type: "dashed" as const,
        opacity: 0.65,
      },
    },
    axisLabel: {
      color: params.theme.mutedForeground,
      fontFamily: params.theme.fontMono,
      fontSize: 11,
      formatter: (value: number) =>
        isAxisPercent(params, index)
          ? `${formatChartValue(value)}%`
          : formatChartValue(value, axis?.formatValue ?? params.formatValue),
    },
  };
}

const CHART_GRID = {
  top: 16,
  right: 16,
  bottom: 32,
  left: 12,
  outerBoundsMode: "same",
  outerBoundsContain: "axisLabel",
};

function buildGroupedAreaLayout(
  params: BuildChartOptionParams,
  series: readonly EChartsSeriesOption[],
) {
  const xAxis = buildXAxisOption(params);
  const count = series.length;

  const minMax = getAreaDomain(
    params.points,
    series.map((item) => item.id),
  );

  return {
    grid: series.map((_, index) => ({
      ...CHART_GRID,
      top: `${(index * 100) / count}%`,
      height: `${92 / count}%`,
      bottom: undefined,
    })),
    xAxis: series.map((_, index) => ({
      ...xAxis,
      gridIndex: index,
      axisLabel: { ...xAxis.axisLabel, show: index === count - 1 },
    })),
    yAxis: series.map((item, index) => ({
      ...buildValueAxis(params, params.axes?.[item.yAxisIndex ?? 0]),
      ...minMax,
      gridIndex: index,
    })),
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    series: series.map((item, index) => ({
      ...item,
      xAxisIndex: index,
      yAxisIndex: index,
    })),
  };
}

function getAreaDomain(
  points: readonly NormalizedChartPoint[],
  keys: readonly string[],
) {
  let min = 0;
  let max = 0;

  for (const point of points) {
    for (const key of keys) {
      const value = point.values[key] ?? 0;
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }

  return min < max ? { min, max } : undefined;
}

function buildChartGrid(axes: readonly ChartAxis[] | undefined) {
  const hasAxisLabel = axes?.some((item) => Boolean(item.label?.trim()));

  return hasAxisLabel ? { ...CHART_GRID, top: 36 } : CHART_GRID;
}

function buildKiraChartOption(input: BuildChartOptionParams) {
  const params = normalizePercentChart(input);

  if (params.type === "pie") {
    return buildPieChartOption(params);
  }

  const resolvedColors = resolveSeriesColors(
    params.series,
    params.theme,
    params.container,
  );

  const series = buildCartesianSeriesOptions(params, resolvedColors);

  const grouped =
    params.type === "area" && params.layout === "grouped" && series.length > 1
      ? buildGroupedAreaLayout(params, series)
      : undefined;

  const axis = params.axes?.length
    ? params.axes.map((item, index) => buildValueAxis(params, item, index))
    : buildValueAxis(params);

  return {
    animation: !params.reducedMotion,
    animationDuration: params.reducedMotion ? 0 : 440,
    animationEasing: "quarticOut" as const,
    animationDurationUpdate: 0,
    animationEasingUpdate: "cubicOut" as const,
    color: [...resolvedColors],
    grid: buildChartGrid(params.axes),
    aria: { enabled: true, label: { enabled: false }, decal: { show: true } },
    brush: params.brush
      ? {
          xAxisIndex: 0,
          transformable: false,
          throttleType: "fixRate",
          throttleDelay: 16,
        }
      : undefined,
    tooltip: buildTooltipOption(params, input.points),
    xAxis: buildXAxisOption(params),
    yAxis: axis,
    dataZoom: grouped
      ? buildDataZoomOption(params).map((option) => ({
          ...option,
          xAxisIndex: grouped.xAxis.map((_, index) => index),
        }))
      : buildDataZoomOption(params),
    series,
    ...grouped,
  };
}

const Y_AXIS_TICKS = ["y-0", "y-1", "y-2", "y-3"] as const;
const X_AXIS_TICKS = ["x-0", "x-1", "x-2", "x-3", "x-4"] as const;

const BAR_SKELETON_HEIGHTS = [
  { id: "b-0", heightClass: "h-20" },
  { id: "b-1", heightClass: "h-36" },
  { id: "b-2", heightClass: "h-28" },
  { id: "b-3", heightClass: "h-44" },
  { id: "b-4", heightClass: "h-32" },
  { id: "b-5", heightClass: "h-40" },
  { id: "b-6", heightClass: "h-24" },
] as const;

const PIE_LEGEND_ITEMS = [
  { id: "p-0", widthClass: "w-24" },
  { id: "p-1", widthClass: "w-20" },
  { id: "p-2", widthClass: "w-28" },
  { id: "p-3", widthClass: "w-16" },
] as const;

function SkeletonGridLines() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex flex-col justify-between py-2"
    >
      {Y_AXIS_TICKS.map((tickId) => (
        <div
          key={tickId}
          className="w-full border-t border-dashed border-border/50"
        />
      ))}
    </div>
  );
}

function BarSkeletonPlot() {
  return (
    <div className="relative flex flex-1 items-end gap-2 px-2 pb-1">
      <SkeletonGridLines />
      {BAR_SKELETON_HEIGHTS.map((bar, index) => (
        <Skeleton
          key={bar.id}
          variant="wave"
          delay={index * 70}
          className={`relative z-10 flex-1 rounded-t-sm rounded-b-none ${bar.heightClass}`}
        />
      ))}
    </div>
  );
}

function SeriesCurveSkeletonPlot({
  type,
}: {
  type: "line" | "area" | "range";
}) {
  return (
    <div className="relative flex flex-1 items-center overflow-hidden px-1">
      <SkeletonGridLines />
      <svg
        aria-hidden="true"
        viewBox="0 0 400 160"
        preserveAspectRatio="none"
        className="relative z-10 h-full w-full motion-safe:animate-pulse"
      >
        {type === "area" ? (
          <path
            d="M 0 118 C 52 96, 86 64, 134 78 C 182 92, 214 42, 268 54 C 318 66, 354 34, 400 44 L 400 160 L 0 160 Z"
            fill="currentColor"
            className="text-muted-foreground/15"
          />
        ) : null}

        {type === "range" ? (
          <>
            <path
              d="M 0 94 C 52 72, 86 40, 134 54 C 182 68, 214 22, 268 34 C 318 46, 354 16, 400 26 L 400 84 C 354 74, 318 104, 268 92 C 214 82, 182 126, 134 114 C 86 102, 52 132, 0 144 Z"
              fill="currentColor"
              className="text-muted-foreground/15"
            />
            <path
              d="M 0 94 C 52 72, 86 40, 134 54 C 182 68, 214 22, 268 34 C 318 46, 354 16, 400 26"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              className="text-muted-foreground/30"
            />
            <path
              d="M 0 144 C 52 132, 86 102, 134 114 C 182 126, 214 82, 268 92 C 318 104, 354 74, 400 84"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              className="text-muted-foreground/25"
            />
          </>
        ) : null}

        <path
          d="M 0 118 C 52 96, 86 64, 134 78 C 182 92, 214 42, 268 54 C 318 66, 354 34, 400 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="text-muted-foreground/35"
        />
      </svg>
    </div>
  );
}

function PieSkeletonPlot() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 sm:flex-row sm:gap-10">
      <div className="relative flex items-center justify-center">
        <Skeleton
          variant="wave"
          className="size-44 rounded-full border-2 border-border/40"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 h-1/2 w-1 -translate-x-1/2 bg-card"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-0 h-1 w-1/2 -translate-y-1/2 bg-card"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-1/2 h-1/2 w-1 -translate-x-1/2 rotate-45 origin-top bg-card"
        />
      </div>

      <div className="flex flex-wrap justify-center gap-3 sm:flex-col sm:gap-2">
        {PIE_LEGEND_ITEMS.map((item, index) => (
          <div key={item.id} className="flex items-center gap-2">
            <Skeleton
              variant="wave"
              delay={index * 70}
              className="size-3 rounded-full"
            />
            <Skeleton
              variant="wave"
              delay={index * 70 + 35}
              className={`h-3 rounded-sm ${item.widthClass}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function CartesianSkeletonPlot({
  type,
}: {
  type: "line" | "bar" | "area" | "range";
}) {
  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="flex flex-1 gap-3">
        <div className="flex w-10 flex-col justify-between py-1">
          {Y_AXIS_TICKS.map((tickId, index) => (
            <Skeleton
              key={tickId}
              variant="wave"
              delay={index * 60}
              className="ml-auto h-3 w-8 rounded-xs"
            />
          ))}
        </div>
        {type === "bar" ? (
          <BarSkeletonPlot />
        ) : (
          <SeriesCurveSkeletonPlot type={type} />
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-2 pl-12">
        {X_AXIS_TICKS.map((tickId, index) => (
          <Skeleton
            key={tickId}
            variant="wave"
            delay={index * 55}
            className="h-3 w-10 rounded-xs"
          />
        ))}
      </div>
    </div>
  );
}

/** Geometry-matched chart loading state preserving exact plot height to prevent CLS. */
function ChartPlotSkeleton({ type }: { type: ChartType }) {
  return (
    <SkeletonRoot loading animated announce={false} className="h-80 w-full">
      <output
        data-slot="chart-loading"
        aria-live="polite"
        className="relative flex h-80 w-full flex-col rounded-md border border-border/60 bg-muted/15 p-4"
      >
        <span className="sr-only">Loading chart data…</span>

        <div className="pointer-events-none absolute top-3 right-3 z-20 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/90 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
          <span
            aria-hidden="true"
            className="size-2 rounded-full bg-primary/70 motion-safe:animate-pulse"
          />
          <span>Loading data…</span>
        </div>

        {type === "pie" || type === "radar" ? (
          <PieSkeletonPlot />
        ) : (
          <CartesianSkeletonPlot type={getCartesianSkeletonType(type)} />
        )}
      </output>
    </SkeletonRoot>
  );
}

function getCartesianSkeletonType(type: ChartType) {
  if (type === "area" || type === "range") {
    return type;
  }

  return type === "bar" || type === "candlestick" || type === "heatmap"
    ? "bar"
    : "line";
}

function buildSparklineOption(
  echarts: SparklineEChartsCore,
  data: readonly number[],
  resolvedColor: string,
  reducedMotion: boolean,
) {
  const safeData = data.map((value) => (Number.isFinite(value) ? value : null));

  return {
    animation: !reducedMotion,
    animationDuration: reducedMotion ? 0 : 450,
    animationEasing: "cubicOut" as const,
    grid: {
      top: 4,
      right: 2,
      bottom: 4,
      left: 2,
      outerBoundsMode: "none" as const,
    },
    xAxis: {
      type: "category" as const,
      show: false,
      boundaryGap: false,
      data: safeData.map((_value, index) => index),
    },
    yAxis: {
      type: "value" as const,
      show: false,
      min: "dataMin" as const,
      max: "dataMax" as const,
    },
    series: [
      {
        type: "line" as const,
        data: safeData,
        smooth: 0.35,
        showSymbol: false,
        silent: true,
        connectNulls: false,
        lineStyle: {
          color: resolvedColor,
          width: 1.5,
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: resolvedColor },
            { offset: 1, color: "transparent" },
          ]),
          opacity: 0.24,
        },
      },
    ],
  };
}

/** Minimal ECharts Canvas sparkline without importing the full KiraChart chrome. */
function ChartSparkline({ data, color, className }: ChartSparklineProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const instanceRef = React.useRef<ReturnType<
    SparklineEChartsCore["init"]
  > | null>(null);

  const echartsRef = React.useRef<SparklineEChartsCore | null>(null);
  const reducedMotion = useReducedMotion();
  const [themeRevision, setThemeRevision] = React.useState(0);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    return observeThemeChanges(() => {
      setThemeRevision((previous) => previous + 1);
    });
  }, []);

  React.useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let resizeFrameId: number | null = null;

    void loadSparklineECharts().then((echarts) => {
      if (cancelled || !containerRef.current) {
        return;
      }

      echartsRef.current = echarts;

      const instance = echarts.init(container, undefined, {
        renderer: "canvas",
      });

      instanceRef.current = instance;

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          if (resizeFrameId !== null) {
            window.cancelAnimationFrame(resizeFrameId);
          }

          resizeFrameId = window.requestAnimationFrame(() => {
            resizeFrameId = null;

            if (!cancelled) {
              instance.resize();
            }
          });
        });
        resizeObserver.observe(container);
      }

      setReady(true);
    });

    return () => {
      cancelled = true;

      if (resizeFrameId !== null) {
        window.cancelAnimationFrame(resizeFrameId);
      }

      resizeObserver?.disconnect();
      instanceRef.current?.dispose();
      instanceRef.current = null;
      setReady(false);
    };
  }, []);

  React.useEffect(() => {
    const instance = instanceRef.current;
    const echarts = echartsRef.current;
    const container = containerRef.current;

    if (!ready || !instance || !echarts || !container) {
      return;
    }

    const resolvedColor = resolveCssColor(color, container);

    instance.setOption(
      buildSparklineOption(echarts, data, resolvedColor, reducedMotion),
      true,
    );
  }, [ready, data, color, reducedMotion, themeRevision]);

  return (
    <div
      ref={containerRef}
      data-slot="chart-sparkline"
      aria-hidden="true"
      className={cn("h-16 w-full overflow-hidden", className)}
    />
  );
}

interface ChartPlotInteraction {
  brushActive: boolean;
  wheelZoom: boolean;
  inspectionIndex: SortedTimeIndex<NormalizedChartPoint> | null;
  sync?: ChartSync;
  syncId: symbol;
  onBrush: (range: ChartRange) => void;
  onZoomAt: (anchor: number, factor: number) => void;
}

interface ChartCanvasProps {
  display?: ChartDisplayOptions;
  interaction?: ChartPlotInteraction;
  type: ChartType;
  title: string;
  xType: "category" | "time";
  points: readonly NormalizedChartPoint[];
  series: readonly ChartSeries[];
  timeZone: string;
  formatValue?: (value: number) => string;
  selection: ChartSelection | null;
  viewportRange: ChartRange | null;
  categoryWindow: { start: number; end: number } | null;
  hiddenKeys: ReadonlySet<string>;
  emphasizedId: string | null;
  onPointClick: (x: string | number) => void;
  onTimeZoomChange?: (nextRange: ChartRange) => void;
  onCategoryZoomChange?: (nextWindow: { start: number; end: number }) => void;
  onWidthChange?: (width: number) => void;
  onKeyboardZoomIn: () => void;
  onKeyboardZoomOut: () => void;
  onKeyboardPan: (direction: -1 | 1) => void;
  onKeyboardResetZoom: () => void;
  onKeyboardClearSelection: () => void;
  className?: string;
}

interface EChartsClickEvent {
  dataIndex?: number;
  data?: unknown;
}

function extractClickPointIndex(event: EChartsClickEvent): number | undefined {
  if (
    event.data !== null &&
    event.data !== undefined &&
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- ECharts click event data is an OptionDataItem union at the library boundary.
    typeof event.data === "object" &&
    "pointIndex" in event.data &&
    Number.isInteger(event.data.pointIndex)
  ) {
    return Number(event.data.pointIndex);
  }

  return event.dataIndex;
}

interface EChartsZoomBatchItem {
  start?: number;
  end?: number;
  startValue?: number;
  endValue?: number;
}

interface EChartsZoomEvent {
  start?: number;
  end?: number;
  startValue?: number;
  endValue?: number;
  batch?: readonly EChartsZoomBatchItem[];
}

interface CanvasCallbacks {
  onPointClick: (x: string | number) => void;
  onTimeZoomChange?: (nextRange: ChartRange) => void;
  onCategoryZoomChange?: (nextWindow: { start: number; end: number }) => void;
  onWidthChange?: (width: number) => void;
}

function resolveTimeZoomRange(
  payload: EChartsZoomBatchItem,
  viewportRange: ChartRange | null,
): ChartRange | null {
  if (
    Number.isFinite(payload.startValue) &&
    Number.isFinite(payload.endValue)
  ) {
    return normalizeRange({
      start: Number(payload.startValue),
      end: Number(payload.endValue),
    });
  }

  if (
    viewportRange !== null &&
    Number.isFinite(payload.start) &&
    Number.isFinite(payload.end)
  ) {
    const span = viewportRange.end - viewportRange.start;

    if (span <= 0) {
      return null;
    }

    const start = viewportRange.start + (span * Number(payload.start)) / 100;
    const end = viewportRange.start + (span * Number(payload.end)) / 100;

    return normalizeRange({ start, end });
  }

  return null;
}

function dispatchZoomEvent(
  rawEvent: EChartsZoomEvent,
  xType: "category" | "time",
  callbacks: CanvasCallbacks,
  viewportRange: ChartRange | null = null,
) {
  const payload = rawEvent.batch?.[0] ?? rawEvent;

  if (xType === "time") {
    const nextRange = resolveTimeZoomRange(payload, viewportRange);

    if (nextRange !== null) {
      callbacks.onTimeZoomChange?.(nextRange);
    }

    return;
  }

  if (Number.isFinite(payload.start) && Number.isFinite(payload.end)) {
    callbacks.onCategoryZoomChange?.({
      start: Number(payload.start),
      end: Number(payload.end),
    });
  }
}

function isZoomEventObject(value: object | null): value is EChartsZoomEvent {
  return value !== null;
}

function handleCanvasKeyDown(
  event: React.KeyboardEvent<HTMLDivElement>,
  actions: {
    onKeyboardZoomIn: () => void;
    onKeyboardZoomOut: () => void;
    onKeyboardPan: (direction: -1 | 1) => void;
    onKeyboardResetZoom: () => void;
    onKeyboardClearSelection: () => void;
  },
) {
  if (event.key === "+" || event.key === "=") {
    event.preventDefault();
    actions.onKeyboardZoomIn();
  } else if (event.key === "-" || event.key === "_") {
    event.preventDefault();
    actions.onKeyboardZoomOut();
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    actions.onKeyboardPan(-1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    actions.onKeyboardPan(1);
  } else if (event.key === "0") {
    event.preventDefault();
    actions.onKeyboardResetZoom();
  } else if (event.key === "Escape") {
    event.preventDefault();
    actions.onKeyboardClearSelection();
  }
}

function observeCanvasResize(
  container: HTMLDivElement,
  onResize: (width: number) => void,
): () => void {
  if (typeof ResizeObserver === "undefined") {
    return () => {};
  }

  let frameId: number | null = null;
  let disposed = false;

  const observer = new ResizeObserver((entries) => {
    const width = entries[0]?.contentRect.width ?? 0;

    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
    }

    frameId = window.requestAnimationFrame(() => {
      frameId = null;

      if (!disposed) {
        onResize(width);
      }
    });
  });

  observer.observe(container);

  return () => {
    disposed = true;

    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
    }

    observer.disconnect();
  };
}

function bindCanvasZoom(
  instance: ReturnType<FullEChartsCore["init"]>,
  xType: "category" | "time",
  callbacksRef: React.RefObject<CanvasCallbacks>,
  viewportRangeRef: React.RefObject<ChartRange | null>,
) {
  instance.on("datazoom", (raw) => {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Validate the untyped renderer event.
    if (typeof raw === "object" && isZoomEventObject(raw)) {
      dispatchZoomEvent(
        raw,
        xType,
        callbacksRef.current,
        viewportRangeRef.current,
      );
    }
  });
}

function useChartCanvasInstance(
  containerRef: React.RefObject<HTMLDivElement | null>,
  xType: "category" | "time",
  pointsRef: React.RefObject<readonly NormalizedChartPoint[]>,
  viewportRangeRef: React.RefObject<ChartRange | null>,
  callbacksRef: React.RefObject<CanvasCallbacks>,
  type: ChartType,
  withBrush: boolean,
) {
  const instanceRef = React.useRef<ReturnType<FullEChartsCore["init"]> | null>(
    null,
  );

  const [chartReady, setChartReady] = React.useState(false);
  const [rendererFailed, setRendererFailed] = React.useState(false);

  React.useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    let cancelled = false;
    let disconnectResize = () => {};

    if (container.clientWidth > 0) {
      callbacksRef.current.onWidthChange?.(container.clientWidth);
    }

    void Promise.all([
      loadKiraECharts(),
      loadChartGeometry(type),
      // @ts-expect-error -- echarts/lib/* side-effect registration modules ship without .d.ts declarations
      withBrush ? import("echarts/lib/component/brush") : undefined,
    ])
      .then(([echarts]) => {
        if (cancelled || !containerRef.current) {
          return;
        }

        const instance = echarts.init(container, undefined, {
          renderer: "canvas",
        });

        instanceRef.current = instance;

        instance.on("click", (event: EChartsClickEvent) => {
          const mappedIndex = extractClickPointIndex(event);

          if (mappedIndex === undefined || mappedIndex < 0) {
            return;
          }

          const point = pointsRef.current[mappedIndex];

          if (point) {
            callbacksRef.current.onPointClick(point.x);
          }
        });

        bindCanvasZoom(instance, xType, callbacksRef, viewportRangeRef);

        disconnectResize = observeCanvasResize(container, (width) => {
          instance.resize();

          if (width > 0) {
            callbacksRef.current.onWidthChange?.(width);
          }
        });

        setChartReady(true);
      })
      .catch(() => {
        if (!cancelled) setRendererFailed(true);
      });

    return () => {
      cancelled = true;
      disconnectResize();
      instanceRef.current?.dispose();
      instanceRef.current = null;
      setChartReady(false);
    };
  }, [
    containerRef,
    xType,
    pointsRef,
    viewportRangeRef,
    callbacksRef,
    type,
    withBrush,
  ]);

  return { instanceRef, chartReady, rendererFailed };
}

function useChartVisibilityReplay(
  containerRef: React.RefObject<HTMLDivElement | null>,
  chartReady: boolean,
) {
  const [replayRevision, setReplayRevision] = React.useState(0);
  const [revealed, setRevealed] = React.useState(false);

  React.useEffect(() => {
    const container = containerRef.current;

    if (!container || !chartReady) {
      return;
    }

    let wasHidden = container.clientWidth === 0 || container.clientHeight === 0;
    let wasIntersecting = !wasHidden;

    let frameId = window.requestAnimationFrame(() => {
      setRevealed(true);
    });

    const triggerReplay = () => {
      setRevealed(false);
      setReplayRevision((previous) => previous + 1);
      window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        setRevealed(true);
      });
    };

    let resizeObserver: ResizeObserver | null = null;

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        const isHidden = !rect || rect.width === 0 || rect.height === 0;

        if (wasHidden && !isHidden) {
          triggerReplay();
        }

        wasHidden = isHidden;
      });
      resizeObserver.observe(container);
    }

    let intersectionObserver: IntersectionObserver | null = null;

    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const isVisible = entries[0]?.isIntersecting ?? false;

          if (!wasIntersecting && isVisible && container.clientWidth > 0) {
            triggerReplay();
          }

          wasIntersecting = isVisible;
        },
        { threshold: 0.15 },
      );
      intersectionObserver.observe(container);
    }

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, [containerRef, chartReady]);

  return { replayRevision, revealed };
}

function buildCanvasChartOption(
  props: Pick<
    ChartCanvasProps,
    | "display"
    | "type"
    | "xType"
    | "points"
    | "series"
    | "timeZone"
    | "formatValue"
    | "selection"
    | "viewportRange"
    | "categoryWindow"
    | "hiddenKeys"
  >,
  container: HTMLDivElement,
  reducedMotion: boolean,
  getExactHoverPoint?: () => NormalizedChartPoint | null,
) {
  const baseTheme = resolveChartTheme(container);

  const theme =
    props.display?.palette === "colorblind"
      ? { ...baseTheme, palette: COLORBLIND_PALETTE }
      : baseTheme;

  const input: BuildChartOptionParams = {
    ...props.display,
    type: props.type,
    xType: props.xType,
    points: props.points,
    getExactHoverPoint,
    series: props.series,
    theme,
    container,
    timeZone: props.timeZone,
    reducedMotion,
    formatValue: props.formatValue,
    selection: props.selection,
    viewportRange: props.viewportRange,
    categoryWindow: props.categoryWindow,
    hiddenKeys: props.hiddenKeys,
  };

  if (isExtraChartType(input.type)) {
    return buildExtraChartOption({
      ...input,
      type: input.type,
      resolvedColors: resolveSeriesColors(input.series, theme, container),
      containerWidth: container.clientWidth,
    });
  }

  return buildKiraChartOption(input);
}

function applyChartOption(
  instance: ReturnType<FullEChartsCore["init"]>,
  option: ReturnType<typeof buildCanvasChartOption>,
  syncState: {
    shouldReplay: boolean;
    modeChanged: boolean;
    isFirstRender: boolean;
  },
) {
  if (syncState.shouldReplay) {
    instance.resize();
    instance.clear();
  }

  if (
    syncState.shouldReplay ||
    syncState.modeChanged ||
    syncState.isFirstRender
  ) {
    instance.setOption(
      syncState.modeChanged ? { ...option, animation: false } : option,
      true,
    );
  } else {
    instance.setOption(option, { replaceMerge: ["series"] });
  }
}

function chartLayoutKey(input: ReturnType<typeof useChartOptionInput>): string {
  const axes = input.display?.axes?.map((axis) => axis.id) ?? [];
  const layout = input.display?.layout;

  const groupedAreas =
    input.type === "area" && layout === "grouped"
      ? input.series
          .filter((series) => !input.hiddenKeys?.has(series.key))
          .map((series) => series.key)
      : [];

  return JSON.stringify([input.type, input.xType, layout, axes, groupedAreas]);
}

function useChartOptionInput(props: ChartCanvasProps) {
  const {
    display,
    type,
    xType,
    points,
    series,
    timeZone,
    formatValue,
    selection,
    viewportRange,
    categoryWindow,
    hiddenKeys,
  } = props;

  return React.useMemo(
    () => ({
      display,
      type,
      xType,
      points,
      series,
      timeZone,
      formatValue,
      selection,
      viewportRange,
      categoryWindow,
      hiddenKeys,
    }),
    [
      display,
      type,
      xType,
      points,
      series,
      timeZone,
      formatValue,
      selection,
      viewportRange,
      categoryWindow,
      hiddenKeys,
    ],
  );
}

function useChartOptionSync(
  instanceRef: React.RefObject<ReturnType<FullEChartsCore["init"]> | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
  chartReady: boolean,
  replayRevision: number,
  props: ChartCanvasProps,
  getExactHoverPoint?: () => NormalizedChartPoint | null,
) {
  const reducedMotion = useReducedMotion();
  const [themeRevision, setThemeRevision] = React.useState(0);
  const lastReplayRef = React.useRef(replayRevision);
  const lastModeRef = React.useRef<string | null>(null);
  const optionInput = useChartOptionInput(props);

  React.useEffect(() => {
    return observeThemeChanges(() => {
      setThemeRevision((previous) => previous + 1);
    });
  }, []);

  React.useEffect(() => {
    const instance = instanceRef.current;
    const container = containerRef.current;

    if (!instance || !container || !chartReady) {
      return;
    }

    const option = buildCanvasChartOption(
      optionInput,
      container,
      reducedMotion,
      getExactHoverPoint,
    );

    const shouldReplay = lastReplayRef.current !== replayRevision;
    lastReplayRef.current = replayRevision;

    const modeKey = chartLayoutKey(optionInput);
    const isFirstRender = lastModeRef.current === null;
    const modeChanged = !isFirstRender && lastModeRef.current !== modeKey;
    lastModeRef.current = modeKey;

    applyChartOption(instance, option, {
      shouldReplay,
      modeChanged,
      isFirstRender,
    });
  }, [
    instanceRef,
    containerRef,
    chartReady,
    replayRevision,
    optionInput,
    getExactHoverPoint,
    reducedMotion,
    themeRevision,
  ]);
}

function useChartEmphasisSync(
  instanceRef: React.RefObject<ReturnType<FullEChartsCore["init"]> | null>,
  chartReady: boolean,
  props: ChartCanvasProps,
) {
  React.useEffect(() => {
    const instance = instanceRef.current;

    if (!instance || !chartReady) {
      return;
    }

    instance.dispatchAction(
      props.type === "pie"
        ? { type: "downplay", seriesIndex: 0 }
        : { type: "downplay" },
    );

    const action = buildLegendEmphasisAction({
      type: props.type,
      series: props.series,
      points: props.points,
      hiddenKeys: props.hiddenKeys,
      emphasizedId: props.emphasizedId,
    });

    if (action !== null) {
      instance.dispatchAction(action);
    }
  }, [
    instanceRef,
    chartReady,
    props.type,
    props.series,
    props.points,
    props.hiddenKeys,
    props.emphasizedId,
  ]);
}

function useChartCanvasRefs(props: ChartCanvasProps) {
  const pointsRef = React.useRef(props.points);
  const viewportRangeRef = React.useRef(props.viewportRange);

  const callbacksRef = React.useRef<CanvasCallbacks>({
    onPointClick: props.onPointClick,
    onTimeZoomChange: props.onTimeZoomChange,
    onCategoryZoomChange: props.onCategoryZoomChange,
    onWidthChange: props.onWidthChange,
  });

  React.useEffect(() => {
    pointsRef.current = props.points;
    viewportRangeRef.current = props.viewportRange;

    callbacksRef.current = {
      onPointClick: props.onPointClick,
      onTimeZoomChange: props.onTimeZoomChange,
      onCategoryZoomChange: props.onCategoryZoomChange,
      onWidthChange: props.onWidthChange,
    };
  }, [
    props.points,
    props.viewportRange,
    props.onPointClick,
    props.onTimeZoomChange,
    props.onCategoryZoomChange,
    props.onWidthChange,
  ]);

  return { pointsRef, viewportRangeRef, callbacksRef };
}

function ChartCanvas(props: ChartCanvasProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const { pointsRef, viewportRangeRef, callbacksRef } =
    useChartCanvasRefs(props);

  const { instanceRef, chartReady, rendererFailed } = useChartCanvasInstance(
    containerRef,
    props.xType,
    pointsRef,
    viewportRangeRef,
    callbacksRef,
    props.type,
    props.display?.brush ?? false,
  );

  const { replayRevision, revealed } = useChartVisibilityReplay(
    containerRef,
    chartReady,
  );

  const inspection = useInteractiveChartCanvas(
    props,
    instanceRef,
    containerRef,
    chartReady,
    replayRevision,
  );

  if (rendererFailed) {
    return (
      <output className="flex h-80 items-center justify-center px-4 text-sm text-muted-foreground">
        The chart could not load. Use View data to access exact values.
      </output>
    );
  }

  return (
    <>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Interactive ECharts Canvas widget supports keyboard zoom, pan, and reset shortcuts. */}
      <div
        ref={containerRef}
        data-slot="chart-canvas"
        role="application"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Interactive ECharts Canvas widget must be keyboard-focusable for zoom, pan, and reset shortcuts.
        tabIndex={0}
        aria-label={`${props.title} ${props.type} chart. Use Up and Down to inspect, Left and Right to pan, plus and minus to zoom, or 0 to reset.`}
        onKeyDown={(event) => {
          if (inspection.handleKeyDown(event)) {
            return;
          }

          handleCanvasKeyDown(event, {
            onKeyboardZoomIn: props.onKeyboardZoomIn,
            onKeyboardZoomOut: props.onKeyboardZoomOut,
            onKeyboardPan: props.onKeyboardPan,
            onKeyboardResetZoom: props.onKeyboardResetZoom,
            onKeyboardClearSelection: props.onKeyboardClearSelection,
          });
        }}
        style={{
          transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
        }}
        className={cn(
          "h-80 w-full rounded-md outline-none transition-[opacity,transform] duration-200 motion-reduce:transition-opacity motion-reduce:duration-150 focus-visible:ring-ring focus-visible:ring-[3px]",
          revealed
            ? "opacity-100 translate-y-0"
            : "opacity-0 motion-safe:translate-y-1",
          props.xType === "time" && "touch-pan-y",
          props.className,
        )}
      />
      <output className="sr-only" aria-live="polite">
        {inspection.announcement}
      </output>
    </>
  );
}

function useInteractiveChartCanvas(
  props: ChartCanvasProps,
  instanceRef: React.RefObject<ReturnType<FullEChartsCore["init"]> | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
  ready: boolean,
  replayRevision: number,
) {
  const exactHover = useChartExactHover(
    props,
    instanceRef,
    containerRef,
    ready,
  );

  useChartOptionSync(
    instanceRef,
    containerRef,
    ready,
    replayRevision,
    props,
    exactHover?.getPoint,
  );
  useChartEmphasisSync(instanceRef, ready, props);
  useChartCanvasControls(
    containerRef,
    instanceRef,
    ready,
    props,
    exactHover?.showPeer,
  );

  return useChartPointInspection(props, instanceRef, exactHover?.setPoint);
}

function wantsExactChartHover(props: ChartCanvasProps): boolean {
  if (
    props.xType !== "time" ||
    props.type === "pie" ||
    isExtraChartType(props.type)
  ) {
    return false;
  }

  if (props.type === "area" && props.display?.layout === "grouped") {
    return false;
  }

  const interaction = props.interaction;

  if (!interaction?.inspectionIndex) {
    return false;
  }

  return (
    interaction.sync !== undefined ||
    interaction.inspectionIndex.points.length > props.points.length
  );
}

function useChartExactHover(
  props: ChartCanvasProps,
  instanceRef: React.RefObject<ReturnType<FullEChartsCore["init"]> | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
  ready: boolean,
) {
  const enabled = wantsExactChartHover(props);
  const index = props.interaction?.inspectionIndex;
  const range = props.viewportRange;
  const brushActive = props.interaction?.brushActive;
  const pointRef = React.useRef<NormalizedChartPoint | null>(null);
  const getPoint = React.useCallback(() => pointRef.current, []);

  const setPoint = React.useCallback((point: NormalizedChartPoint | null) => {
    pointRef.current = point;
  }, []);

  React.useEffect(() => {
    const chart = instanceRef.current;
    const element = containerRef.current;

    if (!enabled || !ready || !chart || !element || brushActive) {
      return;
    }

    return bindExactTimeHover({
      chart,
      element,
      index,
      range,
      onPointChange: setPoint,
    });
  }, [
    enabled,
    ready,
    instanceRef,
    containerRef,
    index,
    range,
    brushActive,
    setPoint,
  ]);

  const showPeer = React.useCallback(
    (time: number | null) => {
      const chart = instanceRef.current;

      if (!chart) {
        return;
      }

      if (time === null) {
        clearExactTimeHover(chart, { silent: true, onPointChange: setPoint });
      } else {
        displayExactTime(chart, time, {
          index,
          range,
          silent: true,
          onPointChange: setPoint,
        });
      }
    },
    [instanceRef, index, range, setPoint],
  );

  return enabled ? { getPoint, setPoint, showPeer } : undefined;
}

function bindCanvasInteractionControls(
  chart: ReturnType<FullEChartsCore["init"]>,
  element: HTMLDivElement,
  params: {
    xType: "category" | "time";
    viewportRange: ChartRange | null;
    onKeyboardResetZoom: () => void;
    brushActive: boolean;
    wheelZoom: boolean;
    onBrush?: (range: ChartRange) => void;
    onZoomAt?: (anchor: number, factor: number) => void;
    sync?: ChartSync;
    syncId?: symbol;
    onPeerPointer?: (time: number | null) => void;
  },
): () => void {
  if (
    params.xType !== "time" ||
    !params.viewportRange ||
    !params.onBrush ||
    !params.onZoomAt
  ) {
    const reset = () => params.onKeyboardResetZoom();
    element.addEventListener("dblclick", reset);

    return () => element.removeEventListener("dblclick", reset);
  }

  const unbind = bindTimeCanvasControls({
    chart,
    element,
    bounds: params.viewportRange,
    brushActive: params.brushActive,
    wheelZoom: params.wheelZoom,
    onBrush: params.onBrush,
    onReset: params.onKeyboardResetZoom,
    onZoom: params.onZoomAt,
  });

  const unlink =
    params.sync && params.syncId
      ? bindChartCrosshair(
          chart,
          params.sync,
          params.syncId,
          params.viewportRange,
          params.onPeerPointer,
        )
      : undefined;

  return () => {
    unbind();
    unlink?.();
  };
}

function useChartCanvasControls(
  containerRef: React.RefObject<HTMLDivElement | null>,
  instanceRef: React.RefObject<ReturnType<FullEChartsCore["init"]> | null>,
  ready: boolean,
  props: ChartCanvasProps,
  onPeerPointer?: (time: number | null) => void,
) {
  const { interaction, viewportRange, xType, onKeyboardResetZoom } = props;

  const { brushActive, wheelZoom, onBrush, onZoomAt, sync, syncId } =
    interaction ?? {};

  React.useEffect(() => {
    const chart = instanceRef.current;
    const element = containerRef.current;

    if (!ready || !chart || !element) {
      return;
    }

    return bindCanvasInteractionControls(chart, element, {
      xType,
      viewportRange,
      onKeyboardResetZoom,
      brushActive: brushActive ?? false,
      wheelZoom: wheelZoom ?? false,
      onBrush,
      onZoomAt,
      sync,
      syncId,
      onPeerPointer,
    });
  }, [
    containerRef,
    instanceRef,
    ready,
    xType,
    viewportRange,
    onKeyboardResetZoom,
    brushActive,
    wheelZoom,
    onBrush,
    onZoomAt,
    sync,
    syncId,
    onPeerPointer,
  ]);
}

function getInspectableWindow(props: ChartCanvasProps) {
  const index = props.interaction?.inspectionIndex;
  const range = props.viewportRange;

  if (index && range) {
    return {
      points: index.points,
      start: lowerBoundTimeIndex(index, range.start),
      end: upperBoundTimeIndex(index, range.end) - 1,
    };
  }

  const window = props.categoryWindow;
  const end = props.points.length - 1;

  return {
    points: props.points,
    start: window ? Math.ceil((window.start * end) / 100) : 0,
    end: window ? Math.floor((window.end * end) / 100) : end,
  };
}

function describeInspectedPoint(
  point: NormalizedChartPoint,
  props: ChartCanvasProps,
) {
  const x = formatXValue(point.x, props.xType, props.timeZone, point.bucketEnd);

  const y =
    props.type === "heatmap"
      ? point.rawRow[props.display?.yKey ?? "y"]
      : undefined;

  const label = y === undefined ? x : `${x}, ${y ?? "missing"}`;
  const axes = props.display?.axes;

  const values = props.series
    .filter((series) => !props.hiddenKeys?.has(series.key))
    .map((series) => {
      const formatter =
        axes?.[getChartAxisIndex(axes, series.axis)]?.formatValue ??
        props.formatValue;

      const value = formatTableSeriesCell(point, series, props.type, formatter);

      return `${series.label} ${value === "—" ? "missing" : value}`;
    });

  return [label, ...values].join(". ");
}

function getInspectionKeyOffset(key: string): number | undefined {
  switch (key) {
    case "ArrowUp":
      return -1;
    case "ArrowDown":
      return 1;
    case "Home":
    case "End":
      return 0;
    default:
      return undefined;
  }
}

function resolveInspectedIndex(
  points: readonly NormalizedChartPoint[],
  active: { index: number; point: NormalizedChartPoint } | null,
  timeIndex: SortedTimeIndex<NormalizedChartPoint> | null | undefined,
  viewportRange: ChartRange | null,
): number {
  if (active && points[active.index] === active.point) {
    return active.index;
  }

  const x = active?.point.x ?? null;

  if (timeIndex && isNumberCell(x)) {
    return findNearestTimeIndex(timeIndex, x, viewportRange ?? undefined);
  }

  return points.findIndex((point) => point.x === x);
}

function resolveNextInspectionIndex(
  key: string,
  currentIndex: number,
  start: number,
  end: number,
  offset: number,
): number {
  if (key === "End") {
    return end;
  }

  if (key === "Home" || currentIndex < start) {
    return start;
  }

  return Math.max(start, Math.min(end, currentIndex + offset));
}

function highlightInspectedPoint(
  chart: ReturnType<FullEChartsCore["init"]> | null,
  point: NormalizedChartPoint,
  dataIndex: number,
  setExactPoint?: (point: NormalizedChartPoint | null) => void,
) {
  if (!chart) {
    return;
  }

  if (point.timeMs === null) {
    chart.dispatchAction({
      type: "showTip",
      seriesIndex: 0,
      dataIndex,
    });
  } else if (setExactPoint) {
    displayExactTimePoint(chart, point, { onPointChange: setExactPoint });
  } else {
    focusChartTime(chart, point.timeMs);
  }
}

function commitPointInspection(
  point: NormalizedChartPoint | undefined,
  event: React.KeyboardEvent<HTMLDivElement>,
  props: ChartCanvasProps,
  brushStartRef: React.RefObject<number | null>,
  setAnnouncement: (message: string) => void,
): boolean {
  if (!point) {
    return false;
  }

  if (!event.shiftKey || !isNumberCell(point.x) || !props.display?.brush) {
    props.onPointClick(point.x);

    return true;
  }

  const first = brushStartRef.current;

  if (first === null) {
    brushStartRef.current = point.x;
    setAnnouncement("Range start set. Move to the end and press Shift Enter.");

    return true;
  }

  brushStartRef.current = null;

  if (first !== point.x) {
    props.interaction?.onBrush(normalizeRange({ start: first, end: point.x }));
    setAnnouncement("Time range selected.");
  }

  return true;
}

function useChartPointInspection(
  props: ChartCanvasProps,
  instanceRef: React.RefObject<ReturnType<FullEChartsCore["init"]> | null>,
  setExactPoint?: (point: NormalizedChartPoint | null) => void,
) {
  const [announcement, setAnnouncement] = React.useState("");

  const current = React.useRef<{
    index: number;
    point: NormalizedChartPoint;
  } | null>(null);

  const brushStart = React.useRef<number | null>(null);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      brushStart.current = null;
    }

    if (
      event.key === "Enter" &&
      commitPointInspection(
        current.current?.point,
        event,
        props,
        brushStart,
        setAnnouncement,
      )
    ) {
      event.preventDefault();

      return true;
    }

    const nextOffset = getInspectionKeyOffset(event.key);

    if (nextOffset === undefined) {
      return false;
    }

    const { points, start, end } = getInspectableWindow(props);

    if (start > end) {
      return false;
    }

    const currentIndex = resolveInspectedIndex(
      points,
      current.current,
      props.interaction?.inspectionIndex,
      props.viewportRange,
    );

    const nextIndex = resolveNextInspectionIndex(
      event.key,
      currentIndex,
      start,
      end,
      nextOffset,
    );

    const point = points[nextIndex];

    if (!point) {
      return false;
    }

    event.preventDefault();
    current.current = { index: nextIndex, point };
    setAnnouncement(describeInspectedPoint(point, props));
    highlightInspectedPoint(
      instanceRef.current,
      point,
      nextIndex,
      setExactPoint,
    );

    return true;
  }

  return { announcement, handleKeyDown };
}

interface ChartDataTableProps {
  id: string;
  type: ChartType;
  title: string;
  xKey: string;
  yKey?: string;
  xType: "category" | "time";
  series: readonly ChartSeries[];
  timeZone: string;
  formatValue?: (value: number) => string;
  selection: ChartSelection | null;
  onSelectPoint: (x: string | number) => void;
  localPoints: readonly NormalizedChartPoint[];
  remoteSource?: ChartDataSource;
  remoteRange?: ChartRange;
}

interface RemotePageState {
  resolvedKey: string;
  rows: readonly ChartRow[];
  total: number;
  error: string | null;
}

interface ChartDataTableContentProps {
  type: ChartType;
  title: string;
  xKey: string;
  yKey?: string;
  xType: "category" | "time";
  series: readonly ChartSeries[];
  timeZone: string;
  formatValue?: (value: number) => string;
  selection: ChartSelection | null;
  onSelectPoint: (x: string | number) => void;
  displayPoints: readonly NormalizedChartPoint[];
  error: string | null;
  loading: boolean;
  onRetry: () => void;
}

function useRemoteTablePage(
  remoteSource: ChartDataSource | undefined,
  rangeStartMs: number | undefined,
  rangeEndMs: number | undefined,
  pageIndex: number,
  retryToken: number,
) {
  const requestKey =
    remoteSource && rangeStartMs !== undefined && rangeEndMs !== undefined
      ? `${rangeStartMs}:${rangeEndMs}:${pageIndex}:${retryToken}`
      : "";

  const [state, setState] = React.useState<RemotePageState>({
    resolvedKey: "",
    rows: [],
    total: 0,
    error: null,
  });

  const guardRef = React.useRef(createStaleRequestGuard());

  React.useEffect(() => {
    if (
      !remoteSource ||
      rangeStartMs === undefined ||
      rangeEndMs === undefined
    ) {
      return;
    }

    const guard = guardRef.current;
    const { id, signal } = guard.next();
    const offset = pageIndex * REMOTE_PAGE_SIZE;

    async function fetchPage() {
      try {
        const page = await remoteSource!.loadPage({
          start: rangeStartMs!,
          end: rangeEndMs!,
          offset,
          limit: REMOTE_PAGE_SIZE,
          signal,
        });

        if (!guard.isCurrent(id)) {
          return;
        }

        setState({
          resolvedKey: requestKey,
          rows: page.rows,
          total: page.total,
          error: null,
        });
      } catch (caught) {
        const err =
          caught instanceof Error || caught instanceof DOMException
            ? caught
            : null;

        if (!guard.isCurrent(id) || isAbortError(err)) {
          return;
        }

        setState((previous) => ({
          ...previous,
          resolvedKey: requestKey,
          error: formatRequestError(err, "Failed to load data page."),
        }));
      }
    }

    void fetchPage();

    return () => {
      guard.cancel();
    };
  }, [
    remoteSource,
    rangeStartMs,
    rangeEndMs,
    pageIndex,
    retryToken,
    requestKey,
  ]);

  const loading = Boolean(remoteSource) && state.resolvedKey !== requestKey;

  return { ...state, loading };
}

function resolveRangeCenterValue(
  point: NormalizedChartPoint,
  item: ChartSeries,
  minKey: string,
  maxKey: string,
): number | null {
  if (item.key === minKey || item.key === maxKey) {
    return null;
  }

  return point.values[item.key] ?? null;
}

function formatRangeSeriesCell(
  point: NormalizedChartPoint,
  item: ChartSeries,
  formatValue?: (value: number) => string,
): string {
  const minKey = item.minKey ?? item.key;
  const maxKey = item.maxKey ?? item.key;
  const low = point.values[minKey] ?? null;
  const high = point.values[maxKey] ?? null;

  if (low === null || high === null) {
    return "—";
  }

  const rangeText = `${formatChartValue(Math.min(low, high), formatValue)} – ${formatChartValue(Math.max(low, high), formatValue)}`;
  const center = resolveRangeCenterValue(point, item, minKey, maxKey);

  return center === null
    ? rangeText
    : `${rangeText} (${formatChartValue(center, formatValue)})`;
}

function readCandleMetric(
  parsed: number | undefined,
  raw: ChartRow,
  primaryKey: string,
  fallbackKey?: string,
): number | null {
  if (parsed !== undefined) {
    return parsed;
  }

  const cell =
    fallbackKey === undefined
      ? raw[primaryKey]
      : (raw[primaryKey] ?? raw[fallbackKey]);

  return normalizeMetricValue(cell);
}

function formatCandleSeriesCell(
  point: NormalizedChartPoint,
  item: ChartSeries,
  formatValue?: (value: number) => string,
): string {
  const candle = parseCandleFromPoint(point, item);
  const raw = point.rawRow;

  const open = readCandleMetric(candle?.open, raw, item.openKey ?? "open");
  const high = readCandleMetric(candle?.high, raw, item.highKey ?? "high");
  const low = readCandleMetric(candle?.low, raw, item.lowKey ?? "low");

  const close = readCandleMetric(
    candle?.close,
    raw,
    item.closeKey ?? "close",
    item.key,
  );

  return `Open ${formatChartValue(open, formatValue)}, High ${formatChartValue(high, formatValue)}, Low ${formatChartValue(low, formatValue)}, Close ${formatChartValue(close, formatValue)}`;
}

function formatTableSeriesCell(
  point: NormalizedChartPoint,
  item: ChartSeries,
  type: ChartType,
  formatValue?: (value: number) => string,
): string {
  if (type === "candlestick") {
    return formatCandleSeriesCell(point, item, formatValue);
  }

  const hasRangeBounds = item.minKey !== undefined || item.maxKey !== undefined;

  if (type === "range" && hasRangeBounds) {
    return formatRangeSeriesCell(point, item, formatValue);
  }

  return formatChartValue(point.values[item.key] ?? null, formatValue);
}

function TableBodyRows({
  type,
  points,
  xType,
  yKey,
  timeZone,
  series,
  formatValue,
  selection,
  onSelectPoint,
}: {
  type: ChartType;
  points: readonly NormalizedChartPoint[];
  xType: "category" | "time";
  yKey?: string;
  timeZone: string;
  series: readonly ChartSeries[];
  formatValue?: (value: number) => string;
  selection: ChartSelection | null;
  onSelectPoint: (x: string | number) => void;
}) {
  const rowCounts = new Map<string, number>();

  return (
    <tbody>
      {points.map((point) => {
        const isSelected =
          selection?.type === "point" && selection.x === point.x;

        const xLabel = formatXValue(point.x, xType, timeZone, point.bucketEnd);
        const y = yKey === undefined ? undefined : point.rawRow[yKey];
        const rowIdentity = JSON.stringify([point.x, y]);
        const occurrence = (rowCounts.get(rowIdentity) ?? 0) + 1;
        rowCounts.set(rowIdentity, occurrence);

        return (
          <tr
            key={`${rowIdentity}:${occurrence}`}
            aria-selected={isSelected}
            className={cn(
              "border-b border-border/60 transition-colors hover:bg-muted/50",
              isSelected && "bg-primary/10",
            )}
          >
            <td className="px-3 py-2 font-mono text-xs tabular-nums">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectPoint(point.x)}
                className={cn(
                  "inline-flex min-h-7 w-full items-center rounded px-2 text-left font-medium outline-none transition-colors hover:text-primary focus-visible:ring-ring focus-visible:ring-[2px]",
                  isSelected ? "text-primary" : "text-foreground",
                )}
              >
                {xLabel}
              </button>
            </td>
            {yKey === undefined ? null : (
              <td className="px-3 py-2 text-xs">{y ?? "Missing"}</td>
            )}
            {series.map((item) => (
              <td
                key={item.key}
                className="px-3 py-2 text-right font-mono text-xs tabular-nums text-foreground"
              >
                {formatTableSeriesCell(point, item, type, formatValue)}
              </td>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}

function ChartDataTableHeader({
  isRemote,
  loading,
  totalCount,
  pageIndex,
}: {
  isRemote: boolean;
  loading: boolean;
  totalCount: number;
  pageIndex: number;
}) {
  const rangeStart = totalCount === 0 ? 0 : pageIndex * REMOTE_PAGE_SIZE + 1;
  const rangeEnd = Math.min(totalCount, (pageIndex + 1) * REMOTE_PAGE_SIZE);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
      <p className="text-xs font-medium text-muted-foreground">
        {isRemote
          ? `Raw remote rows (${rangeStart}–${rangeEnd} of ${totalCount})`
          : `Exact data rows (${rangeStart}–${rangeEnd} of ${totalCount})`}
      </p>
      {isRemote && loading ? (
        <output aria-live="polite" className="text-xs text-muted-foreground">
          Loading page…
        </output>
      ) : null}
    </div>
  );
}

function ChartDataTablePagination({
  pageIndex,
  pageCount,
  loading,
  onPrevious,
  onNext,
}: {
  pageIndex: number;
  pageCount: number;
  loading: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
      <span className="text-xs tabular-nums text-muted-foreground">
        Page {pageIndex + 1} of {pageCount}
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={pageIndex === 0 || loading}
          onClick={onPrevious}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={pageIndex + 1 >= pageCount || loading}
          onClick={onNext}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

function ChartDataTableContent(props: ChartDataTableContentProps) {
  if (props.error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-destructive"
      >
        <span>{props.error}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={props.onRetry}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (props.displayPoints.length === 0) {
    return props.loading ? null : (
      <p className="p-4 text-center text-sm text-muted-foreground">
        No data rows available in this range.
      </p>
    );
  }

  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">
          {props.title} data table. Activate any row to select that point on the
          chart.
        </caption>
        <thead className="sticky top-0 bg-muted/80 backdrop-blur-sm">
          <tr className="border-b border-border text-xs font-medium text-muted-foreground">
            <th scope="col" className="px-3 py-2">
              {props.xKey}
            </th>
            {props.yKey === undefined ? null : (
              <th scope="col" className="px-3 py-2">
                {props.yKey}
              </th>
            )}
            {props.series.map((item) => (
              <th key={item.key} scope="col" className="px-3 py-2 text-right">
                {item.label}
              </th>
            ))}
          </tr>
        </thead>
        <TableBodyRows
          type={props.type}
          points={props.displayPoints}
          xType={props.xType}
          yKey={props.yKey}
          timeZone={props.timeZone}
          series={props.series}
          formatValue={props.formatValue}
          selection={props.selection}
          onSelectPoint={props.onSelectPoint}
        />
      </table>
    </div>
  );
}

function useScopedPageIndex(remoteRange: ChartRange | undefined) {
  const scopeKey = `${remoteRange?.start ?? ""}:${remoteRange?.end ?? ""}`;

  const [pagination, setPagination] = React.useState({
    scopeKey,
    pageIndex: 0,
  });

  const pageIndex = pagination.scopeKey === scopeKey ? pagination.pageIndex : 0;

  const setPageIndex = React.useCallback(
    (next: number) => {
      setPagination({ scopeKey, pageIndex: next });
    },
    [scopeKey],
  );

  return { pageIndex, setPageIndex };
}

function ChartDataTable(props: ChartDataTableProps) {
  const { pageIndex: requestedPage, setPageIndex } = useScopedPageIndex(
    props.remoteRange,
  );

  const [retryToken, setRetryToken] = React.useState(0);
  const isRemote = Boolean(props.remoteSource);

  const localLastPage = Math.max(
    0,
    Math.ceil(props.localPoints.length / REMOTE_PAGE_SIZE) - 1,
  );

  const pageIndex = isRemote
    ? requestedPage
    : Math.min(requestedPage, localLastPage);

  const offset = pageIndex * REMOTE_PAGE_SIZE;

  const remoteState = useRemoteTablePage(
    props.remoteSource,
    props.remoteRange?.start,
    props.remoteRange?.end,
    pageIndex,
    retryToken,
  );

  const displayPoints = React.useMemo(
    () =>
      isRemote
        ? normalizeRows(remoteState.rows, props.xKey, "time", props.series)
        : props.localPoints.slice(offset, offset + REMOTE_PAGE_SIZE),
    [
      isRemote,
      offset,
      props.localPoints,
      remoteState.rows,
      props.xKey,
      props.series,
    ],
  );

  const totalCount = isRemote ? remoteState.total : props.localPoints.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / REMOTE_PAGE_SIZE));
  const showPagination = totalCount > REMOTE_PAGE_SIZE;

  return (
    <div
      id={props.id}
      data-slot="chart-data-table"
      className="mt-4 rounded-lg border border-border bg-card"
    >
      <ChartDataTableHeader
        isRemote={isRemote}
        loading={remoteState.loading}
        totalCount={totalCount}
        pageIndex={pageIndex}
      />

      <ChartDataTableContent
        type={props.type}
        title={props.title}
        xKey={props.xKey}
        yKey={props.yKey}
        xType={props.xType}
        series={props.series}
        timeZone={props.timeZone}
        formatValue={props.formatValue}
        selection={props.selection}
        onSelectPoint={props.onSelectPoint}
        displayPoints={displayPoints}
        error={isRemote ? remoteState.error : null}
        loading={remoteState.loading}
        onRetry={() => setRetryToken((count) => count + 1)}
      />

      {showPagination ? (
        <ChartDataTablePagination
          pageIndex={pageIndex}
          pageCount={pageCount}
          loading={remoteState.loading}
          onPrevious={() => setPageIndex(Math.max(0, pageIndex - 1))}
          onNext={() => setPageIndex(Math.min(pageCount - 1, pageIndex + 1))}
        />
      ) : null}
    </div>
  );
}

const chartVariants = cva(
  "rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm",
);

const LEGEND_DASH_PATTERNS = [
  "border-solid",
  "border-dashed",
  "border-dotted",
] as const;

const CHART_PALETTE_TOKENS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

const COLORBLIND_PALETTE = [
  // kira-kit-ignore raw-colors: Opt-in palette stores the fixed Okabe–Ito colors as data.
  "rgb(0, 114, 178)",
  // kira-kit-ignore raw-colors: Opt-in palette stores the fixed Okabe–Ito colors as data.
  "rgb(213, 94, 0)",
  // kira-kit-ignore raw-colors: Opt-in palette stores the fixed Okabe–Ito colors as data.
  "rgb(0, 158, 115)",
  // kira-kit-ignore raw-colors: Opt-in palette stores the fixed Okabe–Ito colors as data.
  "rgb(204, 121, 167)",
  // kira-kit-ignore raw-colors: Opt-in palette stores the fixed Okabe–Ito colors as data.
  "rgb(230, 159, 0)",
  // kira-kit-ignore raw-colors: Opt-in palette stores the fixed Okabe–Ito colors as data.
  "rgb(86, 180, 233)",
] as const;

interface RemoteLoadState {
  resolvedSource?: ChartDataSource;
  resolvedKey: string;
  rows: readonly ChartRow[];
  error: string | null;
}

interface CategoryWindow {
  start: number;
  end: number;
}

interface ChartPlotAreaProps {
  display?: ChartDisplayOptions;
  interaction?: ChartPlotInteraction;
  type: ChartType;
  title: string;
  xType: "category" | "time";
  points: readonly NormalizedChartPoint[];
  series: readonly ChartSeries[];
  timeZone: string;
  formatValue?: (value: number) => string;
  selection: ChartSelection | null;
  viewportRange: ChartRange | null;
  categoryWindow: CategoryWindow | null;
  hiddenKeys: ReadonlySet<string>;
  emphasizedId: string | null;
  allHidden: boolean;
  loading: boolean;
  isBusy: boolean;
  isZoomed: boolean;
  error: string | null;
  onPointClick: (x: string | number) => void;
  onTimeZoomChange: (range: ChartRange) => void;
  onCategoryZoomChange: (window: CategoryWindow) => void;
  onWidthChange: (width: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onPan: (direction: -1 | 1) => void;
  onResetZoom: () => void;
  onClearSelection: () => void;
  onShowAllSeries: () => void;
  onRetry: () => void;
}

function zoomCategoryWindow(
  previous: CategoryWindow,
  factor: number,
): CategoryWindow {
  const span = Math.min(
    100,
    Math.max(10, (previous.end - previous.start) * factor),
  );

  const center = (previous.start + previous.end) / 2;
  const start = Math.max(0, center - span / 2);
  const end = Math.min(100, start + span);

  return { start: Math.max(0, end - span), end };
}

function panCategoryWindow(
  previous: CategoryWindow,
  direction: -1 | 1,
): CategoryWindow {
  const span = previous.end - previous.start;
  const step = Math.max(5, span * 0.25) * direction;
  const nextStart = Math.max(0, Math.min(100 - span, previous.start + step));

  return { start: nextStart, end: nextStart + span };
}

function useRemoteSeriesData(
  source: ChartDataSource | undefined,
  rangeStart: number | undefined,
  rangeEnd: number | undefined,
  resolution: number,
  retryToken: number,
) {
  const requestKey =
    source && rangeStart !== undefined && rangeEnd !== undefined
      ? `${rangeStart}:${rangeEnd}:${resolution}:${retryToken}`
      : "";

  const [state, setState] = React.useState<RemoteLoadState>({
    resolvedKey: "",
    rows: [],
    error: null,
  });

  const guardRef = React.useRef(createStaleRequestGuard());

  React.useEffect(() => {
    if (!source || rangeStart === undefined || rangeEnd === undefined) {
      return;
    }

    const guard = guardRef.current;
    const { id, signal } = guard.next();

    async function loadSeries() {
      try {
        const rows = await source!.load({
          start: rangeStart!,
          end: rangeEnd!,
          resolution,
          signal,
        });

        if (!guard.isCurrent(id)) {
          return;
        }

        setState({
          resolvedSource: source,
          resolvedKey: requestKey,
          rows,
          error: null,
        });
      } catch (caught) {
        const err =
          caught instanceof Error || caught instanceof DOMException
            ? caught
            : null;

        if (!guard.isCurrent(id) || isAbortError(err)) {
          return;
        }

        setState((previous) => ({
          ...previous,
          resolvedSource: source,
          resolvedKey: requestKey,
          error: formatRequestError(err, "Failed to load chart data."),
        }));
      }
    }

    void loadSeries();

    return () => {
      guard.cancel();
    };
  }, [source, rangeStart, rangeEnd, resolution, retryToken, requestKey]);

  const fetching =
    Boolean(source) &&
    (state.resolvedSource !== source || state.resolvedKey !== requestKey);

  return { rows: state.rows, error: state.error, fetching };
}

function useSyncedTimeViewport(
  xType: "category" | "time",
  fullTimeBounds: ChartRange | null,
  props: KiraChartProps,
) {
  const [rawViewport, setRawViewport] = React.useState<ChartRange | null>(null);
  const [followPaused, setFollowPaused] = React.useState(false);
  const [syncId] = React.useState(() => Symbol("chart"));
  const sync = xType === "time" ? props.sync : undefined;
  const follow = xType === "time" ? props.followLatest : undefined;

  const following =
    follow !== undefined && !followPaused && props.viewport === undefined;

  const requested = props.viewport === undefined ? rawViewport : props.viewport;

  const viewportRange = React.useMemo<ChartRange | null>(() => {
    if (!fullTimeBounds) {
      return null;
    }

    if (following && follow !== undefined) {
      return followTimeWindow(fullTimeBounds, follow.windowMs);
    }

    return requested
      ? clampRangeToBounds(requested, fullTimeBounds)
      : fullTimeBounds;
  }, [requested, fullTimeBounds, follow, following]);

  const { onViewportChange, viewport: controlledViewport } = props;

  const commitViewport = React.useCallback(
    (range: ChartRange, fromPeer = false) => {
      if (controlledViewport === undefined) {
        setRawViewport(range);
      }

      setFollowPaused(true);
      onViewportChange?.(range);

      if (!fromPeer) {
        sync?.publish({ type: "viewport", source: syncId, range });
      }
    },
    [controlledViewport, onViewportChange, sync, syncId],
  );

  React.useEffect(
    () =>
      sync?.subscribe((event) => {
        if (
          event.type === "viewport" &&
          event.source !== syncId &&
          fullTimeBounds
        ) {
          commitViewport(clampRangeToBounds(event.range, fullTimeBounds), true);
        }
      }),
    [sync, syncId, fullTimeBounds, commitViewport],
  );

  const resumeFollowing = React.useCallback(() => {
    setFollowPaused(false);
  }, []);

  const pauseFollowing = React.useCallback(() => {
    if (viewportRange) {
      setRawViewport(viewportRange);
    }

    setFollowPaused(true);
  }, [viewportRange]);

  const clearRawViewport = React.useCallback(() => {
    if (controlledViewport === undefined) {
      setRawViewport(null);
    }
  }, [controlledViewport]);

  return {
    viewportRange,
    commitViewport,
    clearRawViewport,
    sync,
    syncId,
    following,
    pauseFollowing,
    resumeFollowing:
      follow !== undefined && controlledViewport === undefined
        ? resumeFollowing
        : undefined,
  };
}

interface ChartViewportActionParams {
  xType: "category" | "time";
  fullTimeBounds: ChartRange | null;
  viewportRange: ChartRange | null;
  commitViewport: (range: ChartRange, fromPeer?: boolean) => void;
  clearRawViewport: () => void;
  setCategoryWindow: React.Dispatch<React.SetStateAction<CategoryWindow>>;
}

function useChartViewportActions({
  xType,
  fullTimeBounds,
  viewportRange,
  commitViewport,
  clearRawViewport,
  setCategoryWindow,
}: ChartViewportActionParams) {
  const applyZoom = React.useCallback(
    (factor: number) => {
      if (xType === "time" && viewportRange && fullTimeBounds) {
        commitViewport(zoomRange(viewportRange, fullTimeBounds, factor));
      } else if (xType === "category") {
        setCategoryWindow((previous) => zoomCategoryWindow(previous, factor));
      }
    },
    [xType, viewportRange, fullTimeBounds, commitViewport, setCategoryWindow],
  );

  const handlePan = React.useCallback(
    (direction: -1 | 1) => {
      if (xType === "time" && viewportRange && fullTimeBounds) {
        commitViewport(panRange(viewportRange, fullTimeBounds, direction));
      } else if (xType === "category") {
        setCategoryWindow((previous) => panCategoryWindow(previous, direction));
      }
    },
    [xType, viewportRange, fullTimeBounds, commitViewport, setCategoryWindow],
  );

  const handleResetZoom = React.useCallback(() => {
    if (xType === "time" && fullTimeBounds) {
      commitViewport(fullTimeBounds);
      clearRawViewport();
    } else {
      setCategoryWindow({ start: 0, end: 100 });
    }
  }, [
    xType,
    fullTimeBounds,
    commitViewport,
    clearRawViewport,
    setCategoryWindow,
  ]);

  const handleTimeZoomChange = React.useCallback(
    (nextRange: ChartRange) => {
      if (fullTimeBounds) {
        commitViewport(clampRangeToBounds(nextRange, fullTimeBounds));
      }
    },
    [fullTimeBounds, commitViewport],
  );

  const handleZoomAt = React.useCallback(
    (anchor: number, factor: number) => {
      if (viewportRange && fullTimeBounds) {
        commitViewport(
          zoomTimeWindowAt(
            viewportRange,
            fullTimeBounds,
            anchor,
            factor,
            MIN_ZOOM_SPAN_MS,
          ),
        );
      }
    },
    [viewportRange, fullTimeBounds, commitViewport],
  );

  return {
    applyZoom,
    handlePan,
    handleResetZoom,
    handleTimeZoomChange,
    handleZoomAt,
  };
}

function useChartViewport(
  xType: "category" | "time",
  fullTimeBounds: ChartRange | null,
  props: KiraChartProps,
) {
  const timeViewport = useSyncedTimeViewport(xType, fullTimeBounds, props);
  const { viewportRange, commitViewport, clearRawViewport } = timeViewport;

  const [categoryWindow, setCategoryWindow] = React.useState<CategoryWindow>({
    start: 0,
    end: 100,
  });

  const isZoomed = React.useMemo(() => {
    if (xType === "time" && viewportRange && fullTimeBounds) {
      return isRangeZoomed(viewportRange, fullTimeBounds);
    }

    return xType === "category"
      ? categoryWindow.start > 0.5 || categoryWindow.end < 99.5
      : false;
  }, [xType, viewportRange, fullTimeBounds, categoryWindow]);

  const { applyZoom, ...actions } = useChartViewportActions({
    xType,
    fullTimeBounds,
    viewportRange,
    commitViewport,
    clearRawViewport,
    setCategoryWindow,
  });

  const handleZoomIn = React.useCallback(() => applyZoom(0.5), [applyZoom]);
  const handleZoomOut = React.useCallback(() => applyZoom(2), [applyZoom]);

  return {
    viewportRange,
    categoryWindow,
    setCategoryWindow,
    isZoomed,
    handleZoomIn,
    handleZoomOut,
    ...actions,
    sync: timeViewport.sync,
    syncId: timeViewport.syncId,
    following: timeViewport.following,
    pauseFollowing: timeViewport.pauseFollowing,
    resumeFollowing: timeViewport.resumeFollowing,
  };
}

const touchControlClass = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";

interface LegendEntry {
  id: string;
  label: string;
  swatchColor: string;
  dashClass: string;
}

function toggleHiddenKey(
  currentHidden: readonly string[],
  id: string,
): readonly string[] {
  if (currentHidden.includes(id)) {
    return currentHidden.filter((item) => item !== id);
  }

  return [...currentHidden, id];
}

function buildLegendEntries(
  type: ChartType,
  series: readonly ChartSeries[],
  points: readonly NormalizedChartPoint[],
  palette: readonly string[] = CHART_PALETTE_TOKENS,
): readonly LegendEntry[] {
  if (type === "pie") {
    const primaryKey = series[0]?.key ?? "";
    const slices = buildPieSliceEntries(points, primaryKey, null);

    return slices.map((slice) => ({
      id: slice.id,
      label: slice.name,
      swatchColor:
        palette[slice.colorIndex % palette.length] ?? "var(--chart-1)",
      dashClass: "border-solid",
    }));
  }

  return series.map((item, index) => ({
    id: item.key,
    label: item.label,
    swatchColor:
      item.color ?? palette[index % palette.length] ?? "var(--chart-1)",
    dashClass:
      LEGEND_DASH_PATTERNS[index % LEGEND_DASH_PATTERNS.length] ??
      "border-solid",
  }));
}

function LegendSwatch({
  type,
  swatchColor,
  dashClass,
  hidden,
}: {
  type: ChartType;
  swatchColor: string;
  dashClass: string;
  hidden: boolean;
}) {
  const hiddenClass = hidden ? "opacity-35" : undefined;

  if (type === "line") {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-block w-4 shrink-0 border-t-2",
          dashClass,
          hiddenClass,
        )}
        style={{ borderColor: swatchColor }}
      />
    );
  }

  if (type === "area") {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-block h-3 w-4 shrink-0 rounded-xs border-t-2",
          hiddenClass,
        )}
        style={{
          borderColor: swatchColor,
          backgroundColor: `color-mix(in oklch, ${swatchColor} 24%, transparent)`,
        }}
      />
    );
  }

  if (type === "range") {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-block h-3 w-4 shrink-0 rounded-xs border-y",
          hiddenClass,
        )}
        style={{
          borderColor: swatchColor,
          backgroundColor: `color-mix(in oklch, ${swatchColor} 22%, transparent)`,
        }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-3 shrink-0",
        type === "pie" ? "rounded-full" : "rounded-xs",
        hiddenClass,
      )}
      style={{ backgroundColor: swatchColor }}
    />
  );
}

function getLegendButtonClass(isVisible: boolean, isEmphasized: boolean) {
  if (!isVisible) {
    return "border-border/60 bg-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground";
  }

  if (isEmphasized) {
    return "border-border bg-muted/80 text-foreground";
  }

  return "border-transparent bg-transparent text-foreground hover:border-border/80 hover:bg-muted/70";
}

function ChartLegendItem({
  entry,
  type,
  isVisible,
  isEmphasized,
  onToggle,
  onHoverChange,
  onFocusChange,
}: {
  entry: LegendEntry;
  type: ChartType;
  isVisible: boolean;
  isEmphasized: boolean;
  onToggle: (id: string) => void;
  onHoverChange: (id: string | null) => void;
  onFocusChange: (id: string | null) => void;
}) {
  return (
    <li className="max-w-full">
      <Button
        type="button"
        variant="ghost"
        size="xs"
        data-slot="chart-legend-item"
        data-series-id={entry.id}
        data-state={isVisible ? "visible" : "hidden"}
        aria-pressed={isVisible}
        className={cn(
          touchControlClass,
          "max-w-full gap-2 rounded-md border px-2 font-normal",
          getLegendButtonClass(isVisible, isEmphasized),
        )}
        onClick={() => onToggle(entry.id)}
        onMouseEnter={() => onHoverChange(entry.id)}
        onMouseLeave={() => onHoverChange(null)}
        onFocus={() => onFocusChange(entry.id)}
        onBlur={() => onFocusChange(null)}
      >
        <LegendSwatch
          type={type}
          swatchColor={entry.swatchColor}
          dashClass={entry.dashClass}
          hidden={!isVisible}
        />
        <span
          className={cn(
            "truncate",
            isVisible ? undefined : "line-through opacity-70",
          )}
        >
          {entry.label}
        </span>
      </Button>
    </li>
  );
}

function ChartLegend({
  entries,
  type,
  hiddenKeys,
  emphasizedId,
  hasHidden,
  onToggle,
  onHoverChange,
  onFocusChange,
  onShowAll,
}: {
  entries: readonly LegendEntry[];
  type: ChartType;
  hiddenKeys: ReadonlySet<string>;
  emphasizedId: string | null;
  hasHidden: boolean;
  onToggle: (id: string) => void;
  onHoverChange: (id: string | null) => void;
  onFocusChange: (id: string | null) => void;
  onShowAll: () => void;
}) {
  if (entries.length === 0) {
    return null;
  }

  return (
    <ul
      data-slot="chart-legend"
      aria-label={type === "pie" ? "Chart slice legend" : "Chart series legend"}
      className="mt-3 flex flex-wrap items-center gap-2 text-xs"
    >
      {entries.map((entry) => {
        const isVisible = !hiddenKeys.has(entry.id);
        const isEmphasized = isVisible && emphasizedId === entry.id;

        return (
          <ChartLegendItem
            key={entry.id}
            entry={entry}
            type={type}
            isVisible={isVisible}
            isEmphasized={isEmphasized}
            onToggle={onToggle}
            onHoverChange={onHoverChange}
            onFocusChange={onFocusChange}
          />
        );
      })}
      {hasHidden ? (
        <li>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            data-slot="chart-legend-reset"
            className={cn(
              touchControlClass,
              "px-2 text-muted-foreground hover:text-foreground",
            )}
            onClick={onShowAll}
          >
            Show all
          </Button>
        </li>
      ) : null}
    </ul>
  );
}

function ChartZoomControls({
  isZoomed,
  onZoomIn,
  onZoomOut,
  onPanLeft,
  onPanRight,
  onResetZoom,
}: {
  isZoomed: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onPanLeft: () => void;
  onPanRight: () => void;
  onResetZoom: () => void;
}) {
  return (
    <fieldset
      aria-label="Chart zoom and pan controls"
      className="inline-flex min-w-0 flex-wrap items-center gap-1 border-0 p-0"
    >
      <Button
        type="button"
        variant="outline"
        size="icon-xs"
        className={touchControlClass}
        aria-label="Pan left"
        disabled={!isZoomed}
        onClick={onPanLeft}
      >
        <IconChevronLeft aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon-xs"
        className={touchControlClass}
        aria-label="Zoom out"
        disabled={!isZoomed}
        onClick={onZoomOut}
      >
        <IconZoomOut aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon-xs"
        className={touchControlClass}
        aria-label="Zoom in"
        onClick={onZoomIn}
      >
        <IconZoomIn aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon-xs"
        className={touchControlClass}
        aria-label="Pan right"
        disabled={!isZoomed}
        onClick={onPanRight}
      >
        <IconChevronRight aria-hidden="true" />
      </Button>
      {isZoomed ? (
        <Button
          type="button"
          variant="outline"
          size="xs"
          className={touchControlClass}
          onClick={onResetZoom}
        >
          <IconZoomReset aria-hidden="true" />
          Reset
        </Button>
      ) : null}
    </fieldset>
  );
}

function formatSelectionLabel(
  selection: ChartSelection | null,
  xType: "category" | "time",
  timeZone: string,
): string | null {
  if (!selection) {
    return null;
  }

  if (selection.type === "point") {
    return `Selected: ${formatXValue(selection.x, xType, timeZone)}`;
  }

  return `Selected range: ${formatTimeTooltip(selection.start, timeZone)} – ${formatTimeTooltip(selection.end, timeZone)}`;
}

function ChartSelectionBar({
  selection,
  xType,
  timeZone,
  canSelectVisibleRange,
  onSelectRange,
  onClearSelection,
  onZoomToSelection,
}: {
  selection: ChartSelection | null;
  xType: "category" | "time";
  timeZone: string;
  canSelectVisibleRange: boolean;
  onSelectRange: () => void;
  onClearSelection: () => void;
  onZoomToSelection?: () => void;
}) {
  if (!selection && !canSelectVisibleRange) {
    return null;
  }

  const selectionLabel = formatSelectionLabel(selection, xType, timeZone);

  return (
    <div
      data-slot="chart-selection-bar"
      className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-1.5 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
        {selectionLabel ? (
          <span className="font-mono tabular-nums text-foreground">
            {selectionLabel}
          </span>
        ) : (
          <span>Zoomed window active</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onZoomToSelection ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className={touchControlClass}
            onClick={onZoomToSelection}
          >
            Zoom to selection
          </Button>
        ) : null}
        {canSelectVisibleRange ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onSelectRange}
          >
            Select visible range
          </Button>
        ) : null}
        {selection ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onClearSelection}
          >
            <IconX aria-hidden="true" />
            Clear selection
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function ChartPlotError({
  error,
  onRetry,
}: {
  error: string;
  onRetry: () => void;
}) {
  return (
    <div
      data-slot="chart-error"
      role="alert"
      className="flex h-80 w-full flex-col items-center justify-center gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-6 text-center"
    >
      <p className="text-sm font-medium text-destructive">{error}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        <IconRefresh aria-hidden="true" />
        Retry
      </Button>
    </div>
  );
}

function ChartPlotEmpty({
  isZoomed,
  onResetZoom,
}: {
  isZoomed: boolean;
  onResetZoom: () => void;
}) {
  return (
    <div
      data-slot="chart-empty"
      className="flex h-80 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border p-6 text-center"
    >
      <p className="text-sm font-medium text-foreground">No data to display</p>
      <p className="text-xs text-muted-foreground">
        {isZoomed
          ? "No points fall within the current zoomed range."
          : "Provide chart rows or select a time window with data."}
      </p>
      {isZoomed ? (
        <Button type="button" variant="outline" size="xs" onClick={onResetZoom}>
          <IconZoomReset aria-hidden="true" />
          Reset zoom
        </Button>
      ) : null}
    </div>
  );
}

function ChartPlotAllHidden({
  type,
  onShowAll,
}: {
  type: ChartType;
  onShowAll: () => void;
}) {
  const noun = type === "pie" ? "slices" : "series";

  return (
    <div
      data-slot="chart-all-hidden"
      className="flex h-80 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border p-6 text-center"
    >
      <p className="text-sm font-medium text-foreground">All {noun} hidden</p>
      <p className="text-xs text-muted-foreground">
        Select a legend item above or restore all to view the chart.
      </p>
      <Button
        type="button"
        variant="outline"
        size="xs"
        className={touchControlClass}
        onClick={onShowAll}
      >
        Show all {noun}
      </Button>
    </div>
  );
}

function ChartPlotArea(props: ChartPlotAreaProps) {
  if (props.loading || (props.points.length === 0 && props.isBusy)) {
    return <ChartPlotSkeleton type={props.type} />;
  }

  if (props.points.length === 0) {
    if (props.error) {
      return <ChartPlotError error={props.error} onRetry={props.onRetry} />;
    }

    return (
      <ChartPlotEmpty
        isZoomed={props.isZoomed}
        onResetZoom={props.onResetZoom}
      />
    );
  }

  if (props.allHidden) {
    return (
      <ChartPlotAllHidden type={props.type} onShowAll={props.onShowAllSeries} />
    );
  }

  return (
    <>
      <ChartCanvas
        display={props.display}
        interaction={props.interaction}
        type={props.type}
        title={props.title}
        xType={props.xType}
        points={props.points}
        series={props.series}
        timeZone={props.timeZone}
        formatValue={props.formatValue}
        selection={props.selection}
        viewportRange={props.viewportRange}
        categoryWindow={props.categoryWindow}
        hiddenKeys={props.hiddenKeys}
        emphasizedId={props.emphasizedId}
        onPointClick={props.onPointClick}
        onTimeZoomChange={props.onTimeZoomChange}
        onCategoryZoomChange={props.onCategoryZoomChange}
        onWidthChange={props.onWidthChange}
        onKeyboardZoomIn={props.onZoomIn}
        onKeyboardZoomOut={props.onZoomOut}
        onKeyboardPan={props.onPan}
        onKeyboardResetZoom={props.onResetZoom}
        onKeyboardClearSelection={props.onClearSelection}
      />
      {props.isBusy ? (
        <output
          aria-live="polite"
          className="pointer-events-none absolute top-2 right-2 inline-flex items-center gap-2 rounded-full border border-border/80 bg-popover/90 px-3 py-1 text-xs font-medium text-popover-foreground shadow-xs"
        >
          <span
            aria-hidden="true"
            className="size-2 rounded-full bg-primary motion-safe:animate-pulse"
          />
          Updating…
        </output>
      ) : null}
      {props.error ? (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <span>{props.error}</span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={props.onRetry}
          >
            Retry
          </Button>
        </div>
      ) : null}
    </>
  );
}

function useChartSelectionState(
  controlledSelection: ChartSelection | null | undefined,
  onSelectionChange: ((selection: ChartSelection | null) => void) | undefined,
) {
  const isControlled = controlledSelection !== undefined;

  const [internalSelection, setInternalSelection] =
    React.useState<ChartSelection | null>(null);

  const activeSelection = normalizeSelection(
    isControlled ? controlledSelection : internalSelection,
  );

  const commitSelection = React.useCallback(
    (next: ChartSelection | null) => {
      const normalized = normalizeSelection(next);

      if (!isControlled) {
        setInternalSelection(normalized);
      }

      if (!areSelectionsEqual(activeSelection, normalized)) {
        onSelectionChange?.(normalized);
      }
    },
    [isControlled, activeSelection, onSelectionChange],
  );

  return { activeSelection, commitSelection };
}

function useSelectionValiditySync({
  activeSelection,
  remoteSource,
  fullTimeBounds,
  localPoints,
  xType,
  loading,
  commitSelection,
}: {
  activeSelection: ChartSelection | null;
  remoteSource: ChartDataSource | undefined;
  fullTimeBounds: ChartRange | null;
  localPoints: readonly NormalizedChartPoint[];
  xType: "category" | "time";
  loading: boolean;
  commitSelection: (next: ChartSelection | null) => void;
}) {
  React.useEffect(() => {
    if (activeSelection === null) {
      return;
    }

    if (remoteSource && fullTimeBounds) {
      if (!isSelectionValidForRemoteRange(activeSelection, fullTimeBounds)) {
        commitSelection(null);
      }

      return;
    }

    if (
      !remoteSource &&
      !loading &&
      !isSelectionValidForLocalPoints(activeSelection, localPoints, xType)
    ) {
      commitSelection(null);
    }
  }, [
    activeSelection,
    remoteSource,
    fullTimeBounds,
    localPoints,
    xType,
    loading,
    commitSelection,
  ]);
}

function resolveChartInput(props: KiraChartProps) {
  const isRemote = "source" in props && props.source !== undefined;
  const remoteSource = isRemote ? props.source : undefined;
  const localData = isRemote ? undefined : props.data;

  const xType: "category" | "time" = isRemote
    ? "time"
    : (props.xType ?? "category");

  return { remoteSource, localData, xType };
}

function useChartSelectionHandlers(
  activeSelection: ChartSelection | null,
  viewportRange: ChartRange | null,
  commitSelection: (next: ChartSelection | null) => void,
) {
  const handlePointClick = React.useCallback(
    (x: string | number) => {
      const next =
        activeSelection?.type === "point" && activeSelection.x === x
          ? null
          : { type: "point" as const, x };

      commitSelection(next);
    },
    [activeSelection, commitSelection],
  );

  const handleSelectVisibleRange = React.useCallback(() => {
    if (!viewportRange) {
      return;
    }

    commitSelection({
      type: "range",
      start: viewportRange.start,
      end: viewportRange.end,
    });
  }, [viewportRange, commitSelection]);

  const handleClearSelection = React.useCallback(() => {
    commitSelection(null);
  }, [commitSelection]);

  return { handlePointClick, handleSelectVisibleRange, handleClearSelection };
}

function canChartZoom(
  type: ChartType,
  xType: "category" | "time",
  fullTimeBounds: ChartRange | null,
  pointCount: number,
): boolean {
  if (type === "pie" || type === "heatmap" || type === "radar") {
    return false;
  }

  return xType === "time" ? fullTimeBounds !== null : pointCount > 2;
}

function useChartLegendState(
  props: KiraChartProps,
  points: readonly NormalizedChartPoint[],
) {
  const {
    type,
    series,
    hiddenSeries: controlledHiddenSeries,
    defaultHiddenSeries,
    onHiddenSeriesChange,
    palette,
  } = props;

  const isControlled = controlledHiddenSeries !== undefined;

  const [internalHidden, setInternalHidden] = React.useState<readonly string[]>(
    () => defaultHiddenSeries ?? [],
  );

  const [hoveredId, setHoveredId] = React.useState<string | null>(null);
  const [focusedId, setFocusedId] = React.useState<string | null>(null);

  const activeHiddenList = isControlled
    ? controlledHiddenSeries
    : internalHidden;

  const hiddenKeys = React.useMemo(
    () => new Set<string>(activeHiddenList),
    [activeHiddenList],
  );

  const entries = React.useMemo(
    () =>
      buildLegendEntries(
        type,
        series,
        points,
        palette === "colorblind" ? COLORBLIND_PALETTE : undefined,
      ),
    [type, series, points, palette],
  );

  let visibleCount = 0;

  for (const entry of entries) {
    if (!hiddenKeys.has(entry.id)) {
      visibleCount += 1;
    }
  }

  const allHidden = entries.length > 0 && visibleCount === 0;
  const hasHidden = entries.length > 0 && visibleCount < entries.length;
  const rawEmphasizedId = hoveredId ?? focusedId;

  const emphasizedId =
    rawEmphasizedId !== null && !hiddenKeys.has(rawEmphasizedId)
      ? rawEmphasizedId
      : null;

  const handleToggle = React.useCallback(
    (id: string) => {
      const next = toggleHiddenKey(activeHiddenList, id);

      if (!isControlled) {
        setInternalHidden(next);
      }

      onHiddenSeriesChange?.(next);
    },
    [activeHiddenList, isControlled, onHiddenSeriesChange],
  );

  const handleShowAll = React.useCallback(() => {
    if (activeHiddenList.length === 0) {
      return;
    }

    if (!isControlled) {
      setInternalHidden([]);
    }

    onHiddenSeriesChange?.([]);
  }, [activeHiddenList.length, isControlled, onHiddenSeriesChange]);

  return {
    entries,
    hiddenKeys,
    emphasizedId,
    allHidden,
    hasHidden,
    handleToggle,
    handleShowAll,
    setHoveredId,
    setFocusedId,
  };
}

function useChartViewportData(props: KiraChartProps) {
  const { remoteSource, localData, xType } = resolveChartInput(props);
  const [retryToken, setRetryToken] = React.useState(0);
  const [containerWidth, setContainerWidth] = React.useState(480);

  const local = useLocalChartPoints(localData, xType, props);

  const fullTimeBounds = React.useMemo(
    () =>
      remoteSource
        ? normalizeRange(remoteSource.range)
        : (local.index?.bounds ?? null),
    [remoteSource, local.index],
  );

  const viewport = useChartViewport(xType, fullTimeBounds, props);

  const remoteState = useRemoteSeriesData(
    remoteSource,
    viewport.viewportRange?.start,
    viewport.viewportRange?.end,
    computeRemoteResolution(containerWidth),
    retryToken,
  );

  const remoteIndex = React.useMemo(
    () =>
      remoteSource
        ? createSortedTimeIndex(
            normalizeRows(remoteState.rows, props.xKey, "time", props.series),
          )
        : null,
    [remoteSource, remoteState.rows, props.xKey, props.series],
  );

  const localProjection = useLocalChartProjection(
    local,
    props,
    viewport.viewportRange,
    containerWidth,
  );

  const plottedPoints = remoteIndex?.points ?? localProjection;

  const handleWidthChange = React.useCallback((width: number) => {
    setContainerWidth((previous) =>
      Math.abs(previous - width) >= 24 ? width : previous,
    );
  }, []);

  const retry = React.useCallback(() => setRetryToken((c) => c + 1), []);

  return {
    remoteSource,
    xType,
    localPoints: local.points,
    inspectionIndex: remoteIndex ?? local.index,
    fullTimeBounds,
    viewport,
    remoteState,
    plottedPoints,
    handleWidthChange,
    retry,
  };
}

function useLocalChartPoints(
  rows: readonly ChartRow[] | undefined,
  xType: "category" | "time",
  props: KiraChartProps,
) {
  const { xKey, series, followLatest } = props;
  const maxPoints = followLatest?.maxPoints;

  const cache = React.useMemo(
    () => ({
      xKey,
      xType,
      series,
      points: new WeakMap<ChartRow, NormalizedChartPoint>(),
    }),
    [xKey, xType, series],
  );

  return React.useMemo(() => {
    const raw = normalizeRows(
      rows ?? [],
      cache.xKey,
      cache.xType,
      cache.series,
      cache.points,
    );

    if (xType !== "time") {
      return { points: raw, index: null };
    }

    const sorted = createSortedTimeIndex(raw);

    const limit =
      maxPoints !== undefined && Number.isFinite(maxPoints)
        ? Math.max(1, Math.floor(maxPoints))
        : sorted.points.length;

    const index =
      sorted.points.length > limit
        ? createSortedTimeIndex(sorted.points.slice(-limit))
        : sorted;

    return { points: sorted.points.length > limit ? index.points : raw, index };
  }, [rows, cache, xType, maxPoints]);
}

function useLocalChartProjection(
  local: ReturnType<typeof useLocalChartPoints>,
  props: KiraChartProps,
  viewport: ChartRange | null,
  width: number,
) {
  const { maxGapMs, series, type } = props;

  return React.useMemo(() => {
    if (!local.index) {
      return local.points;
    }

    if (type !== "line" && type !== "area" && type !== "range") {
      return local.index.points;
    }

    return projectTimeSeries(local.index, {
      viewport,
      widthPx: width,
      metricKeys: collectMetricKeys(series),
      maxGapMs,
    }).points;
  }, [local, maxGapMs, series, type, viewport, width]);
}

function useKiraChartController(props: KiraChartProps) {
  const loading = props.loading ?? false;
  const dataState = useChartViewportData(props);

  const { activeSelection, commitSelection } = useChartSelectionState(
    props.selection,
    props.onSelectionChange,
  );

  useSelectionValiditySync({
    activeSelection,
    remoteSource: dataState.remoteSource,
    fullTimeBounds: dataState.fullTimeBounds,
    localPoints: dataState.localPoints,
    xType: dataState.xType,
    loading,
    commitSelection,
  });

  const selectionHandlers = useChartSelectionHandlers(
    activeSelection,
    dataState.viewport.viewportRange,
    commitSelection,
  );

  const legend = useChartLegendState(props, dataState.plottedPoints);

  const remoteTableRange =
    dataState.viewport.viewportRange ?? dataState.fullTimeBounds ?? undefined;

  const canZoom = canChartZoom(
    props.type,
    dataState.xType,
    dataState.fullTimeBounds,
    dataState.plottedPoints.length,
  );

  const canSelectVisibleRange =
    dataState.viewport.isZoomed &&
    dataState.xType === "time" &&
    dataState.viewport.viewportRange !== null;

  return {
    remoteSource: dataState.remoteSource,
    xType: dataState.xType,
    localPoints: dataState.localPoints,
    viewport: dataState.viewport,
    plottedPoints: dataState.plottedPoints,
    inspectionIndex: dataState.inspectionIndex,
    activeSelection,
    commitSelection,
    isBusy: loading || dataState.remoteState.fetching,
    loading,
    error: dataState.remoteState.error,
    remoteTableRange,
    canZoom,
    canSelectVisibleRange,
    categoryWindow:
      dataState.xType === "category" ? dataState.viewport.categoryWindow : null,
    legend,
    ...selectionHandlers,
    handleWidthChange: dataState.handleWidthChange,
    retry: dataState.retry,
  };
}

function ChartHeader({
  title,
  description,
  canZoom,
  isZoomed,
  showTable,
  tableId,
  onZoomIn,
  onZoomOut,
  onPanLeft,
  onPanRight,
  onResetZoom,
  onToggleTable,
}: {
  title: string;
  description?: string;
  canZoom: boolean;
  isZoomed: boolean;
  showTable: boolean;
  tableId: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onPanLeft: () => void;
  onPanRight: () => void;
  onResetZoom: () => void;
  onToggleTable: () => void;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <h3 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>

      <div
        data-slot="chart-toolbar"
        className="flex flex-wrap items-center gap-2"
      >
        {canZoom ? (
          <ChartZoomControls
            isZoomed={isZoomed}
            onZoomIn={onZoomIn}
            onZoomOut={onZoomOut}
            onPanLeft={onPanLeft}
            onPanRight={onPanRight}
            onResetZoom={onResetZoom}
          />
        ) : null}
        <Button
          type="button"
          variant={showTable ? "secondary" : "outline"}
          size="xs"
          aria-expanded={showTable}
          className={touchControlClass}
          aria-controls={tableId}
          onClick={onToggleTable}
        >
          <IconTable aria-hidden="true" />
          {showTable ? "Hide data" : "View data"}
        </Button>
      </div>
    </div>
  );
}

function ChartHeaderSection({
  props,
  controller,
  showTable,
  tableId,
  onToggleTable,
}: {
  props: KiraChartProps;
  controller: ReturnType<typeof useKiraChartController>;
  showTable: boolean;
  tableId: string;
  onToggleTable: () => void;
}) {
  const { handlePan } = controller.viewport;
  const onPanLeft = React.useCallback(() => handlePan(-1), [handlePan]);
  const onPanRight = React.useCallback(() => handlePan(1), [handlePan]);

  return (
    <>
      <ChartHeader
        title={props.title}
        description={props.description}
        canZoom={controller.canZoom}
        isZoomed={controller.viewport.isZoomed}
        showTable={showTable}
        tableId={tableId}
        onZoomIn={controller.viewport.handleZoomIn}
        onZoomOut={controller.viewport.handleZoomOut}
        onPanLeft={onPanLeft}
        onPanRight={onPanRight}
        onResetZoom={controller.viewport.handleResetZoom}
        onToggleTable={onToggleTable}
      />
      <ChartLegend
        entries={controller.legend.entries}
        type={props.type}
        hiddenKeys={controller.legend.hiddenKeys}
        emphasizedId={controller.legend.emphasizedId}
        hasHidden={controller.legend.hasHidden}
        onToggle={controller.legend.handleToggle}
        onHoverChange={controller.legend.setHoveredId}
        onFocusChange={controller.legend.setFocusedId}
        onShowAll={controller.legend.handleShowAll}
      />
    </>
  );
}

function useChartDisplayOptions(props: KiraChartProps, canBrush: boolean) {
  const {
    annotations,
    axes,
    layout,
    xKey,
    yKey,
    radarIndicators,
    heatmapVisualMap,
    palette,
  } = props;

  return React.useMemo(
    () => ({
      annotations,
      axes,
      layout,
      brush: canBrush,
      xKey,
      yKey,
      radarIndicators,
      heatmapVisualMap,
      palette,
    }),
    [
      annotations,
      axes,
      layout,
      canBrush,
      xKey,
      yKey,
      radarIndicators,
      heatmapVisualMap,
      palette,
    ],
  );
}

function ChartPlotToolbar({
  canBrush,
  brushActive,
  onToggleBrush,
  following,
  pauseFollowing,
  resumeFollowing,
  annotations,
}: {
  canBrush: boolean;
  brushActive: boolean;
  onToggleBrush: () => void;
  following: boolean;
  pauseFollowing: () => void;
  resumeFollowing?: () => void;
  annotations?: readonly ChartAnnotation[];
}) {
  return (
    <>
      {canBrush || resumeFollowing ? (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {canBrush ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              className={touchControlClass}
              aria-pressed={brushActive}
              onClick={onToggleBrush}
            >
              Brush range
            </Button>
          ) : null}
          {resumeFollowing ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              className={touchControlClass}
              aria-pressed={following}
              onClick={following ? pauseFollowing : resumeFollowing}
            >
              Follow latest
            </Button>
          ) : null}
        </div>
      ) : null}
      {annotations?.length ? (
        <p className="sr-only">
          Annotations. {annotations.map((item) => item.label).join(". ")}
        </p>
      ) : null}
    </>
  );
}

function ChartPlotSection({
  props,
  controller,
  timeZone,
}: {
  props: KiraChartProps;
  controller: ReturnType<typeof useKiraChartController>;
  timeZone: string;
}) {
  const [brushActive, setBrushActive] = React.useState(false);
  const { viewport, commitSelection } = controller;

  const canBrush =
    props.brush === true && controller.xType === "time" && controller.canZoom;

  const display = useChartDisplayOptions(props, canBrush);

  const onBrush = React.useCallback(
    (range: ChartRange) => {
      commitSelection({ type: "range", ...range });
      setBrushActive(false);
    },
    [commitSelection],
  );

  const onToggleBrush = React.useCallback(() => {
    setBrushActive((active) => !active);
  }, []);

  return (
    <div className="mt-4">
      <ChartPlotToolbar
        canBrush={canBrush}
        brushActive={brushActive}
        onToggleBrush={onToggleBrush}
        following={viewport.following}
        pauseFollowing={viewport.pauseFollowing}
        resumeFollowing={viewport.resumeFollowing}
        annotations={props.annotations}
      />
      <div className="relative min-h-80">
        <ChartPlotArea
          display={display}
          interaction={{
            brushActive,
            wheelZoom: props.wheelZoom ?? false,
            inspectionIndex: controller.inspectionIndex,
            sync: viewport.sync,
            syncId: viewport.syncId,
            onBrush,
            onZoomAt: viewport.handleZoomAt,
          }}
          type={props.type}
          title={props.title}
          xType={controller.xType}
          points={controller.plottedPoints}
          series={props.series}
          timeZone={timeZone}
          formatValue={props.formatValue}
          selection={controller.activeSelection}
          viewportRange={viewport.viewportRange}
          categoryWindow={controller.categoryWindow}
          hiddenKeys={controller.legend.hiddenKeys}
          emphasizedId={controller.legend.emphasizedId}
          allHidden={controller.legend.allHidden}
          loading={controller.loading}
          isBusy={controller.isBusy}
          isZoomed={viewport.isZoomed}
          error={controller.error}
          onPointClick={controller.handlePointClick}
          onTimeZoomChange={viewport.handleTimeZoomChange}
          onCategoryZoomChange={viewport.setCategoryWindow}
          onWidthChange={controller.handleWidthChange}
          onZoomIn={viewport.handleZoomIn}
          onZoomOut={viewport.handleZoomOut}
          onPan={viewport.handlePan}
          onResetZoom={viewport.handleResetZoom}
          onClearSelection={controller.handleClearSelection}
          onShowAllSeries={controller.legend.handleShowAll}
          onRetry={controller.retry}
        />
      </div>
    </div>
  );
}

export function KiraChart(props: KiraChartProps) {
  const timeZone = props.timeZone ?? DEFAULT_TIME_ZONE;
  const tableId = React.useId();
  const [showTable, setShowTable] = React.useState(false);
  const controller = useKiraChartController(props);

  const handleToggleTable = React.useCallback(() => {
    setShowTable((previous) => !previous);
  }, []);

  return (
    <section
      data-slot="chart"
      aria-busy={controller.isBusy}
      className={cn(chartVariants(), props.className)}
    >
      <ChartHeaderSection
        props={props}
        controller={controller}
        showTable={showTable}
        tableId={tableId}
        onToggleTable={handleToggleTable}
      />

      <ChartSelectionBar
        selection={controller.activeSelection}
        xType={controller.xType}
        timeZone={timeZone}
        canSelectVisibleRange={controller.canSelectVisibleRange}
        onSelectRange={controller.handleSelectVisibleRange}
        onClearSelection={controller.handleClearSelection}
        onZoomToSelection={
          controller.activeSelection?.type === "range"
            ? () => {
                const range = controller.activeSelection;

                if (range?.type === "range") {
                  controller.viewport.handleTimeZoomChange(range);
                }
              }
            : undefined
        }
      />

      <ChartPlotSection
        props={props}
        controller={controller}
        timeZone={timeZone}
      />

      {showTable ? (
        <ChartDataTable
          id={tableId}
          type={props.type}
          title={props.title}
          xKey={props.xKey}
          yKey={props.type === "heatmap" ? (props.yKey ?? "y") : undefined}
          xType={controller.xType}
          series={props.series}
          timeZone={timeZone}
          formatValue={props.formatValue}
          selection={controller.activeSelection}
          onSelectPoint={controller.handlePointClick}
          localPoints={controller.localPoints}
          remoteSource={controller.remoteSource}
          remoteRange={controller.remoteTableRange}
        />
      ) : null}
    </section>
  );
}

/** @internal Pure helpers exposed for unit testing without widening the public UI API. */
const chartInternals = {
  EXTRA_CHART_ECHARTS_MODULES,
  MAX_REMOTE_RESOLUTION,
  buildAnnotationMarkers,
  buildExtraChartOption,
  createSortedTimeIndex,
  escapeExtraTooltipHtml,
  findNearestTimeIndex,
  findNearestTimePoint,
  insertTimeGapSentinels,
  isChartGapPoint,
  isExtraChartType,
  lowerBoundTimeIndex,
  normalizeStackValues,
  parseCandleFromPoint,
  parseNumericCell,
  projectTimeSeries,
  resolveDragRange,
  upperBoundTimeIndex,
  zoomTimeWindowAt,
  MIN_REMOTE_RESOLUTION,
  buildKiraChartOption,
  buildLegendEmphasisAction,
  buildPieSliceEntries,
  clampRangeToBounds,
  computeRemoteResolution,
  createStaleRequestGuard,
  escapeHtml,
  formatChartValue,
  formatPieTooltipHtml,
  formatTimeLabel,
  formatTimeTooltip,
  formatTooltipHtml,
  isRangeZoomed,
  isSelectionValidForLocalPoints,
  isSelectionValidForRemoteRange,
  normalizeMetricValue,
  normalizeRange,
  normalizeRows,
  normalizeSelection,
  normalizeTimeValue,
  panRange,
  resolveChartTheme,
  toZRenderColor,
  toggleHiddenKey,
  zoomRange,
} as const;

export { ChartSparkline, chartInternals, chartVariants };
