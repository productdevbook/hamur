import { DiagnosticError, diagnostic } from "../shared/diagnostic-link.ts"
import { afterEach, beforeEach, describe, expect, jest, setSystemTime, spyOn, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { deferred, type DeferredRequest } from "../shared/request-input.ts"
import { createError, isHamurError } from "../app/error.ts"
import {
  answeredByCache,
  answerTags,
  bypassCache,
  cacheFork,
  cachedHandler,
  cacheLife,
  calledNoStore,
  createCache,
  cacheTag,
  defineCachedFunction,
  isCacheFork,
  keepUnstored,
  leaveCache,
  noStore,
  revalidatePath,
  revalidateTag,
  setCacheConfig,
  setCdnPurge,
  setPageRouteResolver,
  sha256,
  type CacheFill,
  type CachedHandlerOptions,
  type CacheSeed,
  type CdnPurge,
} from "./cache.ts"
import { sharedRequestContext, useEvent, withEvent, type RequestStore } from "./context.ts"
import { getCookie, getSignedCookie, setCookie } from "./cookie.ts"
import { flushSessions, useSession } from "./session.ts"
import { isDraftRequest, skipsCaches } from "./draft.ts"
import { createEvent, eventInternals, eventSettings, requestEvent, type HamurEvent } from "./event.ts"
import { eventHandler, runHandler, type EventHandler } from "./handler.ts"
import { getRequestIP, getRequestURL } from "./utils.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { nullDriver } from "./storage/drivers/null.ts"
import { mountStorage, unmountStorage, useStorage } from "./storage/index.ts"
import { linkRequest } from "./telemetry/request-id.ts"
import { fakeWorkerd } from "../../../../tests/utils/workerd-requests.ts"
import { createLogger } from "../log/index.ts"
import { markPrerender } from "../shared/prerender.ts"

afterEach(() => setSystemTime())

let mounts = 0
function freshBase(): string {
  const base = `cache-test-${++mounts}`
  mountStorage(base, memoryDriver())
  return base
}

const T0 = new Date("2026-01-01T00:00:00Z")
const at = (seconds: number) => setSystemTime(new Date(T0.getTime() + seconds * 1000))

function event(path = "/x", init?: RequestInit & { waits?: Promise<unknown>[] }): HamurEvent {
  const waits = init?.waits
  return createEvent(new Request(`http://localhost${path}`, init), {
    waitUntil: waits ? (p) => void waits.push(p) : undefined,
  })
}

describe("defineCachedFunction", () => {
  test("caches by arguments until maxAge, then recomputes without swr", async () => {
    at(0)
    let calls = 0
    const fn = defineCachedFunction(async (a: number, b: string) => ({ n: ++calls, a, b }), {
      maxAge: 10,
      swr: false,
      base: freshBase(),
    })
    expect(await fn(1, "x")).toEqual({ n: 1, a: 1, b: "x" })
    expect(await fn(1, "x")).toEqual({ n: 1, a: 1, b: "x" })
    expect(await fn(2, "x")).toEqual({ n: 2, a: 2, b: "x" })
    at(9.999)
    expect((await fn(1, "x")).n).toBe(1)
    at(10)
    expect((await fn(1, "x")).n).toBe(3)
  })

  test("swr returns the stale value at once and refreshes through event.waitUntil", async () => {
    at(0)
    let calls = 0
    const fn = defineCachedFunction(async (_event: HamurEvent) => ++calls, {
      maxAge: 5,
      base: freshBase(),
      getKey: () => "k",
    })
    const waits: Promise<unknown>[] = []
    expect(await fn(event("/", { waits }))).toBe(1)
    at(6)
    expect(await fn(event("/", { waits }))).toBe(1)
    expect(waits).toHaveLength(1)
    await Promise.all(waits)
    expect(calls).toBe(2)
    expect(await fn(event("/", { waits }))).toBe(2)
  })

  test("staleMaxAge bounds how long a stale value is served", async () => {
    at(0)
    let calls = 0
    const fn = defineCachedFunction(async () => ++calls, { maxAge: 5, staleMaxAge: 5, base: freshBase() })
    expect(await fn()).toBe(1)
    at(9)
    expect(await fn()).toBe(1)
    await Bun.sleep(0)
    at(25)
    expect(await fn()).toBe(3)
  })

  test("concurrent misses for one key share one call", async () => {
    let calls = 0
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const fn = defineCachedFunction(
      async (id: number) => {
        calls++
        await gate
        return id * 2
      },
      { maxAge: 60, base: freshBase() },
    )
    const results = Promise.all([fn(1), fn(1), fn(1), fn(2)])
    await Bun.sleep(1)
    release()
    expect(await results).toEqual([2, 2, 2, 4])
    expect(calls).toBe(2)
  })

  test("a thrown error is not cached and reaches every waiter", async () => {
    let calls = 0
    const fn = defineCachedFunction(
      async () => {
        calls++
        await Bun.sleep(5)
        if (calls === 1) throw new Error("boom")
        return "ok"
      },
      { maxAge: 60, base: freshBase() },
    )
    const [a, b] = await Promise.allSettled([fn(), fn()])
    expect(a.status).toBe("rejected")
    expect(b.status).toBe("rejected")
    expect(await fn()).toBe("ok")
    expect(calls).toBe(2)
  })

  test("values go through the serializer and two functions do not share entries", async () => {
    const base = freshBase()
    const one = defineCachedFunction(async (id: number) => ({ id, at: new Date(0), tags: new Set(["a"]) }), {
      maxAge: 60,
      base,
    })
    const two = defineCachedFunction(async (id: number) => ({ other: id }), { maxAge: 60, base })
    await one(1)
    expect(await one(1)).toEqual({ id: 1, at: new Date(0), tags: new Set(["a"]) })
    expect(await two(1)).toEqual({ other: 1 })
    expect((await useStorage(base).getKeys("functions")).length).toBe(2)
  })

  test("a broken stored entry reads as a miss", async () => {
    const base = freshBase()
    let calls = 0
    const fn = defineCachedFunction(async () => ++calls, { maxAge: 60, base })
    await fn()
    const [key] = await useStorage(base).getKeys()
    await useStorage(base).setItem(key!, { mtime: "now" })
    expect(await fn()).toBe(2)
  })

  test("rejects a maxAge that is not a positive number", () => {
    expect(() => defineCachedFunction(async () => 1, { maxAge: 0 })).toThrow(DiagnosticError)
    expect(() => defineCachedFunction(async () => 1, { maxAge: Number.NaN })).toThrow(DiagnosticError)
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, staleMaxAge: -1 })).toThrow(DiagnosticError)
  })
})

describe("cachedHandler", () => {
  test("a fresh hit reads the variant and validators without making the visitor's Web Request", async () => {
    let calls = 0
    const handler = cachedHandler((e) => `${e.request.headers.get("x-lang")}:${++calls}`, {
      maxAge: 60,
      varies: ["x-lang"],
      base: freshBase(),
    })
    const get = async (lang: string, etag?: string) => {
      const headers = new Headers({ "x-lang": lang })
      if (etag) headers.set("if-none-match", etag)
      let made: Request | undefined
      const input: DeferredRequest = {
        [deferred]: true,
        url: "http://localhost/page",
        method: "GET",
        body: null,
        headers,
        signal: new AbortController().signal,
        current: () => made,
        materialize: () => (made ??= new Request(input.url, { headers })),
      }
      const response = await runHandler(handler, requestEvent(input, eventSettings({}), {}))
      expect(made).toBeUndefined()
      return response
    }
    const first = await get("en")
    expect(await first.text()).toBe("en:1")
    expect(await (await get("en")).text()).toBe("en:1")
    expect((await get("en", first.headers.get("etag")!)).status).toBe(304)
    expect(await (await get("fr")).text()).toBe("fr:2")
  })

  test("keeps the handler's data type and adds invalidate", async () => {
    const handler: EventHandler<{ id: string }> = cachedHandler(
      eventHandler(() => ({ id: "x" })),
      { maxAge: 1, base: freshBase() },
    )
    // @ts-expect-error
    const wrong: EventHandler<number> = cachedHandler(
      eventHandler(() => ({ id: "x" })),
      { maxAge: 1, base: freshBase() },
    )
    expect(await (await runHandler(handler, createEvent(new Request("http://x/a")))).json()).toEqual({ id: "x" })
    expect(typeof wrong.handler).toBe("function")
  })

  test("over a null mount the handler runs every time", async () => {
    let calls = 0
    const base = `cache-test-null-${++mounts}`
    mountStorage(base, nullDriver())
    const handler = cachedHandler(() => ({ n: ++calls }), { maxAge: 60, swr: false, base })
    expect(await (await runHandler(handler, event())).json()).toEqual({ n: 1 })
    expect(await (await runHandler(handler, event())).json()).toEqual({ n: 2 })
    expect(await (await runHandler(handler, event())).json()).toEqual({ n: 3 })
    expect(await useStorage(base).getKeys()).toEqual([])
  })

  for (const status of [204, 205]) {
    test(`a cached ${status} has a null body on both miss and hit`, async () => {
      let calls = 0
      const handler = cachedHandler(
        () => {
          calls++
          return new Response(null, { status })
        },
        { maxAge: 60, base: freshBase() },
      )
      for (let i = 0; i < 2; i++) {
        const response = await runHandler(handler, event())
        expect(response.status).toBe(status)
        expect(response.body).toBeNull()
      }
      expect(calls).toBe(1)
    })
  }

  test("caches status, headers and body of GET; other methods run every time", async () => {
    at(0)
    let calls = 0
    const handler = cachedHandler(
      (e) => {
        calls++
        e.response.status = 201
        e.response.headers.set("x-n", String(calls))
        return { n: calls }
      },
      { maxAge: 10, base: freshBase() },
    )
    const first = await runHandler(handler, event())
    expect(first.status).toBe(201)
    expect(first.headers.get("x-n")).toBe("1")
    expect(first.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await first.json()).toEqual({ n: 1 })
    const second = await runHandler(handler, event())
    expect(second.status).toBe(201)
    expect(second.headers.get("x-n")).toBe("1")
    expect(await second.json()).toEqual({ n: 1 })
    const head = await runHandler(handler, event("/x", { method: "HEAD" }))
    expect(head.status).toBe(201)
    expect(await head.text()).toBe("")
    await runHandler(handler, event("/x", { method: "POST" }))
    await runHandler(handler, event("/x", { method: "POST" }))
    expect(calls).toBe(4)
  })

  test("the key is path and query, plus the headers in varies", async () => {
    let calls = 0
    const handler = cachedHandler((e) => `${++calls} ${e.request.headers.get("accept-language")}`, {
      maxAge: 60,
      varies: ["Accept-Language"],
      base: freshBase(),
    })
    const text = async (path: string, lang?: string) =>
      (await runHandler(handler, event(path, lang ? { headers: { "accept-language": lang } } : undefined))).text()
    expect(await text("/a", "tr")).toBe("1 tr")
    expect(await text("/a", "tr")).toBe("1 tr")
    expect(await text("/a", "en")).toBe("2 en")
    expect(await text("/a?x=1", "tr")).toBe("3 tr")
    expect(await text("/b", "tr")).toBe("4 tr")
  })

  test("getKey replaces the default key", async () => {
    let calls = 0
    const handler = cachedHandler(() => String(++calls), { maxAge: 60, getKey: () => "one", base: freshBase() })
    expect(await (await runHandler(handler, event("/a"))).text()).toBe("1")
    expect(await (await runHandler(handler, event("/b"))).text()).toBe("1")
  })

  test("swr serves the stale response and refreshes it through waitUntil", async () => {
    at(0)
    let calls = 0
    const handler = cachedHandler(() => String(++calls), { maxAge: 1, base: freshBase() })
    const waits: Promise<unknown>[] = []
    expect(await (await runHandler(handler, event("/", { waits }))).text()).toBe("1")
    at(2)
    expect(await (await runHandler(handler, event("/", { waits }))).text()).toBe("1")
    await Promise.all(waits)
    expect(await (await runHandler(handler, event("/", { waits }))).text()).toBe("2")
  })

  test("a stale read that began while a refresh ran starts no second refresh when that refresh ends before it decides", async () => {
    const index = memoryDriver()
    let pause: { reached: () => void; go: Promise<void> } | undefined
    mountStorage("cache:tags", {
      getItem: async (key) => {
        const held = pause
        pause = undefined
        if (held) {
          held.reached()
          await held.go
        }
        return index.getItem(key)
      },
      setItem: (key, value, expires) => index.setItem(key, value, expires),
      hasItem: (key) => index.hasItem(key),
      removeItem: (key) => index.removeItem(key),
      getKeys: (prefix) => index.getKeys(prefix),
      clear: (prefix) => index.clear(prefix),
      increment: (key, by, expires) => index.increment!(key, by, expires),
    })
    try {
      at(0)
      let calls = 0
      let entered!: () => void
      const inRefresh = new Promise<void>((resolve) => (entered = resolve))
      let release!: () => void
      const released = new Promise<void>((resolve) => (release = resolve))
      const handler = cachedHandler(
        async () => {
          const call = ++calls
          if (call === 2) {
            entered()
            await released
          }
          return String(call)
        },
        { maxAge: 1, base: freshBase() },
      )
      expect(await (await runHandler(handler, event("/"))).text()).toBe("1")
      at(2)
      const first: Promise<unknown>[] = []
      expect(await (await runHandler(handler, event("/", { waits: first }))).text()).toBe("1")
      await inRefresh
      let reached!: () => void
      const paused = new Promise<void>((resolve) => (reached = resolve))
      let go!: () => void
      pause = { reached, go: new Promise<void>((resolve) => (go = resolve)) }
      const second: Promise<unknown>[] = []
      const late = runHandler(handler, event("/", { waits: second }))
      await paused
      release()
      await Promise.all(first)
      go()
      expect(await (await late).text()).toBe("1")
      await Promise.all(second)
      expect(calls).toBe(2)
      expect(await (await runHandler(handler, event("/"))).text()).toBe("2")
    } finally {
      await unmountStorage("cache:tags")
    }
  })

  test("concurrent misses share one call and each gets its own body", async () => {
    let calls = 0
    const handler = cachedHandler(
      async () => {
        calls++
        await Bun.sleep(5)
        return "shared"
      },
      { maxAge: 60, base: freshBase() },
    )
    const bodies = await Promise.all([1, 2, 3].map(async () => (await runHandler(handler, event())).text()))
    expect(bodies).toEqual(["shared", "shared", "shared"])
    expect(calls).toBe(1)
  })

  test("each caller receives the signed cookie written on its cache fork", async () => {
    const signed = "a".repeat(32)
    let calls = 0
    const handler = cachedHandler(
      (fork) => {
        setCookie(fork, "visit", String(++calls), { signed })
        return new Response("ok")
      },
      { maxAge: 60, base: freshBase() },
    )
    for (const visit of ["1", "2"]) {
      const response = await runHandler(handler, event())
      const cookie = response.headers.getSetCookie()[0]!.split(";")[0]!
      expect(await getSignedCookie(event("/", { headers: { cookie } }), "visit", signed)).toBe(visit)
    }
  })

  test("each cache miss persists the session before returning its cookie", async () => {
    const storage = freshBase()
    const options = { storage, password: "p".repeat(32), maxAge: 60 }
    let calls = 0
    const handler = cachedHandler(
      async (fork) => {
        const session = await useSession(fork, options)
        await session.update({ visit: ++calls })
        return session.id
      },
      { maxAge: 60, base: freshBase() },
    )
    for (const visit of [1, 2]) {
      const response = await runHandler(handler, event())
      expect(response.headers.has("set-cookie")).toBe(true)
      const keys = await useStorage(storage).getKeys()
      expect(keys).toHaveLength(visit)
      expect(keys).toContain(`__Host-hamur-session:${await response.text()}`)
    }
  })

  test("a read-only storage session can share an answer for the same cookie", async () => {
    const options = { storage: freshBase(), password: "p".repeat(32), maxAge: 60 }
    const issue = async (visit: number) => {
      const owner = event()
      await (await useSession(owner, options)).update({ visit })
      const [line] = await flushSessions(owner)
      return line![1].split(";")[0]!
    }
    const first = await issue(1)
    const second = await issue(2)
    let calls = 0
    const handler = cachedHandler(
      async (fork) => {
        const session = await useSession(fork, options)
        return `${session.data.visit}/${++calls}`
      },
      { maxAge: 60, base: freshBase(), varies: ["cookie"] },
    )
    for (const [cookie, value] of [
      [first, "1/1"],
      [first, "1/1"],
      [second, "2/2"],
    ] as const) {
      const response = await runHandler(handler, event("/", { headers: { cookie } }))
      expect(response.headers.has("set-cookie")).toBe(false)
      expect(await response.text()).toBe(value)
    }
  })

  test("errors, set-cookie and no-store responses are not cached or shared", async () => {
    let calls = 0
    const errors = cachedHandler(
      () => {
        calls++
        throw createError({ status: 404 })
      },
      { maxAge: 60, base: freshBase() },
    )
    await expect(runHandler(errors, event())).rejects.toMatchObject({ status: 404 })
    await expect(runHandler(errors, event())).rejects.toMatchObject({ status: 404 })
    expect(calls).toBe(2)

    let users = 0
    const cookie = cachedHandler(
      async (e) => {
        const user = ++users
        await Bun.sleep(5)
        e.response.headers.append("set-cookie", `user=${user}`)
        return String(user)
      },
      { maxAge: 60, base: freshBase() },
    )
    const responses = await Promise.all([runHandler(cookie, event()), runHandler(cookie, event())])
    expect(responses.map((r) => r.headers.get("set-cookie")).sort()).toEqual(["user=1", "user=2"])
    expect((await Promise.all(responses.map((r) => r.text()))).sort()).toEqual(["1", "2"])
    expect(await (await runHandler(cookie, event())).text()).toBe("3")

    let stores = 0
    const noStore = cachedHandler(
      (e) => {
        e.response.headers.set("cache-control", "no-store")
        return String(++stores)
      },
      { maxAge: 60, base: freshBase() },
    )
    await runHandler(noStore, event())
    expect(await (await runHandler(noStore, event())).text()).toBe("2")
  })

  test("headers set by middleware on the event stay out of the cached entry", async () => {
    const handler = cachedHandler(() => "body", { maxAge: 60, base: freshBase() })
    const first = event()
    first.response.headers.set("x-user", "ada")
    expect((await runHandler(handler, first)).headers.get("x-user")).toBe("ada")
    expect((await runHandler(handler, event())).headers.get("x-user")).toBeNull()
  })

  test("onRequest of the object form runs on every request", async () => {
    let checks = 0
    const handler = cachedHandler(
      eventHandler({
        onRequest: (e) => {
          checks++
          if (!e.request.headers.has("authorization")) throw createError({ status: 401 })
        },
        handler: () => "secret",
      }),
      { maxAge: 60, base: freshBase() },
    )
    expect(await (await runHandler(handler, event("/", { headers: { authorization: "x" } }))).text()).toBe("secret")
    await expect(runHandler(handler, event())).rejects.toMatchObject({ status: 401 })
    expect(checks).toBe(2)
  })
})

describe("Range requests", () => {
  test("a Range request reaches the handler and leaves the stored entry unchanged", async () => {
    at(0)
    const base = freshBase()
    let calls = 0
    const handler = cachedHandler(
      (e) => {
        calls++
        const range = e.request.headers.get("range")
        if (range) {
          e.response.status = 206
          e.response.headers.set("content-range", "bytes 0-9/26")
          return "abcdefghij"
        }
        return "abcdefghijklmnopqrstuvwxyz"
      },
      { maxAge: 60, base },
    )
    expect(await (await runHandler(handler, event("/file"))).text()).toBe("abcdefghijklmnopqrstuvwxyz")
    const [key] = await useStorage(base).getKeys()
    const stored = await useStorage(base).getItem(key!)
    calls = 0
    const spy = spyOn(useStorage(base), "setItem")
    const partial = await runHandler(handler, event("/file", { headers: { range: "bytes=0-9" } }))
    expect(calls).toBe(1)
    expect(partial.status).toBe(206)
    expect(partial.headers.get("content-range")).toBe("bytes 0-9/26")
    expect(await partial.text()).toBe("abcdefghij")
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
    expect(await useStorage(base).getKeys()).toEqual([key!])
    expect(await useStorage(base).getItem(key!)).toEqual(stored)
    expect(await (await runHandler(handler, event("/file"))).text()).toBe("abcdefghijklmnopqrstuvwxyz")
    expect(calls).toBe(1)
  })

  test("a Range request on an empty key stores nothing and does not join a running fill", async () => {
    const base = freshBase()
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    let calls = 0
    const handler = cachedHandler(
      async (e) => {
        calls++
        if (!e.request.headers.has("range")) await gate
        return e.request.headers.has("range") ? "part" : "whole"
      },
      { maxAge: 60, base },
    )
    const whole = runHandler(handler, event("/f"))
    while (calls === 0) await Bun.sleep(1)
    expect(await (await runHandler(handler, event("/f", { headers: { range: "bytes=0-1" } }))).text()).toBe("part")
    expect(calls).toBe(2)
    release()
    expect(await (await whole).text()).toBe("whole")
    expect(await useStorage(base).getKeys()).toHaveLength(1)
  })
})

describe("cache isolation", () => {
  const text = async (handler: ReturnType<typeof cachedHandler>, e: HamurEvent) => (await runHandler(handler, e)).text()

  test("the handler runs on a cache fork: no cookie, authorization or address unless varies names the header", async () => {
    const anon = cachedHandler((e) => getCookie(e, "user") ?? "anon", { maxAge: 60, base: freshBase() })
    expect(await text(anon, event("/", { headers: { cookie: "user=alice" } }))).toBe("anon")
    expect(await text(anon, event("/"))).toBe("anon")

    let calls = 0
    const keyed = cachedHandler((e) => `${++calls} ${getCookie(e, "user") ?? "anon"}`, {
      maxAge: 60,
      varies: ["cookie"],
      base: freshBase(),
    })
    expect(await text(keyed, event("/", { headers: { cookie: "user=alice" } }))).toBe("1 alice")
    expect(await text(keyed, event("/"))).toBe("2 anon")
    expect(await text(keyed, event("/", { headers: { cookie: "user=alice" } }))).toBe("1 alice")

    const auth = (varies?: string[]) =>
      cachedHandler((e) => e.request.headers.get("authorization") ?? "none", { maxAge: 60, varies, base: freshBase() })
    expect(await text(auth(), event("/", { headers: { authorization: "Bearer a" } }))).toBe("none")
    expect(await text(auth(["Authorization"]), event("/", { headers: { authorization: "Bearer a" } }))).toBe("Bearer a")

    let seen: unknown = "unset"
    let context: unknown
    const ip = cachedHandler(
      (e) => {
        seen = getRequestIP(e)
        context = e.context
        return "ok"
      },
      { maxAge: 60, base: freshBase() },
    )
    const real = createEvent(new Request("http://localhost/"), { address: "203.0.113.9" })
    real.context.user = "alice"
    await runHandler(ip, real)
    expect(seen).toBeUndefined()
    expect(context).toEqual({})
    expect(context).not.toBe(real.context)
  })

  test("one visitor's abort does not fail the shared production another visitor waits on", async () => {
    const handler = cachedHandler(
      async (e) => {
        await Bun.sleep(20)
        if (e.request.signal.aborted) throw new Error("aborted")
        return "ok"
      },
      { maxAge: 60, base: freshBase() },
    )
    const controller = new AbortController()
    const first = runHandler(handler, event("/", { signal: controller.signal })).catch(() => undefined)
    const second = runHandler(handler, event("/"))
    await Bun.sleep(5)
    controller.abort()
    expect(await (await second).text()).toBe("ok")
    await first
  })

  test("the default key starts with the host; x-forwarded-host counts only with trustProxy", async () => {
    const site = (base: string) => cachedHandler((e) => `site ${getRequestURL(e).host}`, { maxAge: 60, base })
    const at = (url: string, trustProxy: boolean, headers?: HeadersInit) =>
      createEvent(new Request(url, { headers }), { trustProxy })
    const hosts = site(freshBase())
    expect(await text(hosts, at("http://a.test/", false))).toBe("site a.test")
    expect(await text(hosts, at("http://b.test/", false))).toBe("site b.test")

    const trusted = freshBase()
    const proxied = site(trusted)
    expect(await text(proxied, at("http://in.test/", true, { "x-forwarded-host": "one.test" }))).toBe("site one.test")
    expect(await text(proxied, at("http://in.test/", true, { "x-forwarded-host": "two.test" }))).toBe("site two.test")
    expect(await useStorage(trusted).getKeys()).toHaveLength(2)

    const untrusted = freshBase()
    const plain = site(untrusted)
    expect(await text(plain, at("http://in.test/", false, { "x-forwarded-host": "one.test" }))).toBe("site in.test")
    expect(await text(plain, at("http://in.test/", false, { "x-forwarded-host": "two.test" }))).toBe("site in.test")
    expect(await useStorage(untrusted).getKeys()).toHaveLength(1)
  })

  test("a response whose own Vary names an unkeyed header, or is *, is not stored", async () => {
    const counting = (vary: string, varies?: string[]) => {
      let calls = 0
      return cachedHandler(
        (e) => {
          e.response.headers.set("vary", vary)
          return String(++calls)
        },
        { maxAge: 60, varies, base: freshBase() },
      )
    }
    const lang = (value: string) => event("/", { headers: { "accept-language": value } })
    const unkeyed = counting("Accept-Language")
    expect([await text(unkeyed, lang("tr")), await text(unkeyed, lang("en"))]).toEqual(["1", "2"])
    const star = counting("*")
    expect([await text(star, lang("tr")), await text(star, lang("tr"))]).toEqual(["1", "2"])
    const keyed = counting("Accept-Language", ["accept-language"])
    expect([await text(keyed, lang("tr")), await text(keyed, lang("tr")), await text(keyed, lang("en"))]).toEqual([
      "1",
      "1",
      "2",
    ])
  })

  test("a refresh that answers unstorable evicts the entry; a refresh that throws keeps it and logs", async () => {
    at(0)
    const base = freshBase()
    let calls = 0
    const handler = cachedHandler(
      (e) => {
        if (++calls === 1) return "post"
        e.response.status = 404
        return "gone"
      },
      { maxAge: 1, base },
    )
    const waits: Promise<unknown>[] = []
    expect((await runHandler(handler, event("/p", { waits }))).status).toBe(200)
    at(2)
    expect((await runHandler(handler, event("/p", { waits }))).status).toBe(200)
    await Promise.all(waits)
    expect(await useStorage(base).getKeys()).toEqual([])
    expect((await runHandler(handler, event("/p", { waits }))).status).toBe(404)

    at(0)
    let tries = 0
    const failing = cachedHandler(
      () => {
        if (++tries > 1) throw new Error("upstream down")
        return "post"
      },
      { maxAge: 1, base: freshBase() },
    )
    const errors = spyOn(console, "error").mockImplementation(() => {})
    try {
      await runHandler(failing, event("/q", { waits }))
      at(2)
      await runHandler(failing, event("/q", { waits }))
      await Promise.all(waits)
      expect(errors).toHaveBeenCalled()
      const stale = await runHandler(failing, event("/q", { waits }))
      expect([stale.status, await stale.text()]).toEqual([200, "post"])
    } finally {
      errors.mockRestore()
    }
  })

  test("an unstorable response is passed through live, never read with arrayBuffer", async () => {
    const reads = spyOn(Response.prototype, "arrayBuffer")
    try {
      const cookie = cachedHandler(() => new Response("x", { headers: { "set-cookie": "a=b" } }), {
        maxAge: 60,
        base: freshBase(),
      })
      const response = await runHandler(cookie, event())
      expect(reads).not.toHaveBeenCalled()
      expect(await response.text()).toBe("x")

      const stream = new ReadableStream({
        start: (controller) => controller.enqueue(new TextEncoder().encode("data: 1\n\n")),
      })
      const sse = cachedHandler(() => new Response(stream, { headers: { "content-type": "text/event-stream" } }), {
        maxAge: 60,
        base: freshBase(),
      })
      const live = await runHandler(sse, event())
      expect(reads).not.toHaveBeenCalled()
      const reader = live.body!.getReader()
      expect(new TextDecoder().decode((await reader.read()).value)).toBe("data: 1\n\n")
      await reader.cancel()
    } finally {
      reads.mockRestore()
    }
  })

  test("invalidate drops one function entry, or one handler key with every varies variant", async () => {
    const base = freshBase()
    let calls = 0
    const getPost = defineCachedFunction(async (id: number) => `${id}:${++calls}`, { maxAge: 60, base })
    expect([await getPost(1), await getPost(2)]).toEqual(["1:1", "2:2"])
    await getPost.invalidate(1)
    expect([await getPost(1), await getPost(2)]).toEqual(["1:3", "2:2"])
    for (const key of await useStorage(base).getKeys())
      expect(key).toMatch(/^functions:anonymous:[0-9a-f]{16}:[0-9a-f]{64}$/)

    const handlerBase = freshBase()
    let runs = 0
    const page = cachedHandler(
      async function page() {
        return String(++runs)
      },
      { maxAge: 60, varies: ["accept-language"], base: handlerBase },
    )
    const get = (url: string, lang: string) =>
      text(page, createEvent(new Request(url, { headers: { "accept-language": lang } })))
    expect([
      await get("http://a.test/x", "tr"),
      await get("http://a.test/x", "en"),
      await get("http://a.test/y", "tr"),
    ]).toEqual(["1", "2", "3"])
    for (const key of await useStorage(handlerBase).getKeys())
      expect(key).toMatch(/^handlers:page:[0-9a-f]{16}:[0-9a-f]{64}:[0-9a-f]{64}$/)
    await page.invalidate("http://a.test/x")
    expect([
      await get("http://a.test/x", "tr"),
      await get("http://a.test/x", "en"),
      await get("http://a.test/y", "tr"),
    ]).toEqual(["4", "5", "3"])
  })
})

