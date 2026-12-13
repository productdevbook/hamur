import { DiagnosticError } from "../../shared/diagnostics/index.ts"
import { afterAll, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { serveStorageHandler } from "../../../../../tests/utils/storage-handler.ts"
import { fakeGithub } from "../../../../../tests/utils/fake-github.ts"
import { fakePlanetscale } from "../../../../../tests/utils/fake-planetscale.ts"
import { createError, foreignStatus } from "../../app/error.ts"
import { stringify } from "../../shared/serialize.ts"
import { entriesSource, mountAssets } from "./drivers/assets.ts"
import { fsDriver } from "./drivers/fs.ts"
import { githubDriver } from "./drivers/github.ts"
import { httpDriver } from "./drivers/http.ts"
import { memoryDriver } from "./drivers/memory.ts"
import { type LayerFactories, overlayDriver } from "./drivers/overlay.ts"
import { planetscaleDriver } from "./drivers/planetscale.ts"
import { createStorageHandler, type StorageAccess, type StorageHandlerOptions } from "./handler.ts"
import { prefixStorage } from "./prefix.ts"
import { createStorage, mountStorage, type StorageDriver, unmountStorage, useStorage } from "./index.ts"

const asked: StorageAccess[] = []
let refusal: unknown
const served = serveStorageHandler("remote", {
  authorize(event, access) {
    asked.push(access)
    if (refusal !== undefined) throw refusal
    if (event.request.headers.get("authorization") !== "Bearer t") throw new Error("no token")
  },
})
const auth = { authorization: "Bearer t" }
const item = (key: string, type: "read" | "write", meta = false): StorageAccess => ({ key, type, prefix: false, meta })
const prefixed = (key: string, type: "read" | "write"): StorageAccess => ({ key, type, prefix: true, meta: false })
const call = (path: string, init: RequestInit = {}) =>
  fetch(`${served.url}${path}`, { ...init, headers: { ...auth, ...init.headers } })

const others: Array<{ stop: () => void; mount: string }> = []
let serials = 0
function serveMount(driver: StorageDriver, authorize: StorageHandlerOptions["authorize"] = () => {}) {
  const mount = `m${++serials}`
  mountStorage(mount, driver)
  const server = serveStorageHandler(mount, { authorize })
  others.push({ ...server, mount })
  return { ...server, mount }
}
const dirs: string[] = []

afterAll(async () => {
  served.stop()
  await unmountStorage("remote")
  for (const { stop, mount } of others) {
    stop()
    await unmountStorage(mount)
  }
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
  setSystemTime()
})

beforeEach(async () => {
  asked.length = 0
  refusal = undefined
  setSystemTime()
  await useStorage("remote").clear()
})

describe("createStorageHandler routes", () => {
  test("PUT stores the bytes with their expiry and answers 204", async () => {
    const response = await call("/a/b", {
      method: "PUT",
      body: new Uint8Array([0, 255, 10]),
      headers: { "x-hamur-expires": "4102444800000" },
    })
    expect(response.status).toBe(204)
    expect(await useStorage("remote").getItemRaw("a:b")).toEqual(new Uint8Array([0, 255, 10]))
    expect((await useStorage("remote").getMeta("a:b")).expires).toBe(4102444800000)
    expect(asked).toEqual([item("a:b", "write")])
  })

  test("GET answers the bytes as application/octet-stream with x-hamur-expires, and 404 for a missing key", async () => {
    await useStorage("remote").setItemRaw("a:b", new Uint8Array([1, 2, 3]), { ttl: 60 })
    const response = await call("/a/b")
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/octet-stream")
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(Number(response.headers.get("x-hamur-expires"))).toBeGreaterThan(Date.now())
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect((await call("/missing")).status).toBe(404)
    expect(asked).toEqual([item("a:b", "read"), item("missing", "read")])
  })

  test("HEAD answers 200 with the size or 404, without a body", async () => {
    await useStorage("remote").setItemRaw("a", new Uint8Array([1, 2, 3, 4]))
    const found = await call("/a", { method: "HEAD" })
    expect(found.status).toBe(200)
    expect(found.headers.get("content-length")).toBe("4")
    expect(found.headers.get("x-hamur-expires")).toBeNull()
    expect(await found.text()).toBe("")
    expect((await call("/b", { method: "HEAD" })).status).toBe(404)
  })

  test("DELETE removes the key and answers 204", async () => {
    await useStorage("remote").setItem("a", 1)
    const response = await call("/a", { method: "DELETE" })
    expect(response.status).toBe(204)
    expect(await useStorage("remote").hasItem("a")).toBe(false)
    expect(asked).toEqual([item("a", "write")])
  })

  test("GET of a key ending in / lists exactly below it, and the bare route lists the whole mount", async () => {
    for (const key of ["user", "user:1", "user:2:x", "users:1"]) await useStorage("remote").setItem(key, 1)
    const below = await call("/user/")
    expect(below.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(((await below.json()) as string[]).sort()).toEqual(["user:1", "user:2:x"])
    expect(((await (await call("")).json()) as string[]).sort()).toEqual(["user", "user:1", "user:2:x", "users:1"])
    expect(((await (await call("/")).json()) as string[]).length).toBe(4)
    expect(asked).toEqual([prefixed("user", "read"), prefixed("", "read"), prefixed("", "read")])
  })

  test("DELETE of a key ending in / clears exactly below it, as clearBelow does, and keeps the item named like the prefix", async () => {
    for (const key of ["user", "user:1", "user:2:x", "users:1"]) await useStorage("remote").setItem(key, 1)
    await useStorage("remote").setMeta("user", { tag: "kept" })
    expect((await call("/user/", { method: "DELETE" })).status).toBe(204)
    expect((await useStorage("remote").getKeys()).sort()).toEqual(["user", "users:1"])
    expect(await useStorage("remote").getMeta("user")).toMatchObject({ tag: "kept" })
    expect(asked).toEqual([prefixed("user", "write")])
  })

  test("the http driver keeps Storage.clear and getKeys at or below the prefix, and clearBelow exactly below it", async () => {
    const kv = createStorage(httpDriver({ base: served.url, headers: auth }))
    for (const key of ["user", "user:1", "users:1"]) await kv.setItem(key, 1)
    expect((await kv.getKeys("user")).sort()).toEqual(["user", "user:1"])
    await prefixStorage(kv, "user").clear()
    expect((await kv.getKeys()).sort()).toEqual(["user", "users:1"])
    await kv.setItem("user:2", 1)
    await kv.clear("user")
    expect(await kv.getKeys()).toEqual(["users:1"])
  })

  test("another method answers 405 with Allow, before authorize runs", async () => {
    const item = await call("/a", { method: "POST", body: "x" })
    expect(item.status).toBe(405)
    expect(item.headers.get("allow")).toBe("GET, HEAD, PUT, DELETE")
    const prefix = await call("/a/", { method: "PUT", body: "x" })
    expect(prefix.status).toBe(405)
    expect(prefix.headers.get("allow")).toBe("GET, HEAD, DELETE")
    expect((await call("/a", { method: "PATCH" })).status).toBe(405)
    expect(asked).toEqual([])
  })

  test("authorize throwing answers 401, and a HamurError answers its own status", async () => {
    const anonymous = await fetch(`${served.url}/a`)
    expect(anonymous.status).toBe(401)
    expect(await anonymous.text()).not.toContain("no token")
    refusal = createError({ status: 403, message: "Writers only" })
    const forbidden = await call("/a", { method: "PUT", body: "x" })
    expect(forbidden.status).toBe(403)
    expect(((await forbidden.json()) as { message: string }).message).toBe("Writers only")
    expect(await useStorage("remote").hasItem("a")).toBe(false)
  })

  test("a key with .. is refused by normalizeKey with 400", async () => {
    for (const path of ["/a%2F..%2Fb", "/..%2Fetc", "/a%00b"]) {
      const response = await call(path)
      expect(response.status).toBe(400)
      expect(((await response.json()) as { message: string }).message).toStartWith("Invalid storage key ")
    }
    expect(asked).toEqual([])
  })

  test("a PUT with an x-hamur-expires that is not a time in ms answers 400", async () => {
    const response = await call("/a", { method: "PUT", body: "x", headers: { "x-hamur-expires": "soon" } })
    expect(response.status).toBe(400)
    expect(((await response.json()) as { message: string }).message).toBe(
      'x-hamur-expires must be a time in ms since the epoch (got "soon")',
    )
    expect(await useStorage("remote").hasItem("a")).toBe(false)
  })

  test("authorize is required", () => {
    expect(() => createStorageHandler("x", {} as never)).toThrow(
      new DiagnosticError("HAMUR_E2260", "createStorageHandler needs authorize"),
    )
    expect(() => createStorageHandler("x", undefined as never)).toThrow(
      new DiagnosticError("HAMUR_E2260", "createStorageHandler needs authorize"),
    )
  })
})

describe("http driver", () => {
  const remote = () => createStorage(httpDriver({ base: served.url, headers: auth }))

  test("raw bytes and the expiry survive the round trip", async () => {
    const kv = remote()
    const bytes = new Uint8Array(256).map((_, i) => i)
    setSystemTime(new Date(1_000_000))
    await kv.setItemRaw("bin:file", bytes, { ttl: 60 })
    expect(await kv.getItemRaw("bin:file")).toEqual(bytes)
    expect(await useStorage("remote").getItemRaw("bin:file")).toEqual(bytes)
    expect(await kv.getMeta("bin:file")).toEqual({ size: 256, expires: 1_060_000 })
    expect((await useStorage("remote").getMeta("bin:file")).expires).toBe(1_060_000)
    setSystemTime(new Date(1_060_000))
    expect(await kv.getItemRaw("bin:file")).toBeUndefined()
  })

  test("a refused request throws with its upstreamStatus, and the headers are not in the message", async () => {
    const kv = createStorage(httpDriver({ base: served.url, headers: { authorization: "Bearer wrong" } }))
    const error = await kv.getItem("a").catch((thrown: Error) => thrown)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('http storage: GET "a" failed with 401 Unauthorized')
    expect((error as Error & { upstreamStatus: number }).upstreamStatus).toBe(401)
  })

  test("base must be an absolute URL", () => {
    expect(() => httpDriver({} as never)).toThrow(
      new DiagnosticError(
        "HAMUR_E2200",
        "The http storage driver needs base, the absolute URL of a createStorageHandler route (got undefined)",
      ),
    )
    expect(() => httpDriver({ base: "/_storage" })).toThrow(
      new DiagnosticError(
        "HAMUR_E2200",
        'The http storage driver needs base, the absolute URL of a createStorageHandler route (got "/_storage")',
      ),
    )
  })
})

describe("createStorageHandler access", () => {
  test("an item grant does not allow listing or clearing below it", async () => {
    const asks: StorageAccess[] = []
    const { url, mount } = serveMount(memoryDriver(), (_, access) => {
      asks.push(access)
      if (access.prefix || access.key !== "user") throw createError({ status: 403 })
    })
    await useStorage(mount).setItem("user", 1)
    await useStorage(mount).setItem("user:secret", 2)
    expect((await fetch(`${url}/user`)).status).toBe(200)
    expect((await fetch(`${url}/user/`)).status).toBe(403)
    expect((await fetch(`${url}/`, { method: "DELETE" })).status).toBe(403)
    expect((await fetch(`${url}/user/`, { method: "DELETE" })).status).toBe(403)
    expect((await useStorage(mount).getKeys()).sort()).toEqual(["user", "user:secret"])
    expect(asks).toEqual([
      item("user", "read"),
      prefixed("user", "read"),
      prefixed("", "write"),
      prefixed("user", "write"),
    ])
  })

  test("authorize returning false answers 403; undefined and true allow, any other value refuses", async () => {
    let answer: unknown = false
    const { url, mount } = serveMount(memoryDriver(), () => answer)
    expect((await fetch(`${url}/a`, { method: "PUT", body: "x" })).status).toBe(403)
    answer = "yes"
    expect((await fetch(`${url}/a`, { method: "PUT", body: "x" })).status).toBe(403)
    expect(await useStorage(mount).hasItem("a")).toBe(false)
    answer = true
    expect((await fetch(`${url}/a`, { method: "PUT", body: "x" })).status).toBe(204)
    answer = undefined
    expect((await fetch(`${url}/a`)).status).toBe(200)
  })

  test("metadata and tombstone keys are authorized as their item with meta: true; any other $ key answers 400", async () => {
    const asks: StorageAccess[] = []
    const { url } = serveMount(memoryDriver(), (_, access) => void asks.push(access))
    for (const key of ["a$", "b/c$$", "d$$$"])
      expect(
        (
          await fetch(`${url}/${key.replaceAll("$", "%24")}`, {
            method: "PUT",
            body: key === "a$" ? stringify({ fields: {} }, "a$") : "x",
          })
        ).status,
      ).toBe(204)
    expect(asks).toEqual([item("a", "write", true), item("b:c", "write", true), item("d", "write", true)])
    const messages: Record<string, string> = {
      "/a%24%24%24%24": 'Invalid storage key "a$$$$": only <key>$, <key>$$ and <key>$$$ may end in "$"',
      "/%24": 'Invalid storage key "$": only <key>$, <key>$$ and <key>$$$ may end in "$"',
      "/a/%24%24": 'Invalid storage key "a/$$": only <key>$, <key>$$ and <key>$$$ may end in "$"',
      "/a%24/": 'Invalid storage prefix "a$": a prefix must not end in "$"',
      "/%3A": "A storage key must not be empty",
      [`/${"k".repeat(1025)}`]: "A storage key must be at most 1024 bytes (got 1025)",
    }
    asks.length = 0
    for (const [path, message] of Object.entries(messages)) {
      const clears = path.endsWith("/")
      const response = await fetch(`${url}${path}`, {
        method: clears ? "DELETE" : "PUT",
        body: clears ? undefined : "x",
      })
      expect(response.status).toBe(400)
      expect(((await response.json()) as { message: string }).message).toBe(message)
    }
    expect(asks).toEqual([])
  })

  test("a metadata PUT whose body is not a { fields, expires? } record answers 400 and leaves the item usable", async () => {
    const { url, mount } = serveMount(memoryDriver())
    await useStorage(mount).setItem("secret", 1)
    const message = 'Invalid metadata for "secret": the body must be a serialized { fields, expires? } record'
    for (const body of [
      "garbage",
      stringify([], "x"),
      stringify({ fields: [] }, "x"),
      stringify({ fields: {}, expires: 1.5 }, "x"),
      stringify({ fields: {}, other: 1 }, "x"),
    ]) {
      const response = await fetch(`${url}/secret%24`, { method: "PUT", body })
      expect(response.status).toBe(400)
      expect(((await response.json()) as { message: string }).message).toBe(message)
    }
    expect(
      (
        await fetch(`${url}/secret%24`, {
          method: "PUT",
          body: stringify({ fields: { owner: "ada" }, expires: 4102444800000 }, "x"),
        })
      ).status,
    ).toBe(204)
    expect(await useStorage(mount).getMeta("secret")).toMatchObject({ owner: "ada" })
    await useStorage(mount).setItem("secret", 2)
    expect(await useStorage(mount).getItem("secret")).toBe(2)
  })

  test("a slow upload is read before the request counts as in flight, so it does not hold unmountStorage", async () => {
    let disposed = false
    const { url, mount } = serveMount({ ...memoryDriver(), dispose: () => void (disposed = true) })
    let send!: () => void
    const gate = new Promise<void>((resolve) => (send = resolve))
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(new Uint8Array([1]))
        await gate
        controller.enqueue(new Uint8Array([2]))
        controller.close()
      },
    })
    const put = fetch(`${url}/a`, { method: "PUT", body })
    await Bun.sleep(20)
    await unmountStorage(mount)
    expect(disposed).toBe(true)
    send()
    expect((await put).status).toBe(204)
  })

  test("a read-only mount answers 403 with its message", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-storage-handler-"))
    dirs.push(dir)
    const { url } = serveMount(fsDriver({ base: dir, readOnly: true }, "ro"))
    const response = await fetch(`${url}/a`, { method: "PUT", body: "x" })
    expect(response.status).toBe(403)
    expect(((await response.json()) as { message: string }).message).toBe('storage "ro" is read-only')
    expect((await fetch(`${url}/`, { method: "DELETE" })).status).toBe(403)
  })

  test("a request in flight holds the driver: unmounting waits for it before dispose", async () => {
    const events: string[] = []
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const inner = memoryDriver()
    const slow: StorageDriver = {
      ...inner,
      async setItem(key, value, expires) {
        events.push("write started")
        await gate
        await inner.setItem(key, value, expires)
        events.push("write done")
      },
      dispose: () => void events.push("disposed"),
    }
    const { url, mount } = serveMount(slow)
    const put = fetch(`${url}/a`, { method: "PUT", body: "x" })
    while (!events.length) await Bun.sleep(1)
    const unmounted = unmountStorage(mount)
    await Bun.sleep(5)
    expect(events).toEqual(["write started"])
    release()
    expect((await put).status).toBe(204)
    await unmounted
    expect(events).toEqual(["write started", "write done", "disposed"])
  })
})

