export type FixtureChartRow = Readonly<Record<string, string | number | null>>;

type FixtureReading = {
  timestamp: number;
  throughput: number | null;
  throughputPeak: number | null;
  throughputMin: number | null;
  p95Latency: number | null;
  errorRate: number | null;
};

type FixtureBucket = FixtureReading & { bucketEnd: number };

type FixtureIndexBounds = {
  firstIndex: number;
  lastIndex: number;
  total: number;
};

export interface FixtureChartRange {
  start: number;
  end: number;
}

export interface FixtureChartQuery extends FixtureChartRange {
  resolution: number;
  signal: AbortSignal;
}

export interface FixtureChartPageQuery extends FixtureChartRange {
  offset: number;
  limit: number;
  signal: AbortSignal;
}

export interface FixtureChartPage {
  rows: readonly FixtureChartRow[];
  total: number;
}

export interface FixtureChartDataSource {
  range: FixtureChartRange;
  load(query: FixtureChartQuery): Promise<readonly FixtureChartRow[]>;
  loadPage(query: FixtureChartPageQuery): Promise<FixtureChartPage>;
}

export interface ScaleFixtureWindow {
  readonly id: string;
  readonly label: string;
  readonly start: number;
  readonly end: number;
  readonly summary: string;
}

export interface ScaleFixtureMetadata {
  readonly mode: "analytic-synthetic";
  readonly workloadNotice: string;
  readonly originMs: number;
  readonly stepMs: number;
  readonly totalReadings: number;
  readonly range: FixtureChartRange;
  readonly maxResolution: number;
  readonly maxPageLimit: number;
  readonly gapWindows: readonly ScaleFixtureWindow[];
  readonly spikeWindows: readonly ScaleFixtureWindow[];
}

export const FIXTURE_ORIGIN_MS = Date.UTC(2026, 7, 1, 0, 0, 0);
export const FIXTURE_STEP_MS = 1000;
export const FIXTURE_TOTAL_READINGS = 10_368_000;

export const FIXTURE_END_MS =
  FIXTURE_ORIGIN_MS + (FIXTURE_TOTAL_READINGS - 1) * FIXTURE_STEP_MS;

export const FIXTURE_MAX_RESOLUTION = 1024;
export const FIXTURE_MAX_PAGE_LIMIT = 200;

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export const FIXTURE_RANGE: FixtureChartRange = {
  start: FIXTURE_ORIGIN_MS,
  end: FIXTURE_END_MS,
};

export const FIXTURE_GAP_WINDOWS: readonly ScaleFixtureWindow[] = [
  {
    id: "gap-collector-rollout",
    label: "Collector Rollout Pause",
    start: FIXTURE_ORIGIN_MS + 14 * DAY_MS + 3 * HOUR_MS,
    end: FIXTURE_ORIGIN_MS + 14 * DAY_MS + 3 * HOUR_MS + 25 * 60_000,
    summary: "25-minute telemetry collector upgrade with null readings.",
  },
  {
    id: "gap-region-failover",
    label: "EU-West Collector Drop",
    start: FIXTURE_ORIGIN_MS + 62 * DAY_MS + 11 * HOUR_MS + 10 * 60_000,
    end: FIXTURE_ORIGIN_MS + 62 * DAY_MS + 11 * HOUR_MS + 40 * 60_000,
    summary: "30-minute regional ingest gap during failover rehearsal.",
  },
  {
    id: "gap-recent-drain",
    label: "Recent Buffer Drain",
    start: FIXTURE_ORIGIN_MS + 118 * DAY_MS + 14 * HOUR_MS + 15 * 60_000,
    end: FIXTURE_ORIGIN_MS + 118 * DAY_MS + 14 * HOUR_MS + 35 * 60_000,
    summary:
      "20-minute collector buffer drain in the recent inspection window.",
  },
];

