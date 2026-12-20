import { afterEach, describe, expect, jest, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { AdapterServerEntry } from "../adapter/types.ts"
import type { AppContext } from "../app/app.ts"
import type { LoaderContext } from "../app/loader.ts"
import { createAppHandler, type LazyRoute } from "../runtime/handler.ts"
import type { RequestStore } from "./context.ts"
import { createEvent, type HamurEvent } from "./event.ts"
import { $fetch, createFetch, setAppFetch } from "./fetch.ts"
import { FetchError, type FetchContext } from "../shared/fetch.ts"
import { createHooks } from "../hooks/index.ts"
import { definePlugin, type ServerHooks } from "./plugin.ts"
import { cachedHandler } from "./cache.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage } from "./storage/index.ts"
import { eventHandler, heldBody, holdBody, runHandler, toResponse } from "./handler.ts"
import { createForwardedCookies, getCookie, setCookie } from "./cookie.ts"
import { getQuery } from "./utils.ts"
import { readBody } from "./body.ts"
import { rawRoutes, rootPlugins } from "../../../../tests/utils/route.ts"

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
  setAppFetch(undefined)
})

function noNetwork(): string[] {
  const calls: string[] = []
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    calls.push(String(input instanceof Request ? input.url : input))
    throw new TypeError("network disabled in this test")
  }) as unknown as typeof fetch
  return calls
}

const echo = async (request: Request) => {
  const { method, url, headers } = request
  const seen = {
    method,
    url,
    type: headers.get("content-type"),
    auth: headers.get("authorization"),
    cookie: headers.get("cookie"),
  }
  return Response.json({ ...seen, body: await request.text() })
}
const local = (app: (request: Request) => Promise<Response>) => createFetch({ local: () => app })

const queryOf = async (query: Record<string, unknown>, path = "/x") =>
  new URL((await local(echo)<{ url: string }>(path, { query })).url).search

describe("options", () => {
  test("query merges into the URL, baseURL prefixes it, objects become JSON", async () => {
    const f = local(echo)
    const data = await f("/items?a=1&b=2", {
      baseURL: "/api",
      method: "post",
      query: { b: 3, c: ["x", "y"], d: undefined },
      body: { n: 1 },
    })
    expect(data).toEqual({
      method: "POST",
      url: "http://localhost/api/items?a=1&b=3&c=x&c=y",
      type: "application/json",
      auth: null,
      cookie: null,
      body: '{"n":1}',
    })
  })

  test("a nested object is sent as JSON", async () => {
    expect(await queryOf({ filter: { tags: ["a"] } })).toBe("?filter=%7B%22tags%22%3A%5B%22a%22%5D%7D")
  })

  test("an object inside an array repeats the key, each element JSON", async () => {
    expect(await queryOf({ f: [{ a: 1 }, "b", { c: null }] })).toBe("?f=%7B%22a%22%3A1%7D&f=b&f=%7B%22c%22%3Anull%7D")
  })

  test("a Date is an ISO string", async () => {
    expect(await queryOf({ at: new Date("2026-10-24T10:00:00.000Z") })).toBe("?at=2026-10-24T10%3A00%3A00.000Z")
  })

  test("null is an empty value and undefined is skipped", async () => {
    expect(await queryOf({ a: null, b: undefined, c: [null, undefined, "x"] })).toBe("?a=&c=&c=x")
  })

  test("strings, numbers, booleans and primitive arrays are unchanged", async () => {
    expect(await queryOf({ s: "a b", n: 3, t: true, f: false, l: [1, "x", false] })).toBe(
      "?s=a+b&n=3&t=true&f=false&l=1&l=x&l=false",
    )
  })

  test("a key already in the URL is replaced by an object value", async () => {
    expect(await queryOf({ a: { k: 1 } }, "/x?a=old&b=2")).toBe("?b=2&a=%7B%22k%22%3A1%7D")
  })

  test("a string, FormData or URLSearchParams body is sent as is", async () => {
    const f = local(echo)
    expect((await f<{ body: string }>("/x", { method: "POST", body: "plain" })).body).toBe("plain")
    expect(
      (await f<{ type: string }>("/x", { method: "POST", body: new URLSearchParams({ a: "1" }) })).type,
    ).toStartWith("application/x-www-form-urlencoded")
    const form = new FormData()
    form.set("a", "1")
    expect((await f<{ type: string }>("/x", { method: "POST", body: form })).type).toStartWith("multipart/form-data")
  })

  test("responseType: json by content type, else text; blob, arrayBuffer, stream on request; 204 is undefined", async () => {
    const f = local(async (request) => {
      const path = new URL(request.url).pathname
      if (path === "/json") return Response.json({ ok: true })
      if (path === "/empty") return new Response(null, { status: 204 })
      return new Response("hello", { headers: { "content-type": "text/plain" } })
    })
    expect(await f("/json")).toEqual({ ok: true })
    expect(await f("/text")).toBe("hello")
    expect(await f("/json", { responseType: "text" })).toBe('{"ok":true}')
    expect(await (await f<Blob>("/text", { responseType: "blob" })).text()).toBe("hello")
    expect(new TextDecoder().decode(await f<ArrayBuffer>("/text", { responseType: "arrayBuffer" }))).toBe("hello")
    expect(await new Response(await f<ReadableStream>("/text", { responseType: "stream" })).text()).toBe("hello")
    expect(await f("/empty")).toBeUndefined()
  })

  test("non-2xx throws FetchError with status, statusText, parsed data and url", async () => {
    const f = local(async () => Response.json({ reason: "nope" }, { status: 404, statusText: "Not Found" }))
    const error = (await f("/missing?q=1").catch((e) => e)) as FetchError
    expect(error).toBeInstanceOf(FetchError)
    expect(error.status).toBe(404)
    expect(error.statusText).toBe("Not Found")
    expect(error.data).toEqual({ reason: "nope" })
    expect(error.url).toBe("/missing?q=1")
    expect(error.message).toBe("GET /missing?q=1: 404 Not Found")
  })

  test("$fetch.raw returns the response and the data", async () => {
    const { response, data } = await local(async () => Response.json([1], { headers: { "x-a": "1" } })).raw("/x")
    expect(response.headers.get("x-a")).toBe("1")
    expect(data).toEqual([1])
  })

  test("retry: GET retries a network error once by default, POST does not, retry overrides", async () => {
    let calls = 0
    const flaky = local(async () => {
      if (++calls % 2 === 1) throw new TypeError("connection reset")
      return Response.json({ calls })
    })
    expect(await flaky("/x")).toEqual({ calls: 2 })
    calls = 0
    await expect(flaky("/x", { method: "POST" })).rejects.toThrow("connection reset")
    calls = 0
    expect(await flaky("/x", { method: "POST", retry: 1 })).toEqual({ calls: 2 })
    calls = 0
    await expect(flaky("/x", { retry: 0 })).rejects.toThrow("connection reset")
  })

  test("timeout and signal abort the call", async () => {
    const slow = local(() => new Promise<Response>(() => {}))
    const timedOut = await slow("/x", { timeout: 10 }).catch((e) => e)
    expect((timedOut as DOMException).name).toBe("TimeoutError")
    const controller = new AbortController()
    const pending = slow("/x", { signal: controller.signal })
    controller.abort(new Error("stop"))
    await expect(pending).rejects.toThrow("stop")
  })

  test("absolute URLs and protocol-relative URLs go to the network fetch", async () => {
    const calls = noNetwork()
    const f = local(echo)
    await expect(f("https://example.com/a", { retry: 0 })).rejects.toThrow("network disabled")
    await expect(f("//example.com/a", { retry: 0 })).rejects.toThrow("network disabled")
    expect(calls).toEqual(["https://example.com/a", "//example.com/a"])
  })
})

