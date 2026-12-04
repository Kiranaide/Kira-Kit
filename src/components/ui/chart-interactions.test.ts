import { expect, test } from "bun:test";
import { chartInternals, createChartSync, type ChartSyncEvent } from "./chart";

const {
  buildAnnotationMarkers,
  normalizeStackValues,
  resolveDragRange,
  zoomTimeWindowAt,
} = chartInternals;

test("builds threshold, marker, and region annotations from valid time coordinates", () => {
  expect(
    buildAnnotationMarkers(
      [
        { type: "threshold", label: "Limit", value: 0 },
        { type: "event", label: "Deploy", x: 20 },
        { type: "event", label: "Peak", x: 30, y: 60 },
        { type: "region", label: "Maintenance", start: 60, end: 40 },
        { type: "event", label: "Invalid", x: "Monday" },
      ],
      "time",
    ),
  ).toEqual({
    lines: [
      { name: "Limit", yAxis: 0 },
      { name: "Deploy", xAxis: 20 },
    ],
    points: [{ name: "Peak", coord: [30, 60] }],
    regions: [[{ name: "Maintenance", xAxis: 40 }, { xAxis: 60 }]],
    labels: ["Limit", "Deploy", "Peak", "Maintenance"],
  });
});

test("anchors zoom at the pointer and clamps drag selection to the viewport", () => {
  const bounds = { start: 0, end: 100 };
  expect(zoomTimeWindowAt(bounds, bounds, 80, 0.5, 1)).toEqual({
    start: 40,
    end: 90,
  });
  expect(zoomTimeWindowAt({ start: 40, end: 90 }, bounds, 80, 3, 1)).toEqual(
    bounds,
  );
  expect(resolveDragRange(75, -20, bounds)).toEqual({ start: 0, end: 75 });
  expect(resolveDragRange(15, 15, bounds)).toBeNull();
});

test("shares viewport changes once and ignores crosshair clears from another chart", () => {
  const sync = createChartSync();
  const first = Symbol("first");
  const second = Symbol("second");
  const events: ChartSyncEvent[] = [];
  const unsubscribe = sync.subscribe((event) => events.push(event));
  const range = { start: 1, end: 20 };
  sync.publish({ type: "viewport", source: first, range });
  sync.publish({ type: "viewport", source: second, range });
  sync.publish({ type: "crosshair", source: first, x: 10 });
  sync.publish({ type: "crosshair", source: second, x: 12 });
  sync.publish({ type: "crosshair", source: first, x: null });
  sync.publish({ type: "crosshair", source: second, x: null });
  expect(events).toEqual([
    { type: "viewport", source: first, range },
    { type: "crosshair", source: first, x: 10 },
    { type: "crosshair", source: second, x: 12 },
    { type: "crosshair", source: second, x: null },
  ]);
  unsubscribe();
});

test("a peer's synchronously reflected pointer event cannot replace the original event", () => {
  const sync = createChartSync();
  const first = Symbol("first");
  const second = Symbol("second");
  const events: ChartSyncEvent[] = [];
  sync.subscribe((event) => {
    if (event.source === first) {
      sync.publish({ type: "crosshair", source: second, x: 11 });
    }
  });
  sync.subscribe((event) => events.push(event));
  sync.publish({ type: "crosshair", source: first, x: 10 });
  expect(events).toEqual([{ type: "crosshair", source: first, x: 10 }]);
});

test("normalizes each axis and sign separately and preserves null and line values", () => {
  expect(
    normalizeStackValues(
      { a: 20, b: 30, c: -40, d: -60, e: 5, f: null, g: 0, h: 120 },
      [
        { key: "a" },
        { key: "b" },
        { key: "c" },
        { key: "d" },
        { key: "e", axis: "secondary" },
        { key: "f" },
        { key: "g" },
        { key: "h", geometry: "line" },
      ],
      "bar",
    ),
  ).toEqual({ a: 40, b: 60, c: -40, d: -60, e: 100, f: null, g: 0, h: 120 });
});
