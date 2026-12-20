import { expect, test } from "bun:test"
import {
  defineConfig,
  env,
  type BuildConfig,
  type ConfigHead,
  type HamurConfig,
  type PrerenderConfig,
  type HamurHooks,
  type StorageMount,
} from "hamur"
import type { RouteRecord, HamurHooks as KitHooks } from "hamur/kit"
import { defineStorageDriver, fs, memory, overlay, redis } from "hamur/storage"
import { HOOK_NAMES } from "./validate.ts"

test("a mistyped config key, hook name or hook signature is a type error", () => {
  // @ts-expect-error srcdir is not a key
  defineConfig(() => ({ srcdir: "app" }))
  // @ts-expect-error minfy is not a build key
  defineConfig(() => ({ build: { minfy: true } }))
  // @ts-expect-error build:dne is not a hook of HamurHooks
  defineConfig(() => ({ hooks: { "build:dne": () => {} } }))
  // @ts-expect-error the prerender:routes hook takes a Set<string>
  defineConfig(() => ({ hooks: { "prerender:routes": (routes: number) => routes } }))
  const config: HamurConfig = {
    hooks: {
      "build:done": (outputs) => {
        expect(outputs.client).toBeDefined()
      },
      "prerender:routes": (routes) => void routes.add("/extra"),
    },
  }
  defineConfig(() => config)
  expect(Object.keys(config.hooks!)).toEqual(["build:done", "prerender:routes"])
})

