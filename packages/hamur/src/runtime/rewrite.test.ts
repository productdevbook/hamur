import { afterEach, expect, test } from "bun:test"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import type { RenderContext } from "../adapter/types.ts"
import type { RouteRule } from "../config/types.ts"
import { setRouteMatching, type LazyRoute, type PageModule } from "../app/routes.ts"
import { setParamMatchers } from "../app/params.ts"
import { redirect, rewrite } from "../app/redirect.ts"
import { defineMiddleware } from "../app/server-function.ts"
import { readBody } from "../server/body.ts"
import { eventHandler } from "../server/handler.ts"
import { getRouteRules } from "../server/route-rules.ts"
import { getRequestURL } from "../server/utils.ts"
import { DEFAULT_MAX_BODY_SIZE, eventInternals } from "../server/event.ts"
import { setReroute } from "../shared/reroute.ts"
import { parse } from "../shared/serialize.ts"
import { createAppHandler, type AppHandlerOptions } from "./handler.ts"
import type { ServerRootEntry } from "./server-root.ts"

afterEach(() => {
  setParamMatchers({})
  setReroute(undefined)
  setRouteMatching()
})

const page = (name: string, path: string, extra: Partial<LazyRoute> = {}): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
  ...extra,
})
const guarded = (name: string, path: string, middleware: () => unknown) =>
  page(name, path, { component: async () => ({ default: name, meta: { middleware: [middleware] } }) })
const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as Record<string, unknown>