describe("the default baseURL", () => {
  const urlOf = async (f: ReturnType<typeof createFetch>, url: string, options?: Parameters<typeof f>[1]) =>
    ((await f(url, options)) as { url: string }).url

  test("a URL starting with / is joined to the base before the query; an explicit baseURL, an absolute URL and // are left alone", async () => {
    const f = createFetch({ local: () => echo, baseURL: "/base/" })
    expect(await urlOf(f, "/api/x")).toBe("http://localhost/base/api/x")
    expect(await urlOf(f, "/api/x?a=1", { query: { b: 2 } })).toBe("http://localhost/base/api/x?a=1&b=2")
    expect(await urlOf(f, "/")).toBe("http://localhost/base/")
    expect(await urlOf(f, "/base/api/x", { baseURL: "/" })).toBe("http://localhost/base/api/x")
    expect(await urlOf(f, "/x", { baseURL: "/other" })).toBe("http://localhost/other/x")
  })

  test("an absolute URL, a //host URL and a relative one go to the network unchanged", async () => {
    const calls = noNetwork()
    const f = createFetch({ local: () => echo, baseURL: "/base/" })
    for (const url of ["https://example.com/a", "//example.com/a", "a/b"]) await f(url, { retry: 0 }).catch(() => {})
    expect(calls).toEqual(["https://example.com/a", "//example.com/a", "a/b"])
  })

  test("the default base / changes nothing", async () => {
    expect(await urlOf(createFetch({ local: () => echo, baseURL: "/" }), "/api/x")).toBe("http://localhost/api/x")
    expect(await urlOf(createFetch({ local: () => echo }), "/api/x")).toBe("http://localhost/api/x")
  })

  test("a function is read on every call; without a local app the network fetch gets the joined URL", async () => {
    let base = "/a/"
    const calls = noNetwork()
    const f = createFetch({ baseURL: () => base })
    await f("/x", { retry: 0 }).catch(() => {})
    base = "/b"
    await f("/x", { retry: 0 }).catch(() => {})
    expect(calls).toEqual(["/a/x", "/b/x"])
  })

  test("the exported $fetch takes the base from setAppFetch", async () => {
    setAppFetch(echo, "/base/")
    expect(((await $fetch("/api/x")) as { url: string }).url).toBe("http://localhost/base/api/x")
    expect(((await $fetch("/base/api/x", { baseURL: "/" })) as { url: string }).url).toBe("http://localhost/base/api/x")
    setAppFetch(echo)
    expect(((await $fetch("/api/x")) as { url: string }).url).toBe("http://localhost/api/x")
  })
})