describe("createStorageHandler over drivers of every shape", () => {
  test("HEAD gives the real size when the driver's getMeta has none", async () => {
    const inner = memoryDriver()
    const { url } = serveMount({ ...inner, getMeta: async (key) => ((await inner.getMeta!(key)) ? {} : undefined) })
    const kv = createStorage(httpDriver({ base: url }))
    await kv.setItemRaw("a", new Uint8Array(7))
    const head = await fetch(`${url}/a`, { method: "HEAD" })
    expect(head.headers.get("content-length")).toBe("7")
    expect((await kv.getMeta("a")).size).toBe(7)
  })

  test("a driver without getMeta keeps the ttl in <key>$, so the remote sees it and increment keeps it", async () => {
    const { getMeta: _, increment: __, ...plain } = memoryDriver()
    const { url, mount } = serveMount(plain)
    const kv = createStorage(httpDriver({ base: url }))
    setSystemTime(new Date(1_000_000))
    await kv.setItem("count", 1, { ttl: 60 })
    expect((await kv.getMeta("count")).expires).toBe(1_060_000)
    expect((await useStorage(mount).getMeta("count")).expires).toBe(1_060_000)
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    await kv.increment("count")
    warn.mockRestore()
    expect((await kv.getMeta("count")).expires).toBe(1_060_000)
    await kv.setMeta("count", { owner: "ada" })
    await kv.removeMeta("count")
    expect((await useStorage(mount).getMeta("count")).expires).toBe(1_060_000)
    setSystemTime(new Date(1_060_000))
    expect(await kv.getItem("count")).toBeUndefined()
    setSystemTime()
  })

  test("a remote mount on an overlay behaves as the overlay does locally", async () => {
    const factories: LayerFactories = { memory: () => memoryDriver() }
    const { url, mount } = serveMount(
      overlayDriver({ layers: [{ driver: "memory" }, { driver: "memory" }] }, factories),
    )
    const kv = createStorage(httpDriver({ base: url }))
    const local = useStorage(mount)
    await kv.setItem("a", 1)
    await kv.setMeta("a", { tag: "x" })
    await kv.setItem("b:c", 2, { ttl: 60 })
    expect(await local.getItem("a")).toBe(1)
    expect(await local.getMeta("a")).toMatchObject({ tag: "x" })
    await kv.removeItem("a")
    expect(await local.hasItem("a")).toBe(false)
    expect(await kv.getKeys()).toEqual(await local.getKeys())
    expect(await kv.getKeys()).toEqual(["b:c"])
    await kv.clear("b")
    expect(await local.getKeys()).toEqual([])
  })

  test("an overlay whose first layer is http writes its tombstones there, authorized as the item", async () => {
    const asks: StorageAccess[] = []
    const { url, mount } = serveMount(memoryDriver(), (_, access) => void asks.push(access))
    const lower = memoryDriver()
    const factories: LayerFactories = { http: (options) => httpDriver(options as never), lower: () => lower }
    const kv = createStorage(overlayDriver({ layers: [{ driver: "http", base: url }, { driver: "lower" }] }, factories))
    await createStorage(lower).setItem("a", "below")
    await createStorage(lower).setMeta("a", { tag: "below" })
    expect(await kv.getItem("a")).toBe("below")
    asks.length = 0
    await kv.removeItem("a")
    expect(await kv.getItem("a")).toBeUndefined()
    expect(await kv.getMeta("a")).toEqual({})
    expect(await kv.getKeys()).toEqual([])
    expect((await useStorage(mount).getKeys()).length).toBe(0)
    expect(
      asks.filter((access) => access.type === "write").every((access) => access.key === "a" && !access.prefix),
    ).toBe(true)
    expect(asks.some((access) => access.meta)).toBe(true)
  })
})

