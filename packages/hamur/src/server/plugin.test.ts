import { diagnostic } from "../shared/diagnostic-link.ts"
import { expect, test } from "bun:test"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { createAppHandler, type LazyRoute } from "../runtime/handler.ts"
import { eventHandler } from "./handler.ts"
import { definePlugin, type ServerPlugin } from "./plugin.ts"
import { rawRoutes, rootPlugins } from "../../../../tests/utils/route.ts"

const adapter: AdapterServerEntry = { render: async () => ({ body: "<p>page</p>" }) }
const routes: LazyRoute[] = [{ name: "index", path: "/", component: async () => ({ default: () => "" }), children: [] }]
const plugin = (name: string, fn: ServerPlugin) => ({ name, load: async () => ({ default: definePlugin(fn) }) })
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function recorder(log: string[]) {
  return plugin("record", (server) => {
    server.hooks.hook("request", (event) => void log.push(`request ${event.url.pathname}`))
    server.hooks.hook("render:html", () => void log.push("render:html"))
    server.hooks.hook("beforeResponse", (_event, response) => void log.push(`beforeResponse ${response.status}`))
    server.hooks.hook("afterResponse", (_event, response) => void log.push(`afterResponse ${response.status}`))
    server.hooks.hook("error", (error) => void log.push(`error ${(error as Error).message}`))
    server.hooks.hook("close", () => void log.push("close"))
  })
}

test("plugins run once, in order, before the first request", async () => {
  const log: string[] = []
  const handler = createAppHandler({
    routes,
    adapter,
    rootId: "r",
    serverRoot: rootPlugins([plugin("a", () => void log.push("a")), plugin("b", async () => void log.push("b"))]),
  })
  expect(log).toEqual([])
  await Promise.all([handler.fetch(new Request("http://localhost/")), handler.fetch(new Request("http://localhost/"))])
  await handler.ready()
  expect(log).toEqual(["a", "b"])
})

test("a page request calls request, render:html, beforeResponse, afterResponse in that order", async () => {
  const log: string[] = []
  const handler = createAppHandler({ routes, adapter, rootId: "r", serverRoot: rootPlugins([recorder(log)]) })
  const response = await handler.fetch(new Request("http://localhost/"))
  await tick()
  expect(log).toEqual(["request /", "render:html", "beforeResponse 200", "afterResponse 200"])
  expect(await response.text()).toContain("<p>page</p>")
  await handler.close()
  expect(log.at(-1)).toBe("close")
})

test("request context set by a hook reaches the server route; beforeResponse can add headers", async () => {
  const handler = createAppHandler({
    routes,
    adapter,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "api-x",
        path: "/api/x",
        handler: async () => ({ default: eventHandler((event) => ({ start: event.context.start })) }),
      },
    ]),
    serverRoot: rootPlugins([
      plugin("ctx", (server) => {
        server.hooks.hook("request", (event) => void (event.context.start = 42))
        server.hooks.hook("beforeResponse", (_event, response) => void response.headers.set("x-plugin", "1"))
      }),
    ]),
  })
  const response = await handler.fetch(new Request("http://localhost/api/x"))
  expect(response.headers.get("x-plugin")).toBe("1")
  expect(await response.json()).toEqual({ start: 42 })
})

test("a thrown error calls error(error, event) before the error response", async () => {
  const log: string[] = []
  const failure = new Error("boom")
  const handler = createAppHandler({
    routes,
    adapter,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "api-x",
        path: "/api/x",
        handler: async () => ({
          default: () => {
            throw failure
          },
        }),
      },
    ]),
    serverRoot: rootPlugins([recorder(log)]),
  })
  const error = console.error
  console.error = () => {}
  try {
    const response = await handler.fetch(new Request("http://localhost/api/x"))
    expect(response.status).toBe(500)
  } finally {
    console.error = error
  }
  await tick()
  expect(log).toEqual(["request /api/x", "error boom", "beforeResponse 500", "afterResponse 500"])
})

test("a plugin that throws fails every request with 500", async () => {
  const handler = createAppHandler({
    routes,
    adapter,
    rootId: "r",
    serverRoot: rootPlugins([
      {
        name: "bad",
        load: async () => ({
          default: () => {
            throw new Error("bad plugin")
          },
        }),
      },
    ]),
  })
  await expect(handler.ready()).rejects.toThrow("bad plugin")
  const error = console.error
  console.error = () => {}
  try {
    expect((await handler.fetch(new Request("http://localhost/"))).status).toBe(500)
  } finally {
    console.error = error
  }
})

test("a plugin reads server.runtimeConfig with its env references resolved, frozen; useRuntimeConfig() without an event is the same object", async () => {
  const { useRuntimeConfig } = await import("./config.ts")
  const { resolveRuntimeConfig } = await import("../runtime/config.ts")
  const { setEnvValues } = await import("../runtime/env.ts")
  setEnvValues({ API_SECRET: "from-env" })
  const seen: unknown[] = []
  const handler = createAppHandler({
    routes,
    adapter,
    rootId: "r",
    runtimeConfig: resolveRuntimeConfig({ public: { site: "x" }, apiSecret: { "~env": "API_SECRET" } }),
    serverRoot: rootPlugins([
      plugin("config", (server) => {
        seen.push(server.runtimeConfig, useRuntimeConfig())
        expect(() => void ((server.runtimeConfig as { apiSecret: string }).apiSecret = "x")).toThrow()
      }),
    ]),
  })
  await handler.ready()
  expect(seen[0]).toBe(seen[1])
  expect(seen[0]).toEqual({ public: { site: "x" }, apiSecret: "from-env" })
  expect(Object.isFrozen(seen[0])).toBe(true)
  expect(Object.isFrozen((seen[0] as { public: object }).public)).toBe(true)
})

test("on cloudflare the plugins run at the first request with the config resolved at load, which the request's env does not change; before it useRuntimeConfig() throws", async () => {
  const { useRuntimeConfig } = await import("./config.ts")
  const secrets: unknown[] = []
  const handler = createAppHandler({
    routes,
    adapter,
    rootId: "r",
    runtime: { name: "cloudflare" },
    lifetime: "request",
    startup: "request",
    runtimeConfig: { public: {}, apiSecret: "base" },
    serverRoot: rootPlugins([plugin("config", (server) => void secrets.push(server.runtimeConfig.apiSecret))]),
  })
  expect(() => useRuntimeConfig()).toThrow(
    diagnostic(
      "HAMUR_E2457",
      "useRuntimeConfig() needs the event before the first request on the cloudflare preset; pass the event, or read it in a server plugin",
    ),
  )
  await handler.fetch(new Request("http://localhost/"), { env: { HAMUR_API_SECRET: "from-worker-env", DB: {} } })
  await handler.fetch(new Request("http://localhost/"), { env: { HAMUR_API_SECRET: "second" } })
  expect(secrets).toEqual(["base"])
  expect(useRuntimeConfig()).toEqual({ public: {}, apiSecret: "base" })
})
