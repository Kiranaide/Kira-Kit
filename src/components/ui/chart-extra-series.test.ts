import { describe, expect, test } from "bun:test";
import {
  chartInternals,
  type ChartRow,
  type ChartSeries,
  type ExtraChartOptionParams,
  type ExtraChartSeries,
  type ExtraChartTheme,
  type ExtraNormalizedChartPoint,
  type ResolvedChartTheme,
} from "./chart";

const {
  EXTRA_CHART_ECHARTS_MODULES,
  buildExtraChartOption,
  escapeExtraTooltipHtml,
  isExtraChartType,
  parseCandleFromPoint,
  parseNumericCell,
} = chartInternals;

const TEST_THEME: ResolvedChartTheme = {
  palette: ["#149691", "#dc6a35", "#b89328", "#7c6cc4", "#3e9a78"],
  foreground: "#171717",
  mutedForeground: "#737373",
  border: "#e5e5e5",
  popover: "#ffffff",
  popoverForeground: "#171717",
  primary: "#be185d",
  card: "#ffffff",
  fontSans: "ui-sans-serif, system-ui, sans-serif",
  fontMono: "ui-monospace, monospace",
};

function makePoint(
  x: string | number,
  rawRow: ChartRow,
  values: Readonly<Record<string, number | null>> = {},
  timeMs: number | null = null,
): ExtraNormalizedChartPoint {
  return { x, timeMs, bucketEnd: null, values, rawRow };
}

function baseParams(
  overrides: Partial<ExtraChartOptionParams> & {
    type: ExtraChartOptionParams["type"];
  },
): ExtraChartOptionParams {
  return {
    xType: "category",
    points: [],
    series: [],
    theme: TEST_THEME,
    timeZone: "UTC",
    reducedMotion: true,
    selection: null,
    viewportRange: null,
    categoryWindow: null,
    ...overrides,
  };
}

describe("chart-extra-series guards, compatibility, and parsing", () => {
  test("recognizes extra chart types and exposes lazy ECharts module specs", () => {
    expect(isExtraChartType("scatter")).toBe(true);
    expect(isExtraChartType("candlestick")).toBe(true);
    expect(isExtraChartType("heatmap")).toBe(true);
    expect(isExtraChartType("radar")).toBe(true);
    expect(isExtraChartType("line")).toBe(false);
    expect(isExtraChartType("pie")).toBe(false);

    expect(EXTRA_CHART_ECHARTS_MODULES.scatter.charts).toContain(
      "ScatterChart",
    );
    expect(EXTRA_CHART_ECHARTS_MODULES.candlestick.charts).toContain(
      "CandlestickChart",
    );
    expect(EXTRA_CHART_ECHARTS_MODULES.heatmap.components).toContain(
      "VisualMapComponent",
    );
    expect(EXTRA_CHART_ECHARTS_MODULES.radar.components).toContain(
      "RadarComponent",
    );
  });

  test("stays structurally compatible with ResolvedChartTheme and ChartSeries from chart.tsx", () => {
    const themeRef: ExtraChartTheme = TEST_THEME;
    const baseSeries: ChartSeries = { key: "price", label: "Price" };
    const extraSeries: ExtraChartSeries = baseSeries;

    expect(themeRef.primary).toBe(TEST_THEME.primary);
    expect(extraSeries.key).toBe("price");
  });

  test("parses numeric cells preserving zero and rejecting blank or non-numeric strings", () => {
    expect(parseNumericCell(0)).toBe(0);
    expect(parseNumericCell(-12.5)).toBe(-12.5);
    expect(parseNumericCell("42.75")).toBe(42.75);
    expect(parseNumericCell("")).toBeNull();
    expect(parseNumericCell("abc")).toBeNull();
    expect(parseNumericCell(null)).toBeNull();
    expect(parseNumericCell(Number.NaN)).toBeNull();
  });

  test("escapes untrusted HTML entities", () => {
    expect(escapeExtraTooltipHtml(`<img src="x" onerror='alert(1)'>`)).toBe(
      "&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt;",
    );
  });
});

