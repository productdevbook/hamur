import { DiagnosticError, diagnostic } from "../../shared/diagnostic-link.ts"
import { afterEach, expect, jest, spyOn, test } from "bun:test"
import { createLogger, type LogRecord } from "../../log/index.ts"
import {
  createMetricRegistry,
  createServerMetrics,
  DEFAULT_BUCKETS,
  MAX_ATTRIBUTE_SETS,
  useMetrics,
  type MetricsSnapshot,
} from "./metrics.ts"

afterEach(() => {
  jest.useRealTimers()
})

const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

const quietLog = () => {
  const records: LogRecord[] = []
  return {
    log: createLogger({ sink: { write: (record) => void records.push(record) } }),
    warnings: () => records.filter((record) => record.level === "warn").map((record) => record.msg),
  }
}

test("counter, histogram and gauge points carry their attributes, in any key order", () => {
  const registry = createMetricRegistry(() => 1000)
  const jobs = registry.counter("jobs.done", { description: "Jobs done.", unit: "{job}" })
  jobs.add(2, { queue: "a", retry: false })
  jobs.add(3, { retry: false, queue: "a" })
  jobs.add(1, { queue: "b" })
  jobs.add(-1, { queue: "a" })
  jobs.add(Number.NaN, { queue: "a" })
  const query = registry.histogram("db.query.duration", { unit: "s", buckets: [0.5, 1] })
  query.record(0.25, { table: "users" })
  query.record(0.5, { table: "users" })
  query.record(5, { table: "users" })
  const pool = registry.gauge("pool.size")
  pool.set(4)
  pool.set(7)
  pool.set(2, { db: "replica" })
  expect(registry.snapshot()).toEqual({
    start: 1000,
    time: 1000,
    metrics: [
      {
        name: "jobs.done",
        description: "Jobs done.",
        unit: "{job}",
        type: "counter",
        points: [
          { attributes: { queue: "a", retry: false }, value: 5 },
          { attributes: { queue: "b" }, value: 1 },
        ],
      },
      {
        name: "db.query.duration",
        description: "",
        unit: "s",
        type: "histogram",
        points: [{ attributes: { table: "users" }, sum: 5.75, count: 3, bounds: [0.5, 1], buckets: [2, 0, 1] }],
      },
      {
        name: "pool.size",
        description: "",
        unit: "",
        type: "gauge",
        points: [
          { attributes: {}, value: 7 },
          { attributes: { db: "replica" }, value: 2 },
        ],
      },
    ],
  })
})

test("the same name twice returns one instrument; another type, a bad name or bad buckets throw a TypeError", () => {
  const registry = createMetricRegistry()
  const first = registry.counter("orders.created")
  expect(registry.counter("orders.created")).toBe(first)
  expect(() => registry.histogram("orders.created")).toThrow(
    diagnostic("HAMUR_E2420", 'metric "orders.created" is a counter, not a histogram'),
  )
  for (const name of ["", "1abc", "has space", "a".repeat(256), "ünits", "a:b"])
    expect(() => registry.gauge(name)).toThrow(DiagnosticError)
  expect(() => registry.gauge("a/b-c_d.e")).not.toThrow()
  for (const buckets of [[], [1, 1], [2, 1], [Number.NaN]])
    expect(() => registry.histogram(`h${buckets.length}${String(buckets[0])}`, { buckets })).toThrow(DiagnosticError)
  expect(registry.histogram("default.buckets").record).toBeFunction()
  expect(registry.snapshot().metrics.find((metric) => metric.name === "default.buckets")).toEqual({
    name: "default.buckets",
    description: "",
    unit: "",
    type: "histogram",
    points: [],
  })
})

test("the 2001st attribute set folds into one otel.metric.overflow: true point", () => {
  const registry = createMetricRegistry()
  const hits = registry.counter("hits")
  for (let i = 0; i < MAX_ATTRIBUTE_SETS; i++) hits.add(1, { user: i })
  hits.add(1, { user: 2000 })
  hits.add(2, { user: 2001 })
  hits.add(1, { user: 0 })
  const points = registry.snapshot().metrics[0]!.points
  expect(points).toHaveLength(MAX_ATTRIBUTE_SETS + 1)
  expect(points[0]).toEqual({ attributes: { user: 0 }, value: 2 })
  expect(points.at(-1)).toEqual({ attributes: { "otel.metric.overflow": true }, value: 3 })
})