describe("HEAD keyed apart", () => {
  const counted = (options: Omit<Parameters<typeof cachedHandler>[1], "maxAge"> = {}) => {
    const state = { calls: 0 }
    const handler = cachedHandler(
      async (e) => {
        state.calls++
        await Bun.sleep(5)
        e.response.headers.set("x-kind", "cached")
        return "full body"
      },
      { maxAge: 60, base: freshBase(), ...options },
    )
    return Object.assign(state, { handler })
  }
  const run = (handler: ReturnType<typeof cachedHandler>, method: string, path = "/x") =>
    runHandler(handler, event(path, { method }))

  for (const [name, options] of [
    ["default key", {}],
    ["getKey", { getKey: () => "fixed" }],
  ] as const) {
    test(`${name}: HEAD then GET gives the GET the full body`, async () => {
      const c = counted(options)
      const head = await run(c.handler, "HEAD")
      expect(await head.text()).toBe("")
      const get = await run(c.handler, "GET")
      expect(get.status).toBe(200)
      expect(await get.text()).toBe("full body")
      expect(c.calls).toBe(2)
      expect(await (await run(c.handler, "GET")).text()).toBe("full body")
      expect(await (await run(c.handler, "HEAD")).text()).toBe("")
      expect(c.calls).toBe(2)
    })

    test(`${name}: GET then HEAD gives the HEAD no body and the same headers`, async () => {
      // the GET and HEAD entries each stamp their own last-modified, so both must be made in the same second
      at(0)
      const c = counted(options)
      const get = await run(c.handler, "GET")
      expect(await get.text()).toBe("full body")
      const head = await run(c.handler, "HEAD")
      expect(head.status).toBe(get.status)
      expect([...head.headers]).toEqual([...get.headers])
      expect(await head.text()).toBe("")
      expect(await (await run(c.handler, "GET")).text()).toBe("full body")
    })

    test(`${name}: a HEAD and a GET started together run two productions`, async () => {
      const c = counted(options)
      const [head, get] = await Promise.all([run(c.handler, "HEAD"), run(c.handler, "GET")])
      expect(await head.text()).toBe("")
      expect(await get.text()).toBe("full body")
      expect(c.calls).toBe(2)
      expect(await (await run(c.handler, "GET")).text()).toBe("full body")
    })
  }

  test("invalidate removes the GET and the HEAD entry", async () => {
    const c = counted()
    await run(c.handler, "GET")
    await run(c.handler, "HEAD")
    expect(c.calls).toBe(2)
    await c.handler.invalidate("http://localhost/x")
    await run(c.handler, "GET")
    await run(c.handler, "HEAD")
    expect(c.calls).toBe(4)
  })
})

describe("maxResolveTime", () => {
  afterEach(() => jest.useRealTimers())

  const settled = <T>(promise: Promise<T>) => {
    const state: { value?: T; error?: unknown; done: boolean } = { done: false }
    promise.then(
      (value) => Object.assign(state, { value, done: true }),
      (error) => Object.assign(state, { error, done: true }),
    )
    return state
  }
  const flush = async () => {
    for (let i = 0; i < 20; i++) await crypto.subtle.digest("SHA-256", new Uint8Array(1))
  }

  function hanging(options: { maxResolveTime?: number; base?: string } = {}) {
    const calls: HamurEvent[] = []
    let started!: () => void
    let ready = new Promise<void>((resolve) => (started = resolve))
    let finish: ((value: string) => void) | undefined
    const handler = cachedHandler(
      (e) => {
        calls.push(e)
        started()
        return new Promise<string>((resolve) => (finish = resolve))
      },
      { maxAge: 60, base: options.base ?? freshBase(), maxResolveTime: options.maxResolveTime },
    )
    return {
      handler,
      calls,
      started: () => ready,
      reset: () => void (ready = new Promise<void>((resolve) => (started = resolve))),
      finish: (value: string) => finish?.(value),
    }
  }

  test("a fill that does not settle rejects every waiter with a 504 at the deadline; the next request runs the handler", async () => {
    jest.useFakeTimers()
    const base = freshBase()
    const fill = hanging({ maxResolveTime: 5, base })
    const waiters = [1, 2, 3].map(() => settled(runHandler(fill.handler, event("/slow"))))
    await fill.started()
    await flush()
    expect(fill.calls).toHaveLength(1)
    const signal = fill.calls[0]!.request.signal
    jest.advanceTimersByTime(4999)
    await flush()
    expect(waiters.some((waiter) => waiter.done)).toBe(false)
    expect(signal.aborted).toBe(false)
    jest.advanceTimersByTime(1)
    await flush()
    for (const waiter of waiters) {
      expect(waiter.done).toBe(true)
      expect(isHamurError(waiter.error)).toBe(true)
      expect(waiter.error).toMatchObject({ status: 504, message: "Cache fill timed out after 5s" })
    }
    expect(signal.aborted).toBe(true)

    fill.reset()
    const fourth = settled(runHandler(fill.handler, event("/slow")))
    await fill.started()
    expect(fill.calls).toHaveLength(2)
    fill.finish("late")
    await flush()
    expect(fourth.done).toBe(true)
    expect(await useStorage(base).getKeys()).toHaveLength(1)
  })

  test("a cacheable body still streaming at the deadline is cancelled and nothing is stored", async () => {
    const base = freshBase()
    let cancelled: unknown
    let fills = 0
    const handler = cachedHandler(
      () => {
        fills++
        const body = new ReadableStream<Uint8Array>({
          start: (controller) => controller.enqueue(new TextEncoder().encode("first chunk")),
          cancel: (reason) => void (cancelled = reason),
        })
        return new Response(body, { headers: { "content-type": "text/plain" } })
      },
      { maxAge: 60, base, maxResolveTime: 0.05 },
    )
    const answer = runHandler(handler, event("/stream"))
    await expect(answer).rejects.toMatchObject({ status: 504, message: "Cache fill timed out after 0.05s" })
    for (let i = 0; i < 100 && cancelled === undefined; i++) await Bun.sleep(1)
    expect(cancelled).toMatchObject({ status: 504 })
    await Bun.sleep(5)
    expect(await useStorage(base).getKeys()).toEqual([])
    expect(fills).toBe(1)
  })

  test("an answer that arrives after the deadline is not stored", async () => {
    jest.useFakeTimers()
    const base = freshBase()
    const fill = hanging({ maxResolveTime: 1, base })
    const first = settled(runHandler(fill.handler, event("/late")))
    await fill.started()
    jest.advanceTimersByTime(1000)
    await flush()
    expect(first.error).toMatchObject({ status: 504 })
    fill.finish("too late")
    await flush()
    expect(await useStorage(base).getKeys()).toEqual([])
  })

  test("a function whose tag versions arrive after the deadline is not called", async () => {
    const index = memoryDriver()
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    mountStorage("cache:tags", {
      getItem: async (key) => (await held, index.getItem(key)),
      setItem: (key, value, expires) => index.setItem(key, value, expires),
      hasItem: (key) => index.hasItem(key),
      removeItem: (key) => index.removeItem(key),
      getKeys: (prefix) => index.getKeys(prefix),
      clear: (prefix) => index.clear(prefix),
      increment: (key, by, expires) => index.increment!(key, by, expires),
    })
    try {
      let calls = 0
      const fn = defineCachedFunction(async () => ++calls, {
        maxAge: 60,
        tags: ["slow"],
        maxResolveTime: 0.01,
        base: freshBase(),
      })
      await expect(fn()).rejects.toMatchObject({ status: 504 })
      release()
      await Bun.sleep(5)
      expect(calls).toBe(0)
    } finally {
      await unmountStorage("cache:tags")
    }
  })

  test("the default deadline is 30 seconds; 0 waits indefinitely", async () => {
    jest.useFakeTimers()
    const standard = hanging()
    const waiter = settled(runHandler(standard.handler, event("/d")))
    await standard.started()
    jest.advanceTimersByTime(29999)
    await flush()
    expect(waiter.done).toBe(false)
    jest.advanceTimersByTime(1)
    await flush()
    expect(waiter.error).toMatchObject({ status: 504, message: "Cache fill timed out after 30s" })

    const off = hanging({ maxResolveTime: 0 })
    const waiting = [1, 2].map(() => settled(runHandler(off.handler, event("/d"))))
    await off.started()
    jest.advanceTimersByTime(4294967295)
    await flush()
    expect(waiting.some((entry) => entry.done)).toBe(false)
    expect(off.calls[0]!.request.signal.aborted).toBe(false)
    off.finish("done")
    await flush()
    expect(waiting.every((entry) => entry.done && entry.error === undefined)).toBe(true)
    expect(off.calls).toHaveLength(1)
  })

  test("a cached function races the deadline too", async () => {
    jest.useFakeTimers()
    let calls = 0
    const fn = defineCachedFunction(() => (calls++, new Promise<number>(() => {})), {
      maxAge: 60,
      base: freshBase(),
      maxResolveTime: 2,
    })
    const waiters = [settled(fn()), settled(fn())]
    await flush()
    jest.advanceTimersByTime(2000)
    await flush()
    for (const waiter of waiters)
      expect(waiter.error).toMatchObject({ status: 504, message: "Cache fill timed out after 2s" })
    void fn()
    await flush()
    expect(calls).toBe(2)
  })

  test("maxResolveTime must be a non-negative number of seconds, 0 or Infinity", () => {
    expect(() => cachedHandler(() => "x", { maxAge: 1, maxResolveTime: "30s" as never })).toThrow(
      diagnostic("HAMUR_E2388", 'maxResolveTime must be a number of seconds, 0 or Infinity (got "30s")'),
    )
    expect(() => defineCachedFunction(() => 1, { maxAge: 1, maxResolveTime: -1 })).toThrow(
      diagnostic("HAMUR_E2388", "maxResolveTime must be a number of seconds, 0 or Infinity (got -1)"),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 1, maxResolveTime: Infinity })).not.toThrow()
  })
})

describe("isCacheFork", () => {
  test("is true for a cache fork and a fork of a fork, false for the request's event", () => {
    const request = event("/x", { headers: { cookie: "a=1" } })
    const fork = cacheFork(request, [])
    expect(isCacheFork(request)).toBe(false)
    expect(isCacheFork(fork)).toBe(true)
    expect(isCacheFork(cacheFork(fork, []))).toBe(true)
  })

  test("is true for the event a cachedHandler runs on", async () => {
    const seen: boolean[] = []
    const handler = cachedHandler(
      (inner) => {
        seen.push(isCacheFork(inner))
        return "ok"
      },
      { maxAge: 10, base: freshBase() },
    )
    await runHandler(handler, event("/fork"))
    expect(seen).toEqual([true])
  })
})

describe("cache tags", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))

  const counter = async (tag: string, stale = false) =>
    useStorage("cache").getItem(`tags:${await sha256(tag)}${stale ? ":stale" : ""}`)
  const text = async (handler: ReturnType<typeof cachedHandler>, e: HamurEvent) => (await runHandler(handler, e)).text()

  test("overlapping invalidations in opposite orders advance each shared counter twice", async () => {
    const tags = ["shared:one", "shared:two"]
    const read = defineCachedFunction(async () => 1, { base: freshBase(), maxAge: 60, tags })
    await read()
    for (const mode of ["expire", "stale"] as const) {
      const versions = () => Promise.all(tags.map((tag) => counter(tag, mode === "stale")))
      const before = await versions()
      await Promise.all([revalidateTag(tags, { mode }), revalidateTag([...tags].reverse(), { mode })])
      expect(await versions()).toEqual(before.map((value) => Number(value) + 2))
    }
  })

  test("cache hits and invalidations reuse tag keys but always read current counters", async () => {
    const tags = ["memo:posts", "memo:post:42"]
    let runs = 0
    const read = defineCachedFunction(async () => ++runs, { base: freshBase(), maxAge: 60, tags })
    expect(await read()).toBe(1)
    const digest = spyOn(crypto.subtle, "digest")
    try {
      expect(await read()).toBe(1)
      await revalidateTag(tags[1]!)
      expect(await read()).toBe(2)
      const inputs = digest.mock.calls.map(([, bytes]) => new TextDecoder().decode(bytes))
      for (const tag of tags) expect(inputs).not.toContain(tag)
    } finally {
      digest.mockRestore()
    }
  })

  test("revalidateTag makes both functions tagged posts run again; an untagged one stays cached", async () => {
    const base = freshBase()
    const runs = { one: 0, two: 0, untagged: 0 }
    const one = defineCachedFunction(async () => ++runs.one, { maxAge: 60, base, tags: ["posts"] })
    const two = defineCachedFunction(async (id: number) => `${id}:${++runs.two}`, {
      maxAge: 60,
      base,
      tags: (id) => ["posts", `post-${id}`],
    })
    const untagged = defineCachedFunction(async () => ++runs.untagged, { maxAge: 60, base })
    const all = () => Promise.all([one(), two(1), untagged()])
    await all()
    await all()
    expect(runs).toEqual({ one: 1, two: 1, untagged: 1 })
    await revalidateTag("posts")
    expect(await all()).toEqual([2, "1:2", 1])
    expect(await all()).toEqual([2, "1:2", 1])
    await revalidateTag(["post-1"])
    expect(await all()).toEqual([2, "1:3", 1])
    expect(runs).toEqual({ one: 2, two: 3, untagged: 1 })
  })

  test('mode "stale" serves the stored value once, even without swr, and runs one refresh', async () => {
    let runs = 0
    const fn = defineCachedFunction(async (_event: HamurEvent) => ++runs, {
      maxAge: 60,
      swr: false,
      base: freshBase(),
      tags: ["posts"],
      getKey: () => "k",
    })
    const waits: Promise<unknown>[] = []
    expect(await fn(event("/", { waits }))).toBe(1)
    const [expire, stale] = [await counter("posts"), await counter("posts", true)]
    await revalidateTag("posts", { mode: "stale" })
    expect(await counter("posts", true)).toBe((stale as number) + 1)
    expect(await counter("posts")).toBe(expire)
    expect(await fn(event("/", { waits }))).toBe(1)
    expect(waits).toHaveLength(1)
    await Promise.all(waits)
    expect(runs).toBe(2)
    expect(await fn(event("/", { waits }))).toBe(2)
    expect(waits).toHaveLength(1)
    expect(runs).toBe(2)
  })

  test("two handlers on one shared memory driver see each other's revalidation, and a counter another instance moved", async () => {
    const shared = memoryDriver()
    mountStorage("cache", shared)
    const base = freshBase()
    const runs = { a: 0, b: 0 }
    const a = cachedHandler(() => `a${++runs.a}`, { maxAge: 60, base, tags: ["posts"] })
    const b = cachedHandler(() => `b${++runs.b}`, { maxAge: 60, base, tags: () => ["posts"] })
    expect([await text(a, event("/a")), await text(b, event("/b"))]).toEqual(["a1", "b1"])
    expect([await text(a, event("/a")), await text(b, event("/b"))]).toEqual(["a1", "b1"])
    await revalidateTag("posts")
    expect([await text(a, event("/a")), await text(b, event("/b"))]).toEqual(["a2", "b2"])
    mountStorage("cache-other-instance", shared)
    await useStorage("cache-other-instance").increment(`tags:${await sha256("posts")}`)
    expect([await text(a, event("/a")), await text(b, event("/b"))]).toEqual(["a3", "b3"])
    expect([await text(a, event("/a")), await text(b, event("/b"))]).toEqual(["a3", "b3"])
  })

  test('revalidateTag("path:/blog/a") drops that answer\'s entry and keeps the others', async () => {
    const base = freshBase()
    let runs = 0
    const page = cachedHandler((e) => `${e.url.pathname} ${++runs}`, { maxAge: 60, base })
    const at = (path: string) => text(page, createEvent(new Request(`http://localhost${path}`), { baseURL: "/app/" }))
    expect(await at("/app/blog/a")).toBe("/app/blog/a 1")
    expect(await at("/app/blog/b")).toBe("/app/blog/b 2")
    expect(await at("/app/blog/a/")).toBe("/app/blog/a/ 3")
    await revalidateTag("path:/blog/a")
    expect(await at("/app/blog/a")).toBe("/app/blog/a 4")
    expect(await at("/app/blog/a/")).toBe("/app/blog/a/ 5")
    expect(await at("/app/blog/b")).toBe("/app/blog/b 2")
  })

  test("the tag index is at tags:<sha256(tag)> on cache:tags, else on cache; a counter starts at the current time", async () => {
    at(0)
    await revalidateTag("posts")
    await revalidateTag("posts")
    expect(await counter("posts")).toBe(T0.getTime() + 1)
    mountStorage("cache:tags", memoryDriver())
    try {
      await revalidateTag("path:/x", { mode: "stale" })
      expect(await useStorage("cache:tags").getItem(`tags:${await sha256("path:/x")}:stale`)).toBe(T0.getTime())
      expect(await counter("path:/x", true)).toBeUndefined()
    } finally {
      await unmountStorage("cache:tags")
    }
  })

  test("versions compare by equality: a counter the driver lost reads as absent and misses", async () => {
    let runs = 0
    const fn = defineCachedFunction(async () => ++runs, { maxAge: 60, base: freshBase(), tags: ["posts"] })
    await revalidateTag("posts")
    expect(await fn()).toBe(1)
    expect(await fn()).toBe(1)
    await useStorage("cache").removeItem(`tags:${await sha256("posts")}`)
    expect(await fn()).toBe(2)
    expect(await fn()).toBe(2)
  })

  test("a revalidation in this process during a fill of one of its tags leaves that fill unstored", async () => {
    let runs = 0
    let release!: () => void
    let gate = new Promise<void>((resolve) => (release = resolve))
    const fn = defineCachedFunction(
      async () => {
        runs++
        await gate
        return runs
      },
      { maxAge: 60, base: freshBase(), tags: ["posts"] },
    )
    const filling = fn()
    while (runs === 0) await Bun.sleep(1)
    await revalidateTag("posts")
    release()
    expect(await filling).toBe(1)
    expect(await fn()).toBe(2)
    expect(await fn()).toBe(2)

    const other = defineCachedFunction(
      async () => {
        runs++
        await gate
        return runs
      },
      { maxAge: 60, base: freshBase(), tags: ["posts"] },
    )
    gate = new Promise<void>((resolve) => (release = resolve))
    const untouched = other()
    await Bun.sleep(1)
    await revalidateTag("comments")
    release()
    expect(await untouched).toBe(3)
    expect(await other()).toBe(3)
  })

  test("cacheTag tags the fill running on the event; on an event that is no cache fork it does nothing", async () => {
    let runs = 0
    const handler = cachedHandler(
      (e) => {
        cacheTag(e, "post-7", "author-2")
        return String(++runs)
      },
      { maxAge: 60, base: freshBase() },
    )
    expect(await text(handler, event("/p"))).toBe("1")
    await revalidateTag("author-3")
    expect(await text(handler, event("/p"))).toBe("1")
    await revalidateTag("author-2")
    expect(await text(handler, event("/p"))).toBe("2")
    expect(() => cacheTag(event("/plain"), "posts")).not.toThrow()
  })

  test("nested cached reads add their tags to the outer fill, on a hit and on their own fill", async () => {
    sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
    const base = freshBase()
    const runs = { outer: 0, inner: 0 }
    const posts = defineCachedFunction(async () => ++runs.inner, { maxAge: 60, base, tags: ["posts"] })
    const pageOf = cachedHandler(async () => `outer ${++runs.outer} inner ${await posts()}`, { maxAge: 60, base })
    expect(await text(pageOf, event("/n"))).toBe("outer 1 inner 1")
    expect(await text(pageOf, event("/n"))).toBe("outer 1 inner 1")
    await revalidateTag("posts")
    expect(await text(pageOf, event("/n"))).toBe("outer 2 inner 2")
    expect(await text(pageOf, event("/m"))).toBe("outer 3 inner 2")
    await revalidateTag("posts")
    expect(await text(pageOf, event("/m"))).toBe("outer 4 inner 3")
    expect(await text(pageOf, event("/m"))).toBe("outer 4 inner 3")
  })

  test("an inner stale hit whose version differs from the outer fill's leaves the outer fill unstored", async () => {
    sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
    const base = freshBase()
    const runs = { outer: 0, inner: 0 }
    const posts = defineCachedFunction(async () => ++runs.inner, { maxAge: 60, base, tags: ["posts"] })
    const pageOf = cachedHandler(async () => `outer ${++runs.outer} inner ${await posts()}`, {
      maxAge: 60,
      base,
      tags: ["posts"],
    })
    const waits: Promise<unknown>[] = []
    const get = () => text(pageOf, event("/s", { waits }))
    expect(await get()).toBe("outer 1 inner 1")
    await revalidateTag("posts", { mode: "stale" })
    expect(await get()).toBe("outer 1 inner 1")
    await Promise.all(waits.splice(0))
    await Bun.sleep(5)
    expect(runs).toEqual({ outer: 2, inner: 2 })
    expect(await get()).toBe("outer 1 inner 1")
    await Promise.all(waits.splice(0))
    expect(await get()).toBe("outer 3 inner 2")
  })

  for (const declared of [true, false]) {
    test(`readers after expiry share a new fill for a ${declared ? "declared" : "late"} tag`, async () => {
      sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
      const started = Promise.withResolvers<void>()
      const release = Promise.withResolvers<void>()
      const second = Promise.withResolvers<void>()
      let runs = 0
      const fn = defineCachedFunction(
        async () => {
          const run = ++runs
          if (run === 1) {
            started.resolve()
            await release.promise
          } else second.resolve()
          if (!declared) await cacheTag(useEvent(), "posts")
          return run
        },
        { maxAge: 60, base: freshBase(), tags: declared ? ["posts"] : [] },
      )
      const read = () => withEvent(event(), () => fn())
      const first = read()
      await started.promise
      const early = read()
      await Bun.sleep(5)
      await revalidateTag("posts")
      const late = [read(), read()]
      try {
        if (declared) await second.promise
        else {
          await Bun.sleep(5)
          expect(runs).toBe(1)
          await revalidateTag("posts")
        }
      } finally {
        release.resolve()
      }
      expect(await Promise.all([first, early])).toEqual([1, 1])
      expect(await Promise.all(late)).toEqual([2, 2])
      expect(await read()).toBe(2)
      expect(runs).toBe(2)
    })
  }

  test.each(["stale" as const, "expire" as const])("nested reads after %s share only valid fills", async (mode) => {
    sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
    await revalidateTag("posts")
    const store = memoryDriver()
    let reads = 0
    let secondRead!: () => void
    const joining = new Promise<void>((resolve) => (secondRead = resolve))
    const base = `cache-test-${++mounts}`
    mountStorage(base, {
      getItem: async (key) => {
        if (++reads === 2) secondRead()
        return store.getItem(key)
      },
      setItem: (key, value, expires) => store.setItem(key, value, expires),
      hasItem: (key) => store.hasItem(key),
      removeItem: (key) => store.removeItem(key),
      getKeys: (prefix) => store.getKeys(prefix),
      clear: (prefix) => store.clear(prefix),
    })
    const runs = { outer: 0, inner: 0 }
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    let started!: () => void
    const running = new Promise<void>((resolve) => (started = resolve))
    const posts = defineCachedFunction(
      async () => {
        const run = ++runs.inner
        if (run === 1) {
          started()
          await gate
        }
        cacheTag(useEvent(), "posts")
        return run
      },
      { maxAge: 60, base },
    )
    const pageOf = cachedHandler(async () => `outer ${++runs.outer} inner ${await posts()}`, {
      maxAge: 60,
      base: freshBase(),
    })
    const first = withEvent(event("/f"), () => posts())
    await running
    await revalidateTag("posts", { mode })
    const joined = text(pageOf, event("/j"))
    await joining
    await Bun.sleep(0)
    release()
    expect(await first).toBe(1)
    if (mode === "expire") {
      expect(await joined).toBe("outer 1 inner 2")
      expect(await text(pageOf, event("/j"))).toBe("outer 1 inner 2")
      expect(runs).toEqual({ outer: 1, inner: 2 })
      return
    }
    expect(await joined).toBe("outer 1 inner 1")
    expect(await text(pageOf, event("/j"))).toBe("outer 2 inner 2")
    expect(await text(pageOf, event("/j"))).toBe("outer 2 inner 2")
  })

  test("a tag index lost after a revalidation never brings an older entry back: stored versions are at least 1", async () => {
    mountStorage("cache:tags", memoryDriver())
    try {
      const base = freshBase()
      let runs = 0
      const fn = defineCachedFunction(async (id: number) => `${id}:${++runs}`, { maxAge: 60, base, tags: ["posts"] })
      expect(await fn(1)).toBe("1:1")
      expect(await fn(2)).toBe("2:2")
      await revalidateTag("posts")
      expect(await fn(1)).toBe("1:3")
      mountStorage("cache:tags", memoryDriver())
      expect(await fn(2)).toBe("2:4")
      expect(await fn(2)).toBe("2:4")
      for (const key of await useStorage(base).getKeys()) {
        const { tags } = (await useStorage(base).getItem(key)) as { tags: Array<[string, number, number]> }
        for (const [, expire, stale] of tags) expect(Math.min(expire, stale)).toBeGreaterThanOrEqual(1)
      }
    } finally {
      await unmountStorage("cache:tags")
    }
  })

  test("a tag added after the end read leaves the fill unstored instead of failing its waiters", async () => {
    const index = memoryDriver()
    let hook: (() => void) | undefined
    mountStorage("cache:tags", {
      getItem: async (key) => {
        const run = hook
        hook = undefined
        run?.()
        return index.getItem(key)
      },
      setItem: (key, value, expires) => index.setItem(key, value, expires),
      hasItem: (key) => index.hasItem(key),
      removeItem: (key) => index.removeItem(key),
      getKeys: (prefix) => index.getKeys(prefix),
      clear: (prefix) => index.clear(prefix),
      increment: (key, by, expires) => index.increment!(key, by, expires),
    })
    try {
      let runs = 0
      let late = true
      const handler = cachedHandler(
        async (e) => {
          await cacheTag(e, "mid")
          if (late) {
            late = false
            hook = () => cacheTag(e, "late")
          }
          return String(++runs)
        },
        { maxAge: 60, base: freshBase() },
      )
      expect(await text(handler, event("/late"))).toBe("1")
      expect(await text(handler, event("/late"))).toBe("2")
      expect(await text(handler, event("/late"))).toBe("2")
    } finally {
      await unmountStorage("cache:tags")
    }
  })

  test("a tag is 1 to 256 printable ASCII characters without space or comma", async () => {
    const message = (tag: string) =>
      diagnostic(
        "HAMUR_E2407",
        `cache tag ${JSON.stringify(tag)} must be 1 to 256 printable ASCII characters without spaces or commas`,
      )
    for (const tag of ["a,b", "a b", "", "x".repeat(257), "é", "tab\t"]) {
      expect(() => cacheTag(event("/"), tag)).toThrow(message(tag))
      await expect(revalidateTag(tag)).rejects.toThrow(message(tag))
      expect(() => defineCachedFunction(() => 1, { maxAge: 1, tags: [tag] })).toThrow(message(tag))
    }
    expect(() => cacheTag(event("/"), "x".repeat(256), "~!#$%&'()*+-./:;<=>?@[]^_`{|}")).not.toThrow()
  })

  test("path:, route: and layout: are refused in tags and cacheTag and accepted by revalidateTag", async () => {
    expect(() => cacheTag(event("/"), "path:/x")).toThrow(
      diagnostic(
        "HAMUR_E2458",
        'cache tag "path:/x" uses the reserved prefix "path:"; revalidatePath("/x") reaches it',
      ),
    )
    expect(() => defineCachedFunction(() => 1, { maxAge: 1, tags: ["layout:/blog"] })).toThrow(
      diagnostic(
        "HAMUR_E2458",
        'cache tag "layout:/blog" uses the reserved prefix "layout:"; revalidatePath("/blog", "layout") reaches it',
      ),
    )
    expect(() => cachedHandler(() => 1, { maxAge: 1, tags: ["route:blog-slug"] })).toThrow(
      diagnostic(
        "HAMUR_E2458",
        'cache tag "route:blog-slug" uses the reserved prefix "route:"; revalidatePath(<page pattern>, "page") reaches it',
      ),
    )
    const fn = defineCachedFunction(async () => 1, { maxAge: 1, base: freshBase(), tags: () => ["path:/y"] })
    await expect(fn()).rejects.toThrow(
      diagnostic(
        "HAMUR_E2458",
        'cache tag "path:/y" uses the reserved prefix "path:"; revalidatePath("/y") reaches it',
      ),
    )
    at(0)
    await revalidateTag(["path:/x", "route:blog-slug", "layout:/blog"])
    expect(await counter("layout:/blog")).toBe(T0.getTime())
  })

  test("revalidateTag refuses another mode and does nothing for []", async () => {
    await expect(revalidateTag("posts", { mode: "soft" as never })).rejects.toThrow(
      diagnostic("HAMUR_E2390", 'revalidateTag mode must be "expire" or "stale" (got "soft")'),
    )
    await revalidateTag([])
    expect(await useStorage("cache").getKeys("tags")).toEqual([])
  })
})

