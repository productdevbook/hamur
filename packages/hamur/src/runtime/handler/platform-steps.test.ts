import { expect, test } from "bun:test"
import { gunzipSync } from "node:zlib"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import { compressionSteps } from "../../presets/encode.ts"
import { $fetch } from "../../server/fetch.ts"
import { createAppHandler } from "../handler.ts"
import { throughPlatform, type PlatformSteps } from "./platform-steps.ts"
import type { Platform } from "./response.ts"

const get = (path = "/", headers: Record<string, string> = {}) => new Request(`http://localhost${path}`, { headers })

test("an open step may replace the request; the finish steps run in order and still have the platform's own", async () => {
  const asked = get("/asked")
  const other = get("/other")
  const seen: unknown[] = []
  const answer = throughPlatform(
    {
      open: [{ name: "replace", kind: "before", run: (ctx) => void (ctx.request = other) }],
      finish: ["first", "second"].map((name) => ({
        name,
        segment: "finish",
        run: ({ native }, response) => (seen.push(name, native === asked), response),
      })),
    },
    (request, platform) => (seen.push(request === other, platform.native === asked), new Response("ok")),
  )
  expect(answer(asked)).toBeInstanceOf(Response)
  expect(seen).toEqual([true, true, "first", true, "second", true])
})

test("the platform object is handed on as it is while no step replaced the request", () => {
  const platform: Platform = { address: "203.0.113.7" }
  let given: Platform | undefined
  void throughPlatform({}, (_request, passed) => ((given = passed), new Response("ok")))(get(), platform)
  expect(given).toBe(platform)
})

test("an answer of an open step is sent as it is, and no step reads the answer of a request passed on", async () => {
  let finished = 0
  const steps = (answer?: Response): PlatformSteps => ({
    open: [{ name: "answer", kind: "before", run: () => answer }],
    finish: [{ name: "count", segment: "finish", run: (_ctx, response) => (finished++, response) }],
  })
  const own = new Response("own")
  expect(await throughPlatform(steps(own), () => new Response("app"))(get())).toBe(own)
  expect(await throughPlatform(steps(), async () => undefined as unknown as Response)(get())).toBeUndefined()
  expect(finished).toBe(0)
})

test("the health answer goes through the platform steps, and an in-process request goes through none", async () => {
  const inner: unknown[] = []
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    server: { health: { path: "/health" } },
    serverRoutes: rawRoutes([
      { name: "item", path: "/item", handler: async () => ({ default: () => ({ item: 1 }) }) },
      {
        name: "outer",
        path: "/outer",
        handler: async () => ({
          default: async () => {
            inner.push(await $fetch("/item", { headers: { "accept-encoding": "gzip" } }))
            return { outer: 1 }
          },
        }),
      },
    ]),
    platformSteps: compressionSteps({ threshold: 0, encodings: ["gzip"] }),
  })
  const response = await handler.fetch(get("/outer", { "accept-encoding": "gzip" }))
  expect(response.headers.get("content-encoding")).toBe("gzip")
  expect(JSON.parse(new TextDecoder().decode(gunzipSync(await response.arrayBuffer())))).toEqual({ outer: 1 })
  expect(inner).toEqual([{ item: 1 }])
  expect((await handler.fetch(get("/health", { "accept-encoding": "gzip" }))).headers.get("content-encoding")).toBe(
    "gzip",
  )
})