test("off, useMetrics() hands out shared no-op instruments that keep nothing", async () => {
  const script = `
    import { useMetrics, NOOP_METRICS } from ${JSON.stringify(import.meta.dir + "/metrics.ts")};
    const metrics = useMetrics();
    const counter = metrics.counter("bad name");
    counter.add(1, { a: 1 });
    metrics.histogram("x").record(1);
    metrics.gauge("y").set(1);
    console.log(JSON.stringify([metrics === NOOP_METRICS, Object.isFrozen(counter), metrics.counter("other") === counter, Object.keys(counter)]));
  `
  const run = Bun.spawnSync([process.execPath, "-e", script])
  expect(run.stderr.toString()).toBe("")
  expect(JSON.parse(run.stdout.toString())).toEqual([true, true, true, ["add"]])
})

test("createServerMetrics records the request histogram by method, route and status, the active gauge, and makes useMetrics() reach its registry", () => {
  const { log } = quietLog()
  const metrics = createServerMetrics({ prometheus: { token: false } }, { baseURL: "/", env: {}, log })
  useMetrics().counter("app.signups").add(1)
  metrics.begin()
  metrics.begin()
  metrics.end("GET", "/api/hello", 200, 0.003)
  metrics.end("GET", "/api/hello", 200, 0.02)
  metrics.begin()
  metrics.end("BREW", undefined, 404, 0.001)
  metrics.begin()
  const body = metrics.scrape(new Request("http://localhost/_hamur/metrics"))
  expect(body.status).toBe(200)
  return body.text().then((text) => {
    expect(text).toContain(
      'http_server_request_duration_seconds_count{http_request_method="GET",http_route="/api/hello",http_response_status_code="200"} 2',
    )
    expect(text).toContain(
      'http_server_request_duration_seconds_bucket{http_request_method="GET",http_route="/api/hello",http_response_status_code="200",le="0.005"} 1',
    )
    expect(text).toContain(
      'http_server_request_duration_seconds_count{http_request_method="_OTHER",http_response_status_code="404"} 1',
    )
    expect(text).toContain("http_server_active_requests 1")
    expect(text).toContain("app_signups_total 1")
  })
})

test("the endpoint path joins app.baseURL and matches the path only, query allowed", () => {
  const { log } = quietLog()
  const metrics = createServerMetrics({ prometheus: { token: "t" } }, { baseURL: "/app/", env: {}, log })
  expect(metrics.matches("http://localhost/app/_hamur/metrics")).toBe(true)
  expect(metrics.matches("http://localhost/app/_hamur/metrics?x=1")).toBe(true)
  expect(metrics.matches("http://localhost/_hamur/metrics")).toBe(false)
  expect(metrics.matches("http://localhost/app/_hamur/metricsx")).toBe(false)
  expect(metrics.matches("http://localhost/app/_hamur/metrics/")).toBe(false)
  const custom = createServerMetrics({ prometheus: { path: "/stats", token: "t" } }, { baseURL: "/app", env: {}, log })
  expect(custom.matches("http://localhost/app/stats")).toBe(true)
  expect(createServerMetrics(true, { baseURL: "/", env: {}, log }).matches("http://localhost/_hamur/metrics")).toBe(
    false,
  )
})

test("addMetricExporter gets a cumulative snapshot every interval and once at close; a failing exporter warns", async () => {
  jest.useFakeTimers()
  const { log, warnings } = quietLog()
  let clock = 5000
  const metrics = createServerMetrics({ interval: 1000 }, { baseURL: "/", env: {}, log, now: () => clock })
  const seen: MetricsSnapshot[] = []
  let shutdown = 0
  metrics.addExporter({ export: async (snapshot) => void seen.push(snapshot), shutdown: async () => void shutdown++ })
  const removeFailing = metrics.addExporter({ export: async () => Promise.reject(new Error("collector down")) })
  const count = (snapshot: MetricsSnapshot) =>
    snapshot.metrics.find((metric) => metric.name === "http.server.request.duration")!.points[0]?.count ?? 0
  metrics.begin()
  metrics.end("GET", "/", 200, 0.01)
  jest.advanceTimersByTime(999)
  await settle()
  expect(seen).toHaveLength(0)
  clock = 6000
  jest.advanceTimersByTime(1)
  await settle()
  expect(seen.map((snapshot) => [snapshot.start, snapshot.time, count(snapshot)])).toEqual([[5000, 6000, 1]])
  expect(warnings()).toEqual(["metrics: export failed: collector down"])
  removeFailing()
  metrics.begin()
  metrics.end("GET", "/", 200, 0.01)
  clock = 7000
  jest.advanceTimersByTime(1000)
  await settle()
  expect(seen.map(count)).toEqual([1, 2])
  await metrics.close()
  expect(seen.map(count)).toEqual([1, 2, 2])
  expect(shutdown).toBe(1)
  jest.advanceTimersByTime(5000)
  await settle()
  expect(seen).toHaveLength(3)
  expect(DEFAULT_BUCKETS).toHaveLength(14)
})

