import { describe, expect, test } from "bun:test";
import {
  chartInternals,
  type ChartTimePoint,
  type ProjectedChartPoint,
} from "./chart";

const {
  createSortedTimeIndex,
  findNearestTimeIndex,
  findNearestTimePoint,
  insertTimeGapSentinels,
  isChartGapPoint,
  lowerBoundTimeIndex,
  projectTimeSeries,
  upperBoundTimeIndex,
} = chartInternals;

interface TestPoint extends ChartTimePoint {
  readonly id: string;
  readonly rawRow: Readonly<Record<string, string | number | null>>;
}

function makePoint(
  id: string,
  timeMs: number | null,
  values: Readonly<Record<string, number | null>>,
  bucketEnd: number | null = null,
): TestPoint {
  return {
    id,
    x: timeMs ?? id,
    timeMs,
    bucketEnd,
    values,
    rawRow: { id, ts: timeMs, ...values },
  };
}

function collectPointIds(
  points: readonly ProjectedChartPoint<TestPoint>[],
): Set<string> {
  const ids = new Set<string>();

  for (const point of points) {
    if (!isChartGapPoint(point)) {
      ids.add(point.id);
    }
  }

  return ids;
}

describe("createSortedTimeIndex", () => {
  test("sorts out-of-order rows stably while preserving duplicates and excluding null times", () => {
    const input: readonly TestPoint[] = [
      makePoint("c1", 3000, { a: 3 }),
      makePoint("bad-null", null, { a: 99 }),
      makePoint("a1", 1000, { a: 1 }),
      makePoint("b1", 2000, { a: 21 }),
      makePoint("b2", 2000, { a: 22 }),
      makePoint("bad-nan", Number.NaN, { a: 88 }),
      makePoint("b3", 2000, { a: 23 }),
      makePoint("a2", 1000, { a: 12 }),
    ];

    const index = createSortedTimeIndex(input);

    expect(index.points.map((point) => point.id)).toEqual([
      "a1",
      "a2",
      "b1",
      "b2",
      "b3",
      "c1",
    ]);
    expect(Array.from(index.times)).toEqual([
      1000, 1000, 2000, 2000, 2000, 3000,
    ]);
    expect(index.bounds).toEqual({ start: 1000, end: 3000 });
    expect(input[0]?.id).toBe("c1");
  });

  test("preserves duplicate order on already-sorted input and extends bounds by bucketEnd", () => {
    const input: readonly TestPoint[] = [
      makePoint("p1", 1000, { a: 1 }, 2000),
      makePoint("p2", 2000, { a: 2 }, 5000),
      makePoint("p3", 2000, { a: 3 }, 3000),
    ];

    const index = createSortedTimeIndex(input);

    expect(index.points.map((point) => point.id)).toEqual(["p1", "p2", "p3"]);
    expect(index.bounds).toEqual({ start: 1000, end: 5000 });
  });

  test("returns empty index when input has no finite timestamps", () => {
    const empty = createSortedTimeIndex<TestPoint>([]);

    const onlyInvalid = createSortedTimeIndex([
      makePoint("n", null, { a: 1 }),
      makePoint("inf", Number.POSITIVE_INFINITY, { a: 2 }),
    ]);

    expect(empty.points).toHaveLength(0);
    expect(empty.times).toHaveLength(0);
    expect(empty.bounds).toBeNull();
    expect(onlyInvalid.points).toHaveLength(0);
    expect(onlyInvalid.bounds).toBeNull();
  });
});

