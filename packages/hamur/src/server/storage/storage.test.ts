import { afterAll, afterEach, beforeEach, describe, expect, type Mock, setSystemTime, spyOn, test } from "bun:test"
import { createHash } from "node:crypto"
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { connect as netConnect } from "node:net"
import { join } from "node:path"
import { Database } from "bun:sqlite"
import { createApp, serveOutput, type FakeApp } from "../../../../../tests/utils/app.ts"
import {
  FAKE_BLOBS_DEPLOY,
  FAKE_BLOBS_REGION,
  FAKE_BLOBS_SITE,
  FAKE_BLOBS_TOKEN,
  fakeNetlifyBlobs,
} from "../../../../../tests/utils/fake-netlify-blobs.ts"
import {
  FAKE_AZURE_ACCOUNT,
  FAKE_AZURE_CONTAINER,
  FAKE_AZURE_KEY,
  FAKE_AZURE_SAS,
  fakeAzureBlob,
} from "../../../../../tests/utils/fake-azure-blob.ts"
import {
  FAKE_PLANETSCALE_PASSWORD,
  FAKE_PLANETSCALE_USER,
  fakePlanetscale,
} from "../../../../../tests/utils/fake-planetscale.ts"
import { fakeRedis } from "../../../../../tests/utils/fake-redis.ts"
import { removeDirectory } from "../../../../../tests/utils/remove.ts"
import { fakeS3 } from "../../../../../tests/utils/fake-s3.ts"
import { serveStorageHandler } from "../../../../../tests/utils/storage-handler.ts"
import { FAKE_BLOB_TOKEN, fakeVercelBlob } from "../../../../../tests/utils/fake-vercel-blob.ts"
import { build } from "../../build/build.ts"
import { createContext } from "../../build/context.ts"
import { createConsoleSink, createLogger } from "../../log/index.ts"
import { setServerLogger } from "../event.ts"
import { cloudflareCacheDriver, type WorkersCache } from "./drivers/cloudflare-cache.ts"
import { cloudflareKvDriver, type KVNamespace } from "./drivers/cloudflare-kv.ts"
import { cloudflareR2Driver, type R2Bucket } from "./drivers/cloudflare-r2.ts"
import { fsDriver } from "./drivers/fs.ts"
import { httpDriver } from "./drivers/http.ts"
import { memoryDriver } from "./drivers/memory.ts"
import { nullDriver } from "./drivers/null.ts"
import { type LayerFactories, overlayDriver } from "./drivers/overlay.ts"
import { netlifyBlobsDriver } from "./drivers/netlify-blobs.ts"
import { planetscaleDriver } from "./drivers/planetscale.ts"
import { redisDriver, type WorkersConnect } from "./drivers/redis.ts"
import { azureBlobDriver } from "./drivers/azure-blob.ts"
import { s3Driver } from "./drivers/s3.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import openBunSql from "../../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../../db/src/connectors/d1-fake.ts"
import { dbStorageDriver } from "../../../../db/src/storage/driver.ts"
import type { Database as SqlDatabase, Dialect } from "../../../../db/src/types.ts"
import { signS3Request } from "./sigv4.ts"
import { sqliteDriver } from "./drivers/sqlite.ts"
import { vercelBlobDriver } from "./drivers/vercel-blob.ts"
import { vercelRuntimeCacheDriver, type RuntimeCache } from "./drivers/vercel-runtime-cache.ts"
import { prefixStorage } from "./prefix.ts"
import { restoreSnapshot } from "./snapshot.ts"
import * as mounts from "../../storage/index.ts"
import { env as envRef } from "../../shared/env-ref.ts"
import {
  createStorage,
  defaultStorage,
  implementStorageDriver,
  disposeStorage,
  inMemoryDefault,
  mountStorage,
  normalizeKey,
  setStorage,
  unmountStorage,
  useStorage,
  withMountDriver,
  type Storage,
  type StorageDriver,
} from "./index.ts"
import { diagnostic, DiagnosticError } from "../../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../config/use.ts"))

const dirs: string[] = []
const sqlites: Array<{ dispose(): Promise<void> }> = []
const openSqlite = (options: Parameters<typeof sqliteDriver>[0]) => {
  const driver = sqliteDriver(options)
  sqlites.push(driver)
  return driver
}
let warn: Mock<typeof console.warn>
beforeEach(() => {
  setServerLogger(createLogger({ sink: createConsoleSink("json") }))
  warn = spyOn(console, "warn").mockImplementation(() => {})
})
afterEach(() => {
  setSystemTime()
  warn.mockRestore()
})
const warnings = () => warn.mock.calls.map((call) => (JSON.parse(String(call[0])) as { msg: string }).msg)

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-storage-"))
  dirs.push(dir)
  return dir
}

/** A Workers KV namespace: `expiration` in seconds, refused under 60 s ahead as KV does, `list` two keys per page. */
function fakeKv() {
  const values = new Map<string, { value: Uint8Array; expiration?: number }>()
  const puts: Array<{ key: string; expiration?: number }> = []
  const counts = { deletes: 0 }
  const live = (key: string) => {
    const entry = values.get(key)
    if (entry?.expiration !== undefined && entry.expiration * 1000 <= Date.now()) values.delete(key)
    return values.get(key)
  }
  const namespace: KVNamespace = {
    async get(key) {
      const entry = live(key)
      return entry ? (entry.value.slice().buffer as ArrayBuffer) : null
    },
    async put(key, value, options) {
      if (options?.expiration !== undefined && options.expiration * 1000 - Date.now() < 60_000)
        throw new Error("KV PUT failed: 400 Invalid expiration")
      const bytes =
        value instanceof ArrayBuffer
          ? new Uint8Array(value)
          : new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
      values.set(key, { value: bytes.slice(), expiration: options?.expiration })
      puts.push({ key, expiration: options?.expiration })
    },
    async delete(key) {
      counts.deletes++
      values.delete(key)
    },
    async list(options = {}) {
      const keys = [...values.keys()].filter((key) => live(key) && key.startsWith(options.prefix ?? "")).sort()
      const start = Number(options.cursor ?? 0)
      const complete = start + 2 >= keys.length
      return {
        keys: keys.slice(start, start + 2).map((name) => ({ name })),
        list_complete: complete,
        ...(complete ? {} : { cursor: String(start + 2) }),
      }
    },
  }
  return { namespace, values, puts, counts }
}

/** An R2 bucket: `list` two keys per page with a cursor and `truncated`, `delete` of one key or a list of at most 1000. */
function fakeR2() {
  const objects = new Map<string, Uint8Array>()
  const counts = { deletes: 0, deleteCalls: 0 }
  const lists: Array<{ prefix?: string; cursor?: string }> = []
  const bucket: R2Bucket = {
    async get(key) {
      const object = objects.get(key)
      return object ? { arrayBuffer: async () => object.slice().buffer as ArrayBuffer } : null
    },
    async put(key, value) {
      const bytes =
        value instanceof ArrayBuffer
          ? new Uint8Array(value)
          : new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
      objects.set(key, bytes.slice())
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys]
      if (list.length > 1000) throw new Error("R2 delete takes at most 1000 keys")
      counts.deleteCalls++
      counts.deletes += list.length
      for (const key of list) objects.delete(key)
    },
    async list(options = {}) {
      lists.push(options)
      const keys = [...objects.keys()].filter((key) => key.startsWith(options.prefix ?? "")).sort()
      const start = Number(options.cursor ?? 0)
      const truncated = start + 2 < keys.length
      return {
        objects: keys.slice(start, start + 2).map((key) => ({ key })),
        truncated,
        ...(truncated ? { cursor: String(start + 2) } : {}),
      }
    },
  }
  return { bucket, objects, counts, lists }
}

/** A Workers `Cache` over a `Map`: a response is kept only with a `cache-control: max-age`, and ends that many seconds after the put. */
function fakeCache() {
  const entries = new Map<string, { body: Uint8Array; until: number }>()
  const counts = { deletes: 0 }
  const puts: Array<{ url: string; cacheControl: string | null }> = []
  const cache: WorkersCache = {
    async match(url) {
      const entry = entries.get(url)
      if (!entry) return undefined
      if (entry.until <= Date.now()) {
        entries.delete(url)
        return undefined
      }
      return new Response(entry.body.slice() as Uint8Array<ArrayBuffer>)
    },
    async put(url, response) {
      if (!new URL(url).protocol.startsWith("http")) throw new TypeError("Cache API keys must be http(s) URLs")
      const cacheControl = response.headers.get("cache-control")
      puts.push({ url, cacheControl })
      const maxAge = /max-age=(\d+)/.exec(cacheControl ?? "")?.[1]
      if (maxAge === undefined) return
      entries.set(url, {
        body: new Uint8Array(await response.arrayBuffer()),
        until: Date.now() + Number(maxAge) * 1000,
      })
    },
    async delete(url) {
      counts.deletes++
      return entries.delete(url)
    },
  }
  return { cache, entries, counts, puts }
}

/**
 * A Runtime Cache over a `Map` that keeps JSON, as the real one does, and ends an entry `ttl` seconds after its write by `Date.now()`.
 * It sees only what `getCache()` would send: a key of the form `<namespace>$<hex hash>`, which the HTTP cache puts into a URL path as it is.
 */
function fakeRuntimeCache() {
  const entries = new Map<string, { json: string; until?: number }>()
  const sets: Array<{ key: string; ttl?: number; name?: string }> = []
  const hashed = (key: string) => {
    if (!/^[a-z]+\$[0-9a-f]+$/.test(key))
      throw new Error(`runtime cache key ${JSON.stringify(key)} is not a hashed key`)
    return key
  }
  const cache: RuntimeCache = {
    async get(raw) {
      const key = hashed(raw)
      const entry = entries.get(key)
      if (!entry) return null
      if (entry.until !== undefined && entry.until <= Date.now()) {
        entries.delete(key)
        return null
      }
      return JSON.parse(entry.json)
    },
    async set(raw, value, options) {
      const key = hashed(raw)
      sets.push({ key, ttl: options?.ttl, name: options?.name })
      entries.set(key, {
        json: JSON.stringify(value),
        until: options?.ttl === undefined ? undefined : Date.now() + options.ttl * 1000,
      })
    },
    async delete(key) {
      entries.delete(hashed(key))
    },
  }
  return { cache, entries, sets }
}

const redis = fakeRedis()

/** `connect` of a fake `cloudflare:sockets`: a Workers socket's stream pair over `node:net`. */
const workersSockets: Array<{ address: { hostname: string; port: number }; options: object }> = []
const workersConnect: WorkersConnect = (address, options) => {
  workersSockets.push({ address, options })
  const socket = netConnect({ host: address.hostname, port: address.port })
  return {
    opened: new Promise((resolve, reject) => socket.once("connect", resolve).once("error", reject)),
    readable: new ReadableStream({
      start(controller) {
        socket.on("data", (chunk: Uint8Array) => controller.enqueue(chunk.slice()))
        socket.on("close", () => controller.close())
      },
    }),
    writable: new WritableStream({
      write: (chunk) =>
        new Promise<void>(
          (resolve, reject) => void socket.write(chunk, (error) => (error ? reject(error) : resolve())),
        ),
    }),
    close: async () => void socket.destroy(),
  }
}
Bun.plugin({
  name: "cloudflare:sockets",
  setup: (build) =>
    void build.module("cloudflare:sockets", () => ({ exports: { connect: workersConnect }, loader: "object" })),
})

/** A real server for the suite, e.g. `redis:8-alpine` in Docker; it does not follow `setSystemTime`, so the tests that move the clock skip it. */
const realRedis = process.env.HAMUR_TEST_REDIS_URL
const run = `${Date.now().toString(36)}-${process.pid}`
const s3 = fakeS3()
const kvFake = fakeKv()
const r2Fake = fakeR2()
const cacheFake = fakeCache()
const blobs = fakeNetlifyBlobs()
const blob = fakeVercelBlob({ pageSize: 2 })
const azure = fakeAzureBlob({ pageSize: 2 })
const azureSas = fakeAzureBlob({ pageSize: 2, sas: true })
const azureOptions = (base: string) => ({
  accountName: FAKE_AZURE_ACCOUNT,
  containerName: FAKE_AZURE_CONTAINER,
  accountKey: FAKE_AZURE_KEY,
  endpoint: azure.endpoint,
  base,
})
const planetscale = fakePlanetscale()
const blobConnection = { token: FAKE_BLOB_TOKEN, api: blob.api, content: blob.content, delay: () => 1 }
const cacheKeyOf = (key: string) => `hamur$${createHash("sha256").update(key).digest("hex")}`
afterAll(() => {
  blobs.stop()
  redis.stop()
  s3.stop()
  blob.stop()
  azure.stop()
  azureSas.stop()
  planetscale.stop()
})
let mountId = 0

const postgresUrl = process.env.HAMUR_TEST_POSTGRES_URL
const mysqlUrl = process.env.HAMUR_TEST_MYSQL_URL
const openDatabases: SqlDatabase[] = []
afterAll(async () => {
  await Promise.all(openDatabases.map((db) => db.close()))
  await Promise.all(sqlites.map((driver) => driver.dispose()))
  await Promise.all(dirs.map((dir) => removeDirectory(dir)))
})

const shared = new Map<Dialect, SqlDatabase>()
function sharedDatabase(dialect: Dialect): SqlDatabase {
  let db = shared.get(dialect)
  if (!db) {
    db =
      dialect === "sqlite"
        ? createDatabase("test", dialect, () =>
            openBunSqlite({ name: "test", dialect, path: join(tmpdirSync(), "db.sqlite") }),
          )
        : createDatabase("test", dialect, () =>
            openBunSql({ name: "test", dialect, url: dialect === "postgres" ? postgresUrl : mysqlUrl }),
          )
    shared.set(dialect, db)
    openDatabases.push(db)
  }
  return db
}

