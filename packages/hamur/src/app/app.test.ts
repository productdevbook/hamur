import { expect, test } from "bun:test"
import { createAppContext, normalizeRuntimeApp, runtimeConfigOf } from "./app.ts"
import { createHead } from "./head.ts"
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