describe("in process", () => {
  const adapter: AdapterServerEntry = { render: async () => ({ body: "" }) }

  test("a loader's ctx.fetch calls a server route with no socket, forwarding cookie and authorization", async () => {
    const calls = noNetwork()
    let seen: unknown
    const routes: LazyRoute[] = [
      {
        name: "index",
        path: "/",
        component: async () => ({ default: () => "" }),
        loader: async () => ({
          load: async (ctx: LoaderContext) => (seen = await ctx.fetch("/api/me", { query: { x: "1" } })),
        }),
        children: [],
      },
    ]
    const handler = createAppHandler({
      routes,
      adapter,
      rootId: "r",
      serverRoutes: rawRoutes([
        {
          name: "api-me",
          path: "/api/me",
          handler: async () => ({
            default: eventHandler((event) => ({
              session: getCookie(event, "sid"),
              auth: event.request.headers.get("authorization"),
              query: getQuery(event),
              origin: event.url.origin,
            })),
          }),
        },
      ]),
    })
    const response = await handler.fetch(
      new Request("http://127.0.0.1:1/", { headers: { cookie: "sid=abc", authorization: "Bearer t" } }),
    )
    expect(response.status).toBe(200)
    expect(seen).toEqual({ session: "abc", auth: "Bearer t", query: { x: "1" }, origin: "http://127.0.0.1:1" })
    expect(calls).toEqual([])
  })

  test("the app context's fetch forwards cookie and authorization in process and never to another origin", async () => {
    const outside: Headers[] = []
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      outside.push(new Headers(init?.headers))
      return Response.json({ outside: true })
    }) as unknown as typeof fetch
    let seen: unknown[] = []
    const handler = createAppHandler({
      routes: [{ name: "index", path: "/", component: async () => ({ default: () => "" }), children: [] }],
      adapter: {
        render: async ({ app }) => {
          const fetch = (app as AppContext).fetch!
          seen = [await fetch("/api/me"), await fetch("https://third.party.test/me")]
          return { body: "" }
        },
      },
      rootId: "r",
      serverRoutes: rawRoutes([
        {
          name: "api-me",
          path: "/api/me",
          handler: async () => ({
            default: eventHandler((event) => ({
              cookie: event.request.headers.get("cookie"),
              auth: event.request.headers.get("authorization"),
            })),
          }),
        },
      ]),
    })
    const response = await handler.fetch(
      new Request("http://127.0.0.1:1/", { headers: { cookie: "sid=abc", authorization: "Bearer t" } }),
    )
    expect(response.status).toBe(200)
    expect(seen).toEqual([{ cookie: "sid=abc", auth: "Bearer t" }, { outside: true }])
    expect(outside).toHaveLength(1)
    expect(outside[0]!.get("cookie")).toBeNull()
    expect(outside[0]!.get("authorization")).toBeNull()
  })

  test("headers given by the caller win over forwarded ones", async () => {
    const event = createEvent(new Request("http://localhost/", { headers: { cookie: "a=1", authorization: "x" } }))
    const f = createFetch({ local: () => echo, event })
    expect(await f("/x", { headers: { authorization: "mine" } })).toMatchObject({ auth: "mine", cookie: "a=1" })
  })

  test("the exported $fetch reaches the last created app handler in process", async () => {
    const calls = noNetwork()
    createAppHandler({
      routes: [],
      adapter,
      rootId: "r",
      serverRoutes: rawRoutes([
        {
          name: "api-echo",
          path: "/api/echo",
          method: "POST",
          handler: async () => ({ default: eventHandler(async (event) => ({ got: await readBody(event) })) }),
        },
      ]),
    })
    expect(await $fetch("/api/echo", { method: "POST", body: { a: 1 } })).toEqual({ got: { a: 1 } })
    const missing = (await $fetch("/api/none").catch((e) => e)) as FetchError
    expect(missing.status).toBe(404)
    expect(calls).toEqual([])
  })

  test("a response's cookies stay on the inner response", async () => {
    const f = local(async (request) => {
      const event = createEvent(request)
      setCookie(event, "k", "v")
      return new Response("{}", { headers: event.response.headers })
    })
    const { response } = await f.raw("/x")
    expect(response.headers.getSetCookie()).toEqual(["k=v; Path=/"])
  })
})

describe("an answer held as text", () => {
  const caller = () => createEvent(new Request("http://localhost/"))
  const json = { "content-type": "application/json; charset=utf-8" }
  const answering = (text: string, init: ResponseInit, held: boolean) => async () => {
    const answer = new Response(text, init)
    return held ? holdBody(answer, text) : answer
  }

  test("gives what the same answer read from its stream gives", async () => {
    const cases: Array<[string, ResponseInit, Parameters<typeof $fetch>[1]?]> = [
      ['{"a":[1,"é"]}', { headers: json }],
      ['{"a":1}', { headers: json }, { responseType: "text" }],
      ['{"a":1}', { headers: json }, { responseType: "blob" }],
      ['{"a":1}', { headers: json }, { responseType: "arrayBuffer" }],
      ['{"a":1}', { headers: json }, { parseResponse: (text) => `parsed ${text}` }],
      ["not json", { headers: json }],
      ["", { headers: json }],
      ["", { headers: { "content-type": "text/plain" } }],
      ["\uFEFFé\uD800!", { headers: { "content-type": "text/plain" } }],
      ["\uFEFF1", { headers: json }],
      ["<p>x</p>", { headers: { "content-type": "text/html" } }],
      ['{"a":1}', { headers: json, status: 201 }],
      ['{"a":1}', { headers: json }, { maxBytes: 3 }],
      ['{"message":"no"}', { headers: json, status: 404 }],
      ['{"message":"no"}', { headers: json, status: 404 }, { ignoreResponseError: true }],
    ]
    const shown = async (data: unknown) =>
      data instanceof Blob
        ? ["blob", data.type, await data.text()]
        : data instanceof ArrayBuffer
          ? ["bytes", ...new Uint8Array(data)]
          : data instanceof Error
            ? [data.constructor.name, data.message, (data as FetchError).data]
            : data
    for (const [text, init, options] of cases) {
      const got = await Promise.all(
        [true, false].map(async (held) =>
          shown(
            await createFetch({ local: () => answering(text, init, held), event: caller() })("/x", options).catch(
              (error: unknown) => error,
            ),
          ),
        ),
      )
      expect(got[0]).toEqual(got[1])
    }
  })

  test("two calls of one event send one request and get their own copies", async () => {
    let runs = 0
    const event = caller()
    const value = { list: [1] }
    const f = createFetch({ local: () => async () => (runs++, toResponse(value, event)), event })
    const [first, second] = await Promise.all([f<typeof value>("/x"), f<typeof value>("/x")])
    first.list.push(2)
    expect([second, value, await f("/x"), runs]).toEqual([{ list: [1] }, { list: [1] }, { list: [1] }, 1])
  })

  test("raw and every hook of the call still get a Response with its body", async () => {
    const event = caller()
    const f = createFetch({ local: () => async () => toResponse({ a: 1 }, event), event })
    const raw = await f.raw("/x")
    expect([Object.keys(raw), raw.data, raw.response.status]).toEqual([["response", "data"], { a: 1 }, 200])
    expect(raw.response.headers.get("content-type")).toBe("application/json; charset=utf-8")
    const seen: unknown[] = []
    let kept: FetchContext | undefined
    await f("/x", { onResponse: async ({ response }) => void seen.push(await response!.clone().json()) })
    await f("/x", { onRequest: (ctx) => void (kept = ctx) })
    expect([seen, kept!.response!.status]).toEqual([[{ a: 1 }], 200])
  })

  test("a fetch:response hook that read the body fails the call as before", async () => {
    const hooks = createHooks<ServerHooks>()
    hooks.hook("fetch:response", async ({ response }) => void (await response.text()))
    const event = caller()
    const inner = toResponse({ a: 1 }, event)
    expect(heldBody(inner)).toBe('{"a":1}')
    const f = createFetch({ local: () => async () => inner, event, hooks: () => hooks })
    expect(await f("/x").catch((error: unknown) => error)).toBeInstanceOf(TypeError)
  })
})

