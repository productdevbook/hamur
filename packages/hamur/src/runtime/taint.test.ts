import { expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { AppContext } from "../app/app.ts"
import type { LogRecord } from "../log/index.ts"
import type { HamurServer } from "../server/plugin.ts"
import type { RequestStore } from "../server/context.ts"
import { createError } from "../app/error.ts"
import { eventHandler } from "../server/handler.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { mountStorage, useStorage } from "../server/storage/index.ts"
import { createEvent, madeContext } from "../server/event.ts"
import { taint, taintCheck } from "../server/taint.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { defineHandler } from "./function.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import { rootPlugins } from "../../../../tests/utils/route.ts"
import { readsOf } from "../../../../tests/utils/server-reads.ts"

const asyncContext = () => new AsyncLocalStorage<RequestStore>()
const page = (path = "/") => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })
const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as {
    reads: Record<string, any>
    state: Record<string, unknown>
  }

const readApp = (value: () => unknown, dev: boolean) => {
  const route: LazyRoute = {
    name: "index",
    path: "/",
    children: [],
    component: async () => ({ default: "index" }),
    ...readsOf({ value }),
  }
  return createAppHandler({
    routes: [route],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    dev,
    asyncContext,
    server: { logLevel: "silent" },
  })
}

const signIn = () => {
  const user = { name: "Ada", token: `tok-${crypto.randomUUID()}` }
  taint(user.token, "session token")
  return { user }
}

test("a read returning a tainted token fails the render in dev with the message and the path", async () => {
  const response = await readApp(signIn, true).fetch(page())
  const html = await response.text()
  expect(response.status).toBe(500)
  expect(html).toContain("session token: payload.reads.index.value.user.token must not reach the client")
  expect(html).not.toContain('id="__hamur_payload">{"route"')
})

test("in production the answer is the masked 500 and the token is not in it", async () => {
  let token = ""
  const response = await readApp(() => {
    const data = signIn()
    token = data.user.token
    return data
  }, false).fetch(page())
  const html = await response.text()
  expect(response.status).toBe(500)
  expect(html).not.toContain("session token")
  expect(html).not.toContain("user.token")
  expect(html).not.toContain(token)
})

test("an untainted string of other text passes, and a string tainted in one request is free in the next", async () => {
  const token = `tok-${crypto.randomUUID()}`
  let first = true
  const handler = readApp(() => {
    if (first) taint(token, "session token")
    first = false
    return { user: { token: `other-${crypto.randomUUID()}` } }
  }, true)
  expect((await handler.fetch(page())).status).toBe(200)
  const free = readApp(() => ({ user: { token } }), true)
  const html = await (await free.fetch(page())).text()
  expect(payloadOf(html).reads.index.value.user.token).toBe(token)
})

test("an equal string made separately is refused; a substring is not", async () => {
  const handler = readApp(() => {
    const token = ["abcd", "efgh", "ijkl"].join("-")
    taint(token, "api key")
    return { copy: "abcd-efgh-ijkl".slice(0), part: "abcd-efgh" }
  }, true)
  expect(await (await handler.fetch(page())).text()).toContain(
    "api key: payload.reads.index.value.copy must not reach the client",
  )
  const partOnly = readApp(() => (taint("abcd-efgh-ijkl", "api key"), { part: "abcd-efgh" }), true)
  expect((await partOnly.fetch(page())).status).toBe(200)
})

test("a tainted object is refused by identity wherever it sits, and an equal copy passes", async () => {
  const secret = { hash: "x" }
  taint(secret, "password hash")
  const nested = await readApp(() => ({ rows: [{ secret }] }), true).fetch(page())
  expect(await nested.text()).toContain(
    "password hash: payload.reads.index.value.rows[0].secret must not reach the client",
  )
  const copy = await readApp(() => ({ rows: [{ secret: { ...secret } }] }), true).fetch(page())
  expect(copy.status).toBe(200)
})

test("useState and useAsyncData server results go through the same check", async () => {
  const render = (fill: (app: AppContext, token: string) => Promise<unknown> | unknown) =>
    createAppHandler({
      routes: [{ name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }],
      adapter: {
        render: async (ctx: { app?: unknown }) => {
          const token = `tok-${crypto.randomUUID()}`
          taint(token, "session token")
          await fill(ctx.app as AppContext, token)
          return { body: "" }
        },
      } as never,
      rootId: "r",
      dev: true,
      asyncContext,
      server: { logLevel: "silent" },
    }).fetch(page())
  const state = await render((app, token) => app.state.use("session", () => ({ token })))
  expect(await state.text()).toContain("session token: payload.state.session.token must not reach the client")
  const asyncData = await render((app, token) => app.asyncData.fetch("me", async () => ({ token })))
  expect(await asyncData.text()).toContain("session token: payload.data.$async.me.data.token must not reach the client")
})

