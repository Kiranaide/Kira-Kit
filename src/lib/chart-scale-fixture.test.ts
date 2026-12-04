import { describe, expect, it } from "bun:test";
import {
  FIXTURE_GAP_WINDOWS,
  FIXTURE_MAX_PAGE_LIMIT,
  FIXTURE_MAX_RESOLUTION,
  FIXTURE_ORIGIN_MS,
  FIXTURE_RANGE,
  FIXTURE_SPIKE_WINDOWS,
  FIXTURE_STEP_MS,
  FIXTURE_TOTAL_READINGS,
  SCALE_FIXTURE_METADATA,
  createAnalyticChartSource,
  createRemoteChartSource,
  evaluateReadingAtIndex,
  queryScaleFixturePage,
  queryScaleFixtureProjection,
} from "@/lib/chart-scale-fixture";
import { startChartFixtureServer } from "../../scripts/chart-fixture-server";

describe("chart-scale-fixture", () => {
  it("exposes 10M+ reproducible logical readings with analytic metadata", () => {
    expect(FIXTURE_TOTAL_READINGS).toBeGreaterThanOrEqual(10_000_000);
    expect(SCALE_FIXTURE_METADATA.mode).toBe("analytic-synthetic");
    expect(SCALE_FIXTURE_METADATA.workloadNotice).toContain("analytic");
    expect(FIXTURE_RANGE.end - FIXTURE_RANGE.start).toBe(
      (FIXTURE_TOTAL_READINGS - 1) * FIXTURE_STEP_MS,
    );
  });

  it("returns bounded projections across the full 10.368M-reading range", () => {
    const rows = queryScaleFixtureProjection({
      start: FIXTURE_RANGE.start,
      end: FIXTURE_RANGE.end,
      resolution: 240,
    });

    expect(rows.length).toBe(240);
    expect(rows[0]?.timestamp).toBe(FIXTURE_RANGE.start);
    expect(rows[rows.length - 1]?.bucketEnd).toBe(FIXTURE_RANGE.end);

    const capped = queryScaleFixtureProjection({
      start: FIXTURE_RANGE.start,
      end: FIXTURE_RANGE.end,
      resolution: 50_000,
    });

    expect(capped.length).toBe(FIXTURE_MAX_RESOLUTION);
  });

  it("preserves null readings inside gap windows and elevated spikes inside spike windows", () => {
    const gap = FIXTURE_GAP_WINDOWS[0];
    expect(gap).toBeDefined();

    if (gap === undefined) return;

    const gapProjection = queryScaleFixtureProjection({
      start: gap.start,
      end: gap.end,
      resolution: 20,
    });

    expect(gapProjection.length).toBe(20);

    for (const row of gapProjection) {
      expect(row.throughput).toBeNull();
      expect(row.p95Latency).toBeNull();
      expect(row.errorRate).toBeNull();
    }

    const spike = FIXTURE_SPIKE_WINDOWS[0];
    expect(spike).toBeDefined();

    if (spike === undefined) return;

    const spikeMidIndex = Math.floor(
      ((spike.start + spike.end) / 2 - FIXTURE_ORIGIN_MS) / FIXTURE_STEP_MS,
    );

    const spikeRow = evaluateReadingAtIndex(spikeMidIndex);
    expect(spikeRow.p95Latency ?? 0).toBeGreaterThan(200);

    const [bucket] = queryScaleFixtureProjection({
      start: spike.start,
      end: spike.end,
      resolution: 1,
    });

    expect(bucket?.p95Latency ?? 0).toBeGreaterThan(200);
    expect(Number(bucket?.throughputPeak)).toBeGreaterThan(
      Number(bucket?.throughputMin),
    );
  });

  it("returns exact paginated readings matching direct index evaluation", () => {
    const page = queryScaleFixturePage({
      start: FIXTURE_RANGE.start,
      end: FIXTURE_RANGE.end,
      offset: 5_000_000,
      limit: 10,
    });

    expect(page.total).toBe(FIXTURE_TOTAL_READINGS);
    expect(page.rows.length).toBe(10);
    expect(page.rows[0]).toEqual(evaluateReadingAtIndex(5_000_000));
    expect(page.rows[9]).toEqual(evaluateReadingAtIndex(5_000_009));

    const capped = queryScaleFixturePage({
      start: FIXTURE_RANGE.start,
      end: FIXTURE_RANGE.end,
      offset: 0,
      limit: 9999,
    });

    expect(capped.rows.length).toBe(FIXTURE_MAX_PAGE_LIMIT);
  });
});

describe("chart-scale-fixture data sources", () => {
  it("honors AbortSignal on createAnalyticChartSource", async () => {
    const source = createAnalyticChartSource();
    const controller = new AbortController();
    controller.abort();

    await expect(
      source.load({
        start: FIXTURE_RANGE.start,
        end: FIXTURE_RANGE.end,
        resolution: 64,
        signal: controller.signal,
      }),
    ).rejects.toThrow("Chart query aborted");
  });

  it("serves identical projections and pages over the Bun fixture server", async () => {
    const server = startChartFixtureServer(0);

    try {
      const baseUrl = `http://127.0.0.1:${server.port}`;
      const remote = createRemoteChartSource(baseUrl);
      const controller = new AbortController();

      const healthRes = await fetch(`${baseUrl}/health`);
      expect(healthRes.status).toBe(200);
      const health: unknown = await healthRes.json();
      expect(health).toMatchObject({
        ok: true,
        mode: "analytic-synthetic",
        totalReadings: FIXTURE_TOTAL_READINGS,
      });

      const remoteRows = await remote.load({
        start: FIXTURE_RANGE.start,
        end: FIXTURE_RANGE.start + 3_600_000,
        resolution: 30,
        signal: controller.signal,
      });

      const localRows = queryScaleFixtureProjection({
        start: FIXTURE_RANGE.start,
        end: FIXTURE_RANGE.start + 3_600_000,
        resolution: 30,
      });

      expect(remoteRows).toEqual(localRows);

      const remotePage = await remote.loadPage({
        start: FIXTURE_RANGE.start,
        end: FIXTURE_RANGE.end,
        offset: 120,
        limit: 5,
        signal: controller.signal,
      });

      const localPage = queryScaleFixturePage({
        start: FIXTURE_RANGE.start,
        end: FIXTURE_RANGE.end,
        offset: 120,
        limit: 5,
      });

      expect(remotePage).toEqual(localPage);
    } finally {
      server.stop(true);
    }
  });
});