export const FIXTURE_SPIKE_WINDOWS: readonly ScaleFixtureWindow[] = [
  {
    id: "spike-cache-stampede",
    label: "Cache Stampede",
    start: FIXTURE_ORIGIN_MS + 21 * DAY_MS + 16 * HOUR_MS,
    end: FIXTURE_ORIGIN_MS + 21 * DAY_MS + 16 * HOUR_MS + 18 * 60_000,
    summary: "2.3x throughput surge and 290ms p95 latency spike.",
  },
  {
    id: "spike-retry-storm",
    label: "Webhook Retry Storm",
    start: FIXTURE_ORIGIN_MS + 79 * DAY_MS + 9 * HOUR_MS + 20 * 60_000,
    end: FIXTURE_ORIGIN_MS + 79 * DAY_MS + 9 * HOUR_MS + 42 * 60_000,
    summary: "2.1x request spike with elevated 5xx error rate.",
  },
  {
    id: "spike-release-surge",
    label: "Release Traffic Surge",
    start: FIXTURE_ORIGIN_MS + 118 * DAY_MS + 16 * HOUR_MS + 5 * 60_000,
    end: FIXTURE_ORIGIN_MS + 118 * DAY_MS + 16 * HOUR_MS + 25 * 60_000,
    summary: "2.2x edge throughput burst during client rollout.",
  },
];

export const SCALE_FIXTURE_METADATA: ScaleFixtureMetadata = {
  mode: "analytic-synthetic",
  workloadNotice:
    "Deterministic O(1) analytic synthetic fixture over 10,368,000 logical 1-second readings. Exercises bounded projections and exact pagination without allocating or scanning a persisted 10M-row dataset.",
  originMs: FIXTURE_ORIGIN_MS,
  stepMs: FIXTURE_STEP_MS,
  totalReadings: FIXTURE_TOTAL_READINGS,
  range: FIXTURE_RANGE,
  maxResolution: FIXTURE_MAX_RESOLUTION,
  maxPageLimit: FIXTURE_MAX_PAGE_LIMIT,
  gapWindows: FIXTURE_GAP_WINDOWS,
  spikeWindows: FIXTURE_SPIKE_WINDOWS,
};

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException("Chart query aborted", "AbortError");
  }
}

function deterministicUnitNoise(index: number, salt: number): number {
  let hash = (index ^ salt) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85_eb_ca_6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2_b2_ae_35) >>> 0;
  hash = (hash ^ (hash >>> 16)) >>> 0;

  return hash / 0xff_ff_ff_ff;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;

  return Math.round(value * factor) / factor;
}

function findContainingWindow(
  timestamp: number,
  windows: readonly ScaleFixtureWindow[],
): ScaleFixtureWindow | null {
  for (const win of windows) {
    if (timestamp >= win.start && timestamp <= win.end) {
      return win;
    }
  }

  return null;
}

function findOverlappingWindow(
  start: number,
  end: number,
  windows: readonly ScaleFixtureWindow[],
): ScaleFixtureWindow | null {
  for (const win of windows) {
    if (start <= win.end && end >= win.start) {
      return win;
    }
  }

  return null;
}

function isCoveredByGap(start: number, end: number): boolean {
  for (const win of FIXTURE_GAP_WINDOWS) {
    if (start >= win.start && end <= win.end) {
      return true;
    }
  }

  return false;
}

function spikeIntensityAt(timestamp: number): number {
  const win = findContainingWindow(timestamp, FIXTURE_SPIKE_WINDOWS);

  if (win === null) {
    return 0;
  }

  const span = Math.max(1, win.end - win.start);
  const progress = (timestamp - win.start) / span;

  return Math.sin(progress * Math.PI);
}