/** A `db` driver over a connection of `dialect`, in a table of its own so the mounts of a suite never meet. */
async function dbDriver(dialect: Dialect): Promise<StorageDriver> {
  const table = `hamur_t${++mountId}`
  const db = sharedDatabase(dialect)
  if (dialect !== "sqlite") await db.exec(`DROP TABLE IF EXISTS ${dialect === "mysql" ? `\`${table}\`` : `"${table}"`}`)
  return dbStorageDriver(() => db, { table }) as StorageDriver
}
const tmpdirSync = () => {
  const dir = join(tmpdir(), `hamur-storage-${crypto.randomUUID()}`)
  dirs.push(dir)
  return dir
}

const storageServers: Array<{ stop: () => void }> = []
afterAll(() => {
  for (const server of storageServers) server.stop()
})
function httpStorage(): Storage {
  const served = serveStorageHandler(`http${++mountId}`, {
    authorize(event) {
      if (event.request.headers.get("authorization") !== "Bearer suite") throw new Error("no token")
    },
  })
  storageServers.push(served)
  return createStorage(httpDriver({ base: served.url, headers: { authorization: "Bearer suite" } }))
}

const layerFactories: LayerFactories = {
  memory: (options) => memoryDriver(options),
  fs: (options, mount) => fsDriver(options as never, mount),
  null: (options) => nullDriver(options),
}
layerFactories.overlay = (options, mount) => overlayDriver(options as never, layerFactories, mount)

const drivers: Array<[string, () => Promise<Storage>, string?]> = [
  ["memory", async () => createStorage(memoryDriver())],
  ["fs", async () => createStorage(fsDriver({ base: join(await tempDir(), "base") }))],
  [
    "overlay of two memory layers",
    async () => createStorage(overlayDriver({ layers: [{ driver: "memory" }, { driver: "memory" }] }, layerFactories)),
  ],
  [
    "overlay of fs over fs",
    async () =>
      createStorage(
        overlayDriver(
          {
            layers: [
              { driver: "fs", base: join(await tempDir(), "top") },
              { driver: "fs", base: join(await tempDir(), "bottom") },
            ],
          },
          layerFactories,
        ),
      ),
  ],
  ["sqlite", async () => createStorage(openSqlite({ path: join(await tempDir(), "db/storage.sqlite") }))],
  ["redis", async () => createStorage(redisDriver({ url: redis.url, base: `t${++mountId}:` }))],
  ["redis over RESP", async () => createStorage(redisDriver({ url: redis.url, base: `t${++mountId}:` }, "node"))],
  [
    "redis over cloudflare:sockets",
    async () => createStorage(redisDriver({ url: redis.url, base: `t${++mountId}:` }, "cloudflare")),
  ],
  ...(realRedis
    ? [
        [
          "redis over RESP on HAMUR_TEST_REDIS_URL",
          async () => createStorage(redisDriver({ url: realRedis, base: `hamur-test:${run}:${++mountId}:` }, "node")),
        ] as [string, () => Promise<Storage>],
      ]
    : []),
  ["db (bun-sqlite)", async () => createStorage(await dbDriver("sqlite"))],
  [
    "db (d1)",
    async () => {
      const db = createDatabase("test", "sqlite", () =>
        openD1({ name: "test", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
      )
      openDatabases.push(db)
      return createStorage(dbStorageDriver(() => db) as StorageDriver)
    },
  ],
  [
    "db (postgres)",
    async () => createStorage(await dbDriver("postgres")),
    postgresUrl ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
  ],
  [
    "db (mysql)",
    async () => createStorage(await dbDriver("mysql")),
    mysqlUrl ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
  ],
  [
    "s3",
    async () =>
      createStorage(
        s3Driver({
          bucket: "test",
          endpoint: s3.endpoint,
          accessKeyId: "k",
          secretAccessKey: "s",
          region: "us-east-1",
          base: `t${++mountId}/`,
        }),
      ),
  ],
  [
    "cloudflare-kv",
    async () =>
      createStorage(
        cloudflareKvDriver({ binding: "KV", base: `t${++mountId}:` }, async () => ({ KV: kvFake.namespace })),
      ),
  ],
  [
    "cloudflare-r2",
    async () =>
      createStorage(
        cloudflareR2Driver({ binding: "BUCKET", base: `t${++mountId}/` }, async () => ({ BUCKET: r2Fake.bucket })),
      ),
  ],
  [
    "netlify-blobs",
    async () => createStorage(netlifyBlobsDriver({ name: `t${++mountId}` }, { context: () => blobs.context() })),
  ],
  [
    "netlify-blobs deployScoped",
    async () =>
      createStorage(
        netlifyBlobsDriver({ name: `t${++mountId}`, deployScoped: true }, { context: () => blobs.context() }),
      ),
  ],
  [
    "cloudflare-cache",
    async () => createStorage(cloudflareCacheDriver({ name: `t${++mountId}` }, async () => fakeCache().cache)),
  ],
  ["vercel-blob", async () => createStorage(vercelBlobDriver({ base: `t${++mountId}/` }, blobConnection))],
  ["azure-blob", async () => createStorage(azureBlobDriver(azureOptions(`t${++mountId}/`)))],
  [
    "azure-blob (SAS)",
    async () =>
      createStorage(
        azureBlobDriver({
          accountName: FAKE_AZURE_ACCOUNT,
          containerName: FAKE_AZURE_CONTAINER,
          sasToken: `?${FAKE_AZURE_SAS}`,
          endpoint: azureSas.endpoint,
          base: `t${++mountId}/`,
        }),
      ),
  ],
  ["planetscale", async () => createStorage(planetscaleDriver({ url: planetscale.endpoint, table: `t${++mountId}` }))],
  ["http", async () => httpStorage()],
  [
    "vercel-runtime-cache",
    async () => {
      const { cache } = fakeRuntimeCache()
      return createStorage(vercelRuntimeCacheDriver({}, () => cache))
    },
  ],
]

for (const [name, make, skip] of drivers) {
  const lists = name !== "cloudflare-cache" && name !== "vercel-runtime-cache"
  const isDb = name.startsWith("db ")
  const withMtime =
    isDb ||
    name.startsWith("overlay") ||
    ["memory", "fs", "sqlite", "s3", "vercel-blob", "azure-blob", "azure-blob (SAS)", "planetscale"].includes(name)
  const native = isDb || ["memory", "sqlite", "planetscale"].includes(name) || name.startsWith("redis")
  const timed = name.includes("HAMUR_TEST_REDIS_URL") ? test.skip : test
  ;(skip ? describe.skip : describe)(`${name} driver${skip ? ` (${skip})` : ""}`, () => {
    test("setItem / getItem go through the serializer", async () => {
      const kv = await make()
      const value = { name: "Ada", at: new Date(0), tags: new Set(["a"]), big: 1n }
      await kv.setItem("user:1", value)
      expect(await kv.getItem("user:1")).toEqual(value)
      expect(await kv.getItem("user:2")).toBeUndefined()
      await kv.setItem("user:1", undefined)
      expect(await kv.hasItem("user:1")).toBe(false)
    })

    test("hasItem and removeItem", async () => {
      const kv = await make()
      await kv.setItem("a", 0)
      expect(await kv.hasItem("a")).toBe(true)
      await kv.removeItem("a")
      expect(await kv.hasItem("a")).toBe(false)
      await kv.removeItem("never-set")
    })

    test("keys are :-separated; / and \\ are separators too", async () => {
      const kv = await make()
      await kv.setItem("a/b\\c", 1)
      expect(await kv.getItem("a:b:c")).toBe(1)
      if (lists) expect(await kv.getKeys()).toEqual(["a:b:c"])
    })

    test.skipIf(!lists)("a prefixStorage view clears below its prefix and keeps the item named like it", async () => {
      const kv = await make()
      await kv.setItem("u", "self")
      await kv.setMeta("u", { tag: "x" })
      await kv.setItem("u:1", 1)
      await kv.setItem("u:a:2", 2)
      await kv.setItem("uv:1", 3)
      await prefixStorage(kv, "u").clear()
      expect(await kv.getItem("u")).toBe("self")
      expect((await kv.getMeta("u")).tag).toBe("x")
      expect(await kv.getItem("uv:1")).toBe(3)
      expect(await kv.getKeys()).toEqual(["u", "uv:1"])
    })

    test.skipIf(!lists)("getKeys and clear take a prefix by whole segments", async () => {
      const kv = await make()
      for (const key of ["user", "user:1", "user:2:x", "users:1", "post:1"]) await kv.setItem(key, key)
      expect((await kv.getKeys("user")).sort()).toEqual(["user", "user:1", "user:2:x"])
      expect((await kv.getKeys()).sort()).toEqual(["post:1", "user", "user:1", "user:2:x", "users:1"])
      await kv.clear("user")
      expect((await kv.getKeys()).sort()).toEqual(["post:1", "users:1"])
      await kv.clear()
      expect(await kv.getKeys()).toEqual([])
    })

    test("a key and keys below it live side by side", async () => {
      const kv = await make()
      await kv.setItem("a", "top")
      await kv.setItem("a:b", "below")
      expect(await kv.getItem("a")).toBe("top")
      expect(await kv.getItem("a:b")).toBe("below")
    })

    timed("ttl expires items for get, has and getKeys", async () => {
      const kv = await make()
      setSystemTime(new Date(1_000_000))
      await kv.setItem("short", 1, { ttl: 60 })
      await kv.setItem("long", 2)
      setSystemTime(new Date(1_000_000 + 59_000))
      expect(await kv.getItem("short")).toBe(1)
      setSystemTime(new Date(1_000_000 + 60_000))
      expect(await kv.getItem("short")).toBeUndefined()
      expect(await kv.hasItem("short")).toBe(false)
      if (lists) expect(await kv.getKeys()).toEqual(["long"])
      await expect(kv.setItem("x", 1, { ttl: 0 })).rejects.toThrow("ttl")
      await expect(kv.setItem("x", 1, { ttl: Number.NaN })).rejects.toThrow("ttl")
    })

    timed("getItemRaw / setItemRaw keep bytes as they are, with ttl", async () => {
      const kv = await make()
      const bytes = new Uint8Array([0, 10, 255, 10])
      await kv.setItemRaw("bin", bytes)
      expect(await kv.getItemRaw("bin")).toEqual(bytes)
      bytes[0] = 9
      expect((await kv.getItemRaw("bin"))![0]).toBe(0)
      setSystemTime(new Date(5_000))
      await kv.setItemRaw("tmp", bytes, { ttl: 1 })
      setSystemTime(new Date(6_000))
      expect(await kv.getItemRaw("tmp")).toBeUndefined()
      await expect(kv.setItemRaw("bad", "text" as never)).rejects.toThrow("Uint8Array")
    })

    test("keys that would walk out of the mount are refused", async () => {
      const kv = await make()
      for (const key of ["..", "a:..:b", "../etc/passwd", "a/./b", "a\0b", "", ":"]) {
        await expect(kv.setItem(key, 1)).rejects.toThrow(DiagnosticError)
        await expect(kv.getItem(key)).rejects.toThrow(DiagnosticError)
      }
      await expect(kv.getKeys("..")).rejects.toThrow(DiagnosticError)
      await expect(kv.clear("a:..")).rejects.toThrow(DiagnosticError)
    })

    test("keys with dots, percent signs and unicode round-trip", async () => {
      const kv = await make()
      for (const key of ["a.b", "...x", "%2e%2e", "ç:ı", "file.data"]) await kv.setItem(key, key)
      for (const key of ["a.b", "...x", "%2e%2e", "ç:ı", "file.data"]) expect(await kv.getItem(key)).toBe(key)
      if (lists) expect((await kv.getKeys()).sort()).toEqual(["%2e%2e", "...x", "a.b", "file.data", "ç:ı"].sort())
    })

    timed("getMeta gives what the backend knows, merged with the custom fields of setMeta", async () => {
      const kv = await make()
      setSystemTime(new Date(1_000_000))
      await kv.setItemRaw("file", new Uint8Array([1, 2, 3, 4, 5]), { ttl: 60 })
      const meta = await kv.getMeta("file")
      if (withMtime) expect(meta.mtime).toBeInstanceOf(Date)
      if (!name.startsWith("redis")) expect(meta.size).toBe(5)
      expect(meta.expires).toBe(1_060_000)
      await kv.setMeta("file", { owner: "ada", at: new Date(0) })
      expect(await kv.getMeta("file")).toEqual({ ...meta, owner: "ada", at: new Date(0) })
      expect(await kv.getMeta("missing")).toEqual({})
      await kv.removeMeta("file")
      expect(await kv.getMeta("file")).toEqual(meta)
      await expect(kv.setMeta("file", [] as never)).rejects.toThrow(
        "HAMUR_E2218 setMeta takes an object (got an array)",
      )
      await expect(kv.setMeta("missing", { owner: "ada" })).rejects.toThrow(
        'HAMUR_E2219 storage: setMeta of "missing" needs an existing item',
      )
    })

    timed("metadata ends with its item and follows the expiry of each write", async () => {
      const kv = await make()
      setSystemTime(new Date(1_000_000))
      await kv.setItem("x", 1, { ttl: 1 })
      await kv.setMeta("x", { owner: "a" })
      setSystemTime(new Date(1_002_000))
      await kv.setItem("x", 2)
      expect(await kv.getMeta("x")).not.toHaveProperty("owner")
      await kv.setItem("session", 1, { ttl: 10 })
      await kv.setMeta("session", { owner: "b" })
      await kv.setItem("session", 2, { ttl: 100 })
      setSystemTime(new Date(1_050_000))
      expect(await kv.getMeta("session")).toMatchObject({ owner: "b", expires: 1_102_000 })
      await kv.setItem("session", 3)
      setSystemTime(new Date(2_000_000))
      expect(await kv.getMeta("session")).toMatchObject({ owner: "b" })
    })

    test("metadata keys are never listed and go with removeItem, setItem of undefined and clear", async () => {
      const kv = await make()
      for (const key of ["a", "a:1", "b"]) {
        await kv.setItem(key, 1)
        await kv.setMeta(key, { tag: key })
      }
      if (lists) expect((await kv.getKeys()).sort()).toEqual(["a", "a:1", "b"])
      await kv.removeItem("b")
      await kv.setItem("b", 2)
      expect(await kv.getMeta("b")).not.toHaveProperty("tag")
      await kv.setMeta("b", { tag: "b" })
      await kv.setItem("b", undefined)
      await kv.setItem("b", 3)
      expect(await kv.getMeta("b")).not.toHaveProperty("tag")
      if (lists) {
        await kv.clear("a")
        await kv.setItem("a", 1)
        await kv.setItem("a:1", 1)
        expect(await kv.getMeta("a")).not.toHaveProperty("tag")
        expect(await kv.getMeta("a:1")).not.toHaveProperty("tag")
      }
    })

    test("getItems gives the values in the given order, undefined for a missing key, and setItems writes many", async () => {
      const kv = await make()
      expect(await kv.getItems([])).toEqual([])
      await kv.setItems([
        { key: "a", value: { n: 1, at: new Date(0) } },
        { key: "b/c", value: "text" },
        { key: "gone", value: 1 },
        { key: "gone", value: undefined },
        { key: "dup", value: 1 },
        { key: "dup", value: 2 },
      ])
      expect(await kv.getItems(["dup", "missing", "b:c", "a", "gone", "a"])).toEqual([
        { key: "dup", value: 2 },
        { key: "missing", value: undefined },
        { key: "b:c", value: "text" },
        { key: "a", value: { n: 1, at: new Date(0) } },
        { key: "gone", value: undefined },
        { key: "a", value: { n: 1, at: new Date(0) } },
      ])
      await kv.setItems([])
    })

    test("getItems agrees with getItem for every key", async () => {
      const kv = await make()
      const items = Array.from({ length: 10 }, (_, i) => ({ key: `k:${i}`, value: { i } }))
      await kv.setItems(items)
      const batch = await kv.getItems(items.map((item) => item.key))
      for (const [i, item] of items.entries()) expect(batch[i]!.value).toEqual(await kv.getItem(item.key))
    })

    timed("setItems and getItems follow ttl per item, and a write refreshes the item's metadata", async () => {
      const kv = await make()
      setSystemTime(new Date(1_000_000))
      await kv.setItem("session", 0, { ttl: 10 })
      await kv.setMeta("session", { owner: "a" })
      await kv.setItems([
        { key: "session", value: 1, options: { ttl: 100 } },
        { key: "short", value: 2, options: { ttl: 60 } },
        { key: "plain", value: 3 },
      ])
      expect(await kv.getMeta("session")).toMatchObject({ owner: "a", expires: 1_100_000 })
      setSystemTime(new Date(1_060_000))
      expect(await kv.getItems(["session", "short", "plain"])).toEqual([
        { key: "session", value: 1 },
        { key: "short", value: undefined },
        { key: "plain", value: 3 },
      ])
      setSystemTime(new Date(1_100_000))
      expect((await kv.getItems(["session"]))[0]!.value).toBeUndefined()
      await kv.setItems([{ key: "session", value: 4 }])
      expect(await kv.getMeta("session")).not.toHaveProperty("expires", 1_100_000)
      await expect(kv.setItems([{ key: "x", value: 1, options: { ttl: 0 } }])).rejects.toThrow("ttl")
    })

    test("setItems of undefined removes the key and its metadata, and a refused key writes nothing", async () => {
      const kv = await make()
      await kv.setItem("a", 1)
      await kv.setMeta("a", { tag: "a" })
      await kv.setItems([{ key: "a", value: undefined }])
      await kv.setItem("a", 2)
      expect(await kv.getMeta("a")).not.toHaveProperty("tag")
      const message = 'HAMUR_E2210 Storage key "b$" ends in "$", which marks metadata'
      await expect(
        kv.setItems([
          { key: "fine", value: 1 },
          { key: "b$", value: 1 },
        ]),
      ).rejects.toThrow(message)
      await expect(kv.getItems(["fine", "b$"])).rejects.toThrow(message)
      expect(await kv.hasItem("fine")).toBe(false)
    })

    timed("a batch spanning two mounts keeps each mount's items, metadata and expiry apart", async () => {
      const [first, second] = [await make(), await make()]
      setSystemTime(new Date(1_000_000))
      await Promise.all([
        first.setItems([
          { key: "k", value: "first" },
          { key: "t", value: 1, options: { ttl: 10 } },
        ]),
        second.setItems([
          { key: "k", value: "second" },
          { key: "only", value: 2 },
        ]),
      ])
      await first.setMeta("k", { tag: 1 })
      const [a, b] = await Promise.all([first.getItems(["k", "t", "only"]), second.getItems(["k", "t", "only"])])
      expect(a).toEqual([
        { key: "k", value: "first" },
        { key: "t", value: 1 },
        { key: "only", value: undefined },
      ])
      expect(b).toEqual([
        { key: "k", value: "second" },
        { key: "t", value: undefined },
        { key: "only", value: 2 },
      ])
      expect(await second.getMeta("k")).not.toHaveProperty("tag")
      await first.setItems([{ key: "k", value: undefined }])
      expect((await second.getItems(["k"]))[0]!.value).toBe("second")
      setSystemTime(new Date(1_011_000))
      expect((await first.getItems(["t"]))[0]!.value).toBeUndefined()
    })

    if (lists)
      test("getKeys maxDepth counts the segments below the prefix", async () => {
        const kv = await make()
        for (const key of ["a", "a:1", "a:b:2", "a:b:c:3", "b:1"]) await kv.setItem(key, key)
        await kv.setMeta("a:1", { tag: 1 })
        expect((await kv.getKeys("a", { maxDepth: 1 })).sort()).toEqual(["a", "a:1"])
        expect((await kv.getKeys("a", { maxDepth: 0 })).sort()).toEqual(["a"])
        expect((await kv.getKeys("a", { maxDepth: 2 })).sort()).toEqual(["a", "a:1", "a:b:2"])
        expect((await kv.getKeys("", { maxDepth: 1 })).sort()).toEqual(["a", "b:1"].filter((key) => !key.includes(":")))
        expect((await kv.getKeys("", { maxDepth: 2 })).sort()).toEqual(["a", "a:1", "b:1"])
        expect((await kv.getKeys("a", {})).length).toBe(4)
        for (const maxDepth of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "1" as never])
          await expect(kv.getKeys("a", { maxDepth })).rejects.toThrow(DiagnosticError)
      })

    test("a key ending in $ is refused by every method", async () => {
      const kv = await make()
      const message = 'HAMUR_E2210 Storage key "a:b$" ends in "$", which marks metadata'
      await expect(kv.getItem("a:b$")).rejects.toThrow(message)
      await expect(kv.setItem("a:b$", 1)).rejects.toThrow(message)
      await expect(kv.hasItem("a:b$")).rejects.toThrow(message)
      await expect(kv.removeItem("a:b$")).rejects.toThrow(message)
      await expect(kv.getItemRaw("a:b$")).rejects.toThrow(message)
      await expect(kv.setItemRaw("a:b$", new Uint8Array(1))).rejects.toThrow(message)
      await expect(kv.getMeta("a:b$")).rejects.toThrow(message)
      await expect(kv.setMeta("a:b$", {})).rejects.toThrow(message)
      await expect(kv.removeMeta("a:b$")).rejects.toThrow(message)
      await expect(kv.increment("a:b$")).rejects.toThrow(message)
      await expect(kv.clear("a:b$")).rejects.toThrow(
        new DiagnosticError("HAMUR_E2211", 'Storage prefix "a:b$" ends in "$", which marks metadata'),
      )
      await expect(kv.clear("a$$")).rejects.toThrow('Storage prefix "a$$" ends in "$", which marks metadata')
      if (lists) await kv.clear("a$:b")
      await kv.setItem("a$:b", 1)
      expect(await kv.getItem("a$:b")).toBe(1)
    })

    test("increment starts at 0, adds an integer and stores a number getItem reads", async () => {
      const kv = await make()
      expect(await kv.increment("n")).toBe(1)
      expect(await kv.increment("n", 4)).toBe(5)
      expect(await kv.increment("n", -7)).toBe(-2)
      expect(await kv.getItem("n")).toBe(-2)
      await kv.setItem("m", 10)
      expect(await kv.increment("m")).toBe(11)
      await expect(kv.increment("n", 1.5)).rejects.toThrow("HAMUR_E2220 increment needs an integer (got 1.5)")
      await kv.setItem("o", { a: 1 })
      await expect(kv.increment("o")).rejects.toThrow(
        'storage: increment of "o" needs an integer value (got an object)',
      )
      await kv.setItem("f", 2.5)
      await expect(kv.increment("f")).rejects.toThrow('increment of "f" needs an integer value (got 2.5)')
      expect(await kv.getItem("o")).toEqual({ a: 1 })
    })

    test("increment refuses a by or a result outside the safe integer range and stores nothing", async () => {
      const kv = await make()
      await expect(kv.increment("range", 2 ** 64)).rejects.toThrow(
        new DiagnosticError("HAMUR_E2221", "increment needs a safe integer (got 18446744073709552000)"),
      )
      expect(await kv.hasItem("range")).toBe(false)
      await kv.setItem("top", Number.MAX_SAFE_INTEGER)
      await expect(kv.increment("top")).rejects.toThrow(
        new RangeError(
          'storage: increment of "top" by 1 leaves the safe integer range (the value is 9007199254740991)',
        ),
      )
      expect(await kv.getItem("top")).toBe(Number.MAX_SAFE_INTEGER)
      await kv.setItem("low", -Number.MAX_SAFE_INTEGER)
      await expect(kv.increment("low", -1)).rejects.toThrow(RangeError)
      expect(await kv.getItem("low")).toBe(-Number.MAX_SAFE_INTEGER)
      await kv.setItem("huge", 2 ** 60)
      await expect(kv.increment("huge")).rejects.toThrow(
        'storage: increment of "huge" needs a safe integer value (got 1152921504606847000)',
      )
      expect(await kv.getItem("huge")).toBe(2 ** 60)
      await kv.setItem("over", 2 ** 53)
      await expect(kv.increment("over", -1)).rejects.toThrow(
        'storage: increment of "over" needs a safe integer value (got 9007199254740992)',
      )
      expect(await kv.getItem("over")).toBe(2 ** 53)
    })

    timed("increment's ttl applies only when the call creates the key", async () => {
      const kv = await make()
      setSystemTime(new Date(1_000_000))
      expect(await kv.increment("hits", 1, { ttl: 60 })).toBe(1)
      setSystemTime(new Date(1_030_000))
      expect(await kv.increment("hits", 1, { ttl: 60 })).toBe(2)
      setSystemTime(new Date(1_059_000))
      expect(await kv.getItem("hits")).toBe(2)
      setSystemTime(new Date(1_060_000))
      expect(await kv.getItem("hits")).toBeUndefined()
      expect(await kv.increment("hits", 1, { ttl: 60 })).toBe(1)
      await kv.setItem("kept", 5, { ttl: 10 })
      expect(await kv.increment("kept")).toBe(6)
      setSystemTime(new Date(1_070_000))
      expect(await kv.getItem("kept")).toBeUndefined()
      await expect(kv.increment("x", 1, { ttl: 0 })).rejects.toThrow("ttl")
      await kv.increment("plain")
      await kv.setItem("written", 7)
      expect(await kv.increment("plain", 1, { ttl: 1 })).toBe(2)
      expect(await kv.increment("written", 1, { ttl: 1 })).toBe(8)
      setSystemTime(new Date(1_100_000))
      expect(await kv.getItem("plain")).toBe(2)
      expect(await kv.getItem("written")).toBe(8)
      expect(await kv.getMeta("plain")).not.toHaveProperty("expires")
    })

    test("100 concurrent increments give 100", async () => {
      const kv = await make()
      const results = await Promise.all(Array.from({ length: 100 }, () => kv.increment("count")))
      expect(await kv.getItem("count")).toBe(100)
      expect(results.sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1))
    })

    test(
      native
        ? "increment is native and logs nothing"
        : "increment falls back to a lock of this process and warns once per mount",
      async () => {
        const kv = await make()
        await kv.increment("a")
        await kv.increment("b")
        const other = await make()
        await other.increment("a")
        const label = name.startsWith("s3")
          ? "s3"
          : name.startsWith("netlify-blobs")
            ? "netlify-blobs"
            : name.startsWith("overlay")
              ? "overlay"
              : name.startsWith("azure-blob")
                ? "azure-blob"
                : name.replace(" private", "")
        expect(warnings()).toEqual(
          native
            ? []
            : [
                diagnostic("HAMUR_W2032", `increment on ${label} is not atomic across instances`),
                diagnostic("HAMUR_W2032", `increment on ${label} is not atomic across instances`),
              ],
        )
      },
    )
  })
}

describe("increment is atomic across instances of a native driver", () => {
  test("sqlite: 4 processes add 50 each to one file", async () => {
    const path = join(await tempDir(), "count.sqlite")
    const script = `
      import { sqliteDriver } from ${JSON.stringify(join(import.meta.dir, "drivers/sqlite.ts"))};
      import { createStorage } from ${JSON.stringify(join(import.meta.dir, "index.ts"))};
      const kv = createStorage(sqliteDriver({ path: ${JSON.stringify(path)} }));
      await kv.getKeys();
      for (let i = 0; i < 50; i++) await kv.increment("count");
    `
    const file = join(await tempDir(), "add.ts")
    await writeFile(file, script)
    await createStorage(openSqlite({ path })).getKeys()
    const runs = Array.from({ length: 4 }, () => Bun.spawn([process.execPath, file], { stderr: "pipe" }))
    const codes = await Promise.all(runs.map((run) => run.exited))
    const errors = await Promise.all(runs.map((run) => new Response(run.stderr).text()))
    expect({ codes, errors }).toEqual({ codes: [0, 0, 0, 0], errors: ["", "", "", ""] })
    expect(await createStorage(openSqlite({ path })).getItem("count")).toBe(200)
  })

  test("redis: two drivers on one base add 100 concurrently", async () => {
    const base = `t${++mountId}:`
    const one = createStorage(redisDriver({ url: redis.url, base }))
    const two = createStorage(redisDriver({ url: redis.url, base }))
    await Promise.all(Array.from({ length: 100 }, (_, i) => (i % 2 ? one : two).increment("count")))
    expect(await one.getItem("count")).toBe(100)
    expect(redis.commands.filter((command) => command === "EVAL").length).toBeGreaterThanOrEqual(100)
  })

  test("memory: two storages over one driver add 100 concurrently", async () => {
    const driver = memoryDriver()
    const one = createStorage(driver)
    const two = createStorage(driver)
    await Promise.all(Array.from({ length: 100 }, (_, i) => (i % 2 ? one : two).increment("count")))
    expect(await one.getItem("count")).toBe(100)
  })
})

describe("storage metadata details", () => {
  test("a mount names itself in the increment error", async () => {
    const kv = createStorage(memoryDriver(), "x")
    await kv.setItem("k", { a: 1 })
    await expect(kv.increment("k")).rejects.toThrow(
      'storage "x": increment of "k" needs an integer value (got an object)',
    )
  })

  test("redis increment with ttl is one EVAL of INCRBY and PEXPIREAT, so the key never exists without its expiry", async () => {
    const kv = createStorage(redisDriver({ url: redis.url, base: "px:" }))
    await kv.getKeys()
    const at = redis.commands.length
    await kv.increment("hits", 1, { ttl: 60 })
    expect(redis.commands.slice(at)).toEqual(["EVAL"])
    const expires = redis.data.get("px:hits")!.expires!
    expect(expires).toBeGreaterThan(Date.now() + 59_000)
    await kv.increment("hits", 1, { ttl: 120 })
    expect(redis.data.get("px:hits")!.expires).toBe(expires)
    redis.failing.add("EVAL")
    await expect(kv.increment("cut", 1, { ttl: 60 })).rejects.toThrow("EVAL refused by the test")
    expect(redis.data.has("px:cut")).toBe(false)
    expect(await kv.increment("cut", 1, { ttl: 60 })).toBe(1)
    await kv.increment("forever")
    await kv.increment("forever", 1, { ttl: 60 })
    expect(redis.data.get("px:forever")!.expires).toBeUndefined()
    await kv.setItem("text", "a")
    await expect(kv.increment("text", 1, { ttl: 60 })).rejects.toThrow('increment of "text" needs an integer value')
  })

  test("redis: a key removed while others increment it with ttl always comes back with its expiry", async () => {
    const one = createStorage(redisDriver({ url: redis.url, base: "race:" }, "node"))
    const two = createStorage(redisDriver({ url: redis.url, base: "race:" }, "cloudflare"))
    await Promise.all(
      Array.from({ length: 200 }, (_, i) =>
        i % 3 === 0 ? one.removeItem("lock") : (i % 2 ? one : two).increment("lock", 1, { ttl: 60 }),
      ),
    )
    await two.removeItem("lock")
    await one.increment("lock", 1, { ttl: 60 })
    expect(redis.data.get("race:lock")!.expires).toBeGreaterThan(Date.now())
    for (let i = 0; i < 20; i++) {
      await Promise.all([
        one.increment("lock", 1, { ttl: 60 }),
        two.removeItem("lock"),
        two.increment("lock", 1, { ttl: 60 }),
      ])
      const entry = redis.data.get("race:lock")
      if (entry) expect(entry.expires).toBeGreaterThan(Date.now())
    }
  })

  test("the fallback increment and removeItem of one key take turns, so a removed counter is not written back", async () => {
    const driver = fsDriver({ base: join(await tempDir(), "turns") })
    const kv = createStorage(driver)
    const read = driver.getItem.bind(driver)
    const reading = Promise.withResolvers<void>()
    const proceed = Promise.withResolvers<void>()
    driver.getItem = async (key) => {
      const bytes = await read(key)
      if (key === "lock") {
        reading.resolve()
        await proceed.promise
      }
      return bytes
    }
    await kv.increment("lock", 1, { ttl: 60 })
    const second = kv.increment("lock", 1, { ttl: 60 })
    await reading.promise
    const removed = kv.removeItem("lock")
    proceed.resolve()
    expect(await second).toBe(2)
    await removed
    expect(await kv.hasItem("lock")).toBe(false)
    expect(await kv.increment("lock", 1, { ttl: 60 })).toBe(1)
  })

  test("the fallback lock belongs to the driver, so two storages over one driver serialize", async () => {
    const driver = fsDriver({ base: join(await tempDir(), "shared") })
    const one = createStorage(driver)
    const two = createStorage(driver)
    await Promise.all(Array.from({ length: 100 }, (_, i) => (i % 2 ? one : two).increment("count")))
    expect(await one.getItem("count")).toBe(100)
  })

  test("a custom driver without getMeta keeps the expiry of a counter and of an item in <key>$", async () => {
    const inner = memoryDriver()
    const driver: StorageDriver = {
      getItem: (key) => inner.getItem(key),
      setItem: (key, value, expires) => inner.setItem(key, value, expires),
      hasItem: (key) => inner.hasItem(key),
      removeItem: (key) => inner.removeItem(key),
      getKeys: (prefix) => inner.getKeys(prefix),
      clear: (prefix) => inner.clear(prefix),
    }
    const kv = createStorage(driver)
    setSystemTime(new Date(1_000_000))
    expect(await kv.increment("hits", 1, { ttl: 60 })).toBe(1)
    setSystemTime(new Date(1_030_000))
    expect(await kv.increment("hits", 1, { ttl: 60 })).toBe(2)
    expect(await kv.getMeta("hits")).toEqual({ expires: 1_060_000 })
    await kv.setItem("kept", 5, { ttl: 10 })
    expect(await kv.increment("kept")).toBe(6)
    await kv.setMeta("kept", { owner: "a" })
    await kv.removeMeta("kept")
    expect(await kv.increment("kept")).toBe(7)
    expect(await kv.getKeys()).toEqual(["hits", "kept"])
    setSystemTime(new Date(1_060_000))
    expect(await kv.getItem("hits")).toBeUndefined()
    expect(await kv.getItem("kept")).toBeUndefined()
    expect(await inner.getKeys("")).toEqual([])
    expect(warnings()).toEqual([
      diagnostic("HAMUR_W2032", "increment on a custom driver is not atomic across instances"),
    ])
  })

  test("redis getMeta gives the expiry from PTTL", async () => {
    const kv = createStorage(redisDriver({ url: redis.url, base: "pt:" }))
    setSystemTime(new Date(1_000_000))
    await kv.setItem("a", 1, { ttl: 60 })
    await kv.setItem("b", 1)
    expect(await kv.getMeta("a")).toEqual({ expires: 1_060_000 })
    expect(await kv.getMeta("b")).toEqual({})
    expect(await kv.getMeta("c")).toEqual({})
  })

  test("s3 meta comes from the object's first bytes and size, without the envelope header", async () => {
    const kv = createStorage(
      s3Driver({
        bucket: "test",
        endpoint: s3.endpoint,
        accessKeyId: "k",
        secretAccessKey: "s",
        region: "us-east-1",
        base: `m${++mountId}/`,
      }),
    )
    const value = new Uint8Array(100).fill(7)
    await kv.setItemRaw("big", value, { ttl: 60 })
    const meta = await kv.getMeta("big")
    expect(meta.size).toBe(100)
    expect(meta.mtime).toBeInstanceOf(Date)
    expect(meta.expires).toBeGreaterThan(Date.now())
    setSystemTime(new Date(Date.now() + 61_000))
    expect(await kv.getMeta("big")).toEqual({})
    setSystemTime()
  })

  test("a sqlite open that failed is not kept", async () => {
    const path = join(await tempDir(), "broken.sqlite")
    await writeFile(path, "not a database".repeat(100))
    const driver = openSqlite({ path })
    await expect(driver.getItem("k")).rejects.toThrow()
    await rm(path)
    await driver.setItem("k", new Uint8Array([1]))
    expect(await driver.getItem("k")).toEqual(new Uint8Array([1]))
  })

  test("sqlite adds the mtime column to a table made before it", async () => {
    const path = join(await tempDir(), "old.sqlite")
    const db = new Database(path, { create: true })
    db.run(`CREATE TABLE "storage" (key TEXT PRIMARY KEY, value BLOB NOT NULL, expires INTEGER)`)
    db.query(`INSERT INTO "storage" (key, value, expires) VALUES (?, ?, NULL)`).run(
      "old",
      new TextEncoder().encode("1"),
    )
    db.close()
    const kv = createStorage(openSqlite({ path }))
    expect(await kv.getMeta("old")).toEqual({ size: 1 })
    expect(await kv.increment("old")).toBe(2)
    expect((await kv.getMeta("old")).mtime).toBeInstanceOf(Date)
  })

  test("sqlite: 4 processes opening an old table at once all add the mtime column without failing", async () => {
    for (let round = 0; round < 3; round++) {
      const path = join(await tempDir(), "old.sqlite")
      const db = new Database(path, { create: true })
      db.run(`CREATE TABLE "storage" (key TEXT PRIMARY KEY, value BLOB NOT NULL, expires INTEGER)`)
      db.close()
      const file = join(await tempDir(), "open.ts")
      await writeFile(
        file,
        `import { sqliteDriver } from ${JSON.stringify(join(import.meta.dir, "drivers/sqlite.ts"))};
        await Bun.sleep(Math.max(0, Number(process.argv[2]) - Date.now()));
        await sqliteDriver({ path: ${JSON.stringify(path)} }).getItem("x");`,
      )
      const at = String(Date.now() + 300)
      const runs = Array.from({ length: 4 }, () => Bun.spawn([process.execPath, file, at], { stderr: "pipe" }))
      const codes = await Promise.all(runs.map((run) => run.exited))
      const errors = await Promise.all(runs.map((run) => new Response(run.stderr).text()))
      expect({ codes, errors }).toEqual({ codes: [0, 0, 0, 0], errors: ["", "", "", ""] })
    }
  })
})

describe("fs driver files", () => {
  test("a sweep preserves a replacement published after it read an expired header", async () => {
    const base = await tempDir()
    const writer = fsDriver({ base })
    await writer.setItem("shared", new Uint8Array([1]), Date.now() - 1)
    const sweeping = fsDriver({ base }, "session", {
      sweepEveryMs: 60_000,
      beforeSweepRename: () => writer.setItem("shared", new Uint8Array([2])),
    })
    await sweeping.dispose?.()
    expect(await writer.getItem("shared")).toEqual(new Uint8Array([2]))
    expect(await readdir(base)).toEqual(["shared.data"])
  })

  test("a failed replacement leaves no temporary file", async () => {
    const base = await tempDir()
    const kv = createStorage(fsDriver({ base }))
    await mkdir(join(base, "held.data"))
    await expect(kv.setItem("held", "value")).rejects.toThrow()
    expect(await readdir(base)).toEqual(["held.data"])
  })

  test("files stay inside base, and clear leaves other files alone", async () => {
    const root = await tempDir()
    const base = join(root, "base")
    const kv = createStorage(fsDriver({ base }))
    await kv.setItem("..x:..y", 1)
    await kv.setItem("%2E%2E:z", 2)
    await writeFile(join(root, "outside.txt"), "keep")
    expect(await readdir(root)).toEqual(expect.arrayContaining(["base", "outside.txt"]))
    expect((await readdir(base, { recursive: true })).every((name) => !name.split("/").includes(".."))).toBe(true)
    await writeFile(join(base, "notes.txt"), "keep")
    await kv.clear()
    expect(await kv.getKeys()).toEqual([])
    expect(await readdir(base)).toContain("notes.txt")
    expect(await readdir(root)).toContain("outside.txt")
  })

  test("base is required", () => {
    expect(() => fsDriver({} as never)).toThrow('"base"')
  })
})

describe("fs options", () => {
  test("readOnly: reads work, every write throws and names the mount", async () => {
    const base = join(await tempDir(), "base")
    await createStorage(fsDriver({ base })).setItem("a", 1)
    const kv = createStorage(fsDriver({ base, readOnly: true }, "assets-like"))
    expect(await kv.getItem("a")).toBe(1)
    expect(await kv.getKeys()).toEqual(["a"])
    const message = 'storage "assets-like" is read-only'
    await expect(kv.setItem("b", 2)).rejects.toThrow(new TypeError(message))
    await expect(kv.setItemRaw("b", new Uint8Array(1))).rejects.toThrow(message)
    await expect(kv.setItems([{ key: "b", value: 2 }])).rejects.toThrow(message)
    await expect(kv.removeItem("a")).rejects.toThrow(message)
    await expect(kv.clear()).rejects.toThrow(message)
    await expect(kv.increment("n")).rejects.toThrow(message)
    expect(await kv.getItem("a")).toBe(1)
    expect(await kv.hasItem("b")).toBe(false)
  })

  test("a file the driver did not write is refused with its code", async () => {
    const base = join(await tempDir(), "base")
    const kv = createStorage(fsDriver({ base }))
    await kv.setItem("a", 1)
    const [file] = await readdir(base)
    await writeFile(join(base, file!), "no header here")
    await expect(kv.getItem("a")).rejects.toThrow(/HAMUR_E2194 Storage file .* is not in the fs driver format/)
  })

  test("noClear: clear does nothing, removeItem still works", async () => {
    const kv = createStorage(fsDriver({ base: join(await tempDir(), "base"), noClear: true }))
    await kv.setItem("a", 1)
    await kv.setItem("b:c", 2)
    await kv.clear()
    await kv.clear("b")
    expect((await kv.getKeys()).sort()).toEqual(["a", "b:c"])
    await kv.removeItem("a")
    expect(await kv.getKeys()).toEqual(["b:c"])
  })

  test("ignore: keys matching a glob are left out of getKeys only", async () => {
    const kv = createStorage(fsDriver({ base: join(await tempDir(), "base"), ignore: ["tmp/**", "**/*.bak", "draft"] }))
    for (const key of ["a", "tmp:x", "tmp:y:z", "b:c.bak", "b:c", "draft", "drafts"]) await kv.setItem(key, key)
    expect((await kv.getKeys()).sort()).toEqual(["a", "b:c", "drafts"])
    expect((await kv.getKeys("tmp")).sort()).toEqual([])
    expect(await kv.getItem("tmp:x")).toBe("tmp:x")
    expect(await kv.hasItem("draft")).toBe(true)
  })

  test("ignore must be a list of strings", () => {
    expect(() => fsDriver({ base: "x", ignore: "tmp" as never })).toThrow(
      `HAMUR_E2173 The fs storage driver's "ignore" must be a list of glob patterns`,
    )
    expect(() => fsDriver({ base: "x", ignore: [1] as never })).toThrow(DiagnosticError)
  })
})