function setup(
  options: {
    routeRules?: Record<string, RouteRule>
    routes?: LazyRoute[]
    serverRoot?: ServerRootEntry[]
    baseURL?: string
    trailingSlash?: "redirect" | "always"
    caseSensitive?: boolean
    origin?: string
    trustProxy?: boolean
    files?: AppHandlerOptions["files"]
    guardedFiles?: AppHandlerOptions["guardedFiles"]
    serverRoutes?: AppHandlerOptions["serverRoutes"]
    body?: (ctx: RenderContext) => string
  } = {},
) {
  const renders: RenderContext[] = []
  const lines: string[] = []
  const handler = createAppHandler({
    routes: options.routes ?? [
      page("index", "/"),
      page("new-x", "/new/:x"),
      page("login", "/login"),
      page("about", "/about"),
    ],
    adapter: {
      render: async (ctx) => (
        renders.push(ctx),
        { body: options.body?.(ctx) ?? `<p>${ctx.route.name} ${ctx.url.pathname}${ctx.url.search}</p>` }
      ),
    },
    rootId: "r",
    errorPage: "E",
    ...(options.routeRules ? { routeRules: options.routeRules } : {}),
    ...(options.serverRoot ? { serverRoot: options.serverRoot } : {}),
    ...(options.baseURL ? { baseURL: options.baseURL } : {}),
    ...(options.trailingSlash ? { trailingSlash: options.trailingSlash } : {}),
    ...(options.caseSensitive !== undefined ? { caseSensitive: options.caseSensitive } : {}),
    ...(options.origin ? { origin: options.origin } : {}),
    ...(options.files ? { files: options.files } : {}),
    ...(options.guardedFiles ? { guardedFiles: options.guardedFiles } : {}),
    ...(options.serverRoutes ? { serverRoutes: options.serverRoutes } : {}),
    ...(options.trustProxy ? { server: { trustProxy: true } } : {}),
    writeLine: (_level, line) => void lines.push(line),
  })
  const prefix = (options.baseURL ?? "/").replace(/\/+$/, "")
  const get = (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${prefix}${path}`, init))
  return { handler, get, renders, lines }
}

const html = { headers: { accept: "text/html" } }

test("a rewrite rule renders the target page at the URL asked for, with status 200, ** filled in and the query kept", async () => {
  for (const baseURL of ["/", "/docs/"]) {
    const { get, renders } = setup({ routeRules: { "/old/**": { rewrite: "/new/**" } }, baseURL })
    const answer = await get("/old/a?x=1")
    expect(answer.status).toBe(200)
    expect(answer.headers.get("location")).toBeNull()
    const body = await answer.text()
    expect(body).toContain(`<p>new-x ${baseURL.replace(/\/+$/, "")}/new/a?x=1</p>`)
    expect(renders.at(-1)!.route).toMatchObject({ name: "new-x", path: "/new/a", params: { x: "a" } })
    expect(payloadOf(body).rewrite).toBe("/new/a?x=1")
    expect(payloadOf(await (await get("/new/a")).text())).not.toHaveProperty("rewrite")
  }
})

test("the target's query keys go over the request's, and the answer has the headers of the URL asked for, then the target's", async () => {
  const { get } = setup({
    routeRules: {
      "/old/**": { rewrite: "/about?tab=1", headers: { "x-from": "old", "x-both": "old" } },
      "/about": { headers: { "x-both": "about" }, noindex: true },
    },
  })
  const answer = await get("/old/z?tab=2&y=3")
  expect(await answer.text()).toContain("<p>about /about?y=3&tab=1</p>")
  expect([answer.headers.get("x-from"), answer.headers.get("x-both"), answer.headers.get("x-robots-tag")]).toEqual([
    "old",
    "about",
    "noindex",
  ])
})

test("a request step returns rewrite() and the target pass renders it; getRequestURL and getRouteRules are the target's; the step runs once", async () => {
  const seen: string[] = []
  let runs = 0
  const tenant = defineMiddleware(({ event }) => {
    runs++
    const url = getRequestURL(event)
    if (url.pathname === "/") return rewrite(`/tenant/${url.hostname}`)
  })
  const after = defineMiddleware(({ event, next }) => {
    seen.push(`${getRequestURL(event).pathname} ${JSON.stringify(getRouteRules(event))}`)
    return next()
  })
  const { get } = setup({
    routes: [page("index", "/"), page("tenant-host", "/tenant/:host")],
    routeRules: { "/tenant/**": { noindex: true } },
    serverRoot: [{ door: "server/index.ts", server: { middleware: [tenant, after] } }],
  })
  const answer = await get("/")
  expect(answer.status).toBe(200)
  expect(await answer.text()).toContain("<p>tenant-host /tenant/localhost</p>")
  expect(answer.headers.get("x-robots-tag")).toBe("noindex")
  expect(runs).toBe(1)
  expect(seen).toEqual(['/tenant/localhost {"noindex":true}'])
})

test("route middleware returns rewrite() with a status: the URL stays, the target renders with that status", async () => {
  const { get, renders } = setup({
    routes: [page("login", "/login"), guarded("admin", "/admin", () => rewrite("/login", { status: 401 }))],
  })
  const answer = await get("/admin", html)
  expect(answer.status).toBe(401)
  expect(answer.headers.get("location")).toBeNull()
  const body = await answer.text()
  expect(body).toContain("<p>login /login</p>")
  expect(payloadOf(body)).toMatchObject({ rewrite: "/login", status: 401 })
  expect(renders.map((ctx) => ctx.route.name)).toEqual(["login"])
})

test("a read of a function of app/ that returns or throws rewrite() renders the target; a named location resolves to its path", async () => {
  const reading = (name: string, path: string, fn: () => unknown) =>
    page(name, path, {
      component: async () => ({ default: name, reads: { go: { fn } } }) as unknown as PageModule,
      reads: { go: { code: true } },
    })
  const { get } = setup({
    routes: [
      page("new-x", "/new/:x"),
      reading("returned", "/returned", () => rewrite("/new/r")),
      reading("thrown", "/thrown", () => {
        throw rewrite({ name: "new-x", params: { x: "t" } })
      }),
    ],
  })
  expect(await (await get("/returned")).text()).toContain("<p>new-x /new/r</p>")
  expect(await (await get("/thrown")).text()).toContain("<p>new-x /new/t</p>")
})

test("a rewrite back to a path of the request, or a sixth one, answers 508 naming each app path; JSON unless the request prefers HTML", async () => {
  const loop = setup({ routeRules: { "/a": { rewrite: "/b" }, "/b": { rewrite: "/a" } } })
  const json = await loop.get("/a", { headers: { accept: "application/json" } })
  expect(json.status).toBe(508)
  expect(await json.json()).toMatchObject({ status: 508, message: "Rewrite loop: /a → /b → /a" })
  const shown = await loop.get("/a", html)
  expect(shown.status).toBe(508)
  expect(shown.headers.get("content-type")).toContain("text/html")
  const chain = setup({
    routeRules: Object.fromEntries(Array.from({ length: 7 }, (_, n) => [`/s${n}`, { rewrite: `/s${n + 1}` }])),
  })
  const long = await chain.get("/s0", { headers: { accept: "application/json" } })
  expect(long.status).toBe(508)
  expect((await long.json()).message).toBe("Rewrite loop: /s0 → /s1 → /s2 → /s3 → /s4 → /s5 → /s6")
  const five = setup({
    routes: [page("end", "/s5")],
    routeRules: Object.fromEntries(Array.from({ length: 5 }, (_, n) => [`/s${n}`, { rewrite: `/s${n + 1}` }])),
  })
  expect((await five.get("/s0")).status).toBe(200)
})

test("a redirect rule of the target is not applied in its target pass; a redirect from the target's middleware is", async () => {
  const { get } = setup({
    routes: [page("about", "/about"), guarded("guarded", "/guarded", () => redirect("/about"))],
    routeRules: {
      "/old": { rewrite: "/about" },
      "/about": { redirect: "/elsewhere" },
      "/to-guarded": { rewrite: "/guarded" },
    },
  })
  const old = await get("/old")
  expect([old.status, await old.text()]).toEqual([200, expect.stringContaining("<p>about /about</p>")])
  const moved = await get("/to-guarded", html)
  expect([moved.status, moved.headers.get("location")]).toEqual([302, "/about"])
})

test("an external target from rewrite() is a TypeError at the call; a rule's bad target answers 500 at run time", async () => {
  expect(() => rewrite("https://example.com/x" as never)).toThrow(
    "rewrite target must be an app path; use a proxy rule for https://example.com/x",
  )
  const { get } = setup({ routeRules: { "/a": { rewrite: "https://example.com/x" } } })
  expect((await get("/a", { headers: { accept: "application/json" } })).status).toBe(500)
})

test("a ** rest with an empty segment answers 400 and never makes //host the request's host", async () => {
  const hosts: string[] = []
  const seen = defineMiddleware(({ event, next }) => {
    hosts.push(getRequestURL(event).host)
    return next()
  })
  const { get } = setup({
    routes: [page("index", "/"), page("x", "/x")],
    routeRules: { "/en/**": { rewrite: "/**" } },
    serverRoot: [{ door: "server/index.ts", server: { middleware: [seen] } }],
  })
  const answer = await get("/en//evil.com/x", { headers: { accept: "application/json" } })
  expect(answer.status).toBe(400)
  expect((await get("/en/x")).status).toBe(200)
  expect(hosts).toEqual(["localhost"])
})

test("a rewrite() target that resolves outside app.baseURL is refused, not run without the access rules", async () => {
  const outside = defineMiddleware(({ event }) => {
    if (getRequestURL(event).pathname === "/docs/out") return rewrite("/../admin")
  })
  const { get, renders, lines } = setup({
    baseURL: "/docs/",
    routes: [page("index", "/"), page("out", "/out"), page("admin", "/admin")],
    serverRoot: [{ door: "server/index.ts", server: { middleware: [outside] } }],
  })
  const answer = await get("/out", { headers: { accept: "application/json" } })
  expect(answer.status).toBe(500)
  expect(renders.map((ctx) => ctx.route.name)).not.toContain("admin")
  expect(lines.some((line) => line.includes("HAMUR_E2109 rewrite target"))).toBe(true)
})

test("a cached target page keys by its source path too: the rewritten copy keeps its mask and payload.rewrite, the target's own copy has none", async () => {
  const { get, renders } = setup({ routeRules: { "/old/**": { rewrite: "/new/**" }, "/new/**": { swr: 60 } } })
  const own = await (await get("/new/a")).text()
  expect(payloadOf(own)).not.toHaveProperty("rewrite")
  const rewritten = await (await get("/old/a")).text()
  expect(payloadOf(rewritten).rewrite).toBe("/new/a")
  expect(renders.at(-1)!.route.mask).toBe("/old/a")
  const again = await (await get("/old/a")).text()
  expect(payloadOf(again).rewrite).toBe("/new/a")
  expect(payloadOf(await (await get("/new/a")).text())).not.toHaveProperty("rewrite")
  expect(renders).toHaveLength(2)
})

test("a target pass answers no case or trailing-slash redirect and renders the page at its lower-case path, so the target never shows in a location", async () => {
  const slash = setup({
    trailingSlash: "redirect",
    caseSensitive: false,
    routeRules: { "/legacy": { rewrite: "/about/" }, "/up": { rewrite: "/NEW/up" } },
  })
  const legacy = await slash.get("/legacy", html)
  expect([legacy.status, legacy.headers.get("location")]).toEqual([200, null])
  expect(await legacy.text()).toContain("<p>about /about/</p>")
  const up = await slash.get("/up", html)
  expect([up.status, up.headers.get("location")]).toEqual([200, null])
  expect(await up.text()).toContain("<p>new-x /new/up</p>")
  expect((await slash.get("/about/", html)).status).toBe(308)
  expect((await slash.get("/NEW/up", html)).status).toBe(301)
})

test("a target pass has the target rule's bodyLimit, else server.maxBodySize, never the larger limit of the URL asked for", async () => {
  const limits: Record<string, number> = {}
  const record = defineMiddleware(({ event, next }) => {
    limits[getRequestURL(event).pathname] = eventInternals(event).maxBodySize
    return next()
  })
  const { get } = setup({
    routes: [page("plain", "/plain"), page("small", "/small")],
    routeRules: {
      "/big": { bodyLimit: 50_000_000, rewrite: "/plain" },
      "/big-small": { bodyLimit: 50_000_000, rewrite: "/small" },
      "/small": { bodyLimit: 3 },
    },
    serverRoot: [{ door: "server/index.ts", server: { middleware: [record] } }],
  })
  await get("/big")
  await get("/big-small")
  expect(limits).toEqual({ "/plain": DEFAULT_MAX_BODY_SIZE, "/small": 3 })
})

test("the reroute file's input rewrites once per request, keeps the query and the URL as mask; an unchanged result, nothing and a rule rewrite on its target all work", async () => {
  try {
    for (const baseURL of ["/", "/docs/"]) {
      const calls: string[] = []
      setReroute({
        input(url) {
          calls.push(url.pathname)
          if (url.pathname.endsWith("/de/ueber-uns")) return "/about"
          if (url.pathname.endsWith("/same")) return "/same"
          if (url.pathname.endsWith("/via-rule")) return "/old/a"
        },
      })
      const { get, renders } = setup({
        routeRules: { "/old/**": { rewrite: "/new/**" } },
        baseURL,
        routes: [page("index", "/"), page("new-x", "/new/:x"), page("about", "/about"), page("same", "/same")],
      })
      const prefix = baseURL.replace(/\/+$/, "")
      const answer = await get("/de/ueber-uns?x=1", html)
      expect(answer.status).toBe(200)
      const body = await answer.text()
      expect(body).toContain(`<p>about ${prefix}/about?x=1</p>`)
      expect(payloadOf(body).rewrite).toBe("/about?x=1")
      expect(renders.at(-1)!.route).toMatchObject({ name: "about", path: "/about" })
      expect(calls).toEqual([`${prefix}/de/ueber-uns`])
      expect(await (await get("/via-rule", html)).text()).toContain("new-x")
      expect(payloadOf(await (await get("/same", html)).text())).not.toHaveProperty("rewrite")
      expect(payloadOf(await (await get("/", html)).text())).not.toHaveProperty("rewrite")
    }
  } finally {
    setReroute(undefined)
  }
})

test("an input that returns a URL on another origin or outside baseURL, or throws, answers 500 with the message", async () => {
  try {
    const answers: Record<string, () => unknown> = {
      "/other": () => new URL("https://other.example/x"),
      "/outside": () => new URL("http://localhost/elsewhere"),
      "/throws": () => {
        throw new Error("input refused")
      },
      "/inside": () => new URL("http://localhost/docs/about?y=2"),
    }
    setReroute({ input: (url) => answers[url.pathname.replace("/docs", "")]?.() as never })
    const { get } = setup({ baseURL: "/docs/" })
    for (const path of ["/other", "/outside", "/throws"]) expect((await get(path, html)).status).toBe(500)
    const inside = await get("/inside", html)
    expect(inside.status).toBe(200)
    expect(await inside.text()).toContain("<p>about /docs/about?y=2</p>")
  } finally {
    setReroute(undefined)
  }
})

const craftOutput = (url: URL) =>
  url.hostname === "craft.example.com" && url.pathname.startsWith("/craft/")
    ? url.pathname.slice("/craft".length) + url.search
    : undefined

test("output gets the origin of getRequestURL in a server render: the request's host, the forwarded one only under trustProxy, app.origin over both", async () => {
  setReroute({ output: craftOutput })
  try {
    const hrefAt = async (url: string, options: Parameters<typeof setup>[0] = {}, headers: HeadersInit = {}) => {
      const { handler, renders } = setup(options)
      expect((await handler.fetch(new Request(url, { headers }))).status).toBe(200)
      return renders.at(-1)!.href("/craft/post/x?y=1")
    }
    const forwarded = { "x-forwarded-host": "craft.example.com" }
    expect(await hrefAt("http://craft.example.com/about")).toBe("/post/x?y=1")
    expect(await hrefAt("http://www.example.com/about")).toBe("/craft/post/x?y=1")
    expect(await hrefAt("http://127.0.0.1/about", {}, forwarded)).toBe("/craft/post/x?y=1")
    expect(await hrefAt("http://127.0.0.1/about", { trustProxy: true }, forwarded)).toBe("/post/x?y=1")
    expect(await hrefAt("http://127.0.0.1/about", { origin: "https://craft.example.com" })).toBe("/post/x?y=1")
    expect(await hrefAt("http://craft.example.com/about", { origin: "https://www.example.com" })).toBe(
      "/craft/post/x?y=1",
    )
  } finally {
    setReroute(undefined)
  }
})

test("a cached page keeps the links output wrote for its host and never answers another host with them", async () => {
  setReroute({ output: craftOutput })
  try {
    const { handler, renders } = setup({
      routeRules: { "/about": { swr: 60 } },
      body: (ctx) => `<a href="${ctx.href("/craft/post/x")}">x</a>`,
    })
    const at = async (host: string) => (await handler.fetch(new Request(`http://${host}/about`))).text()
    for (let round = 0; round < 2; round++) {
      expect(await at("craft.example.com")).toContain('<a href="/post/x">')
      expect(await at("www.example.com")).toContain('<a href="/craft/post/x">')
    }
    expect(renders).toHaveLength(2)
  } finally {
    setReroute(undefined)
  }
})

