import { describe, expect, test } from "bun:test";
import { isFunctionProp } from "@/lib/component-utils";
import {
  chartInternals,
  type ChartDataSource,
  type ChartRow,
  type ChartSeries,
  type KiraChartProps,
  type ResolvedChartTheme,
} from "./chart";

const {
  MAX_REMOTE_RESOLUTION,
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
} = chartInternals;

const TEST_THEME: ResolvedChartTheme = {
  palette: ["#0ea5e9", "#f97316", "#eab308", "#8b5cf6", "#10b981"],
  foreground: "#111111",
  mutedForeground: "#666666",
  border: "#dddddd",
  popover: "#ffffff",
  popoverForeground: "#111111",
  primary: "#be185d",
  card: "#ffffff",
  fontSans: "sans-serif",
  fontMono: "monospace",
};

const TEST_SERIES: readonly ChartSeries[] = [
  { key: "requests", label: "Requests" },
  { key: "errors", label: "Errors" },
];

describe("chart-data normalization and zero vs missing", () => {
  test("preserves numeric zero while treating null and non-finite as missing", () => {
    expect(normalizeMetricValue(0)).toBe(0);
    expect(normalizeMetricValue(-0)).toBe(-0);
    expect(normalizeMetricValue(null)).toBeNull();
    expect(normalizeMetricValue(undefined)).toBeNull();
    expect(normalizeMetricValue(Number.NaN)).toBeNull();
    expect(normalizeMetricValue(Number.POSITIVE_INFINITY)).toBeNull();

    expect(formatChartValue(0)).toBe("0");
    expect(formatChartValue(0, (value) => `${value} ms`)).toBe("0 ms");
    expect(formatChartValue(null)).toBe("—");
    expect(formatChartValue(null, (value) => `${value} ms`)).toBe("—");
  });

  test("normalizes epoch ms, numeric strings, and ISO timestamps", () => {
    const epoch = Date.UTC(2026, 0, 15, 12, 30, 0);

    expect(normalizeTimeValue(epoch)).toBe(epoch);
    expect(normalizeTimeValue(String(epoch))).toBe(epoch);
    expect(normalizeTimeValue("2026-01-15T12:30:00Z")).toBe(epoch);
    expect(normalizeTimeValue("")).toBeNull();
    expect(normalizeTimeValue("not-a-date")).toBeNull();
    expect(normalizeTimeValue(null)).toBeNull();
  });

  test("normalizes rows with bucketEnd and distinguishes 0 from null", () => {
    const t0 = Date.UTC(2026, 0, 15, 12, 0, 0);
    const t1 = Date.UTC(2026, 0, 15, 13, 0, 0);

    const rows: readonly ChartRow[] = [
      { ts: t0, bucketEnd: t1, requests: 0, errors: null },
      { ts: t1, requests: 42, errors: 0 },
    ];

    const points = normalizeRows(rows, "ts", "time", TEST_SERIES);

    expect(points).toHaveLength(2);
    expect(points[0]?.x).toBe(t0);
    expect(points[0]?.bucketEnd).toBe(t1);
    expect(points[0]?.values.requests).toBe(0);
    expect(points[0]?.values.errors).toBeNull();
    expect(points[1]?.values.requests).toBe(42);
    expect(points[1]?.values.errors).toBe(0);
  });
});

