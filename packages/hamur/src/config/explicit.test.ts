import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { wasSet } from "./explicit.ts"
import { loadConfig } from "./load.ts"
import type { ResolvedConfig } from "./types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "use.ts"))

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function app(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-explicit-"))
  roots.push(dir)
  for (const [file, content] of Object.entries(files)) await Bun.write(join(dir, file), content)
  return dir
}

const react = { "package.json": JSON.stringify({ dependencies: { "@hamur/adapter-react": "1" } }) }

test("wasSet is false for every tracked key of a config that sets none", async () => {
  const config = await loadConfig({ rootDir: await app(react) })
  expect([wasSet(config, "prerender.crawl"), wasSet(config, "devServer.port")]).toEqual([false, false])
})

test("wasSet is true for a key a config file or an override set, false values included, and only for that key", async () => {
  const off = await app({
    ...react,
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ prerender: { crawl: false }, devServer: { host: "0.0.0.0" } }));`,
  })
  const config = await loadConfig({ rootDir: off })
  expect(wasSet(config, "prerender.crawl")).toBe(true)
  expect(wasSet(config, "devServer.port")).toBe(false)
  const overridden = await loadConfig({
    rootDir: await app(react),
    overrides: { devServer: { port: 4000 } },
  })
  expect([wasSet(overridden, "devServer.port"), wasSet(overridden, "prerender.crawl")]).toEqual([true, false])
})

test("wasSet sees a key set by a layer", async () => {
  const dir = await app({
    "app/hamur.config.ts": `import base from "../base/hamur.config.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", use: [base()] }));`,
    "base/hamur.config.ts": `import { defineConfig } from ${JSON.stringify(join(import.meta.dir, "use.ts"))};\nexport default defineConfig(() => ({ prerender: { crawl: true } }));`,
  })
  const config = await loadConfig({ rootDir: join(dir, "app") })
  expect(wasSet(config, "prerender.crawl")).toBe(true)
  expect(wasSet(config, "devServer.port")).toBe(false)
})

test("the resolved config carries no flag of its own and stays frozen", async () => {
  const config = await loadConfig({
    rootDir: await app({
      ...react,
      "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ prerender: { crawl: true }, build: { sourcemap: "none" }, devServer: { port: 4000 } }));`,
    }),
  })
  expect(config.prerender).toEqual({
    crawl: true,
    cache: false,
    ignore: [],
    failOnError: true,
    concurrency: 8,
    workers: 1,
    conflict: "warn",
    staticPages: false,
    onMissingId: "warn",
    onUnseenRoutes: "warn",
    sharedData: true,
    errorPages: [404],
    format: "directory",
  })
  expect(config.build).not.toHaveProperty("sourcemapConfigured")
  expect(config.devServer).toEqual({
    port: 4000,
    host: "localhost",
    open: false,
    allowedHosts: [],
    prefetch: false,
    tasks: false,
    hmr: true,
    timing: true,
    console: true,
    ssrLogs: true,
    logFetches: true,
    indicator: { position: "bottom-left" },
    hydrationMismatch: "overlay",
    chromeWorkspace: true,
    updateCheck: false,
    slowWarning: 4000,
    inspect: false,
    mcp: true,
    handlers: [],
    warmup: [],
    watch: { poll: false },
  })
  expect(Object.isFrozen(config)).toBe(true)
  // @ts-expect-error the flag left ResolvedConfig
  const crawl: boolean = config.prerender.crawlConfigured
  // @ts-expect-error the flag left ResolvedConfig
  const sourcemap: boolean = config.build.sourcemapConfigured
  // @ts-expect-error the flag left ResolvedConfig
  const port: boolean = config.devServer.portConfigured
  expect([crawl, sourcemap, port]).toEqual([undefined, undefined, undefined] as never)
})

test("a config that was not loaded has no key set", () => {
  expect(wasSet({} as ResolvedConfig, "prerender.crawl")).toBe(false)
})
