import { expect, test } from "bun:test"
import { join } from "node:path"
import type { MetricsSnapshot } from "./metrics.ts"
import { formatNumber, prometheusName, renderPrometheus } from "./prometheus.ts"

const FIXTURE = join(import.meta.dir, "../../../../../tests/fixtures/metrics/expo.txt")

const snapshot: MetricsSnapshot = {
  start: 1000,
  time: 2000,
  metrics: [
    {
      name: "http.server.request.duration",
      description: "Duration of HTTP server requests.",
      unit: "s",
      type: "histogram",
      points: [
        {
          attributes: { "http.request.method": "GET", "http.route": "/api/hello", "http.response.status_code": 200 },
          sum: 0.0125,
          count: 3,
          bounds: [0.005, 0.01, 0.1],
          buckets: [1, 1, 1, 0],
        },
        {
          attributes: { "http.request.method": "GET", "http.response.status_code": 404 },
          sum: 0.001,
          count: 1,
          bounds: [0.005, 0.01, 0.1],
          buckets: [1, 0, 0, 0],
        },
      ],
    },
    {
      name: "http.server.active_requests",
      description: "Number of active HTTP server requests.",
      unit: "{request}",
      type: "gauge",
      points: [{ attributes: {}, value: 0 }],
    },
    {
      name: "app.jobs.processed",
      description: 'Jobs, "queued"\nor done \\ total',
      unit: "",
      type: "counter",
      points: [{ attributes: { queue: 'a"b\\c\nd', ok: true }, value: 3 }],
    },
    {
      name: "net.sent",
      description: "Bytes sent.",
      unit: "By",
      type: "counter",
      points: [{ attributes: {}, value: 1024 }],
    },
    { name: "pool-size/active", description: "", unit: "", type: "gauge", points: [{ attributes: {}, value: 2.5 }] },
    {
      name: "queue.wait",
      description: "",
      unit: "s",
      type: "gauge",
      points: [
        { attributes: { "otel.metric.overflow": true }, value: 0.5 },
        { attributes: { tier: 1 }, value: Infinity },
      ],
    },
  ],
}

test("the exposition text of a fixed snapshot equals tests/fixtures/metrics/expo.txt", async () => {
  expect(renderPrometheus(snapshot)).toBe(await Bun.file(FIXTURE).text())
})

test("names, unit suffixes and numbers", () => {
  expect(prometheusName("http.server.request.duration", "s")).toBe("http_server_request_duration_seconds")
  expect(prometheusName("db.wait_seconds", "s")).toBe("db_wait_seconds")
  expect(prometheusName("body.size", "By")).toBe("body_size_bytes")
  expect(prometheusName("a-b/c", "ms")).toBe("a_b_c")
  expect([formatNumber(Number.NaN), formatNumber(-Infinity), formatNumber(1e-7), formatNumber(3)]).toEqual([
    "NaN",
    "-Inf",
    "1e-7",
    "3",
  ])
  expect(renderPrometheus({ start: 0, time: 0, metrics: [] })).toBe("")
  expect(
    renderPrometheus({
      start: 0,
      time: 0,
      metrics: [
        {
          name: "done.total",
          description: "",
          unit: "",
          type: "counter",
          points: [{ attributes: { "9x": "y" }, value: 1 }],
        },
      ],
    }),
  ).toBe('# TYPE done_total counter\ndone_total{_9x="y"} 1\n')
})
