import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, serveOutput, type Fixture, type ServedOutput } from "./utils/app.ts"

const TRACE_ID = "0af7651916cd43dd8448eb211c80319c"
const PARENT_ID = "b7ad6b7169203331"

let fixture: Fixture
let served: ServedOutput
const received: Array<{ path: string; headers: Headers; body: any }> = []
const collector = Bun.serve({
  port: 0,
  async fetch(request) {
    received.push({ path: new URL(request.url).pathname, headers: request.headers, body: await request.json() })
    return Response.json({})
  },
})

beforeAll(async () => {
  fixture = await buildFixture("server-routes", {
    config: { server: { tracing: { sample: 1, serviceName: "otlp-fixture" } } },
  })
  served = await serveOutput(fixture.root, "bun", {
    OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${collector.port}`,
    OTEL_EXPORTER_OTLP_HEADERS: "x-api-key=k%201",
    OTEL_RESOURCE_ATTRIBUTES: "deployment.environment.name=test",
  })
})

afterAll(async () => {
  await served?.stop()
  await fixture?.close()
  collector.stop(true)
})

test.skipIf(process.platform === "win32")(
  "a built server exports the request span to the collector at drain (skipped on Windows: no SIGTERM to drain on)",
  async () => {
    const response = await fetch(`${served.origin}/api/hello`, {
      headers: { traceparent: `00-${TRACE_ID}-${PARENT_ID}-01` },
    })
    expect(response.status).toBe(200)
    served.kill("SIGTERM")
    expect(await served.exited).toBe(0)
    expect(received).toHaveLength(1)
    const [{ path, headers, body }] = received
    expect(path).toBe("/v1/traces")
    expect(headers.get("content-type")).toBe("application/json")
    expect(headers.get("x-api-key")).toBe("k 1")
    expect(headers.get("traceparent")).toBeNull()
    const resource = Object.fromEntries(
      body.resourceSpans[0].resource.attributes.map((a: any) => [a.key, a.value.stringValue]),
    )
    expect(resource["service.name"]).toBe("otlp-fixture")
    expect(resource["deployment.environment.name"]).toBe("test")
    expect(resource["telemetry.sdk.name"]).toBe("hamur")
    const spans = body.resourceSpans[0].scopeSpans[0].spans
    const request = spans.find((span: any) => span.traceId === TRACE_ID && span.kind === 2)
    expect(request).toMatchObject({ parentSpanId: PARENT_ID })
    expect(request.name).toStartWith("GET")
    expect(served.output()).not.toContain("span export failed")
  },
  60_000,
)