describe("revalidatePath", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))
  afterEach(() => setPageRouteResolver(undefined))

  const moved = async (tag: string) =>
    typeof (await useStorage("cache").getItem(`tags:${await sha256(tag)}`)) === "number"

  test("no type revalidates path:, with a trailing slash dropped and the pathname as new URL writes it", async () => {
    await revalidatePath("/blog/a/")
    await revalidatePath("/caf\u00e9")
    await revalidatePath("/")
    expect(await moved("path:/blog/a")).toBe(true)
    expect(await moved("path:/caf%C3%A9")).toBe(true)
    expect(await moved("path:/")).toBe(true)
    expect(await moved("layout:/blog/a")).toBe(false)
  })

  test('"layout" revalidates layout:<prefix> and no path: or route: tag', async () => {
    await revalidatePath("/blog", "layout")
    await revalidatePath("/", "layout")
    expect(await moved("layout:/blog")).toBe(true)
    expect(await moved("layout:/")).toBe(true)
    expect(await moved("path:/blog")).toBe(false)
  })

  test('"page" resolves the file path through the route table and revalidates route:<name>', async () => {
    setPageRouteResolver((pattern) => (pattern === "/blog/[slug]" ? "blog-slug" : undefined))
    await revalidatePath("/blog/[slug]", "page")
    expect(await moved("route:blog-slug")).toBe(true)
    await expect(revalidatePath("/blog/[id]", "page")).rejects.toThrow(
      diagnostic("HAMUR_E2392", 'revalidatePath("/blog/[id]", "page"): no page has that pattern'),
    )
  })

  test("a comma is written as %2C and a path whose tag passes 256 characters revalidates nothing", async () => {
    await revalidatePath("/a,b")
    await revalidatePath(`/${"x".repeat(300)}`)
    await revalidatePath(`/${"x".repeat(300)}`, "layout")
    expect(await moved("path:/a%2Cb")).toBe(true)
    expect((await useStorage("cache").getKeys("tags:")).filter((key) => !key.endsWith(":at"))).toHaveLength(1)
  })

  test("a path that is no app path, a pattern without page, a pattern as layout and another type are coded errors", async () => {
    await expect(revalidatePath("blog")).rejects.toThrow(
      diagnostic("HAMUR_E2391", 'revalidatePath takes an app path that starts with "/" (got "blog")'),
    )
    await expect(revalidatePath("/blog?x=1")).rejects.toThrow(
      diagnostic("HAMUR_E2391", 'revalidatePath takes an app path that starts with "/" (got "/blog?x=1")'),
    )
    await expect(revalidatePath("/blog/[slug]")).rejects.toThrow(
      diagnostic("HAMUR_E2393", 'revalidatePath("/blog/[slug]") names a pattern; pass "page"'),
    )
    await expect(revalidatePath("/blog/[slug]", "layout")).rejects.toThrow(
      diagnostic("HAMUR_E2393", 'revalidatePath("/blog/[slug]", "layout") takes a path prefix such as "/blog"'),
    )
    await expect(revalidatePath("/blog", "route" as never)).rejects.toThrow(
      diagnostic("HAMUR_E2391", 'revalidatePath type must be "page" or "layout" (got "route")'),
    )
  })

  test("a cached handler's entries for one pathname go for every query, the others stay", async () => {
    let runs = 0
    const fn = cachedHandler(() => `n${++runs}`, { maxAge: 60, base: freshBase() })
    const one = (path: string) => runHandler(fn, event(path)).then((response) => response.text())
    expect(await one("/blog/a?x=1")).toBe("n1")
    expect(await one("/blog/a?x=2")).toBe("n2")
    expect(await one("/blog/b")).toBe("n3")
    await revalidatePath("/blog/a")
    expect(await one("/blog/a?x=1")).toBe("n4")
    expect(await one("/blog/a?x=2")).toBe("n5")
    expect(await one("/blog/b")).toBe("n3")
  })
})

describe("CDN purge and answer tags", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))
  afterEach(() => setCdnPurge(undefined))

  function recording(run: CdnPurge = async () => {}): { calls: Array<[string[], string]>; purge: CdnPurge } {
    const calls: Array<[string[], string]> = []
    return { calls, purge: async (tags, mode, fail) => (calls.push([tags, mode]), run(tags, mode, fail)) }
  }

  test("revalidateTag sends its tags and mode once the counters are written; revalidatePath sends its implicit tag", async () => {
    let movedFirst: unknown
    const { calls, purge } = recording(
      async () => void (movedFirst = await useStorage("cache").getItem(`tags:${await sha256("posts")}:stale`)),
    )
    setCdnPurge(purge)
    await revalidateTag(["posts", "posts", "author-2"], { mode: "stale" })
    expect(typeof movedFirst).toBe("number")
    await revalidatePath("/blog/a/")
    await revalidatePath("/blog", "layout")
    await revalidatePath(`/${"x".repeat(300)}`)
    await revalidateTag([])
    expect(calls).toEqual([
      [["posts", "author-2"], "stale"],
      [["path:/blog/a"], "expire"],
      [["layout:/blog"], "expire"],
    ])
  })

  test("inside a request the purge goes to the event's waitUntil, and revalidateTag does not wait for it", async () => {
    sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
    let release!: () => void
    const { calls, purge } = recording(() => new Promise<void>((resolve) => (release = resolve)))
    setCdnPurge(purge)
    const waits: Promise<unknown>[] = []
    await withEvent(event("/publish", { waits }), () => revalidateTag("posts"))
    expect(waits).toHaveLength(1)
    let settled = false
    void waits[0]!.then(() => (settled = true))
    await Bun.sleep(1)
    expect(calls).toEqual([[["posts"], "expire"]])
    expect(settled).toBe(false)
    release()
    await waits[0]
    expect(settled).toBe(true)
  })

  test("a purge that fails or rejects is reported and never fails the revalidation", async () => {
    const errors = spyOn(console, "error").mockImplementation(() => {})
    try {
      setCdnPurge(async (_tags, _mode, fail) =>
        fail(new Error("Netlify answered 500 to the purge of 1 cache tags (posts)")),
      )
      await expect(revalidateTag("posts")).resolves.toBeUndefined()
      setCdnPurge(async () => {
        throw new Error("server.cdnPurge.vercel.token reads runtimeConfig.vercelToken, which is not set")
      })
      await expect(revalidatePath("/x")).resolves.toBeUndefined()
      expect(await useStorage("cache").getItem(`tags:${await sha256("path:/x")}`)).toBeNumber()
      const logged = errors.mock.calls.map((call) => call.map(String).join(" ")).join("\n")
      expect(logged).toContain("Netlify answered 500")
      expect(logged).toContain("runtimeConfig.vercelToken")
    } finally {
      errors.mockRestore()
    }
  })

  test("cacheLife on a fill that only gathers tags changes nothing; on a stored fill it sets the lifetime", () => {
    const gathering = event("/isr")
    const tagsOnly: CacheFill = { tags: new Map(), start: 0, tagsOnly: true }
    eventInternals(gathering).cacheFill = tagsOnly
    cacheLife(gathering, "hours")
    cacheTag(gathering, "posts")
    expect(tagsOnly.life).toBeUndefined()
    expect([...tagsOnly.tags.keys()]).toEqual(["posts"])
    const storing = event("/swr")
    const stored: CacheFill = { tags: new Map(), start: 0 }
    eventInternals(storing).cacheFill = stored
    cacheLife(storing, { maxAge: 5 })
    expect(stored.life).toEqual([5, null, null])
  })

  test("an answer from an entry or a fresh fill records the entry's tags; a live answer records none", async () => {
    const base = freshBase()
    const page = cachedHandler(
      (e) => (e.url.pathname === "/live" ? new Response("no", { headers: { "cache-control": "no-store" } }) : "post"),
      { maxAge: 60, base, tags: ["posts"] },
    )
    const filled = event("/blog/a")
    await runHandler(page, filled)
    expect(answerTags(filled)).toEqual(["posts", "path:/blog/a"])
    const hit = event("/blog/a")
    await runHandler(page, hit)
    expect(answerTags(hit)).toEqual(["posts", "path:/blog/a"])
    const live = event("/live")
    await runHandler(page, live)
    expect(answerTags(live)).toBeUndefined()
    expect(answerTags(event("/plain"))).toBeUndefined()
  })
})

describe("cache profiles and defaults", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))
  afterEach(() => setCacheConfig())

  const text = async (handler: ReturnType<typeof cachedHandler>, e: HamurEvent) => (await runHandler(handler, e)).text()

  test("a built-in profile gives maxAge and staleMaxAge; an explicit field wins over it", async () => {
    at(0)
    let calls = 0
    const minutes = defineCachedFunction(async () => ++calls, { profile: "minutes", swr: false })
    expect(await minutes()).toBe(1)
    at(59)
    expect(await minutes()).toBe(1)
    at(60)
    expect(await minutes()).toBe(2)

    let own = 0
    const shorter = defineCachedFunction(async () => ++own, { profile: "minutes", maxAge: 5, swr: false })
    at(100)
    expect(await shorter()).toBe(1)
    at(106)
    expect(await shorter()).toBe(2)
  })

  test("a server.cache.profiles entry replaces a built-in of the same name and adds new names", async () => {
    setCacheConfig({ profiles: { hours: { maxAge: 10 }, blog: { maxAge: 20, staleMaxAge: 5 } } })
    at(0)
    let hours = 0
    let blog = 0
    const a = defineCachedFunction(async () => ++hours, { profile: "hours", swr: false })
    const b = defineCachedFunction(async () => ++blog, { profile: "blog" })
    await a()
    await b()
    at(11)
    expect(await a()).toBe(2)
    at(19)
    expect(await b()).toBe(1)
    at(26)
    expect(await b()).toBe(2)
  })

  test("an unknown profile is a TypeError at the first call, listing the known names", async () => {
    setCacheConfig({ profiles: { blog: { maxAge: 300 } } })
    const fn = defineCachedFunction(async () => 1, { profile: "hourz" })
    await expect(fn()).rejects.toThrow(
      diagnostic(
        "HAMUR_E2385",
        'unknown cache profile "hourz" (known: seconds, minutes, hours, days, weeks, max, blog)',
      ),
    )
  })

  test("maxAge is not required when a profile or the defaults give it; none of the three is a TypeError at the first call", async () => {
    const lonely = defineCachedFunction(async function getPosts() {
      return 1
    }, {})
    await expect(lonely()).rejects.toThrow(
      diagnostic(
        "HAMUR_E2397",
        "defineCachedFunction(getPosts) needs maxAge, a profile or server.cache.defaults.maxAge",
      ),
    )
    const handler = cachedHandler(function getPage() {
      return "x"
    }, {})
    await expect(runHandler(handler, event("/p"))).rejects.toThrow(
      diagnostic("HAMUR_E2397", "defineCachedHandler(getPage) needs maxAge, a profile or server.cache.defaults.maxAge"),
    )

    setCacheConfig({ defaults: { maxAge: 30 } })
    at(0)
    let calls = 0
    const fn = defineCachedFunction(async () => ++calls, { swr: false })
    await fn()
    at(29)
    expect(await fn()).toBe(1)
    at(30)
    expect(await fn()).toBe(2)
  })

  test("server.cache.defaults sits under the profile and the call's fields", async () => {
    setCacheConfig({ defaults: { maxAge: 100, swr: false, profile: "seconds" } })
    at(0)
    let calls = 0
    const fn = defineCachedFunction(async () => ++calls, {})
    await fn()
    at(2)
    expect(await fn()).toBe(2)

    let own = 0
    const explicit = defineCachedFunction(async () => ++own, { maxAge: 50 })
    at(10)
    await explicit()
    at(40)
    expect(await explicit()).toBe(1)
    at(61)
    expect(await explicit()).toBe(2)
  })

  test("cacheLife on the fork shortens the entry; the shortest maxAge wins over several calls", async () => {
    at(0)
    let runs = 0
    const handler = cachedHandler(
      (e) => {
        cacheLife(e, "hours")
        cacheLife(e, "seconds")
        cacheLife(e, "minutes")
        return String(++runs)
      },
      { maxAge: 3600, swr: false },
    )
    expect(await text(handler, event("/life"))).toBe("1")
    at(0.5)
    expect(await text(handler, event("/life"))).toBe("1")
    at(1)
    expect(await text(handler, event("/life"))).toBe("2")
  })

  test("cacheLife takes a profile object, and its staleMaxAge goes with the shortest maxAge", async () => {
    at(0)
    let runs = 0
    const handler = cachedHandler(
      (e) => {
        cacheLife(e, { maxAge: 10, staleMaxAge: 5 })
        cacheLife(e, { maxAge: 20, staleMaxAge: 500 })
        return String(++runs)
      },
      { maxAge: 3600 },
    )
    const waits: Promise<unknown>[] = []
    expect(await text(handler, event("/obj", { waits }))).toBe("1")
    at(12)
    expect(await text(handler, event("/obj", { waits }))).toBe("1")
    await Promise.all(waits)
    expect(runs).toBe(2)
    at(40)
    expect(await text(handler, event("/obj", { waits }))).toBe("3")
    expect(() => cacheLife(event("/x"), { maxAge: 0 })).toThrow(DiagnosticError)
    expect(() => cacheLife(event("/x"), "nope")).toThrow('unknown cache profile "nope"')
  })

  test("cacheLife outside a cache fork does nothing", () => {
    expect(() => cacheLife(event("/plain"), "seconds")).not.toThrow()
  })

  test("a nested cache keeps its own lifetime: the inner cacheLife does not shorten the outer entry", async () => {
    sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
    at(0)
    const runs = { outer: 0, inner: 0 }
    const inner = defineCachedFunction(async () => (cacheLife(useEvent(), "seconds"), ++runs.inner), {
      maxAge: 3600,
      swr: false,
    })
    const outer = cachedHandler(async () => `outer ${++runs.outer} inner ${await inner()}`, {
      maxAge: 3600,
      swr: false,
    })
    expect(await text(outer, event("/nest"))).toBe("outer 1 inner 1")
    at(5)
    expect(await text(outer, event("/nest"))).toBe("outer 1 inner 1")
  })
})

describe("validators and 304", () => {
  const get = (
    handler: ReturnType<typeof cachedHandler>,
    headers: Record<string, string> = {},
    init: RequestInit & { waits?: Promise<unknown>[] } = {},
  ) => runHandler(handler, event("/v", { ...init, headers }))
  const make = (body: () => string = () => "body", options: Partial<Parameters<typeof cachedHandler>[1]> = {}) =>
    cachedHandler(() => body(), { maxAge: 60, base: freshBase(), ...options })

  test("an entry gets a weak etag of 32 hex and a last-modified from its fill", async () => {
    at(0)
    const first = await get(make())
    expect(first.headers.get("etag")).toMatch(/^W\/"[0-9a-f]{32}"$/)
    expect(first.headers.get("last-modified")).toBe(T0.toUTCString())
  })

  test("a handler's own etag and last-modified are kept", async () => {
    const handler = cachedHandler(
      (e) => {
        e.response.headers.set("etag", '"mine"')
        e.response.headers.set("last-modified", "Wed, 01 Jan 2025 00:00:00 GMT")
        return "x"
      },
      { maxAge: 60, base: freshBase() },
    )
    const response = await get(handler)
    expect([response.headers.get("etag"), response.headers.get("last-modified")]).toEqual([
      '"mine"',
      "Wed, 01 Jan 2025 00:00:00 GMT",
    ])
  })

  test("the returned etag gets 304 without a body, with etag, last-modified, cache-control and vary", async () => {
    const handler = cachedHandler(
      (e) => {
        e.response.headers.set("cache-control", "public, max-age=30")
        return "body"
      },
      { maxAge: 60, base: freshBase() },
    )
    const first = await get(handler)
    const second = await get(handler, { "if-none-match": first.headers.get("etag")! })
    expect(second.status).toBe(304)
    expect(await second.text()).toBe("")
    expect(second.headers.get("etag")).toBe(first.headers.get("etag"))
    expect(second.headers.get("last-modified")).toBe(first.headers.get("last-modified"))
    expect(second.headers.get("cache-control")).toBe("public, max-age=30")
    expect(second.headers.has("content-type")).toBe(false)
  })

  test("a changed body changes the etag", async () => {
    at(0)
    let n = 0
    const handler = make(() => `body ${++n}`, { maxAge: 1, swr: false })
    const first = await get(handler)
    at(2)
    const second = await get(handler, { "if-none-match": first.headers.get("etag")! })
    expect(second.status).toBe(200)
    expect(second.headers.get("etag")).not.toBe(first.headers.get("etag"))
  })

  test("a stale entry answers 304 for a matching etag and refreshes in the background", async () => {
    at(0)
    let n = 0
    const handler = make(() => `body ${++n}`, { maxAge: 1 })
    const waits: Promise<unknown>[] = []
    const first = await get(handler, {}, { waits })
    at(2)
    const stale = await get(handler, { "if-none-match": first.headers.get("etag")! }, { waits })
    expect(stale.status).toBe(304)
    expect(waits).toHaveLength(1)
    await Promise.all(waits)
    expect(n).toBe(2)
    const fresh = await get(handler, { "if-none-match": first.headers.get("etag")! })
    expect(fresh.status).toBe(200)
    expect(await fresh.text()).toBe("body 2")
  })

  test("if-none-match compares weakly, reads lists and takes *", async () => {
    const handler = make()
    const etag = (await get(handler)).headers.get("etag")!
    const opaque = etag.slice(2)
    for (const value of [etag, opaque, `"other", ${etag}`, `W/"other",${opaque}`, "*"])
      expect((await get(handler, { "if-none-match": value })).status).toBe(304)
    for (const value of ['"other"', 'W/"other"', ""])
      expect((await get(handler, { "if-none-match": value })).status).toBe(200)
  })

  test("if-modified-since at or after last-modified gets 304; before gets 200", async () => {
    at(0)
    const handler = make()
    await get(handler)
    expect((await get(handler, { "if-modified-since": T0.toUTCString() })).status).toBe(304)
    expect((await get(handler, { "if-modified-since": new Date(T0.getTime() + 5000).toUTCString() })).status).toBe(304)
    expect((await get(handler, { "if-modified-since": new Date(T0.getTime() - 1000).toUTCString() })).status).toBe(200)
    expect((await get(handler, { "if-modified-since": "not a date" })).status).toBe(200)
  })

  test("if-none-match wins over if-modified-since", async () => {
    at(0)
    const handler = make()
    await get(handler)
    const response = await get(handler, { "if-none-match": '"other"', "if-modified-since": T0.toUTCString() })
    expect(response.status).toBe(200)
  })

  test("HEAD and GET entries keep their own etag, and HEAD gets 304 too", async () => {
    const handler = make()
    const etag = (await get(handler)).headers.get("etag")!
    const head = await runHandler(handler, event("/v", { method: "HEAD" }))
    expect(head.headers.get("etag")).toBe(etag)
    expect(await head.text()).toBe("")
    const matched = await runHandler(handler, event("/v", { method: "HEAD", headers: { "if-none-match": etag } }))
    expect(matched.status).toBe(304)
  })

  test("a draft request gets no etag from the cache and no 304", async () => {
    const handler = make()
    await get(handler)
    const draft = event("/v", { headers: { "if-none-match": "*" } })
    eventInternals(draft).draft = { buildId: "b", dev: false, path: "/", enabled: true }
    const response = await runHandler(handler, draft)
    expect([response.status, response.headers.has("etag")]).toEqual([200, false])
  })

  test("a private answer and a no-store answer get no etag and no 304", async () => {
    for (const control of ["private", "no-store"]) {
      const handler = cachedHandler(
        (e) => {
          e.response.headers.set("cache-control", control)
          return "x"
        },
        { maxAge: 60, base: freshBase() },
      )
      const response = await get(handler, { "if-none-match": "*" })
      expect([response.status, response.headers.has("etag")]).toEqual([200, false])
    }
  })

  test("a request without validators gets the full entry", async () => {
    const handler = make()
    await get(handler)
    const response = await get(handler)
    expect([response.status, await response.text()]).toEqual([200, "body"])
  })
})

