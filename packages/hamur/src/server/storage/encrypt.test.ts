import { afterAll, afterEach, beforeEach, expect, type Mock, spyOn, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createConsoleSink, createLogger } from "../../log/index.ts"
import { readEnv, setEnvValues } from "../../runtime/env.ts"
import { setServerLogger } from "../event.ts"
import { fsDriver } from "./drivers/fs.ts"
import { githubDriver } from "./drivers/github.ts"
import { memoryDriver } from "./drivers/memory.ts"
import { restoreSnapshot, snapshot } from "./snapshot.ts"
import { mountConfigured, unmountStorage, useStorage, withMountDriver, type StorageDriver } from "./index.ts"
import { diagnostic, DiagnosticError } from "../../shared/diagnostics/index.ts"

const OLD = "o".repeat(32)
const NEW = "n".repeat(32)
const SECRET = "the plaintext secret"

const dirs: string[] = []
const names: string[] = []
let warn: Mock<typeof console.warn>
beforeEach(() => {
  setServerLogger(createLogger({ sink: createConsoleSink("json") }))
  warn = spyOn(console, "warn").mockImplementation(() => {})
})
afterEach(async () => {
  warn.mockRestore()
  setEnvValues({})
  await Promise.all(names.splice(0).map(unmountStorage))
})
afterAll(async () => {
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
})
const warnings = () => warn.mock.calls.map((call) => (JSON.parse(String(call[0])) as { msg: string }).msg)

const config = (values: Record<string, unknown>) => setEnvValues(values)

function mount(
  name: string,
  driver: StorageDriver,
  options: Record<string, unknown> = { encrypt: { "~env": "STORAGE_KEY" } },
) {
  names.push(name)
  return mountConfigured(name, options, () => driver)
}

const contains = (bytes: Uint8Array, text: string) => Buffer.from(bytes).includes(Buffer.from(text))

test("values, raw values and batches are sealed on memory; keys and metadata stay plain", async () => {
  config({ STORAGE_KEY: NEW })
  const driver = memoryDriver()
  const kv = mount("sealed", driver)
  await kv.setItem("user:1", { secret: SECRET }, { ttl: 60 })
  await kv.setItemRaw("raw", new TextEncoder().encode(SECRET))
  await kv.setItems([{ key: "batch", value: SECRET }])
  await kv.setMeta("user:1", { label: "plain" })
  expect(await kv.getItem("user:1")).toEqual({ secret: SECRET })
  expect(new TextDecoder().decode(await kv.getItemRaw("raw"))).toBe(SECRET)
  expect(await kv.getItems(["batch", "none"])).toEqual([
    { key: "batch", value: SECRET },
    { key: "none", value: undefined },
  ])
  expect((await driver.getKeys("")).sort()).toEqual(["batch", "raw", "user:1", "user:1$"])
  for (const key of ["user:1", "raw", "batch"]) expect(contains((await driver.getItem(key))!, SECRET)).toBe(false)
  expect(contains((await driver.getItem("user:1$"))!, "plain")).toBe(true)
  const meta = await kv.getMeta("user:1")
  expect(meta).toMatchObject({
    label: "plain",
    size: new TextEncoder().encode(JSON.stringify({ secret: SECRET })).length,
  })
  expect(meta.expires).toBeGreaterThan(Date.now())
  expect(await kv.getKeys("user")).toEqual(["user:1"])
  expect(warnings()).toEqual([])
})

test("the files of an encrypted fs mount do not hold the plaintext", async () => {
  config({ STORAGE_KEY: [NEW] })
  const base = await mkdtemp(join(tmpdir(), "hamur-encrypt-"))
  dirs.push(base)
  const kv = mount("files", fsDriver({ base }))
  await kv.setItem("a:b", { secret: SECRET })
  await kv.setItemRaw("raw", new TextEncoder().encode(SECRET))
  const files = await readdir(base, { recursive: true })
  const bytes = await Promise.all(
    files.filter((file) => file.endsWith(".data")).map((file) => readFile(join(base, file))),
  )
  expect(bytes).toHaveLength(2)
  for (const file of bytes) expect(file.includes(SECRET)).toBe(false)
  expect(await kv.getItem("a:b")).toEqual({ secret: SECRET })
})