describe("the request abort", () => {
  const slowRoute = (ms: number) => {
    const seen = { started: 0, aborted: 0, finished: 0 }
    const started = Promise.withResolvers<void>()
    const settled = Promise.withResolvers<void>()
    const app = async (request: Request) => {
      const event = createEvent(request)
      seen.started++
      started.resolve()
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms)
        event.request.signal.addEventListener("abort", () => (clearTimeout(timer), resolve()), { once: true })
      })
      if (event.request.signal.aborted) seen.aborted++
      else seen.finished++
      settled.resolve()
      return Response.json({ done: true })
    }
    return { seen, app, started: started.promise, settled: settled.promise }
  }

  test("an in-process call aborts with the event's request: the route sees the abort and the call rejects with its reason", async () => {
    const { seen, app, started, settled } = slowRoute(10_000)
    const client = new AbortController()
    const f = createFetch({
      local: () => app,
      event: createEvent(new Request("http://localhost/page", { signal: client.signal })),
    })
    const pending = f("/api/slow").catch((e) => e)
    await started
    client.abort(new Error("client left"))
    const error = (await pending) as Error
    expect(error.message).toBe("client left")
    await settled
    expect(seen).toEqual({ started: 1, aborted: 1, finished: 0 })
  })

  test("without an abort the call answers as before", async () => {
    const { seen, app } = slowRoute(30)
    const f = createFetch({
      local: () => app,
      event: createEvent(new Request("http://localhost/page", { signal: new AbortController().signal })),
    })
    expect(await f("/api/slow")).toEqual({ done: true })
    expect(seen).toEqual({ started: 1, aborted: 0, finished: 1 })
  })

  test("a network call is not aborted by the event's request", async () => {
    let aborted = false
    const server = Bun.serve({
      port: 0,
      fetch: async (request) => {
        await Bun.sleep(80)
        aborted = request.signal.aborted
        return Response.json({ net: true })
      },
    })
    try {
      const client = new AbortController()
      const f = createFetch({
        local: () => echo,
        event: createEvent(new Request("http://localhost/page", { signal: client.signal })),
      })
      const pending = f(`http://localhost:${server.port}/api`)
      setTimeout(() => client.abort(new Error("client left")), 10)
      expect(await pending).toEqual({ net: true })
      expect(aborted).toBe(false)
    } finally {
      server.stop(true)
    }
  })

  test("options.signal and timeout still abort on their own, combined with the request's", async () => {
    const event = createEvent(new Request("http://localhost/page", { signal: new AbortController().signal }))
    const f = createFetch({ local: () => slowRoute(300).app, event })
    const own = new AbortController()
    const pending = f("/x", { signal: own.signal }).catch((e) => e)
    own.abort(new Error("mine"))
    expect(((await pending) as Error).message).toBe("mine")
    expect(((await f("/x", { timeout: 10 }).catch((e) => e)) as DOMException).name).toBe("TimeoutError")
    const client = new AbortController()
    const both = createFetch({
      local: () => slowRoute(300).app,
      event: createEvent(new Request("http://localhost/page", { signal: client.signal })),
    })
    const pendingBoth = both("/x", { signal: new AbortController().signal, timeout: 1000 }).catch((e) => e)
    client.abort(new Error("client left"))
    expect(((await pendingBoth) as Error).message).toBe("client left")
  })

  test("a call under a cached handler keeps running after the first client aborts, and fills the cache", async () => {
    const { seen, app, started } = slowRoute(60)
    const base = "fetch-abort-cache"
    mountStorage(base, memoryDriver())
    const cached = cachedHandler(async (event) => createFetch({ local: () => app, event })("/api/slow"), {
      maxAge: 60,
      base,
    })
    const client = new AbortController()
    const first = createEvent(new Request("http://localhost/page", { signal: client.signal }))
    const pending = runHandler(cached, first)
    void started.then(() => client.abort(new Error("client left")))
    expect(await (await pending).json()).toEqual({ done: true })
    expect(seen).toEqual({ started: 1, aborted: 0, finished: 1 })
    const again = await runHandler(cached, createEvent(new Request("http://localhost/page")))
    expect(await again.json()).toEqual({ done: true })
    expect(seen.started).toBe(1)
  })
})