describe("http driver failures", () => {
  test("a 404 on PUT or DELETE is an error, so a wrong base never reads as an empty store", async () => {
    const kv = createStorage(httpDriver({ base: served.url.replace("/_storage", "/_nope"), headers: auth }))
    await expect(kv.setItem("k", 1)).rejects.toThrow('http storage: PUT "k" failed with 404 Not Found')
    await expect(kv.removeItem("k")).rejects.toThrow('http storage: DELETE "k" failed with 404 Not Found')
  })

  test("the remote status never becomes the app's answer status", async () => {
    const error = await createStorage(httpDriver({ base: served.url }))
      .getItem("a")
      .catch((thrown: Error) => thrown)
    expect((error as Error & { upstreamStatus: number }).upstreamStatus).toBe(401)
    expect(foreignStatus(error)).toBeUndefined()
  })

  test("a redirect is not followed, so the headers and body never reach another origin", async () => {
    let reached = 0
    const target = Bun.serve({ port: 0, fetch: () => (reached++, new Response(null, { status: 204 })) })
    const redirecting = Bun.serve({
      port: 0,
      fetch: () => new Response(null, { status: 307, headers: { location: `http://127.0.0.1:${target.port}/x` } }),
    })
    try {
      const kv = createStorage(
        httpDriver({ base: `http://localhost:${redirecting.port}/_storage`, headers: { "x-api-key": "secret" } }),
      )
      await expect(kv.setItem("k", 1)).rejects.toThrow('http storage: PUT "k" failed with 307 Temporary Redirect')
      expect(reached).toBe(0)
    } finally {
      redirecting.stop(true)
      target.stop(true)
    }
  })
})

