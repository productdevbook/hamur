import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, freePort, serveOutput, type Fixture, type ServedOutput } from "./utils/app.ts"
import { dockerPath } from "./utils/docker.ts"

const COLLECTOR_IMAGE =
  "otel/opentelemetry-collector@sha256:f6842984eafb35be5198d080e40ca3f6b3b45c6c2456318a41ce7f2fa71ba973"
// Docker on a Windows runner runs Windows containers, and the collector image is a Linux one.
const hasDocker = dockerPath !== null && process.platform !== "win32"
const TRACE_ID = "0af7651916cd43dd8448eb211c80319c"

let fixture: Fixture | undefined
let served: ServedOutput | undefined
let containerId = ""
let configDir = ""

async function docker(...args: string[]): Promise<string> {
  const child = Bun.spawn(["docker", ...args], { stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  if (code !== 0) throw new Error(`docker ${args.join(" ")} exited ${code}: ${err}`)
  return out + err
}

async function startCollector(port: number): Promise<void> {
  configDir = await mkdtemp(join(tmpdir(), "hamur-otelcol-"))
  const config = join(configDir, "config.yaml")
  await writeFile(
    config,
    [
      "receivers:",
      "  otlp:",
      "    protocols:",
      "      http:",
      `        endpoint: 127.0.0.1:${port}`,
      "exporters:",
      "  debug:",
      "    verbosity: detailed",
      "service:",
      "  telemetry:",
      "    metrics:",
      "      level: none",
      "  pipelines:",
      "    traces:",
      "      receivers: [otlp]",
      "      exporters: [debug]",
      "    metrics:",
      "      receivers: [otlp]",
      "      exporters: [debug]",
      "    logs:",
      "      receivers: [otlp]",
      "      exporters: [debug]",
      "",
    ].join("\n"),
  )
  containerId = (
    await docker(
      "run",
      "--quiet",
      "-d",
      "--rm",
      "--network",
      "host",
      "-v",
      `${config}:/etc/otelcol/config.yaml:ro`,
      COLLECTOR_IMAGE,
      "--config",
      "/etc/otelcol/config.yaml",
    )
  ).trim()
  const deadline = performance.now() + 30_000
  while (performance.now() < deadline) {
    if (
      await fetch(`http://127.0.0.1:${port}/v1/traces`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }).then(
        () => true,
        () => false,
      )
    )
      return
    await Bun.sleep(100)
  }
  throw new Error(`the collector did not answer on port ${port}:\n${await docker("logs", containerId)}`)
}

beforeAll(async () => {
  if (!hasDocker) return
  const port = await freePort()
  await startCollector(port)
  fixture = await buildFixture("server-routes", {
    config: {
      server: { tracing: { sample: 1, serviceName: "otlp-collector-fixture" }, metrics: { otlp: {} }, logOtlp: true },
    },
    prepare: async (root) => {
      const door = join(root, "server/index.ts")
      await writeFile(
        door,
        (await readFile(door, "utf8")).replace(
          "\nexport default",
          '\nexport { getApiOtlpLog } from "./api/otlp-log.ts";\n\nexport default',
        ),
      )
      await writeFile(
        join(root, "server/api/otlp-log.ts"),
        [
          'import { defineHandler } from "hamur/server";',
          "",
          "export const getApiOtlpLog = defineHandler({",
          '  route: "/api/otlp-log",',
          '  method: "GET",',
          "  raw: true,",
          "  handler(_, { event }) {",
          '    event.log.info("otlp loader line", { order: 7 });',
          "    return { ok: true };",
          "  },",
          "});",
          "",
        ].join("\n"),
      )
    },
  })
  served = await serveOutput(fixture.root, "bun", { OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${port}` })
}, 120_000)

afterAll(async () => {
  await served?.stop()
  await fixture?.close()
  if (containerId) await docker("stop", "-t", "1", containerId).catch(() => {})
  if (configDir) await rm(configDir, { recursive: true, force: true })
})

test.skipIf(!hasDocker)(
  "the OpenTelemetry Collector receives the request span, the request duration histogram of GET /api/hello and the log line of a handler with the request's trace id (skipped without a Docker daemon)",
  async () => {
    const response = await fetch(`${served!.origin}/api/hello`, {
      headers: { traceparent: `00-${TRACE_ID}-b7ad6b7169203331-01` },
    })
    expect(response.status).toBe(200)
    expect(
      (
        await fetch(`${served!.origin}/api/otlp-log`, {
          headers: { traceparent: `00-${TRACE_ID}-b7ad6b7169203331-01` },
        })
      ).status,
    ).toBe(200)
    served!.kill("SIGTERM")
    expect(await served!.exited).toBe(0)
    const log = await docker("logs", containerId)
    expect(log).toContain("service.name")
    expect(log).toContain("otlp-collector-fixture")
    expect(log).toContain(TRACE_ID)
    expect(log).toMatch(/Name\s+: GET /)
    expect(log).not.toMatch(/\b400\b/)
    expect(served!.output()).not.toContain("span export failed")
    expect(log).toContain("http.server.request.duration")
    expect(log).toContain("DataType: Histogram")
    expect(log).toContain("AggregationTemporality: Cumulative")
    expect(log).toContain("http.route")
    expect(served!.output()).not.toContain("metrics: export failed")
    const record = log.split("LogRecord #").find((part) => part.includes("otlp loader line"))
    expect(record).toBeDefined()
    expect(record!.split("Flags")[0]).toContain(TRACE_ID)
    expect(record).toContain("SeverityText: INFO")
    expect(served!.output()).not.toContain("logs: export failed")
  },
  120_000,
)