describe("forwarded cookies", () => {
  const recorder = (event = createEvent(new Request("http://localhost/page", { headers: { cookie: "sid=old" } }))) => {
    const calls: Array<{ lines: string[]; url: string; method: string }> = []
    const cookies = createForwardedCookies(event)
    return {
      event,
      calls,
      cookies: {
        forward: (lines: string[], url: string, method: string) => (
          calls.push({ lines, url, method }),
          cookies.forward(lines, url, method)
        ),
        header: () => cookies.header(),
      },
    }
  }
  const twoCookies = (status: number) => async () => {
    const headers = new Headers({ "content-type": "application/json" })
    headers.append("set-cookie", "a=1; Path=/")
    headers.append("set-cookie", "b=2; Path=/")
    return new Response("{}", { status, headers })
  }

  test("an in-process answer hands both set-cookie lines to forward, for a 200 and for a 403", async () => {
    for (const status of [200, 403]) {
      const { event, calls, cookies } = recorder()
      const f = createFetch({ local: () => twoCookies(status), event, cookies })
      await f("/api/x", { method: "post" }).catch(() => {})
      expect(calls).toEqual([{ lines: ["a=1; Path=/", "b=2; Path=/"], url: "/api/x", method: "POST" }])
      expect(event.response.headers.getSetCookie()).toEqual(["a=1; Path=/", "b=2; Path=/"])
    }
  })

  test("a network call never forwards, even to an absolute URL of the same host", async () => {
    using server = Bun.serve({
      port: 0,
      fetch: () => new Response("ok", { headers: { "set-cookie": "net=1; Path=/" } }),
    })
    const { event, calls, cookies } = recorder(createEvent(new Request(`http://localhost:${server.port}/page`)))
    const f = createFetch({ local: () => twoCookies(200), event, cookies })
    expect(await f(`http://localhost:${server.port}/api/x`)).toBe("ok")
    expect(calls).toEqual([])
    expect(event.response.headers.has("set-cookie")).toBe(false)
  })

  test("a later in-process call sends the cookies an earlier one set; a Max-Age=0 cookie is gone", async () => {
    const { event, cookies } = recorder()
    const f = createFetch({
      local: () => async (request) => {
        const path = new URL(request.url).pathname
        const headers = new Headers({ "content-type": "application/json" })
        if (path === "/login") headers.append("set-cookie", "sid=new; Path=/")
        if (path === "/logout") headers.append("set-cookie", "sid=; Max-Age=0; Path=/")
        return new Response(JSON.stringify({ cookie: request.headers.get("cookie") }), { headers })
      },
      event,
      cookies,
    })
    expect(await f("/seen")).toEqual({ cookie: "sid=old" })
    await f("/login")
    expect(await f("/seen")).toEqual({ cookie: "sid=new" })
    await f("/logout")
    expect(await f("/seen")).toEqual({ cookie: null })
  })

  test("without cookies (the bare $fetch) nothing is forwarded", async () => {
    const event = createEvent(new Request("http://localhost/page", { headers: { cookie: "sid=old" } }))
    await createFetch({ local: () => twoCookies(200), event })("/api/x")
    expect(event.response.headers.has("set-cookie")).toBe(false)
    setAppFetch(twoCookies(200))
    await $fetch("/api/x")
    expect(event.response.headers.has("set-cookie")).toBe(false)
  })
})

async function advance(ms: number): Promise<void> {
  for (let i = 0; i < 30; i++) await Promise.resolve()
  jest.advanceTimersByTime(ms)
  for (let i = 0; i < 30; i++) await Promise.resolve()
}

describe("interceptors", () => {
  afterEach(() => jest.useRealTimers())

  test("an onRequest header reaches the server and a later hook sees the earlier one's change", async () => {
    const order: string[] = []
    const f = local(echo)
    const data = await f<{ auth: string; url: string }>("/x", {
      onRequest: [
        (ctx) => {
          order.push("a")
          ctx.options.headers.set("authorization", "Bearer 1")
          ctx.options.query = { ...ctx.options.query, q: "1" }
        },
        async (ctx) => {
          order.push(`b:${ctx.options.headers.get("authorization")}`)
          ctx.request = "/y"
        },
      ],
    })
    expect(order).toEqual(["a", "b:Bearer 1"])
    expect(data).toMatchObject({ auth: "Bearer 1", url: "http://localhost/y?q=1" })
  })

  test("an interceptor that throws is the fetch error and nothing is sent", async () => {
    let sent = 0
    const f = local(async () => (sent++, Response.json({})))
    await expect(
      f("/x", {
        onRequest: () => {
          throw new Error("denied")
        },
      }),
    ).rejects.toThrow("denied")
    expect(sent).toBe(0)
    await expect(
      f("/x", {
        onResponse: () => {
          throw new Error("after")
        },
      }),
    ).rejects.toThrow("after")
    const failing = local(async () => new Response("no", { status: 500 }))
    await expect(
      failing("/x", {
        retry: 0,
        onResponseError: () => {
          throw new Error("hook")
        },
      }),
    ).rejects.toThrow("hook")
  })

  test("onRequest header changes do not leak into the caller's options or into other calls", async () => {
    const options = {
      headers: { "x-base": "1" },
      onRequest: (ctx: FetchContext) => void ctx.options.headers.set("x-leak", "1"),
    }
    const seen: Headers[] = []
    const f = createFetch({ local: () => async (request) => (seen.push(request.headers), Response.json({})) })
    await f("/x", options)
    await f("/x", { headers: options.headers })
    expect(options.headers).toEqual({ "x-base": "1" })
    expect(seen[0]!.get("x-leak")).toBe("1")
    expect(seen[1]!.get("x-leak")).toBeNull()
  })

  test("onResponseError sees the 401 and the FetchError that is thrown", async () => {
    const seen: { status?: number; error?: unknown }[] = []
    const f = local(async () => Response.json({ why: "no" }, { status: 401 }))
    const thrown = await f("/x", {
      onResponseError: (ctx) => void seen.push({ status: ctx.response?.status, error: ctx.error }),
    }).catch((e) => e)
    expect(thrown).toBeInstanceOf(FetchError)
    expect(thrown).toMatchObject({ status: 401, data: { why: "no" } })
    expect(seen).toEqual([{ status: 401, error: thrown }])
  })

  test("onResponse runs for success, onRequestError for a thrown call, ignoreResponseError returns the body", async () => {
    const log: string[] = []
    const boom = local(async () => {
      throw new TypeError("reset")
    })
    await expect(
      boom("/x", { retry: 0, onRequestError: (ctx) => void log.push(`err:${(ctx.error as Error).message}`) }),
    ).rejects.toThrow("reset")
    const ok = local(async () => Response.json({ a: 1 }))
    await ok("/x", { onResponse: (ctx) => void log.push(`ok:${ctx.response!.status}`) })
    const nf = local(async () => Response.json({ missing: true }, { status: 404 }))
    expect(
      await nf("/x", {
        ignoreResponseError: true,
        onResponseError: (ctx) => void log.push(`ignored:${ctx.response!.status}`),
      }),
    ).toEqual({ missing: true })
    expect(log).toEqual(["err:reset", "ok:200", "ignored:404"])
  })

  test("parseResponse replaces JSON.parse", async () => {
    const f = local(async () => new Response('{"n":1}', { headers: { "content-type": "application/json" } }))
    expect(await f("/x", { parseResponse: (text) => ({ raw: text }) })).toEqual({ raw: '{"n":1}' })
  })
})