describe("cache status", () => {
  const status = (response: Response, name = "x-hamur-cache") => response.headers.get(name)
  const make = (options: Partial<Parameters<typeof cachedHandler>[1]> = {}) => {
    let calls = 0
    const handler = cachedHandler(() => `body ${++calls}`, {
      maxAge: 10,
      swr: true,
      base: freshBase(),
      statusHeader: true,
      ...options,
    })
    return { handler, calls: () => calls }
  }
  const get = (
    handler: ReturnType<typeof cachedHandler>,
    init: RequestInit & { waits?: Promise<unknown>[] } = {},
    path = "/s",
  ) => runHandler(handler, event(path, init))

  test("the first request is MISS, the second HIT, and one past maxAge under swr is STALE", async () => {
    at(0)
    const waits: Promise<unknown>[] = []
    const { handler } = make()
    expect(status(await get(handler))).toBe("MISS")
    expect(status(await get(handler))).toBe("HIT")
    at(11)
    expect(status(await get(handler, { waits }))).toBe("STALE")
    await Promise.all(waits)
    expect(status(await get(handler))).toBe("HIT")
  })

  test("a stale entry past maxAge without swr is a MISS", async () => {
    at(0)
    const { handler } = make({ swr: false })
    await get(handler)
    at(11)
    expect(status(await get(handler))).toBe("MISS")
  })

  test("a HEAD request carries the header", async () => {
    at(0)
    const { handler } = make()
    expect(status(await get(handler, { method: "HEAD" }))).toBe("MISS")
    expect(status(await get(handler, { method: "HEAD" }))).toBe("HIT")
  })

  test("a matching validator is REVALIDATED, a stale one too", async () => {
    at(0)
    const waits: Promise<unknown>[] = []
    const { handler } = make()
    const first = await get(handler)
    const etag = first.headers.get("etag")!
    const second = await get(handler, { headers: { "if-none-match": etag } })
    expect([second.status, status(second)]).toEqual([304, "REVALIDATED"])
    at(11)
    const stale = await get(handler, { headers: { "if-none-match": etag }, waits })
    expect([stale.status, status(stale)]).toEqual([304, "REVALIDATED"])
    await Promise.all(waits)
  })

  test("a range request and a draft request are BYPASS and read and write nothing", async () => {
    at(0)
    const { handler, calls } = make()
    expect(status(await get(handler, { headers: { range: "bytes=0-3" } }))).toBe("BYPASS")
    const draft = event("/s")
    eventInternals(draft).draft = { buildId: "b", dev: false, path: "/", enabled: true }
    expect(status(await runHandler(handler, draft))).toBe("BYPASS")
    expect(calls()).toBe(2)
    expect(status(await get(handler))).toBe("MISS")
  })

  test("a POST gets no header", async () => {
    const { handler } = make()
    expect(status(await get(handler, { method: "POST" }))).toBeNull()
  })

  test("an answer that is not stored is MISS each time", async () => {
    at(0)
    const uncached = cachedHandler(
      (e) => {
        e.response.headers.set("set-cookie", "a=b")
        return "x"
      },
      { maxAge: 10, base: freshBase(), statusHeader: true },
    )
    expect([status(await get(uncached)), status(await get(uncached))]).toEqual(["MISS", "MISS"])
  })

  test("the status is not stored in the entry", async () => {
    at(0)
    const base = freshBase()
    const { handler } = make({ base })
    await get(handler)
    const keys = await useStorage(base).getKeys()
    for (const key of keys) expect(JSON.stringify(await useStorage(base).getItem(key))).not.toContain("x-hamur-cache")
  })

  test("a string names the header, false sends none, and without the option server.cache.statusHeader decides", async () => {
    at(0)
    expect(status(await get(make({ statusHeader: "x-cache" }).handler), "x-cache")).toBe("MISS")
    expect(status(await get(make({ statusHeader: false }).handler))).toBeNull()
    const plain = (statusHeader?: boolean | string) =>
      cachedHandler(() => "x", {
        maxAge: 10,
        base: freshBase(),
        ...(statusHeader === undefined ? {} : { statusHeader }),
      })
    try {
      expect(status(await get(plain()))).toBeNull()
      setCacheConfig({ statusHeader: true })
      expect(status(await get(plain()))).toBe("MISS")
      expect(status(await get(plain(false)))).toBeNull()
      setCacheConfig({ statusHeader: "x-c" })
      expect(status(await get(plain()), "x-c")).toBe("MISS")
    } finally {
      setCacheConfig()
    }
  })
})

describe("sendCacheControl", () => {
  test("a value that is not a boolean throws", () => {
    for (const [value, shown] of [
      ["yes", '"yes"'],
      [1, "1"],
      [null, "null"],
    ] as const) {
      expect(() =>
        cachedHandler(() => "x", { maxAge: 10, base: freshBase(), sendCacheControl: value as never }),
      ).toThrow(diagnostic("HAMUR_E2401", `defineCachedHandler sendCacheControl must be a boolean (got ${shown})`))
    }
  })
})

describe("allowQuery and allowCookies", () => {
  const seen: string[] = []
  const build = (options: Partial<CachedHandlerOptions>) => {
    seen.length = 0
    const cached = cachedHandler(
      (e) => {
        seen.push(`${e.url.search}|${new URL(e.request.url).search}|${e.request.headers.get("cookie") ?? ""}`)
        return { n: seen.length }
      },
      { maxAge: 60, base: freshBase(), ...options },
    )
    return (path: string, init?: RequestInit) => runHandler(cached, event(path, init))
  }

  test("a list keys on its names sorted, and the handler sees only them", async () => {
    const get = build({ allowQuery: ["page"] })
    const first = await (await get("/p?page=2&utm=x")).json()
    const second = await (await get("/p?utm=y&page=2")).json()
    expect(second).toEqual(first)
    expect(seen).toEqual(["?page=2|?page=2|"])
    expect(await (await get("/p?page=3")).json()).toEqual({ n: 2 })
  })

  test("a name's values keep request order, and a list is sorted and de-duplicated", async () => {
    const get = build({ allowQuery: ["b", "a", "a"] })
    await get("/p?b=2&x=1&a=1&b=1")
    expect(seen).toEqual(["?a=1&b=2&b=1|?a=1&b=2&b=1|"])
    await get("/p?a=1&b=1&b=2")
    expect(seen).toHaveLength(2)
    await get("/p?b=2&a=1&b=1")
    expect(seen).toHaveLength(2)
  })

  test("an empty list keys on the pathname", async () => {
    const get = build({ allowQuery: [] })
    await get("/p?a=1")
    await get("/p?b=2")
    await get("/p")
    expect(seen).toEqual(["||"])
  })

  test("true keeps the whole query string, as without the option", async () => {
    for (const options of [{ allowQuery: true as const }, {}]) {
      const get = build(options)
      await get("/p?a=1&b=2")
      await get("/p?b=2&a=1")
      expect(seen).toEqual(["?a=1&b=2|?a=1&b=2|", "?b=2&a=1|?b=2&a=1|"])
    }
  })

  test("HEAD is keyed and stripped the same way", async () => {
    const get = build({ allowQuery: ["page"] })
    await get("/p?page=1&utm=a")
    await get("/p?utm=b&page=1", { method: "HEAD" })
    await get("/p?page=1&utm=c", { method: "HEAD" })
    expect(seen).toEqual(["?page=1|?page=1|", "?page=1|?page=1|"])
  })

  test("the entry that invalidate(url) removes is the one of the allowed names", async () => {
    let runs = 0
    const cached = cachedHandler(() => ({ n: ++runs }), { maxAge: 60, base: freshBase(), allowQuery: ["page"] })
    await runHandler(cached, event("/p?page=1&utm=a"))
    await cached.invalidate("http://localhost/p?page=1&utm=zzz")
    expect(await (await runHandler(cached, event("/p?page=1"))).json()).toEqual({ n: 2 })
  })

  test("cookies: the same theme shares one entry and the handler never sees the session", async () => {
    const get = build({ allowCookies: ["theme"] })
    const a = await get("/p", { headers: { cookie: "session=a; theme=dark" } })
    const b = await get("/p", { headers: { cookie: "theme=dark; session=b; other=1" } })
    expect(await b.json()).toEqual(await a.json())
    expect(seen).toEqual(["||theme=dark"])
    await get("/p", { headers: { cookie: "theme=light" } })
    await get("/p", { headers: { cookie: "session=a" } })
    await get("/p")
    expect(seen).toEqual(["||theme=dark", "||theme=light", "||"])
  })

  test("cookies: a cookie order and a repeated name do not change the key", async () => {
    const get = build({ allowCookies: ["b", "a"] })
    await get("/p", { headers: { cookie: "b=2; a=1" } })
    await get("/p", { headers: { cookie: "a=1; b=2; a=9" } })
    expect(seen).toEqual(["||a=1; b=2"])
  })

  test("a Vary naming cookie is storable with allowCookies only", async () => {
    const count = async (options: Partial<CachedHandlerOptions>) => {
      let runs = 0
      const cached = cachedHandler(() => (++runs, new Response("x", { headers: { vary: "Cookie" } })), {
        maxAge: 60,
        base: freshBase(),
        ...options,
      })
      await runHandler(cached, event("/p"))
      await runHandler(cached, event("/p"))
      return runs
    }
    expect(await count({ allowCookies: ["theme"] })).toBe(1)
    expect(await count({})).toBe(2)
  })

  test("wrong values throw", () => {
    const base = freshBase()
    expect(() => cachedHandler(() => "x", { maxAge: 10, base, allowQuery: "page" as never })).toThrow(
      diagnostic("HAMUR_E2403", 'defineCachedHandler allowQuery must be true or an array of query names (got "page")'),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 10, base, allowQuery: false as never })).toThrow(
      diagnostic("HAMUR_E2403", "defineCachedHandler allowQuery must be true or an array of query names (got false)"),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 10, base, allowQuery: ["a", ""] })).toThrow(
      diagnostic(
        "HAMUR_E2403",
        'defineCachedHandler allowQuery must be true or an array of query names (got ["a",""])',
      ),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 10, base, allowCookies: "theme" as never })).toThrow(
      diagnostic("HAMUR_E2403", 'defineCachedHandler allowCookies must be an array of cookie names (got "theme")'),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 10, base, allowCookies: ["a b"] })).toThrow(
      diagnostic("HAMUR_E2403", 'defineCachedHandler allowCookies must be an array of cookie names (got ["a b"])'),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 10, base, allowCookies: ["theme"], varies: ["Cookie"] })).toThrow(
      diagnostic(
        "HAMUR_E2404",
        'allowCookies and varies: ["cookie"] cannot be set together; allowCookies already keys on the named cookies',
      ),
    )
  })
})

describe("expire, resolveKeys and the cache hooks", () => {
  const gate = () => {
    let open!: () => void
    const opened = new Promise<void>((resolve) => (open = resolve))
    return { open, opened }
  }
  const status = (response: Response) => response.headers.get("x-hamur-cache")
  const entries = async (base: string) =>
    Promise.all(
      (await useStorage(base).getKeys()).map(async (key) => [key, await useStorage(base).getItem(key)] as const),
    )

  test("expire on a function keeps the value: the next calls return it and one refresh runs", async () => {
    at(0)
    const base = freshBase()
    let calls = 0
    const release = gate()
    const fn = defineCachedFunction(
      async (_event: HamurEvent) => {
        const call = ++calls
        if (call === 2) await release.opened
        return call
      },
      { maxAge: 60, base, getKey: () => "k" },
    )
    expect(await fn(event("/"))).toBe(1)
    await fn.expire(event("/"))
    const [key] = await fn.resolveKeys(event("/"))
    expect(await useStorage(base).getItem(key!)).toMatchObject({ value: 1, expired: true })
    const waits: Promise<unknown>[] = []
    expect(await Promise.all([fn(event("/", { waits })), fn(event("/", { waits }))])).toEqual([1, 1])
    release.open()
    await Promise.all(waits)
    expect(calls).toBe(2)
    expect(await fn(event("/"))).toBe(2)
    expect(await useStorage(base).getItem(key!)).not.toHaveProperty("expired")
  })

  test("expire without swr makes the next call a miss; on a key with no entry it stores nothing", async () => {
    at(0)
    const base = freshBase()
    let calls = 0
    const fn = defineCachedFunction(async (id: number) => id * 10 + ++calls, { maxAge: 60, swr: false, base })
    expect(await fn(1)).toBe(11)
    await fn.expire(1)
    expect(await fn(1)).toBe(12)
    expect(await fn(1)).toBe(12)
    await fn.expire(2)
    expect(await useStorage(base).getKeys()).toEqual(await fn.resolveKeys(1))
  })

  test("expire on a handler marks its GET, HEAD and every varies entry of the URL, and no other", async () => {
    at(0)
    const base = freshBase()
    let calls = 0
    const handler = cachedHandler(() => `v${++calls}`, { maxAge: 60, base, varies: ["x-team"], statusHeader: true })
    await runHandler(handler, event("/e", { headers: { "x-team": "a" } }))
    await runHandler(handler, event("/e", { headers: { "x-team": "b" } }))
    await runHandler(handler, event("/e", { method: "HEAD" }))
    await runHandler(handler, event("/other"))
    await handler.expire("http://localhost/e")
    const [getPrefix, headPrefix] = await handler.resolveKeys("http://localhost/e")
    const stored = await entries(base)
    expect(
      stored
        .filter(([, entry]) => (entry as { expired?: true }).expired)
        .map(([key]) => key.startsWith(`${getPrefix}:`) || key.startsWith(`${headPrefix}:`)),
    ).toEqual([true, true, true])
    expect(stored).toHaveLength(4)
    const waits: Promise<unknown>[] = []
    const stale = await runHandler(handler, event("/e", { headers: { "x-team": "a" }, waits }))
    expect([await stale.text(), status(stale)]).toEqual(["v1", "STALE"])
    const head = await runHandler(handler, event("/e", { method: "HEAD", waits }))
    expect(status(head)).toBe("STALE")
    await Promise.all(waits)
    const fresh = await runHandler(handler, event("/e", { headers: { "x-team": "a" } }))
    expect(status(fresh)).toBe("HIT")
    expect(await fresh.text()).not.toBe("v1")
    expect(status(await runHandler(handler, event("/other")))).toBe("HIT")
  })

  test("resolveKeys gives a function's entry key and a handler's GET and HEAD prefixes", async () => {
    const base = freshBase()
    const fn = defineCachedFunction(async (id: number) => id, { maxAge: 60, base })
    await fn(7)
    const keys = await fn.resolveKeys(7)
    expect(keys).toEqual(await useStorage(base).getKeys())
    expect(keys[0]).toMatch(/^functions:[\w$-]+:[0-9a-f]{16}:[0-9a-f]{64}$/)
    expect(await fn.resolveKeys(8)).not.toEqual(keys)

    const handlerBase = freshBase()
    const handler = cachedHandler(() => "x", { maxAge: 60, base: handlerBase, varies: ["x-team"] })
    await runHandler(handler, event("/r?q=1", { headers: { "x-team": "a" } }))
    await runHandler(handler, event("/r?q=1", { headers: { "x-team": "b" } }))
    await runHandler(handler, event("/r?q=1", { method: "HEAD" }))
    const prefixes = await handler.resolveKeys("http://localhost/r?q=1")
    expect(prefixes).toHaveLength(2)
    expect(prefixes[0]).not.toBe(prefixes[1])
    for (const prefix of prefixes) expect(prefix).toMatch(/^handlers:[\w$-]+:[0-9a-f]{16}:[0-9a-f]{64}$/)
    const stored = await useStorage(handlerBase).getKeys()
    expect(stored.map((key) => prefixes.findIndex((prefix) => key.startsWith(`${prefix}:`))).sort()).toEqual([0, 0, 1])
  })

  test("an invalidate during a slow production leaves storage empty; its caller still gets the value", async () => {
    const base = freshBase()
    const entered = gate()
    const release = gate()
    let calls = 0
    const fn = defineCachedFunction(
      async () => {
        if (++calls === 1) {
          entered.open()
          await release.opened
        }
        return `late ${calls}`
      },
      { maxAge: 60, base },
    )
    const running = fn()
    await entered.opened
    await fn.invalidate()
    release.open()
    expect(await running).toBe("late 1")
    expect(await useStorage(base).getKeys()).toEqual([])
    expect(await fn()).toBe("late 2")

    const handlerBase = freshBase()
    const handlerEntered = gate()
    const handlerRelease = gate()
    const handler = cachedHandler(
      async () => {
        handlerEntered.open()
        await handlerRelease.opened
        return "slow"
      },
      { maxAge: 60, base: handlerBase },
    )
    const answer = runHandler(handler, event("/slow"))
    await handlerEntered.opened
    await handler.invalidate("http://localhost/slow")
    handlerRelease.open()
    expect(await (await answer)!.text()).toBe("slow")
    expect(await useStorage(handlerBase).getKeys()).toEqual([])
  })

  test("an expire during an in-flight refresh keeps the entry expired: the refresh's value is not stored", async () => {
    at(0)
    const base = freshBase()
    const entered = gate()
    const release = gate()
    let calls = 0
    const fn = defineCachedFunction(
      async (_event: HamurEvent) => {
        const call = ++calls
        if (call === 2) {
          entered.open()
          await release.opened
        }
        return call
      },
      { maxAge: 1, base, getKey: () => "k" },
    )
    expect(await fn(event("/"))).toBe(1)
    at(2)
    const waits: Promise<unknown>[] = []
    expect(await fn(event("/", { waits }))).toBe(1)
    await entered.opened
    await fn.expire(event("/"))
    release.open()
    await Promise.all(waits)
    const [key] = await fn.resolveKeys(event("/"))
    expect(await useStorage(base).getItem(key!)).toMatchObject({ value: 1, expired: true })
    const next: Promise<unknown>[] = []
    expect(await fn(event("/", { waits: next }))).toBe(1)
    await Promise.all(next)
    expect(calls).toBe(3)
    expect(await fn(event("/"))).toBe(3)
  })

  test("an invalidate between expire's read and its write wins: nothing is stored", async () => {
    const inner = memoryDriver()
    let pause: { reached: () => void; go: Promise<void> } | undefined
    const base = `cache-test-paused-${++mounts}`
    mountStorage(base, {
      getItem: async (key) => {
        const value = await inner.getItem(key)
        const held = pause
        pause = undefined
        if (held) {
          held.reached()
          await held.go
        }
        return value
      },
      setItem: (key, value, expires) => inner.setItem(key, value, expires),
      hasItem: (key) => inner.hasItem(key),
      removeItem: (key) => inner.removeItem(key),
      getKeys: (prefix) => inner.getKeys(prefix),
      clear: (prefix) => inner.clear(prefix),
      increment: (key, by, expires) => inner.increment!(key, by, expires),
    })
    try {
      let calls = 0
      const fn = defineCachedFunction(async () => ++calls, { maxAge: 60, base })
      expect(await fn()).toBe(1)
      const reached = gate()
      const go = gate()
      pause = { reached: reached.open, go: go.opened }
      const expiring = fn.expire()
      await reached.opened
      await fn.invalidate()
      go.open()
      await expiring
      expect(await useStorage(base).getKeys()).toEqual([])
      expect(await fn()).toBe(2)
    } finally {
      await unmountStorage(base)
    }
  })

  test("shouldInvalidateCache true removes the entry before the read, and a fill already running is not stored", async () => {
    const base = freshBase()
    const entered = gate()
    const release = gate()
    let calls = 0
    const fn = defineCachedFunction(
      async (id: string, _refresh: boolean) => {
        const call = ++calls
        if (call === 1) {
          entered.open()
          await release.opened
        }
        return `${id}${call}`
      },
      { maxAge: 60, base, getKey: (id) => id, shouldInvalidateCache: (_id, refresh) => refresh },
    )
    const first = fn("a", false)
    await entered.opened
    expect(await fn("a", true)).toBe("a2")
    release.open()
    expect(await first).toBe("a1")
    expect(await fn("a", false)).toBe("a2")
    expect(await fn("a", true)).toBe("a3")
    expect(await fn("a", false)).toBe("a3")
    expect(calls).toBe(3)
  })

  test("shouldInvalidateCache on a handler gets the real event and drops that request's entry", async () => {
    at(0)
    let calls = 0
    const handler = cachedHandler(() => `h${++calls}`, {
      maxAge: 60,
      base: freshBase(),
      statusHeader: true,
      shouldInvalidateCache: async (e) => e.request.headers.get("x-refresh") === "1",
    })
    expect(await (await runHandler(handler, event("/i")))!.text()).toBe("h1")
    expect(await (await runHandler(handler, event("/i")))!.text()).toBe("h1")
    const refreshed = await runHandler(handler, event("/i", { headers: { "x-refresh": "1" } }))
    expect([await refreshed.text(), status(refreshed)]).toEqual(["h2", "MISS"])
    const hit = await runHandler(handler, event("/i"))
    expect([await hit.text(), status(hit)]).toEqual(["h2", "HIT"])
  })

  test("getMaxAge: (e) => e.value.ttl sets the entry's lifetime", async () => {
    at(0)
    let calls = 0
    const fn = defineCachedFunction(async (ttl: number) => ({ ttl, n: ++calls }), {
      maxAge: 60,
      swr: false,
      base: freshBase(),
      getMaxAge: (e) => e.value.ttl,
    })
    expect((await fn(5)).n).toBe(1)
    at(4.999)
    expect((await fn(5)).n).toBe(1)
    at(5)
    expect((await fn(5)).n).toBe(2)
  })

  test("getMaxAge of a handler reads the stored answer; a shorter cacheLife in the fill wins", async () => {
    at(0)
    let calls = 0
    const byHeader = cachedHandler(
      (e) => {
        e.response.headers.set("x-ttl", "3")
        return String(++calls)
      },
      {
        maxAge: 60,
        swr: false,
        base: freshBase(),
        getMaxAge: (entry) =>
          Number(new Headers((entry.value as { headers: [string, string][] }).headers).get("x-ttl")),
      },
    )
    await runHandler(byHeader, event("/t"))
    at(2.999)
    expect(await (await runHandler(byHeader, event("/t")))!.text()).toBe("1")
    at(3)
    expect(await (await runHandler(byHeader, event("/t")))!.text()).toBe("2")

    at(0)
    let lifeCalls = 0
    const shorter = cachedHandler(
      (e) => {
        cacheLife(e, { maxAge: 2 })
        return String(++lifeCalls)
      },
      { maxAge: 60, swr: false, base: freshBase(), getMaxAge: () => 5 },
    )
    await runHandler(shorter, event("/l"))
    at(2)
    expect(await (await runHandler(shorter, event("/l")))!.text()).toBe("2")

    at(0)
    let maxAgeCalls = 0
    const longer = cachedHandler(
      (e) => {
        cacheLife(e, { maxAge: 2 })
        return String(++maxAgeCalls)
      },
      { maxAge: 60, swr: false, base: freshBase(), getMaxAge: () => 1 },
    )
    await runHandler(longer, event("/m"))
    at(1)
    expect(await (await runHandler(longer, event("/m")))!.text()).toBe("2")
  })

  test("a getMaxAge value that is not a positive number, a promise included, keeps maxAge; a throw is reported and keeps it too", async () => {
    const hooks = [
      () => 0,
      () => -1,
      () => Number.NaN,
      () => Number.POSITIVE_INFINITY,
      () => "5",
      () => Promise.resolve(5),
      () => {
        throw new Error("ttl unreadable")
      },
    ] as unknown as Array<() => number>
    const errors = spyOn(console, "error").mockImplementation(() => {})
    try {
      for (const getMaxAge of hooks) {
        at(0)
        let calls = 0
        const fn = defineCachedFunction(async () => ++calls, { maxAge: 60, swr: false, base: freshBase(), getMaxAge })
        expect(await fn()).toBe(1)
        at(59)
        expect(await fn()).toBe(1)
        at(60)
        expect(await fn()).toBe(2)
      }
      expect(errors).toHaveBeenCalled()
      expect(String(errors.mock.calls.flat().join(" "))).toContain("ttl unreadable")
    } finally {
      errors.mockRestore()
    }
  })

  test("shouldBypassCache true runs the handler each time on the real event, leaves storage untouched and answers BYPASS on GET and HEAD", async () => {
    at(0)
    const base = freshBase()
    let calls = 0
    const handler = cachedHandler((e) => `b${++calls}:${e.request.headers.get("x-preview")}`, {
      maxAge: 60,
      base,
      statusHeader: true,
      shouldBypassCache: (e) => e.request.headers.get("x-preview") === "1",
    })
    const first = await runHandler(handler, event("/b", { headers: { "x-preview": "1" } }))
    expect([await first.text(), status(first)]).toEqual(["b1:1", "BYPASS"])
    const second = await runHandler(handler, event("/b", { headers: { "x-preview": "1" } }))
    expect([await second.text(), status(second)]).toEqual(["b2:1", "BYPASS"])
    expect(status(await runHandler(handler, event("/b", { method: "HEAD", headers: { "x-preview": "1" } })))).toBe(
      "BYPASS",
    )
    expect(calls).toBe(3)
    expect(await useStorage(base).getKeys()).toEqual([])
    const plain = await runHandler(handler, event("/b"))
    expect([await plain.text(), status(plain)]).toEqual(["b4:null", "MISS"])
  })

  test("shouldBypassCache on a function gets the arguments and may answer with a promise", async () => {
    const base = freshBase()
    let calls = 0
    const fn = defineCachedFunction(async (id: string) => `${id}${++calls}`, {
      maxAge: 60,
      base,
      shouldBypassCache: async (id) => id === "live",
    })
    expect([await fn("live"), await fn("live")]).toEqual(["live1", "live2"])
    expect(await useStorage(base).getKeys()).toEqual([])
    expect([await fn("x"), await fn("x")]).toEqual(["x3", "x3"])
  })

  test("a hook that throws fails the call and stores nothing; one that gives no boolean is a TypeError", async () => {
    const base = freshBase()
    let calls = 0
    const throwing = defineCachedFunction(async () => ++calls, {
      maxAge: 60,
      base,
      shouldBypassCache: () => {
        throw new Error("hook down")
      },
    })
    await expect(throwing()).rejects.toThrow("hook down")
    expect(calls).toBe(0)
    expect(await useStorage(base).getKeys()).toEqual([])

    const handler = cachedHandler(() => "x", {
      maxAge: 60,
      base: freshBase(),
      shouldBypassCache: (() => "yes") as never,
    })
    await expect(runHandler(handler, event("/n"))).rejects.toThrow(
      diagnostic("HAMUR_E2399", 'defineCachedHandler shouldBypassCache must return a boolean (got "yes")'),
    )
    const fn = defineCachedFunction(async () => 1, {
      maxAge: 60,
      base: freshBase(),
      shouldInvalidateCache: (async () => undefined) as never,
    })
    await expect(fn()).rejects.toThrow(
      diagnostic("HAMUR_E2399", "defineCachedFunction shouldInvalidateCache must return a boolean (got undefined)"),
    )
  })

  test("a hook that is not a function is a TypeError at definition", () => {
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, getMaxAge: 5 as never })).toThrow(
      diagnostic("HAMUR_E2400", "defineCachedFunction getMaxAge must be a function (got 5)"),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 1, shouldBypassCache: true as never })).toThrow(
      diagnostic("HAMUR_E2400", "defineCachedHandler shouldBypassCache must be a function (got true)"),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 1, shouldInvalidateCache: "yes" as never })).toThrow(
      diagnostic("HAMUR_E2400", 'defineCachedHandler shouldInvalidateCache must be a function (got "yes")'),
    )
  })
})