const basicAuth = { username: "a", password: "b" }
const signedIn = { headers: { accept: "text/html", authorization: `Basic ${btoa("a:b")}` } }

/** The three places a rewrite of `/start` to `to` starts, as options of `setup`. */
const starts: Record<
  string,
  (to: string) => Pick<NonNullable<Parameters<typeof setup>[0]>, "routeRules" | "serverRoot">
> = {
  rule: (to) => ({ routeRules: { "/start": { rewrite: to } } }),
  "request step": (to) => ({
    serverRoot: [
      {
        door: "server/index.ts",
        server: {
          middleware: [
            defineMiddleware(({ event, next }) => (getRequestURL(event).pathname === "/start" ? rewrite(to) : next())),
          ],
        },
      },
    ],
  }),
  "reroute file": (to) => {
    setReroute({ input: (url) => (url.pathname === "/start" ? to : undefined) })
    return {}
  },
}

test("under caseSensitive false a rewrite meets the rules of the page it leads to, whatever the case it is written in", async () => {
  let signed = false
  const match = () => {
    if (!signed) throw new Error("the matcher ran before the access rules")
    return true
  }
  setParamMatchers({ known: { file: "app/params/known.ts", match } })
  const pages: Array<[to: string, key: string, shown: string]> = [
    ["/ABOUT", "/about", "<p>about /about</p>"],
    ["/FILES", "/files", "<p>file</p>"],
    ["/ITEMS/One", "/items/**", "<p>item /items/One</p>"],
  ]
  for (const start of Object.values(starts))
    for (const [to, key, shown] of pages) {
      const { routeRules, ...options } = start(to)
      const { get, renders } = setup({
        ...options,
        caseSensitive: false,
        routes: [
          page("about", "/about"),
          page("files", "/files", { component: () => import("../shared/file-only.ts") as Promise<PageModule> }),
          page("item", "/items/:id", { matchers: { id: "known" } }),
        ],
        files: {
          read: async (path) =>
            path === "files/index.html" ? { size: 11, mtimeMs: 0, open: () => "<p>file</p>" } : undefined,
        },
        routeRules: { ...routeRules, [key]: { basicAuth } },
      })
      signed = false
      for (const method of ["GET", "HEAD", "POST"]) expect((await get("/start", { method })).status).toBe(401)
      expect(renders).toHaveLength(0)
      signed = true
      const answer = await get("/start", signedIn)
      expect([answer.status, answer.headers.get("location")]).toEqual([200, null])
      expect(await answer.text()).toContain(shown)
    }
})