test('values written with ["old"] read after a change to ["new", "old"], and new writes seal with "new"', async () => {
  const driver = memoryDriver()
  config({ STORAGE_KEY: [OLD] })
  await mount("rotate", driver).setItem("a", SECRET)
  await unmountStorage("rotate")
  config({ STORAGE_KEY: [NEW, OLD] })
  const kv = mount("rotate", driver)
  expect(await kv.getItem("a")).toBe(SECRET)
  await kv.setItem("b", SECRET)
  await unmountStorage("rotate")
  config({ STORAGE_KEY: [NEW] })
  const renewed = mount("rotate", driver)
  expect(await renewed.getItem("b")).toBe(SECRET)
  expect(await renewed.getItem("a")).toBeUndefined()
  expect(warnings()).toEqual([
    'storage "rotate": the value of "a" does not open with env "STORAGE_KEY"; it reads as undefined',
  ])
})

test("a tampered value, a plain value and a value moved to another key read as undefined and warn once", async () => {
  config({ STORAGE_KEY: NEW })
  const driver = memoryDriver()
  const kv = mount("tamper", driver)
  await kv.setItem("a", SECRET)
  const sealed = (await driver.getItem("a"))!
  const flipped = sealed.slice()
  flipped[flipped.length - 1]! ^= 1
  await driver.setItem("a", flipped)
  await driver.setItem("moved", sealed)
  await driver.setItem("plain", new TextEncoder().encode(JSON.stringify(SECRET)))
  expect(await kv.getItem("a")).toBeUndefined()
  expect(await kv.getItem("moved")).toBeUndefined()
  expect(await kv.getItem("plain")).toBeUndefined()
  expect(await kv.getItems(["a", "plain"])).toEqual([
    { key: "a", value: undefined },
    { key: "plain", value: undefined },
  ])
  expect(warnings()).toEqual([
    'storage "tamper": the value of "a" does not open with env "STORAGE_KEY"; it reads as undefined',
  ])
})

test("a missing, short or overlong key fails at the mount's first use, not at mount", async () => {
  const kv = mount("keys", memoryDriver())
  const message = 'HAMUR_E2255 storage "keys" encrypt needs env "STORAGE_KEY" (at least 32 characters)'
  config({})
  await expect(kv.getItem("a")).rejects.toThrow(message)
  config({ STORAGE_KEY: "short" })
  await expect(kv.setItem("a", 1)).rejects.toThrow(message)
  config({ STORAGE_KEY: [NEW, "short"] })
  await expect(kv.getKeys()).rejects.toThrow(message)
  config({ STORAGE_KEY: [] })
  await expect(kv.hasItem("a")).rejects.toThrow(message)
  config({ STORAGE_KEY: Array.from({ length: 9 }, () => NEW) })
  await expect(kv.getItem("a")).rejects.toThrow(
    'HAMUR_E2254 storage "keys" encrypt takes at most 8 keys in env "STORAGE_KEY" (got 9)',
  )
  config({ STORAGE_KEY: NEW })
  await kv.setItem("a", 1)
  expect(await kv.getItem("a")).toBe(1)
})

test('encrypt that is not env("NAME") and a driver that reads files are refused at first use', async () => {
  config({ STORAGE_KEY: NEW })
  const literal = mount("literal", memoryDriver(), { encrypt: NEW })
  await expect(literal.getItem("a")).rejects.toThrow(
    'HAMUR_E2253 storage "literal" encrypt must be env("NAME"); a key in the config file ends up in the repository',
  )
  const files = mount("docs", githubDriver({ repo: "a/b" }))
  await expect(files.getItem("a")).rejects.toThrow(
    'HAMUR_E2257 storage "docs" cannot encrypt the github driver: it reads files it did not write',
  )
})