describe("validate, transform, serialize and shouldCache", () => {
  const gate = () => {
    let open!: () => void
    const opened = new Promise<void>((resolve) => (open = resolve))
    return { open, opened }
  }
  const quiet = () => spyOn(console, "error").mockImplementation(() => {})
  const logged = (spy: ReturnType<typeof quiet>) => spy.mock.calls.flat().join(" ")

  test("validate false makes an entry a miss that the fill replaces; true is a hit", async () => {
    at(0)
    const base = freshBase()
    let calls = 0
    let version = 1
    const seen: unknown[] = []
    const fn = defineCachedFunction(async () => ({ n: ++calls, version }), {
      maxAge: 60,
      base,
      validate: (entry) => (seen.push(entry.value), entry.value.version === version),
    })
    expect(await fn()).toEqual({ n: 1, version: 1 })
    expect(await fn()).toEqual({ n: 1, version: 1 })
    expect(seen).toEqual([{ n: 1, version: 1 }])
    version = 2
    expect(await fn()).toEqual({ n: 2, version: 2 })
    expect(await fn()).toEqual({ n: 2, version: 2 })
    expect(calls).toBe(2)
  })

  test("validate sees the entry as read, mtime and life included, after deserialize", async () => {
    at(0)
    const entries: Array<{ value: unknown; mtime: number }> = []
    const fn = defineCachedFunction(async () => 5, {
      maxAge: 60,
      base: freshBase(),
      serialize: (value) => `n${value}`,
      deserialize: (stored) => Number(String(stored).slice(1)),
      validate: (entry) => (entries.push({ value: entry.value, mtime: entry.mtime }), true),
    })
    await fn()
    at(10)
    expect(await fn()).toBe(5)
    expect(entries).toEqual([{ value: 5, mtime: T0.getTime() }])
  })

  test("validate on a handler gets the stored answer and a false one refills the entry", async () => {
    at(0)
    let calls = 0
    const handler = cachedHandler(() => `v${++calls}`, {
      maxAge: 60,
      base: freshBase(),
      statusHeader: true,
      validate: (entry) => entry.value.status === 200 && calls < 2,
    })
    const first = await runHandler(handler, event("/v"))
    expect([await first.text(), first.headers.get("x-hamur-cache")]).toEqual(["v1", "MISS"])
    const second = await runHandler(handler, event("/v"))
    expect([await second.text(), second.headers.get("x-hamur-cache")]).toEqual(["v1", "HIT"])
    calls = 2
    const third = await runHandler(handler, event("/v"))
    expect([await third.text(), third.headers.get("x-hamur-cache")]).toEqual(["v3", "MISS"])
  })

  test("a validate that throws is a miss and a cache error; one that gives no boolean fails the call and leaves nothing stuck", async () => {
    const errors = quiet()
    try {
      let broken = true
      let calls = 0
      const throwing = defineCachedFunction(async () => ++calls, {
        maxAge: 60,
        base: freshBase(),
        validate: () => {
          if (broken) throw new Error("validate down")
          return true
        },
      })
      expect(await throwing()).toBe(1)
      expect(await throwing()).toBe(2)
      expect(logged(errors)).toContain("validate down")
      broken = false
      expect(await throwing()).toBe(2)

      let answer: unknown = "yes"
      let runs = 0
      const silly = defineCachedFunction(async () => ++runs, {
        maxAge: 60,
        base: freshBase(),
        validate: (() => answer) as never,
      })
      expect(await silly()).toBe(1)
      await expect(silly()).rejects.toThrow(
        diagnostic("HAMUR_E2399", 'defineCachedFunction validate must return a boolean (got "yes")'),
      )
      answer = Promise.resolve(true)
      await expect(silly()).rejects.toThrow("defineCachedFunction validate must return a boolean")
      answer = true
      expect(await silly()).toBe(1)
      expect(runs).toBe(1)

      const handler = cachedHandler(() => "x", { maxAge: 60, base: freshBase(), validate: (() => undefined) as never })
      await runHandler(handler, event("/q"))
      await expect(runHandler(handler, event("/q"))).rejects.toThrow(
        diagnostic("HAMUR_E2399", "defineCachedHandler validate must return a boolean (got undefined)"),
      )
    } finally {
      errors.mockRestore()
    }
  })

  test("transform gets the entry and hit, stale or miss, and what it returns is what the caller gets; storage keeps the original", async () => {
    at(0)
    const base = freshBase()
    const refresh = gate()
    let calls = 0
    const infos: string[] = []
    const fn = defineCachedFunction(
      async (_event: HamurEvent) => {
        const n = ++calls
        if (n === 2) await refresh.opened
        return { n }
      },
      {
        maxAge: 5,
        base,
        getKey: () => "k",
        transform: (entry, { status }) => (
          infos.push(`${status}:${entry.value.n}:${entry.mtime}`),
          { n: entry.value.n * 10 }
        ),
      },
    )
    const waits: Promise<unknown>[] = []
    expect(await fn(event("/", { waits }))).toEqual({ n: 10 })
    expect(await fn(event("/", { waits }))).toEqual({ n: 10 })
    at(6)
    expect(await fn(event("/", { waits }))).toEqual({ n: 10 })
    expect(infos).toEqual([`miss:1:${T0.getTime()}`, `hit:1:${T0.getTime()}`, `stale:1:${T0.getTime()}`])
    expect(
      ((await useStorage(base).getItem((await useStorage(base).getKeys())[0]!)) as { value: unknown }).value,
    ).toEqual({ n: 1 })
    refresh.open()
    await Promise.all(waits)
    expect(await fn(event("/", { waits }))).toEqual({ n: 20 })
  })

  test("a transform that throws fails that call only: the entry is stored and the next call is a hit", async () => {
    let calls = 0
    let fail = true
    const fn = defineCachedFunction(async () => ++calls, {
      maxAge: 60,
      base: freshBase(),
      transform: (entry) => {
        if (fail) throw new Error("transform down")
        return entry.value
      },
    })
    await expect(fn()).rejects.toThrow("transform down")
    fail = false
    expect(await fn()).toBe(1)
    expect(calls).toBe(1)
  })

  test("serialize gives what storage holds, deserialize gives the value back, and a transform sees the value", async () => {
    at(0)
    const base = freshBase()
    let calls = 0
    const fn = defineCachedFunction(async () => ({ at: new Date(T0.getTime() + ++calls) }), {
      maxAge: 60,
      base,
      serialize: (value) => value.at.toISOString(),
      deserialize: (stored) => ({ at: new Date(stored as string) }),
    })
    const first = await fn()
    expect(first.at).toBeInstanceOf(Date)
    const second = await fn()
    expect(second.at).toBeInstanceOf(Date)
    expect(second.at.getTime()).toBe(first.at.getTime())
    expect(calls).toBe(1)
    const [key] = await useStorage(base).getKeys()
    expect(await useStorage(base).getItem(key!)).toEqual({ value: "2026-01-01T00:00:00.001Z", mtime: T0.getTime() })
  })

  test("a serialize that throws is a cache error: the caller still gets the value, nothing is stored and the next call fills", async () => {
    const errors = quiet()
    try {
      const base = freshBase()
      let calls = 0
      let broken = true
      const fn = defineCachedFunction(async () => ++calls, {
        maxAge: 60,
        base,
        serialize: (value) => {
          if (broken) throw new Error("serialize down")
          return value
        },
      })
      expect(await fn()).toBe(1)
      expect(await useStorage(base).getKeys()).toEqual([])
      expect(logged(errors)).toContain("serialize down")
      broken = false
      expect(await fn()).toBe(2)
      expect(await fn()).toBe(2)
    } finally {
      errors.mockRestore()
    }
  })

  test("a deserialize that throws on an entry is a miss and a cache error", async () => {
    const errors = quiet()
    try {
      let calls = 0
      const fn = defineCachedFunction(async () => ++calls, {
        maxAge: 60,
        base: freshBase(),
        deserialize: () => {
          throw new Error("bad entry")
        },
      })
      expect(await fn()).toBe(1)
      expect(await fn()).toBe(2)
      expect(logged(errors)).toContain("bad entry")
    } finally {
      errors.mockRestore()
    }
  })

  test("shouldCache false stores nothing, the response still answers, and GET and HEAD carry the same headers", async () => {
    const base = freshBase()
    let calls = 0
    const seen: Array<[number, string | null, HamurEvent]> = []
    const handler = cachedHandler(
      () => new Response(`b${++calls}`, { headers: { "x-kind": calls > 1 ? "skip" : "keep" } }),
      {
        maxAge: 60,
        base,
        statusHeader: true,
        shouldCache: async (response, e) => (
          seen.push([response.status, response.headers.get("x-kind"), e]),
          (await response.text()).length > 0 && response.headers.get("x-kind") === "keep"
        ),
      },
    )
    const stored = event("/s")
    const first = await runHandler(handler, stored)
    expect([await first.text(), first.headers.get("x-hamur-cache")]).toEqual(["b1", "MISS"])
    expect(seen[0]![2]).toBe(stored)
    expect((await runHandler(handler, event("/s"))).headers.get("x-hamur-cache")).toBe("HIT")
    await handler.invalidate("http://localhost/s")
    const skipped = await runHandler(handler, event("/s"))
    expect([await skipped.text(), skipped.headers.get("x-kind")]).toEqual(["b2", "skip"])
    expect(await useStorage(base).getKeys()).toEqual([])
    const again = await runHandler(handler, event("/s"))
    expect(await again.text()).toBe("b3")

    const head = await runHandler(handler, event("/s", { method: "HEAD" }))
    const get = await runHandler(handler, event("/s"))
    expect([...head.headers].filter(([name]) => name !== "x-hamur-cache")).toEqual(
      [...get.headers].filter(([name]) => name !== "x-hamur-cache"),
    )
  })

  test("shouldCache runs after the built-in checks: an answer that is not storable never reaches it", async () => {
    let asked = 0
    const handler = cachedHandler(() => new Response("c", { headers: { "set-cookie": "a=1" } }), {
      maxAge: 60,
      base: freshBase(),
      shouldCache: () => (asked++, true),
    })
    await runHandler(handler, event("/c"))
    const teapot = cachedHandler(() => new Response("t", { status: 418 }), {
      maxAge: 60,
      base: freshBase(),
      shouldCache: () => (asked++, true),
    })
    await runHandler(teapot, event("/t"))
    expect(asked).toBe(0)
  })

  test("concurrent requests of an answer shouldCache refuses each run the handler, and the dedupe is clear afterwards", async () => {
    const hold = gate()
    let calls = 0
    let refuse = true
    const handler = cachedHandler(
      async () => {
        const n = ++calls
        if (n === 1) await hold.opened
        return `r${n}`
      },
      { maxAge: 60, base: freshBase(), shouldCache: () => !refuse },
    )
    const both = Promise.all([runHandler(handler, event("/d")), runHandler(handler, event("/d"))])
    await Bun.sleep(0)
    hold.open()
    const texts = await Promise.all((await both).map((response) => response.text()))
    expect(texts.sort()).toEqual(["r1", "r2"])
    refuse = false
    expect(await (await runHandler(handler, event("/d"))).text()).toBe("r3")
    expect(await (await runHandler(handler, event("/d"))).text()).toBe("r3")
  })

  test("a shouldCache that throws or gives no boolean counts as false, is a cache error and leaves nothing stuck", async () => {
    const errors = quiet()
    try {
      const base = freshBase()
      let calls = 0
      let mode: "throw" | "yes" | "ok" = "throw"
      const handler = cachedHandler(() => `s${++calls}`, {
        maxAge: 60,
        base,
        shouldCache: (() => {
          if (mode === "throw") throw new Error("shouldCache down")
          return mode === "yes" ? "yes" : true
        }) as never,
      })
      expect(await (await runHandler(handler, event("/e"))).text()).toBe("s1")
      expect(logged(errors)).toContain("shouldCache down")
      mode = "yes"
      expect(await (await runHandler(handler, event("/e"))).text()).toBe("s2")
      expect(logged(errors)).toContain('defineCachedHandler shouldCache must return a boolean (got \\"yes\\")')
      expect(await useStorage(base).getKeys()).toEqual([])
      mode = "ok"
      expect(await (await runHandler(handler, event("/e"))).text()).toBe("s3")
      expect(await (await runHandler(handler, event("/e"))).text()).toBe("s3")
    } finally {
      errors.mockRestore()
    }
  })

  test("the new options that are not functions are a TypeError at definition", () => {
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, validate: 1 as never })).toThrow(
      diagnostic("HAMUR_E2400", "defineCachedFunction validate must be a function (got 1)"),
    )
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, transform: "x" as never })).toThrow(
      diagnostic("HAMUR_E2400", 'defineCachedFunction transform must be a function (got "x")'),
    )
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, serialize: true as never })).toThrow(
      diagnostic("HAMUR_E2400", "defineCachedFunction serialize must be a function (got true)"),
    )
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, deserialize: {} as never })).toThrow(
      diagnostic("HAMUR_E2400", "defineCachedFunction deserialize must be a function (got {})"),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 1, validate: 2 as never })).toThrow(
      diagnostic("HAMUR_E2400", "defineCachedHandler validate must be a function (got 2)"),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 1, shouldCache: false as never })).toThrow(
      diagnostic("HAMUR_E2400", "defineCachedHandler shouldCache must be a function (got false)"),
    )
  })
})

describe("maxEntrySize", () => {
  afterEach(() => setCacheConfig())
  const MB = 1024 * 1024
  const gate = () => {
    let open!: () => void
    const opened = new Promise<void>((resolve) => (open = resolve))
    return { opened, open }
  }

  function mountMemory(maxBytes?: number): { base: string; driver: ReturnType<typeof memoryDriver> } {
    const base = `cache-test-${++mounts}`
    const driver = memoryDriver(maxBytes === undefined ? {} : { maxBytes })
    mountStorage(base, driver)
    return { base, driver }
  }

  test("a 10 MB answer with a content-length under a 1 MB cap goes through and the memory driver stays empty", async () => {
    const { base, driver } = mountMemory()
    let calls = 0
    const big = new Uint8Array(10 * MB).fill(7)
    const handler = cachedHandler(
      () => (calls++, new Response(big, { headers: { "content-length": String(big.byteLength) } })),
      { maxAge: 60, base, maxEntrySize: MB, statusHeader: true },
    )
    const response = await runHandler(handler, event("/big"))
    expect(response.headers.get("x-hamur-cache")).toBe("MISS")
    expect((await response.arrayBuffer()).byteLength).toBe(10 * MB)
    expect(driver.size).toBe(0)
    expect(driver.bytes).toBe(0)
    await (await runHandler(handler, event("/big"))).arrayBuffer()
    expect(calls).toBe(2)
  })

  test("a streamed body with no length that passes the cap while read reaches the client whole and is not stored", async () => {
    const { base, driver } = mountMemory()
    const chunk = new Uint8Array(400).fill(1)
    let pulled = 0
    const handler = cachedHandler(
      () =>
        new Response(
          new ReadableStream<Uint8Array>({
            pull(controller) {
              if (pulled++ < 5) controller.enqueue(chunk)
              else controller.close()
            },
          }),
          { headers: { "x-kind": "stream" } },
        ),
      { maxAge: 60, base, maxEntrySize: 1000 },
    )
    const response = await runHandler(handler, event("/s"))
    expect(response.headers.get("x-kind")).toBe("stream")
    expect((await response.arrayBuffer()).byteLength).toBe(2000)
    expect(driver.size).toBe(0)
  })

  test("a body within the cap is stored and answers the next request", async () => {
    const { base, driver } = mountMemory()
    let calls = 0
    const handler = cachedHandler(() => `n${++calls}`.padEnd(100, "x"), {
      maxAge: 60,
      base,
      maxEntrySize: 100,
      statusHeader: true,
    })
    await (await runHandler(handler, event("/ok"))).text()
    expect(driver.size).toBeGreaterThan(0)
    const again = await runHandler(handler, event("/ok"))
    expect([again.headers.get("x-hamur-cache"), (await again.text()).slice(0, 2), calls]).toEqual(["HIT", "n1", 1])
  })

  test("the default is half the memory mount's maxBytes; a mount without a cap has none", async () => {
    const capped = mountMemory(2000)
    const handler = (base: string, size: number) => cachedHandler(() => "x".repeat(size), { maxAge: 60, base })
    await (await runHandler(handler(capped.base, 1001), event("/a"))).text()
    expect(capped.driver.size).toBe(0)
    await (await runHandler(handler(capped.base, 900), event("/b"))).text()
    expect(capped.driver.size).toBe(1)
    const open = mountMemory()
    await (await runHandler(handler(open.base, 200_000), event("/c"))).text()
    expect(open.driver.size).toBe(1)
  })

  test("server.cache.defaults.maxEntrySize applies, and the option wins over it", async () => {
    setCacheConfig({ defaults: { maxEntrySize: 50 } })
    const { base, driver } = mountMemory()
    const body = "y".repeat(80)
    await (
      await runHandler(
        cachedHandler(() => body, { maxAge: 60, base }),
        event("/d"),
      )
    ).text()
    expect(driver.size).toBe(0)
    await (
      await runHandler(
        cachedHandler(() => body, { maxAge: 60, base, maxEntrySize: 500 }),
        event("/e"),
      )
    ).text()
    expect(driver.size).toBe(1)
  })

  test("requests that waited for an over-cap fill run the handler themselves", async () => {
    const { base } = mountMemory()
    const hold = gate()
    let calls = 0
    const handler = cachedHandler(
      async () => {
        const n = ++calls
        if (n === 1) await hold.opened
        return `${n}`.padEnd(200, "z")
      },
      { maxAge: 60, base, maxEntrySize: 100 },
    )
    const both = Promise.all([runHandler(handler, event("/w")), runHandler(handler, event("/w"))])
    await Bun.sleep(0)
    hold.open()
    const texts = await Promise.all((await both).map((response) => response.text()))
    expect(texts.map((text) => text[0]).sort()).toEqual(["1", "2"])
  })

  test("a value that is not a positive integer is a TypeError", () => {
    for (const value of [0, -1, 1.5, Number.NaN, "10" as never]) {
      expect(() => cachedHandler(() => "x", { maxAge: 1, maxEntrySize: value })).toThrow(DiagnosticError)
    }
    expect(() => cachedHandler(() => "x", { maxAge: 1, maxEntrySize: 0 })).toThrow(
      diagnostic("HAMUR_E2387", "defineCachedHandler maxEntrySize must be a positive integer of bytes (got 0)"),
    )
  })
})