describe("null driver", () => {
  test("writes are dropped and reads are empty", async () => {
    const kv = createStorage(nullDriver())
    await kv.setItem("a", 1)
    await kv.setItemRaw("b", new Uint8Array([1]))
    await kv.setItems([{ key: "c", value: 1 }])
    expect(await kv.getItem("a")).toBeUndefined()
    expect(await kv.getItemRaw("b")).toBeUndefined()
    expect(await kv.hasItem("a")).toBe(false)
    expect(await kv.getKeys()).toEqual([])
    expect(await kv.getItems(["a", "c"])).toEqual([
      { key: "a", value: undefined },
      { key: "c", value: undefined },
    ])
    expect(await kv.getMeta("a")).toEqual({})
    expect(await kv.increment("n", 3)).toBe(3)
    expect(await kv.increment("n", 3)).toBe(3)
    await kv.removeItem("a")
    await kv.clear()
    expect(warnings()).toEqual([])
  })
})

describe("overlay driver", () => {
  const stack = (...layers: StorageDriver[]) => {
    const factories: LayerFactories = Object.fromEntries(layers.map((layer, i) => [`l${i}`, () => layer]))
    factories.overlay = (options, mount) => overlayDriver(options as never, factories, mount)
    return createStorage(overlayDriver({ layers: layers.map((_, i) => ({ driver: `l${i}` })) }, factories))
  }

  test("reads fall through the layers in order and writes go to the first", async () => {
    const [top, middle, bottom] = [memoryDriver(), memoryDriver(), memoryDriver()]
    const kv = stack(top, middle, bottom)
    await createStorage(bottom).setItem("shared", "bottom")
    await createStorage(bottom).setItem("deep:only", "bottom")
    await createStorage(middle).setItem("shared", "middle")
    expect(await kv.getItem("shared")).toBe("middle")
    expect(await kv.getItem("deep:only")).toBe("bottom")
    expect(await kv.hasItem("deep:only")).toBe(true)
    await kv.setItem("shared", "top")
    await kv.setItem("fresh", "top")
    expect(await kv.getItem("shared")).toBe("top")
    expect(await createStorage(middle).getItem("shared")).toBe("middle")
    expect(await createStorage(bottom).getItem("fresh")).toBeUndefined()
    expect((await kv.getKeys()).sort()).toEqual(["deep:only", "fresh", "shared"])
    expect((await kv.getKeys("deep")).sort()).toEqual(["deep:only"])
  })

  test("a removal hides the key in the layers below and leaves them untouched", async () => {
    const [top, bottom] = [memoryDriver(), memoryDriver()]
    const kv = stack(top, bottom)
    const below = createStorage(bottom)
    for (const key of ["a", "a:1", "b"]) await below.setItem(key, key)
    await below.setMeta("a", { tag: 1 })
    await kv.removeItem("a")
    expect(await kv.getItem("a")).toBeUndefined()
    expect(await kv.hasItem("a")).toBe(false)
    expect(await kv.getMeta("a")).toEqual({})
    expect(await kv.getItem("a:1")).toBe("a:1")
    expect((await kv.getKeys()).sort()).toEqual(["a:1", "b"])
    expect((await kv.getKeys("a")).sort()).toEqual(["a:1"])
    expect(await below.getItem("a")).toBe("a")
    expect(await kv.getItems(["a", "b"])).toEqual([
      { key: "a", value: undefined },
      { key: "b", value: "b" },
    ])
    expect((await top.getKeys("")).some((key) => key.endsWith("$$"))).toBe(true)
  })

  test("a write after a removal shows the new value and drops the tombstone", async () => {
    const [top, bottom] = [memoryDriver(), memoryDriver()]
    const kv = stack(top, bottom)
    await createStorage(bottom).setItem("a", "old")
    await kv.removeItem("a")
    await kv.setItem("a", "new")
    expect(await kv.getItem("a")).toBe("new")
    expect((await top.getKeys("")).sort()).toEqual(["a", "a$$$"])
    await kv.setItem("a", undefined)
    expect(await kv.getItem("a")).toBeUndefined()
    expect(await createStorage(bottom).getItem("a")).toBe("old")
  })

  test("an item that expires in the first layer never brings back a lower value, a counter restarts at 0", async () => {
    const [top, bottom] = [memoryDriver(), memoryDriver()]
    const kv = stack(top, bottom)
    const below = createStorage(bottom)
    await below.setItem("k", "old")
    await below.setItem("n", 100)
    await below.setMeta("k", { tag: "lower" })
    setSystemTime(new Date(1_000_000))
    await kv.setItem("k", "new", { ttl: 10 })
    await kv.setItem("n", 0, { ttl: 10 })
    expect(await kv.increment("n")).toBe(1)
    setSystemTime(new Date(1_010_000))
    expect(await kv.getItem("k")).toBeUndefined()
    expect(await kv.hasItem("k")).toBe(false)
    expect(await kv.getKeys()).toEqual([])
    expect(await kv.getMeta("k")).toEqual({})
    expect(await kv.increment("n", 1, { ttl: 10 })).toBe(1)
    await kv.setItem("k", "plain")
    setSystemTime(new Date(2_000_000))
    expect(await kv.getItem("k")).toBe("plain")
    expect(await kv.getMeta("k")).not.toHaveProperty("tag")
    expect(await below.getItem("k")).toBe("old")
  })

  test("getKeys and clear are right when the first layer is a nested overlay or an fs that ignores keys", async () => {
    const bottom = memoryDriver()
    const below = createStorage(bottom)
    for (const key of ["x", "tmp:x", "tmp:y", "z"]) await below.setItem(key, key)
    const factories: LayerFactories = {
      memory: () => memoryDriver(),
      bottom: () => bottom,
      fs: (options, mount) => fsDriver(options as never, mount),
    }
    factories.overlay = (options, mount) => overlayDriver(options as never, factories, mount)

    const nested = createStorage(
      overlayDriver(
        { layers: [{ driver: "overlay", layers: [{ driver: "memory" }] }, { driver: "bottom" }] },
        factories,
      ),
    )
    await nested.removeItem("x")
    expect(await nested.getItem("x")).toBeUndefined()
    expect((await nested.getKeys()).sort()).toEqual(["tmp:x", "tmp:y", "z"])
    await nested.clear("tmp")
    expect((await nested.getKeys()).sort()).toEqual(["z"])
    expect(await nested.getItem("tmp:x")).toBeUndefined()
    await nested.clear()
    expect(await nested.getKeys()).toEqual([])
    expect(await below.getItem("z")).toBe("z")

    const ignoring = createStorage(
      overlayDriver(
        {
          layers: [
            { driver: "fs", base: join(await tempDir(), "top"), ignore: ["tmp/**", "**"] },
            { driver: "bottom" },
          ],
        },
        factories,
      ),
    )
    await ignoring.removeItem("tmp:x")
    await ignoring.removeItem("x")
    expect(await ignoring.getKeys()).toEqual(["tmp:y", "z"])
    expect(await ignoring.getItem("tmp:x")).toBeUndefined()
    await ignoring.clear("tmp")
    expect(await ignoring.getKeys()).toEqual(["z"])
    expect(await ignoring.getItem("tmp:y")).toBeUndefined()
  })

  test("a setItem and a removeItem of one key at the same time never bring back the lower value", async () => {
    const slow = (driver: StorageDriver): StorageDriver => {
      const wait = () => new Promise<void>((resolve) => setTimeout(resolve, Math.random() * 3))
      return {
        ...driver,
        setItem: async (key, value, expires) => (await wait(), driver.setItem(key, value, expires)),
        removeItem: async (key) => (await wait(), driver.removeItem(key)),
      }
    }
    for (let round = 0; round < 30; round++) {
      const bottom = memoryDriver()
      const kv = stack(slow(memoryDriver()), bottom)
      await createStorage(bottom).setItem("r", "old")
      const setFirst = round % 2 === 0
      const order = setFirst
        ? [kv.setItem("r", "new"), kv.removeItem("r")]
        : [kv.removeItem("r"), kv.setItem("r", "new")]
      await Promise.all(order)
      expect(await kv.getItem("r")).toBe(setFirst ? undefined : "new")
    }
  })

  test("clear hides what is below the prefix and keeps the rest", async () => {
    const [top, bottom] = [memoryDriver(), memoryDriver()]
    const kv = stack(top, bottom)
    const below = createStorage(bottom)
    for (const key of ["user", "user:1", "users:1", "post:1"]) await below.setItem(key, key)
    await kv.setItem("user:2", "top")
    await kv.clear("user")
    expect((await kv.getKeys()).sort()).toEqual(["post:1", "users:1"])
    expect(await kv.getItem("user:1")).toBeUndefined()
    expect(await kv.getItem("user:2")).toBeUndefined()
    expect(await kv.getItem("users:1")).toBe("users:1")
    await kv.setItem("user:1", "again")
    expect((await kv.getKeys("user")).sort()).toEqual(["user:1"])
    await kv.clear()
    expect(await kv.getKeys()).toEqual([])
    expect(await below.getKeys()).toHaveLength(4)
  })

  test("clear never shows a lower item: not while it runs, and not when a mark fails", async () => {
    const [top, bottom] = [memoryDriver(), memoryDriver()]
    await createStorage(bottom).setItem("a", "below")
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    let held = false
    const slow = stack(
      {
        ...top,
        setItem: async (key, value, expires) => {
          if (held) await gate
          await top.setItem(key, value, expires)
        },
      },
      bottom,
    )
    await slow.setItem("a", "top")
    await slow.removeItem("a")
    held = true
    const cleared = slow.clear()
    await Bun.sleep(5)
    expect(await slow.getItem("a")).toBeUndefined()
    release()
    await cleared
    expect(await slow.getItem("a")).toBeUndefined()

    const upper = memoryDriver()
    let failing = false
    const broken = stack(
      {
        ...upper,
        setItem: async (key, value, expires) => {
          if (failing) throw new Error("disk full")
          await upper.setItem(key, value, expires)
        },
      },
      bottom,
    )
    await broken.setItem("a", "top")
    failing = true
    await expect(broken.clear()).rejects.toThrow("disk full")
    expect(await broken.getItem("a")).toBe("top")
  })

  test("metadata comes from the first layer that has the item", async () => {
    const [top, bottom] = [memoryDriver(), memoryDriver()]
    const kv = stack(top, bottom)
    await createStorage(bottom).setItem("a", 1, { ttl: 60 })
    expect(await kv.getMeta("a")).toMatchObject({ size: 1 })
    expect(await kv.getMeta("a")).toHaveProperty("expires")
    await kv.setItem("a", 22)
    expect(await kv.getMeta("a")).toMatchObject({ size: 2 })
    expect(await kv.getMeta("a")).not.toHaveProperty("expires")
  })

  test("layers nest, and a read-only first layer refuses the write", async () => {
    const base = join(await tempDir(), "base")
    await createStorage(fsDriver({ base })).setItem("a", 1)
    const kv = createStorage(
      overlayDriver(
        {
          layers: [
            { driver: "overlay", layers: [{ driver: "memory" }, { driver: "fs", base, readOnly: true }] },
            { driver: "memory" },
          ],
        },
        layerFactories,
        "files",
      ),
    )
    expect(await kv.getItem("a")).toBe(1)
    await kv.removeItem("a")
    expect(await kv.hasItem("a")).toBe(false)
    expect(await createStorage(fsDriver({ base })).getItem("a")).toBe(1)
    const readOnlyFirst = createStorage(
      overlayDriver(
        { layers: [{ driver: "fs", base, readOnly: true }, { driver: "memory" }] },
        layerFactories,
        "files",
      ),
    )
    expect(await readOnlyFirst.getItem("a")).toBe(1)
    await expect(readOnlyFirst.setItem("b", 1)).rejects.toThrow('storage "files" is read-only')
  })

  test("dispose disposes every layer, and a failure does not skip the others", async () => {
    const disposed: string[] = []
    const layer = (name: string, fail = false): StorageDriver => ({
      ...memoryDriver(),
      dispose() {
        disposed.push(name)
        if (fail) throw new Error(`${name} failed`)
      },
    })
    const driver = overlayDriver(
      { layers: [{ driver: "a" }, { driver: "b" }, { driver: "c" }] },
      { a: () => layer("a"), b: () => layer("b", true), c: () => layer("c") },
    )
    await expect(driver.dispose!()).rejects.toThrow("b failed")
    expect(disposed).toEqual(["a", "b", "c"])
    mountStorage(
      "c411-overlay",
      overlayDriver({ layers: [{ driver: "a" }, { driver: "c" }] }, { a: () => layer("a2"), c: () => layer("c2") }),
    )
    await unmountStorage("c411-overlay")
    expect(disposed.slice(3)).toEqual(["a2", "c2"])
  })

  test("increment adds through the layers and warns once that it is not atomic", async () => {
    const kv = stack(memoryDriver(), memoryDriver())
    expect(await kv.increment("n")).toBe(1)
    expect(await kv.increment("n", 2)).toBe(3)
    expect(warnings()).toEqual([diagnostic("HAMUR_W2032", "increment on overlay is not atomic across instances")])
  })

  test("the options are checked", () => {
    const factories = { memory: () => memoryDriver() }
    const bad = (options: unknown) => overlayDriver(options as never, factories)
    const message = 'The overlay storage driver needs "layers", a list of at least one mount config'
    expect(() => bad({})).toThrow(new DiagnosticError("HAMUR_E2204", message))
    expect(() => bad({ layers: [] })).toThrow(message)
    expect(() => bad(undefined)).toThrow(message)
    expect(() => bad({ layers: [{ driver: "memory" }, {}] })).toThrow(
      new DiagnosticError("HAMUR_E2205", `The overlay storage driver's layer 2 needs a "driver"`),
    )
    expect(() => bad({ layers: ["memory"] })).toThrow(`The overlay storage driver's layer 1 needs a "driver"`)
    const nested = (inner: unknown) =>
      bad({ layers: [{ driver: "memory" }, { driver: "overlay", layers: [{ driver: "memory" }, inner] }] })
    expect(() => nested({})).toThrow(
      new DiagnosticError("HAMUR_E2205", `The overlay storage driver's layer 2.2 needs a "driver"`),
    )
    expect(() => nested({ driver: "redis" })).toThrow(
      `The overlay storage driver's layer 2.2 uses the driver "redis", which this build does not include`,
    )
    expect(() => bad({ layers: [{ driver: "overlay" }] })).toThrow(
      new DiagnosticError(
        "HAMUR_E2204",
        `The overlay storage driver's layer 1 needs "layers", a list of at least one mount config`,
      ),
    )
    expect(() => bad({ layers: [{ driver: "overlay", layers: [{ driver: "overlay", layers: [] }] }] })).toThrow(
      `The overlay storage driver's layer 1.1 needs "layers"`,
    )
    expect(() => bad({ layers: [{ driver: "redis" }] })).toThrow(
      new DiagnosticError(
        "HAMUR_E2206",
        `The overlay storage driver's layer 1 uses the driver "redis", which this build does not include`,
      ),
    )
  })
})