test("increment on an encrypted mount reads, adds and seals under the per-key lock and warns that it is not atomic", async () => {
  config({ STORAGE_KEY: NEW })
  const driver = memoryDriver()
  const kv = mount("count", driver)
  const results = await Promise.all(Array.from({ length: 50 }, () => kv.increment("hits", 1, { ttl: 60 })))
  expect(Math.max(...results)).toBe(50)
  expect(await kv.getItem("hits")).toBe(50)
  expect(contains((await driver.getItem("hits"))!, "50")).toBe(false)
  expect((await kv.getMeta("hits")).expires).toBeGreaterThan(Date.now())
  expect(warnings()).toEqual([diagnostic("HAMUR_W2032", "increment on memory is not atomic across instances")])
})

test("the storage handler's driver is the one below the seal, so it serves ciphertext", async () => {
  config({ STORAGE_KEY: NEW })
  const kv = mount("served", memoryDriver())
  await kv.setItem("a", SECRET)
  const served = await withMountDriver("served", (driver) => driver.getItem("a"))
  expect(contains(served!, SECRET)).toBe(false)
  expect(await useStorage("served").getItem("a")).toBe(SECRET)
})

test('env("NAME") options resolve at first use, nested ones too, and a name with no value names the option', async () => {
  const seen: unknown[] = []
  names.push("secrets")
  const kv = mountConfigured(
    "secrets",
    { base: "x", token: { "~env": "TOKEN" }, headers: { authorization: { "~env": "AUTH" } } },
    (options) => {
      seen.push(options)
      return memoryDriver()
    },
  )
  expect(seen).toEqual([])
  config({ AUTH: "Bearer t" })
  await expect(kv.getItem("a")).rejects.toThrow(
    'HAMUR_E2250 storage "secrets" option token reads env "TOKEN", which is not set',
  )
  config({ TOKEN: "t" })
  await expect(kv.getItem("a")).rejects.toThrow(
    'HAMUR_E2250 storage "secrets" option headers.authorization reads env "AUTH", which is not set',
  )
  config({ TOKEN: "t", AUTH: "Bearer t" })
  await kv.setItem("a", 1)
  await kv.getItem("a")
  expect(seen).toEqual([{ base: "x", token: "t", headers: { authorization: "Bearer t" } }])
})

test("a value copied to another mount under the same key and env name does not open", async () => {
  config({ STORAGE_KEY: NEW })
  const sessionsDriver = memoryDriver()
  const profilesDriver = memoryDriver()
  await mount("sessions", sessionsDriver).setItem("user:1", { role: "admin" })
  const profiles = mount("profiles", profilesDriver)
  await profilesDriver.setItem("user:1", (await sessionsDriver.getItem("user:1"))!)
  expect(await profiles.getItem("user:1")).toBeUndefined()
  expect(await useStorage("sessions").getItem("user:1")).toEqual({ role: "admin" })
})

test("encrypt on an overlay layer is refused at first use and its key never reaches a driver", async () => {
  config({ STORAGE_KEY: NEW })
  const seen: unknown[] = []
  names.push("layered")
  const options = {
    layers: [
      { driver: "memory" },
      { driver: "overlay", layers: [{ driver: "memory", encrypt: { "~env": "STORAGE_KEY" } }] },
    ],
  }
  const kv = mountConfigured("layered", options, (resolved) => {
    seen.push(resolved)
    return memoryDriver()
  })
  await expect(kv.setItem("a", SECRET)).rejects.toThrow(
    'HAMUR_E2256 storage "layered" layer 2.1: encrypt goes on the mount, not on a layer',
  )
  expect(seen).toEqual([])
})

test("an env value without a schema is taken as the text it was given", async () => {
  const digits = "1".repeat(40)
  setEnvValues({
    ...readEnv({}, ["REDIS_PASSWORD", "FLAG", "STORAGE_KEY"], {
      REDIS_PASSWORD: "12345678",
      FLAG: "true",
      STORAGE_KEY: digits,
    }),
  })
  const seen: unknown[] = []
  names.push("typed")
  const kv = mountConfigured(
    "typed",
    {
      password: { "~env": "REDIS_PASSWORD" },
      flag: { "~env": "FLAG" },
      encrypt: { "~env": "STORAGE_KEY" },
    },
    (options) => {
      seen.push(options)
      return memoryDriver()
    },
  )
  await kv.setItem("a", SECRET)
  expect(await kv.getItem("a")).toBe(SECRET)
  expect(seen).toEqual([{ password: "12345678", flag: "true" }])
})