describe("streamFill", () => {
  const encoder = new TextEncoder()
  const decoder = new TextDecoder()
  const gate = () => {
    let open!: () => void
    const opened = new Promise<void>((resolve) => (open = resolve))
    return { opened, open }
  }
  const text = (read: { done: boolean; value?: Uint8Array }) => (read.done ? undefined : decoder.decode(read.value))

  function mountMemory(): { base: string; driver: ReturnType<typeof memoryDriver> } {
    const base = `cache-test-${++mounts}`
    const driver = memoryDriver()
    mountStorage(base, driver)
    return { base, driver }
  }

  /** `first` at once, then, once `hold` opens, `rest` and the end, or `error`. */
  function gated(first: string[], hold: Promise<void>, rest: string[], error?: Error): Response {
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          for (const chunk of first) controller.enqueue(encoder.encode(chunk))
        },
        async pull(controller) {
          await hold
          if (error) return controller.error(error)
          for (const chunk of rest) controller.enqueue(encoder.encode(chunk))
          controller.close()
        },
      }),
      { headers: { "content-type": "text/plain" } },
    )
  }

  test("the filling request gets the first chunk before the body ends, and the whole body is stored once it does", async () => {
    const { base, driver } = mountMemory()
    const hold = gate()
    let calls = 0
    const handler = cachedHandler(() => (calls++, gated(["a"], hold.opened, ["b"])), {
      maxAge: 60,
      base,
      streamFill: true,
      statusHeader: true,
    })
    const waits: Promise<unknown>[] = []
    const response = await runHandler(handler, event("/s", { waits }))
    expect(response.headers.get("x-hamur-cache")).toBe("MISS")
    const reader = response.body!.getReader()
    expect(text(await reader.read())).toBe("a")
    expect(driver.size).toBe(0)
    hold.open()
    expect(text(await reader.read())).toBe("b")
    expect((await reader.read()).done).toBe(true)
    await Promise.all(waits)
    expect(driver.size).toBe(1)
    const again = await runHandler(handler, event("/s"))
    expect([again.headers.get("x-hamur-cache"), await again.text(), calls]).toEqual(["HIT", "ab", 1])
  })

  test("the streamed answer carries no etag the cache would compute from the body; the stored entry does", async () => {
    const { base } = mountMemory()
    const hold = gate()
    hold.open()
    const handler = cachedHandler(() => gated(["a"], hold.opened, ["b"]), { maxAge: 60, base, streamFill: true })
    const waits: Promise<unknown>[] = []
    const response = await runHandler(handler, event("/e", { waits }))
    expect([response.headers.get("etag"), response.headers.get("last-modified")]).toEqual([null, null])
    expect(await response.text()).toBe("ab")
    await Promise.all(waits)
    const again = await runHandler(handler, event("/e"))
    expect(again.headers.get("etag")).toMatch(/^W\/"[0-9a-f]{32}"$/)
    expect(again.headers.get("last-modified")).not.toBeNull()
  })

  test("a request that comes during the fill waits for the stored entry and the handler runs once", async () => {
    const { base } = mountMemory()
    const hold = gate()
    let calls = 0
    const handler = cachedHandler(() => (calls++, gated(["a"], hold.opened, ["b"])), {
      maxAge: 60,
      base,
      streamFill: true,
    })
    const waits: Promise<unknown>[] = []
    const owner = await runHandler(handler, event("/c", { waits }))
    let waited = false
    const waiter = runHandler(handler, event("/c")).then((response) => ((waited = true), response))
    const reader = owner.body!.getReader()
    expect(text(await reader.read())).toBe("a")
    expect(waited).toBe(false)
    hold.open()
    expect(await (await waiter).text()).toBe("ab")
    expect(text(await reader.read())).toBe("b")
    await Promise.all(waits)
    expect(calls).toBe(1)
  })

  test("a body that errors mid-stream stores none of it and errors only the filling request; a later request's own fill may store its answer", async () => {
    const { base } = mountMemory()
    const hold = gate()
    let calls = 0
    const handler = cachedHandler(() => (++calls === 1 ? gated(["a"], hold.opened, [], new Error("boom")) : "fine"), {
      maxAge: 60,
      base,
      streamFill: true,
    })
    const waits: Promise<unknown>[] = []
    const owner = await runHandler(handler, event("/f", { waits }))
    const waiter = runHandler(handler, event("/f"))
    const reader = owner.body!.getReader()
    expect(text(await reader.read())).toBe("a")
    hold.open()
    await expect(reader.read()).rejects.toThrow("boom")
    expect(await (await waiter).text()).toBe("fine")
    await Promise.all(waits)
    expect(calls).toBe(2)
    // the second request joins the failed fill and runs the handler unstored, or comes after it ended and fills the entry with "fine"
    const storage = useStorage(base)
    for (const key of await storage.getKeys()) {
      const entry = (await storage.getItem(key)) as { value: { body: Uint8Array } }
      expect(decoder.decode(entry.value.body)).toBe("fine")
    }
  })

  test("passing maxEntrySize stops storing, lets waiters go, and the filling request still gets the whole body", async () => {
    const { base, driver } = mountMemory()
    const hold = gate()
    let calls = 0
    const handler = cachedHandler(() => (++calls === 1 ? gated(["ab", "cd"], hold.opened, ["ef"]) : "xxxxx"), {
      maxAge: 60,
      base,
      streamFill: true,
      maxEntrySize: 3,
    })
    const waits: Promise<unknown>[] = []
    const owner = runHandler(handler, event("/m", { waits }))
    const waiter = runHandler(handler, event("/m"))
    expect(await (await waiter).text()).toBe("xxxxx")
    hold.open()
    expect(await (await owner).text()).toBe("abcdef")
    await Promise.all(waits)
    expect(driver.size).toBe(0)
  })

  test("invalidate during a stream fill leaves it unstored", async () => {
    const { base, driver } = mountMemory()
    const hold = gate()
    let calls = 0
    const handler = cachedHandler(() => (calls++, gated(["a"], hold.opened, ["b"])), {
      maxAge: 60,
      base,
      streamFill: true,
      statusHeader: true,
    })
    const waits: Promise<unknown>[] = []
    const owner = await runHandler(handler, event("/i", { waits }))
    await handler.invalidate("http://localhost/i")
    hold.open()
    expect(await owner.text()).toBe("ab")
    await Promise.all(waits)
    expect(driver.size).toBe(0)
    const again = await runHandler(handler, event("/i"))
    expect([again.headers.get("x-hamur-cache"), calls]).toEqual(["MISS", 2])
    await again.text()
  })

  test("the fill goes on when the filling request cancels its body, so the entry is still stored", async () => {
    const { base, driver } = mountMemory()
    const hold = gate()
    const handler = cachedHandler(() => gated(["a"], hold.opened, ["b"]), {
      maxAge: 60,
      base,
      streamFill: true,
      statusHeader: true,
    })
    const waits: Promise<unknown>[] = []
    const owner = await runHandler(handler, event("/x", { waits }))
    const reader = owner.body!.getReader()
    expect(text(await reader.read())).toBe("a")
    await reader.cancel()
    hold.open()
    await Promise.all(waits)
    expect(driver.size).toBe(1)
    const again = await runHandler(handler, event("/x"))
    expect([again.headers.get("x-hamur-cache"), await again.text()]).toEqual(["HIT", "ab"])
  })

  test("without streamFill the first request waits for the whole body, as before", async () => {
    const { base } = mountMemory()
    const hold = gate()
    const handler = cachedHandler(() => gated(["a"], hold.opened, ["b"]), { maxAge: 60, base })
    let answered = false
    const response = runHandler(handler, event("/n")).then((found) => ((answered = true), found))
    const probe = cachedHandler(() => "p", { maxAge: 60, base })
    await (await runHandler(probe, event("/p"))).text()
    expect(answered).toBe(false)
    hold.open()
    expect(await (await response).text()).toBe("ab")
  })

  /** A body that sends `first` and then never sends again; `cancelled` resolves with the reason it is cancelled with. */
  function stalled(first: string[]): { response: () => Response; cancelled: Promise<unknown> } {
    let cancel!: (reason: unknown) => void
    const cancelled = new Promise<unknown>((resolve) => (cancel = resolve))
    const response = () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            for (const chunk of first) controller.enqueue(encoder.encode(chunk))
          },
          pull: () => new Promise<void>(() => {}),
          cancel: (reason) => cancel(reason),
        }),
      )
    return { response, cancelled }
  }
  const flush = async () => {
    for (let i = 0; i < 20; i++) await crypto.subtle.digest("SHA-256", new Uint8Array(1))
  }

  test("a source that never sends again is cancelled when the client cancels once nothing is kept", async () => {
    const { base } = mountMemory()
    const source = stalled(["ab"])
    const handler = cachedHandler(source.response, { maxAge: 60, base, streamFill: true, maxEntrySize: 1 })
    const owner = await runHandler(handler, event("/sc", { waits: [] }))
    const reader = owner.body!.getReader()
    expect(text(await reader.read())).toBe("ab")
    await reader.cancel("gone")
    expect(await source.cancelled).toBe("gone")
  })

  test("a source that never sends again is cancelled at the fill deadline when the client has cancelled", async () => {
    jest.useFakeTimers()
    try {
      const { base } = mountMemory()
      const source = stalled(["a"])
      let cancelled = false
      void source.cancelled.then(() => (cancelled = true))
      const handler = cachedHandler(source.response, { maxAge: 60, base, streamFill: true, maxResolveTime: 5 })
      const owner = await runHandler(handler, event("/sd", { waits: [] }))
      const reader = owner.body!.getReader()
      expect(text(await reader.read())).toBe("a")
      await reader.cancel()
      await flush()
      expect(cancelled).toBe(false)
      jest.advanceTimersByTime(5000)
      await source.cancelled
      expect(cancelled).toBe(true)
    } finally {
      jest.useRealTimers()
    }
  })

  test("a handler that returns after the fill deadline has its body cancelled", async () => {
    jest.useFakeTimers()
    try {
      const { base } = mountMemory()
      const source = stalled(["late"])
      const hold = gate()
      const handler = cachedHandler(async () => (await hold.opened, source.response()), {
        maxAge: 60,
        base,
        streamFill: true,
        maxResolveTime: 5,
      })
      const owner = runHandler(handler, event("/late", { waits: [] }))
      await flush()
      jest.advanceTimersByTime(5000)
      await expect(owner).rejects.toMatchObject({ status: 504 })
      hold.open()
      expect(await source.cancelled).toMatchObject({ status: 504 })
    } finally {
      jest.useRealTimers()
    }
  })

  test("noStore after the headers left keeps the streamed answer's headers and stores nothing", async () => {
    const { base, driver } = mountMemory()
    const hold = gate()
    let calls = 0
    const handler = cachedHandler(
      (fork) => {
        calls++
        void hold.opened.then(() => noStore(fork))
        return gated(["a"], hold.opened, ["b"])
      },
      { maxAge: 60, base, streamFill: true },
    )
    const waits: Promise<unknown>[] = []
    const response = await runHandler(handler, event("/late-no-store", { waits }))
    expect(response.headers.get("cache-control")).toBeNull()
    hold.open()
    expect(await response.text()).toBe("ab")
    await Promise.all(waits)
    expect(driver.size).toBe(0)
    expect(await (await runHandler(handler, event("/late-no-store"))).text()).toBe("ab")
    expect(calls).toBe(2)
  })

  test("a value that is not a boolean is a TypeError", () => {
    expect(() => cachedHandler(() => "x", { maxAge: 1, streamFill: "yes" as never })).toThrow(
      diagnostic("HAMUR_E2401", 'defineCachedHandler streamFill must be a boolean (got "yes")'),
    )
  })
})

describe("multi-tier bases and integrity", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))
  const gate = () => {
    let open!: () => void
    const opened = new Promise<void>((resolve) => (open = resolve))
    return { open, opened }
  }
  const tiers = () => {
    const n = ++mounts
    const mem = { base: `cache-mem-${n}`, driver: memoryDriver() }
    const redis = { base: `cache-redis-${n}`, driver: memoryDriver() }
    mountStorage(mem.base, mem.driver)
    mountStorage(redis.base, redis.driver)
    return { mem, redis, base: [mem.base, redis.base] }
  }
  const status = (response: Response) => response.headers.get("x-hamur-cache")

  test("a fill writes every tier, and a read answers from the first tier that holds the key", async () => {
    const { mem, redis, base } = tiers()
    let calls = 0
    const fn = defineCachedFunction(async (id: string) => `${id}${++calls}`, { maxAge: 60, base, getKey: (id) => id })
    expect(await fn("a")).toBe("a1")
    const [key] = await fn.resolveKeys("a")
    expect(await useStorage(mem.base).getItem(key!)).toMatchObject({ value: "a1" })
    expect(await useStorage(redis.base).getItem(key!)).toMatchObject({ value: "a1" })
    await useStorage(mem.base).setItem(key!, {
      ...((await useStorage(mem.base).getItem(key!)) as object),
      value: "from-mem",
    })
    await useStorage(redis.base).setItem(key!, {
      ...((await useStorage(redis.base).getItem(key!)) as object),
      value: "from-redis",
    })
    expect(await fn("a")).toBe("from-mem")
    await useStorage(mem.base).removeItem(key!)
    expect(await fn("a")).toBe("from-redis")
    expect(calls).toBe(1)
  })

  test("a hit in a later tier back-fills the earlier ones through waitUntil, with the storage time it has left", async () => {
    at(0)
    const { mem, redis, base } = tiers()
    let calls = 0
    const fn = defineCachedFunction(async (_event: HamurEvent) => ++calls, {
      maxAge: 60,
      swr: false,
      base,
      getKey: () => "k",
    })
    expect(await fn(event("/"))).toBe(1)
    const [key] = await fn.resolveKeys(event("/"))
    await useStorage(mem.base).removeItem(key!)
    at(20)
    const waits: Promise<unknown>[] = []
    expect(await fn(event("/", { waits }))).toBe(1)
    expect(waits).toHaveLength(1)
    await Promise.all(waits)
    expect(await useStorage(mem.base).getItem(key!)).toEqual(await useStorage(redis.base).getItem(key!))
    at(40.5)
    expect(await useStorage(mem.base).getItem(key!)).toMatchObject({ value: 1 })
    at(60.5)
    expect((await useStorage(mem.base).getItem(key!)) ?? null).toBeNull()
    expect(calls).toBe(1)
  })

  test("a hit in the first tier writes nothing back", async () => {
    const { base } = tiers()
    const fn = defineCachedFunction(async (_event: HamurEvent) => 1, { maxAge: 60, base, getKey: () => "k" })
    await fn(event("/"))
    const waits: Promise<unknown>[] = []
    expect(await fn(event("/", { waits }))).toBe(1)
    expect(waits).toEqual([])
  })

  test("a handler's invalidate and expire reach every tier", async () => {
    at(0)
    const { mem, redis, base } = tiers()
    let calls = 0
    const handler = cachedHandler(() => `h${++calls}`, { maxAge: 60, swr: false, base, statusHeader: true })
    expect(await (await runHandler(handler, event("/t"))).text()).toBe("h1")
    expect((await useStorage(mem.base).getKeys()).length).toBe(1)
    expect(await useStorage(redis.base).getKeys()).toEqual(await useStorage(mem.base).getKeys())
    await handler.expire("http://localhost/t")
    for (const tier of [mem.base, redis.base]) {
      const [key] = await useStorage(tier).getKeys()
      expect(await useStorage(tier).getItem(key!)).toMatchObject({ expired: true })
    }
    const missed = await runHandler(handler, event("/t"))
    expect([await missed.text(), status(missed)]).toEqual(["h2", "MISS"])
    await handler.invalidate("http://localhost/t")
    expect(await useStorage(mem.base).getKeys()).toEqual([])
    expect(await useStorage(redis.base).getKeys()).toEqual([])
    expect(await (await runHandler(handler, event("/t"))).text()).toBe("h3")
  })

  test("revalidateTag reaches the entry in every tier: neither tier answers it afterwards", async () => {
    const { mem, base } = tiers()
    let calls = 0
    const fn = defineCachedFunction(async () => ++calls, { maxAge: 60, base, tags: ["posts"] })
    expect(await fn()).toBe(1)
    const [key] = await fn.resolveKeys()
    await useStorage(mem.base).removeItem(key!)
    await revalidateTag("posts")
    expect(await fn()).toBe(2)
    expect(await fn()).toBe(2)
    expect(calls).toBe(2)
  })

  test("a tier that fails to read or write is a cache error; the other tiers still answer and are written", async () => {
    const { redis } = tiers()
    const broken = `cache-broken-${++mounts}`
    const fail = () => Promise.reject(new Error("tier down"))
    mountStorage(broken, { getItem: fail, setItem: fail, hasItem: fail, removeItem: fail, getKeys: fail, clear: fail })
    const errors = spyOn(console, "error").mockImplementation(() => {})
    try {
      let calls = 0
      const fn = defineCachedFunction(async () => ++calls, { maxAge: 60, base: [broken, redis.base] })
      expect(await fn()).toBe(1)
      expect(await useStorage(redis.base).getItem((await fn.resolveKeys())[0]!)).toMatchObject({ value: 1 })
      expect(await fn()).toBe(1)
      expect(calls).toBe(1)
      await expect(fn.invalidate()).rejects.toThrow("tier down")
      expect(await useStorage(redis.base).getKeys()).toEqual([])
    } finally {
      errors.mockRestore()
      await unmountStorage(broken)
    }
  })

  test("an invalidate between a back-fill's read and its write wins: no tier holds the entry again", async () => {
    const mem = `cache-mem-${++mounts}`
    mountStorage(mem, memoryDriver())
    const inner = memoryDriver()
    let pause: { reached: () => void; go: Promise<void> } | undefined
    const redis = `cache-redis-paused-${++mounts}`
    mountStorage(redis, {
      getItem: async (key) => {
        const value = await inner.getItem(key)
        const held = pause
        pause = undefined
        if (held) {
          held.reached()
          await held.go
        }
        return value
      },
      setItem: (key, value, expires) => inner.setItem(key, value, expires),
      hasItem: (key) => inner.hasItem(key),
      removeItem: (key) => inner.removeItem(key),
      getKeys: (prefix) => inner.getKeys(prefix),
      clear: (prefix) => inner.clear(prefix),
    })
    try {
      let calls = 0
      const fn = defineCachedFunction(async (_event: HamurEvent) => ++calls, {
        maxAge: 60,
        base: [mem, redis],
        getKey: () => "k",
      })
      expect(await fn(event("/"))).toBe(1)
      const [key] = await fn.resolveKeys(event("/"))
      await useStorage(mem).removeItem(key!)
      const reached = gate()
      const go = gate()
      pause = { reached: reached.open, go: go.opened }
      const waits: Promise<unknown>[] = []
      const reading = fn(event("/", { waits }))
      await reached.opened
      await fn.invalidate(event("/"))
      go.open()
      expect(await reading).toBe(1)
      await Promise.all(waits)
      expect(await useStorage(mem).getKeys()).toEqual([])
      expect(await useStorage(redis).getKeys()).toEqual([])
      expect(await fn(event("/"))).toBe(2)
    } finally {
      await unmountStorage(mem)
      await unmountStorage(redis)
    }
  })

  test("an expire between a back-fill's read and its write wins: the earlier tier is not given the unexpired copy", async () => {
    const mem = `cache-mem-${++mounts}`
    mountStorage(mem, memoryDriver())
    const inner = memoryDriver()
    let pause: { reached: () => void; go: Promise<void> } | undefined
    const redis = `cache-redis-paused-${++mounts}`
    mountStorage(redis, {
      getItem: async (key) => {
        const value = await inner.getItem(key)
        const held = pause
        pause = undefined
        if (held) {
          held.reached()
          await held.go
        }
        return value
      },
      setItem: (key, value, expires) => inner.setItem(key, value, expires),
      hasItem: (key) => inner.hasItem(key),
      removeItem: (key) => inner.removeItem(key),
      getKeys: (prefix) => inner.getKeys(prefix),
      clear: (prefix) => inner.clear(prefix),
    })
    try {
      const fn = defineCachedFunction(async (_event: HamurEvent) => 1, {
        maxAge: 60,
        base: [mem, redis],
        getKey: () => "k",
      })
      await fn(event("/"))
      const [key] = await fn.resolveKeys(event("/"))
      await useStorage(mem).removeItem(key!)
      const reached = gate()
      const go = gate()
      pause = { reached: reached.open, go: go.opened }
      const waits: Promise<unknown>[] = []
      const reading = fn(event("/", { waits }))
      await reached.opened
      await fn.expire(event("/"))
      go.open()
      await reading
      await Promise.all(waits)
      expect((await useStorage(mem).getItem(key!)) ?? null).toBeNull()
      expect(await useStorage(redis).getItem(key!)).toMatchObject({ expired: true })
    } finally {
      await unmountStorage(mem)
      await unmountStorage(redis)
    }
  })

  test("changing integrity misses every older entry; the same integrity keeps entries across a source change", async () => {
    const { base } = tiers()
    let calls = 0
    const v1 = defineCachedFunction(
      async function getCount() {
        return ++calls
      },
      { maxAge: 60, base, integrity: "v1" },
    )
    expect(await v1()).toBe(1)
    const edited = defineCachedFunction(
      async function getCount() {
        return (++calls, -1)
      },
      { maxAge: 60, base, integrity: "v1" },
    )
    expect(await edited()).toBe(1)
    const v2 = defineCachedFunction(
      async function getCount() {
        return ++calls
      },
      { maxAge: 60, base, integrity: "v2" },
    )
    expect(await v2()).toBe(2)
    expect((await v1.resolveKeys())[0]).not.toBe((await v2.resolveKeys())[0])
    const other = defineCachedFunction(
      async function getOther() {
        return ++calls
      },
      { maxAge: 60, base, integrity: "v1" },
    )
    expect(await other()).toBe(3)
    const handler = (integrity: string) =>
      cachedHandler(
        function page() {
          return `h${++calls}`
        },
        { maxAge: 60, base, integrity },
      )
    expect(await (await runHandler(handler("a"), event("/i"))).text()).toBe("h4")
    expect(await (await runHandler(handler("a"), event("/i"))).text()).toBe("h4")
    expect(await (await runHandler(handler("b"), event("/i"))).text()).toBe("h5")
  })

  test("integrity without a function name is a TypeError, since the name then tells caches apart", () => {
    const message = (owner: string) =>
      diagnostic(
        "HAMUR_E2396",
        `${owner} integrity needs a named function: with integrity the name, not the source, tells caches apart, so it must be unique per integrity (got an anonymous function)`,
      )
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, integrity: "v1" })).toThrow(
      message("defineCachedFunction"),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 1, integrity: "v1" })).toThrow(message("defineCachedHandler"))
    expect(() =>
      createCache(
        "functions",
        async () => 1,
        { maxAge: 1, integrity: "v1" },
        (_value: unknown): _value is number => true,
        "",
        "defineHandler cache",
      ),
    ).toThrow(message("defineHandler cache"))
    expect(() =>
      defineCachedFunction(
        async function getUser() {
          return 1
        },
        { maxAge: 1, integrity: "v1" },
      ),
    ).not.toThrow()
  })

  const builtPage = (): CacheSeed => ({
    status: 200,
    headers: [],
    body: new TextEncoder().encode("seed"),
    mtime: Date.now() - 1000,
    tags: ["posts"],
  })

  for (const paused of ["time read", "version write"]) {
    test(`a tag revalidation overlapping the seed's ${paused} prevents a stale hit`, async () => {
      const index = memoryDriver()
      const reached = gate()
      const resume = gate()
      mountStorage("cache:tags", {
        ...index,
        async getItem(key) {
          const value = await index.getItem(key)
          if (paused === "time read" && key.endsWith(":at")) {
            reached.open()
            await resume.opened
          }
          return value
        },
        async increment(key, by, expires) {
          const version = await index.increment!(key, by, expires)
          if (paused === "version write" && by === 1) {
            reached.open()
            await resume.opened
          }
          return version
        },
      })
      try {
        const page = cachedHandler(
          () => "live",
          { maxAge: 60, base: freshBase() },
          () => [],
          async () => builtPage(),
        )
        const get = async () => (await runHandler(page, event())).text()
        if (paused === "time read") {
          const first = get()
          await reached.opened
          await revalidateTag("posts")
          resume.open()
          expect(await first).toBe("live")
        } else {
          const change = revalidateTag("posts")
          await reached.opened
          const first = await get()
          resume.open()
          await change
          expect(first).toBe("live")
        }
        expect(await get()).toBe("live")
      } finally {
        resume.open()
        await unmountStorage("cache:tags")
      }
    })
  }

  test("a failed revalidation timestamp still expires the stored entry", async () => {
    const index = memoryDriver()
    const failure = new Error("timestamp failed")
    mountStorage("cache:tags", {
      ...index,
      async setItem(key, value, expires) {
        if (key.endsWith(":at")) throw failure
        await index.setItem(key, value, expires)
      },
    })
    try {
      let calls = 0
      const get = defineCachedFunction(() => ++calls, { base: freshBase(), maxAge: 60, tags: ["posts"] })
      expect(await get()).toBe(1)
      expect(await get()).toBe(1)
      await expect(revalidateTag("posts")).rejects.toBe(failure)
      expect(await get()).toBe(2)
    } finally {
      await unmountStorage("cache:tags")
    }
  })

  for (const change of ["invalidate", "live fill"]) {
    test(`a concurrent ${change} waits for a pending seed write`, async () => {
      const reached = gate()
      const resume = gate()
      const store = memoryDriver()
      const base = `cache-seed-${++mounts}`
      let hold = true
      mountStorage(base, {
        ...store,
        async setItem(key, value, expires) {
          if (hold) {
            hold = false
            reached.open()
            await resume.opened
          }
          await store.setItem(key, value, expires)
        },
      })
      let calls = 0
      const page = cachedHandler(
        () => `live${++calls}`,
        { maxAge: 60, base },
        () => [],
        async () => builtPage(),
      )
      const get = async () => (await runHandler(page, event())).text()
      const first = get()
      await reached.opened
      let done = false
      const next = (change === "invalidate" ? page.invalidate("http://localhost/x") : get()).then(() => {
        done = true
      })
      await Bun.sleep(5)
      resume.open()
      expect(done).toBe(false)
      expect(await first).toBe("seed")
      await next
      expect(await get()).toBe("live1")
    })
  }

  test("a live response stored while the seed loads wins on this request and the next", async () => {
    const reached = gate()
    const resume = gate()
    let calls = 0
    const page = cachedHandler(
      () => `live${++calls}`,
      { maxAge: 60, base: freshBase() },
      () => [],
      async () => {
        reached.open()
        await resume.opened
        return builtPage()
      },
    )
    const get = async () => (await runHandler(page, event())).text()
    const first = get()
    await reached.opened
    expect(await get()).toBe("live1")
    resume.open()
    expect(await first).toBe("live1")
    expect(await get()).toBe("live1")
    expect(calls).toBe(1)
  })

  test("invalidating the key while a seed loads prevents planting it", async () => {
    const reached = gate()
    const resume = gate()
    const page = cachedHandler(
      () => "live",
      { maxAge: 60, base: freshBase() },
      () => [],
      async () => {
        reached.open()
        await resume.opened
        return builtPage()
      },
    )
    const first = runHandler(page, event())
    await reached.opened
    await page.invalidate("http://localhost/x")
    resume.open()
    expect(await (await first).text()).toBe("live")
  })

  test("query variants and missing seed files leave no permanent markers", async () => {
    const base = freshBase()
    const page = cachedHandler(
      () => "live",
      { maxAge: 60, base },
      () => [],
      async (fork) => (fork.url.search || fork.url.pathname !== "/page" ? undefined : builtPage()),
    )
    const get = async (path: string) => (await runHandler(page, event(path))).text()
    const markers = () => useStorage(base).getKeys("seeded")
    expect(await get("/page?a=1")).toBe("live")
    expect(await get("/page?a=2")).toBe("live")
    expect(await get("/missing")).toBe("live")
    expect(await markers()).toEqual([])
    expect(await get("/page")).toBe("seed")
    expect(await markers()).toHaveLength(1)
    await page.invalidate("http://localhost/page")
    expect(await get("/page")).toBe("live")
    expect(await markers()).toHaveLength(1)
  })

  test("the isr seed marker lives in the last tier: after invalidate, an instance with an empty first tier does not seed again", async () => {
    const { redis } = tiers()
    const first = `cache-mem-${++mounts}`
    mountStorage(first, memoryDriver())
    let calls = 0
    let seeds = 0
    const page = () => `live${++calls}`
    const seed = async (): Promise<CacheSeed> => (
      seeds++,
      {
        status: 200,
        headers: [["content-type", "text/plain"]],
        body: new TextEncoder().encode("seed"),
        mtime: Date.now(),
      }
    )
    const one = cachedHandler(page, { maxAge: 60, base: [first, redis.base] }, () => [], seed)
    expect(await (await runHandler(one, event("/p"))).text()).toBe("seed")
    await one.invalidate("http://localhost/p")
    const fresh = `cache-mem-${++mounts}`
    mountStorage(fresh, memoryDriver())
    const two = cachedHandler(page, { maxAge: 60, base: [fresh, redis.base] }, () => [], seed)
    expect(await (await runHandler(two, event("/p"))).text()).toBe("live1")
    expect(seeds).toBe(1)
  })

  test("a finished change is released once every read that could compare against it has ended, while a later read stays open", async () => {
    const mem = `cache-mem-${++mounts}`
    mountStorage(mem, memoryDriver())
    const inner = memoryDriver()
    const pauses: Array<{ reached: () => void; go: Promise<void> }> = []
    const redis = `cache-redis-paused-${++mounts}`
    mountStorage(redis, {
      getItem: async (key) => {
        const value = await inner.getItem(key)
        const held = pauses.shift()
        if (held) {
          held.reached()
          await held.go
        }
        return value
      },
      setItem: (key, value, expires) => inner.setItem(key, value, expires),
      hasItem: (key) => inner.hasItem(key),
      removeItem: (key) => inner.removeItem(key),
      getKeys: (prefix) => inner.getKeys(prefix),
      clear: (prefix) => inner.clear(prefix),
    })
    try {
      const cache = createCache(
        "functions",
        async function counted() {
          return 1
        },
        { maxAge: 60, base: [mem, redis] },
        (_value: unknown): _value is number => true,
      )
      const waits: Promise<unknown>[] = []
      const read = (key: string) =>
        cache.get(
          [key],
          async () => 1,
          (promise) => void waits.push(promise),
          () => {},
        )
      await read("a")
      await read("b")
      await Promise.all(waits.splice(0))
      await useStorage(mem).clear("")
      expect(cache.trackedChanges()).toBe(0)
      const pause = () => {
        const reached = gate()
        const go = gate()
        pauses.push({ reached: reached.open, go: go.opened })
        return { reached: reached.opened, go: go.open }
      }
      const pausedA = pause()
      const a = read("a")
      await pausedA.reached
      await cache.remove(["c"])
      expect(cache.trackedChanges()).toBe(1)
      const pausedB = pause()
      const b = read("b")
      await pausedB.reached
      pausedA.go()
      expect(await a).toBe(1)
      await Promise.all(waits.splice(0))
      expect(cache.trackedChanges()).toBe(0)
      pausedB.go()
      expect(await b).toBe(1)
      await Promise.all(waits.splice(0))
      expect(cache.trackedChanges()).toBe(0)
    } finally {
      await unmountStorage(mem)
      await unmountStorage(redis)
    }
  })

  test("a default maxEntrySize is half the smallest memory tier's maxBytes", async () => {
    const small = `cache-mem-${++mounts}`
    const large = `cache-redis-${++mounts}`
    const smallDriver = memoryDriver({ maxBytes: 2000 })
    const largeDriver = memoryDriver({ maxBytes: 20_000 })
    mountStorage(small, smallDriver)
    mountStorage(large, largeDriver)
    const handler = cachedHandler(() => "x".repeat(1500), { maxAge: 60, base: [large, small] })
    expect((await (await runHandler(handler, event("/big"))).text()).length).toBe(1500)
    expect([smallDriver.size, largeDriver.size]).toEqual([0, 0])
  })

  test("a base that is not a mount name or a non-empty list of distinct ones, and an empty integrity, are TypeErrors", () => {
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, base: [] })).toThrow(
      diagnostic(
        "HAMUR_E2402",
        "defineCachedFunction base must be a mount name or a non-empty array of distinct mount names (got [])",
      ),
    )
    expect(() => cachedHandler(() => "x", { maxAge: 1, base: ["a", "a"] })).toThrow(
      diagnostic(
        "HAMUR_E2402",
        'defineCachedHandler base must be a mount name or a non-empty array of distinct mount names (got ["a","a"])',
      ),
    )
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, base: 5 as never })).toThrow(
      diagnostic(
        "HAMUR_E2402",
        "defineCachedFunction base must be a mount name or a non-empty array of distinct mount names (got 5)",
      ),
    )
    expect(() => defineCachedFunction(async () => 1, { maxAge: 1, integrity: "" })).toThrow(
      diagnostic("HAMUR_E2395", 'defineCachedFunction integrity must be a non-empty string (got "")'),
    )
  })
})

