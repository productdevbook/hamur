import { afterEach, expect, test } from "bun:test"
import type { AppContext } from "../app/app.ts"
import { createError } from "../app/error.ts"
import { type LoaderContext } from "../app/loader.ts"
import { markWaiting, renderInPasses } from "../adapter/passes.ts"
import { fetchKey } from "../app/fetch-key.ts"
import { useRequestEvent, useRequestFetch, useRequestHeader, useRequestHeaders, useRequestURL } from "../app/request.ts"
import { setResponseStatus, useResponseHeader } from "../app/response.ts"
import { eventHandler } from "../server/handler.ts"
import { parse } from "../shared/serialize.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const route = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const page = (path: string, headers: Record<string, string> = {}) =>
  new Request(`http://localhost${path}`, { headers: { accept: "text/html", ...headers } })
const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as Record<string, unknown>
const appOf = (ctx: { app?: unknown }) => ctx.app as AppContext

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

test("the app context carries the request's event, and the helpers read it", async () => {
  let seen: Record<string, unknown> = {}
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      seen = {
        sameEvent: useRequestEvent(app) === app.event,
        path: useRequestEvent(app)!.url.pathname,
        lang: useRequestHeader(app, "Accept-Language"),
        none: useRequestHeader(app, "x-none"),
        host: useRequestURL(app).host,
        all: useRequestHeaders(app),
        some: useRequestHeaders(app, ["Accept-Language", "x-none"]),
      }
      return { body: "" }
    },
  } as never
  const handler = createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" })
  await handler.fetch(page("/", { "accept-language": "tr", "x-custom": "1" }))
  expect(seen).toMatchObject({
    sameEvent: true,
    path: "/",
    lang: "tr",
    none: undefined,
    host: "localhost",
    some: { "accept-language": "tr" },
  })
  expect(seen.all).toMatchObject({ "accept-language": "tr", "x-custom": "1" })
})

test("useRequestURL takes the forwarded host only under server.trustProxy", async () => {
  const hosts: string[] = []
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      hosts.push(useRequestURL(appOf(ctx)).origin)
      return { body: "" }
    },
  } as never
  const forwarded = { "x-forwarded-host": "app.example.com", "x-forwarded-proto": "https" }
  await createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" }).fetch(page("/", forwarded))
  await createAppHandler({
    routes: [route("index", "/")],
    adapter,
    rootId: "r",
    server: { trustProxy: true },
  } as never).fetch(page("/", forwarded))
  expect(hosts).toEqual(["http://localhost", "https://app.example.com"])
})

test("with a public origin useRequestURL on the server is that origin, and the payload names it for the client", async () => {
  const hosts: string[] = []
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      hosts.push(useRequestURL(appOf(ctx)).href)
      return { body: "" }
    },
  } as never
  const forwarded = { "x-forwarded-host": "app.example.com", "x-forwarded-proto": "http" }
  const html = await (
    await createAppHandler({
      routes: [route("index", "/")],
      adapter,
      rootId: "r",
      origin: "https://example.com",
      server: { trustProxy: true },
    } as never).fetch(page("/?q=1", forwarded))
  ).text()
  expect(hosts).toEqual(["https://example.com/?q=1"])
  expect(payloadOf(html).origin).toBe("https://example.com")
})

test("request headers and the event never reach the payload or the HTML the adapter did not print", async () => {
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      useRequestHeaders(app)
      useRequestHeaders(app, ["cookie", "authorization"])
      app.state.set("seen", useRequestHeader(app, "x-plain"))
      return { body: "<p>ok</p>" }
    },
  } as never
  const handler = createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" })
  const html = await (
    await handler.fetch(
      page("/", { cookie: "sid=SECRET_COOKIE", authorization: "Bearer SECRET_TOKEN", "x-plain": "visible" }),
    )
  ).text()
  const payload = payloadOf(html)
  expect(payload.state).toEqual({ seen: "visible" })
  expect(Object.keys(payload)).not.toContain("event")
  for (const secret of ["SECRET_COOKIE", "SECRET_TOKEN"]) {
    expect(html).not.toContain(secret)
    expect(JSON.stringify(payload)).not.toContain(secret)
  }
})

test("useRequestFetch forwards cookie and authorization to an in-process call and never to another origin", async () => {
  const outside: Headers[] = []
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    outside.push(new Headers(init?.headers))
    return Response.json({ outside: true })
  }) as unknown as typeof fetch
  let seen: unknown[] = []
  let bound = false
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      const fetcher = useRequestFetch(app)
      bound = fetcher === app.fetch
      seen = [
        await fetcher("/api/me"),
        await fetcher("https://third.party.test/me"),
        await fetcher("http://localhost/api/me"),
      ]
      return { body: "" }
    },
  } as never
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "me",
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
  await handler.fetch(page("/", { cookie: "sid=abc", authorization: "Bearer t" }))
  expect(bound).toBe(true)
  expect(seen[0]).toEqual({ cookie: "sid=abc", auth: "Bearer t" })
  expect(seen[1]).toEqual({ outside: true })
  expect(outside.filter((headers) => headers.get("cookie") !== null || headers.get("authorization") !== null)).toEqual(
    [],
  )
})