test("an option takes the entry's validated value, an empty default and a schema's number included", async () => {
  setEnvValues(
    readEnv(
      { REDIS_PASSWORD: { default: "" }, REDIS_PORT: { schema: (raw: string | undefined) => Number(raw) } },
      ["REDIS_PASSWORD", "REDIS_PORT"],
      { REDIS_PORT: "6380" },
    ),
  )
  const seen: unknown[] = []
  names.push("redis")
  const kv = mountConfigured(
    "redis",
    { password: { "~env": "REDIS_PASSWORD" }, port: { "~env": "REDIS_PORT" } },
    (options) => {
      seen.push(options)
      return memoryDriver()
    },
  )
  await kv.setItem("a", 1)
  expect(seen).toEqual([{ password: "", port: 6380 }])
})

test("watch registered on a deferred mount before its first call hears the writes once it opens", async () => {
  let made = 0
  names.push("early")
  const kv = mountConfigured("early", { encrypt: { "~env": "STORAGE_KEY" } }, () => {
    made++
    return memoryDriver()
  })
  const events: string[] = []
  const unwatch = kv.watch((event, key) => events.push(`${event} ${key}`))
  expect(made).toBe(0)
  config({ STORAGE_KEY: NEW })
  await kv.setItem("a", 1)
  await kv.removeItem("a")
  unwatch()
  await kv.setItem("b", 2)
  expect(made).toBe(1)
  expect(events).toEqual(["update a", "remove a"])
})

test("watch on an encrypted fs mount reports item keys for its own writes and for files another driver wrote", async () => {
  config({ STORAGE_KEY: NEW })
  const base = await mkdtemp(join(tmpdir(), "hamur-encrypt-watch-"))
  dirs.push(base)
  const kv = mount("watched", fsDriver({ base }))
  const events: string[] = []
  const unwatch = kv.watch((event, key) => events.push(`${event} ${key}`))
  await kv.setItem("user:1", { secret: SECRET })
  await kv.setMeta("user:1", { label: "x" })
  await kv.clear("user")
  names.push("writer")
  await mountConfigured("writer", { encrypt: { "~env": "STORAGE_KEY" } }, () => fsDriver({ base })).setItem(
    "user:2",
    SECRET,
  )
  const deadline = Date.now() + 3000
  while (!events.includes("update user:2") && Date.now() < deadline) await Bun.sleep(20)
  unwatch()
  expect(events.slice(0, 3)).toEqual(["update user:1", "update user:1", "remove user:1"])
  expect(events).toContain("update user:2")
  for (const event of events) expect(event).toMatch(/^(update|remove) user:[12]$/)
})

test("snapshot of an encrypted mount gives plain values and restoreSnapshot seals them again", async () => {
  config({ STORAGE_KEY: NEW })
  const from = mount("snap-from", memoryDriver())
  await from.setItem("a", { secret: SECRET })
  await from.setItemRaw("raw", new Uint8Array([0xff, 0xfe, 0x00]))
  const data = await snapshot(from)
  expect(data.a).toEqual({ secret: SECRET })
  expect([...new Uint8Array(data.raw as ArrayBuffer)]).toEqual([0xff, 0xfe, 0x00])
  const driver = memoryDriver()
  const to = mount("snap-to", driver)
  await restoreSnapshot(to, data)
  expect(await to.getItem("a")).toEqual({ secret: SECRET })
  expect([...(await to.getItemRaw("raw"))!]).toEqual([0xff, 0xfe, 0x00])
  expect(contains((await driver.getItem("a"))!, SECRET)).toBe(false)
  expect([...(await driver.getItem("raw"))!]).not.toEqual([0xff, 0xfe, 0x00])
  expect(warnings()).toEqual([])
})

test("a mount never used opens no driver and disposes none", async () => {
  let made = 0
  names.push("unused")
  mountConfigured("unused", { encrypt: { "~env": "STORAGE_KEY" } }, () => {
    made++
    return memoryDriver()
  })
  await unmountStorage("unused")
  expect(made).toBe(0)
})