test("a handler result over the wire answers the 500, in dev with the path, in production masked", async () => {
  const fn = defineHandler({
    handler: () => {
      const token = `tok-${crypto.randomUUID()}`
      taint(token, "session token")
      return { token }
    },
  })
  for (const dev of [true, false]) {
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      dev,
      asyncContext,
      serverFunctions: new Map([
        ["0123456789abcdef", { name: "me", label: "me.ts#me", method: fn.method, load: async () => fn }],
      ]),
      server: { logLevel: "silent" },
    })
    const response = await handler.fetch(
      new Request("http://localhost/_hamur/fn/0123456789abcdef", {
        method: "POST",
        body: stringify(undefined),
        headers: { "content-type": "application/json" },
      }),
    )
    const text = await response.text()
    expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([500, "error"])
    if (dev) expect(text).toContain("session token: function.value.token must not reach the client")
    else expect(text).not.toContain("session token")
  }
})

test("a tainted string used as a key is refused, the path naming the object that holds it", async () => {
  const handler = readApp(() => (taint("key-12345678", "api key"), { byKey: { "key-12345678": 1 } }), true)
  expect(await (await handler.fetch(page())).text()).toContain(
    "api key: payload.reads.index.value.byKey must not reach the client",
  )
})

test("in production the log record keeps the message and the path the answer masks", async () => {
  const records: LogRecord[] = []
  const memory = {
    name: "memory-log",
    load: async () =>
      ({
        default: (server: HamurServer) => void server.addLogSink({ write: (record) => void records.push(record) }),
      }) as never,
  }
  const route: LazyRoute = {
    name: "index",
    path: "/",
    children: [],
    component: async () => ({ default: "index" }),
    ...readsOf({ value: signIn }),
  }
  const handler = createAppHandler({
    routes: [route],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    dev: false,
    asyncContext,
    serverRoot: rootPlugins([memory]),
    writeLine: () => {},
  })
  const response = await handler.fetch(page())
  expect(response.status).toBe(500)
  expect(await response.text()).not.toContain("session token")
  const logged = records
    .filter((record) => record.level === "error")
    .map((record) => record.err as { message?: string; cause?: { message?: string } })
  expect(logged.map((err) => err.cause?.message)).toContain(
    "session token: payload.reads.index.value.user.token must not reach the client",
  )
})

test("a handler with a public route refuses a tainted value in its JSON answer, in dev with the path", async () => {
  const fn = defineHandler({
    method: "GET",
    route: "/v1/me",
    handler: () => {
      const token = `tok-${crypto.randomUUID()}`
      taint(token, "session token")
      return { user: { token } }
    },
  })
  const serverRoutes = [
    {
      name: "v1-me",
      path: "/v1/me",
      method: "GET",
      fn: { id: "0123456789abcdef", name: "me", file: "me.ts", export: "me", raw: false },
      handler: async () => ({ default: fn }),
    },
  ]
  for (const dev of [true, false]) {
    const handler = createAppHandler({
      routes: [],
      serverRoutes,
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      dev,
      asyncContext,
      server: { logLevel: "silent" },
    } as never)
    const response = await handler.fetch(new Request("http://localhost/v1/me"))
    const text = await response.text()
    expect(response.status).toBe(500)
    if (dev) expect(text).toContain("session token: output.user.token must not reach the client")
    else expect(text).not.toContain("session token")
  }
})

const fnApp = (fn: ReturnType<typeof defineHandler>, dev = true) => {
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    dev,
    asyncContext,
    serverFunctions: new Map([
      ["0123456789abcdef", { name: "me", label: "me.ts#me", method: fn.method, load: async () => fn }],
    ]),
    server: { logLevel: "silent" },
  })
  return () =>
    handler.fetch(
      new Request("http://localhost/_hamur/fn/0123456789abcdef", {
        method: "POST",
        body: stringify(undefined),
        headers: { "content-type": "application/json" },
      }),
    )
}

test("a string tainted inside a streamed handler after its first chunk is refused at the chunk that holds it", async () => {
  const fn = defineHandler({
    async *handler() {
      yield "first"
      const token = `tok-${crypto.randomUUID()}`
      taint(token, "session token")
      yield { token }
    },
  })
  const text = await (await fnApp(fn)()).text()
  expect(text).toStartWith(`data: ${stringify("first", "chunk")}\n\nevent: error\ndata: `)
  expect(text).toContain("session token: chunk.token must not reach the client")
  expect(text).not.toContain("tok-")
})

