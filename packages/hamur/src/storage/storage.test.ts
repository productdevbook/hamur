import { expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join, resolve } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { storageEntry } from "../build/storage-entry.ts"
import { STORAGE_PRESETS } from "../presets/index.ts"
import { env } from "../shared/env-ref.ts"
import { merge } from "../shared/merge.ts"
import { builtInName, DRIVER_FUNCTIONS, driverLabel, isStorageMount, withDriverPaths } from "./built-in.ts"
import * as storage from "./index.ts"

const OPTIONS: Record<string, object> = {
  fs: { base: ".data" },
  sqlite: { path: "x.db" },
  "cloudflare-kv": { binding: "KV" },
  "cloudflare-r2": { binding: "FILES" },
  "netlify-blobs": { name: "store" },
  "azure-blob": { containerName: "c" },
  planetscale: { url: "https://u:p@host" },
  overlay: { layers: [storage.memory()] },
  github: { repo: "o/r" },
  http: { base: "https://x/_storage" },
}

test("every built-in driver has a hamur/storage function that mounts its file with the presets it runs on", () => {
  expect(Object.keys(DRIVER_FUNCTIONS).sort()).toEqual(Object.keys(STORAGE_PRESETS).sort())
  const functions = storage as unknown as Record<string, (options?: object) => unknown>
  for (const [name, fn] of Object.entries(DRIVER_FUNCTIONS)) {
    const options = OPTIONS[name] ?? {}
    const mount = functions[fn]!(options)
    expect(isStorageMount(mount)).toBe(true)
    const { driver, presets } = mount as { driver: string; presets: string[] }
    expect([existsSync(driver), builtInName(mount as { builtIn?: string }), presets]).toEqual([
      true,
      name,
      STORAGE_PRESETS[name]!,
    ])
    expect((mount as { options: object }).options).toBe(options)
  }
  expect(storage.memory()).toEqual({
    driver: storage.memory().driver,
    options: {},
    presets: STORAGE_PRESETS.memory!,
    builtIn: "memory",
  })
})

test("a mount is plain data, so it goes through JSON and keeps its env references", () => {
  const mount = storage.redis({ url: env("REDIS_URL"), base: "c:" })
  expect(JSON.parse(JSON.stringify(mount))).toEqual({
    driver: mount.driver,
    options: { url: { "~env": "REDIS_URL" }, base: "c:" },
    presets: ["bun", "node", "cloudflare", "cloudflare-pages", "static"],
    builtIn: "redis",
  })
})

test("defineStorageDriver makes the mount function of a driver that is not built in, and refuses a bad definition", () => {
  const presets = ["bun", "node"]
  const mine = storage.defineStorageDriver<{ bucket: string }>({ driver: "./drivers/mine.ts", presets })
  presets.push("cloudflare")
  expect(mine({ bucket: "b" })).toEqual({
    driver: "./drivers/mine.ts",
    options: { bucket: "b" },
    presets: ["bun", "node"],
  })
  expect(builtInName(mine({ bucket: "b" }))).toBeUndefined()
  expect(() => storage.defineStorageDriver({ driver: "", presets: ["bun"] })).toThrow(
    "defineStorageDriver needs driver, a path or a package specifier",
  )
  expect(() => storage.defineStorageDriver({ driver: "./x.ts", presets: [] })).toThrow(
    'defineStorageDriver("./x.ts") needs presets, the presets the driver runs on',
  )
})

test("a driver goes by its built-in name, a path from the app root or its package specifier", () => {
  const path = (driver: string) => ({ driver })
  expect(driverLabel(storage.redis(), "/app")).toBe("redis")
  expect(driverLabel(path("/app/server/drivers/mine.ts"), "/app")).toBe("./server/drivers/mine.ts")
  expect(driverLabel(path("/shared/driver.ts"), "/app")).toBe("../shared/driver.ts")
  expect(driverLabel(path("hamur-test-driver"), "/app")).toBe("hamur-test-driver")
})