test("two concurrent requests each see their own event, headers and URL", async () => {
  const seen: Record<string, string> = {}
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      const before = useRequestHeader(app, "x-id")!
      await new Promise((resolve) => setTimeout(resolve, before === "a" ? 30 : 1))
      seen[before] = `${useRequestHeader(app, "x-id")} ${useRequestURL(app).pathname}`
      return { body: "" }
    },
  } as never
  const handler = createAppHandler({ routes: [route("a", "/a"), route("b", "/b")], adapter, rootId: "r" })
  await Promise.all([handler.fetch(page("/a", { "x-id": "a" })), handler.fetch(page("/b", { "x-id": "b" }))])
  expect(seen).toEqual({ a: "a /a", b: "b /b" })
})

const loaderRoute = (name: string, path: string, load: (ctx: LoaderContext) => unknown): LazyRoute => ({
  ...route(name, path),
  loader: async () => ({ load }),
  sharedLoader: async () => ({ load }),
})

function warnings() {
  const lines: string[] = []
  const original = console.warn
  console.warn = (...args: unknown[]) => void lines.push(args.join(" "))
  return { lines, restore: () => void (console.warn = original) }
}

test("a component's status, header and Set-Cookie reach the document", async () => {
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      setResponseStatus(app, 404, "Gone Fishing")
      useResponseHeader(app, "x-a").set("1")
      useResponseHeader(app, "x-b").set("2")
      useResponseHeader(app, "x-b").set(undefined)
      useResponseHeader(app, "set-cookie").set("c321=1; Path=/")
      return { body: "<p>own markup</p>" }
    },
  } as never
  const handler = createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" })
  const response = await handler.fetch(page("/"))
  expect([response.status, response.statusText]).toEqual([404, "Gone Fishing"])
  expect(response.headers.get("x-a")).toBe("1")
  expect(response.headers.has("x-b")).toBe(false)
  expect(response.headers.getSetCookie()).toEqual(["c321=1; Path=/"])
  expect(await response.text()).toContain("<p>own markup</p>")
})

test("the status checks are those of hamur/server's setResponseStatus", async () => {
  const errors: unknown[] = []
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      for (const call of [
        () => setResponseStatus(app, 99),
        () => setResponseStatus(app, 600),
        () => setResponseStatus(app, 404, "a\nb"),
      ]) {
        try {
          call()
        } catch (error) {
          errors.push(error)
        }
      }
      return { body: "" }
    },
  } as never
  const response = await createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" }).fetch(page("/"))
  expect(response.status).toBe(200)
  expect(errors.map((error) => (error as Error).constructor.name)).toEqual([
    "DiagnosticError",
    "DiagnosticError",
    "DiagnosticError",
  ])
})

test("a component's write wins over its loader's, and an error page's status wins over both", async () => {
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      useResponseHeader(app, "x-a").set("component")
      setResponseStatus(app, 203)
      return { body: "" }
    },
  } as never
  const routes = [loaderRoute("index", "/", ({ setHeaders }) => setHeaders({ "x-a": "loader", "x-l": "loader" }))]
  const response = await createAppHandler({ routes, adapter, rootId: "r" }).fetch(page("/"))
  expect([response.status, response.headers.get("x-a"), response.headers.get("x-l")]).toEqual([
    203,
    "component",
    "loader",
  ])

  let renders = 0
  const failing = {
    render: async (ctx: { app?: unknown }) => {
      setResponseStatus(appOf(ctx), 203)
      if (renders++ === 0) throw createError({ status: 418, message: "teapot" })
      return { body: "<p>error page</p>" }
    },
  } as never
  const errorPage = await createAppHandler({
    routes: [route("index", "/")],
    adapter: failing,
    rootId: "r",
    errorPage: async () => ({ default: () => "" }),
  } as never).fetch(page("/"))
  expect(errorPage.status).toBe(418)
})