describe("retry", () => {
  afterEach(() => jest.useRealTimers())

  const flaky = (statuses: number[], headers: Record<string, string> = {}) => {
    let calls = 0
    const fn = local(async () => {
      const status = statuses[Math.min(calls++, statuses.length - 1)]!
      return status === 200 ? Response.json({ calls }) : new Response("busy", { status, headers })
    })
    return { fn, calls: () => calls }
  }

  test("503 then 200 with retry: 1 returns the data after retryDelay", async () => {
    jest.useFakeTimers()
    const { fn, calls } = flaky([503, 200])
    let done: unknown
    const pending = fn("/x", { retry: 1, retryDelay: 500 }).then((d) => (done = d))
    await advance(499)
    expect(done).toBeUndefined()
    expect(calls()).toBe(1)
    await advance(1)
    await pending
    expect(done).toEqual({ calls: 2 })
  })

  test("retryDelay as a function gets the failed attempt's context", async () => {
    jest.useFakeTimers()
    const { fn } = flaky([429, 200])
    const statuses: (number | undefined)[] = []
    const pending = fn("/x", { retryDelay: (ctx) => (statuses.push(ctx.response?.status), 10) })
    await advance(10)
    expect(await pending).toEqual({ calls: 2 })
    expect(statuses).toEqual([429])
  })

  test("a status outside retryStatusCodes, or retry 0, is not retried; retryStatusCodes can add one", async () => {
    const a = flaky([404, 200])
    await expect(a.fn("/x")).rejects.toBeInstanceOf(FetchError)
    expect(a.calls()).toBe(1)
    const b = flaky([503, 200])
    await expect(b.fn("/x", { retry: 0 })).rejects.toBeInstanceOf(FetchError)
    expect(b.calls()).toBe(1)
    const c = flaky([404, 200])
    expect(await c.fn("/x", { retryStatusCodes: [404] })).toEqual({ calls: 2 })
  })

  test("a non-idempotent method is not retried on a status unless retry says so", async () => {
    const a = flaky([503, 200])
    await expect(a.fn("/x", { method: "POST" })).rejects.toBeInstanceOf(FetchError)
    expect(a.calls()).toBe(1)
    const b = flaky([503, 200])
    expect(await b.fn("/x", { method: "POST", retry: 1 })).toEqual({ calls: 2 })
  })

  test("exhausted retries throw the last answer's FetchError", async () => {
    const { fn, calls } = flaky([503])
    await expect(fn("/x", { retry: 2 })).rejects.toMatchObject({ status: 503 })
    expect(calls()).toBe(3)
  })

  test("Retry-After in seconds replaces retryDelay; more than 60 s throws without a retry", async () => {
    jest.useFakeTimers()
    const short = flaky([429, 200], { "retry-after": "2" })
    const pending = short.fn("/x", { retryDelay: 0 })
    await advance(1999)
    expect(short.calls()).toBe(1)
    await advance(1)
    expect(await pending).toEqual({ calls: 2 })
    const long = flaky([503, 200], { "retry-after": "120" })
    await expect(long.fn("/x", { retry: 3 })).rejects.toMatchObject({ status: 503 })
    expect(long.calls()).toBe(1)
  })

  test("Retry-After as an HTTP date is honoured", async () => {
    jest.useFakeTimers()
    const date = new Date(Date.now() + 3000).toUTCString()
    const { fn, calls } = flaky([503, 200], { "retry-after": date })
    const pending = fn("/x")
    await advance(1500)
    expect(calls()).toBe(1)
    await advance(2000)
    expect(await pending).toEqual({ calls: 2 })
  })

  test("an abort during the delay rejects with the reason and does not retry", async () => {
    jest.useFakeTimers()
    const { fn, calls } = flaky([503, 200])
    const controller = new AbortController()
    const pending = fn("/x", { retryDelay: 10_000, signal: controller.signal }).catch((e) => e)
    await advance(100)
    controller.abort(new Error("stop"))
    expect(((await pending) as Error).message).toBe("stop")
    await advance(20_000)
    expect(calls()).toBe(1)
  })

  test("a stream body is never retried on a status", async () => {
    const { fn, calls } = flaky([503, 200])
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1]))
        controller.close()
      },
    })
    await expect(fn("/x", { method: "POST", retry: 2, body })).rejects.toMatchObject({ status: 503 })
    expect(calls()).toBe(1)
  })

  test("a thrown call waits retryDelay before the next attempt", async () => {
    jest.useFakeTimers()
    let calls = 0
    const f = local(async () => {
      if (++calls === 1) throw new TypeError("reset")
      return Response.json({ calls })
    })
    const pending = f("/x", { retryDelay: 300 })
    await advance(299)
    expect(calls).toBe(1)
    await advance(1)
    expect(await pending).toEqual({ calls: 2 })
  })
})