test("a built-in mount is built in by the name its function set, whichever copy of Hamur made it; a path named like a built-in file is not", () => {
  const elsewhere = { ...storage.redis(), driver: "/elsewhere/node_modules/hamur/src/server/storage/drivers/redis.ts" }
  expect([builtInName(elsewhere), driverLabel(elsewhere, "/app")]).toEqual(["redis", "redis"])
  const lookalike = storage.defineStorageDriver({ driver: storage.redis().driver, presets: ["bun"] })()
  expect(builtInName(lookalike)).toBeUndefined()
  expect(builtInName({ builtIn: "nope" })).toBeUndefined()
})

test("a driver of defineStorageDriver called with no options is a mount with empty options, and keeps them through a config merge", () => {
  const mount = storage.defineStorageDriver({ driver: "./drivers/mine.ts", presets: ["bun"] })()
  expect(mount.options).toEqual({})
  expect(isStorageMount(mount)).toBe(true)
  expect(isStorageMount(merge<{ storage: { x: unknown } }>({ storage: { x: mount } }, {}).storage.x)).toBe(true)
})

test("relative drivers resolve from the config's folder, in overlay layers and env blocks too", () => {
  const mine = storage.defineStorageDriver({ driver: "./mine.ts", presets: ["bun"] })
  const config = withDriverPaths(
    {
      storage: { a: mine({}), b: storage.overlay({ layers: [storage.memory(), mine({})] }), c: "memory" },
      $production: { devStorage: { d: mine({}) } },
      $env: { staging: { storage: { e: mine({}) } } },
    },
    "/app",
  )
  const mineFile = resolve("/app/mine.ts")
  const layers = (config.storage.b.options as { layers: Array<{ driver: string }> }).layers
  expect([
    config.storage.a.driver,
    layers[0]!.driver,
    layers[1]!.driver,
    config.storage.c,
    config.$production.devStorage.d.driver,
    config.$env.staging.storage.e.driver,
  ]).toEqual([mineFile, storage.memory().driver, mineFile, "memory", mineFile, mineFile])
})

test("the server entry names a driver that is not built in by its label, and one that does not resolve fails naming it", () => {
  const rootDir = join(import.meta.dir, "../..")
  const view = (driver: string) =>
    ({
      options: {
        rootDir,
        storage: { data: storage.defineStorageDriver({ driver, presets: ["bun"] })({}) },
        devStorage: {},
      },
    }) as unknown as HamurContext
  expect(() => storageEntry(view(join(rootDir, "no-such-driver.ts")))).toThrow(
    'HAMUR_E1390 Cannot find storage driver "./no-such-driver.ts" for mount "data"',
  )
  expect(() => storageEntry(view("no-such-package-1952"))).toThrow(
    'HAMUR_E1390 Cannot find storage driver "no-such-package-1952" for mount "data"',
  )
})

test("a package named like a built-in driver beside that built-in fails the server entry instead of sharing its import", () => {
  const hamur = {
    options: {
      rootDir: join(import.meta.dir, "../.."),
      storage: { cache: storage.redis(), queue: storage.defineStorageDriver({ driver: "redis", presets: ["bun"] })() },
      devStorage: {},
    },
  } as unknown as HamurContext
  expect(() => storageEntry(hamur)).toThrow(
    'HAMUR_E1391 Storage driver "redis" names both the built-in driver and the package "redis"',
  )
})

test("defineStorageDriver without a driver or presets throws a coded error", () => {
  expect(() => storage.defineStorageDriver({ driver: "", presets: ["bun"] })).toThrow(
    /^HAMUR_E2477 defineStorageDriver needs driver/,
  )
  expect(() => storage.defineStorageDriver({ driver: "./x.ts", presets: [] })).toThrow(
    /^HAMUR_E2478 defineStorageDriver\("\.\/x\.ts"\) needs presets/,
  )
})