test("after the shell is sent a write is ignored, and dev logs the exact line once per call", async () => {
  let later: Promise<void> = Promise.resolve()
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      setResponseStatus(app, 202)
      later = new Promise((resolve) => setTimeout(resolve, 5)).then(() => {
        setResponseStatus(app, 404)
        useResponseHeader(app, "x-a").set("1")
        setResponseStatus(app, 410)
      })
      return { body: new Response("<p>streamed</p>").body! }
    },
  } as never
  for (const dev of [true, false]) {
    const seen = warnings()
    try {
      const handler = createAppHandler({ routes: [route("p", "/posts/:slug")], adapter, rootId: "r", dev })
      const response = await handler.fetch(page("/posts/x"))
      await later
      expect(response.status).toBe(202)
      expect(response.headers.has("x-a")).toBe(false)
      expect(await response.text()).toContain("<p>streamed</p>")
      expect(seen.lines).toEqual(
        dev
          ? [
              "[hamur] " +
                diagnostic(
                  "HAMUR_W2013",
                  "setResponseStatus(404) after the response started streaming on /posts/x; ignored",
                ),
              "[hamur] " +
                diagnostic(
                  "HAMUR_W2013",
                  'useResponseHeader("x-a") set after the response started streaming on /posts/x; ignored',
                ),
              "[hamur] " +
                diagnostic(
                  "HAMUR_W2013",
                  "setResponseStatus(410) after the response started streaming on /posts/x; ignored",
                ),
            ]
          : [],
      )
    } finally {
      seen.restore()
    }
  }
})

test("the client's app context does nothing", async () => {
  const client = {} as AppContext
  setResponseStatus(client, 404)
  const header = useResponseHeader(client, "x-a")
  header.set("1")
  expect(header.get()).toBeUndefined()
})

test("two concurrent requests never mix their status or headers", async () => {
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      const id = useRequestHeader(app, "x-id")!
      setResponseStatus(app, id === "a" ? 404 : 202)
      await new Promise((resolve) => setTimeout(resolve, id === "a" ? 20 : 1))
      useResponseHeader(app, "x-id").set(id)
      return { body: "" }
    },
  } as never
  const handler = createAppHandler({ routes: [route("a", "/a"), route("b", "/b")], adapter, rootId: "r" })
  const [a, b] = await Promise.all([
    handler.fetch(page("/a", { "x-id": "a" })),
    handler.fetch(page("/b", { "x-id": "b" })),
  ])
  expect([a.status, a.headers.get("x-id"), b.status, b.headers.get("x-id")]).toEqual([404, "a", 202, "b"])
})

test("a useFetch key built from useRequestHeaders cookie never puts the cookie in the HTML or the payload", async () => {
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      const key = fetchKey("/api/me", { headers: useRequestHeaders(app, ["cookie", "authorization"]) })
      app.asyncData.fetch(key, async () => ({ name: "me" }))
      await app.asyncData.settled()
      return { body: "<p>x</p>" }
    },
  } as never
  const handler = createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" })
  const html = await (
    await handler.fetch(page("/", { cookie: "session=SECRET-HTTPONLY", authorization: "Bearer SECRET-TOKEN" }))
  ).text()
  expect(html).toContain("$fetch:GET:/api/me")
  expect(html).not.toContain("SECRET")
})

test("a status and header written in a dropped render pass do not reach the answer", async () => {
  const adapter = {
    render: async (ctx: { app?: unknown; head: never }) => {
      const app = appOf(ctx)
      return renderInPasses({
        app,
        head: ctx.head,
        render: () => {
          if (!app.asyncData.has("post")) {
            app.asyncData.fetch("post", async () => ({ title: "hi" }))
            markWaiting(app.asyncData)
          }
          const entry = app.asyncData.get<{ title: string }>("post")
          if (!entry?.data) {
            setResponseStatus(app, 404)
            useResponseHeader(app, "x-pass").set("first")
            return { body: "<p>not found</p>" }
          }
          return { body: `<p>${entry.data.title}</p>` }
        },
      })
    },
  } as never
  const handler = createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" })
  const response = await handler.fetch(page("/"))
  expect([response.status, response.headers.has("x-pass")]).toEqual([200, false])
  expect(await response.text()).toContain("<p>hi</p>")
})

test("useResponseHeader set-cookie appends to the cookies set earlier, and cannot be unset", async () => {
  let thrown: unknown
  const adapter = {
    render: async (ctx: { app?: unknown }) => {
      const app = appOf(ctx)
      app.cookies!.set("session", "abc")
      useResponseHeader(app, "set-cookie").set("theme=dark; Path=/")
      useResponseHeader(app, "Set-Cookie").set("lang=tr; Path=/")
      try {
        useResponseHeader(app, "set-cookie").set(undefined)
      } catch (error) {
        thrown = error
      }
      return { body: "" }
    },
  } as never
  const response = await createAppHandler({ routes: [route("index", "/")], adapter, rootId: "r" }).fetch(page("/"))
  expect(response.headers.getSetCookie().map((line) => line.split(";")[0])).toEqual([
    "session=abc",
    "theme=dark",
    "lang=tr",
  ])
  expect(thrown).toMatchObject({ code: "HAMUR_E3056" })
  expect((thrown as Error).message).toContain("useCookie")
})