describe("noStore", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))

  const context = () => sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!

  test("without an event outside a request it throws; on an event, or the request running now, it answers private, no-store", () => {
    expect(() => noStore()).toThrow(diagnostic("HAMUR_E2456", "noStore() needs an event outside a request"))
    const plain = event("/plain")
    noStore(plain)
    expect([plain.response.headers.get("cache-control"), calledNoStore(plain)]).toEqual(["private, no-store", true])
    const current = event("/current")
    context().run({ event: current }, () => noStore())
    expect([current.response.headers.get("cache-control"), calledNoStore(current)]).toEqual(["private, no-store", true])
    expect(calledNoStore(event("/other"))).toBe(false)
  })

  test("in a prerender it fails the path, from a cache fork of the prerender request too", () => {
    const prerendered = createEvent(markPrerender(new Request("http://localhost/x")))
    const thrown = (target: HamurEvent) => {
      try {
        noStore(target)
      } catch (error) {
        return error
      }
    }
    for (const target of [prerendered, cacheFork(prerendered, [])]) {
      const error = thrown(target)
      expect(isHamurError(error) && [error.status, error.message]).toEqual([
        500,
        "/x called noStore() and cannot be prerendered",
      ])
    }
    expect(calledNoStore(prerendered)).toBe(false)
  })

  test("in a cached function it stores nothing, a refresh that calls it evicts the stored entry, and the request it ran for answers private, no-store", async () => {
    const base = freshBase()
    let personal = false
    let runs = 0
    const fn = defineCachedFunction(
      async (_event: HamurEvent) => {
        if (personal) noStore()
        return ++runs
      },
      { maxAge: 60, swr: false, base, getKey: () => "k" },
    )
    const call = (e: HamurEvent) => context().run({ event: e }, () => fn(e))
    at(0)
    expect(await call(event())).toBe(1)
    expect(await call(event())).toBe(1)
    const [key] = await fn.resolveKeys(event())
    expect(await useStorage(base).getItem(key!)).toBeTruthy()
    personal = true
    at(61)
    const evicting = event()
    expect(await call(evicting)).toBe(2)
    expect((await useStorage(base).getItem(key!)) ?? undefined).toBeUndefined()
    expect([calledNoStore(evicting), evicting.response.headers.get("cache-control")]).toEqual([
      true,
      "private, no-store",
    ])
    expect(await call(event())).toBe(3)
    personal = false
    expect(await call(event())).toBe(4)
    expect(await call(event())).toBe(4)
  })

  test("a concurrent caller of a cached function that checks gets its own result or error; noStore alone is shared", async () => {
    const fn = defineCachedFunction(
      async (e: HamurEvent) => {
        keepUnstored(useEvent())
        await Bun.sleep(5)
        const user = e.request.headers.get("x-user")
        if (user === "eve") throw createError({ status: 403 })
        return user
      },
      { maxAge: 60, base: freshBase(), getKey: () => "k" },
    )
    const call = (user: string) => {
      const e = event("/x", { headers: { "x-user": user } })
      return context().run({ event: e }, () => fn(e).catch((error) => (error as { status: number }).status))
    }
    expect(await Promise.all([call("ada"), call("bob"), call("eve")])).toEqual(["ada", "bob", 403])
    expect(await Promise.all([call("eve"), call("ada")])).toEqual([403, "ada"])

    let runs = 0
    const shared = defineCachedFunction(
      async () => {
        noStore()
        await Bun.sleep(5)
        return ++runs
      },
      { maxAge: 60, base: freshBase() },
    )
    const calls = Array.from({ length: 20 }, () => context().run({ event: event() }, () => shared()))
    expect(new Set(await Promise.all(calls))).toEqual(new Set([1]))
  })

  test("deep in a cached function it leaves the cached handler around it unstored, and that answer is private, no-store", async () => {
    context()
    const base = freshBase()
    let personal = true
    const runs = { outer: 0, inner: 0 }
    const posts = defineCachedFunction(
      async () => {
        if (personal) noStore()
        return ++runs.inner
      },
      { maxAge: 60, base },
    )
    const page = cachedHandler(async () => `outer ${++runs.outer} inner ${await posts()}`, { maxAge: 60, base })
    const first = event("/deep")
    const answer = await runHandler(page, first)
    expect([await answer.text(), answer.headers.get("cache-control"), calledNoStore(first)]).toEqual([
      "outer 1 inner 1",
      "private, no-store",
      true,
    ])
    expect(await (await runHandler(page, event("/deep"))).text()).toBe("outer 2 inner 2")
    personal = false
    expect(await (await runHandler(page, event("/deep"))).text()).toBe("outer 3 inner 3")
    expect(await (await runHandler(page, event("/deep"))).text()).toBe("outer 3 inner 3")
  })

  test("a stale entry whose background refresh calls it is evicted, so the next request misses", async () => {
    context()
    const base = freshBase()
    let personal = false
    let runs = 0
    const page = cachedHandler(
      (fork) => {
        if (personal) noStore(fork)
        return `run ${++runs}`
      },
      { maxAge: 60, base },
    )
    const waits: Promise<unknown>[] = []
    const get = () => runHandler(page, event("/stale", { waits })).then((response) => response.text())
    at(0)
    expect(await get()).toBe("run 1")
    personal = true
    at(61)
    expect(await get()).toBe("run 1")
    await Promise.all(waits.splice(0))
    expect(runs).toBe(2)
    expect(await get()).toBe("run 3")
    expect(runs).toBe(3)
  })

  test("in an in-process call outside any cache it marks that call's answer only", () => {
    const page = event("/page")
    const api = createEvent(new Request("http://localhost/api"))
    linkRequest(api.request, page)
    noStore(api)
    expect([calledNoStore(api), calledNoStore(page), page.response.headers.has("cache-control")]).toEqual([
      true,
      false,
      false,
    ])
  })
})

describe("bypassCache", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))

  const context = () => sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!

  test("a cached function and a cached handler called after it read no stored entry and write none; a later request reads the entry", async () => {
    context()
    const base = freshBase()
    const runs = { fn: 0, page: 0 }
    const fn = defineCachedFunction(async (_event: HamurEvent) => ++runs.fn, { maxAge: 60, base, getKey: () => "k" })
    const page = cachedHandler(() => `page ${++runs.page}`, { maxAge: 60, base, statusHeader: true })
    const call = (e: HamurEvent) => context().run({ event: e }, () => fn(e))
    expect(await call(event())).toBe(1)
    expect(await (await runHandler(page, event("/p"))).text()).toBe("page 1")

    const bypassed = event()
    bypassCache(bypassed)
    expect(await call(bypassed)).toBe(2)
    const skipped = event("/p")
    bypassCache(skipped)
    const fresh = await runHandler(page, skipped)
    expect([await fresh.text(), fresh.headers.get("x-hamur-cache")]).toEqual(["page 2", "BYPASS"])
    expect([skipped.response.headers.get("cache-control"), calledNoStore(skipped), isDraftRequest(skipped)]).toEqual([
      "private, no-store",
      true,
      false,
    ])
    expect(skipped.response.headers.has("set-cookie")).toBe(false)

    expect(await call(event())).toBe(1)
    const later = await runHandler(page, event("/p"))
    expect([await later.text(), later.headers.get("x-hamur-cache")]).toEqual(["page 1", "HIT"])
  })

  test("an in-process call from the request skips a cached handler; a second call does nothing", async () => {
    context()
    let runs = 0
    const api = cachedHandler(() => `api ${++runs}`, { maxAge: 60, base: freshBase() })
    expect(await (await runHandler(api, event("/api"))).text()).toBe("api 1")
    const page = event("/page")
    bypassCache(page)
    bypassCache(page)
    const inner = createEvent(new Request("http://localhost/api"))
    linkRequest(inner.request, page)
    expect(await (await runHandler(api, inner)).text()).toBe("api 2")
    expect(await (await runHandler(api, event("/api"))).text()).toBe("api 1")
  })

  test("a hook that calls it and answers false takes the request out of a cached function and a cached handler", async () => {
    context()
    for (const hook of ["shouldBypassCache", "shouldInvalidateCache"] as const) {
      const base = freshBase()
      const runs = { fn: 0, page: 0 }
      const leave = (e: HamurEvent) => {
        if (e.request.headers.has("x-private")) bypassCache(e)
        return false
      }
      const fn = defineCachedFunction(async (_event: HamurEvent) => ++runs.fn, {
        maxAge: 60,
        base,
        getKey: () => "k",
        [hook]: leave,
      })
      const page = cachedHandler(() => `page ${++runs.page}`, { maxAge: 60, base, statusHeader: true, [hook]: leave })
      const secret = () => createEvent(new Request("http://localhost/p", { headers: { "x-private": "1" } }))
      const visit = async (e: HamurEvent) => {
        const response = await runHandler(page, e)
        return [hook, await response.text(), response.headers.get("x-hamur-cache")]
      }
      expect([await fn(secret()), await fn(event("/p")), await fn(secret()), await fn(event("/p"))]).toEqual([
        1, 2, 3, 2,
      ])
      expect(await visit(secret())).toEqual([hook, "page 1", "BYPASS"])
      expect(await visit(event("/p"))).toEqual([hook, "page 2", "MISS"])
      expect(await visit(secret())).toEqual([hook, "page 3", "BYPASS"])
      expect(await visit(event("/p"))).toEqual([hook, "page 2", "HIT"])
    }
  })

  test("a shouldCache of a cached handler that calls it and answers true leaves the answer unstored", async () => {
    context()
    let runs = 0
    const page = cachedHandler(() => `page ${++runs}`, {
      maxAge: 60,
      base: freshBase(),
      shouldCache: (_response, e) => {
        if (e.request.headers.has("x-private")) bypassCache(e)
        return true
      },
    })
    const secret = createEvent(new Request("http://localhost/p", { headers: { "x-private": "1" } }))
    const first = await runHandler(page, secret)
    expect([await first.text(), first.headers.get("cache-control")]).toEqual(["page 1", "private, no-store"])
    expect(await (await runHandler(page, event("/p"))).text()).toBe("page 2")
  })

  test("a getKey that calls it takes the request out of a cached function", async () => {
    context()
    let runs = 0
    const fn = defineCachedFunction(async (_event: HamurEvent) => ++runs, {
      maxAge: 60,
      base: freshBase(),
      getKey: (e) => {
        if (e.request.headers.has("x-private")) bypassCache(e)
        return "k"
      },
    })
    const secret = createEvent(new Request("http://localhost/p", { headers: { "x-private": "1" } }))
    expect([await fn(secret), await fn(event("/p")), await fn(event("/p"))]).toEqual([1, 2, 2])
  })

  /** Mounts a storage whose next `method` runs `during` before it answers. */
  function interrupted(name: string, method: "getItem" | "removeItem") {
    const driver = memoryDriver()
    const state: { during?: (() => void) | undefined } = {}
    mountStorage(name, {
      ...driver,
      [method]: async (key: string) => {
        const { during } = state
        state.during = undefined
        const found = await driver[method](key)
        during?.()
        return found
      },
    })
    return state
  }

  test.each([
    ["a read that misses", "entry", "getItem", false, 2],
    ["a read that finds an entry", "entry", "getItem", true, 1],
    ["the removal of an entry", "entry", "removeItem", true, 3],
    ["the read of the tag versions before the fill", "tags", "getItem", false, 2],
  ] as const)(
    "called by parallel code during %s of a cached function and a cached handler, it takes that request out and stores nothing",
    async (_name, mount, method, stored, later) => {
      context()
      for (const kind of ["function", "handler"]) {
        const base = freshBase()
        const state = interrupted(mount === "tags" ? "cache" : base, method)
        let runs = 0
        const ran: HamurEvent[] = []
        const run = (e: HamurEvent) => (ran.push(e), `${++runs}`)
        const options = {
          maxAge: 60,
          base,
          tags: ["posts"],
          shouldInvalidateCache: (e: HamurEvent) => method === "removeItem" && e.request.headers.has("x-private"),
        }
        const fn = defineCachedFunction(async (e: HamurEvent) => run(e), { ...options, getKey: () => "k" })
        const page = cachedHandler(run, { ...options, statusHeader: true })
        const ask = async (e: HamurEvent) => {
          if (kind === "function") return [await fn(e), undefined]
          const response = await runHandler(page, e)
          return [await response.text(), response.headers.get("x-hamur-cache")]
        }
        const status = (name: string) => (kind === "function" ? undefined : name)
        if (stored) expect(await ask(event("/p"))).toEqual(["1", status("MISS")])
        const secret = createEvent(new Request("http://localhost/p", { headers: { "x-private": "1" } }))
        state.during = () => bypassCache(secret)
        expect([kind, await ask(secret)]).toEqual([kind, [stored ? "2" : "1", status("BYPASS")]])
        expect(state.during).toBeUndefined()
        expect(ran.at(-1)).toBe(secret)
        expect([kind, (await ask(event("/p")))[0]]).toEqual([kind, `${later}`])
      }
    },
  )

  /** What the storage of an entry and of the tag versions holds and is asked; `bypass` runs as operation `at` answers, which `fails` makes an error. */
  function sweeping(base: string, at: number, fails: boolean, bypass: () => void) {
    const seen = { count: 0, on: false, bypassed: false, stored: false, late: [] as string[] }
    for (const name of [base, "cache"]) {
      const driver = memoryDriver()
      const step =
        <T>(method: string, run: (key: string, ...rest: never[]) => Promise<T>) =>
        async (key: string, ...rest: never[]): Promise<T> => {
          const write = method !== "getItem" && !key.startsWith("tags:")
          if (write && skipsCaches()) seen.late.push(`${method} ${key.split(":")[0]}`)
          const index = seen.on ? seen.count++ : -1
          if (index !== -1 && write && method === "setItem" && !seen.bypassed) seen.stored = true
          const found = await run(key, ...rest)
          if (index !== at) return found
          seen.bypassed = true
          bypass()
          if (fails) throw new Error("storage down")
          return found
        }
      mountStorage(name, {
        ...driver,
        getItem: step("getItem", driver.getItem),
        setItem: step("setItem", driver.setItem as never) as never,
        removeItem: step("removeItem", driver.removeItem),
        increment: step("increment", driver.increment as never) as never,
      })
    }
    return seen
  }

  test.each(["miss", "hit", "expired", "stale", "rescue", "seed"] as const)(
    "called during any one storage operation of a lookup (%s), it lets no entry answer the request or a waiter get its value, and no write begin",
    async (state) => {
      context()
      for (const kind of state === "seed" ? ["handler"] : ["function", "handler"])
        for (const fails of [false, true])
          for (let n = 0; ; n++) {
            at(0)
            const base = `cache-test-${++mounts}`
            const waits: Promise<unknown>[] = []
            const secret = event("/p", { waits })
            // A stale answer may already be out when the background refresh calls bypass, before the test reads the body.
            let before = false
            let settled = false
            const seen = sweeping(base, n, fails, () => {
              before = !settled && !answeredByCache(secret)
              bypassCache(secret)
            })
            let runs = 0
            const run = async () => {
              const value = `${++runs}`
              await Promise.resolve()
              if (state === "rescue" && runs > 1) throw new Error("down")
              return value
            }
            const options = {
              maxAge: 10,
              swr: state === "stale",
              base,
              tags: ["posts"],
              ...(state === "rescue" ? { staleIfError: 600 } : {}),
            }
            const fn = defineCachedFunction(run, { ...options, getKey: () => "k" })
            const seed = async () => ({
              status: 200,
              headers: [] as [string, string][],
              body: new TextEncoder().encode("seed"),
              mtime: Date.now(),
            })
            const page = cachedHandler(run, options, undefined, state === "seed" ? seed : undefined)
            const ask = (e: HamurEvent) =>
              context()
                .run({ event: e }, () => {
                  const call = kind === "function" ? fn() : runHandler(page, e).then((response) => response.text())
                  return call.finally(() => {
                    if (e === secret) settled = true
                  })
                })
                .catch((error: Error) => error.message)
            if (state !== "miss" && state !== "seed") expect(await ask(event("/p"))).toBe("1")
            at(state === "hit" ? 5 : 11)
            seen.on = true
            const first = ask(secret)
            const second = ask(event("/p", { waits }))
            const [own, other] = await Promise.all([first, second])
            await Promise.all(waits)
            if (!seen.bypassed) {
              expect(n).toBeGreaterThan(0)
              break
            }
            const where = [state, kind, fails, n]
            expect([...where, seen.late]).toEqual([...where, []])
            if (!before || seen.stored) continue
            const entries = state === "miss" ? [] : [state === "seed" ? "seed" : "1"]
            expect([...where, entries.includes(own)]).toEqual([...where, false])
            if (state !== "rescue") expect([...where, other === own]).toEqual([...where, false])
          }
    },
  )

  test("called by getMaxAge or serialize, it leaves the fill unstored", async () => {
    for (const hook of ["getMaxAge", "serialize"] as const) {
      let secret: HamurEvent | undefined = event("/p")
      let runs = 0
      const leave = () => {
        if (secret) bypassCache(secret)
        secret = undefined
      }
      const fn = defineCachedFunction(async () => ++runs, {
        maxAge: 60,
        base: freshBase(),
        getKey: () => "k",
        ...(hook === "getMaxAge"
          ? { getMaxAge: () => (leave(), 60) }
          : { serialize: (value: number) => (leave(), value) }),
      })
      const ask = (e: HamurEvent) => context().run({ event: e }, () => fn())
      expect([hook, await ask(secret), await ask(event("/p")), await ask(event("/p"))]).toEqual([hook, 1, 2, 2])
    }
  })

  test("called by parallel code while the request's own fill runs, it leaves the fill unstored, and a request that waited for it runs its own", async () => {
    for (const kind of ["function", "handler"]) {
      const base = freshBase()
      let runs = 0
      const gates = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
      const run = async () => {
        const n = ++runs
        gates[0]!.resolve()
        if (n === 1) await gates[1]!.promise
        return `${n}`
      }
      const fn = defineCachedFunction(run, { maxAge: 60, base, getKey: () => "k" })
      const page = cachedHandler(run, { maxAge: 60, base })
      const ask = (e: HamurEvent) =>
        context().run({ event: e }, async () => (kind === "function" ? fn() : (await runHandler(page, e)).text()))
      const secret = event("/p")
      const first = ask(secret)
      await gates[0]!.promise
      const second = ask(event("/p"))
      await Bun.sleep(5)
      bypassCache(secret)
      gates[1]!.resolve()
      expect([kind, await first, await second, await ask(event("/p"))]).toEqual([kind, "1", "2", "2"])
    }
  })

  test("a fill that throws or times out after its request left hands no error to the requests that waited, and they share one new fill", async () => {
    for (const kind of ["function", "handler"])
      for (const end of ["returns", "throws", "times out"]) {
        const base = freshBase()
        let runs = 0
        const started = Promise.withResolvers<void>()
        const gate = Promise.withResolvers<void>()
        const run = async () => {
          const n = ++runs
          started.resolve()
          if (n === 1) {
            await gate.promise
            if (end === "throws") throw new Error("draft title")
            if (end === "times out") await Bun.sleep(60)
          }
          return `${n}`
        }
        const options = { maxAge: 60, base, ...(end === "times out" ? { maxResolveTime: 0.03 } : {}) }
        const fn = defineCachedFunction(run, { ...options, getKey: () => "k" })
        const page = cachedHandler(run, options)
        const ask = (e: HamurEvent) =>
          context()
            .run({ event: e }, async () => (kind === "function" ? fn() : (await runHandler(page, e)).text()))
            .catch((error: Error) => error.message)
        const secret = event("/p")
        const first = ask(secret)
        await started.promise
        const waiting = [1, 2, 3].map(() => ask(event("/p")))
        await Bun.sleep(5)
        bypassCache(secret)
        gate.resolve()
        const own = end === "returns" ? "1" : end === "throws" ? "draft title" : "Cache fill timed out after 0.03s"
        expect([kind, end, await first]).toEqual([kind, end, own])
        expect([kind, end, await Promise.all(waiting)]).toEqual([kind, end, ["2", "2", "2"]])
        expect([kind, end, await ask(event("/p")), runs]).toEqual([kind, end, "2", 2])
      }
  })

  test("a refresh that fails after its request left pauses no later refresh", async () => {
    at(0)
    let runs = 0
    const started = Promise.withResolvers<void>()
    const gate = Promise.withResolvers<void>()
    const fn = defineCachedFunction(
      async () => {
        const n = ++runs
        if (n !== 2) return n
        started.resolve()
        await gate.promise
        throw new Error("down")
      },
      { maxAge: 10, swr: true, base: freshBase(), getKey: () => "k" },
    )
    const waits: Promise<unknown>[] = []
    const ask = (e: HamurEvent) => context().run({ event: e }, () => fn())
    expect(await ask(event("/p"))).toBe(1)
    at(11)
    const secret = event("/p", { waits })
    expect(await ask(secret)).toBe(1)
    await started.promise
    bypassCache(secret)
    gate.resolve()
    await Promise.all(waits)
    expect(await ask(event("/p", { waits }))).toBe(1)
    await Promise.all(waits)
    expect([await ask(event("/p")), runs]).toEqual([3, 3])
  })

  test("called while the request waits for another request's fill, it runs its own and leaves that fill stored", async () => {
    let runs = 0
    const gate = Promise.withResolvers<void>()
    const fn = defineCachedFunction(
      async () => {
        const n = ++runs
        if (n === 1) await gate.promise
        return n
      },
      { maxAge: 60, base: freshBase(), getKey: () => "k" },
    )
    const ask = (e: HamurEvent) => context().run({ event: e }, () => fn())
    const visitor = ask(event("/p"))
    const secret = event("/p")
    const waiting = ask(secret)
    await Bun.sleep(5)
    bypassCache(secret)
    gate.resolve()
    expect([await visitor, await waiting, await ask(event("/p"))]).toEqual([1, 2, 1])
  })

  test("in a fill given an event outside the request context it throws and the fill is not stored; after the fill it may run", async () => {
    let runs = 0
    let caught: unknown
    const fn = defineCachedFunction(
      async (e: HamurEvent) => {
        try {
          bypassCache(e)
        } catch (error) {
          caught = error
        }
        return ++runs
      },
      { maxAge: 60, base: freshBase(), getKey: () => "k" },
    )
    const given = event("/fill")
    expect(await fn(given)).toBe(1)
    expect(String((caught as Error).message)).toBe(
      diagnostic(
        "HAMUR_E2486",
        "bypassCache() ran on /fill after its cache was looked up; call it in the tenant source's gate, a request hook or a request step",
      ),
    )
    expect(skipsCaches(given)).toBe(false)
    expect(await fn(event("/fill"))).toBe(2)
    bypassCache(given)
    expect(skipsCaches(given)).toBe(true)
  })

  test("noStore and an authorization check on the event a cached function was given leave its fill unstored, in and outside the request context", async () => {
    for (const inContext of [true, false])
      for (const [name, mark] of [
        ["noStore", noStore],
        ["keepUnstored", keepUnstored],
      ] as const) {
        let runs = 0
        const fn = defineCachedFunction(
          async (e: HamurEvent) => {
            mark(e)
            return ++runs
          },
          { maxAge: 60, base: freshBase(), getKey: () => "k" },
        )
        const call = (e: HamurEvent) => (inContext ? context().run({ event: e }, () => fn(e)) : fn(e))
        const given = event("/p")
        expect([name, inContext, await call(given), await call(event("/p"))]).toEqual([name, inContext, 1, 2])
        expect(given.response.headers.get("cache-control")).toBe("private, no-store")
      }
  })

  test("without an event outside a request, on a cache fork, in a fill and in a prerender it throws, word for word", async () => {
    context()
    expect(() => bypassCache()).toThrow(diagnostic("HAMUR_E2456", "bypassCache() needs an event outside a request"))
    const late = (path: string) =>
      diagnostic(
        "HAMUR_E2486",
        `bypassCache() ran on ${path} after its cache was looked up; call it in the tenant source's gate, a request hook or a request step`,
      )
    expect(() => bypassCache(cacheFork(event("/fork"), []))).toThrow(late("/fork"))

    let runs = 0
    let caught: unknown
    const fn = defineCachedFunction(
      async (e: HamurEvent) => {
        try {
          bypassCache(e)
        } catch (error) {
          caught = error
        }
        return ++runs
      },
      { maxAge: 60, base: freshBase(), getKey: () => "k" },
    )
    const call = (e: HamurEvent) => context().run({ event: e }, () => fn(e))
    const filling = event("/fill")
    expect(await call(filling)).toBe(1)
    expect(caught).toBeInstanceOf(DiagnosticError)
    expect(String((caught as Error).message)).toBe(late("/fill"))
    expect(skipsCaches(filling)).toBe(false)
    expect(await call(event("/fill"))).toBe(2)

    const prerendered = createEvent(markPrerender(new Request("http://localhost/x")))
    let error: unknown
    try {
      bypassCache(prerendered)
    } catch (thrown) {
      error = thrown
    }
    expect(isHamurError(error) && [error.status, error.message]).toEqual([
      500,
      "/x called bypassCache() and cannot be prerendered",
    ])
    expect(skipsCaches(prerendered)).toBe(false)
  })
})