test("normalizeKey", () => {
  expect(normalizeKey("::a//b:")).toBe("a:b")
  expect(normalizeKey("", true)).toBe("")
  expect(() => normalizeKey("a:..")).toThrow(DiagnosticError)
})

test("a call with an argument the storage cannot take is refused with its code", async () => {
  const kv = createStorage(memoryDriver())
  expect(() => normalizeKey(1 as never)).toThrow("HAMUR_E2207 A storage key must be a string")
  await expect(kv.setItem("a", 1, { ttl: 0 })).rejects.toThrow("HAMUR_E2214 ttl must be a positive number of seconds")
  expect(() => kv.watch("x" as never)).toThrow("HAMUR_E2215 watch needs a function")
  await expect(kv.setItemRaw("a", "x" as never)).rejects.toThrow("HAMUR_E2217 setItemRaw takes a Uint8Array")
  await expect(restoreSnapshot(kv, null as never)).rejects.toThrow(
    "HAMUR_E2233 restoreSnapshot takes an object of keys to values",
  )
})

test("a fractional ttl reaches the driver as a whole millisecond, rounded up", async () => {
  const now = Date.parse("2026-11-04T10:00:00Z")
  setSystemTime(now)
  try {
    const kv = createStorage(memoryDriver())
    await kv.setItem("item", 1, { ttl: 1.0005 })
    await kv.setItems([{ key: "batch", value: 1, options: { ttl: 1.0005 } }])
    await kv.increment("count", 1, { ttl: 1.0005 })
    for (const key of ["item", "batch", "count"]) expect((await kv.getMeta(key)).expires).toBe(now + 1001)
  } finally {
    setSystemTime()
  }
})

test("a mount that has no driver of its own cannot be served by a handler", async () => {
  setStorage("bare", createStorage(memoryDriver()))
  try {
    expect(() => withMountDriver("bare", async () => 1)).toThrow(
      'HAMUR_E2231 createStorageHandler: storage "bare" has no driver to serve',
    )
  } finally {
    await unmountStorage("bare")
  }
})

describe("redis driver commands", () => {
  test("values are stored as they are, expiry is PXAT, and glob characters in a prefix are escaped", async () => {
    const kv = createStorage(redisDriver({ url: redis.url, base: "glob:" }))
    await kv.setItemRaw("a*b", new Uint8Array([1, 2]))
    await kv.setItemRaw("ab", new Uint8Array([3]))
    await kv.setItemRaw("a?:x", new Uint8Array([4]), { ttl: 30 })
    expect(redis.data.get("glob:a*b")!.value).toEqual(new Uint8Array([1, 2]))
    expect(redis.data.get("glob:a?:x")!.expires).toBeGreaterThan(Date.now() + 29_000)
    expect(await kv.getKeys("a*b")).toEqual(["a*b"])
    expect(await kv.getKeys("a?")).toEqual(["a?:x"])
    expect(redis.commands).toContain("SCAN")
  })

  test("the RESP client sends only the commands it needs, and two drivers on one base add 100 concurrently", async () => {
    const base = `t${++mountId}:`
    const one = createStorage(redisDriver({ url: redis.url, base }, "node"))
    const two = createStorage(redisDriver({ url: redis.url, base }, "cloudflare"))
    redis.commands.length = 0
    await Promise.all(Array.from({ length: 100 }, (_, i) => (i % 2 ? one : two).increment("count", 1, { ttl: 60 })))
    expect(await one.getItem("count")).toBe(100)
    await one.setItems([
      { key: "a", value: 1 },
      { key: "b", value: 2, options: { ttl: 30 } },
    ])
    expect(await two.getItems(["a", "b", "c"])).toEqual([
      { key: "a", value: 1 },
      { key: "b", value: 2 },
      { key: "c", value: undefined },
    ])
    expect(await two.hasItem("a")).toBe(true)
    expect((await one.getMeta("b")).expires).toBeGreaterThan(Date.now())
    await one.removeItem("a")
    await two.clear()
    expect(await one.getKeys()).toEqual([])
    expect([...new Set(redis.commands)].sort()).toEqual(["DEL", "EVAL", "GET", "HELLO", "MGET", "PTTL", "SCAN", "SET"])
  })

  test("cloudflare:sockets gets the host and port, with secureTransport on for rediss://", async () => {
    const port = Number(new URL(redis.url).port)
    workersSockets.length = 0
    await redisDriver({ url: redis.url, base: "cf:" }, "cloudflare").setItem("a", new Uint8Array([1]))
    expect(workersSockets).toEqual([
      { address: { hostname: "127.0.0.1", port }, options: { secureTransport: "off", allowHalfOpen: false } },
    ])
    const tls = redisDriver({ url: `rediss://127.0.0.1:${port}`, base: "cf:" }, "cloudflare")
    expect(await tls.getItem("a")).toEqual(new Uint8Array([1]))
    expect(workersSockets[1]!.options).toEqual({ secureTransport: "on", allowHalfOpen: false })
    await tls.dispose()
  })

  test("dispose closes the connection, and every command after it rejects", async () => {
    for (const client of ["node", "cloudflare", undefined] as const) {
      const driver = redisDriver({ url: redis.url, base: "dispose:" }, client)
      await driver.setItem("a", new Uint8Array([1]))
      await driver.dispose()
      await expect(driver.getItem("a")).rejects.toThrow(
        "HAMUR_E2178 The redis storage driver is closed (dispose was called)",
      )
    }
    const unused = redisDriver({ url: redis.url }, "node")
    await unused.dispose()
    await expect(unused.hasItem("a")).rejects.toThrow(
      "HAMUR_E2178 The redis storage driver is closed (dispose was called)",
    )
  })

  test("a url that is not redis:// or rediss:// fails at first use", async () => {
    await expect(redisDriver({ url: "http://127.0.0.1" }, "node").getItem("a")).rejects.toThrow(
      'HAMUR_E2239 The redis storage driver needs a redis:// or rediss:// url (got "http:")',
    )
  })

  test.skipIf(!realRedis)(
    "on HAMUR_TEST_REDIS_URL a ttl ends the item in real time, and bytes of every value round-trip",
    async () => {
      const kv = createStorage(redisDriver({ url: realRedis!, base: `hamur-test:${run}:real:` }, "node"))
      const bytes = Uint8Array.from({ length: 256 * 4 }, (_, i) => i % 256)
      await kv.setItemRaw("bytes", bytes)
      await kv.setItem("short", 1, { ttl: 1 })
      expect(await kv.increment("hits", 1, { ttl: 1 })).toBe(1)
      expect(await kv.getItemRaw("bytes")).toEqual(bytes)
      expect((await kv.getMeta("short")).expires).toBeGreaterThan(Date.now())
      await Bun.sleep(1100)
      expect(await kv.getItem("short")).toBeUndefined()
      expect(await kv.getItem("hits")).toBeUndefined()
      await kv.clear()
      expect(await kv.getKeys()).toEqual([])
    },
  )
})

describe("batch commands", () => {
  test("redis sends one MGET for 10 keys, reads a value that is not UTF-8 as bytes, and sets with ttl", async () => {
    const kv = createStorage(redisDriver({ url: redis.url, base: "batch:" }))
    const items = Array.from({ length: 10 }, (_, i) => ({ key: `k${i}`, value: i }))
    await kv.setItems(items)
    const bytes = new Uint8Array([0xff, 0xfe, 0, 1])
    const driver = redisDriver({ url: redis.url, base: "batch:" })
    await driver.setItem("raw", bytes)
    redis.commands.length = 0
    const found = await kv.getItems(items.map((item) => item.key))
    expect(redis.commands.filter((command) => command === "MGET")).toHaveLength(1)
    expect(redis.commands.filter((command) => command === "GET")).toHaveLength(0)
    expect(found.map((item) => item.value)).toEqual(items.map((item) => item.value))
    redis.commands.length = 0
    expect(await driver.getItems!(["raw", "k1"])).toEqual([bytes, new TextEncoder().encode("1")])
    expect(redis.commands).toEqual(["MGET", "GET"])
    redis.commands.length = 0
    await kv.setItems(items.map((item) => ({ ...item, options: { ttl: 30 } })))
    expect(redis.data.get("batch:k3")!.expires).toBeGreaterThan(Date.now() + 29_000)
  })

  test("sqlite writes a batch in one transaction: a failure in the middle leaves nothing", async () => {
    const driver = openSqlite({ path: join(await tempDir(), "batch.sqlite") })
    await driver.setItem("before", new Uint8Array([1]))
    const bad = { key: "bad", value: Symbol("x") as never }
    await expect(
      driver.setItems!([{ key: "one", value: new Uint8Array([1]) }, bad, { key: "two", value: new Uint8Array([2]) }]),
    ).rejects.toThrow()
    expect(await driver.getItems!(["before", "one", "two"])).toEqual([new Uint8Array([1]), undefined, undefined])
  })

  test("a driver without getItems and setItems gets the single calls, and agrees with memory and fs", async () => {
    const bare = (inner: StorageDriver): StorageDriver => ({
      getItem: (k) => inner.getItem(k),
      setItem: (k, v, e) => inner.setItem(k, v, e),
      hasItem: (k) => inner.hasItem(k),
      removeItem: (k) => inner.removeItem(k),
      getKeys: (p) => inner.getKeys(p),
      clear: (p) => inner.clear(p),
    })
    const items = [
      { key: "a:1", value: 1 },
      { key: "b", value: { x: 2 } },
      { key: "c", value: undefined },
    ]
    const results = []
    for (const driver of [bare(memoryDriver()), memoryDriver(), fsDriver({ base: join(await tempDir(), "base") })]) {
      const kv = createStorage(driver)
      await kv.setItems(items)
      results.push(await kv.getItems(["c", "b", "a:1"]))
    }
    expect(results[0]).toEqual([
      { key: "c", value: undefined },
      { key: "b", value: { x: 2 } },
      { key: "a:1", value: 1 },
    ])
    expect(results[1]).toEqual(results[0]!)
    expect(results[2]).toEqual(results[0]!)
  })
})

describe("batch details", () => {
  test("sqlite setItems is one transaction over values, <key>$ records and removals", async () => {
    const path = join(await tempDir(), "tx.sqlite")
    const kv = createStorage(openSqlite({ path }))
    await kv.setItem("m", 1)
    await kv.setMeta("m", { tag: "m" })
    await kv.setItem("gone", 1)
    await kv.setMeta("gone", { tag: "g" })
    const db = new Database(path)
    db.run(
      `CREATE TRIGGER no_sidecar BEFORE UPDATE ON storage WHEN NEW.key = 'm$' BEGIN SELECT RAISE(ABORT, 'sidecar'); END`,
    )
    await expect(
      kv.setItems([
        { key: "gone", value: undefined },
        { key: "m", value: 2, options: { ttl: 60 } },
        { key: "n", value: 3 },
      ]),
    ).rejects.toThrow("sidecar")
    db.run("DROP TRIGGER no_sidecar")
    expect(await kv.getItems(["m", "n", "gone"])).toEqual([
      { key: "m", value: 1 },
      { key: "n", value: undefined },
      { key: "gone", value: 1 },
    ])
    expect(await kv.getMeta("m")).toEqual(expect.objectContaining({ tag: "m" }))
    expect(await kv.getMeta("m")).not.toHaveProperty("expires")
    expect(await kv.getMeta("gone")).toHaveProperty("tag", "g")
    db.close()
  })

  test("when the item and its <key>$ both fail, the error is the item's own", async () => {
    const fail = (key: string, ms: number) =>
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`denied ${key}`)), ms))
    const inner = memoryDriver()
    for (const [itemMs, sidecarMs] of [
      [8, 0],
      [0, 8],
      [0, 0],
    ] as const) {
      const delay = (key: string) => (key.endsWith("$") ? sidecarMs : itemMs)
      const driver: StorageDriver = {
        ...inner,
        getItem: (key) => fail(key, delay(key)),
        setItem: (key) => fail(key, delay(key)),
        removeItem: (key) => fail(key, delay(key)),
        getItems: (keys) => fail(keys[0]!, delay(keys[0]!)),
        setItems: (items) => fail(items[0]!.key, delay(items[0]!.key)),
      }
      const kv = createStorage(driver)
      await expect(kv.setItem("k", 1)).rejects.toThrow("denied k")
      await expect(kv.removeItem("k")).rejects.toThrow("denied k")
      await expect(kv.setItems([{ key: "k", value: undefined }])).rejects.toThrow("denied k")
    }
  })

  test("the fallback keeps at most 16 calls in flight and throws the failure of the lowest key", async () => {
    let flying = 0
    let most = 0
    const slow = async <T>(value: T): Promise<T> => {
      most = Math.max(most, ++flying)
      await Bun.sleep(1)
      flying--
      return value
    }
    const inner = memoryDriver()
    const kv = createStorage({
      ...inner,
      getItem: (key) => slow(null).then(() => inner.getItem(key)),
      setItem: (key, value, expires) => slow(null).then(() => inner.setItem(key, value, expires)),
    })
    const items = Array.from({ length: 100 }, (_, i) => ({ key: `k${i}`, value: i }))
    await kv.setItems(items)
    expect((await kv.getItems(items.map((item) => item.key))).map((item) => item.value)).toEqual(
      items.map((item) => item.value),
    )
    expect(most).toBeGreaterThan(1)
    expect(most).toBeLessThanOrEqual(16)
    const failing = createStorage({
      ...inner,
      getItem: async (key) => {
        await Bun.sleep(key === "k3" ? 5 : 0)
        if (key === "k3" || key === "k7") throw new Error(`bad ${key}`)
        return undefined
      },
    })
    await expect(failing.getItems(items.map((item) => item.key))).rejects.toThrow("bad k3")
  })

  test("redis decodes MGET whether the client answers strings or bytes", async () => {
    const bytes = new Uint8Array([0xff, 0xfe, 0, 1])
    const client = {
      send: async (_: string, keys: string[]) =>
        keys.map((key) => (key === "p:raw" ? bytes : key === "p:text" ? new TextEncoder().encode("1") : null)),
      getBuffer: async () => {
        throw new Error("no re-read for bytes")
      },
    }
    const driver = redisDriver({ base: "p:" }, client as never)
    expect(await driver.getItems!(["raw", "text", "none"])).toEqual([bytes, new TextEncoder().encode("1"), undefined])
  })
})

describe("s3 driver objects", () => {
  test("an object is <base><key> holding the expiry header, and an expired one reads as absent without a delete", async () => {
    const kv = createStorage(
      s3Driver({
        bucket: "test",
        endpoint: s3.endpoint,
        accessKeyId: "k",
        secretAccessKey: "s",
        region: "us-east-1",
        base: "obj/",
      }),
    )
    setSystemTime(new Date(10_000))
    await kv.setItemRaw("user:1", new TextEncoder().encode("ada"), { ttl: 5 })
    expect(new TextDecoder().decode(s3.objects.get("obj/user:1"))).toBe("15000\nada")
    setSystemTime(new Date(15_000))
    const deletes = s3.counts.deletes
    expect(await kv.getItemRaw("user:1")).toBeUndefined()
    expect(s3.counts.deletes).toBe(deletes)
    expect(s3.objects.has("obj/user:1")).toBe(true)
  })
})

describe("s3 driver over SigV4", () => {
  const sigv4 = (base: string, extra: Record<string, unknown> = {}) =>
    createStorage(
      s3Driver({
        bucket: "test",
        endpoint: s3.endpoint,
        accessKeyId: "k",
        secretAccessKey: "s",
        region: "us-east-1",
        base,
        ...extra,
      }),
    )

  test("keys with spaces, unicode and + are RFC 3986 encoded in the path and stored as they are", async () => {
    const kv = sigv4("enc/")
    s3.seen.length = 0
    await kv.setItem("a b+c:ç~ğ", 1)
    expect(s3.seen).toContain("PUT /test/enc/a%20b%2Bc%3A%C3%A7~%C4%9F")
    expect(s3.objects.has("enc/a b+c:ç~ğ")).toBe(true)
    expect(await kv.getItem("a b+c:ç~ğ")).toBe(1)
    expect(await kv.getKeys()).toEqual(["a b+c:ç~ğ"])
    const previous = new Bun.S3Client({ bucket: "test", endpoint: s3.endpoint, accessKeyId: "k", secretAccessKey: "s" })
    expect(await previous.file("enc/a b+c:ç~ğ").text()).toBe("0\n1")
    await previous.write("enc/legacy", "0\n2")
    expect(await kv.getItem("legacy")).toBe(2)
  })

  test("listing follows the continuation token page by page", async () => {
    const kv = sigv4("page/")
    for (const key of ["a", "b", "c", "d", "e"]) await kv.setItem(key, key)
    s3.seen.length = 0
    expect(await kv.getKeys()).toEqual(["a", "b", "c", "d", "e"])
    expect(s3.seen.filter((line) => line.startsWith("GET /test?"))).toEqual([
      "GET /test?encoding-type=url&list-type=2&prefix=page%2F",
      "GET /test?continuation-token=p%2F2%2Bx%3D%3D&encoding-type=url&list-type=2&prefix=page%2F",
      "GET /test?continuation-token=p%2F4%2Bx%3D%3D&encoding-type=url&list-type=2&prefix=page%2F",
    ])
  })

  test("listed keys come URL-encoded and are decoded, control characters and spaces included", async () => {
    const kv = sigv4("ctl/")
    for (const key of ["a\u0001b", "c d+e", "%41"]) await kv.setItem(key, key)
    expect((await kv.getKeys()).sort()).toEqual(["%41", "a\u0001b", "c d+e"])
  })

  test("an empty prefix= on a mount without base is signed and listed", async () => {
    const own = fakeS3()
    try {
      const kv = createStorage(
        s3Driver({ bucket: "test", endpoint: own.endpoint, accessKeyId: "k", secretAccessKey: "s" }),
      )
      await kv.setItem("x", 1)
      await kv.setItem("y:z", 2)
      expect(await kv.getKeys()).toEqual(["x", "y:z"])
      await kv.clear()
      expect(own.seen).toContain("GET /test?encoding-type=url&list-type=2&prefix=")
    } finally {
      own.stop()
    }
  })

  test("the fake recomputes signatures: a session token works and a wrong secret fails", async () => {
    const make = (extra: Record<string, string>) =>
      createStorage(
        s3Driver({
          bucket: "test",
          endpoint: s3.endpoint,
          accessKeyId: "k",
          secretAccessKey: "s",
          region: "eu-central-1",
          base: "sig-token/",
          ...extra,
        }),
      )
    const kv = make({ sessionToken: "session/token+=" })
    await kv.setItem("signed body", { n: 1 })
    expect(await kv.getItem("signed body")).toEqual({ n: 1 })
    expect(await kv.getKeys()).toEqual(["signed body"])
    await expect(make({ secretAccessKey: "wrong" }).setItem("k", 1)).rejects.toMatchObject({
      code: "SignatureDoesNotMatch",
    })
    await expect(sigv4("sig/", { secretAccessKey: "wrong" }).getItem("k")).rejects.toThrow(
      "S3 GET s3://test/sig/k failed: 403 SignatureDoesNotMatch: signature does not match",
    )
  })

  test("a stream body with content-length is signed UNSIGNED-PAYLOAD and accepted", async () => {
    const credentials = { bucket: "test", endpoint: s3.endpoint, accessKeyId: "k", secretAccessKey: "s" }
    const body = new Blob(["streamed"]).stream()
    const response = await fetch(
      await signS3Request(credentials, { method: "PUT", key: "stream/a", body, headers: { "content-length": "8" } }),
    )
    expect(response.status).toBe(200)
    expect(new TextDecoder().decode(s3.objects.get("stream/a"))).toBe("streamed")
  })

  test("an S3 error is thrown with its status, code and message; a missing object is undefined", async () => {
    const kv = sigv4("err/")
    expect(await kv.getItem("nope")).toBeUndefined()
    s3.control.deny = true
    try {
      await expect(kv.getItem("k")).rejects.toThrow("S3 GET s3://test/err/k failed: 403 AccessDenied: Access Denied")
      await expect(kv.setItem("k", 1)).rejects.toThrow("S3 PUT s3://test/err/k failed: 403 AccessDenied: Access Denied")
      await expect(kv.removeItem("k")).rejects.toThrow(
        "S3 DELETE s3://test/err/k failed: 403 AccessDenied: Access Denied",
      )
      await expect(kv.getKeys()).rejects.toThrow("S3 GET s3://test/ failed: 403 AccessDenied: Access Denied")
      const error = await kv.getItem("k").catch((caught: unknown) => caught)
      expect(error).toMatchObject({ code: "AccessDenied", status: 403 })
    } finally {
      s3.control.deny = false
    }
  })

  test("options not given come from S3_* or AWS_*, and a missing one is named", async () => {
    const names = [
      "S3_BUCKET",
      "AWS_BUCKET",
      "S3_ENDPOINT",
      "AWS_ENDPOINT",
      "S3_ACCESS_KEY_ID",
      "AWS_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
      "AWS_SECRET_ACCESS_KEY",
    ]
    const saved = Object.fromEntries(names.map((name) => [name, process.env[name]]))
    try {
      for (const name of names) delete process.env[name]
      await expect(createStorage(s3Driver({})).getItem("x")).rejects.toThrow(
        'The s3 storage driver needs "bucket" (or S3_BUCKET / AWS_BUCKET in the environment)',
      )
      await expect(createStorage(s3Driver({ bucket: "test" })).getItem("x")).rejects.toThrow(
        'The s3 storage driver needs "accessKeyId" (or S3_ACCESS_KEY_ID / AWS_ACCESS_KEY_ID in the environment)',
      )
      Object.assign(process.env, {
        S3_BUCKET: "test",
        S3_ENDPOINT: s3.endpoint,
        S3_ACCESS_KEY_ID: "k",
        AWS_SECRET_ACCESS_KEY: "s",
      })
      const kv = createStorage(s3Driver({ base: "env/" }))
      await kv.setItem("x", 1)
      expect(s3.objects.has("env/x")).toBe(true)
    } finally {
      for (const name of names)
        if (saved[name] === undefined) delete process.env[name]
        else process.env[name] = saved[name]
    }
  })
})

