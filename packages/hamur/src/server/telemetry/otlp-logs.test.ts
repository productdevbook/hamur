import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createLogger, type LogRecord, type RootLogger } from "../../log/index.ts"
import { createOtlpLogSink, encodeLogs, LOG_FLUSH_DELAY } from "./otlp-logs.ts"
import type { SpanAttributes } from "./trace.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const FIXTURE = join(import.meta.dir, "../../../../../tests/fixtures/otlp/logs.json")
const RESOURCE: SpanAttributes = {
  "service.name": "shop",
  "service.version": "1.2.3",
  "telemetry.sdk.name": "hamur",
  "telemetry.sdk.language": "webjs",
  "telemetry.sdk.version": "0.0.1",
}
const TRACE_ID = "0af7651916cd43dd8448eb211c80319c"
const SPAN_ID = "b7ad6b7169203331"

interface Stub {
  url: string
  requests: Array<{ url: string; headers: Headers; body: string }>
  stop(): void
}

const stubs: Stub[] = []
function collector(status = 200): Stub {
  const requests: Stub["requests"] = []
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      requests.push({ url: new URL(request.url).pathname, headers: request.headers, body: await request.text() })
      return new Response("{}", { status, headers: { "content-type": "application/json" } })
    },
  })
  const made = { url: `http://localhost:${server.port}`, requests, stop: () => void server.stop(true) }
  stubs.push(made)
  return made
}
afterEach(() => {
  for (const made of stubs.splice(0)) made.stop()
})

function captured(): { logger: RootLogger; records: LogRecord[] } {
  const records: LogRecord[] = []
  return { logger: createLogger({ level: "trace", sink: { write: (record) => void records.push(record) } }), records }
}

function fixtureRecords(): LogRecord[] {
  const { logger, records } = captured()
  const shop = logger.child({ name: "shop", reqId: "req-1", traceId: TRACE_ID, spanId: SPAN_ID })
  shop.info("order placed", {
    orderId: 42,
    total: 12.5,
    paid: true,
    password: "hunter2",
    tags: ["a", "b"],
    meta: { gift: false },
  })
  const failure = new Error("card declined")
  failure.stack = "Error: card declined\n    at pay (shop.ts:1:1)"
  logger.child({ name: "shop" }).error(failure, "payment failed")
  logger.warn("slow", { ms: 1500 })
  const times = [1761382860000, 1761382861250, 1761382862500]
  return records.map((record, at) => ({ ...record, time: times[at]! }))
}

const sink = (
  config: Parameters<typeof createOtlpLogSink>[0],
  env: Record<string, string> = {},
  log = captured().logger,
  timer = true,
) => createOtlpLogSink(config, env, log, { resource: RESOURCE, timer })
const record = (msg: string): LogRecord => ({ time: 1761382860000, level: "info", msg, bindings: {} })

test("the body of three records equals the fixture byte for byte, redacted, in two scopes", async () => {
  const made = collector()
  const out = sink({ endpoint: `${made.url}/v1/logs` })!
  for (const item of fixtureRecords()) out.write(item)
  await out.flush!()
  expect(made.requests).toHaveLength(1)
  expect(made.requests[0]!.headers.get("content-type")).toBe("application/json")
  expect(made.requests[0]!.body).toBe(await Bun.file(FIXTURE).text())
  expect(made.requests[0]!.body).toBe(JSON.stringify(encodeLogs(fixtureRecords(), RESOURCE)))
  expect(made.requests[0]!.body).not.toContain("hunter2")
})

test("severity numbers and texts follow the OpenTelemetry log data model", () => {
  const levels = ["trace", "debug", "info", "warn", "error", "fatal"] as const
  const records = levels.map((level) => ({ ...record(level), level }))
  const out = encodeLogs(records, {}).resourceLogs[0]!.scopeLogs[0]!.logRecords
  expect(out.map((item) => [item.severityNumber, item.severityText])).toEqual([
    [1, "TRACE"],
    [5, "DEBUG"],
    [9, "INFO"],
    [13, "WARN"],
    [17, "ERROR"],
    [21, "FATAL"],
  ])
})

test("a malformed traceId or spanId is not sent", () => {
  const bad = { ...record("x"), bindings: { traceId: "ABC", spanId: 1 } }
  const [item] = encodeLogs([bad], {}).resourceLogs[0]!.scopeLogs[0]!.logRecords
  expect(item).not.toHaveProperty("traceId")
  expect(item).not.toHaveProperty("spanId")
})