describe("lowerBoundTimeIndex, upperBoundTimeIndex, and findNearestTimeIndex", () => {
  const index = createSortedTimeIndex<TestPoint>([
    makePoint("t100-first", 100, { a: 1 }),
    makePoint("t100-second", 100, { a: 2 }),
    makePoint("t200-first", 200, { a: 3 }),
    makePoint("t200-second", 200, { a: 4 }),
    makePoint("t300-first", 300, { a: 5 }),
    makePoint("t300-second", 300, { a: 6 }),
  ]);

  test("computes exact lower and upper bounds across duplicates and edges", () => {
    expect(lowerBoundTimeIndex(index, 50)).toBe(0);
    expect(upperBoundTimeIndex(index, 50)).toBe(0);
    expect(lowerBoundTimeIndex(index, 100)).toBe(0);
    expect(upperBoundTimeIndex(index, 100)).toBe(2);
    expect(lowerBoundTimeIndex(index, 200)).toBe(2);
    expect(upperBoundTimeIndex(index, 200)).toBe(4);
    expect(lowerBoundTimeIndex(index, 250)).toBe(4);
    expect(upperBoundTimeIndex(index, 250)).toBe(4);
    expect(lowerBoundTimeIndex(index, 300)).toBe(4);
    expect(upperBoundTimeIndex(index, 300)).toBe(6);
    expect(lowerBoundTimeIndex(index, 500)).toBe(6);
    expect(upperBoundTimeIndex(index, 500)).toBe(6);
    expect(lowerBoundTimeIndex(index, Number.NaN)).toBe(6);
  });

  test("chooses the first row on equidistant and duplicate-timestamp ties", () => {
    expect(findNearestTimePoint(index, 200)?.id).toBe("t200-first");
    expect(findNearestTimePoint(index, 150)?.id).toBe("t100-first");
    expect(findNearestTimePoint(index, 151)?.id).toBe("t200-first");
    expect(findNearestTimePoint(index, 0)?.id).toBe("t100-first");
    expect(findNearestTimePoint(index, 999)?.id).toBe("t300-first");
    expect(findNearestTimeIndex(index, Number.NaN)).toBe(-1);
  });

  test("supports viewport-constrained nearest lookup", () => {
    expect(findNearestTimePoint(index, 100, { start: 180, end: 320 })?.id).toBe(
      "t200-first",
    );
    expect(findNearestTimePoint(index, 250, { start: 320, end: 180 })?.id).toBe(
      "t200-first",
    );
    expect(findNearestTimeIndex(index, 250, { start: 210, end: 290 })).toBe(-1);
    expect(
      findNearestTimePoint(index, 250, { start: 210, end: 290 }),
    ).toBeNull();
  });
});

describe("insertTimeGapSentinels", () => {
  test("is opt-in and returns original array without mutation when disabled", () => {
    const points = [
      makePoint("p1", 0, { a: 10 }),
      makePoint("p2", 10_000, { a: 20 }),
    ];

    expect(insertTimeGapSentinels(points)).toBe(points);
    expect(insertTimeGapSentinels(points, { maxGapMs: null })).toBe(points);
    expect(insertTimeGapSentinels(points, { maxGapMs: 0 })).toBe(points);
    expect(insertTimeGapSentinels(points, { maxGapMs: -100 })).toBe(points);
  });

  test("inserts gap sentinels without mutating rows, treats zero as value, and honors bucketEnd", () => {
    const points = [
      makePoint("p1", 0, { a: 0, b: 1 }, 1000),
      makePoint("p2", 1000, { a: 5, b: 2 }, 2000),
      makePoint("p3", 5000, { a: 8, b: 3 }, 6000),
      makePoint("p4", 6500, { a: null, b: null }),
      makePoint("p5", 20_000, { a: 12, b: 4 }),
    ];

    const withGaps = insertTimeGapSentinels(points, {
      maxGapMs: 1500,
      metricKeys: ["a", "b"],
    });

    expect(points).toHaveLength(5);
    expect(withGaps).toHaveLength(6);

    const sentinel = withGaps[2];
    expect(sentinel !== undefined && isChartGapPoint(sentinel)).toBe(true);
    expect(sentinel?.timeMs).toBe(3500);
    expect(sentinel?.values).toEqual({ a: null, b: null });
    expect(withGaps[0]).toBe(points[0]);
    expect(withGaps[3]).toBe(points[2]);
  });
});