describe("cloudflare-kv driver values", () => {
  test("every item with an expiry gets a KV expiration at least 60 s ahead, and the envelope ends it at its exact time", async () => {
    const kv = createStorage(
      cloudflareKvDriver({ binding: "KV", base: "exp:" }, async () => ({ KV: kvFake.namespace })),
    )
    setSystemTime(new Date(1_000_000))
    await kv.setItem("short", 1, { ttl: 10 })
    await kv.setItem("long", 1, { ttl: 120 })
    await kv.setItem("forever", 1)
    expect(kvFake.puts.filter((put) => put.key.startsWith("exp:"))).toEqual([
      { key: "exp:short", expiration: 1060 },
      { key: "exp:long", expiration: 1120 },
      { key: "exp:forever", expiration: undefined },
    ])
    setSystemTime(new Date(1_000_000 + 11_000))
    expect(await kv.getItem("short")).toBeUndefined()
    expect(kvFake.values.has("exp:short")).toBe(true)
    expect(await kv.getItem("long")).toBe(1)
  })

  test("a missing binding or a runtime without cloudflare:workers is a clear error", async () => {
    await expect(createStorage(cloudflareKvDriver({ binding: "NOPE" }, async () => ({}))).getItem("x")).rejects.toThrow(
      'HAMUR_E2177 The cloudflare-kv storage driver found no KV binding "NOPE" in env',
    )
    await expect(createStorage(cloudflareKvDriver({ binding: "KV" })).getItem("x")).rejects.toThrow(
      "HAMUR_E2174 The cloudflare-kv storage driver runs only on Cloudflare Workers (cloudflare:workers is not available)",
    )
    expect(() => cloudflareKvDriver({} as never)).toThrow('needs a "binding"')
  })
})

describe("cloudflare-r2 driver objects", () => {
  test("objects are <base><key> with the envelope, listing follows the cursor, and clear deletes in batches of 1000", async () => {
    const driver = cloudflareR2Driver({ binding: "BUCKET", base: "obj/" }, async () => ({ BUCKET: r2Fake.bucket }))
    const kv = createStorage(driver)
    setSystemTime(new Date(10_000))
    await kv.setItem("user:1", "ada", { ttl: 5 })
    expect(new TextDecoder().decode(r2Fake.objects.get("obj/user:1"))).toBe('15000\n"ada"')
    for (let i = 0; i < 5; i++) await kv.setItem(`n:${i}`, i)
    r2Fake.lists.length = 0
    expect(await kv.getKeys("n")).toEqual(["n:0", "n:1", "n:2", "n:3", "n:4"])
    expect(r2Fake.lists).toEqual([
      { prefix: "obj/n" },
      { prefix: "obj/n", cursor: "2" },
      { prefix: "obj/n", cursor: "4" },
    ])
    for (let i = 0; i < 2500; i++) r2Fake.objects.set(`obj/bulk:${i}`, new Uint8Array([48, 10]))
    r2Fake.counts.deleteCalls = 0
    await driver.clear("bulk")
    expect(r2Fake.counts.deleteCalls).toBe(3)
    expect([...r2Fake.objects.keys()].some((key) => key.startsWith("obj/bulk"))).toBe(false)
  })

  test("a missing binding names the binding and the option, a runtime without cloudflare:workers is a clear error", async () => {
    await expect(createStorage(cloudflareR2Driver({ binding: "NOPE" }, async () => ({}))).getItem("x")).rejects.toThrow(
      'HAMUR_E2177 The cloudflare-r2 storage driver found no R2 binding "NOPE" in env (the "binding" option; declare it in r2_buckets of the wrangler config)',
    )
    await expect(createStorage(cloudflareR2Driver({ binding: "BUCKET" })).getItem("x")).rejects.toThrow(
      "HAMUR_E2174 The cloudflare-r2 storage driver runs only on Cloudflare Workers",
    )
    expect(() => cloudflareR2Driver({} as never)).toThrow('needs a "binding"')
  })
})

describe("netlify-blobs driver requests", () => {
  const delays: number[] = []
  const driver = (
    options: { name: string; deployScoped?: boolean },
    context: () => string | undefined = () => blobs.context(),
  ) => netlifyBlobsDriver(options, { context, delay: async (ms) => void delays.push(ms) })
  beforeEach(() => {
    delays.length = 0
    blobs.requests.length = 0
    blobs.failures.length = 0
    blobs.expireCache()
  })

  test("a site store is site:<name> with the name raw, the envelope, cache-control on a PUT, and the bearer token", async () => {
    const kv = driver({ name: "plain" })
    await kv.setItem("user:1", new TextEncoder().encode('"ada"'), 15_000)
    expect(new TextDecoder().decode(blobs.stores.get("site:plain")!.get("user:1"))).toBe('15000\n"ada"')
    expect(blobs.requests).toEqual([
      {
        method: "PUT",
        via: "edge",
        store: "site:plain",
        key: "user:1",
        cacheControl: "max-age=0, stale-while-revalidate=60",
        query: {},
      },
    ])
  })

  test("a deploy store is deploy:<deployID>:<name> under /region:<primaryRegion>", async () => {
    const kv = driver({ name: "ds", deployScoped: true })
    await kv.setItem("a:b", new Uint8Array([49]))
    expect(await kv.getItem("a:b")).toEqual(new Uint8Array([49]))
    expect([...blobs.stores.get(`deploy:${FAKE_BLOBS_DEPLOY}:ds`)!.keys()]).toEqual(["a:b"])
    expect(blobs.requests.map((request) => request.region)).toEqual([FAKE_BLOBS_REGION, FAKE_BLOBS_REGION])
    await expect(
      createStorage(driver({ name: "ds", deployScoped: true }, () => blobs.context({ deployID: undefined }))).getItem(
        "a",
      ),
    ).rejects.toThrow("HAMUR_E2202 netlify-blobs deployScoped needs a deployID in NETLIFY_BLOBS_CONTEXT")
    await expect(
      createStorage(
        driver({ name: "ds", deployScoped: true }, () => blobs.context({ primaryRegion: undefined })),
      ).getItem("a"),
    ).rejects.toThrow("HAMUR_E2202 netlify-blobs deployScoped needs a primaryRegion in NETLIFY_BLOBS_CONTEXT")
    await expect(
      createStorage(driver({ name: "ds", deployScoped: true }, () => blobs.context({ deployID: "no/good" }))).getItem(
        "a",
      ),
    ).rejects.toThrow('HAMUR_E2203 netlify-blobs: "no/good" is not a valid Netlify deploy ID')
  })

  test("reads go to the uncached edge and writes to the cached one, so a write is read back; without uncachedEdgeURL reads are cached", async () => {
    const raw = driver({ name: "strongraw" })
    await raw.setItem("a", new Uint8Array([49]))
    await raw.getItem("a")
    await raw.hasItem("a")
    await raw.getMeta!("a")
    await raw.getKeys("")
    await raw.removeItem("a")
    expect(blobs.requests.map((request) => `${request.method} ${request.via}`)).toEqual([
      "PUT edge",
      "GET uncached",
      "GET uncached",
      "GET uncached",
      "GET uncached",
      "GET uncached",
      "DELETE edge",
    ])
    const kv = createStorage(driver({ name: "strong" }))
    await kv.setItem("b", 1)
    const eventual = createStorage(driver({ name: "strong" }, () => blobs.context({ uncachedEdgeURL: undefined })))
    expect(await eventual.getItem("b")).toBe(1)
    await kv.setItem("b", 2)
    expect(await eventual.getItem("b")).toBe(1)
    expect(await kv.getItem("b")).toBe(2)
    blobs.expireCache()
    expect(await eventual.getItem("b")).toBe(2)
  })

  test("listing follows next_cursor, sends no empty prefix, and a store nobody wrote lists as empty", async () => {
    const kv = createStorage(driver({ name: "listing" }))
    expect(await kv.getKeys()).toEqual([])
    await kv.clear()
    for (let i = 0; i < 5; i++) await kv.setItem(`n:${i}`, i)
    blobs.requests.length = 0
    expect(await kv.getKeys("n")).toEqual(["n:0", "n:1", "n:2", "n:3", "n:4"])
    expect(blobs.requests.filter((request) => request.key === undefined).map((request) => request.query)).toEqual([
      { prefix: "n" },
      { prefix: "n", cursor: "2" },
      { prefix: "n", cursor: "4" },
    ])
    blobs.requests.length = 0
    await kv.getKeys()
    expect(blobs.requests[0]!.query).toEqual({})
  })

  test("keys with percent signs, question marks and unicode round-trip as one path segment", async () => {
    const kv = createStorage(driver({ name: "enc" }))
    await kv.setItem("a b:ç%2f?x#y", 1)
    expect([...blobs.stores.get("site:enc")!.keys()]).toEqual(["a b:ç%2f?x#y"])
    expect(await kv.getItem("a b:ç%2f?x#y")).toBe(1)
  })

  test("a key over 600 bytes, a key starting %2F, and a name over 64 bytes or with a slash are refused with a clear error", async () => {
    const raw = driver({ name: "limits" })
    await expect(raw.setItem("é".repeat(301), new Uint8Array())).rejects.toThrow(
      "HAMUR_E2201 netlify-blobs key is 602 bytes; Netlify Blobs allows at most 600",
    )
    await raw.setItem("é".repeat(300), new Uint8Array())
    await expect(raw.getItem("%2Fa")).rejects.toThrow(
      "HAMUR_E2200 netlify-blobs keys must not start with a forward slash",
    )
    const kv = createStorage(driver({ name: "limits" }))
    await kv.setItem("é".repeat(299), 1)
    await expect(kv.setItem("é".repeat(300), 1)).rejects.toThrow("allows at most 600")
    expect(() => netlifyBlobsDriver({ name: "x".repeat(65) })).toThrow(
      'HAMUR_E2199 The netlify-blobs storage driver "name" is 65 bytes; Netlify Blobs allows at most 64',
    )
    expect(() => netlifyBlobsDriver({ name: "a/b" })).toThrow(
      'HAMUR_E2198 The netlify-blobs storage driver "name" must not contain forward slashes (got "a/b")',
    )
    expect(() => netlifyBlobsDriver({} as never)).toThrow('needs a "name"')
  })

  test("a missing context, a malformed one and a refused request are clear errors, and the token is never in them", async () => {
    for (const raw of [undefined, ""])
      await expect(createStorage(driver({ name: "x" }, () => raw)).getItem("a")).rejects.toThrow(
        "HAMUR_E2196 netlify-blobs needs NETLIFY_BLOBS_CONTEXT (runs on Netlify)",
      )
    for (const raw of [
      "%%%",
      btoa("not json"),
      btoa("{}"),
      btoa("null"),
      btoa(JSON.stringify({ token: "t", siteID: 1 })),
    ]) {
      await expect(createStorage(driver({ name: "x" }, () => raw)).getItem("a")).rejects.toThrow(
        "HAMUR_E2197 NETLIFY_BLOBS_CONTEXT is not the base64 JSON of an object with siteID and token",
      )
    }
    const error = await createStorage(driver({ name: "x" }, () => blobs.context({ token: "secret-wrong" })))
      .getItem("a")
      .catch((caught: Error) => caught)
    expect((error as Error).message).toBe("netlify-blobs GET x/a failed: 401 Unauthorized")
    expect(String(error)).not.toContain("secret-wrong")
    await expect(
      createStorage(driver({ name: "x" }, () => blobs.context({ siteID: "other" }))).setItem("a", 1),
    ).rejects.toThrow("netlify-blobs PUT x/a failed: 404")
  })

  test("the context is the global netlifyBlobsContext, else NETLIFY_BLOBS_CONTEXT, read at each call", async () => {
    const saved = process.env.NETLIFY_BLOBS_CONTEXT
    const global = globalThis as { netlifyBlobsContext?: string }
    try {
      delete process.env.NETLIFY_BLOBS_CONTEXT
      const kv = createStorage(netlifyBlobsDriver({ name: "env" }))
      await expect(kv.getItem("a")).rejects.toThrow(
        "HAMUR_E2196 netlify-blobs needs NETLIFY_BLOBS_CONTEXT (runs on Netlify)",
      )
      process.env.NETLIFY_BLOBS_CONTEXT = blobs.context()
      await kv.setItem("a", 1)
      expect(await kv.getItem("a")).toBe(1)
      delete process.env.NETLIFY_BLOBS_CONTEXT
      global.netlifyBlobsContext = blobs.context()
      expect(await kv.getItem("a")).toBe(1)
      process.env.NETLIFY_BLOBS_CONTEXT = blobs.context({ token: "wrong" })
      expect(await kv.getItem("a")).toBe(1)
    } finally {
      delete global.netlifyBlobsContext
      if (saved === undefined) delete process.env.NETLIFY_BLOBS_CONTEXT
      else process.env.NETLIFY_BLOBS_CONTEXT = saved
    }
  })

  test("a 429 or 5xx is retried up to 5 times, 5 s apart or until X-RateLimit-Reset, then fails with its status", async () => {
    const kv = driver({ name: "retry" })
    blobs.failNext(2, 503)
    await kv.setItem("a", new Uint8Array([49]))
    expect(delays).toEqual([5000, 5000])
    expect(blobs.requests.map((request) => request.method)).toEqual(["PUT", "PUT", "PUT"])
    delays.length = 0
    blobs.failNext(1, 429, { "X-RateLimit-Reset": String(Math.ceil(Date.now() / 1000) + 30) })
    expect(await kv.getItem("a")).toEqual(new Uint8Array([49]))
    expect(delays[0]).toBeGreaterThan(28_000)
    expect(delays[0]).toBeLessThanOrEqual(31_000)
    blobs.failNext(1, 429, { "X-RateLimit-Reset": "1" })
    delays.length = 0
    await kv.getItem("a")
    expect(delays).toEqual([1000])
    delays.length = 0
    blobs.requests.length = 0
    blobs.failNext(6, 500)
    await expect(kv.getItem("a")).rejects.toThrow("netlify-blobs GET retry/a failed: 500")
    expect(delays).toEqual([5000, 5000, 5000, 5000, 5000])
    expect(blobs.requests.length).toBe(6)
    blobs.failNext(1, 400)
    delays.length = 0
    await expect(kv.getItem("a")).rejects.toThrow("failed: 400")
    expect(delays).toEqual([])
  })

  test("a network error is retried the same way", async () => {
    const kv = driver({ name: "net" })
    const real = globalThis.fetch
    let calls = 0
    globalThis.fetch = Object.assign(async (...args: Parameters<typeof fetch>) => {
      if (++calls <= 2) throw new TypeError("fetch failed")
      return real(...args)
    }, real)
    try {
      await kv.setItem("a", new Uint8Array([49]))
    } finally {
      globalThis.fetch = real
    }
    expect(calls).toBe(3)
    expect(delays).toEqual([5000, 5000])
  })

  test("without edgeURL the API gives a signed URL for an item, lists and deletes directly, and a refused signature is signed again", async () => {
    const api = () => blobs.apiContext()
    const kv = createStorage(driver({ name: "api" }, api))
    await kv.setItem("a:1", 1)
    await kv.setItem("a:2", 2)
    await kv.setItem("a:3", 3)
    expect(await kv.getItem("a:1")).toBe(1)
    expect(await kv.getKeys("a")).toEqual(["a:1", "a:2", "a:3"])
    await kv.removeItem("a:2")
    expect(await kv.hasItem("a:2")).toBe(false)
    expect(blobs.requests.find((request) => request.via === "signed" && request.method === "PUT")!.cacheControl).toBe(
      "max-age=0, stale-while-revalidate=60",
    )
    await kv.clear()
    expect(await kv.getKeys()).toEqual([])
    blobs.refuseSignatures(1, { method: "PUT", key: "again" })
    blobs.requests.length = 0
    await kv.setItem("again", 1)
    expect(blobs.requests.filter((request) => request.method === "PUT" && request.via === "api").length).toBe(2)
    expect(delays).toEqual([5000])
    const deploy = createStorage(driver({ name: "api", deployScoped: true }, api))
    await deploy.setItem("d", 1)
    expect(await deploy.getItem("d")).toBe(1)
    expect(blobs.stores.has(`deploy:${FAKE_BLOBS_DEPLOY}:api`)).toBe(true)
    expect(
      blobs.requests
        .filter((request) => request.via === "api" && request.store.startsWith("deploy:"))
        .every((request) => request.region === "auto"),
    ).toBe(true)
  })

  test("the edge URL's own path is replaced, as new URL(path, edgeURL) does", async () => {
    const kv = createStorage(
      driver({ name: "path" }, () =>
        blobs.context({
          edgeURL: `${blobs.edgeURL}/ignored/prefix/`,
          uncachedEdgeURL: `${blobs.uncachedEdgeURL}/ignored/`,
        }),
      ),
    )
    await kv.setItem("a", 1)
    expect(await kv.getItem("a")).toBe(1)
  })

  test("the fake refuses what the real service refuses: an encoded store name, and a deploy store without a region", async () => {
    const token = { authorization: `Bearer ${FAKE_BLOBS_TOKEN}` }
    expect((await fetch(`${blobs.edgeURL}/${FAKE_BLOBS_SITE}/site%3Ax/k`, { headers: token })).status).toBe(400)
    expect(
      (await fetch(`${blobs.edgeURL}/${FAKE_BLOBS_SITE}/deploy:${FAKE_BLOBS_DEPLOY}:x/k`, { headers: token })).status,
    ).toBe(404)
    expect((await fetch(`${blobs.edgeURL}/${FAKE_BLOBS_SITE}/site:never`, { headers: token })).status).toBe(404)
  })
})

describe("cloudflare-cache driver entries", () => {
  test("a key is https://hamur.cache/<encoded key> with cache-control max-age for the ttl, a year without one", async () => {
    const kv = createStorage(cloudflareCacheDriver({}, async () => cacheFake.cache))
    setSystemTime(new Date(20_000))
    await kv.setItem("page:/a b", { ok: true }, { ttl: 90 })
    await kv.setItem("forever", 1)
    await kv.setItem("short", 1, { ttl: 0.2 })
    expect(cacheFake.puts.slice(-3)).toEqual([
      { url: "https://hamur.cache/page%3Aa%20b", cacheControl: "public, max-age=90" },
      { url: "https://hamur.cache/forever", cacheControl: "public, max-age=31536000" },
      { url: "https://hamur.cache/short", cacheControl: "public, max-age=1" },
    ])
    expect(await kv.getItem("page:/a b")).toEqual({ ok: true })
    setSystemTime(new Date(20_000 + 300))
    expect(await kv.getItem("short")).toBeUndefined()
  })

  test("getKeys and clear throw TypeError: cloudflare-cache cannot list keys", async () => {
    const kv = createStorage(cloudflareCacheDriver({}, async () => cacheFake.cache))
    await expect(kv.getKeys()).rejects.toThrow(new TypeError("cloudflare-cache cannot list keys"))
    await expect(kv.clear("a")).rejects.toThrow(new TypeError("cloudflare-cache cannot list keys"))
  })

  test("name opens a named cache once, and a runtime without caches is a clear error", async () => {
    const opened: Array<string | undefined> = []
    const kv = createStorage(
      cloudflareCacheDriver({ name: "hamur" }, async (name) => (opened.push(name), cacheFake.cache)),
    )
    await kv.getItem("x")
    await kv.getItem("y")
    expect(opened).toEqual(["hamur"])
    await expect(createStorage(cloudflareCacheDriver()).getItem("x")).rejects.toThrow(
      "HAMUR_E2174 The cloudflare-cache storage driver runs only on Cloudflare Workers (caches is not available)",
    )
    expect(() => cloudflareCacheDriver({ name: "" })).toThrow('"name" must be a non-empty string')
  })
})