describe("chart-data time formatting and escaping", () => {
  test("formats time labels and tooltips in requested timezone with bucket intervals", () => {
    const start = Date.UTC(2026, 5, 10, 14, 0, 0);
    const end = Date.UTC(2026, 5, 10, 15, 0, 0);

    const utcTooltip = formatTimeTooltip(start, "UTC", end);
    const nyTooltip = formatTimeTooltip(start, "America/New_York");

    expect(utcTooltip).toContain("14:00:00");
    expect(utcTooltip).toContain("15:00:00");
    expect(utcTooltip).toContain("(UTC)");
    expect(nyTooltip).toContain("10:00:00");
    expect(nyTooltip).toContain("(America/New_York)");
    expect(formatTimeLabel(start, "UTC", 60_000)).toBe("14:00:00");
    expect(formatTimeLabel(start, "America/New_York", 3 * 3_600_000)).toBe(
      "10:00",
    );
    expect(formatTimeLabel(start, "UTC", 14 * 86_400_000)).toBe("Jun 10");
    expect(formatTimeLabel(start, "UTC", 180 * 86_400_000)).toBe("Jun 2026");
  });

  test("escapes HTML in untrusted labels", () => {
    expect(escapeHtml(`<script>alert("x")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
  });
});

test("builds stack and geometry independently for each axis in a combo chart", () => {
  const series: readonly ChartSeries[] = [
    { key: "calls", label: "Calls", axis: "requests", geometry: "bar" },
    { key: "retries", label: "Retries", axis: "requests", geometry: "bar" },
    { key: "latency", label: "Latency", axis: "latency", geometry: "line" },
  ];

  const rows = [{ region: "apac", calls: 1, retries: 3, latency: 125 }];

  const option = buildKiraChartOption({
    type: "combo",
    xType: "category",
    points: normalizeRows(rows, "region", "category", series),
    series,
    axes: [{ id: "requests" }, { id: "latency", position: "right" }],
    layout: "percent",
    theme: TEST_THEME,
    container: null,
    timeZone: "UTC",
    reducedMotion: true,
    selection: null,
    viewportRange: null,
    categoryWindow: null,
  });

  expect(option.series).toMatchObject([
    { type: "bar", data: [25], yAxisIndex: 0 },
    { type: "bar", data: [75], yAxisIndex: 0 },
    { type: "line", data: [125], yAxisIndex: 1 },
  ]);
});

describe("chart-data range math and bounded resolution", () => {
  const bounds = { start: 1_000_000, end: 2_000_000 };

  test("clamps, zooms, pans, and detects zoomed ranges", () => {
    expect(normalizeRange({ start: 200, end: 100 })).toEqual({
      start: 100,
      end: 200,
    });
    expect(isRangeZoomed(bounds, bounds)).toBe(false);

    const zoomedIn = zoomRange(bounds, bounds, 0.5);

    expect(zoomedIn.start).toBeGreaterThan(bounds.start);
    expect(zoomedIn.end).toBeLessThan(bounds.end);
    expect(isRangeZoomed(zoomedIn, bounds)).toBe(true);

    const pannedRight = panRange(zoomedIn, bounds, 1);

    expect(pannedRight.start).toBeGreaterThan(zoomedIn.start);
    expect(pannedRight.end).toBeLessThanOrEqual(bounds.end);

    const clamped = clampRangeToBounds({ start: 0, end: 5_000_000 }, bounds);

    expect(clamped).toEqual(bounds);
  });

  test("bounds remote resolution to safe bucket counts", () => {
    expect(computeRemoteResolution(20)).toBe(MIN_REMOTE_RESOLUTION);
    expect(computeRemoteResolution(600)).toBe(300);
    expect(computeRemoteResolution(10_000)).toBe(MAX_REMOTE_RESOLUTION);
  });
});

describe("chart-data selection validation and stale guard", () => {
  test("detects absent local selected rows and preserves valid selections", () => {
    const rows: readonly ChartRow[] = [
      { month: "Jan", requests: 10, errors: 0 },
      { month: "Feb", requests: 20, errors: 1 },
    ];

    const points = normalizeRows(rows, "month", "category", TEST_SERIES);

    expect(
      isSelectionValidForLocalPoints(
        { type: "point", x: "Jan" },
        points,
        "category",
      ),
    ).toBe(true);
    expect(
      isSelectionValidForLocalPoints(
        { type: "point", x: "Mar" },
        points,
        "category",
      ),
    ).toBe(false);
    expect(
      isSelectionValidForLocalPoints(
        { type: "range", start: 0, end: 10 },
        points,
        "category",
      ),
    ).toBe(false);
  });

  test("normalizes reversed range selections and validates against remote bounds", () => {
    const normalized = normalizeSelection({
      type: "range",
      start: 500,
      end: 100,
    });

    expect(normalized).toEqual({ type: "range", start: 100, end: 500 });
    expect(
      isSelectionValidForRemoteRange(normalized, { start: 0, end: 1000 }),
    ).toBe(true);
    expect(
      isSelectionValidForRemoteRange(
        { type: "point", x: 1500 },
        { start: 0, end: 1000 },
      ),
    ).toBe(false);
  });

  test("aborts previous request and rejects stale request ids", () => {
    const guard = createStaleRequestGuard();
    const first = guard.next();

    expect(guard.isCurrent(first.id)).toBe(true);
    expect(first.signal.aborted).toBe(false);

    const second = guard.next();

    expect(first.signal.aborted).toBe(true);
    expect(guard.isCurrent(first.id)).toBe(false);
    expect(guard.isCurrent(second.id)).toBe(true);

    guard.cancel();
    expect(second.signal.aborted).toBe(true);
    expect(guard.isCurrent(second.id)).toBe(false);
  });
});

describe("buildKiraChartOption", () => {
  test("configures crosshair tooltip, wheel zoom off, distinct line styles, and reduced motion", () => {
    const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);
    const t1 = Date.UTC(2026, 0, 1, 1, 0, 0);

    const rows: readonly ChartRow[] = [
      { ts: t0, requests: 0, errors: null },
      { ts: t1, requests: 15, errors: 2 },
    ];

    const points = normalizeRows(rows, "ts", "time", TEST_SERIES);

    const option = buildKiraChartOption({
      type: "line",
      xType: "time",
      points,
      series: TEST_SERIES,
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: true,
      selection: { type: "range", start: t0, end: t1 },
      viewportRange: { start: t0, end: t1 },
      categoryWindow: null,
    });

    expect(option.animation).toBe(false);
    expect("dataZoom" in option).toBe(true);

    if ("dataZoom" in option) {
      expect(option.tooltip.axisPointer.type).toBe("cross");
      expect(option.dataZoom[0]?.zoomOnMouseWheel).toBe(false);
      expect(option.dataZoom[0]?.moveOnMouseWheel).toBe(false);
      expect(option.dataZoom[0]?.pinch).toBe(true);
    }

    expect(option.series).toHaveLength(2);
    expect(option.series[0]?.connectNulls).toBe(false);
    expect(option.series[0]?.emphasis?.lineStyle?.color).toBe(
      TEST_THEME.palette[0],
    );
    expect(option.series[0]?.markArea).toBeDefined();
  });

  test("shared public prop contract compiles cleanly for local and remote modes", () => {
    const mockSource: ChartDataSource = {
      range: { start: 0, end: 1000 },
      load: async () => [],
      loadPage: async () => ({ rows: [], total: 0 }),
    };

    const localProps: KiraChartProps = {
      type: "bar",
      title: "Local",
      xKey: "label",
      xType: "category",
      series: TEST_SERIES,
      data: [{ label: "A", requests: 1, errors: 0 }],
    };

    const remoteProps: KiraChartProps = {
      type: "line",
      title: "Remote",
      xKey: "ts",
      xType: "time",
      series: TEST_SERIES,
      source: mockSource,
    };

    expect(localProps.title).toBe("Local");
    expect(remoteProps.title).toBe("Remote");
  });
});

describe("buildKiraChartOption area and pie charts", () => {
  test("builds area chart option with gradient areaStyle and explicit hover stroke", () => {
    const rows: readonly ChartRow[] = [
      { month: "Jan", requests: 120 },
      { month: "Feb", requests: 180 },
    ];

    const points = normalizeRows(rows, "month", "category", [
      { key: "requests", label: "Requests" },
    ]);

    const option = buildKiraChartOption({
      type: "area",
      xType: "category",
      points,
      series: [{ key: "requests", label: "Requests" }],
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: true,
      selection: null,
      viewportRange: null,
      categoryWindow: null,
    });

    expect(option.series).toHaveLength(1);
    expect(option.series[0]?.type).toBe("line");
    expect(option.series[0]?.areaStyle).toBeDefined();
    expect(option.series[0]?.animationEasing).toBe("quarticOut");
    expect(option.series[0]?.emphasis?.lineStyle?.color).toBe(
      TEST_THEME.palette[0],
    );
  });

  test("builds pie chart option with item tooltip, slice selection, and no cartesian axes", () => {
    const rows: readonly ChartRow[] = [
      { protocol: "HTTP/3", share: 48 },
      { protocol: "HTTP/2", share: 36 },
      { protocol: "Legacy", share: null },
    ];

    const series: readonly ChartSeries[] = [{ key: "share", label: "Share" }];
    const points = normalizeRows(rows, "protocol", "category", series);

    const option = buildKiraChartOption({
      type: "pie",
      xType: "category",
      points,
      series,
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: true,
      selection: { type: "point", x: "HTTP/2" },
      viewportRange: null,
      categoryWindow: null,
    });

    expect("xAxis" in option).toBe(false);
    expect("dataZoom" in option).toBe(false);
    expect(option.tooltip.trigger).toBe("item");
    expect(option.series).toHaveLength(1);
    expect(option.series[0]?.type).toBe("pie");
    expect(option.series[0]?.data).toHaveLength(2);
    expect(option.series[0]?.data[1]).toMatchObject({
      name: "HTTP/2",
      value: 36,
      selected: true,
    });
  });
});

describe("buildKiraChartOption range charts and color normalization", () => {
  test("builds range chart option with custom band series, optional center line, and null breaks", () => {
    const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);
    const t1 = Date.UTC(2026, 0, 1, 1, 0, 0);
    const t2 = Date.UTC(2026, 0, 1, 2, 0, 0);

    const series: readonly ChartSeries[] = [
      { key: "p50", minKey: "p10", maxKey: "p95", label: "Latency" },
    ];

    const rows: readonly ChartRow[] = [
      { ts: t0, p10: 12, p50: 20, p95: 40 },
      { ts: t1, p10: null, p50: null, p95: null },
      { ts: t2, p10: -5, p50: 4, p95: 15 },
    ];

    const points = normalizeRows(rows, "ts", "time", series);

    const option = buildKiraChartOption({
      type: "range",
      xType: "time",
      points,
      series,
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: true,
      selection: null,
      viewportRange: { start: t0, end: t2 },
      categoryWindow: null,
    });

    expect(option.series).toHaveLength(2);
    expect(option.series[0]?.type).toBe("custom");
    expect(option.series[0]?.encode).toEqual({ x: 0, y: [1, 2] });
    expect(option.series[0]?.data).toEqual([
      [t0, 12, 40],
      [t1, null, null],
      [t2, -5, 15],
    ]);
    expect(option.series[1]?.type).toBe("line");
    expect(option.series[1]?.id).toBe("p50__center");
  });

  test("normalizes theme colors to zrender-parseable formats", () => {
    const fallbackTheme = resolveChartTheme(null);

    for (const color of fallbackTheme.palette) {
      expect(color.startsWith("oklch(")).toBe(false);
    }

    expect(toZRenderColor("#0ea5e9", "#000000")).toBe("#0ea5e9");
    expect(toZRenderColor("rgb(14, 165, 233)", "#000000")).toBe(
      "rgb(14, 165, 233)",
    );
    expect(toZRenderColor("transparent", "#000000")).toBe("rgba(0, 0, 0, 0)");
    expect(toZRenderColor("oklch(0.61 0.12 185)", "#149691")).toBe("#149691");
  });
});

describe("buildKiraChartOption entrance animations", () => {
  test("applies quarticOut entrance easing and capped bar stagger when motion is enabled", () => {
    const rows: readonly ChartRow[] = [
      { region: "us-east", served: 100 },
      { region: "eu-west", served: 80 },
    ];

    const series: readonly ChartSeries[] = [{ key: "served", label: "Served" }];
    const points = normalizeRows(rows, "region", "category", series);

    const option = buildKiraChartOption({
      type: "bar",
      xType: "category",
      points,
      series,
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: false,
      selection: null,
      viewportRange: null,
      categoryWindow: null,
    });

    expect(option.animation).toBe(true);
    expect(option.animationEasing).toBe("quarticOut");
    expect(option.animationEasingUpdate).toBe("cubicOut");
    expect(option.series[0]?.animationEasing).toBe("quarticOut");

    const delay = option.series[0]?.animationDelay;

    expect(isFunctionProp(delay)).toBe(true);

    if (isFunctionProp(delay)) {
      expect(delay(0)).toBe(0);
      expect(delay(2)).toBe(70);
      expect(delay(20)).toBe(210);
    }
  });
});

describe("PR 1 legend visibility for Cartesian and range charts", () => {
  test("keys visibility by series key, preserves colors/dashes, and keeps duplicate labels distinct", () => {
    const duplicateLabelSeries: readonly ChartSeries[] = [
      { key: "west_rps", label: "Throughput" },
      { key: "east_rps", label: "Throughput" },
      { key: "errors", label: "Errors" },
    ];

    const rows: readonly ChartRow[] = [
      { month: "Jan", west_rps: 0, east_rps: null, errors: 4 },
      { month: "Feb", west_rps: 120, east_rps: 85, errors: 0 },
    ];

    const points = normalizeRows(
      rows,
      "month",
      "category",
      duplicateLabelSeries,
    );

    const option = buildKiraChartOption({
      type: "line",
      xType: "category",
      points,
      series: duplicateLabelSeries,
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: true,
      selection: { type: "point", x: "Feb" },
      viewportRange: null,
      categoryWindow: null,
      hiddenKeys: new Set(["west_rps"]),
    });

    expect(option.series).toHaveLength(2);
    expect(option.series[0]).toMatchObject({
      id: "east_rps",
      name: "Throughput",
      symbol: "rect",
      itemStyle: { color: TEST_THEME.palette[1] },
      lineStyle: { type: "dashed" },
    });
    expect(option.series[0]?.markLine).toBeDefined();
    expect(option.series[1]).toMatchObject({
      id: "errors",
      itemStyle: { color: TEST_THEME.palette[2] },
      lineStyle: { type: "dotted" },
    });
    expect(option.series[1]?.markLine).toBeUndefined();
  });
});

describe("PR 1 legend visibility for range charts", () => {
  test("hides both range band and center line together while preserving remaining styling", () => {
    const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);
    const t1 = Date.UTC(2026, 0, 1, 1, 0, 0);

    const rangeSeries: readonly ChartSeries[] = [
      { key: "api_p50", minKey: "api_p10", maxKey: "api_p95", label: "API" },
      { key: "db_p50", minKey: "db_p10", maxKey: "db_p95", label: "Database" },
    ];

    const rows: readonly ChartRow[] = [
      {
        ts: t0,
        api_p10: 0,
        api_p50: 5,
        api_p95: 12,
        db_p10: 2,
        db_p50: 4,
        db_p95: 9,
      },
      {
        ts: t1,
        api_p10: null,
        api_p50: null,
        api_p95: null,
        db_p10: 0,
        db_p50: 0,
        db_p95: 0,
      },
    ];

    const points = normalizeRows(rows, "ts", "time", rangeSeries);

    const option = buildKiraChartOption({
      type: "range",
      xType: "time",
      points,
      series: rangeSeries,
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: true,
      selection: { type: "range", start: t0, end: t1 },
      viewportRange: { start: t0, end: t1 },
      categoryWindow: null,
      hiddenKeys: new Set(["api_p50"]),
    });

    expect(option.series).toHaveLength(2);
    expect(option.series[0]).toMatchObject({
      id: "db_p50",
      itemStyle: { color: TEST_THEME.palette[1] },
    });
    expect(option.series[0]?.markArea).toBeDefined();
    expect(option.series[1]).toMatchObject({
      id: "db_p50__center",
      itemStyle: { color: TEST_THEME.palette[1] },
    });
  });
});

describe("PR 1 pie legend visibility and all-hidden state", () => {
  test("keys pie toggles by slice identity, preserves zero slices and colors, and keeps item tooltip", () => {
    const rows: readonly ChartRow[] = [
      { protocol: "HTTP/3", share: 48 },
      { protocol: "HTTP/2", share: 0 },
      { protocol: "Legacy", share: null },
      { protocol: "HTTP/3", share: 12 },
    ];

    const series: readonly ChartSeries[] = [{ key: "share", label: "Share" }];
    const points = normalizeRows(rows, "protocol", "category", series);
    const entries = buildPieSliceEntries(points, "share", null);

    expect(entries.map((entry) => entry.id)).toEqual([
      "HTTP/3",
      "HTTP/2",
      "HTTP/3#2",
    ]);

    const option = buildKiraChartOption({
      type: "pie",
      xType: "category",
      points,
      series,
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: true,
      selection: { type: "point", x: "HTTP/2" },
      viewportRange: null,
      categoryWindow: null,
      hiddenKeys: new Set(["HTTP/3"]),
    });

    expect(option.tooltip.trigger).toBe("item");
    expect(option.series[0]?.data).toHaveLength(2);
    expect(option.series[0]?.data[0]).toMatchObject({
      id: "HTTP/2",
      name: "HTTP/2",
      value: 0,
      pointIndex: 1,
      selected: true,
      itemStyle: { color: TEST_THEME.palette[1] },
    });
    expect(option.series[0]?.data[1]).toMatchObject({
      id: "HTTP/3#2",
      name: "HTTP/3",
      value: 12,
      pointIndex: 3,
      itemStyle: { color: TEST_THEME.palette[2] },
    });
  });
});

describe("PR 1 legend toggle state and all-hidden option", () => {
  test("toggles hidden keys cleanly and supports controlled/uncontrolled legend props", () => {
    expect(toggleHiddenKey([], "requests")).toEqual(["requests"]);
    expect(toggleHiddenKey(["requests"], "errors")).toEqual([
      "requests",
      "errors",
    ]);
    expect(toggleHiddenKey(["requests", "errors"], "requests")).toEqual([
      "errors",
    ]);

    const allHiddenOption = buildKiraChartOption({
      type: "line",
      xType: "category",
      points: normalizeRows(
        [{ month: "Jan", requests: 10, errors: 0 }],
        "month",
        "category",
        TEST_SERIES,
      ),
      series: TEST_SERIES,
      theme: TEST_THEME,
      container: null,
      timeZone: "UTC",
      reducedMotion: true,
      selection: null,
      viewportRange: null,
      categoryWindow: null,
      hiddenKeys: new Set(["requests", "errors"]),
    });

    expect(allHiddenOption.series).toHaveLength(0);

    const controlledProps: KiraChartProps = {
      type: "line",
      title: "Traffic",
      xKey: "month",
      series: TEST_SERIES,
      data: [{ month: "Jan", requests: 10, errors: 0 }],
      hiddenSeries: ["errors"],
      defaultHiddenSeries: [],
      onHiddenSeriesChange: () => {},
    };

    expect(controlledProps.hiddenSeries).toEqual(["errors"]);
  });
});

describe("PR 1 legend emphasis action resolution", () => {
  test("highlights visible Cartesian, range, and pie items while ignoring hidden items", () => {
    const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);

    const rangeSeries: readonly ChartSeries[] = [
      { key: "p50", minKey: "p10", maxKey: "p95", label: "Latency" },
      { key: "err", label: "Errors" },
    ];

    const points = normalizeRows(
      [{ ts: t0, p10: 1, p50: 3, p95: 8, err: 0 }],
      "ts",
      "time",
      rangeSeries,
    );

    expect(
      buildLegendEmphasisAction({
        type: "line",
        series: TEST_SERIES,
        points,
        hiddenKeys: new Set(),
        emphasizedId: "errors",
      }),
    ).toEqual({ type: "highlight", seriesId: "errors" });

    expect(
      buildLegendEmphasisAction({
        type: "line",
        series: TEST_SERIES,
        points,
        hiddenKeys: new Set(["errors"]),
        emphasizedId: "errors",
      }),
    ).toBeNull();

    expect(
      buildLegendEmphasisAction({
        type: "range",
        series: rangeSeries,
        points,
        hiddenKeys: new Set(),
        emphasizedId: "p50",
      }),
    ).toEqual({ type: "highlight", seriesId: ["p50", "p50__center"] });

    const piePoints = normalizeRows(
      [
        { protocol: "HTTP/3", share: 50 },
        { protocol: "HTTP/2", share: 30 },
        { protocol: "HTTP/1.1", share: 20 },
      ],
      "protocol",
      "category",
      [{ key: "share", label: "Share" }],
    );

    expect(
      buildLegendEmphasisAction({
        type: "pie",
        series: [{ key: "share", label: "Share" }],
        points: piePoints,
        hiddenKeys: new Set(["HTTP/3"]),
        emphasizedId: "HTTP/1.1",
      }),
    ).toEqual({ type: "highlight", seriesIndex: 0, dataIndex: 1 });

    expect(
      buildLegendEmphasisAction({
        type: "pie",
        series: [{ key: "share", label: "Share" }],
        points: piePoints,
        hiddenKeys: new Set(["HTTP/3"]),
        emphasizedId: "HTTP/3",
      }),
    ).toBeNull();
  });
});

describe("PR 1 shared crosshair and pie tooltip regressions", () => {
  const escapedTheme = {
    fontSans: TEST_THEME.fontSans,
    fontMono: TEST_THEME.fontMono,
    mutedForeground: TEST_THEME.mutedForeground,
    popoverForeground: TEST_THEME.popoverForeground,
    primary: TEST_THEME.primary,
  };

  test("formats shared time crosshair tooltips with zero, null, and duplicate series labels", () => {
    const t0 = Date.UTC(2026, 0, 15, 12, 0, 0);
    const t1 = Date.UTC(2026, 0, 15, 13, 0, 0);

    const timePoints = normalizeRows(
      [{ ts: t0, bucketEnd: t1, west: 0, east: null }],
      "ts",
      "time",
      [
        { key: "west", label: "Throughput" },
        { key: "east", label: "Throughput" },
      ],
    );

    const html = formatTooltipHtml(
      [
        {
          seriesName: "Throughput",
          color: TEST_THEME.palette[0],
          dataIndex: 0,
          axisValue: t0,
          value: [t0, 0],
        },
        {
          seriesName: "Throughput",
          color: TEST_THEME.palette[1],
          dataIndex: 0,
          axisValue: t0,
          value: [t0, null],
        },
      ],
      timePoints,
      "time",
      "UTC",
      escapedTheme,
    );

    expect(html).toContain("12:00:00");
    expect(html).toContain("13:00:00");
    expect(html).toContain(">0<");
    expect(html).toContain(">—<");
    expect(html).toContain(TEST_THEME.palette[0] ?? "");
    expect(html).toContain(TEST_THEME.palette[1] ?? "");
  });
});

describe("PR 1 range and pie tooltip regressions", () => {
  const escapedTheme = {
    fontSans: TEST_THEME.fontSans,
    fontMono: TEST_THEME.fontMono,
    mutedForeground: TEST_THEME.mutedForeground,
    popoverForeground: TEST_THEME.popoverForeground,
    primary: TEST_THEME.primary,
  };

  test("formats range center lines and pie item tooltips including zero values", () => {
    const t0 = Date.UTC(2026, 0, 15, 12, 0, 0);

    const timePoints = normalizeRows(
      [{ ts: t0, p10: 0, p50: 10, p95: 25 }],
      "ts",
      "time",
      [{ key: "p50", minKey: "p10", maxKey: "p95", label: "Latency" }],
    );

    const rangeHtml = formatTooltipHtml(
      [
        {
          seriesName: "Latency",
          color: TEST_THEME.palette[0],
          dataIndex: 0,
          axisValue: t0,
          value: [t0, 0, 25],
        },
        {
          seriesName: "Latency (mid)",
          color: TEST_THEME.palette[0],
          dataIndex: 0,
          axisValue: t0,
          value: [t0, 10],
        },
      ],
      timePoints,
      "time",
      "UTC",
      escapedTheme,
    );

    expect(rangeHtml).toContain("0 – 25");
    expect(rangeHtml).toContain("Latency (mid)");
    expect(rangeHtml).toContain(">10<");

    const pieHtml = formatPieTooltipHtml(
      { name: "HTTP/2", color: TEST_THEME.palette[1], value: 0, percent: 0 },
      escapedTheme,
    );

    expect(pieHtml).toContain("HTTP/2");
    expect(pieHtml).toContain("0 (0.0%)");
  });
});