describe("buildExtraChartOption scatter (PR 10)", () => {
  test("preserves zero, coincident points, and source pointIndex across missing coordinates", () => {
    const series: readonly ExtraChartSeries[] = [
      { key: "latency", label: "API <v2>" },
      { key: "errors", label: "Errors" },
    ];

    const points = [
      makePoint(0, { x: 0, latency: 0, errors: 1 }, { latency: 0, errors: 1 }),
      makePoint(
        10,
        { x: 10, latency: null, errors: 2 },
        { latency: null, errors: 2 },
      ),
      makePoint(
        5,
        { x: 5, latency: 12, errors: 3 },
        { latency: 12, errors: 3 },
      ),
      makePoint(
        5,
        { x: 5, latency: 12, errors: 4 },
        { latency: 12, errors: 4 },
      ),
    ];

    const option = buildExtraChartOption(
      baseParams({
        type: "scatter",
        xKey: "x",
        points,
        series,
        reducedMotion: false,
      }),
    );

    expect(option.animation).toBe(true);
    expect(option.animationDurationUpdate).toBe(0);
    expect(option.series).toHaveLength(2);

    const first = option.series[0];
    const second = option.series[1];

    expect(first?.type).toBe("scatter");
    expect(first?.symbol).toBe("circle");
    expect(second?.symbol).toBe("rect");
    expect(first?.data).toEqual([
      { value: [0, 0], pointIndex: 0 },
      { value: [5, 12], pointIndex: 2 },
      { value: [5, 12], pointIndex: 3 },
    ]);

    const html = option.tooltip.formatter({
      seriesName: "API <v2>",
      color: "#149691",
      data: { value: [0, 0], pointIndex: 0 },
    });

    expect(html).toContain("API &lt;v2&gt;");
    expect(html).toContain(">0<");
  });

  test("respects hiddenKeys and disables entrance animation for reducedMotion", () => {
    const series: readonly ExtraChartSeries[] = [
      { key: "a", label: "A" },
      { key: "b", label: "B" },
    ];

    const option = buildExtraChartOption(
      baseParams({
        type: "scatter",
        points: [makePoint(1, { x: 1, a: 2, b: 3 }, { a: 2, b: 3 })],
        series,
        hiddenKeys: new Set(["a"]),
        reducedMotion: true,
      }),
    );

    expect(option.animation).toBe(false);
    expect(option.series).toHaveLength(1);
    expect(option.series[0]?.id).toBe("b");
  });
});

describe("parseCandleFromPoint (PR 11)", () => {
  test("maps valid candles to ECharts [open, close, low, high] order and rejects invalid bounds", () => {
    const series: ExtraChartSeries = {
      key: "price",
      label: "BTC/USD",
      openKey: "o",
      highKey: "h",
      lowKey: "l",
      closeKey: "c",
    };

    const up = parseCandleFromPoint(
      makePoint("Day 1", { d: "Day 1", o: 100, h: 120, l: 95, c: 115 }),
      series,
    );

    const down = parseCandleFromPoint(
      makePoint("Day 2", { d: "Day 2", o: 115, h: 118, l: 90, c: 95 }),
      series,
    );

    const invalidHigh = parseCandleFromPoint(
      makePoint("Day 3", { d: "Day 3", o: 100, h: 90, l: 80, c: 95 }),
      series,
    );

    const incomplete = parseCandleFromPoint(
      makePoint("Day 4", { d: "Day 4", o: 100, h: 110, l: null, c: 105 }),
      series,
    );

    expect(up?.echartsTuple).toEqual([100, 115, 95, 120]);
    expect(up?.direction).toBe("up");
    expect(down?.echartsTuple).toEqual([115, 95, 90, 118]);
    expect(down?.direction).toBe("down");
    expect(invalidHigh).toBeNull();
    expect(incomplete).toBeNull();
  });
});

describe("buildExtraChartOption candlestick (PR 11)", () => {
  test("applies hollow-up/solid-down non-color cues, preserves gaps, and formats OHLC tooltip", () => {
    const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);
    const t1 = Date.UTC(2026, 0, 2, 0, 0, 0);

    const series: readonly ExtraChartSeries[] = [
      { key: "ohlc", label: "Index" },
    ];

    const points = [
      makePoint(
        t0,
        { ts: t0, open: 100, high: 110, low: 95, close: 108 },
        {},
        t0,
      ),
      makePoint(
        t1,
        { ts: t1, open: 108, high: 102, low: 90, close: 99 },
        {},
        t1,
      ),
    ];

    const option = buildExtraChartOption(
      baseParams({
        type: "candlestick",
        xType: "time",
        points,
        series,
        selection: { type: "point", x: t0 },
        viewportRange: { start: t0, end: t1 },
      }),
    );

    const candleSeries = option.series[0];

    expect(candleSeries?.type).toBe("candlestick");
    expect(candleSeries?.itemStyle.color).toBe(TEST_THEME.card);
    expect(candleSeries?.itemStyle.color0).toBe(TEST_THEME.palette[1]);
    expect(candleSeries?.itemStyle.borderColor).toBe(TEST_THEME.palette[4]);
    expect(candleSeries?.data).toEqual([
      { value: [100, 108, 95, 110], pointIndex: 0 },
      { value: [null, null, null, null], pointIndex: 1 },
    ]);
    expect("markLine" in (candleSeries ?? {})).toBe(true);

    const tooltipHtml = option.tooltip.formatter([
      {
        seriesName: "Index",
        dataIndex: 0,
        data: { value: [100, 108, 95, 110], pointIndex: 0 },
      },
    ]);

    expect(tooltipHtml).toContain("▲ Up");
    expect(tooltipHtml).toContain("+8");
    expect(tooltipHtml).toContain("Open");
    expect(tooltipHtml).toContain("108");
  });
});