export function evaluateReadingAtIndex(index: number): FixtureReading {
  const clampedIndex = Math.min(
    FIXTURE_TOTAL_READINGS - 1,
    Math.max(0, Math.floor(index)),
  );

  const timestamp = FIXTURE_ORIGIN_MS + clampedIndex * FIXTURE_STEP_MS;

  if (findContainingWindow(timestamp, FIXTURE_GAP_WINDOWS) !== null) {
    return {
      timestamp,
      throughput: null,
      throughputPeak: null,
      throughputMin: null,
      p95Latency: null,
      errorRate: null,
    };
  }

  const dayPhase = ((clampedIndex % 86_400) / 86_400) * Math.PI * 2;
  const weekPhase = ((clampedIndex % 604_800) / 604_800) * Math.PI * 2;
  const diurnal = 0.65 + 0.35 * Math.sin(dayPhase - Math.PI / 2);
  const weekly = 0.92 + 0.08 * Math.cos(weekPhase);
  const spike = spikeIntensityAt(timestamp);

  const noiseThroughput =
    (deterministicUnitNoise(clampedIndex, 0x1f_12_3b_b5) - 0.5) * 140;

  const noiseLatency =
    (deterministicUnitNoise(clampedIndex, 0x5c_4b_2a_19) - 0.5) * 6;

  const noiseError = deterministicUnitNoise(clampedIndex, 0x7a_9d_3e_41) * 0.14;

  const baseThroughput = 2450 * diurnal * weekly;

  const throughput = roundTo(
    Math.max(120, baseThroughput * (1 + spike * 1.25) + noiseThroughput),
    0,
  );

  const p95Latency = roundTo(
    Math.max(14, 34 + diurnal * 24 + spike * 235 + noiseLatency),
    1,
  );

  const errorRate = roundTo(Math.max(0.02, 0.11 + spike * 4.6 + noiseError), 2);

  return {
    timestamp,
    throughput,
    throughputPeak: throughput,
    throughputMin: throughput,
    p95Latency,
    errorRate,
  };
}

function clampRangeToFixture(
  range: FixtureChartRange,
): FixtureChartRange | null {
  const start = Math.max(FIXTURE_ORIGIN_MS, Math.min(range.start, range.end));
  const end = Math.min(FIXTURE_END_MS, Math.max(range.start, range.end));

  if (start > end) {
    return null;
  }

  return { start, end };
}

function indexBoundsForRange(range: FixtureChartRange): FixtureIndexBounds {
  const clamped = clampRangeToFixture(range);

  if (clamped === null) {
    return { firstIndex: 0, lastIndex: -1, total: 0 };
  }

  const firstIndex = Math.ceil(
    (clamped.start - FIXTURE_ORIGIN_MS) / FIXTURE_STEP_MS,
  );

  const lastIndex = Math.floor(
    (clamped.end - FIXTURE_ORIGIN_MS) / FIXTURE_STEP_MS,
  );

  const safeFirst = Math.max(0, firstIndex);
  const safeLast = Math.min(FIXTURE_TOTAL_READINGS - 1, lastIndex);

  if (safeFirst > safeLast) {
    return { firstIndex: safeFirst, lastIndex: safeLast, total: 0 };
  }

  return {
    firstIndex: safeFirst,
    lastIndex: safeLast,
    total: safeLast - safeFirst + 1,
  };
}

function bucketSampleIndices(
  bucketStart: number,
  bucketEnd: number,
  spikeOverlap: ScaleFixtureWindow | null,
) {
  const sampleIndices = new Set<number>();
  const sampleCount = 5;

  for (let s = 0; s < sampleCount; s += 1) {
    const ratio = s / (sampleCount - 1);

    const sampleMs = Math.round(
      bucketStart + (bucketEnd - bucketStart) * ratio,
    );

    const idx = Math.floor((sampleMs - FIXTURE_ORIGIN_MS) / FIXTURE_STEP_MS);
    sampleIndices.add(Math.min(FIXTURE_TOTAL_READINGS - 1, Math.max(0, idx)));
  }

  if (spikeOverlap !== null) {
    const peakMs = Math.min(
      bucketEnd,
      Math.max(
        bucketStart,
        Math.round((spikeOverlap.start + spikeOverlap.end) / 2),
      ),
    );

    const peakIdx = Math.floor((peakMs - FIXTURE_ORIGIN_MS) / FIXTURE_STEP_MS);
    sampleIndices.add(
      Math.min(FIXTURE_TOTAL_READINGS - 1, Math.max(0, peakIdx)),
    );
  }

  return sampleIndices;
}

