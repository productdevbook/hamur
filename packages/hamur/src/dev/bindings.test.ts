import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  absentBindings,
  absentBindingsMessage,
  declaredBindings,
  resolveWrangler,
  startDevBindings,
  wranglerConfigPath,
} from "./bindings.ts"

const roots: string[] = []
const root = () => {
  const dir = mkdtempSync(join(tmpdir(), "hamur-bindings-"))
  roots.push(dir)
  mkdirSync(join(dir, "node_modules"))
  return dir
}
afterEach(() => {
  for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true })
})

test("wranglerConfigPath prefers wrangler.json, then wrangler.jsonc, then wrangler.toml", () => {
  const dir = root()
  expect(wranglerConfigPath(dir)).toBeUndefined()
  writeFileSync(join(dir, "wrangler.toml"), "")
  expect(wranglerConfigPath(dir)).toBe(join(dir, "wrangler.toml"))
  writeFileSync(join(dir, "wrangler.jsonc"), "{}")
  expect(wranglerConfigPath(dir)).toBe(join(dir, "wrangler.jsonc"))
  writeFileSync(join(dir, "wrangler.json"), "{}")
  expect(wranglerConfigPath(dir)).toBe(join(dir, "wrangler.json"))
})

test("resolveWrangler finds the app's wrangler and is undefined without one", () => {
  expect(resolveWrangler(root())).toBeUndefined()
  // a separate dir: Bun's resolver keeps a directory's earlier miss
  const dir = root()
  mkdirSync(join(dir, "node_modules/wrangler"), { recursive: true })
  writeFileSync(
    join(dir, "node_modules/wrangler/package.json"),
    JSON.stringify({ name: "wrangler", version: "0.0.0", main: "index.js" }),
  )
  writeFileSync(join(dir, "node_modules/wrangler/index.js"), "export {};")
  expect(resolveWrangler(dir)).toBe(join(dir, "node_modules/wrangler/index.js"))
})

test("startDevBindings calls getPlatformProxy with remoteBindings false and the app's config, and names a failure", async () => {
  const dir = root()
  const module = join(dir, "fake-wrangler.mjs")
  writeFileSync(
    module,
    `export async function getPlatformProxy(options) { if (options.environment === "boom") throw new Error("no workerd"); globalThis.__proxyOptions = options; return { env: { KV: 1 }, ctx: {}, caches: {}, dispose: async () => {} }; }`,
  )
  const proxy = await startDevBindings({ wrangler: module, configPath: "/app/wrangler.json", environment: "staging" })
  expect(proxy.env).toEqual({ KV: 1 })
  expect((globalThis as { __proxyOptions?: unknown }).__proxyOptions).toEqual({
    configPath: "/app/wrangler.json",
    environment: "staging",
    remoteBindings: false,
  })
  await expect(startDevBindings({ wrangler: module, environment: "boom" })).rejects.toThrow(
    /^HAMUR_E1309 \S+ cannot give a platform proxy: getPlatformProxy failed under Bun: no workerd/,
  )
  const bare = join(dir, "bare-wrangler.mjs")
  writeFileSync(bare, "export {};")
  await expect(startDevBindings({ wrangler: bare })).rejects.toMatchObject({ code: "HAMUR_E1309" })
})

test("a declared binding the proxy left out is named in one message; an environment reads its own block", () => {
  const dir = root()
  const config = join(dir, "wrangler.jsonc")
  writeFileSync(
    config,
    `{ // jsonc
      "kv_namespaces": [{ "binding": "KV", "id": "a" }],
      "ai": { "binding": "AI" },
      "durable_objects": { "bindings": [{ "name": "ROOM", "class_name": "Room" }] },
      "queues": { "producers": [{ "binding": "JOBS", "queue": "jobs" }] },
      "d1_databases": [{ "binding": "DB", "database_id": "x", "remote": true }],
      "vars": { "GREETING": "hi" },
      "env": { "staging": { "r2_buckets": [{ "binding": "FILES", "bucket_name": "f" }] } }
    }`,
  )
  expect(declaredBindings(config, undefined).sort()).toEqual(["AI", "DB", "JOBS", "KV", "ROOM"])
  expect(declaredBindings(config, "staging")).toEqual(["FILES"])
  expect(declaredBindings(join(dir, "none.json"), undefined)).toEqual([])
  const proxyEnv = { KV: {}, ROOM: {}, JOBS: {}, GREETING: "hi" }
  const absent = absentBindings(declaredBindings(config, undefined), proxyEnv)
  expect(absent).toEqual(["AI", "DB"])
  expect(absentBindingsMessage(absent)).toBe(
    "Cloudflare bindings AI, DB of the wrangler config are not in event.runtime.env in dev: remote bindings are off and dev never reaches your Cloudflare account",
  )
  expect(absentBindingsMessage(["AI"])).toBe(
    "Cloudflare binding AI of the wrangler config is not in event.runtime.env in dev: remote bindings are off and dev never reaches your Cloudflare account",
  )
  expect(absentBindings(declaredBindings(config, undefined), { AI: 1, DB: 1, JOBS: 1, KV: 1, ROOM: 1 })).toEqual([])
})