test("the OTLP metric exporter ends by its own timeout, which may be longer than 10000 ms", async () => {
  jest.useFakeTimers()
  const original = globalThis.fetch
  let sent = 0
  globalThis.fetch = (() => {
    sent++
    return new Promise<Response>((resolve) => setTimeout(() => resolve(new Response(null)), 15_000))
  }) as unknown as typeof fetch
  try {
    const { log, warnings } = quietLog()
    const metrics = createServerMetrics(
      { otlp: { endpoint: "http://localhost/v1/metrics", timeout: 30_000 } },
      { baseURL: "/", env: {}, log },
    )
    metrics.begin()
    metrics.end("GET", "/", 200, 0.01)
    const closed = metrics.close()
    await settle()
    jest.advanceTimersByTime(15_000)
    await closed
    expect(sent).toBe(1)
    expect(warnings()).toEqual([])
  } finally {
    globalThis.fetch = original
  }
})

test("a bad metric name and bad buckets carry their codes", () => {
  const registry = createMetricRegistry()
  expect(() => registry.gauge("1abc")).toThrow(
    diagnostic("HAMUR_E2419", 'metric name must match /^[A-Za-z][A-Za-z0-9_./-]{0,254}$/ (got "1abc")'),
  )
  expect(() => registry.histogram("h", { buckets: [2, 1] })).toThrow(
    diagnostic("HAMUR_E2418", 'metric "h": buckets must be finite numbers in increasing order'),
  )
})

test("close waits for an export of the timer before the last export and the shutdown", async () => {
  jest.useFakeTimers()
  const { log } = quietLog()
  const metrics = createServerMetrics({ interval: 1000 }, { baseURL: "/", env: {}, log })
  const release = Promise.withResolvers<void>()
  const events: string[] = []
  let exports = 0
  metrics.addExporter({
    export: async () => {
      const count = ++exports
      if (count === 1) await release.promise
      events.push(`exported ${count}`)
    },
    shutdown: async () => void events.push("shutdown"),
  })
  jest.advanceTimersByTime(1000)
  const closed = metrics.close()
  await settle()
  expect(events).toEqual([])
  release.resolve()
  await closed
  expect(events).toEqual(["exported 1", "exported 2", "shutdown"])
})

test("past the cap a request of a new route keeps nothing for it", () => {
  const { log } = quietLog()
  const metrics = createServerMetrics(true, { baseURL: "/", env: {}, log })
  for (let i = 0; i <= MAX_ATTRIBUTE_SETS; i++) metrics.end("GET", `/${i}`, 200, 0.01)
  const set = spyOn(Map.prototype, "set")
  try {
    metrics.end("GET", "/late", 200, 0.01)
    metrics.end("PUT", "/late", 200, 0.01)
    expect(set).not.toHaveBeenCalled()
  } finally {
    set.mockRestore()
  }
})

test("a scrape writes the first of two metrics with one Prometheus name and warns once for the other", async () => {
  const { log, warnings } = quietLog()
  const metrics = createServerMetrics({ prometheus: { token: false } }, { baseURL: "/", env: {}, log })
  useMetrics().gauge("orders.open").set(1)
  useMetrics().gauge("orders_open").set(2)
  const request = new Request("http://localhost/_hamur/metrics")
  const body = await metrics.scrape(request).text()
  await metrics.scrape(request).text()
  expect(body).toContain("# TYPE orders_open gauge\norders_open 1\n")
  expect(body).not.toContain("orders_open 2")
  expect(warnings()).toEqual([
    diagnostic(
      "HAMUR_W2492",
      'metrics: "orders_open" is left out of the Prometheus endpoint, because "orders.open" is already written there as orders_open',
    ),
  ])
})