test("a thrown error whose data is tainted answers the masked 500, not a second throw", async () => {
  for (const dev of [true, false]) {
    const fn = defineHandler({
      handler: () => {
        const token = `tok-${crypto.randomUUID()}`
        taint(token, "session token")
        throw createError({ status: 409, data: { token } })
      },
    })
    const response = await fnApp(fn, dev)()
    const text = await response.text()
    expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([500, "error"])
    expect(text).not.toContain("tok-")
    if (dev) expect(text).toContain("session token: function.error.data.token must not reach the client")
    else expect(text).not.toContain("session token")
  }
})

test("a stream that throws an error with tainted data ends with the masked error event and closes", async () => {
  const fn = defineHandler({
    async *handler() {
      yield 1
      const token = `tok-${crypto.randomUUID()}`
      taint(token, "session token")
      throw createError({ status: 409, data: { token } })
    },
  })
  for (const dev of [true, false]) {
    const text = await (await fnApp(fn, dev)()).text()
    expect(text).toStartWith(`data: ${stringify(1, "chunk")}\n\nevent: error\ndata: `)
    expect(text).not.toContain("tok-")
    const error = parse(text.split("event: error\ndata: ")[1]!.trim()) as { status: number; message: string }
    expect(error.status).toBe(500)
    expect(error.message).toBe(
      dev ? "session token: error.data.token must not reach the client" : "Internal Server Error",
    )
  }
})

test("a route answer is checked through what toJSON returns", async () => {
  const token = `tok-${crypto.randomUUID()}`
  const fn = defineHandler({
    method: "GET",
    route: "/v1/at",
    handler: () => (taint(token, "session token"), { at: { toJSON: () => ({ token }) } }),
  })
  const serverRoutes = [
    {
      name: "v1-at",
      path: "/v1/at",
      method: "GET",
      fn: { id: "0123456789abcdef", name: "at", file: "at.ts", export: "at", raw: false },
      handler: async () => ({ default: fn }),
    },
  ]
  const handler = createAppHandler({
    routes: [],
    serverRoutes,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    dev: true,
    asyncContext,
    server: { logLevel: "silent" },
  } as never)
  const response = await handler.fetch(new Request("http://localhost/v1/at"))
  expect(response.status).toBe(500)
  expect(await response.text()).toContain("session token: output.at.token must not reach the client")
})

test("an Error's name, message and statusText go through the check", () => {
  const met: string[] = []
  const check = (value: object | string) => void (typeof value === "string" && met.push(value))
  const error = Object.assign(createError({ status: 409, statusText: "Taken here", message: "the message" }), {
    name: "HamurError",
  })
  stringify({ error }, "data", undefined, undefined, check)
  expect(met).toEqual(expect.arrayContaining(["HamurError", "the message", "Taken here"]))
})

test("the check of an event nobody read the context of makes none", () => {
  taint({}, "something else")
  const event = createEvent(new Request("http://localhost/"))
  const check = taintCheck(event, false)
  check("a string of the answer", () => "output")
  expect(madeContext(event)).toBeUndefined()
  const { context } = event
  expect(madeContext(event)).toBe(context)
})

test("a string under 8 characters is a TypeError", () => {
  expect(() => taint("short", "pin")).toThrow("HAMUR_E2293 taint needs a string of at least 8 characters")
})

test("a string server middleware tainted is refused in an swr page fill, and nothing is stored", async () => {
  mountStorage("cache", memoryDriver())
  const token = `tok-${crypto.randomUUID()}`
  let runs = 0
  const route: LazyRoute = {
    name: "index",
    path: "/",
    children: [],
    component: async () => ({ default: "index" }),
    ...readsOf({ value: () => (runs++, { token }) }),
  }
  const handler = createAppHandler({
    routes: [route],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    dev: false,
    asyncContext,
    server: { logLevel: "silent" },
    serverMiddleware: [
      { name: "session", handler: async () => ({ default: eventHandler(() => void taint(token, "session token")) }) },
    ],
    routeRules: { "/": { swr: 60 } },
  })
  for (let i = 0; i < 2; i++) {
    const response = await handler.fetch(page())
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain(token)
  }
  expect(runs).toBe(2)
  expect(await useStorage("cache").getKeys()).toEqual([])
})

test("the check sees a newly tainted eight-unit string as both a key and a value", () => {
  const check = taintCheck(createEvent(page()), true)
  const key = "a🍞bcdef"
  const path = () => "props"
  check(key, path)
  taint(key, "private")
  check(key.slice(1), path)
  expect(() => stringify({ [key]: true }, "props", undefined, undefined, check)).toThrow(
    "private: props must not reach the client",
  )
  expect(() => stringify({ id: key }, "props", undefined, undefined, check)).toThrow(
    "private: props.id must not reach the client",
  )
})