function emptyBucket(timestamp: number, bucketEnd: number): FixtureBucket {
  return {
    timestamp,
    bucketEnd,
    throughput: null,
    throughputPeak: null,
    throughputMin: null,
    p95Latency: null,
    errorRate: null,
  };
}

function summarizeBucket(
  bucketStart: number,
  bucketEnd: number,
): FixtureBucket {
  if (isCoveredByGap(bucketStart, bucketEnd)) {
    return emptyBucket(bucketStart, bucketEnd);
  }

  const spike = findOverlappingWindow(
    bucketStart,
    bucketEnd,
    FIXTURE_SPIKE_WINDOWS,
  );

  const indices = bucketSampleIndices(bucketStart, bucketEnd, spike);
  let throughputSum = 0;
  let throughputCount = 0;
  let maxLatency = 0;
  let maxError = 0;
  let peakThroughput = 0;
  let minThroughput = Number.POSITIVE_INFINITY;

  for (const idx of indices) {
    const row = evaluateReadingAtIndex(idx);
    const throughput = row.throughput;
    const p95Latency = row.p95Latency;
    const errorRate = row.errorRate;

    if (throughput === null || p95Latency === null || errorRate === null)
      continue;

    throughputSum += throughput;
    throughputCount += 1;
    peakThroughput = Math.max(peakThroughput, throughput);
    minThroughput = Math.min(minThroughput, throughput);
    maxLatency = Math.max(maxLatency, p95Latency);
    maxError = Math.max(maxError, errorRate);
  }

  if (throughputCount === 0) {
    return emptyBucket(bucketStart, bucketEnd);
  }

  const reportedThroughput =
    spike === null
      ? roundTo(throughputSum / throughputCount, 0)
      : peakThroughput;

  return {
    timestamp: bucketStart,
    bucketEnd,
    throughput: reportedThroughput,
    throughputPeak: peakThroughput,
    throughputMin: minThroughput,
    p95Latency: roundTo(maxLatency, 1),
    errorRate: roundTo(maxError, 2),
  };
}

export function queryScaleFixtureProjection(
  query: Omit<FixtureChartQuery, "signal">,
): readonly FixtureChartRow[] {
  const bounds = indexBoundsForRange(query);

  if (bounds.total === 0) {
    return [];
  }

  const safeResolution = Math.min(
    FIXTURE_MAX_RESOLUTION,
    Math.max(1, Math.floor(query.resolution)),
  );

  if (bounds.total <= safeResolution) {
    const rows: FixtureChartRow[] = [];

    for (let idx = bounds.firstIndex; idx <= bounds.lastIndex; idx += 1) {
      const row = evaluateReadingAtIndex(idx);
      rows.push(row);
    }

    return rows;
  }

  const clampedStart = FIXTURE_ORIGIN_MS + bounds.firstIndex * FIXTURE_STEP_MS;
  const clampedEnd = FIXTURE_ORIGIN_MS + bounds.lastIndex * FIXTURE_STEP_MS;
  const totalSpan = Math.max(1, clampedEnd - clampedStart);
  const bucketSpan = totalSpan / safeResolution;
  const rows: FixtureChartRow[] = [];

  for (let b = 0; b < safeResolution; b += 1) {
    const bucketStart = Math.round(clampedStart + b * bucketSpan);

    const bucketEnd =
      b === safeResolution - 1
        ? clampedEnd
        : Math.max(
            bucketStart,
            Math.round(clampedStart + (b + 1) * bucketSpan) - 1,
          );

    rows.push(summarizeBucket(bucketStart, bucketEnd));
  }

  return rows;
}