test("under caseSensitive false a page that only a file holds asks for its password through a wildcard rewrite in any case", async () => {
  const held: AppHandlerOptions["files"] = {
    read: async (path) =>
      path === "about/index.html" ? { size: 12, mtimeMs: 0, open: () => "<p>about</p>" } : undefined,
  }
  for (const where of ["files", "guardedFiles"] as const) {
    const { get } = setup({
      caseSensitive: false,
      routes: [page("about", "/about", { component: () => import("../shared/file-only.ts") as Promise<PageModule> })],
      [where]: held,
      routeRules: { "/about": { basicAuth }, "/go/**": { rewrite: "/**" } },
    })
    for (const path of ["/go/ABOUT", "/go/about"]) {
      const refused = await get(path)
      expect([path, refused.status]).toEqual([path, 401])
      expect(await refused.text()).not.toContain("<p>about</p>")
      const answer = await get(path, signedIn)
      expect([path, answer.status, await answer.text()]).toEqual([path, 200, "<p>about</p>"])
    }
  }
})

test("under caseSensitive false a rule applies to its page from a key in any case", async () => {
  const { get, renders } = setup({
    caseSensitive: false,
    routes: [page("about", "/about"), page("team", "/Team")],
    routeRules: { "/About": { headers: { "x-rule": "1" }, noindex: true, swr: 60 }, "/Team": { basicAuth } },
  })
  for (let round = 0; round < 2; round++) {
    const answer = await get("/about", html)
    expect(await answer.text()).toContain("<p>about /about</p>")
    expect([answer.headers.get("x-rule"), answer.headers.get("x-robots-tag")]).toEqual(["1", "noindex"])
  }
  expect(renders).toHaveLength(1)
  for (const path of ["/Team", "/team", "/TEAM"]) expect((await get(path, html)).status).toBe(401)
})

