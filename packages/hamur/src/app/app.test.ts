import { expect, test } from "bun:test"
import { createAppContext, normalizeRuntimeApp, runtimeConfigOf } from "./app.ts"
import { createHead } from "./head.ts"
import type { ReadContext } from "./read.ts"
import { createState } from "./state.ts"

const context = (config: Parameters<typeof createAppContext>[0]["config"]) =>
  createAppContext({ state: createState(), config, head: createHead() })

test("runtimeConfigOf returns { public, app: { baseURL, buildAssetsDir } } and the same object on every call", () => {
  const app = context({
    public: { siteName: "x" },
    runtimeApp: { baseURL: "/base/", buildAssetsDir: "/_assets/" },
  })
  const config = runtimeConfigOf(app)
  expect(config).toEqual({ public: { siteName: "x" }, app: { baseURL: "/base/", buildAssetsDir: "/_assets/" } })
  expect(config.public).toBe(app.config.public)
  expect(runtimeConfigOf(app)).toBe(config)
  expect(runtimeConfigOf(context({ public: {} }))).not.toBe(config)
})

test("the function of a keyed entry gets the app's runtimeConfig and a signal, on its first run and on refresh", async () => {
  const app = context({ public: { siteName: "x" }, runtimeApp: { baseURL: "/base/", buildAssetsDir: "/_assets/" } })
  const seen: ReadContext[] = []
  await app.asyncData.fetch("k", (ctx) => seen.push(ctx)).promise
  await app.asyncData.refresh("k")
  expect(seen).toHaveLength(2)
  for (const { signal, runtimeConfig } of seen) {
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(runtimeConfig).toBe(runtimeConfigOf(app))
  }
})

test("runtimeConfigOf falls back to the default base URL and assets directory", () => {
  expect(runtimeConfigOf(context({ public: {} })).app).toEqual({ baseURL: "/", buildAssetsDir: "/_hamur/" })
})

test("normalizeRuntimeApp gives both paths a leading and a trailing slash", () => {
  expect(normalizeRuntimeApp()).toEqual({ baseURL: "/", buildAssetsDir: "/_hamur/" })
  expect(normalizeRuntimeApp({ baseURL: "docs", buildAssetsDir: "/a/b" })).toEqual({
    baseURL: "/docs/",
    buildAssetsDir: "/a/b/",
  })
  expect(normalizeRuntimeApp({ baseURL: "//" }).baseURL).toBe("/")
})