describe("$fetch.create", () => {
  test("merges defaults under the call: baseURL, headers by name, query by key", async () => {
    const seen: Request[] = []
    const api = createFetch({ local: () => async (request) => (seen.push(request), Response.json({})) }).create({
      baseURL: "/api",
      headers: { "x-k": "1", "x-d": "d" },
      query: { a: "1", b: "1" },
    })
    await api("/todos", { headers: { "X-K": "2" }, query: { b: "2" } })
    expect(seen[0]!.url).toBe("http://localhost/api/todos?a=1&b=2")
    expect(seen[0]!.headers.get("x-k")).toBe("2")
    expect(seen[0]!.headers.get("x-d")).toBe("d")
  })

  test("hook arrays concatenate with the defaults' hooks first", async () => {
    const order: string[] = []
    const api = local(echo)
      .create({ onRequest: () => void order.push("default") })
      .create({ onRequest: [() => void order.push("second")] })
    await api("/x", { onRequest: () => void order.push("call") })
    expect(order).toEqual(["default", "second", "call"])
  })

  test("defaults are copied: changing the object or a hook's headers later does not reach other calls", async () => {
    const defaults = { headers: { "x-k": "1" } as Record<string, string>, query: { a: "1" } as Record<string, unknown> }
    const seen: Request[] = []
    const base = createFetch({ local: () => async (request) => (seen.push(request), Response.json({})) })
    const api = base.create({
      ...defaults,
      onRequest: (ctx) => {
        ctx.options.headers.set("x-leak", "1")
        ctx.options.query!["leak"] = "1"
      },
    })
    defaults.headers["x-k"] = "changed"
    defaults.query["a"] = "changed"
    await api("/x")
    await api("/x")
    await base.create(defaults)("/x")
    expect(new URL(seen[0]!.url).search).toBe("?a=1&leak=1")
    expect(seen[0]!.headers.get("x-k")).toBe("1")
    expect(new URL(seen[1]!.url).search).toBe("?a=1&leak=1")
    expect(seen[2]!.headers.get("x-leak")).toBeNull()
    expect(new URL(seen[2]!.url).search).toBe("?a=changed")
  })

  test("create builds on the client it is called on, or on the one given", async () => {
    const calls: string[] = []
    const base = createFetch({ local: () => async (request) => (calls.push(`base:${request.url}`), Response.json({})) })
    const other = createFetch({
      local: () => async (request) => (calls.push(`other:${request.url}`), Response.json({})),
    })
    await base.create({ baseURL: "/a" })("/x")
    await base.create({ baseURL: "/a" }, { fetch: other })("/x")
    expect(calls).toEqual(["base:http://localhost/a/x", "other:http://localhost/a/x"])
  })

  test("raw keeps working on a created client and the result has create", async () => {
    const api = local(echo).create({ baseURL: "/api" })
    const { response, data } = await api.raw<{ url: string }>("/x")
    expect(response.status).toBe(200)
    expect(data.url).toBe("http://localhost/api/x")
    expect(typeof api.create).toBe("function")
  })
})

describe("server hooks fetch:request and fetch:response", () => {
  test("a fetch:request hook adding authorization is seen by the upstream of a loader's ctx.fetch", async () => {
    const upstream: { url: string; auth: string | null; cookie: string | null }[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const request = input as Request
      upstream.push({
        url: request.url,
        auth: request.headers.get("authorization"),
        cookie: request.headers.get("cookie"),
      })
      return Response.json({ ok: true })
    }) as unknown as typeof fetch
    const hooks = createHooks<ServerHooks>()
    hooks.hook("fetch:request", ({ request }) => {
      if (new URL(request.url).host !== "upstream.test") return
      const headers = new Headers(request.headers)
      headers.set("authorization", "Bearer from-hook")
      return new Request(request, { headers })
    })
    let seen: unknown
    const handler = createAppHandler({
      hooks,
      routes: [
        {
          name: "index",
          path: "/",
          component: async () => ({ default: () => "" }),
          loader: async () => ({
            load: async (ctx: LoaderContext) => (seen = await ctx.fetch("https://upstream.test/data")),
          }),
          children: [],
        },
      ],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
    })
    const response = await handler.fetch(
      new Request("http://127.0.0.1:1/", { headers: { authorization: "Bearer visitor", cookie: "sid=1" } }),
    )
    expect(response.status).toBe(200)
    expect(seen).toEqual({ ok: true })
    expect(upstream).toEqual([{ url: "https://upstream.test/data", auth: "Bearer from-hook", cookie: null }])
  })

  test("fetch:request runs in order, a returned Request replaces it for the next hook and the call", async () => {
    const hooks = createHooks<ServerHooks>()
    const seen: string[] = []
    hooks.hook("fetch:request", ({ request }) => {
      seen.push(`1:${request.headers.get("x-step")}`)
      return new Request(request, { headers: { "x-step": "one" } })
    })
    hooks.hook("fetch:request", ({ request }) => void seen.push(`2:${request.headers.get("x-step")}`))
    const data = await createFetch({ local: () => echo, hooks: () => hooks })<{ url: string }>("/x")
    expect(seen).toEqual(["1:null", "2:one"])
    expect(data.url).toBe("http://localhost/x")
  })

  test("fetch:response sees the answer before its body is read, with the request and event", async () => {
    const hooks = createHooks<ServerHooks>()
    const event = createEvent(new Request("http://localhost/page"))
    const seen: unknown[] = []
    hooks.hook("fetch:response", ({ request, response, event: hooked }) => {
      seen.push([new URL(request.url).pathname, response.status, response.bodyUsed, hooked === event])
    })
    await createFetch({ local: () => echo, event, hooks: () => hooks })("/x")
    expect(seen).toEqual([["/x", 200, false, true]])
  })

  test("a throwing fetch:request hook rejects the call without a retry; the bare $fetch runs the app's hooks", async () => {
    const hooks = createHooks<ServerHooks>()
    let calls = 0
    hooks.hook("fetch:request", () => {
      calls++
      throw new Error("blocked")
    })
    await expect(createFetch({ local: () => echo, hooks: () => hooks })("/x", { retry: 3 })).rejects.toThrow("blocked")
    expect(calls).toBe(1)
    const log: string[] = []
    const other = createHooks<ServerHooks>()
    other.hook("fetch:request", ({ request }) => void log.push(new URL(request.url).pathname))
    setAppFetch(echo, undefined, other)
    await $fetch("/global")
    expect(log).toEqual(["/global"])
  })
})