test("a config function takes head lists whose tags set different attributes, beside a hook", () => {
  const config = defineConfig(() => ({
    hooks: { "prerender:routes": (routes) => void routes.add("/feed.xml") },
    app: {
      head: {
        link: [
          { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
          { rel: "preconnect", href: "https://cdn.example.com" },
          { rel: "preload", href: "/font.woff2", as: "font", type: "font/woff2", crossorigin: "" },
        ],
        script: [
          { innerHTML: "document.documentElement.dataset.theme = 'dark'", key: "theme" },
          { src: "/analytics.js", defer: "", "data-key": "abc", key: "analytics" },
        ],
      },
    },
  }))
  // @ts-expect-error srcdir is not a key
  defineConfig(() => ({ srcdir: "app", hooks: { "prerender:routes": (routes) => void routes.add("/") } }))
  expect(typeof config).toBe("function")
})

test("framework and preset complete the shipped ids and still take a third-party id", () => {
  const shipped: HamurConfig = { framework: "react", preset: "cloudflare" }
  const thirdParty: HamurConfig = { framework: "acme", preset: "deno-deploy" }
  defineConfig(() => shipped)
  defineConfig(() => thirdParty)
  expect([shipped.framework, thirdParty.framework, thirdParty.preset]).toEqual(["react", "acme", "deno-deploy"])
})

test("build.target is not a config key any more; experimental holds only webmcp", () => {
  // @ts-expect-error removed
  defineConfig(() => ({ build: { target: "es2022" } }))
  defineConfig(() => ({ experimental: {} }))
  const config: HamurConfig = { experimental: { webmcp: true } }
  defineConfig(() => config)
  expect(config.experimental).toEqual({ webmcp: true })
  // @ts-expect-error experimental holds only keys with a reader
  defineConfig(() => ({ experimental: { x: 1 } }))
})

test("HOOK_NAMES lists every hook of HamurHooks", () => {
  // The core type program includes packages/auth, packages/cms, packages/content, packages/db, packages/fonts, packages/icon and packages/scripts, whose augmentations add their own `auth:`, `cms:`, `content:`, `db:`, `fonts:`, `icon:` and `scripts:` hooks to HamurHooks.
  const missing: Exclude<
    keyof HamurHooks,
    | (typeof HOOK_NAMES)[number]
    | `auth:${string}`
    | `cms:${string}`
    | `content:${string}`
    | `db:${string}`
    | `fonts:${string}`
    | `icon:${string}`
    | `scripts:${string}`
  > extends never
    ? true
    : false = true
  expect(missing).toBe(true)
})

test("hamur and hamur/kit export the config part types and the hook map", () => {
  const head: ConfigHead = { titleTemplate: "%s | Site" }
  const build: BuildConfig = { minify: false, sourcemap: "external" }
  const prerender: PrerenderConfig = { routes: ["/a"], crawl: true }
  const mount: StorageMount = memory()
  const config: HamurConfig = { app: { head }, build, prerender, storage: { cache: mount } }
  defineConfig(() => config)
  const hooks: KitHooks = {} as HamurHooks
  const route: RouteRecord = { name: "index", path: "/", file: "index.ts", children: [] }
  const extend: HamurHooks["pages:extend"] = (routes: RouteRecord[]) => void routes.push(route)
  const same: HamurHooks = hooks
  expect([config.app?.head, config.build, config.prerender, config.storage?.cache]).toEqual([
    head,
    build,
    prerender,
    mount,
  ])
  expect([typeof extend, same]).toEqual(["function", hooks])
})

test("a storage mount is a typed driver call; a misspelt option or a { driver } object is a type error", () => {
  // @ts-expect-error urll is not an option of redis
  redis({ urll: "redis://cache:6379" })
  // @ts-expect-error fs needs base
  fs({})
  // @ts-expect-error a mount is a driver call, not { driver: "redis" }
  defineConfig(() => ({ storage: { cache: { driver: "redis" } } }))
  // @ts-expect-error an overlay layer is a driver call too
  overlay({ layers: [{ driver: "memory" }] })
  type MineOptions = { bucket: string; region?: string }
  const mine = defineStorageDriver<MineOptions>({ driver: "./drivers/mine.ts", presets: ["bun"] })
  // @ts-expect-error bucket is required
  mine({ region: "eu" })
  const config: HamurConfig = {
    storage: {
      cache: redis({ url: env("REDIS_URL"), base: "c:" }),
      layered: overlay({ layers: [memory({ max: 10 }), fs({ base: ".data/x", readOnly: true })] }),
      own: mine({ bucket: env("BUCKET"), encrypt: env("STORAGE_KEY") }),
    },
  }
  defineConfig(() => config)
  expect(config.storage?.own?.presets).toEqual(["bun"])
})

test("the lists and blocks the module tree replaced are not config keys", () => {
  // @ts-expect-error modules was removed; a module is called in use
  defineConfig(() => ({ modules: [] }))
  // @ts-expect-error extends was removed; a layer is called in use
  defineConfig(() => ({ extends: ["./base"] }))
  // @ts-expect-error $production was removed; a config function reads the mode
  defineConfig(() => ({ $production: { build: { minify: false } } }))
  // @ts-expect-error $env was removed
  defineConfig(() => ({ $env: { staging: { app: { baseURL: "/s/" } } } }))
  // @ts-expect-error moduleDependencies was removed; a module lists what it needs in its own use
  defineConfig(() => ({ moduleDependencies: {} }))
  const config = defineConfig(({ mode }) => ({ app: { baseURL: mode === "staging" ? "/s/" : "/" } }))
  expect(typeof config).toBe("function")
})

test("a key that only one branch of the returned config has is a type error too", () => {
  // @ts-expect-error nope is not a key, though only the dev branch has it
  defineConfig(({ dev }) => (dev ? { nope: 1 } : {}))
  // @ts-expect-error nope is not a key beside a key both branches share
  defineConfig(({ dev }) => (dev ? { use: [], nope: 1 } : { use: [] }))
  // @ts-expect-error nope is not a key in a spread of a condition
  defineConfig(({ dev }) => ({ ...(dev && { nope: 1 }) }))
  // @ts-expect-error nope is not a key in a spread of a condition beside a known key
  defineConfig(({ dev }) => ({ use: [], ...(dev && { nope: 1 }) }))
  // @ts-expect-error nope is not a key in a spread of a conditional object
  defineConfig(({ dev }) => ({ use: [], ...(dev ? { nope: 1 } : {}) }))
  // @ts-expect-error nope is not a key in one of two returns
  defineConfig(({ dev }) => {
    if (dev) return { use: [], nope: 1 }
    return { use: [] }
  })
  const older = Math.random() > 0.5 ? { major: 1 } : undefined
  const config = defineConfig(({ dev }) => ({
    ...(dev ? { build: { minify: false } } : {}),
    runtimeConfig: { public: { ...(older && { olderMajor: older }) } },
    app: { ...(older && { baseURL: `/v${older.major}/` }), head: { title: dev ? "Dev" : "Shop" } },
    hooks: { "prerender:routes": (routes) => void (older || routes.add("/sitemap.xml")) },
  }))
  const branches = defineConfig(({ dev }) => (dev ? { build: { minify: false } } : { app: { baseURL: "/" } }))
  expect([typeof config, typeof branches]).toEqual(["function", "function"])
})
