import { expect, test } from "bun:test"
import { gunzipSync } from "node:zlib"
import { freePort } from "../../../../tests/utils/app.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { createAppHandler } from "../runtime/handler.ts"
import type { PlatformSteps } from "../runtime/handler/platform-steps.ts"
import { bunServe, platformSteps as bunSteps } from "./bun.ts"
import { listenNode, nodeListener, platformSteps as nodeSteps } from "./node.ts"

const compress = { threshold: 1024, encodings: ["gzip" as const] }

const BODIES: Record<string, { value: unknown; sent: string; coding: string | null }> = {
  json: { value: { id: "1" }, sent: '{"id":"1"}', coding: null },
  short: { value: "<p>é</p>", sent: "<p>é</p>", coding: null },
  under: { value: "é".repeat(511), sent: "é".repeat(511), coding: null },
  at: { value: "é".repeat(512), sent: "é".repeat(512), coding: "gzip" },
  ascii: { value: "x".repeat(1024), sent: "x".repeat(1024), coding: "gzip" },
}

const app = (platformSteps: PlatformSteps) =>
  createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes(
      Object.entries(BODIES).map(([name, { value }]) => ({
        name,
        path: `/${name}`,
        handler: async () => ({ default: () => value }),
      })),
    ),
    platformSteps,
  })

async function expectLengths(origin: string) {
  for (const [name, { sent, coding }] of Object.entries(BODIES)) {
    const response = await fetch(`${origin}/${name}`, { headers: { "accept-encoding": "gzip" }, decompress: false })
    const bytes = new Uint8Array(await response.arrayBuffer())
    const { headers } = response
    expect([name, headers.get("content-encoding"), headers.get("transfer-encoding")]).toEqual([name, coding, null])
    expect([name, headers.get("content-length")]).toEqual([name, String(bytes.length)])
    expect(new TextDecoder().decode(coding ? gunzipSync(bytes) : bytes)).toBe(sent)
  }
}

test("the bun server sends a whole answer with its content-length, under the threshold and at it", async () => {
  const { answer } = app(bunSteps({ compress }))
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    ...bunServe({ fetch: answer }, { maxPayloadLength: 1024 }),
  })
  try {
    await expectLengths(`http://127.0.0.1:${server.port}`)
  } finally {
    await server.stop(true)
  }
})

test("the node server sends a whole answer with its content-length, under the threshold and at it", async () => {
  const port = freePort()
  const server = listenNode(nodeListener(app(nodeSteps({ compress }))), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    await expectLengths(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