describe("buildExtraChartOption heatmap (PR 12)", () => {
  test("maps category x/y pairs, separates zero from missing cells, and computes visualMap bounds", () => {
    const series: readonly ExtraChartSeries[] = [
      { key: "count", label: "Incidents" },
    ];

    const points = [
      makePoint("Mon", { day: "Mon", hour: "00:00", count: 0 }, { count: 0 }),
      makePoint(
        "Mon",
        { day: "Mon", hour: "06:00", count: null },
        { count: null },
      ),
      makePoint("Tue", { day: "Tue", hour: "00:00", count: 14 }, { count: 14 }),
    ];

    const option = buildExtraChartOption(
      baseParams({
        type: "heatmap",
        yKey: "hour",
        points,
        series,
        containerWidth: 640,
      }),
    );

    expect(option.xAxis.data).toEqual(["Mon", "Tue"]);
    expect(option.yAxis.data).toEqual(["00:00", "06:00"]);
    expect(option.visualMap.min).toBe(0);
    expect(option.visualMap.max).toBe(14);
    expect(option.series[0]?.type).toBe("heatmap");
    expect(option.series[0]?.label.show).toBe(true);
    expect(option.series[0]?.data[0]).toEqual({
      value: [0, 0, 0],
      pointIndex: 0,
    });
    expect(option.series[0]?.data[1]).toMatchObject({
      value: [0, 1, 0],
      pointIndex: 1,
      missing: true,
      visualMap: false,
      itemStyle: { borderType: "dashed" },
    });

    const missingHtml = option.tooltip.formatter({
      seriesName: "Incidents",
      data: { value: [0, 1, 0], pointIndex: 1, missing: true },
    });

    const zeroHtml = option.tooltip.formatter({
      seriesName: "Incidents",
      color: "#149691",
      data: { value: [0, 0, 0], pointIndex: 0 },
    });

    expect(missingHtml).toContain("Mon × 06:00");
    expect(missingHtml).toContain("— (missing)");
    expect(zeroHtml).toContain(">0<");
  });

  test("hides dense cell labels on narrow viewports and respects heatmapVisualMap.show=false", () => {
    const option = buildExtraChartOption(
      baseParams({
        type: "heatmap",
        yKey: "hour",
        points: [
          makePoint(
            "Mon",
            { day: "Mon", hour: "00:00", count: 5 },
            { count: 5 },
          ),
        ],
        series: [{ key: "count", label: "Count" }],
        containerWidth: 375,
        heatmapVisualMap: { show: false },
      }),
    );

    expect(option.series[0]?.label.show).toBe(false);
    expect(option.visualMap.show).toBe(false);
    expect(option.grid.bottom).toBe(32);
  });
});

describe("buildExtraChartOption radar (PR 13)", () => {
  test("applies per-indicator bounds, preserves null indicators, and keeps legend series IDs", () => {
    const series: readonly ExtraChartSeries[] = [
      { key: "alpha", label: "Alpha" },
      { key: "beta", label: "Beta" },
    ];

    const points = [
      makePoint(
        "Speed",
        { metric: "Speed", alpha: 80, beta: 0 },
        { alpha: 80, beta: 0 },
      ),
      makePoint(
        "Reliability",
        { metric: "Reliability", alpha: null, beta: 95 },
        { alpha: null, beta: 95 },
      ),
      makePoint(
        "Cost",
        { metric: "Cost", alpha: 40, beta: 60 },
        { alpha: 40, beta: 60 },
      ),
    ];

    const option = buildExtraChartOption(
      baseParams({
        type: "radar",
        points,
        series,
        radarIndicators: {
          Speed: { min: 0, max: 100, label: "Speed (ms)" },
          Reliability: { min: 50, max: 100 },
        },
        hiddenKeys: new Set(["beta"]),
      }),
    );

    expect(option.radar.indicator).toEqual([
      { name: "Speed (ms)", min: 0, max: 100 },
      { name: "Reliability", min: 50, max: 100 },
      { name: "Cost", min: 0, max: 60 },
    ]);
    expect(option.series).toHaveLength(1);
    expect(option.series[0]?.id).toBe("alpha");
    expect(option.series[0]?.data[0]).toEqual({
      name: "Alpha",
      value: [80, null, 40],
      pointIndex: 0,
    });

    const tooltipHtml = option.tooltip.formatter({
      name: "Alpha",
      color: "#149691",
      data: { value: [80, null, 40], pointIndex: 0 },
    });

    expect(tooltipHtml).toContain("Speed (ms)");
    expect(tooltipHtml).toContain("80");
    expect(tooltipHtml).toContain("Reliability");
    expect(tooltipHtml).toContain("—");
  });
});