describe("planetscale driver wire", () => {
  const send = (
    body: unknown,
    authorization = `Basic ${btoa(`${FAKE_PLANETSCALE_USER}:${FAKE_PLANETSCALE_PASSWORD}`)}`,
  ) =>
    fetch(`http://127.0.0.1:${new URL(planetscale.endpoint).port}/psdb.v1alpha1.Database/Execute`, {
      method: "POST",
      headers: { authorization, "content-type": "application/json" },
      body: JSON.stringify(body),
    })

  test("the fake refuses what a naive client sends", async () => {
    expect((await send({ query: "SELECT 1" }, "Basic nope")).status).toBe(401)
    expect((await send({ query: "SELECT 1", params: [] })).status).toBe(400)
    expect((await send({ query: "SELECT 1", session: { signature: "none" } })).status).toBe(400)
    const quoted = (await (await send({ query: "SELECT 'a'", session: null })).json()) as { error: { message: string } }
    expect(quoted.error.message).toContain("You have an error in your SQL syntax")
    const answer = (await (await send({ query: "SELECT X'ff00' AS v, NULL AS n", session: null })).json()) as {
      result: { rows: Array<{ lengths: string[]; values: string }> }
    }
    expect(answer.result.rows).toEqual([{ lengths: ["2", "-1"], values: "/wA=" }])
  })

  test("keys and values travel as hex literals and come back from the encoded rows", async () => {
    const table = `wire${++mountId}`
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table }))
    const hostile = `a'b"c;--${"é".repeat(3)}`
    await kv.setItemRaw(hostile, new Uint8Array([0, 255, 39, 92, 10]), { ttl: 60 })
    expect(await kv.getItemRaw(hostile)).toEqual(new Uint8Array([0, 255, 39, 92, 10]))
    expect(await kv.getKeys()).toEqual([hostile])
    const written = planetscale.queries.filter((query) => query.includes(`\`${table}\``))
    expect(written.length).toBeGreaterThan(0)
    for (const query of written) expect(query.replace(/X'[0-9a-f]*'/g, "X")).not.toMatch(/['"?]/)
    const stored = planetscale.db.query(`SELECT value, expires FROM \`${table}\``).all() as Array<{
      value: Uint8Array
      expires: number
    }>
    expect(stored).toHaveLength(1)
    expect(new Uint8Array(stored[0]!.value)).toEqual(new Uint8Array([0, 255, 39, 92, 10]))
    expect(stored[0]!.expires).toBeGreaterThan(Date.now())
  })

  test("the table is created once, with MySQL DDL", async () => {
    const table = `ddl${++mountId}`
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table }))
    await Promise.all([kv.getItem("a"), kv.setItem("b", 1), kv.hasItem("c")])
    const creates = planetscale.queries.filter(
      (query) => query.startsWith("CREATE TABLE") && query.includes(`\`${table}\``),
    )
    expect(creates).toHaveLength(1)
    expect(creates[0]).toContain("VARBINARY(1024)")
    expect(creates[0]).toContain("ENGINE=InnoDB")
    expect(creates[0]).not.toMatch(/FOREIGN KEY|REFERENCES/i)
  })

  test("an increment is one transaction on one session", async () => {
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: `tx${++mountId}` }))
    await kv.getItem("warm")
    const at = planetscale.queries.length
    expect(await kv.increment("hits", 5)).toBe(5)
    const steps = planetscale.queries.slice(at).map((query) => query.split(" ")[0])
    expect(steps).toEqual(["BEGIN", "INSERT", "SELECT", "UPDATE", "COMMIT"])
    expect(planetscale.queries.slice(at).find((query) => query.startsWith("SELECT"))).toEndWith("FOR UPDATE")
  })

  test("two drivers on one table add 100 concurrently", async () => {
    const table = `con${++mountId}`
    const one = createStorage(planetscaleDriver({ url: planetscale.endpoint, table }))
    const two = createStorage(planetscaleDriver({ url: planetscale.endpoint, table }))
    await Promise.all(Array.from({ length: 100 }, (_, i) => (i % 2 ? one : two).increment("count")))
    expect(await one.getItem("count")).toBe(100)
  })

  test("errors name the failure and never the credentials", async () => {
    const wrong = createStorage(
      planetscaleDriver({
        url: `http://${FAKE_PLANETSCALE_USER}:wrong-password@127.0.0.1:${new URL(planetscale.endpoint).port}`,
        table: `bad${++mountId}`,
      }),
    )
    const error = await wrong.getItem("x").catch((caught: Error) => caught)
    expect((error as Error).message).toBe("PlanetScale query failed (HTTP 401): invalid authorization header")
    expect((error as Error).message).not.toContain("wrong-password")

    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: `err${++mountId}` }))
    await kv.getItem("warm")
    planetscale.fail(500, "<html>bad gateway</html>")
    await expect(kv.getItem("x")).rejects.toThrow("PlanetScale answered HTTP 500 without a JSON result")
    planetscale.fail(
      200,
      JSON.stringify({ error: { code: "UNKNOWN", message: "target: db.-.primary: vttablet: rpc error" } }),
    )
    await expect(kv.getItem("x")).rejects.toThrow("PlanetScale query failed: target: db.-.primary: vttablet: rpc error")
  })

  test("a table that exists passes when the DDL is refused", async () => {
    const table = `safe${++mountId}`
    planetscale.db.run(
      `CREATE TABLE \`${table}\` (\`key\` VARBINARY(1024) NOT NULL PRIMARY KEY, \`value\` LONGBLOB NOT NULL, \`expires\` BIGINT, \`mtime\` BIGINT)`,
    )
    const refusing = async (input: string, init: RequestInit): Promise<Response> => {
      const query = JSON.parse(String(init.body)).query as string
      if (query.startsWith("CREATE TABLE"))
        return new Response(
          JSON.stringify({
            error: { code: "UNKNOWN", message: "DDL is not allowed on a branch with safe migrations" },
          }),
        )
      return fetch(input, init)
    }
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table }, { fetch: refusing }))
    await kv.setItem("a", 1)
    expect(await kv.getItem("a")).toBe(1)
    const missing = createStorage(
      planetscaleDriver({ url: planetscale.endpoint, table: `nope${++mountId}` }, { fetch: refusing }),
    )
    await expect(missing.getItem("a")).rejects.toThrow(
      "PlanetScale query failed: DDL is not allowed on a branch with safe migrations",
    )
  })

  test("options are checked", () => {
    expect(() => planetscaleDriver({} as never)).toThrow(
      new DiagnosticError(
        "HAMUR_E2172",
        'The planetscale storage driver needs a "url" (https://<username>:<password>@<host>)',
      ),
    )
    expect(() => planetscaleDriver({ url: "nope" })).toThrow(
      new DiagnosticError(
        "HAMUR_E2185",
        'The planetscale storage driver\'s "url" is not a URL (https://<username>:<password>@<host>)',
      ),
    )
    expect(() => planetscaleDriver({ url: "http://u:p@example.com" })).toThrow(
      new DiagnosticError(
        "HAMUR_E2186",
        'The planetscale storage driver needs an https:// or mysql:// url (http:// only for localhost; got "http:" for host "example.com")',
      ),
    )
    expect(() => planetscaleDriver({ url: "https://example.com" })).toThrow(
      new DiagnosticError(
        "HAMUR_E2187",
        'The planetscale storage driver\'s "url" needs a username and a password (https://<username>:<password>@<host>)',
      ),
    )
    expect(() => planetscaleDriver({ url: "https://u:p@example.com", table: "a-b" })).toThrow(
      new DiagnosticError("HAMUR_E2179", 'Invalid planetscale storage table name "a-b"'),
    )
  })

  test("an expiry that is not a safe integer is refused with its code", async () => {
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: `big${++mountId}` }))
    await expect(kv.setItem("a", 1, { ttl: 1e300 })).rejects.toThrow(
      "HAMUR_E2188 planetscale storage cannot write 1e+303 as an integer",
    )
  })

  test("an increment whose row is gone under its lock is refused with its code", async () => {
    const empty = (async () =>
      Response.json({ session: null, result: { fields: [], rows: [], rowsAffected: "0" } })) as unknown as typeof fetch
    const kv = createStorage(
      planetscaleDriver({ url: planetscale.endpoint, table: `gone${++mountId}` }, { fetch: empty }),
    )
    await expect(kv.increment("n")).rejects.toThrow(
      'HAMUR_E2191 planetscale storage: the row of "n" was removed while it was incremented',
    )
  })

  test("a key is at most 1024 bytes with its trailing $", async () => {
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: `long${++mountId}` }))
    await kv.setItem("k".repeat(1023), 1)
    expect(await kv.getItem("k".repeat(1023))).toBe(1)
    await expect(kv.setItem("k".repeat(1024), 1)).rejects.toThrow(
      `HAMUR_E2189 planetscale storage key "${"k".repeat(40)}…" is too long: 1025 bytes with a trailing "$", the limit is 1024`,
    )
  })
})

describe("planetscale driver locks, sessions and limits", () => {
  const table = () => `lk${++mountId}`
  const post = async (fake: { endpoint: string }, query: string, session: unknown = null) => {
    const url = new URL(fake.endpoint)
    const response = await fetch(`http://127.0.0.1:${url.port}/psdb.v1alpha1.Database/Execute`, {
      method: "POST",
      headers: {
        authorization: `Basic ${btoa(`${url.username}:${url.password}`)}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ query, session }),
    })
    return (await response.json()) as { session: unknown; error?: { message: string } }
  }

  test("100 increments of two drivers on a key that exists never deadlock", async () => {
    const name = table()
    const one = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: name }))
    const two = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: name }))
    await one.increment("count")
    const before = planetscale.counts.deadlocks
    await Promise.all(Array.from({ length: 100 }, (_, i) => (i % 2 ? one : two).increment("count")))
    expect(await one.getItem("count")).toBe(101)
    expect(planetscale.counts.deadlocks).toBe(before)
    expect(planetscale.openTransactions()).toBe(0)
  })

  test("a failed statement of an increment sends ROLLBACK with the session of the error answer", async () => {
    const slow = fakePlanetscale({ lockTimeout: 150 })
    try {
      const name = table()
      const kv = createStorage(planetscaleDriver({ url: slow.endpoint, table: name }))
      await kv.getItem("warm")
      const begun = await post(slow, "BEGIN")
      const held = await post(
        slow,
        `INSERT INTO \`${name}\` (\`key\`, \`value\`, \`expires\`, \`mtime\`) VALUES (X'68697473', X'30', NULL, 0) ON DUPLICATE KEY UPDATE \`key\` = \`key\``,
        begun.session,
      )
      expect(held.error).toBeUndefined()
      await expect(kv.increment("hits")).rejects.toThrow("PlanetScale query failed: Lock wait timeout exceeded")
      expect(slow.counts.lockTimeouts).toBe(1)
      expect(slow.openTransactions()).toBe(1)
      await post(slow, "ROLLBACK", held.session)
      expect(slow.openTransactions()).toBe(0)
    } finally {
      slow.stop()
    }
  })

  test("a value over the limit is refused naming it, and the limit itself fits a statement", async () => {
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: table() }))
    const limit = 30 * 1024 * 1024
    await expect(kv.setItemRaw("big", new Uint8Array(limit + 1))).rejects.toThrow(
      `HAMUR_E2190 planetscale storage value of key "big" is too large: ${limit + 1} bytes, the limit is ${limit} (a statement is at most 64 MiB and a value is sent as hex, twice its size)`,
    )
    const value = new Uint8Array(limit).fill(7)
    await kv.setItemRaw("big", value)
    expect((await kv.getItemRaw("big"))!.length).toBe(limit)
    expect(await kv.getMeta("big")).toMatchObject({ size: limit })
  }, 60_000)

  test("setItems and getItems split by bytes", async () => {
    const name = table()
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: name }))
    await kv.getItem("warm")
    const at = planetscale.queries.length
    const sizes = [5, 5, 5, 5].map((mib) => mib * 1024 * 1024)
    await kv.setItems(
      sizes
        .map((size, i) => ({ key: `v${i}`, value: new Uint8Array(size).fill(i + 1) }))
        .map((item) => ({ key: item.key, value: item.value })),
    )
    const replaces = planetscale.queries.slice(at).filter((query) => query.startsWith("REPLACE"))
    expect(replaces).toHaveLength(4)
    for (const query of replaces) expect(query.length).toBeLessThan(17 * 1024 * 1024)
    const read = planetscale.queries.length
    await kv.setItem("small", 1)
    const items = await kv.getItems(["v0", "small", "v3", "missing"])
    expect(items.map((item) => (item.value instanceof Uint8Array ? item.value.length : item.value))).toEqual([
      sizes[0],
      1,
      sizes[3],
      undefined,
    ])
    expect(planetscale.queries.slice(read).filter((query) => query.startsWith("SELECT")).length).toBeGreaterThan(1)
  }, 60_000)

  test("getKeys and clear page through more than 100000 rows", async () => {
    const name = table()
    const kv = createStorage(planetscaleDriver({ url: planetscale.endpoint, table: name }))
    await kv.getItem("warm")
    planetscale.db.run(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 100050) INSERT INTO \`${name}\` (\`key\`, \`value\`, \`expires\`, \`mtime\`) SELECT CAST('k' || printf('%06d', i) AS BLOB), X'31', NULL, 0 FROM n`,
    )
    const unpaged = await post(planetscale, `SELECT \`key\` FROM \`${name}\``)
    expect(unpaged.error?.message).toContain("Row count exceeded 100000")
    const keys = await kv.getKeys()
    expect(keys).toHaveLength(100_050)
    expect(keys[0]).toBe("k000001")
    expect(keys.at(-1)).toBe("k100050")
    await kv.clear()
    expect((planetscale.db.query(`SELECT count(*) AS n FROM \`${name}\``).get() as { n: number }).n).toBe(0)
  }, 60_000)

  test("setItems locks rows in key order, so overlapping callers never deadlock", async () => {
    const driver = planetscaleDriver({ url: planetscale.endpoint, table: table() })
    const before = planetscale.counts.deadlocks
    for (let run = 0; run < 10; run++) {
      const item = (key: string) => ({ key, value: new Uint8Array([run]) })
      await Promise.all([
        driver.setItems!([item("a"), item("b"), item("c")]),
        driver.setItems!([item("c"), item("b"), item("a")]),
      ])
    }
    expect(planetscale.counts.deadlocks).toBe(before)
  })

  test("a deadlock is retried a bounded number of times", async () => {
    const driver = planetscaleDriver({ url: planetscale.endpoint, table: table() })
    await driver.getKeys("")
    const kv = createStorage(driver)
    planetscale.injectDeadlocks(2)
    await kv.setItem("a", 1)
    expect(await kv.getItem("a")).toBe(1)
    planetscale.injectDeadlocks(5)
    await expect(kv.setItem("b", 1)).rejects.toThrow("PlanetScale query failed: Deadlock found when trying to get lock")
    planetscale.injectDeadlocks(0)
    expect(await kv.hasItem("b")).toBe(false)
  })

  test("a prefix ending in : matches only keys that start with it", async () => {
    const driver = planetscaleDriver({ url: planetscale.endpoint, table: table() })
    for (const key of ["u", "u:1", "u:a:2", "uv:1"]) await driver.setItem(key, new Uint8Array([1]))
    expect(await driver.getKeys("u:")).toEqual(["u:1", "u:a:2"])
    expect(await driver.getKeys("u")).toEqual(["u", "u:1", "u:a:2"])
    await driver.clear("u:")
    expect(await driver.getKeys("")).toEqual(["u", "uv:1"])
  })

  test("a mysql:// url is an https endpoint", async () => {
    const calls: Array<{ url: string; authorization: string }> = []
    const stub = async (url: string, init: RequestInit) => {
      calls.push({ url, authorization: (init.headers as Record<string, string>).authorization! })
      return new Response(JSON.stringify({ session: null, result: { fields: [], rows: [] } }))
    }
    await createStorage(
      planetscaleDriver(
        { url: "mysql://user:p%40ss@aws.connect.psdb.cloud/app?sslaccept=strict", table: "x" },
        { fetch: stub },
      ),
    ).getItem("a")
    expect(calls[0]).toEqual({
      url: "https://aws.connect.psdb.cloud/psdb.v1alpha1.Database/Execute",
      authorization: `Basic ${btoa("user:p@ss")}`,
    })
    expect(() => planetscaleDriver({ url: "ftp://u:p@example.com" })).toThrow('got "ftp:" for host "example.com"')
  })
})

describe("vercel-blob driver blobs", () => {
  test("a blob is a private envelope at <base><key>, written with overwrite on, no random suffix and the headers the client sends", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "obj/" }, blobConnection))
    setSystemTime(new Date(1_000_000))
    await kv.setItemRaw("a:b", new Uint8Array([1, 2]), { ttl: 60 })
    await kv.setItemRaw("a:b", new Uint8Array([3, 4]), { ttl: 60 })
    expect(new TextDecoder().decode(blob.blobs.get("obj/a:b")!.bytes.slice(0, 10))).toBe("1060000\n\x03\x04")
    expect(blob.blobs.get("obj/a:b")!.access).toBe("private")
    const put = blob.requests.filter((request) => request.method === "PUT").at(-1)!
    expect(put.path).toBe("/api/blob/?pathname=obj%2Fa%3Ab")
    expect(put.headers).toMatchObject({
      "x-add-random-suffix": "0",
      "x-allow-overwrite": "1",
      "x-vercel-blob-access": "private",
      "x-api-version": "13",
      "x-vercel-blob-store-id": "teststore",
      "x-api-blob-request-attempt": "0",
      authorization: `Bearer ${FAKE_BLOB_TOKEN}`,
    })
    expect(put.headers["x-api-blob-request-id"]).toBeTruthy()
  })

  test("a read sees the last write although the edge serves the first copy it saw to a read without cache=0", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "fresh/" }, blobConnection))
    await kv.setItem("k", 1)
    const url = `${blob.origin}/content/teststore/private/fresh/k`
    const headers = { authorization: `Bearer ${FAKE_BLOB_TOKEN}` }
    await (await fetch(url, { headers })).arrayBuffer()
    await kv.setItem("k", 2)
    expect(new TextDecoder().decode(await (await fetch(url, { headers })).arrayBuffer())).toEndWith("1")
    expect(await kv.getItem("k")).toBe(2)
    expect((await kv.getMeta("k")).size).toBeGreaterThan(0)
    await kv.removeItem("k")
    expect(await kv.getItem("k")).toBeUndefined()
  })

  test("increment, setMeta and removeMeta read their own writes", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "own/" }, blobConnection))
    for (let n = 1; n <= 3; n++) expect(await kv.increment("n")).toBe(n)
    await kv.setItem("m", 1)
    await kv.setMeta("m", { owner: "a" })
    expect(await kv.getMeta("m")).toMatchObject({ owner: "a" })
    await kv.removeMeta("m")
    expect(await kv.getMeta("m")).not.toHaveProperty("owner")
  })

  test("keys with spaces, percent signs, question marks and unicode are read back by their pathname", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "enc/" }, blobConnection))
    for (const key of ["a b+c:ç~ğ:100%", "q?x#y"]) {
      await kv.setItem(key, key)
      expect(await kv.getItem(key)).toBe(key)
    }
    expect((await kv.getKeys()).sort()).toEqual(["a b+c:ç~ğ:100%", "q?x#y"])
  })

  test("a read needs the token, and a wrong one is an error with the API's code", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "p/" }, blobConnection))
    await kv.setItem("x", 1)
    expect((await fetch(`${blob.origin}/content/teststore/private/p/x?cache=0`)).status).toBe(403)
    const wrongToken = createStorage(
      vercelBlobDriver({ base: "p/" }, { ...blobConnection, token: "vercel_blob_rw_teststore_wrong" }),
    )
    await expect(wrongToken.getItem("x")).rejects.toThrow("Vercel Blob GET p/x failed: 403")
  })

  test("listing is GET /api/blob and follows the cursor, and clear deletes the listed URLs in one call per 1000 blobs", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "many/" }, blobConnection))
    const before = { lists: blob.counts.lists, deletes: blob.counts.deletes, requests: blob.requests.length }
    for (let i = 0; i < 5; i++) await kv.setItem(`k${i}`, i)
    const urls = [...blob.blobs.values()].map((stored) => stored.url)
    expect((await kv.getKeys()).sort()).toEqual(["k0", "k1", "k2", "k3", "k4"])
    expect(blob.counts.lists - before.lists).toBe(3)
    expect(
      blob.requests
        .slice(before.requests)
        .filter((request) => request.method === "GET")
        .every((request) => request.path.startsWith("/api/blob?")),
    ).toBe(true)
    await kv.clear()
    expect(blob.counts.deletes - before.deletes).toBe(1)
    expect(blob.deleted.at(-1)!.every((url) => urls.includes(url))).toBe(true)
    expect(await kv.getKeys()).toEqual([])
  })

  test("removeItem finds the blob by head and deletes the URL the API returned, also for a metadata record", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "rm/" }, blobConnection))
    await kv.setItem("a b:ç", 1)
    await kv.setMeta("a b:ç", { owner: "x" })
    expect([...blob.blobs.keys()].filter((name) => name.startsWith("rm/"))).toEqual(["rm/a b:ç", "rm/a b:ç$"])
    await kv.removeItem("a b:ç")
    expect([...blob.blobs.keys()].filter((name) => name.startsWith("rm/"))).toEqual([])
    expect(blob.deleted.at(-1)!.every((url) => url.startsWith(`${blob.origin}/content/teststore/private/rm/`))).toBe(
      true,
    )
    await kv.removeItem("never-set")
  })

  test("a delete the API refuses is an error, not silence", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "bad/" }, blobConnection))
    await kv.setItem("x", 1)
    blob.fail(1, 403, "forbidden", "bad/x")
    await expect(kv.removeItem("x")).rejects.toThrow("Vercel Blob head bad/x failed: 403 forbidden")
    expect(blob.blobs.has("bad/x")).toBe(true)
  })

  test("an API error carries the status and the code and message of the answer", async () => {
    const wrongToken = createStorage(
      vercelBlobDriver({}, { ...blobConnection, token: "vercel_blob_rw_teststore_wrong" }),
    )
    await expect(wrongToken.setItem("x", 1)).rejects.toThrow(
      "Vercel Blob PUT x failed: 403 forbidden: Access denied, please provide a valid token for this resource.",
    )
  })

  test("unknown_error, service_unavailable and internal_server_error are tried again with the attempt counted, other errors are not", async () => {
    const kv = createStorage(vercelBlobDriver({ base: "retry/" }, blobConnection))
    const before = blob.requests.length
    blob.fail(1, 500, "internal_server_error")
    blob.fail(1, 503, "service_unavailable")
    blob.fail(1, 500, "unknown_error")
    await kv.setItem("x", 1)
    const puts = blob.requests.slice(before).filter((request) => request.method === "PUT")
    expect(puts.map((request) => request.headers["x-api-blob-request-attempt"])).toEqual(["0", "1", "2", "3"])
    expect(new Set(puts.map((request) => request.headers["x-api-blob-request-id"])).size).toBe(1)
    expect(await kv.getItem("x")).toBe(1)
    const afterBad = blob.requests.length
    blob.fail(1, 400, "bad_request")
    await expect(kv.setItem("y", 1)).rejects.toThrow("Vercel Blob PUT retry/y failed: 400 bad_request")
    expect(blob.requests.length - afterBad).toBe(1)
  })

  test("retries stop after the count and wait 1 s, 2 s, 4 s by default", async () => {
    const waits: number[] = []
    const timers = spyOn(globalThis, "setTimeout").mockImplementation(
      ((callback: () => void, milliseconds?: number) => (
        waits.push(milliseconds ?? 0),
        queueMicrotask(callback),
        0
      )) as never,
    )
    try {
      const kv = createStorage(
        vercelBlobDriver(
          { base: "limit/" },
          { token: FAKE_BLOB_TOKEN, api: blob.api, content: blob.content, retries: 3 },
        ),
      )
      blob.fail(9, 503, "service_unavailable")
      await expect(kv.setItem("x", 1)).rejects.toThrow("Vercel Blob PUT limit/x failed: 503 service_unavailable")
      expect(waits).toEqual([1000, 2000, 4000])
    } finally {
      timers.mockRestore()
      blob.clearFailures()
    }
  })

  test("a missing or malformed token is a clear error", async () => {
    const saved = process.env.BLOB_READ_WRITE_TOKEN
    delete process.env.BLOB_READ_WRITE_TOKEN
    try {
      await expect(createStorage(vercelBlobDriver({})).getItem("x")).rejects.toThrow(
        "The vercel-blob storage driver needs BLOB_READ_WRITE_TOKEN in the environment (runs on Vercel)",
      )
      process.env.BLOB_READ_WRITE_TOKEN = "nope"
      await expect(createStorage(vercelBlobDriver({})).getItem("x")).rejects.toThrow(
        "HAMUR_E2192 BLOB_READ_WRITE_TOKEN is not a Vercel Blob read-write token",
      )
    } finally {
      if (saved === undefined) delete process.env.BLOB_READ_WRITE_TOKEN
      else process.env.BLOB_READ_WRITE_TOKEN = saved
    }
  })

  test("the access option is refused, for public and private alike, with the reason", () => {
    for (const access of ["public", "private"]) {
      expect(() => vercelBlobDriver({ access } as never)).toThrow(
        new DiagnosticError(
          "HAMUR_E2193",
          'The vercel-blob storage driver has no "access" option: it stores private blobs only, since a public blob is served from a CDN cache that cannot be bypassed and a read could miss the last write. Use @hamur/blob for public files',
        ),
      )
    }
  })
})