test("a full batch is posted at once, a partial one after 5 s, the rest at flush", async () => {
  const made = collector()
  const out = sink({ endpoint: `${made.url}/v1/logs`, batch: 2 })!
  out.write(record("1"))
  out.write(record("2"))
  await out.flush!()
  expect(made.requests).toHaveLength(1)
  out.write(record("3"))
  await Bun.sleep(50)
  expect(made.requests).toHaveLength(1)
  await out.flush!()
  expect(made.requests).toHaveLength(2)
  expect(LOG_FLUSH_DELAY).toBe(5000)
})

test("a partial batch is sent when the timer fires", async () => {
  const made = collector()
  const realSetTimeout = globalThis.setTimeout
  const delays: number[] = []
  globalThis.setTimeout = ((fn: () => void, delay?: number) => {
    delays.push(delay ?? 0)
    return realSetTimeout(fn, delay === LOG_FLUSH_DELAY ? 0 : delay)
  }) as typeof setTimeout
  try {
    const out = sink({ endpoint: `${made.url}/v1/logs` })!
    out.write(record("one"))
    for (let i = 0; i < 200 && made.requests.length === 0; i++) await Bun.sleep(10)
    expect(made.requests).toHaveLength(1)
  } finally {
    globalThis.setTimeout = realSetTimeout
  }
  expect(delays).toContain(LOG_FLUSH_DELAY)
})

test("with timer off no timer is made and only flush sends", async () => {
  const made = collector()
  const out = sink({ endpoint: `${made.url}/v1/logs` }, {}, undefined, false)!
  out.write(record("one"))
  await Bun.sleep(50)
  expect(made.requests).toHaveLength(0)
  await out.flush!()
  expect(made.requests).toHaveLength(1)
})

test("endpoint: the config as is, the logs env as is, the base env with /v1/logs", async () => {
  const made = collector()
  const send = async (config: Parameters<typeof sink>[0], env: Record<string, string>) => {
    const out = sink(config, env)!
    out.write(record("x"))
    await out.flush!()
  }
  await send({ endpoint: `${made.url}/custom` }, { OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: "http://no.invalid/x" })
  await send(
    {},
    { OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: `${made.url}/logs-only`, OTEL_EXPORTER_OTLP_ENDPOINT: "http://no.invalid" },
  )
  await send({}, { OTEL_EXPORTER_OTLP_ENDPOINT: `${made.url}/` })
  expect(made.requests.map((request) => request.url)).toEqual(["/custom", "/logs-only", "/v1/logs"])
})

test("headers: the config wins over OTEL_EXPORTER_OTLP_LOGS_HEADERS, which wins over OTEL_EXPORTER_OTLP_HEADERS", async () => {
  const made = collector()
  const endpoint = `${made.url}/v1/logs`
  const send = async (config: Parameters<typeof sink>[0], env: Record<string, string>) => {
    const out = sink(config, env)!
    out.write(record("x"))
    await out.flush!()
  }
  await send(
    { endpoint, headers: { authorization: "config" } },
    { OTEL_EXPORTER_OTLP_LOGS_HEADERS: "authorization=logs" },
  )
  await send(
    { endpoint },
    { OTEL_EXPORTER_OTLP_LOGS_HEADERS: "authorization=logs", OTEL_EXPORTER_OTLP_HEADERS: "authorization=all" },
  )
  await send({ endpoint }, { OTEL_EXPORTER_OTLP_HEADERS: "authorization=all" })
  expect(made.requests.map((request) => request.headers.get("authorization"))).toEqual(["config", "logs", "all"])
})

test("no endpoint warns once and adds no sink; false adds none and says nothing", () => {
  const own = captured()
  expect(sink({}, {}, own.logger)).toBeUndefined()
  expect(own.records.map((item) => [item.level, item.msg])).toEqual([
    [
      "warn",
      diagnostic(
        "HAMUR_W2037",
        "server.logOtlp has no endpoint; set server.logOtlp.endpoint or OTEL_EXPORTER_OTLP_LOGS_ENDPOINT",
      ),
    ],
  ])
  const quiet = captured()
  expect(sink(false, { OTEL_EXPORTER_OTLP_ENDPOINT: "http://x" }, quiet.logger)).toBeUndefined()
  expect(quiet.records).toHaveLength(0)
})

test("a failed export is written to the log it was given, never to the sink itself", async () => {
  const made = collector(400)
  const own = captured()
  const out = sink({ endpoint: `${made.url}/v1/logs` }, {}, own.logger)!
  const root = createLogger({ level: "trace" })
  root.addSink(out)
  root.info("x")
  await root.flush()
  expect(made.requests).toHaveLength(1)
  expect(own.records.map((item) => item.msg)).toEqual([
    `logs: export failed: ${diagnostic("HAMUR_E2421", "OTLP export dropped 1 log records: HTTP 400")}`,
  ])
})