describe("projectTimeSeries extrema and spikes", () => {
  test("preserves multiseries off-grid spikes across 100k rows within 4 rows/pixel", () => {
    const total = 100_000;
    const raw: TestPoint[] = [];

    for (let i = 0; i < total; i += 1) {
      const t = i * 1000;
      const base = Math.sin(i / 500) * 10 + 50;
      const spikeB = i === 37_421 ? 9999 : base;
      const troughD = i === 71_889 ? -5000 : base;

      raw.push(
        makePoint(`row-${i}`, t, {
          a: base,
          b: spikeB,
          c: base * 0.5,
          d: troughD,
        }),
      );
    }

    const index = createSortedTimeIndex(raw);
    const widthPx = 400;

    const projected = projectTimeSeries(index, {
      widthPx,
      metricKeys: ["a", "b", "c", "d"],
    });

    expect(projected.downsampled).toBe(true);
    expect(projected.rawVisibleCount).toBe(total);
    expect(projected.dataRowCount).toBeLessThanOrEqual(widthPx * 4);
    expect(projected.gapSentinelCount).toBe(0);

    const ids = collectPointIds(projected.points);
    expect(ids.has("row-37421")).toBe(true);
    expect(ids.has("row-71889")).toBe(true);

    let prevTime = Number.NEGATIVE_INFINITY;

    for (const point of projected.points) {
      expect(point.timeMs).not.toBeNull();
      expect(point.timeMs ?? 0).toBeGreaterThanOrEqual(prevTime);
      prevTime = point.timeMs ?? prevTime;

      if (!isChartGapPoint(point)) {
        expect(Object.keys(point.values)).toEqual(["a", "b", "c", "d"]);
      }
    }
  });

  test("preserves range minKey and maxKey extremes under downsampling", () => {
    const raw: TestPoint[] = [];

    for (let i = 0; i < 4000; i += 1) {
      raw.push(
        makePoint(`r-${i}`, i * 60_000, {
          mid: 50,
          low: i === 1234 ? -250 : 40,
          high: i === 2987 ? 850 : 60,
        }),
      );
    }

    const index = createSortedTimeIndex(raw);

    const projected = projectTimeSeries(index, {
      widthPx: 100,
      metricKeys: ["low", "high", "mid"],
    });

    expect(projected.downsampled).toBe(true);
    expect(projected.dataRowCount).toBeLessThanOrEqual(400);

    const ids = collectPointIds(projected.points);
    expect(ids.has("r-1234")).toBe(true);
    expect(ids.has("r-2987")).toBe(true);
  });
});

describe("projectTimeSeries gap handling", () => {
  test("evaluates maxGapMs on raw adjacency so zoomed-out continuous data has zero false gaps while real outages break", () => {
    const raw: TestPoint[] = [];

    for (let i = 0; i < 2000; i += 1) {
      raw.push(makePoint(`pre-${i}`, i * 1000, { a: i % 10 }));
    }

    const outageEndMs = 1999 * 1000 + 3_600_000;

    for (let i = 0; i < 2000; i += 1) {
      raw.push(makePoint(`post-${i}`, outageEndMs + i * 1000, { a: i % 10 }));
    }

    const index = createSortedTimeIndex(raw);

    const projected = projectTimeSeries(index, {
      widthPx: 100,
      metricKeys: ["a"],
      maxGapMs: 5000,
    });

    expect(projected.downsampled).toBe(true);
    expect(projected.gapSentinelCount).toBe(1);

    const gapIdx = projected.points.findIndex((point) =>
      isChartGapPoint(point),
    );

    expect(gapIdx).toBeGreaterThan(0);

    const beforeGap = projected.points[gapIdx - 1];
    const afterGap = projected.points[gapIdx + 1];

    expect(
      beforeGap !== undefined && !isChartGapPoint(beforeGap) && beforeGap.id,
    ).toBe("pre-1999");
    expect(
      afterGap !== undefined && !isChartGapPoint(afterGap) && afterGap.id,
    ).toBe("post-0");
  });

  test("bounds dense alternating explicit nulls and dense maxGapMs gaps", () => {
    const alternatingNulls: TestPoint[] = [];
    const alternatingIntervals: TestPoint[] = [];

    for (let i = 0; i < 5000; i += 1) {
      alternatingNulls.push(
        makePoint(`n-${i}`, i * 1000, {
          a: i % 2 === 0 ? (i % 50) + 1 : null,
        }),
      );
      alternatingIntervals.push(
        makePoint(`g-${i}`, i * 10_000, { a: (i % 50) + 1 }),
      );
    }

    const widthPx = 80;

    const nullProj = projectTimeSeries(
      createSortedTimeIndex(alternatingNulls),
      {
        widthPx,
        metricKeys: ["a"],
      },
    );

    const gapProj = projectTimeSeries(
      createSortedTimeIndex(alternatingIntervals),
      {
        widthPx,
        metricKeys: ["a"],
        maxGapMs: 1000,
      },
    );

    expect(nullProj.dataRowCount).toBeLessThanOrEqual(widthPx * 4);
    expect(nullProj.points.some((point) => point.values.a === null)).toBe(true);
    expect(gapProj.dataRowCount).toBeLessThanOrEqual(widthPx * 4);
    expect(gapProj.gapSentinelCount).toBeGreaterThan(0);
    expect(gapProj.gapSentinelCount).toBeLessThanOrEqual(gapProj.dataRowCount);
  });
});