test("under caseSensitive false a request step with a route runs once for a path in any case", async () => {
  const seen: string[] = []
  const handler = defineMiddleware(({ event, next }) => {
    seen.push(getRequestURL(event).pathname)
    return next()
  })
  const { get } = setup({
    caseSensitive: false,
    routes: [page("admin", "/admin/users")],
    routeRules: { "/start": { rewrite: "/ADMIN/users" } },
    serverRoot: [{ door: "server/index.ts", server: { middleware: [{ route: "/admin/**", handler }] } }],
  })
  expect(await (await get("/start", html)).text()).toContain("<p>admin /admin/users</p>")
  expect(await (await get("/admin/users", html)).text()).toContain("<p>admin /admin/users</p>")
  expect(seen).toEqual(["/ADMIN/users", "/admin/users"])
})

test("a cached target page keeps the case of the path asked for in its key, so no visitor gets the page of another param", async () => {
  const { get, renders } = setup({
    caseSensitive: false,
    routes: [page("doc", "/doc")],
    routeRules: { "/s/:token/doc": { rewrite: "/doc" }, "/doc": { swr: 60 } },
    body: (ctx) => `<p>${ctx.route.mask}</p>`,
  })
  for (let round = 0; round < 2; round++)
    for (const path of ["/s/AbC/doc", "/s/abc/doc"])
      expect(await (await get(path, html)).text()).toContain(`<p>${path}</p>`)
  expect(renders).toHaveLength(2)
})