describe("leaveCache", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))

  const DID = 'read collection "guides", which has read "signedIn"'
  const context = () => sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!
  const visitor = (name?: string, waits?: Promise<unknown>[]) =>
    event("/p", { ...(name ? { headers: { cookie: `user=${name}` } } : {}), ...(waits ? { waits } : {}) })
  const greet = (e: HamurEvent) => {
    leaveCache(e, DID)
    return `for ${getCookie(e, "user") ?? "nobody"}`
  }

  test("a cached handler that leaves answers each reader with their own cookie and stores nothing", async () => {
    context()
    const runs: string[] = []
    const page = cachedHandler(
      (e) => {
        const text = greet(e)
        runs.push(text)
        return text
      },
      { maxAge: 60, base: freshBase(), statusHeader: true },
    )
    for (const name of ["ada", undefined, "bob"]) {
      const e = visitor(name)
      const response = await runHandler(page, e)
      expect([await response.text(), response.headers.get("x-hamur-cache"), calledNoStore(e)]).toEqual([
        `for ${name ?? "nobody"}`,
        "BYPASS",
        true,
      ])
      expect(e.response.headers.get("cache-control")).toBe("private, no-store")
    }
    expect(runs).toEqual(["for nobody", "for ada", "for nobody", "for nobody", "for nobody", "for bob"])
  })

  test("a cached function that leaves runs for its own reader, and so does the cached page that calls it", async () => {
    context()
    const base = freshBase()
    let runs = 0
    const fn = defineCachedFunction(
      async () => {
        runs++
        return greet(useEvent())
      },
      { maxAge: 60, base, getKey: () => "k" },
    )
    const call = (e: HamurEvent) => context().run({ event: e }, () => fn())
    expect([await call(visitor("ada")), await call(visitor()), runs]).toEqual(["for ada", "for nobody", 4])
    const page = cachedHandler(async () => `page ${await fn()}`, { maxAge: 60, base })
    const visit = async (e: HamurEvent) => (await context().run({ event: e }, () => runHandler(page, e))).text()
    expect([await visit(visitor("bob")), await visit(visitor())]).toEqual(["page for bob", "page for nobody"])
  })

  test("the requests that waited for the fill each get their own answer", async () => {
    context()
    let open!: () => void
    const gate = new Promise<void>((resolve) => (open = resolve))
    const page = cachedHandler(
      async (e) => {
        await gate
        return greet(e)
      },
      { maxAge: 60, base: freshBase() },
    )
    const answers = ["ada", "bob", "eve"].map((name) => runHandler(page, visitor(name)))
    await Bun.sleep(5)
    open()
    expect(await Promise.all(answers.map(async (answer) => (await answer).text()))).toEqual([
      "for ada",
      "for bob",
      "for eve",
    ])
  })

  test("a fill that throws after it left gives its reader the answer of the second run, not the error", async () => {
    context()
    const page = cachedHandler(
      (e) => {
        const text = greet(e)
        if (text === "for nobody") throw new Error("refused")
        return text
      },
      { maxAge: 60, base: freshBase() },
    )
    expect(await (await runHandler(page, visitor("ada"))).text()).toBe("for ada")
  })

  test("a stale entry whose refresh leaves is gone", async () => {
    context()
    at(0)
    let closed = false
    const page = cachedHandler((e) => (closed ? greet(e) : "open"), { maxAge: 5, base: freshBase() })
    const waits: Promise<unknown>[] = []
    expect(await (await runHandler(page, visitor(undefined, waits))).text()).toBe("open")
    closed = true
    at(6)
    await (await runHandler(page, visitor(undefined, waits))).text()
    await Promise.all(waits)
    expect(await (await runHandler(page, visitor())).text()).toBe("for nobody")
  })

  test("once a streamed fill has begun it gives false, and the answer is not stored", async () => {
    context()
    const driver = memoryDriver()
    const base = `cache-test-${++mounts}`
    mountStorage(base, driver)
    const left: boolean[] = []
    let open!: () => void
    const gate = new Promise<void>((resolve) => (open = resolve))
    const page = cachedHandler(
      (e) =>
        new Response(
          new ReadableStream<Uint8Array>({
            start: (controller) => controller.enqueue(new TextEncoder().encode("a")),
            async pull(controller) {
              await gate
              left.push(leaveCache(e, DID))
              controller.enqueue(new TextEncoder().encode("b"))
              controller.close()
            },
          }),
        ),
      { maxAge: 60, base, streamFill: true },
    )
    const waits: Promise<unknown>[] = []
    const response = await runHandler(page, visitor("ada", waits))
    open()
    expect(await response.text()).toBe("ab")
    await Promise.all(waits)
    expect([left, driver.size]).toEqual([[false], 0])
  })

  test("outside a fill it takes the request out of the caches; false once a cache may keep the answer sent", () => {
    const open = visitor()
    expect([leaveCache(open, DID), skipsCaches(open), calledNoStore(open)]).toEqual([true, true, true])
    const sent = visitor()
    eventInternals(sent).answer.answered = true
    expect(leaveCache(sent, DID)).toBe(true)
    const shared = visitor()
    Object.assign(eventInternals(shared).answer, { answered: true, storable: () => true })
    expect([leaveCache(shared, DID), skipsCaches(shared)]).toEqual([false, false])
  })

  test("it throws where every answer is kept: a prerender, also from a request it made, and an isr answer on vercel", () => {
    const caught = (e: HamurEvent) => {
      try {
        leaveCache(e, DID)
      } catch (error) {
        return isHamurError(error) ? [error.status, error.message] : error
      }
      return undefined
    }
    const page = createEvent(markPrerender(new Request("http://localhost/guides/a")))
    const prerendered = [
      500,
      `/guides/a was prerendered and ${DID}; a prerendered file is for everyone; remove prerender from its route rule, or add the path to prerender.ignore when a crawled link led to it`,
    ]
    expect(caught(page)).toEqual(prerendered)
    const inner = event("/api/x")
    linkRequest(inner.request, page)
    expect(caught(inner)).toEqual(prerendered)
    const isr = event("/guides/a")
    eventInternals(isr).answer.keptByPlatform = true
    expect(caught(isr)).toEqual([
      500,
      `/guides/a has an isr rule and ${DID}; vercel keeps one answer for everyone; remove isr from its route rule`,
    ])
  })
})

describe("staleIfError", () => {
  beforeEach(() => void mountStorage("cache", memoryDriver()))

  type Report = { error: unknown; phase: string; options?: { handled?: boolean } }
  const watched = () => {
    const reports: Report[] = []
    const telemetry = {
      logger: createLogger({ sink: false }),
      requestIdHeader: "x-request-id",
      report: async (error: unknown, _event: HamurEvent, phase: string, options?: { handled?: boolean }) =>
        void reports.push({ error, phase, options }),
    }
    const request = (path: string, waits: Promise<unknown>[] = []) =>
      createEvent(new Request(`http://localhost${path}`), {
        waitUntil: (promise) => void waits.push(promise),
        telemetry: telemetry as never,
      })
    return { reports, request }
  }
  const answer = async (response: Response) => [
    response.status,
    await response.text(),
    response.headers.get("x-hamur-cache"),
  ]
  const gate = () => {
    let open!: () => void
    const opened = new Promise<void>((resolve) => (open = resolve))
    return { open, opened }
  }

  test("a handler that throws on its second run under swr keeps answering the first body, reports handled: false, and starts no refresh for 10 s", async () => {
    at(0)
    const { reports, request } = watched()
    let calls = 0
    const handler = cachedHandler(
      () => {
        if (++calls > 1) throw new Error("upstream down")
        return "first"
      },
      { maxAge: 1, base: freshBase(), statusHeader: true },
    )
    const waits: Promise<unknown>[] = []
    expect(await answer(await runHandler(handler, request("/p", waits)))).toEqual([200, "first", "MISS"])
    at(2)
    expect(await answer(await runHandler(handler, request("/p", waits)))).toEqual([200, "first", "STALE"])
    await Promise.all(waits)
    expect(calls).toBe(2)
    expect(reports).toHaveLength(1)
    expect(reports[0]).toMatchObject({ phase: "cache", options: { handled: false } })
    expect((reports[0]!.error as Error).message).toBe("upstream down")

    at(11.999)
    expect(await answer(await runHandler(handler, request("/p", waits)))).toEqual([200, "first", "STALE"])
    await Promise.all(waits)
    expect(calls).toBe(2)

    at(12)
    expect(await answer(await runHandler(handler, request("/p", waits)))).toEqual([200, "first", "STALE"])
    await Promise.all(waits)
    expect(calls).toBe(3)
    expect(reports).toHaveLength(2)
  })

  test("concurrent stale reads of a failing refresh report its error once", async () => {
    at(0)
    const { reports, request } = watched()
    let calls = 0
    const release = gate()
    const fn = defineCachedFunction(
      async (_event: HamurEvent) => {
        if (++calls === 1) return "first"
        await release.opened
        throw new Error("down")
      },
      { maxAge: 1, base: freshBase(), getKey: () => "k" },
    )
    const waits: Promise<unknown>[] = []
    expect(await fn(request("/", waits))).toBe("first")
    at(2)
    expect(await Promise.all([fn(request("/", waits)), fn(request("/", waits))])).toEqual(["first", "first"])
    release.open()
    await Promise.all(waits)
    expect(calls).toBe(2)
    expect(reports.map(({ phase, options }) => [phase, options?.handled])).toEqual([["cache", false]])
  })

  test("a request waiting on a fill that throws gets the expired entry as STALE; within 10 s the next one gets it without a fill", async () => {
    at(0)
    const { reports, request } = watched()
    let calls = 0
    let failing = false
    const handler = cachedHandler(
      () => {
        calls++
        if (failing) throw new Error("upstream down")
        return `body ${calls}`
      },
      { maxAge: 10, staleMaxAge: 10, staleIfError: 600, base: freshBase(), statusHeader: true },
    )
    expect(await answer(await runHandler(handler, request("/p")))).toEqual([200, "body 1", "MISS"])
    at(25)
    failing = true
    const both = await Promise.all([runHandler(handler, request("/p")), runHandler(handler, request("/p"))])
    expect(await Promise.all(both.map(answer))).toEqual([
      [200, "body 1", "STALE"],
      [200, "body 1", "STALE"],
    ])
    expect(calls).toBe(2)
    expect(reports.map(({ phase, options }) => [phase, options?.handled])).toEqual([["cache", false]])

    at(30)
    expect(await answer(await runHandler(handler, request("/p")))).toEqual([200, "body 1", "STALE"])
    expect(calls).toBe(2)

    at(35)
    failing = false
    expect(await answer(await runHandler(handler, request("/p")))).toEqual([200, "body 3", "MISS"])
  })

  test("without staleIfError the waiter gets the error; with it, past the window the entry is gone from storage", async () => {
    at(0)
    const { request } = watched()
    let failing = false
    const make = (staleIfError?: number) => {
      const base = freshBase()
      const fn = defineCachedFunction(
        async (_event: HamurEvent) => {
          if (failing) throw new Error("down")
          return "first"
        },
        {
          maxAge: 10,
          staleMaxAge: 10,
          base,
          getKey: () => "k",
          ...(staleIfError === undefined ? {} : { staleIfError }),
        },
      )
      return { fn, base }
    }
    const plain = make()
    const kept = make(30)
    expect([await plain.fn(request("/")), await kept.fn(request("/"))]).toEqual(["first", "first"])
    failing = true
    at(21)
    await expect(plain.fn(request("/"))).rejects.toThrow("down")
    expect(await useStorage(plain.base).getKeys()).toEqual([])
    expect(await kept.fn(request("/"))).toBe("first")
    at(49.9)
    expect(await useStorage(kept.base).getKeys()).toHaveLength(1)
    at(50)
    expect(await useStorage(kept.base).getKeys()).toEqual([])
    await expect(kept.fn(request("/"))).rejects.toThrow("down")
  })

  test("with staleIfError 0 an expire()d entry does not answer a failed fill", async () => {
    at(0)
    let failing = false
    const fn = defineCachedFunction(
      async () => {
        if (failing) throw new Error("down")
        return "first"
      },
      { maxAge: 10, swr: false, staleIfError: 0, base: freshBase() },
    )
    expect(await fn()).toBe("first")
    await fn.expire()
    failing = true
    at(1)
    await expect(fn()).rejects.toThrow("down")
  })

  test("without swr the window starts at maxAge, and an expire()d entry is served on error", async () => {
    at(0)
    const { request } = watched()
    let failing = false
    const handler = cachedHandler(
      () => {
        if (failing) throw new Error("down")
        return "first"
      },
      { maxAge: 10, swr: false, staleIfError: 30, base: freshBase(), statusHeader: true },
    )
    await runHandler(handler, request("/p"))
    await handler.expire("http://localhost/p")
    failing = true
    at(1)
    expect(await answer(await runHandler(handler, request("/p")))).toEqual([200, "first", "STALE"])
    at(39)
    expect(await answer(await runHandler(handler, request("/p")))).toEqual([200, "first", "STALE"])
    at(41)
    await expect(runHandler(handler, request("/p"))).rejects.toThrow("down")
  })

  test("a fill past maxResolveTime gives the waiters the expired entry instead of the 504", async () => {
    at(0)
    const { reports, request } = watched()
    let hang = false
    const handler = cachedHandler(() => (hang ? new Promise<string>(() => {}) : "first"), {
      maxAge: 1,
      swr: false,
      maxResolveTime: 0.25,
      staleIfError: 60,
      base: freshBase(),
      statusHeader: true,
    })
    await runHandler(handler, request("/p"))
    hang = true
    at(2)
    expect(await answer(await runHandler(handler, request("/p")))).toEqual([200, "first", "STALE"])
    expect(reports).toHaveLength(1)
    expect(reports[0]!.error).toMatchObject({ status: 504, message: "Cache fill timed out after 0.25s" })
  })

  test("an invalidate before the read or during the fill, and an expire during the fill, leave the error to the waiter", async () => {
    at(0)
    const { request } = watched()
    let failing = false
    let started = gate()
    let release = gate()
    const handler = cachedHandler(
      async () => {
        if (!failing) return "first"
        started.open()
        await release.opened
        throw new Error("down")
      },
      { maxAge: 1, swr: false, staleIfError: 600, base: freshBase() },
    )
    const url = "http://localhost/p"
    await runHandler(handler, request("/p"))
    failing = true
    at(2)
    await handler.invalidate(url)
    release.open()
    await expect(runHandler(handler, request("/p"))).rejects.toThrow("down")

    for (const change of [() => handler.invalidate(url), () => handler.expire(url)]) {
      failing = false
      at(10)
      await runHandler(handler, request("/p"))
      failing = true
      started = gate()
      release = gate()
      at(12)
      const waiter = runHandler(handler, request("/p"))
      await started.opened
      await change()
      release.open()
      await expect(waiter).rejects.toThrow("down")
    }
  })

  test("a revalidateTag while the fill runs leaves the error to the waiter", async () => {
    at(0)
    const { request } = watched()
    let failing = false
    const started = gate()
    const release = gate()
    const handler = cachedHandler(
      async () => {
        if (!failing) return "first"
        started.open()
        await release.opened
        throw new Error("down")
      },
      { maxAge: 1, swr: false, staleIfError: 600, base: freshBase(), tags: ["prices"] },
    )
    await runHandler(handler, request("/p"))
    failing = true
    at(2)
    const waiter = runHandler(handler, request("/p"))
    await started.opened
    await revalidateTag("prices")
    release.open()
    await expect(waiter).rejects.toThrow("down")
  })

  test("the pause after a failed refresh is dropped once it has run out, so a key never asked again does not stay", async () => {
    at(0)
    let failing = false
    const cache = createCache(
      "functions",
      async function paused() {
        return ""
      },
      { maxAge: 1, base: freshBase() },
      (_value: unknown): _value is string => true,
    )
    const waits: Promise<unknown>[] = []
    const read = (key: string) =>
      cache.get(
        [key],
        async () => {
          if (failing) throw new Error("down")
          return key
        },
        (promise) => void waits.push(promise),
        () => {},
      )
    for (const key of ["a", "b", "c"]) await read(key)
    failing = true
    at(2)
    expect([await read("a"), await read("b")]).toEqual(["a", "b"])
    await Promise.all(waits.splice(0))
    expect(cache.pausedKeys()).toBe(2)
    at(12)
    expect(await read("c")).toBe("c")
    await Promise.all(waits.splice(0))
    expect(cache.pausedKeys()).toBe(1)
  })

  test("an entry whose tag was revalidated is never served on error; a noStore fill leaves nothing to serve", async () => {
    at(0)
    const { request } = watched()
    let mode: "ok" | "fail" | "private" = "ok"
    const handler = cachedHandler(
      (e) => {
        if (mode === "fail") throw new Error("down")
        if (mode === "private") noStore(e)
        return mode
      },
      { maxAge: 1, swr: false, staleIfError: 600, base: freshBase(), tags: ["prices"] },
    )
    await runHandler(handler, request("/p"))
    await revalidateTag("prices")
    mode = "fail"
    at(2)
    await expect(runHandler(handler, request("/p"))).rejects.toThrow("down")

    mode = "ok"
    at(20)
    await runHandler(handler, request("/p"))
    mode = "private"
    at(22)
    expect(await (await runHandler(handler, request("/p"))).text()).toBe("private")
    mode = "fail"
    at(23)
    await expect(runHandler(handler, request("/p"))).rejects.toThrow("down")
  })

  test("the storage TTL grows by staleIfError", async () => {
    at(0)
    const base = freshBase()
    const spy = spyOn(useStorage(base), "setItem")
    const fn = defineCachedFunction(async () => 1, { maxAge: 10, staleMaxAge: 20, staleIfError: 600, base })
    await fn()
    expect(spy.mock.calls[0]![2]).toEqual({ ttl: 630 })
    spy.mockRestore()
  })

  test("staleIfError comes from server.cache.defaults and must be a non-negative number of seconds", async () => {
    expect(() => defineCachedFunction(async () => 1, { maxAge: 10, staleIfError: -1 })).toThrow(
      diagnostic("HAMUR_E2386", "Cache option staleIfError must be a non-negative number of seconds"),
    )
    expect(() => defineCachedFunction(async () => 1, { maxAge: 10, staleIfError: "1h" as never })).toThrow(
      diagnostic("HAMUR_E2386", "Cache option staleIfError must be a non-negative number of seconds"),
    )
    setCacheConfig({ defaults: { staleIfError: 100 } })
    try {
      at(0)
      const base = freshBase()
      const spy = spyOn(useStorage(base), "setItem")
      await defineCachedFunction(async () => 1, { maxAge: 10, swr: false, base })()
      expect(spy.mock.calls[0]![2]).toEqual({ ttl: 110 })
      spy.mockRestore()
    } finally {
      setCacheConfig()
    }
  })
})

test("cache.ts and hamur/server export no defineCachedHandler; a cached route is defineHandler's cache or a route rule", async () => {
  for (const module of [await import("./cache.ts"), await import("./index.ts")])
    expect("defineCachedHandler" in module).toBe(false)
})

describe("fills across requests on Workers", () => {
  let fake: ReturnType<typeof fakeWorkerd>
  beforeEach(() => void (fake = fakeWorkerd()))
  afterEach(() => fake.close())

  const settled = <T>(promise: Promise<T>) => Promise.race([promise, Bun.sleep(50).then(() => "never settled")])

  /** `defineCachedFunction` over `fake.io`, as a Worker's over D1; the `n`th call takes `slow(n)` ms. */
  function books(options: { swr?: boolean; maxAge?: number } = {}, slow: (n: number) => number = () => 1) {
    let calls = 0
    const fn = defineCachedFunction(
      async (search: string) => {
        const n = ++calls
        return fake.io(`${search}:${n}`, slow(n))
      },
      { maxAge: options.maxAge ?? 3600, swr: options.swr ?? true, maxResolveTime: 0, base: freshBase() },
    )
    return {
      fn,
      calls: () => calls,
      started: async (n: number) => {
        while (calls < n) await Bun.sleep(1)
      },
    }
  }

  test("a request that joined a fill of a request that ended gets its own fill, not workerd's error", async () => {
    const { fn, calls, started } = books({}, (n) => (n === 1 ? 5_000 : 1))
    const a = fake.request()
    const b = fake.request()
    void a.run(() => fn("harry")).catch(() => {})
    await started(1)
    const answer = b.run(() => fn("harry"))
    await Bun.sleep(1)
    a.end()
    expect(await settled(answer)).toBe("harry:2")
    expect(await fake.request().run(() => fn("harry"))).toBe("harry:2")
    expect(calls()).toBe(2)
  })

  test("a miss whose request ended mid-fill leaves no stuck key: the next request fills again and stores", async () => {
    const { fn, calls, started } = books({}, (n) => (n === 1 ? 5_000 : 1))
    const a = fake.request()
    void a.run(() => fn("harry"))
    await started(1)
    a.end({ drop: true })
    expect(await settled(fake.request().run(() => fn("harry")))).toBe("harry:2")
    expect(await settled(fake.request().run(() => fn("harry")))).toBe("harry:2")
    expect(calls()).toBe(2)
  })

  test("a stale refresh whose request ended is not joined: the next request refreshes through its own waitUntil", async () => {
    at(0)
    const { fn } = books({}, (n) => (n === 2 ? 20 : 1))
    expect(await fake.request().run(() => fn("harry"))).toBe("harry:1")
    at(3601)
    const a = fake.request()
    expect(await a.run(() => fn("harry"))).toBe("harry:1")
    a.end({ drop: true })
    const b = fake.request()
    expect(await b.run(() => fn("harry"))).toBe("harry:1")
    expect(b.waits).toHaveLength(1)
    expect(await settled(Promise.all(b.waits))).not.toBe("never settled")
    expect(await fake.request().run(() => fn("harry"))).toBe("harry:3")
  })

  test("calls of one request share a fill; two live requests each run their own", async () => {
    const { fn, calls } = books({ maxAge: 60 }, () => 5)
    const first = fake.request().run(() => Promise.all([fn("harry"), fn("harry")]))
    const second = fake.request().run(() => fn("harry"))
    const [[one, other], own] = [await first, await second]
    expect(one).toBe(other)
    expect(own).not.toBe(one)
    expect(calls()).toBe(2)
  })

  test("on Bun and Node two requests share one fill", async () => {
    fake.close()
    const { fn, calls } = books({ maxAge: 60 }, () => 5)
    expect(await Promise.all([fake.request().run(() => fn("harry")), fake.request().run(() => fn("harry"))])).toEqual([
      "harry:1",
      "harry:1",
    ])
    expect(calls()).toBe(1)
  })

  test("an invalidate in another request still keeps a running fill from storing, without awaiting it", async () => {
    const { fn, started } = books({ maxAge: 60 }, (n) => (n === 1 ? 10 : 1))
    const first = fake.request().run(() => fn("harry"))
    await started(1)
    await fake.request().run(() => fn.invalidate("harry"))
    expect(await first).toBe("harry:1")
    expect(await fake.request().run(() => fn("harry"))).toBe("harry:2")
  })
})

test("cacheLife and the tags option refuse what they cannot use with their codes", () => {
  expect(() => cacheLife(event("/x"), 5 as never)).toThrow(
    diagnostic("HAMUR_E2389", "cacheLife profile must be a profile name or { maxAge } (got 5)"),
  )
  expect(() => defineCachedFunction(async () => 1, { maxAge: 1, tags: "x" as never })).toThrow(
    diagnostic("HAMUR_E2398", "Cache option tags must be an array of tags or a function that returns one"),
  )
})