describe("projectTimeSeries explicit single-series nulls", () => {
  test("respects includeEdgeContext=false and preserves explicit single-series null without breaking sibling series", () => {
    const raw: TestPoint[] = [];

    for (let i = 0; i < 400; i += 1) {
      raw.push(
        makePoint(`m-${i}`, i * 1000, {
          a: 100,
          b: i === 200 ? null : 50,
        }),
      );
    }

    const index = createSortedTimeIndex(raw);

    const projected = projectTimeSeries(index, {
      viewport: { start: 100_000, end: 300_000 },
      widthPx: 10,
      metricKeys: ["a", "b"],
      includeEdgeContext: false,
    });

    expect(projected.downsampled).toBe(true);

    for (const point of projected.points) {
      expect(point.timeMs).toBeGreaterThanOrEqual(100_000);
      expect(point.timeMs).toBeLessThanOrEqual(300_000);
    }

    const nullRow = projected.points.find(
      (point) => !isChartGapPoint(point) && point.values.b === null,
    );

    expect(nullRow).toBeDefined();
    expect(nullRow?.values.a).toBe(100);
  });
});

describe("projectTimeSeries viewport edges and narrow bounds", () => {
  test("handles points outside viewport and crossing segments with optional gap sentinels", () => {
    const sparse = createSortedTimeIndex([
      makePoint("p0", 0, { a: 10 }),
      makePoint("p1", 1000, { a: 20 }),
      makePoint("p2", 5000, { a: 30 }),
    ]);

    const outsideRight = projectTimeSeries(sparse, {
      viewport: { start: 6000, end: 7000 },
      widthPx: 100,
      metricKeys: ["a"],
    });

    expect(outsideRight.points).toHaveLength(0);
    expect(outsideRight.rawVisibleCount).toBe(0);

    const crossing = projectTimeSeries(sparse, {
      viewport: { start: 2000, end: 4000 },
      widthPx: 100,
      metricKeys: ["a"],
    });

    expect(
      crossing.points.map((point) =>
        isChartGapPoint(point) ? "gap" : point.id,
      ),
    ).toEqual(["p1", "p2"]);

    const crossingGap = projectTimeSeries(sparse, {
      viewport: { start: 2000, end: 4000 },
      widthPx: 100,
      metricKeys: ["a"],
      maxGapMs: 1000,
    });

    expect(
      crossingGap.points.map((point) =>
        isChartGapPoint(point) ? "gap" : point.id,
      ),
    ).toEqual(["p1", "gap", "p2"]);
  });

  test("handles narrow viewports, single points, and duplicate-only spans", () => {
    const dense = createSortedTimeIndex(
      Array.from({ length: 1000 }, (_, i) =>
        makePoint(`d-${i}`, i * 100, { a: i, b: 1000 - i, c: i % 7 }),
      ),
    );

    const narrow = projectTimeSeries(dense, {
      widthPx: 1,
      metricKeys: ["a", "b", "c"],
    });

    expect(narrow.dataRowCount).toBeLessThanOrEqual(4);
    expect(narrow.dataRowCount).toBeGreaterThanOrEqual(2);

    const single = createSortedTimeIndex([makePoint("only", 42_000, { a: 7 })]);

    const singleProj = projectTimeSeries(single, {
      widthPx: 50,
      metricKeys: ["a"],
    });

    expect(singleProj.points).toHaveLength(1);
    expect(singleProj.downsampled).toBe(false);

    const allDuplicates = createSortedTimeIndex(
      Array.from({ length: 500 }, (_, i) =>
        makePoint(`dup-${i}`, 10_000, { a: i === 250 ? 999 : i % 5 }),
      ),
    );

    const dupProj = projectTimeSeries(allDuplicates, {
      widthPx: 10,
      metricKeys: ["a"],
    });

    expect(dupProj.downsampled).toBe(true);
    expect(dupProj.dataRowCount).toBeLessThanOrEqual(40);
    expect(collectPointIds(dupProj.points).has("dup-250")).toBe(true);
  });
});
