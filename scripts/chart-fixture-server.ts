import {
  FIXTURE_RANGE,
  SCALE_FIXTURE_METADATA,
  queryScaleFixturePage,
  queryScaleFixtureProjection,
} from "../src/lib/chart-scale-fixture";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
  "cache-control": "no-store",
  "content-type": "application/json; charset=utf-8",
};

type FixtureResponseBody =
  | ({ ok: true } & typeof SCALE_FIXTURE_METADATA)
  | { error: string }
  | {
      rows: ReturnType<typeof queryScaleFixtureProjection>;
      meta: ProjectionMetadata;
    }
  | (ReturnType<typeof queryScaleFixturePage> & { meta: PageMetadata });

interface ProjectionMetadata {
  mode: string;
  totalReadings: number;
  returnedRows: number;
  start: number;
  end: number;
  resolution: number;
}

interface PageMetadata {
  mode: string;
  offset: number;
  limit: number;
}

function jsonResponse(body: FixtureResponseBody, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: CORS_HEADERS,
  });
}

function parseFiniteParam(
  params: URLSearchParams,
  name: string,
  fallback: number,
): number | null {
  const raw = params.get(name);

  if (raw === null || raw.trim() === "") {
    return fallback;
  }

  const parsed = Number(raw);

  return Number.isFinite(parsed) ? parsed : null;
}

function handleQueryRequest(params: URLSearchParams): Response {
  const start = parseFiniteParam(params, "start", FIXTURE_RANGE.start);
  const end = parseFiniteParam(params, "end", FIXTURE_RANGE.end);
  const resolution = parseFiniteParam(params, "resolution", 240);

  if (start === null || end === null || resolution === null) {
    return jsonResponse(
      { error: "start, end, and resolution must be finite numbers" },
      400,
    );
  }

  const rows = queryScaleFixtureProjection({ start, end, resolution });

  return jsonResponse({
    rows,
    meta: {
      mode: SCALE_FIXTURE_METADATA.mode,
      totalReadings: SCALE_FIXTURE_METADATA.totalReadings,
      returnedRows: rows.length,
      start,
      end,
      resolution,
    },
  });
}

function handlePageRequest(params: URLSearchParams): Response {
  const start = parseFiniteParam(params, "start", FIXTURE_RANGE.start);
  const end = parseFiniteParam(params, "end", FIXTURE_RANGE.end);
  const offset = parseFiniteParam(params, "offset", 0);
  const limit = parseFiniteParam(params, "limit", 25);

  if (start === null || end === null || offset === null || limit === null) {
    return jsonResponse(
      { error: "start, end, offset, and limit must be finite numbers" },
      400,
    );
  }

  const page = queryScaleFixturePage({ start, end, offset, limit });

  return jsonResponse({
    rows: page.rows,
    total: page.total,
    meta: {
      mode: SCALE_FIXTURE_METADATA.mode,
      offset,
      limit,
    },
  });
}

export function handleChartFixtureRequest(request: Request): Response {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const url = new URL(request.url);

  if (url.pathname === "/health" || url.pathname === "/meta") {
    return jsonResponse({ ok: true, ...SCALE_FIXTURE_METADATA });
  }

  if (url.pathname === "/chart/query") {
    return handleQueryRequest(url.searchParams);
  }

  if (url.pathname === "/chart/page") {
    return handlePageRequest(url.searchParams);
  }

  return jsonResponse({ error: "Not found" }, 404);
}

export function startChartFixtureServer(port = 4318) {
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    fetch: handleChartFixtureRequest,
  });
}

if (import.meta.main) {
  const envPort = Number(process.env.PORT ?? "4318");
  const port = Number.isFinite(envPort) && envPort > 0 ? envPort : 4318;
  const server = startChartFixtureServer(port);
  console.log(
    `[chart-fixture-server] listening on http://localhost:${server.port} (${SCALE_FIXTURE_METADATA.mode}, ${SCALE_FIXTURE_METADATA.totalReadings.toLocaleString("en-US")} logical readings)`,
  );
}