test("a rewrite after a request step read the body answers as the target itself does", async () => {
  const read: unknown[] = []
  const reads = defineMiddleware(async ({ event, next }) => {
    read.push(await readBody(event))
    return getRequestURL(event).pathname === "/start" ? rewrite("/ABOUT") : next()
  })
  const { get } = setup({
    caseSensitive: false,
    serverRoot: [{ door: "server/index.ts", server: { middleware: [reads] } }],
  })
  const post = { method: "POST", headers: { "content-type": "application/json" }, body: '{"a":1}' }
  const direct = await get("/about", post)
  const rewritten = await get("/start", post)
  expect(rewritten.status).toBe(direct.status)
  expect(rewritten.status).toBeLessThan(500)
  expect(read).toEqual([{ a: 1 }, { a: 1 }])
})

test("a rewrite after a request step read the body sends the bytes on to a handler that reads event.request, and to a proxy", async () => {
  const upstream = Bun.serve({ port: 0, fetch: async (request) => new Response(`upstream ${await request.text()}`) })
  try {
    const reads = defineMiddleware(async ({ event, next }) => {
      const { pathname } = getRequestURL(event)
      if (!pathname.startsWith("/start")) return next()
      await readBody(event)
      return rewrite(pathname.slice("/start".length))
    })
    const { get } = setup({
      routeRules: { "/up": { proxy: `http://localhost:${upstream.port}/` } },
      serverRoot: [{ door: "server/index.ts", server: { middleware: [reads] } }],
      serverRoutes: rawRoutes([
        {
          name: "echo",
          path: "/echo",
          handler: async () => ({ default: eventHandler(async (event) => `handler ${await event.request.text()}`) }),
        },
      ]),
    })
    const post = { method: "POST", headers: { "content-type": "application/json" }, body: '{"a":1}' }
    expect(await (await get("/start/echo", post)).text()).toBe('handler {"a":1}')
    expect(await (await get("/start/up", post)).text()).toBe('upstream {"a":1}')
  } finally {
    await upstream.stop(true)
  }
})

