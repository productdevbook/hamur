import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { EXPERIMENTAL_MOVED } from "./validate.ts"
import {
  defineConfig,
  env,
  type BuildConfig,
  type ConfigHead,
  type PrerenderConfig,
  type HamurHooks,
  type StorageMount,
} from "hamur"
import type { RouteRecord, HamurHooks as KitHooks } from "hamur/kit"
import { defineStorageDriver, fs, memory, overlay, redis } from "hamur/storage"
import { HOOK_NAMES } from "./validate.ts"

test("a mistyped config key, hook name or hook signature is a type error", () => {
  // @ts-expect-error srcdir is not a key
  defineConfig({ srcdir: "app" })
  // @ts-expect-error minfy is not a build key
  defineConfig({ build: { minfy: true } })
  // @ts-expect-error build:dne is not a hook of HamurHooks
  defineConfig({ hooks: { "build:dne": () => {} } })
  // @ts-expect-error the prerender:routes hook takes a Set<string>
  defineConfig({ hooks: { "prerender:routes": (routes: number) => routes } })
  const config = defineConfig({
    hooks: {
      "build:done": (outputs) => {
        expect(outputs.client).toBeDefined()
      },
      "prerender:routes": (routes) => void routes.add("/extra"),
    },
  })
  expect(Object.keys(config.hooks!)).toEqual(["build:done", "prerender:routes"])
})

test("framework and preset complete the shipped ids and still take a third-party id", () => {
  const shipped = defineConfig({ framework: "react", preset: "cloudflare" })
  const thirdParty = defineConfig({ framework: "acme", preset: "deno-deploy" })
  expect([shipped.framework, thirdParty.framework, thirdParty.preset]).toEqual(["react", "acme", "deno-deploy"])
})

test("build.target is not a config key any more; experimental holds only webmcp", () => {
  // @ts-expect-error removed
  defineConfig({ build: { target: "es2022" } })
  defineConfig({ experimental: {} })
  expect(defineConfig({ experimental: { webmcp: true } }).experimental).toEqual({ webmcp: true })
  // @ts-expect-error experimental holds only keys with a reader
  defineConfig({ experimental: { x: 1 } })
})

test("every key of EXPERIMENTAL_MOVED stays in the config type, marked @deprecated with its new key", () => {
  defineConfig({ experimental: { islands: true, offlineRetry: true } })
  const types = readFileSync(new URL("./types.ts", import.meta.url), "utf8")
  for (const [key, to] of Object.entries(EXPERIMENTAL_MOVED)) {
    const at = types.indexOf(`    ${key}?:`, types.indexOf("  experimental?: {"))
    expect(at).toBeGreaterThan(-1)
    const doc = types.slice(types.lastIndexOf("/**", at), at)
    expect(doc).toContain("@deprecated")
    expect(doc).toContain(`\`${to}\``)
  }
})

test("HOOK_NAMES lists every hook of HamurHooks", () => {
  // The core type program includes packages/content, packages/db, packages/fonts, packages/icon and packages/scripts, whose augmentations add their own `content:`, `db:`, `fonts:`, `icon:` and `scripts:` hooks to HamurHooks.
  const missing: Exclude<
    keyof HamurHooks,
    | (typeof HOOK_NAMES)[number]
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
  const config = defineConfig({ app: { head }, build, prerender, storage: { cache: mount } })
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
  defineConfig({ storage: { cache: { driver: "redis" } } })
  // @ts-expect-error an overlay layer is a driver call too
  overlay({ layers: [{ driver: "memory" }] })
  type MineOptions = { bucket: string; region?: string }
  const mine = defineStorageDriver<MineOptions>({ driver: "./drivers/mine.ts", presets: ["bun"] })
  // @ts-expect-error bucket is required
  mine({ region: "eu" })
  const config = defineConfig({
    storage: {
      cache: redis({ url: env("REDIS_URL"), base: "c:" }),
      layered: overlay({ layers: [memory({ max: 10 }), fs({ base: ".data/x", readOnly: true })] }),
      own: mine({ bucket: env("BUCKET"), encrypt: env("STORAGE_KEY") }),
    },
  })
  expect(config.storage?.own?.presets).toEqual(["bun"])
})

test("env override blocks are typed as partial configs", () => {
  const config = defineConfig({
    $env: { staging: { app: { baseURL: "/s/" } } },
    $production: { build: { minify: false } },
  })
  expect(config.$env!.staging!.app!.baseURL).toBe("/s/")
  // @ts-expect-error baseUrl is not an app key
  defineConfig({ $env: { staging: { app: { baseUrl: "/s/" } } } })
  // @ts-expect-error a block cannot hold another block
  defineConfig({ $production: { $test: {} } })
  // @ts-expect-error extends is fixed before a block applies
  defineConfig({ $test: { extends: [] } })
})