describe("review fixes", () => {
  test("a fetch:request hook that returns a new Request keeps timeout and signal, on the network and in process", async () => {
    const hooks = createHooks<ServerHooks>()
    hooks.hook("fetch:request", ({ request }) => new Request(request.url, { headers: request.headers }))
    const hang = (request: Request) =>
      new Promise<Response>((_, reject) =>
        request.signal.addEventListener("abort", () => reject(request.signal.reason)),
      )
    globalThis.fetch = (async (input: Request) => hang(input)) as unknown as typeof fetch
    const network = await createFetch({ hooks: () => hooks })("https://x.test/a", { timeout: 30, retry: 0 }).catch(
      (e) => e,
    )
    expect((network as DOMException).name).toBe("TimeoutError")
    const controller = new AbortController()
    const inner: boolean[] = []
    const handled = createFetch({
      local: () => async (request) => {
        request.signal.addEventListener("abort", () => inner.push(request.signal.aborted))
        return hang(request)
      },
      hooks: () => hooks,
    })
    const pending = handled("/x", { signal: controller.signal, retry: 0 }).catch((e) => e)
    await Bun.sleep(5)
    controller.abort(new Error("stop"))
    expect(((await pending) as Error).message).toBe("stop")
    expect(inner).toEqual([true])
  })

  test("a non-finite retry or retryDelay falls back to the default", async () => {
    let calls = 0
    const down = local(async () => (calls++, Promise.reject(new TypeError("down"))))
    await expect(down("/x", { retry: Number.NaN })).rejects.toThrow("down")
    expect(calls).toBe(2)
    calls = 0
    await expect(down("/x", { retry: Number.NaN, retryDelay: Number.NaN, method: "POST" })).rejects.toThrow("down")
    expect(calls).toBe(1)
  }, 2000)

  test("create defaults: a body object and query arrays are copied for each call", async () => {
    const bodies: string[] = []
    const urls: string[] = []
    const api = createFetch({
      local: () => async (request) => (bodies.push(await request.text()), urls.push(request.url), Response.json({})),
    }).create({
      method: "POST",
      body: { n: 0, list: [1] },
      query: { t: ["a"] },
      onRequest: (ctx) => {
        ;(ctx.options.body as { n: number; list: number[] }).n++
        ;(ctx.options.body as { list: number[] }).list.push(2)
        ;(ctx.options.query!["t"] as string[]).push("b")
      },
    })
    await api("/x")
    await api("/x")
    expect(bodies).toEqual(['{"n":1,"list":[1,2]}', '{"n":1,"list":[1,2]}'])
    expect(urls[1]).toBe("http://localhost/x?t=a&t=b")
  })
})

describe("the global $fetch hooks find the event through the request context", () => {
  const pause = () => new Promise<void>((resolve) => setTimeout(resolve, Math.floor(Math.random() * 5)))
  function app(asyncContext: boolean) {
    const request: Array<HamurEvent | undefined> = []
    const response: Array<HamurEvent | undefined> = []
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "<p>page</p>" }) },
      rootId: "r",
      asyncContext: () => new AsyncLocalStorage<RequestStore>(),
      server: { asyncContext, logLevel: "silent" },
      serverRoot: rootPlugins([
        {
          name: "hooks",
          load: async () => ({
            default: definePlugin((server) => {
              server.hooks.hook("fetch:request", ({ event }) => void request.push(event))
              server.hooks.hook("fetch:response", ({ event }) => void response.push(event))
            }),
          }),
        },
      ]),
      serverRoutes: rawRoutes([
        {
          name: "inner",
          path: "/api/inner",
          handler: async () => ({
            default: eventHandler((event) => ({ cookie: event.request.headers.get("cookie") })),
          }),
        },
        {
          name: "outer",
          path: "/api/outer",
          handler: async () => ({
            default: eventHandler(async () => {
              await pause()
              return $fetch("/api/inner")
            }),
          }),
        },
      ]),
    })
    return { handler, request, response }
  }

  test("inside a request both hooks receive that request's event, and no cookie is forwarded", async () => {
    const { handler, request, response } = app(true)
    const answer = await handler.fetch(new Request("http://localhost/api/outer?id=1", { headers: { cookie: "sid=1" } }))
    expect(await answer.json()).toEqual({ cookie: null })
    expect(request.map((event) => event?.url.search)).toEqual(["?id=1"])
    expect(response.map((event) => event?.url.search)).toEqual(["?id=1"])
  })

  test("outside a request the hooks receive no event and nothing throws", async () => {
    const { handler, request, response } = app(true)
    await handler.fetch(new Request("http://localhost/api/inner"))
    expect(await $fetch("/api/inner")).toEqual({ cookie: null })
    expect(request).toEqual([undefined])
    expect(response).toEqual([undefined])
  })

  test("with server.asyncContext false the hooks receive no event, as before", async () => {
    const { handler, request, response } = app(false)
    await handler.fetch(new Request("http://localhost/api/outer"))
    expect(request).toEqual([undefined])
    expect(response).toEqual([undefined])
  })

  test("concurrent requests each see their own event", async () => {
    const { handler, request, response } = app(true)
    const ids = Array.from({ length: 50 }, (_, i) => String(i))
    await Promise.all(ids.map((id) => handler.fetch(new Request(`http://localhost/api/outer?id=${id}`))))
    const sorted = (events: Array<HamurEvent | undefined>) =>
      events.map((event) => event?.url.searchParams.get("id")).sort()
    expect(sorted(request)).toEqual([...ids].sort())
    expect(sorted(response)).toEqual([...ids].sort())
  })
})