test("a rewrite after a request step consumed the raw body fails instead of sending an empty one", async () => {
  const ran: string[] = []
  const consumes = defineMiddleware(async ({ event, next }) => {
    if (getRequestURL(event).pathname !== "/start") return next()
    await event.request.text()
    return rewrite("/echo")
  })
  const { get } = setup({
    serverRoot: [{ door: "server/index.ts", server: { middleware: [consumes] } }],
    serverRoutes: rawRoutes([
      { name: "echo", path: "/echo", handler: async () => ({ default: eventHandler(() => void ran.push("echo")) }) },
    ]),
  })
  expect((await get("/start", { method: "POST", body: "x" })).status).toBe(500)
  expect(ran).toEqual([])
})

test("the redirect loop guard of a rewritten page compares with the URL asked for, not with the target", async () => {
  const { get } = setup({
    routes: [
      guarded("catalog", "/catalog", () => redirect("/catalog")),
      guarded("offers", "/offers", () => redirect("/promo")),
    ],
    routeRules: { "/sale": { rewrite: "/catalog" }, "/promo": { rewrite: "/offers" } },
  })
  const moved = await get("/sale", html)
  expect([moved.status, moved.headers.get("location")]).toEqual([302, "/catalog"])
  expect((await get("/promo", html)).status).toBe(500)
})