describe("vercel-runtime-cache driver entries", () => {
  test("an entry is the base64 envelope at hamur$<sha-256 of the key> named by the key, with a ttl in seconds for an item with an expiry", async () => {
    const fake = fakeRuntimeCache()
    const kv = createStorage(vercelRuntimeCacheDriver({}, () => fake.cache))
    setSystemTime(new Date(1_000_000))
    await kv.setItem("a:b", "x", { ttl: 90 })
    await kv.setItem("forever", "y")
    await kv.setItemRaw("tiny", new Uint8Array([255, 0, 10]), { ttl: 0.2 })
    expect(fake.sets).toEqual([
      { key: cacheKeyOf("a:b"), ttl: 90, name: "a:b" },
      { key: cacheKeyOf("forever"), ttl: undefined, name: "forever" },
      { key: cacheKeyOf("tiny"), ttl: 1, name: "tiny" },
    ])
    expect(atob(JSON.parse(fake.entries.get(cacheKeyOf("a:b"))!.json))).toStartWith("1090000\n")
    expect(await kv.getItemRaw("tiny")).toEqual(new Uint8Array([255, 0, 10]))
  })

  test("an item with an expiry ends at its exact time even when the cache keeps it longer", async () => {
    const fake = fakeRuntimeCache()
    const kv = createStorage(vercelRuntimeCacheDriver({}, () => fake.cache))
    setSystemTime(new Date(1_000_000))
    await kv.setItem("k", 1, { ttl: 1.5 })
    setSystemTime(new Date(1_001_600))
    expect(await kv.getItem("k")).toBeUndefined()
    expect(fake.entries.has(cacheKeyOf("k"))).toBe(true)
  })

  test("keys with ?, #, %, spaces, unicode and 5000 characters reach the cache as hashed keys and do not collide", async () => {
    const fake = fakeRuntimeCache()
    const kv = createStorage(vercelRuntimeCacheDriver({}, () => fake.cache))
    const keys = ["a?x", "a?y", "a#x", "100%", "a b", "ç:ğ", "x".repeat(5000), "x".repeat(5001)]
    for (const key of keys) await kv.setItem(key, key)
    for (const key of keys) expect(await kv.getItem(key)).toBe(key)
    expect(fake.entries.size).toBe(keys.length)
    await kv.removeItem("a?x")
    expect(await kv.getItem("a?y")).toBe("a?y")
    expect(await kv.getItem("a?x")).toBeUndefined()
  })

  test("getKeys and clear throw TypeError: vercel-runtime-cache cannot list keys", async () => {
    const kv = createStorage(vercelRuntimeCacheDriver({}, () => fakeRuntimeCache().cache))
    await expect(kv.getKeys()).rejects.toThrow(new TypeError("vercel-runtime-cache cannot list keys"))
    await expect(kv.clear("a")).rejects.toThrow(new TypeError("vercel-runtime-cache cannot list keys"))
  })

  test("the cache is the one of the request context under the @vercel/request-context symbol, read on each call", async () => {
    const symbol = Symbol.for("@vercel/request-context")
    const holder = globalThis as Record<symbol, unknown>
    const saved = holder[symbol]
    try {
      const kv = createStorage(vercelRuntimeCacheDriver())
      await expect(kv.getItem("x")).rejects.toThrow("HAMUR_E2175 vercel-runtime-cache runs only on Vercel Functions")
      holder[symbol] = { get: () => undefined }
      await expect(kv.setItem("x", 1)).rejects.toThrow("HAMUR_E2175 vercel-runtime-cache runs only on Vercel Functions")
      const first = fakeRuntimeCache()
      const second = fakeRuntimeCache()
      let current = first
      holder[symbol] = { get: () => ({ cache: current.cache }) }
      await kv.setItem("x", 1)
      current = second
      expect(await kv.getItem("x")).toBeUndefined()
      current = first
      expect(await kv.getItem("x")).toBe(1)
    } finally {
      if (saved === undefined) delete holder[symbol]
      else holder[symbol] = saved
    }
  })
})

describe("expired items are never deleted by a read", () => {
  const makers: Array<
    [string, () => Promise<{ kv: Storage; deletes: () => number; bytesOf: (key: string) => Promise<boolean> }>]
  > = [
    [
      "fs",
      async () => {
        const base = join(await tempDir(), "base")
        return {
          kv: createStorage(fsDriver({ base })),
          deletes: () => 0,
          bytesOf: async (key) => (await readdir(base).catch(() => [] as string[])).includes(`${key}.data`),
        }
      },
    ],
    [
      "s3",
      async () => {
        const prefix = `nd${++mountId}/`
        return {
          kv: createStorage(
            s3Driver({
              bucket: "test",
              endpoint: s3.endpoint,
              accessKeyId: "k",
              secretAccessKey: "s",
              region: "us-east-1",
              base: prefix,
            }),
          ),
          deletes: () => s3.counts.deletes,
          bytesOf: async (key) => s3.objects.has(`${prefix}${key}`),
        }
      },
    ],
    [
      "cloudflare-kv",
      async () => {
        const prefix = `nd${++mountId}:`
        return {
          kv: createStorage(
            cloudflareKvDriver({ binding: "KV", base: prefix }, async () => ({ KV: kvFake.namespace })),
          ),
          deletes: () => kvFake.counts.deletes,
          bytesOf: async (key) => kvFake.values.has(`${prefix}${key}`),
        }
      },
    ],
    [
      "azure-blob",
      async () => {
        const prefix = `nd${++mountId}/`
        return {
          kv: createStorage(azureBlobDriver(azureOptions(prefix))),
          deletes: () => azure.counts.deletes,
          bytesOf: async (key) => azure.blobs.has(`${prefix}${key}`),
        }
      },
    ],
    [
      "vercel-blob",
      async () => {
        const prefix = `nd${++mountId}/`
        return {
          kv: createStorage(vercelBlobDriver({ base: prefix }, blobConnection)),
          deletes: () => blob.counts.deletes,
          bytesOf: async (key) => blob.blobs.has(`${prefix}${key}`),
        }
      },
    ],
    [
      "cloudflare-r2",
      async () => {
        const prefix = `nd${++mountId}/`
        return {
          kv: createStorage(
            cloudflareR2Driver({ binding: "BUCKET", base: prefix }, async () => ({ BUCKET: r2Fake.bucket })),
          ),
          deletes: () => r2Fake.counts.deletes,
          bytesOf: async (key) => r2Fake.objects.has(`${prefix}${key}`),
        }
      },
    ],
    [
      "netlify-blobs",
      async () => {
        const name = `nd${++mountId}`
        return {
          kv: createStorage(netlifyBlobsDriver({ name }, { context: () => blobs.context() })),
          deletes: () => blobs.requests.filter((request) => request.method === "DELETE").length,
          bytesOf: async (key) => blobs.stores.get(`site:${name}`)?.has(key) ?? false,
        }
      },
    ],
  ]

  for (const [name, make] of makers) {
    test(`${name}: an expired item is absent from get, has and getKeys, stays until clear, and reads do no delete`, async () => {
      const { kv, deletes, bytesOf } = await make()
      setSystemTime(new Date(2_000_000))
      await kv.setItem("gone", 1, { ttl: 5 })
      await kv.setItem("kept", 2)
      setSystemTime(new Date(2_000_000 + 6_000))
      const before = deletes()
      expect(await kv.getItem("gone")).toBeUndefined()
      expect(await kv.hasItem("gone")).toBe(false)
      expect(await kv.getKeys()).toEqual(["kept"])
      expect(deletes()).toBe(before)
      expect(await bytesOf("gone")).toBe(true)
      await kv.clear()
      expect(await bytesOf("gone")).toBe(false)
    })

    test(`${name}: a concurrent write is never lost to a read of the expired value`, async () => {
      const { kv, deletes } = await make()
      const before = deletes()
      for (let run = 0; run < 300; run++) {
        setSystemTime(new Date(3_000_000 + run * 100_000))
        await kv.setItem("k", "old", { ttl: 1 })
        setSystemTime(new Date(3_000_000 + run * 100_000 + 2_000))
        await Promise.all([kv.getItem("k"), kv.setItem("k", "new")])
        expect(await kv.getItem("k")).toBe("new")
      }
      expect(deletes()).toBe(before)
    })
  }
})

describe("memory driver", () => {
  test("a write sweeps expired entries once 60 s passed since the last sweep", async () => {
    setSystemTime(new Date(4_000_000))
    const driver = memoryDriver()
    const kv = createStorage(driver)
    for (let i = 0; i < 100; i++) await kv.setItem(`k${i}`, i, { ttl: 1 })
    expect(driver.size).toBe(100)
    setSystemTime(new Date(4_000_000 + 30_000))
    await kv.setItem("early", 1)
    expect(driver.size).toBe(101)
    setSystemTime(new Date(4_000_000 + 61_000))
    await kv.setItem("late", 1)
    expect(driver.size).toBe(2)
  })

  test("max keeps the most recently written entries, and a rewrite moves a key to the end", async () => {
    const kv = createStorage(memoryDriver({ max: 3 }))
    for (const key of ["a", "b", "c", "d"]) await kv.setItem(key, key)
    expect((await kv.getKeys()).sort()).toEqual(["b", "c", "d"])

    const rewritten = createStorage(memoryDriver({ max: 3 }))
    for (const key of ["a", "b", "c"]) await rewritten.setItem(key, key)
    await rewritten.setItem("a", "again")
    await rewritten.setItem("d", "d")
    expect((await rewritten.getKeys()).sort()).toEqual(["a", "c", "d"])
  })

  test("max must be a positive integer", () => {
    expect(() => memoryDriver({ max: 0 })).toThrow(DiagnosticError)
    expect(() => memoryDriver({ max: 1.5 })).toThrow(DiagnosticError)
    expect(() => memoryDriver({ max: -1 })).toThrow(DiagnosticError)
    expect(() => memoryDriver({ max: Number.NaN })).toThrow(DiagnosticError)
    expect(() => memoryDriver({ max: 1 })).not.toThrow()
  })

  test("useStorage caps an unconfigured cache mount at 10000 entries and no other name", async () => {
    const cache = useStorage("cache")
    for (let i = 0; i < 10_001; i++) await cache.setItem(`cap:${i}`, i)
    expect((await cache.getKeys()).length).toBe(10_000)
    expect(await cache.getItem("cap:0")).toBeUndefined()
    expect(await cache.getItem("cap:10000")).toBe(10_000)
    const other = useStorage("hamur-test-uncapped")
    for (let i = 0; i < 10_001; i++) await other.setItem(`cap:${i}`, i)
    expect((await other.getKeys()).length).toBe(10_001)
  })

  test("maxBytes keeps the newest values that fit and counts bytes on rewrite and removal", async () => {
    const driver = memoryDriver({ maxBytes: 1000 })
    const kv = createStorage(driver)
    for (const key of ["a", "b", "c"]) await kv.setItemRaw(key, new Uint8Array(400))
    expect((await kv.getKeys()).sort()).toEqual(["b", "c"])
    expect(driver.bytes).toBe(800)
    await kv.setItemRaw("c", new Uint8Array(100))
    expect(driver.bytes).toBe(500)
    await kv.removeItem("b")
    expect(driver.bytes).toBe(100)
    await kv.setItemRaw("big", new Uint8Array(1000))
    expect(await kv.getKeys()).toEqual(["big"])
    expect(driver.bytes).toBe(1000)
  })

  test("a value larger than maxBytes is not stored and removes the key's older value", async () => {
    const driver = memoryDriver({ maxBytes: 1000 })
    const kv = createStorage(driver)
    await kv.setItemRaw("k", new Uint8Array(400))
    await kv.setItemRaw("other", new Uint8Array(400))
    await kv.setItemRaw("k", new Uint8Array(1001))
    expect(await kv.getItemRaw("k")).toBeUndefined()
    expect(await kv.getKeys()).toEqual(["other"])
    expect(driver.bytes).toBe(400)
  })

  test("max and maxBytes together evict on whichever is passed", async () => {
    const byCount = createStorage(memoryDriver({ max: 2, maxBytes: 1000 }))
    for (const key of ["a", "b", "c"]) await byCount.setItemRaw(key, new Uint8Array(10))
    expect((await byCount.getKeys()).sort()).toEqual(["b", "c"])
    const byBytes = createStorage(memoryDriver({ max: 10, maxBytes: 1000 }))
    for (const key of ["a", "b", "c"]) await byBytes.setItemRaw(key, new Uint8Array(450))
    expect((await byBytes.getKeys()).sort()).toEqual(["b", "c"])
  })

  test("maxBytes must be a positive integer", () => {
    expect(() => memoryDriver({ maxBytes: 0 })).toThrow(DiagnosticError)
    expect(() => memoryDriver({ maxBytes: 1.5 })).toThrow(DiagnosticError)
    expect(() => memoryDriver({ maxBytes: -1 })).toThrow(DiagnosticError)
    expect(() => memoryDriver({ maxBytes: Number.NaN })).toThrow(DiagnosticError)
    expect(() => memoryDriver({ maxBytes: 1 })).not.toThrow()
  })

  test("useStorage caps an unconfigured cache mount at 100 MB and no other name", async () => {
    const cache = useStorage("cache")
    await cache.setItemRaw("bytes:small", new Uint8Array(10))
    await cache.setItemRaw("bytes:big", new Uint8Array(104_857_601))
    expect(await cache.getItemRaw("bytes:big")).toBeUndefined()
    expect(await cache.getItemRaw("bytes:small")).toEqual(new Uint8Array(10))
    const other = useStorage("hamur-test-uncapped-bytes")
    await other.setItemRaw("bytes:big", new Uint8Array(104_857_601))
    expect((await other.getItemRaw("bytes:big"))?.byteLength).toBe(104_857_601)
    await other.removeItem("bytes:big")
    await cache.clear()
  })
})

describe("sqlite driver database", () => {
  test("items persist across drivers on one file; :memory: works; a bad table name is refused", async () => {
    const path = join(await tempDir(), "kv.sqlite")
    await createStorage(openSqlite({ path, table: "cache_items" })).setItem("k", { v: 1 })
    expect(await createStorage(openSqlite({ path, table: "cache_items" })).getItem("k")).toEqual({ v: 1 })
    expect(await createStorage(openSqlite({ path })).getItem("k")).toBeUndefined()
    const memory = createStorage(openSqlite({ path: ":memory:" }))
    await memory.setItem("m", 2)
    expect(await memory.getKeys()).toEqual(["m"])
    expect(() => sqliteDriver({ path, table: 'x"; DROP TABLE y; --' })).toThrow("Invalid sqlite storage table name")
    expect(() => sqliteDriver({} as never)).toThrow('needs a "path"')
  })
})

test("a write or a removal waits for the fallback increment that holds its key", async () => {
  const inner = memoryDriver()
  let held: { reading: () => void; released: Promise<void> } | undefined
  const storage = createStorage({
    ...inner,
    increment: undefined,
    getItem: async (key) => {
      const value = await inner.getItem(key)
      const hold = key === "n" ? held : undefined
      if (hold) {
        held = undefined
        hold.reading()
        await hold.released
      }
      return value
    },
  })
  const writes: Array<[() => Promise<unknown>, number | undefined]> = [
    [() => storage.setItem("n", 0), 0],
    [() => storage.setItemRaw("n", new TextEncoder().encode("0")), 0],
    [() => storage.setItems([{ key: "n", value: 0 }]), 0],
    [() => storage.setItems([{ key: "n", value: undefined }]), undefined],
  ]
  for (const [write, expected] of writes) {
    await storage.setItem("n", 5)
    const release = Promise.withResolvers<void>()
    const reading = Promise.withResolvers<void>()
    held = { reading: reading.resolve, released: release.promise }
    const counted = storage.increment("n")
    await reading.promise
    const written = write()
    await Bun.sleep(1)
    release.resolve()
    await Promise.all([counted, written])
    expect(await storage.getItem<number>("n")).toBe(expected)
  }
})

describe("mounting at run time", () => {
  const disposable = () => {
    const driver = Object.assign(memoryDriver(), { disposed: 0, dispose: async () => void driver.disposed++ })
    return driver
  }

  test("a mounted driver serves useStorage; unmountStorage disposes it and leaves a fresh memory mount", async () => {
    const driver = disposable()
    mountStorage("hamur-test-runtime", driver)
    await useStorage("hamur-test-runtime").setItem("k", 1)
    expect(await driver.getKeys("")).toEqual(["k"])
    await unmountStorage("hamur-test-runtime")
    expect(driver.disposed).toBe(1)
    const fresh = useStorage("hamur-test-runtime")
    expect(await fresh.getItem("k")).toBeUndefined()
    await fresh.setItem("k", 2)
    expect(await driver.getKeys("")).toEqual(["k"])
    expect(await driver.getItem("k")).toEqual(new TextEncoder().encode("1"))
    await unmountStorage("hamur-test-runtime")
    await unmountStorage("hamur-test-never-mounted")
  })

  test("a replacing mountStorage disposes the driver it replaces, unless another mount still holds it", async () => {
    const first = disposable()
    const second = disposable()
    mountStorage("hamur-test-a", first)
    mountStorage("hamur-test-b", first)
    mountStorage("hamur-test-a", second)
    await Bun.sleep(0)
    expect(first.disposed).toBe(0)
    mountStorage("hamur-test-b", second)
    await Bun.sleep(0)
    expect(first.disposed).toBe(1)
    mountStorage("hamur-test-b", second)
    await Bun.sleep(0)
    expect(second.disposed).toBe(0)
    await unmountStorage("hamur-test-a")
    expect(second.disposed).toBe(0)
    await unmountStorage("hamur-test-b")
    expect(second.disposed).toBe(1)
  })

  test("the drain disposes every mounted driver once and empties the mounts", async () => {
    const shared = disposable()
    const other = disposable()
    mountStorage("hamur-test-c", shared)
    mountStorage("hamur-test-d", shared)
    mountStorage("hamur-test-e", other)
    await useStorage("hamur-test-e").setItem("k", 1)
    await disposeStorage()
    expect([shared.disposed, other.disposed]).toEqual([1, 1])
    expect(await useStorage("hamur-test-e").getItem("k")).toBeUndefined()
    await unmountStorage("hamur-test-e")
  })

  test("mounts that share a driver dispose it after the last call of either has settled", async () => {
    for (const drain of [false, true]) {
      const release = Promise.withResolvers<void>()
      const driver = Object.assign(disposable(), {
        getItem: async () => {
          await release.promise
          return undefined
        },
      })
      mountStorage("hamur-test-f", driver)
      mountStorage("hamur-test-g", driver)
      const slow = useStorage("hamur-test-g").getItem("slow")
      const ended = drain
        ? disposeStorage()
        : Promise.all([unmountStorage("hamur-test-f"), unmountStorage("hamur-test-g")])
      await Bun.sleep(0)
      expect(driver.disposed).toBe(0)
      release.resolve()
      await Promise.all([slow, ended])
      expect(driver.disposed).toBe(1)
    }
  })

  const gated = () => {
    let open!: () => void
    const gate = new Promise<void>((resolve) => (open = resolve))
    const driver = Object.assign(memoryDriver(), { disposed: 0, dispose: async () => void driver.disposed++ })
    const setItem = driver.setItem.bind(driver)
    driver.setItem = async (key, value, expires) => {
      await gate
      await setItem(key, value, expires)
    }
    return { driver, open }
  }

  test("unmountStorage waits for the calls in flight before dispose, and the old Storage refuses new calls", async () => {
    const { driver, open } = gated()
    const kv = mountStorage("hamur-test-flight", driver)
    const write = kv.setItem("k", 1, { ttl: 60 })
    let unmounted = false
    const unmount = unmountStorage("hamur-test-flight").then(() => (unmounted = true))
    await Bun.sleep(5)
    expect([driver.disposed, unmounted]).toEqual([0, false])
    await expect(kv.getItem("k")).rejects.toThrow(
      'storage "hamur-test-flight" was unmounted; call useStorage("hamur-test-flight") for the current mount',
    )
    open()
    await write
    await unmount
    expect(driver.disposed).toBe(1)
    expect((await driver.getMeta!("k"))?.expires).toBeGreaterThan(Date.now())
    await unmountStorage("hamur-test-flight")
  })

  test("the drain waits for the dispose of a replaced mount whose calls are still in flight", async () => {
    const { driver, open } = gated()
    const kv = mountStorage("hamur-test-replaced", driver)
    const write = kv.setItem("k", 1)
    mountStorage("hamur-test-replaced", memoryDriver())
    let drained = false
    const drain = disposeStorage().then(() => (drained = true))
    await Bun.sleep(5)
    expect([driver.disposed, drained]).toEqual([0, false])
    open()
    await write
    await drain
    expect(driver.disposed).toBe(1)
  })

  test("implementStorageDriver gives the factory back and refuses anything else", async () => {
    const factory = implementStorageDriver((options: { max?: number }) =>
      Object.assign(memoryDriver(options), { dispose: async () => {} }),
    )
    const driver = factory({ max: 2 })
    expect(typeof driver.getItem).toBe("function")
    await expect(driver.dispose()).resolves.toBeUndefined()
    expect(() => implementStorageDriver("memory" as never)).toThrow(
      "HAMUR_E2230 implementStorageDriver needs a function",
    )
  })

  test("sqlite dispose closes the database, and every call after it rejects", async () => {
    const driver = openSqlite({ path: join(await tempDir(), "dispose.sqlite") })
    await driver.setItem("k", new Uint8Array([1]), undefined)
    await driver.dispose()
    await expect(driver.getItem("k")).rejects.toThrow("The sqlite storage driver is closed (dispose was called)")
  })
})

test("useStorage gives a memory mount for a name the config does not mount, the same one each time", async () => {
  const kv = useStorage("hamur-test-unmounted")
  await kv.setItem("k", 1)
  expect(await useStorage("hamur-test-unmounted").getItem("k")).toBe(1)
})