export function queryScaleFixturePage(
  query: Omit<FixtureChartPageQuery, "signal">,
): FixtureChartPage {
  const bounds = indexBoundsForRange(query);

  if (bounds.total === 0) {
    return { rows: [], total: 0 };
  }

  const safeOffset = Math.max(0, Math.floor(query.offset));

  const safeLimit = Math.min(
    FIXTURE_MAX_PAGE_LIMIT,
    Math.max(1, Math.floor(query.limit)),
  );

  if (safeOffset >= bounds.total) {
    return { rows: [], total: bounds.total };
  }

  const pageStart = bounds.firstIndex + safeOffset;
  const pageEnd = Math.min(bounds.lastIndex, pageStart + safeLimit - 1);
  const rows: FixtureChartRow[] = [];

  for (let idx = pageStart; idx <= pageEnd; idx += 1) {
    rows.push(evaluateReadingAtIndex(idx));
  }

  return { rows, total: bounds.total };
}

export interface AnalyticSourceOptions {
  readonly simulatedDelayMs?: number;
  readonly onLoad?: (stats: {
    requestedResolution: number;
    returnedRows: number;
    start: number;
    end: number;
  }) => void;
}

function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) {
    throwIfAborted(signal);

    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Chart query aborted", "AbortError"));

      return;
    }

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", handleAbort);
      resolve();
    }, ms);

    const handleAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Chart query aborted", "AbortError"));
    };

    signal.addEventListener("abort", handleAbort, { once: true });
  });
}

export function createAnalyticChartSource(
  options: AnalyticSourceOptions = {},
): FixtureChartDataSource {
  const delayMs = options.simulatedDelayMs ?? 0;

  return {
    range: FIXTURE_RANGE,
    async load(query: FixtureChartQuery): Promise<readonly FixtureChartRow[]> {
      await waitWithAbort(delayMs, query.signal);
      throwIfAborted(query.signal);
      const rows = queryScaleFixtureProjection(query);
      options.onLoad?.({
        requestedResolution: query.resolution,
        returnedRows: rows.length,
        start: query.start,
        end: query.end,
      });

      return rows;
    },
    async loadPage(query: FixtureChartPageQuery): Promise<FixtureChartPage> {
      await waitWithAbort(delayMs, query.signal);
      throwIfAborted(query.signal);

      return queryScaleFixturePage(query);
    },
  };
}

export function createRemoteChartSource(
  baseUrl: string,
  range: FixtureChartRange = FIXTURE_RANGE,
): FixtureChartDataSource {
  const normalizedBase = baseUrl.replace(/\/+$/, "");

  return {
    range,
    async load(query: FixtureChartQuery): Promise<readonly FixtureChartRow[]> {
      const params = new URLSearchParams({
        start: String(Math.round(query.start)),
        end: String(Math.round(query.end)),
        resolution: String(Math.round(query.resolution)),
      });

      const response = await fetch(
        `${normalizedBase}/chart/query?${params.toString()}`,
        { signal: query.signal },
      );

      if (!response.ok) {
        throw new Error(`Chart fixture server returned ${response.status}`);
      }

      const { fixtureProjectionSchema } =
        await import("./chart-fixture-response");

      return fixtureProjectionSchema.parse(await response.json()).rows;
    },
    async loadPage(query: FixtureChartPageQuery): Promise<FixtureChartPage> {
      const params = new URLSearchParams({
        start: String(Math.round(query.start)),
        end: String(Math.round(query.end)),
        offset: String(Math.round(query.offset)),
        limit: String(Math.round(query.limit)),
      });

      const response = await fetch(
        `${normalizedBase}/chart/page?${params.toString()}`,
        { signal: query.signal },
      );

      if (!response.ok) {
        throw new Error(`Chart fixture server returned ${response.status}`);
      }

      const { fixturePageSchema } = await import("./chart-fixture-response");

      return fixturePageSchema.parse(await response.json());
    },
  };
}
