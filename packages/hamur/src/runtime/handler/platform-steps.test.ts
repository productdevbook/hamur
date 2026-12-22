import { expect, test } from "bun:test"
import { gunzipSync } from "node:zlib"
import { rawRoutes, rootPlugins } from "../../../../../tests/utils/route.ts"
import { compressionSteps } from "../../presets/encode.ts"
import { $fetch } from "../../server/fetch.ts"
import type { HamurServer } from "../../server/plugin.ts"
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

test("TRACE and CONNECT are answered 501 before a platform step, a hook, a rule or a route of every method", async () => {
  const seen: string[] = []
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    routeRules: { "/**": { headers: { "x-rule": "1" } } },
    serverRoot: rootPlugins([
      {
        load: async () => ({
          default: ({ hooks }: HamurServer) => void hooks.hook("request", () => void seen.push("hook")),
        }),
      },
    ]),
    serverRoutes: rawRoutes([{ name: "any", path: "/any", handler: async () => ({ default: () => "any" }) }]),
    platformSteps: { open: [{ name: "seen", kind: "before", run: () => void seen.push("step") }] },
  })
  for (const method of ["TRACE", "CONNECT"]) {
    const response = await handler.fetch(new Request("http://localhost/any", { method }))
    expect([response.status, await response.text()]).toEqual([501, "Not Implemented"])
    expect([...response.headers.keys()]).toEqual(["content-type"])
  }
  expect(seen).toEqual([])
  expect((await handler.fetch(new Request("http://localhost/any", { method: "PUT" }))).status).toBe(200)
  expect(seen).toEqual(["step", "hook"])
})