describe("storage config", () => {
  const apps: FakeApp[] = []
  afterAll(async () => {
    await Promise.all(apps.map((app) => app.cleanup()))
  })

  test("mounts from hamur.config.ts reach useStorage in server routes; other names are memory", async () => {
    const data = await tempDir()
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "/api/kv": `import { useStorage } from "hamur/server";
export default async () => {
  await useStorage("files").setItem("hits", ((await useStorage("files").getItem("hits")) ?? 0) + 1);
  await useStorage("scratch").setItem("x", 1);
  return { hits: await useStorage("files").getItem("hits"), keys: await useStorage("files").getKeys() };
};`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", storage: ${JSON.stringify({ files: mounts.fs({ base: data }) })} }));`,
    )
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    await build(hamur)
    const mod = await import(join(app.root, ".output/server/index.mjs"))
    const call = async () => (await mod.default.fetch(new Request("http://localhost/api/kv"))).json()
    expect(await call()).toEqual({ hits: 1, keys: ["hits"] })
    expect(await call()).toEqual({ hits: 2, keys: ["hits"] })
    expect(await readdir(data)).toEqual(["hits.data"])
  })

  test("a sqlite mount from the config is bundled into the bun server", async () => {
    const path = join(await tempDir(), "app.sqlite")
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "/api/kv": `import { useStorage } from "hamur/server";
export default async () => {
  const db = useStorage("db");
  await db.setItem("hits", ((await db.getItem("hits")) ?? 0) + 1);
  return { hits: await db.getItem("hits") };
};`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", storage: ${JSON.stringify({ db: mounts.sqlite({ path }) })} }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "bun")
    try {
      const call = async () => (await fetch(`${served.origin}/api/kv`)).json()
      expect(await call()).toEqual({ hits: 1 })
      expect(await call()).toEqual({ hits: 2 })
    } finally {
      await served.stop()
    }
    expect(await Bun.file(path).exists()).toBe(true)
  })

  const overlayRoute = `import { useStorage } from "hamur/server";
export default async () => {
  const files = useStorage("files");
  const off = useStorage("off");
  const before = { seeded: await files.getItem("seed"), keys: await files.getKeys() };
  await files.setItem("seed", "top");
  await files.setItem("notes.bak", 1);
  await files.setItem(".env", 1);
  await off.setItem("x", 1);
  let readOnly = "";
  try {
    await useStorage("fixed").setItem("y", 1);
  } catch (error) {
    readOnly = (error as Error).message;
  }
  await files.removeItem("lower");
  return { before, after: await files.getKeys(), lower: await files.getItem("lower"), off: await off.getItem("x"), readOnly };
};`

  const overlayApp = async (preset: string) => {
    const [top, bottom] = [await tempDir(), await tempDir()]
    await createStorage(fsDriver({ base: bottom })).setItem("seed", "bottom")
    await createStorage(fsDriver({ base: bottom })).setItem("lower", "bottom")
    const storage = {
      files: mounts.overlay({
        layers: [
          mounts.fs({ base: top, ignore: ["*.bak", ".*"] }),
          mounts.overlay({ layers: [mounts.nullDriver(), mounts.fs({ base: bottom, readOnly: true })] }),
        ],
      }),
      off: mounts.nullDriver(),
      fixed: mounts.fs({ base: bottom, readOnly: true }),
    }
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, "/api/overlay": overlayRoute },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, storage: ${JSON.stringify(storage)} }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    return { app, top, bottom }
  }
  const overlayExpected = {
    before: { seeded: "bottom", keys: ["lower", "seed"] },
    after: ["seed"],
    readOnly: 'storage "fixed" is read-only',
  }

  test("overlay, null and read-only fs mounts run on the bun output", async () => {
    const { app, top, bottom } = await overlayApp("bun")
    const mod = await import(join(app.root, ".output/server/index.mjs"))
    const body = await (await mod.default.fetch(new Request("http://localhost/api/overlay"))).json()
    expect(body).toEqual(overlayExpected)
    expect(await createStorage(fsDriver({ base: top })).getItem("seed")).toBe("top")
    expect(await createStorage(fsDriver({ base: bottom })).getItem("lower")).toBe("bottom")
  })

  test("overlay and fs ignore patterns run on the node output", async () => {
    const { app } = await overlayApp("node")
    const served = await serveOutput(app.root, "node")
    try {
      expect(await (await fetch(`${served.origin}/api/overlay`)).json()).toEqual(overlayExpected)
    } finally {
      await served.stop()
    }
  }, 60_000)

  const s3Route = `import { useStorage } from "hamur/server";
export default async () => {
  const kv = useStorage("files");
  for (const key of ["user", "user:1", "user:2:x", "users:1", "a b+c:ç"]) await kv.setItem(key, { key, at: new Date(0) });
  await kv.setItem("gone", 1, { ttl: 0.001 });
  await new Promise((resolve) => setTimeout(resolve, 5));
  const result = { value: await kv.getItem("a b+c:ç"), has: await kv.hasItem("user:1"), gone: await kv.getItem("gone"), user: await kv.getKeys("user"), all: await kv.getKeys() };
  await kv.removeItem("user:1");
  await kv.clear("user");
  return { ...result, after: await kv.getKeys() };
};`
  const s3Expected = {
    value: { key: "a b+c:ç", at: "1970-01-01T00:00:00.000Z" },
    has: true,
    user: ["user", "user:1", "user:2:x"],
    all: ["a b+c:ç", "user", "user:1", "user:2:x", "users:1"],
    after: ["a b+c:ç", "users:1"],
  }
  const s3App = async (preset: string, base: string) => {
    const mount = mounts.s3({ bucket: "test", endpoint: s3.endpoint, accessKeyId: "k", secretAccessKey: "s", base })
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, "/api/s3": s3Route },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, storage: { files: ${JSON.stringify(mount)} } }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    return app
  }

  test("an s3 mount runs on the node output through the SigV4 client", async () => {
    const app = await s3App("node", "node-out/")
    const served = await serveOutput(app.root, "node")
    try {
      const response = await fetch(`${served.origin}/api/s3`)
      expect(await response.json()).toEqual(s3Expected)
    } finally {
      await served.stop()
    }
    expect(s3.objects.has("node-out/users:1")).toBe(true)
  }, 60_000)

  test("an s3 mount runs in the cloudflare entry without Bun", async () => {
    const app = await s3App("cloudflare", "cf-out/")
    await app.write(
      "run.mjs",
      `const worker = (await import("./.output/server/index.mjs")).default;
const response = await worker.fetch(new Request("http://x/api/s3"), {}, { waitUntil() {} });
process.stdout.write(JSON.stringify({ bun: typeof Bun !== "undefined", status: response.status, body: await response.json() }));`,
    )
    const child = Bun.spawn(["node", join(app.root, "run.mjs")], { cwd: app.root, stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, err }).toEqual({ code: 0, err: "" })
    expect(JSON.parse(out)).toEqual({ bun: false, status: 200, body: s3Expected })
    expect(s3.objects.has("cf-out/users:1")).toBe(true)
  }, 60_000)

  const secretRoute = `import { useStorage } from "hamur/server";
export default async () => {
  await useStorage("files").setItem("secret", { n: 1 });
  await useStorage("sealed").setItem("secret", { n: 2 });
  return { files: await useStorage("files").getItem("secret"), sealed: await useStorage("sealed").getItem("secret") };
};`
  const secretApp = async (preset: string, base: string) => {
    const files = mounts.s3({
      bucket: "test",
      endpoint: s3.endpoint,
      accessKeyId: "k",
      secretAccessKey: envRef("S3_SECRET"),
      base,
    })
    const sealed = mounts.s3({
      bucket: "test",
      endpoint: s3.endpoint,
      accessKeyId: "k",
      secretAccessKey: envRef("S3_SECRET"),
      base: `${base}sealed/`,
      encrypt: envRef("STORAGE_KEY"),
    })
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "/api/secret": secretRoute,
        "app/env.ts": `import { defineEnv } from "hamur";
export default defineEnv({ S3_SECRET: { default: "" }, STORAGE_KEY: { default: "[]", schema: (raw) => JSON.parse(raw) } });
`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, storage: ${JSON.stringify({ files, sealed })} }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    return app
  }
  const secretEnv = { S3_SECRET: "s", STORAGE_KEY: JSON.stringify(["n".repeat(32), "o".repeat(32)]) }
  const secretExpected = { files: { n: 1 }, sealed: { n: 2 } }

  test("an env name app/env.ts does not declare fails the build, naming the mount and the option; { runtimeConfig } fails as removed", async () => {
    const cases: Array<[string, string]> = [
      [
        `storage: ${JSON.stringify({ cache: mounts.http({ base: "http://x/_s", headers: { authorization: envRef("STORAGE_TOKEN") } }) })}`,
        'storage.cache.options.headers.authorization reads env "STORAGE_TOKEN", which app/env.ts does not declare',
      ],
      [
        `devStorage: ${JSON.stringify({ sessions: mounts.memory({ encrypt: envRef("STORAGE_KEY") }) })}`,
        'devStorage.sessions.options.encrypt reads env "STORAGE_KEY", which app/env.ts does not declare',
      ],
      [
        `storage: ${JSON.stringify({ cache: { ...mounts.redis(), options: { url: { runtimeConfig: "redisUrl" } } } })}`,
        'storage.cache.options.url: { runtimeConfig } was removed; write env("NAME")',
      ],
    ]
    for (const [config, message] of cases) {
      const app = await createApp(
        { "app/pages/index.ts": `export default () => "home";` },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", ${config} }));`,
      )
      apps.push(app)
      await expect(createContext({ rootDir: app.root }).then(build)).rejects.toThrow(message)
    }
  }, 60_000)

  test('an s3 secretAccessKey and an encrypt key list from env("NAME") resolve on the node output', async () => {
    const app = await secretApp("node", "node-secret/")
    const served = await serveOutput(app.root, "node", secretEnv)
    try {
      const response = await fetch(`${served.origin}/api/secret`)
      expect(await response.json()).toEqual(secretExpected)
    } finally {
      await served.stop()
    }
    expect(new TextDecoder().decode(s3.objects.get("node-secret/sealed/secret"))).not.toContain('"n":2')
  }, 60_000)

  test('an s3 secretAccessKey and an encrypt key list from env("NAME") resolve when the worker loads on cloudflare', async () => {
    const app = await secretApp("cloudflare", "cf-secret/")
    await app.write(
      "run.mjs",
      `const worker = (await import("./.output/server/index.mjs")).default;
const response = await worker.fetch(new Request("http://x/api/secret"), {}, { waitUntil() {} });
process.stdout.write(JSON.stringify({ status: response.status, body: await response.json() }));`,
    )
    const child = Bun.spawn(["node", join(app.root, "run.mjs")], {
      cwd: app.root,
      env: { ...process.env, ...secretEnv },
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, err }).toEqual({ code: 0, err: "" })
    expect(JSON.parse(out)).toEqual({ status: 200, body: secretExpected })
    expect(new TextDecoder().decode(s3.objects.get("cf-secret/sealed/secret"))).not.toContain('"n":2')
  }, 60_000)

  const redisRoute = `import { useStorage } from "hamur/server";
export default async () => {
  const kv = useStorage("cache");
  await kv.setItems([{ key: "a", value: { n: 1 } }, { key: "b:c", value: "two" }]);
  await kv.setItemRaw("raw", new Uint8Array([0, 255, 13, 10]));
  await kv.setItem("gone", 1, { ttl: 0.001 });
  await new Promise((resolve) => setTimeout(resolve, 5));
  const hits = await Promise.all(Array.from({ length: 20 }, () => kv.increment("hits", 1, { ttl: 60 })));
  const result = {
    items: await kv.getItems(["a", "b:c", "none"]),
    raw: [...(await kv.getItemRaw("raw"))],
    has: await kv.hasItem("a"),
    gone: (await kv.getItem("gone")) ?? null,
    hits: Math.max(...hits),
    expires: (await kv.getMeta("hits")).expires > Date.now(),
    keys: await kv.getKeys("b"),
  };
  await kv.clear();
  return { ...result, after: await kv.getKeys() };
};`
  const redisExpected = {
    items: [{ key: "a", value: { n: 1 } }, { key: "b:c", value: "two" }, { key: "none" }],
    raw: [0, 255, 13, 10],
    has: true,
    gone: null,
    hits: 20,
    expires: true,
    keys: ["b:c"],
    after: [],
  }
  const redisApp = async (preset: string, url: string | undefined, base: string) => {
    const mount = mounts.redis({ url, base })
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, "/api/redis": redisRoute },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, storage: { cache: ${JSON.stringify(mount)} } }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    return app
  }

  for (const [label, url] of [
    ["the RESP fake", redis.url],
    ["HAMUR_TEST_REDIS_URL", realRedis],
  ] as const) {
    test.skipIf(!url)(
      `a redis mount runs on the node output over node:net against ${label}`,
      async () => {
        const app = await redisApp("node", url!, `hamur-test:${run}:node:`)
        const served = await serveOutput(app.root, "node")
        try {
          const response = await fetch(`${served.origin}/api/redis`)
          expect(await response.json()).toEqual(redisExpected)
        } finally {
          await served.stop()
        }
      },
      60_000,
    )
  }

  test("a redis mount without url runs in the cloudflare entry without Bun, with REDIS_URL from the Workers env, over a cloudflare:sockets stream pair", async () => {
    const app = await redisApp("cloudflare", undefined, "cf-out:")
    await app.write(
      "run.mjs",
      `import { registerHooks } from "node:module";
import { connect as netConnect } from "node:net";
const sockets = [];
globalThis.__connect = (address, options) => {
  sockets.push(options);
  const socket = netConnect({ host: address.hostname, port: address.port });
  return {
    opened: new Promise((resolve, reject) => socket.once("connect", resolve).once("error", reject)),
    readable: new ReadableStream({ start(controller) { socket.on("data", (chunk) => controller.enqueue(new Uint8Array(chunk))); socket.on("close", () => controller.close()); } }),
    writable: new WritableStream({ write: (chunk) => new Promise((resolve, reject) => socket.write(chunk, (error) => (error ? reject(error) : resolve()))) }),
    close: async () => void socket.destroy(),
  };
};
globalThis.__env = { REDIS_URL: ${JSON.stringify(redis.url)} };
const modules = {
  "cloudflare:sockets": "data:text/javascript,export const connect = (...args) => globalThis.__connect(...args);",
  "cloudflare:workers": "data:text/javascript,export const env = globalThis.__env;",
};
registerHooks({ resolve: (specifier, context, next) => (modules[specifier] ? { url: modules[specifier], shortCircuit: true } : next(specifier, context)) });
const worker = (await import("./.output/server/index.mjs")).default;
const response = await worker.fetch(new Request("http://x/api/redis"), {}, { waitUntil() {} });
const body = await response.json();
process.stdout.write(JSON.stringify({ bun: typeof Bun !== "undefined", status: response.status, body, sockets }), () => process.exit(0));`,
    )
    const child = Bun.spawn(["node", join(app.root, "run.mjs")], {
      cwd: app.root,
      env: { PATH: process.env.PATH },
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, err }).toEqual({ code: 0, err: "" })
    expect(JSON.parse(out)).toEqual({
      bun: false,
      status: 200,
      body: redisExpected,
      sockets: [{ secureTransport: "off", allowHalfOpen: false }],
    })
  }, 60_000)

  const driverModule = `import { writeFileSync } from "node:fs";
import { implementStorageDriver } from "hamur/server";

const entries = new Map();
export default implementStorageDriver((options) => ({
  async getItem(key) { return entries.get(key); },
  async setItem(key, value) { entries.set(key, value); },
  async hasItem(key) { return entries.has(key); },
  async removeItem(key) { entries.delete(key); },
  async getKeys(prefix) { return [...entries.keys()].filter((key) => !prefix || key === prefix || key.startsWith(prefix + ":")).map((key) => options.label + key); },
  async clear() { entries.clear(); },
  dispose() { writeFileSync(options.marker, "disposed"); },
}));
`
  const pluginDriver = `import { definePlugin, mountStorage } from "hamur/server";
export default definePlugin((server) => {
  server.hooks.hook("close", () => {
    throw new Error("a close hook failed");
  });
  const entries = new Map();
  mountStorage("x", {
    async getItem(key) { return entries.get(key); },
    async setItem(key, value) { entries.set(key, value); },
    async hasItem(key) { return entries.has(key); },
    async removeItem(key) { entries.delete(key); },
    async getKeys() { return [...entries.keys()].map((key) => "plugin:" + key); },
    async clear() { entries.clear(); },
  });
});
`

  for (const runtime of ["bun", "node"] as const) {
    const servesMounts = async (): Promise<string> => {
      const marker = join(await tempDir(), "marker")
      const app = await createApp(
        {
          "app/pages/index.ts": `export default () => "home";`,
          "server/drivers/mine.ts": driverModule,
          "plugin x": pluginDriver,
          "/api/custom": `import { useStorage } from "hamur/server";
export default async () => {
  await useStorage("mine").setItem("a", 1);
  await useStorage("x").setItem("b", 2);
  return { mine: [await useStorage("mine").getItem("a"), await useStorage("mine").getKeys()], x: [await useStorage("x").getItem("b"), await useStorage("x").getKeys()] };
};`,
        },
        `import { defineStorageDriver } from "hamur/storage";\nconst mine = defineStorageDriver({ driver: "./server/drivers/mine.ts", presets: ["bun", "node"] });\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(runtime === "bun" ? "bun" : "node")}, storage: { mine: mine({ label: "mine:", marker: ${JSON.stringify(marker)} }) } }));`,
      )
      apps.push(app)
      await build(await createContext({ rootDir: app.root }))
      const served = await serveOutput(app.root, runtime)
      try {
        expect(await (await fetch(`${served.origin}/api/custom`)).json()).toEqual({
          mine: [1, ["mine:a"]],
          x: [2, ["plugin:b"]],
        })
      } finally {
        await served.stop()
      }
      return marker
    }

    test(`a path driver from the config and a driver a plugin mounts serve useStorage on ${runtime}`, async () => {
      await servesMounts()
    }, 60_000)

    test.skipIf(process.platform === "win32")(
      `the drain disposes the mounted drivers on ${runtime} though a close hook throws (skipped on Windows: SIGTERM ends a process with no handler run)`,
      async () => {
        expect(await Bun.file(await servesMounts()).text()).toBe("disposed")
      },
      60_000,
    )
  }

  const conditionalPackage = async (app: FakeApp) => {
    await app.write(
      "node_modules/hamur-test-driver/package.json",
      JSON.stringify({
        name: "hamur-test-driver",
        type: "module",
        exports: { ".": { workerd: "./workerd.js", bun: "./bun.js", node: "./node.js", default: "./default.js" } },
      }),
    )
    for (const condition of ["workerd", "bun", "node", "default"]) {
      await app.write(
        `node_modules/hamur-test-driver/${condition}.js`,
        `const entries = new Map();
export default () => ({
  async getItem(key) { return entries.get(key) ?? new TextEncoder().encode(JSON.stringify("${condition}-entry")); },
  async setItem(key, value) { entries.set(key, value); },
  async hasItem(key) { return entries.has(key); },
  async removeItem(key) { entries.delete(key); },
  async getKeys() { return [...entries.keys()]; },
  async clear() { entries.clear(); },
});
`,
      )
    }
  }
  const bundled = async (root: string) => {
    const dir = join(root, ".output/server")
    const files = (await readdir(dir, { recursive: true })).filter((file) => /\.m?js$/.test(file))
    const text = (await Promise.all(files.map((file) => Bun.file(join(dir, file)).text()))).join("\n")
    return ["workerd", "bun", "node", "default"].filter((condition) => text.includes(`${condition}-entry`))
  }

  for (const [preset, condition] of [
    ["bun", "bun"],
    ["node", "node"],
    ["cloudflare", "workerd"],
  ] as const) {
    test(`a package driver is bundled with the ${preset} preset's conditions, and a path driver builds where its presets list`, async () => {
      const app = await createApp(
        {
          "app/pages/index.ts": `export default () => "home";`,
          "server/drivers/mine.ts": driverModule,
          "/api/pkg": `import { useStorage } from "hamur/server";
export default async () => ({ value: await useStorage("pkg").getItem("any") });`,
        },
        `import { defineStorageDriver } from "hamur/storage";\nconst everywhere = ["bun", "node", "cloudflare"];\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, storage: { pkg: defineStorageDriver({ driver: "hamur-test-driver", presets: everywhere })({}), mine: defineStorageDriver({ driver: "./server/drivers/mine.ts", presets: everywhere })({ label: "", marker: "" }) } }));`,
      )
      apps.push(app)
      await conditionalPackage(app)
      await build(await createContext({ rootDir: app.root }))
      expect(await bundled(app.root)).toEqual([condition])
      if (preset === "cloudflare") return
      const served = await serveOutput(app.root, preset)
      try {
        expect(await (await fetch(`${served.origin}/api/pkg`)).json()).toEqual({ value: `${condition}-entry` })
      } finally {
        await served.stop()
      }
    }, 60_000)
  }

  test("a path or package driver whose default export is not a factory fails at start naming the mount and the driver", async () => {
    for (const [driver, file, source] of [
      ["./server/drivers/object.ts", "server/drivers/object.ts", `export default { getItem() {} };`],
      ["./server/drivers/named.ts", "server/drivers/named.ts", `export const driver = () => ({});`],
      ["hamur-test-object-driver", "node_modules/hamur-test-object-driver/index.js", `export const nothing = 1;`],
    ] as const) {
      const app = await createApp(
        { "app/pages/index.ts": `export default () => "home";`, [file]: source },
        `import { defineStorageDriver } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", storage: { y: defineStorageDriver({ driver: ${JSON.stringify(driver)}, presets: ["bun"] })({}) } }));`,
      )
      apps.push(app)
      if (!driver.startsWith("."))
        await app.write(
          "node_modules/hamur-test-object-driver/package.json",
          JSON.stringify({ name: "hamur-test-object-driver", type: "module", exports: "./index.js" }),
        )
      await build(await createContext({ rootDir: app.root }))
      const child = Bun.spawn(["bun", join(app.root, ".output/server/index.mjs")], {
        cwd: app.root,
        env: { ...process.env, PORT: "0" },
        stdout: "pipe",
        stderr: "pipe",
      })
      const [err, code] = await Promise.all([new Response(child.stderr).text(), child.exited])
      expect(code).not.toBe(0)
      expect(err).toContain(
        `TypeError: Storage mount "y": the driver ${JSON.stringify(driver)} has no default export that is a factory (options) => StorageDriver`,
      )
    }
  }, 60_000)

  test("a path or package driver that does not resolve fails the build naming the mount and the driver", async () => {
    for (const driver of ["./x.ts", "nope"]) {
      const app = await createApp(
        { "app/pages/index.ts": `export default () => "home";` },
        `import { defineStorageDriver } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", storage: { y: defineStorageDriver({ driver: ${JSON.stringify(driver)}, presets: ["bun"] })({}) } }));`,
      )
      apps.push(app)
      const hamur = await createContext({ rootDir: app.root })
      await expect(build(hamur)).rejects.toThrow(
        `HAMUR_E1390 Cannot find storage driver ${JSON.stringify(driver)} for mount "y"`,
      )
    }
  })
})

describe("the default data mount", () => {
  test("a default mount in memory warns once per process, however often it is used or unmounted", async () => {
    defaultStorage("data", () => inMemoryDefault("data", "vercel"))
    await useStorage("data").setItem("a", 1)
    expect(await useStorage("data").getItem("a")).toBe(1)
    await unmountStorage("data")
    expect(await useStorage("data").getItem("a")).toBeUndefined()
    await unmountStorage("data")
    expect(warnings()).toEqual([
      diagnostic("HAMUR_W2033", 'storage "data" is in memory on vercel; configure storage.data'),
    ])
  })
})

describe("prefixStorage clear goes through the driver", () => {
  test("an fs mount with noClear keeps the items below the prefix", async () => {
    const parent = createStorage(fsDriver({ base: await tempDir(), noClear: true } as never))
    const view = prefixStorage(parent, "u")
    await view.setItem("1", 1)
    await view.clear()
    await view.clear("a")
    expect(await view.getItem("1")).toBe(1)
  })

  test("an overlay hides the items of its lower layer and keeps the item named like the prefix", async () => {
    const bottom = await tempDir()
    await createStorage(fsDriver({ base: bottom })).setItem("u:2", 2)
    const parent = createStorage(
      overlayDriver({ layers: [{ driver: "memory" }, { driver: "fs", base: bottom }] }, layerFactories),
    )
    await parent.setItem("u", "self")
    await parent.setItem("u:3", 3)
    const view = prefixStorage(parent, "u")
    expect((await view.getKeys()).sort()).toEqual(["2", "3"])
    await view.clear()
    expect(await view.getKeys()).toEqual([])
    expect(await parent.getItem("u")).toBe("self")
  })

  test("the item named like the prefix keeps its ttl and metadata", async () => {
    const parent = createStorage(memoryDriver())
    await parent.setItem("u", "self", { ttl: 60 })
    await parent.setMeta("u", { tag: "x" })
    await parent.setItem("u:1", 1)
    await prefixStorage(parent, "u").clear()
    expect(await parent.getItem("u")).toBe("self")
    const meta = await parent.getMeta("u")
    expect(meta.tag).toBe("x")
    expect(meta.expires).toBeGreaterThan(Date.now())
    expect(await parent.getItem("u:1")).toBeUndefined()
  })
})

test("memory keeps its own copy of a Buffer, on the way in and out", async () => {
  const driver = memoryDriver()
  const given = Buffer.from("abc")
  await driver.setItem("k", given)
  given.fill("x")
  const read = (await driver.getItem("k"))!
  expect(new TextDecoder().decode(read)).toBe("abc")
  read.fill(0)
  expect(new TextDecoder().decode((await driver.getItem("k"))!)).toBe("abc")
})