describe("createStorageHandler over files and SQL mounts", () => {
  test("a github mount serves its file bytes, sizes and listing, and a write answers 403", async () => {
    const github = fakeGithub()
    try {
      github.set("acme/site", "main", "content/a.md", "# hi")
      github.set("acme/site", "main", "content/data/x.json", '{"n":1}')
      const { url } = serveMount(githubDriver({ repo: "acme/site", dir: "content" }, { api: github.url }))
      const kv = createStorage(httpDriver({ base: url }))
      expect(new TextDecoder().decode(await kv.getItemRaw("a.md"))).toBe("# hi")
      expect(new TextDecoder().decode(await kv.getItemRaw("data:x.json"))).toBe('{"n":1}')
      expect((await kv.getMeta("a.md")).size).toBe(4)
      expect((await kv.getKeys()).sort()).toEqual(["a.md", "data:x.json"])
      const put = await fetch(`${url}/a.md`, { method: "PUT", body: "x" })
      expect(put.status).toBe(403)
      expect(((await put.json()) as { message: string }).message).toBe("github driver is read-only")
    } finally {
      github.stop()
    }
  })

  test("a server assets mount is served through its driver, read-only", async () => {
    const name = `assets:t${++serials}`
    mountAssets(name, entriesSource({ "logo.svg": async () => new TextEncoder().encode("<svg/>") }))
    const server = serveStorageHandler(name, { authorize: () => {} })
    others.push({ ...server, mount: name })
    const kv = createStorage(httpDriver({ base: server.url }))
    expect(new TextDecoder().decode(await kv.getItemRaw("logo.svg"))).toBe("<svg/>")
    expect(await kv.getKeys()).toEqual(["logo.svg"])
    const put = await fetch(`${server.url}/logo.svg`, { method: "PUT", body: "x" })
    expect(put.status).toBe(403)
    expect(((await put.json()) as { message: string }).message).toBe(`${name} is read-only`)
  })

  test("a planetscale mount behaves over http as it does locally", async () => {
    const planetscale = fakePlanetscale()
    try {
      const { url, mount } = serveMount(planetscaleDriver({ url: planetscale.endpoint, table: "t_http" }))
      const kv = createStorage(httpDriver({ base: url }))
      setSystemTime(new Date(1_000_000))
      await kv.setItemRaw("bin", new Uint8Array([0, 255, 10]), { ttl: 60 })
      await kv.setItem("user", { name: "Ada" })
      await kv.setItem("user:1", 1)
      await kv.setMeta("user", { tag: "x" })
      expect(await kv.getItemRaw("bin")).toEqual(new Uint8Array([0, 255, 10]))
      expect((await kv.getMeta("bin")).expires).toBe(1_060_000)
      expect(await useStorage(mount).getItem("user")).toEqual({ name: "Ada" })
      expect((await kv.getKeys("user")).sort()).toEqual(["user", "user:1"])
      await prefixStorage(kv, "user").clear()
      expect(await kv.getMeta("user")).toMatchObject({ tag: "x" })
      expect((await kv.getKeys()).sort()).toEqual(["bin", "user"])
      setSystemTime(new Date(1_060_000))
      expect(await kv.getItemRaw("bin")).toBeUndefined()
      setSystemTime()
      await kv.clear()
      expect(await useStorage(mount).getKeys()).toEqual([])
    } finally {
      setSystemTime()
      planetscale.stop()
    }
  })
})
