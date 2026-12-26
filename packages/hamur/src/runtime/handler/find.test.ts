import { afterEach, describe, expect, test } from "bun:test"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import { setParamMatchers } from "../../app/params.ts"
import { createRouteTable, setRouteMatching, type LazyRoute } from "../../app/routes.ts"
import { notFound, pages, pipeline, serverRoutes } from "../../pipeline/index.ts"
import type { HamurEvent } from "../../server/event.ts"
import { eventHandler } from "../../server/handler.ts"
import { fromNodeHandler } from "../../server/node-handler.ts"
import { createServerRouter } from "../../server/routes.ts"
import { setReroute } from "../../shared/reroute.ts"
import type { TrailingSlash } from "../../shared/url.ts"
import { createAppHandler } from "../handler.ts"
import { createFinder } from "./find.ts"

afterEach(() => {
  setRouteMatching()
  setParamMatchers({})
  setReroute(undefined)
})

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

const handled = (name: string, method: string | undefined, path: string, answer: (event: HamurEvent) => unknown) => ({
  name,
  path,
  ...(method ? { method } : {}),
  handler: async () => ({ default: eventHandler(answer) }),
})

const PAGES = [page("index", "/"), page("feed", "/feed"), page("new-post", "/blog/new"), page("kept", "/old/kept")]
const ROUTES = () =>
  rawRoutes([
    handled("feed", "GET", "/feed", () => ({ from: "the handler" })),
    handled("post", "GET", "/blog/:slug", (event) => {
      const { slug } = event.params
      event.params.slug = "changed"
      return { slug }
    }),
    handled("item", "GET", "/api/item", () => ({ item: 1 })),
  ])

function finder({
  caseSensitive = true,
  trailingSlash = "ignore",
  baseURL = "/",
}: { caseSensitive?: boolean; trailingSlash?: TrailingSlash; baseURL?: string } = {}) {
  setRouteMatching({ caseSensitive, trailingSlash })
  const serverRoutes = ROUTES()
  return createFinder({
    routes: PAGES,
    table: createRouteTable(PAGES, baseURL),
    serverRoutes,
    serverRouter: createServerRouter(serverRoutes, baseURL),
    baseURL,
    caseSensitive,
    trailingSlash,
    servesFile: (path) => path === `${baseURL}feed`,
  })
}

test("a path a public file may answer keeps its entry, at the first request and after", () => {
  const find = finder()
  for (const _ of ["resolved", "kept"]) {
    expect([find("/feed", "GET").file, find("/feed", "GET").entry.route]).toEqual([true, "/feed"])
    expect([find("/blog/a", "GET").file, find("/api/item", "GET").file]).toEqual([false, false])
  }
})

const html = { headers: { accept: "text/html" } }
const json = { headers: { accept: "application/json" } }

function app(options: { fetch?: ReturnType<typeof pipeline>; passOn?: () => void } = {}) {
  const handler = createAppHandler({
    routes: PAGES,
    adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
    rootId: "r",
    errorPage: "E",
    serverRoutes: [
      ...ROUTES(),
      ...rawRoutes([
        {
          name: "legacy",
          path: "/old/:x",
          handler: async () => ({
            default: fromNodeHandler((_req, _res, next) => {
              options.passOn?.()
              next()
            }),
          }),
        },
      ]),
    ],
    ...(options.fetch ? { serverRoot: [{ door: "server/index.ts", server: { fetch: options.fetch } }] } : {}),
    writeLine: () => {},
  })
  return (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
}

describe("find", () => {
  test("a static page under a handler route of the same shape has the handler's entry, every time the same", () => {
    const find = finder()
    const first = find("/blog/new", "GET")
    expect(first.entry.route).toBe("/blog/:slug")
    expect(first.entry.page).toEqual(["/blog/new"])
    expect(first.terminal).toMatchObject({ kind: "handler", negotiates: false })
    expect(first.params).toEqual({ slug: "new" })
    first.params.slug = "changed"
    const again = find("/blog/new", "GET")
    expect(again.entry).toBe(first.entry)
    expect(again.params).toEqual({ slug: "new" })
    expect(find("/blog/new", "POST").terminal).toEqual({
      kind: "not allowed",
      allow: "GET, HEAD",
      allowWithOptions: "GET, HEAD, OPTIONS",
    })
    expect(find("/blog/other", "GET").entry.page).toBeUndefined()
  })

  test("a page and a handler of one shape negotiate on GET and HEAD only, and OPTIONS has its Allow", () => {
    const find = finder()
    expect(find("/feed", "GET").terminal).toMatchObject({ kind: "handler", negotiates: true })
    expect(find("/feed", "HEAD").terminal).toMatchObject({ kind: "handler", negotiates: true })
    expect(find("/feed", "PUT").terminal).toMatchObject({ kind: "not allowed" })
    expect(find("/feed", "OPTIONS").terminal).toEqual({ kind: "options", allow: "GET, HEAD, OPTIONS" })
  })

  test("a path nothing has is the one not-found entry, for every method", () => {
    const find = finder()
    const missing = find("/nope", "GET")
    expect(missing.terminal).toEqual({ kind: "none" })
    expect(missing.entry.concrete).toBe(false)
    expect(find("/other/missing", "DELETE").entry).toBe(missing.entry)
  })

  test("both routers see decoded segments and a canonical redirect keeps the raw param", () => {
    setRouteMatching({ caseSensitive: false })
    const routes = [page("post", "/blog/:slug")]
    const serverRoutes = rawRoutes([handled("post", "GET", "/BLOG/:name", () => ({}))])
    const find = createFinder({
      routes,
      serverRoutes,
      table: createRouteTable(routes),
      serverRouter: createServerRouter(serverRoutes),
      baseURL: "/",
      caseSensitive: false,
      trailingSlash: "ignore",
      servesFile: () => false,
    })
    const found = find("/BLOG/a%2Fb", "GET")
    expect(found.params).toEqual({ name: "a/b" })
    expect(found.page?.params).toEqual({ slug: "a/b" })
    expect(found.lowerCased).toBe("/blog/a%2Fb")
    expect(find("/BLOG/%252F", "GET").page?.params).toEqual({ slug: "%2F" })
  })

  test("a malformed escape is an entry that names each router that refused it", () => {
    expect(finder()("/blog/%E0%A4%A", "GET").entry.malformed).toEqual({ routes: true, page: true })
  })

  test("the canonical-path redirects come with the entry, without the query", () => {
    expect(finder({ caseSensitive: false })("/FEED", "GET").lowerCased).toBe("/feed")
    expect(finder({ trailingSlash: "redirect" })("/feed/", "GET").slashed).toBe("/feed")
    expect(finder({ trailingSlash: "always" })("/feed", "GET").slashed).toBe("/feed/")
    expect(finder()("/feed/", "GET").slashed).toBeUndefined()
  })

  test("paths are found below app.baseURL", () => {
    const find = finder({ baseURL: "/shop/" })
    expect(find("/shop/feed", "GET").entry.route).toBe("/feed")
    expect(find("/feed", "GET").terminal).toEqual({ kind: "none" })
  })
})

describe("the stages answer from the entry", () => {
  test("a static page under a handler route of the same shape is the handler's, and a 405 for another method", async () => {
    const get = app()
    for (let round = 0; round < 2; round++) {
      const answer = await get("/blog/new", html)
      expect(await answer.json()).toEqual({ slug: "new" })
      expect(answer.headers.get("vary") ?? "").not.toContain("accept")
    }
    const refused = await get("/blog/new", { method: "POST" })
    expect(refused.status).toBe(405)
    expect(refused.headers.get("allow")).toBe("GET, HEAD")
  })

  test("a page and a handler that negotiate answer by accept, each with Vary: accept", async () => {
    const get = app()
    const page = await get("/feed", html)
    expect(await page.text()).toContain("<p>feed</p>")
    expect(page.headers.get("vary")).toContain("accept")
    const handler = await get("/feed", json)
    expect(await handler.json()).toEqual({ from: "the handler" })
    expect(handler.headers.get("vary")).toContain("accept")
    const refused = await get("/feed", { method: "POST" })
    expect(refused.status).toBe(405)
    expect(refused.headers.get("allow")).toBe("GET, HEAD")
  })

  test("a node handler that passes on hands the request to the page of its path, and to the 404 where there is none", async () => {
    let passed = 0
    const get = app({ passOn: () => passed++ })
    expect(await (await get("/old/kept", html)).text()).toContain("<p>kept</p>")
    expect((await get("/old/gone", html)).status).toBe(404)
    expect(passed).toBe(2)
  })

  test("a custom pipeline with pages before server routes lets the page answer its path for any accept", async () => {
    const get = app({ fetch: pipeline(pages(), serverRoutes(), notFound()) })
    const page = await get("/feed", json)
    expect(await page.text()).toContain("<p>feed</p>")
    expect(page.headers.get("vary") ?? "").not.toContain("accept")
    expect(await (await get("/api/item", json)).json()).toEqual({ item: 1 })
    const refused = await get("/api/item", { method: "POST" })
    expect(refused.status).toBe(405)
    expect(refused.headers.get("allow")).toBe("GET, HEAD")
  })
})

describe("a handler that takes no GET at a page's path leaves GET and HEAD to the page", () => {
  const posting = (list: LazyRoute[], ...paths: string[]) => {
    const handler = createAppHandler({
      routes: list,
      adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
      rootId: "r",
      errorPage: "E",
      serverRoutes: rawRoutes(paths.map((path) => handled(`save ${path}`, "POST", path, () => ({ saved: true })))),
      writeLine: () => {},
    })
    return (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  }
  const anything = { headers: { accept: "*/*" } }

  test.each([
    ["its own path", [page("feed", "/feed")], "/feed", "/feed"],
    ["a path of its params", [page("post", "/blog/:slug")], "/blog/new", "/blog/new"],
    ["a wider handler path", [page("new-post", "/blog/new")], "/blog/:slug", "/blog/new"],
  ] as Array<[string, LazyRoute[], string, string]>)("%s", async (_name, list, pattern, path) => {
    const get = posting(list, pattern)
    for (const init of [html, anything, json, undefined]) {
      const answer = await get(path, init)
      expect([answer.status, answer.headers.get("vary")?.includes("accept") ?? false]).toEqual([200, false])
      expect(await answer.text()).toContain(`<p>${list[0]!.name}</p>`)
    }
    expect((await get(path, { method: "HEAD" })).status).toBe(200)
    expect(await (await get(path, { method: "POST" })).json()).toEqual({ saved: true })
    const refused = await get(path, { method: "PUT" })
    expect([refused.status, refused.headers.get("allow")]).toEqual([405, "GET, HEAD, POST"])
    const asked = await get(path, { method: "OPTIONS" })
    expect([asked.status, asked.headers.get("allow")]).toEqual([204, "GET, HEAD, OPTIONS, POST"])
  })

  test("a catch-all page has no path of its own, so the 405 of a handler below it stays", async () => {
    const get = posting([page("rest", "/**:path")], "/api/save")
    const refused = await get("/api/save", html)
    expect([refused.status, refused.headers.get("allow")]).toEqual([405, "POST"])
  })

  test("a page whose param matcher takes the value answers; the 405 stays for a value it refuses", async () => {
    setParamMatchers({ known: { file: "app/params/known.ts", match: (value) => value === "one" } })
    const get = posting([{ ...page("item", "/items/:id"), matchers: { id: "known" } }], "/items/:id")
    expect((await get("/items/one", anything)).status).toBe(200)
    const refused = await get("/items/two", anything)
    expect([refused.status, refused.headers.get("allow")]).toEqual([405, "POST"])
  })
})

describe("the app's code runs where a stage asks for it", () => {
  const checked = (match: (value: string) => boolean): LazyRoute[] => {
    setParamMatchers({ known: { file: "app/params/known.ts", match } })
    return [{ ...page("item-page", "/items/:id"), matchers: { id: "known" } }]
  }

  function matcherApp(match: (value: string) => boolean, seen: string[] = []) {
    const handler = createAppHandler({
      routes: checked(match),
      adapter: { render: async () => ({ body: "<p>rendered</p>" }) },
      rootId: "r",
      errorPage: "E",
      serverRoutes: rawRoutes([handled("save", "POST", "/items/:id", () => ({ saved: true }))]),
      serverMiddleware: [
        { name: "seen", handler: async () => ({ default: eventHandler(() => void seen.push("middleware")) }) },
      ],
      writeLine: () => {},
    })
    handler.hooks.hook("request", () => void seen.push("request hook"))
    handler.hooks.hook("error", () => void seen.push("error hook"))
    return (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  }

  test("find does not run a param matcher, and has what it throws where a page fact is read", () => {
    const routes = checked(() => {
      throw new Error("the matcher broke")
    })
    const serverRoutes = ROUTES()
    const found = createFinder({
      routes,
      table: createRouteTable(routes),
      serverRoutes,
      serverRouter: createServerRouter(serverRoutes),
      baseURL: "/",
      caseSensitive: true,
      trailingSlash: "ignore",
      servesFile: () => false,
    })("/items/1", "GET")
    expect(found.terminal).toEqual({ kind: "none" })
    expect(() => found.entry).toThrow("the matcher broke")
    expect(() => found.page).toThrow("the matcher broke")
  })

  test("a param matcher that throws is answered by the error hook and the error page", async () => {
    const seen: string[] = []
    const get = matcherApp(() => {
      throw new Error("the matcher broke")
    }, seen)
    const answer = await get("/items/1", html)
    expect(answer.status).toBe(500)
    expect(answer.headers.get("content-type")).toContain("text/html")
    expect(await answer.text()).toContain("<p>rendered</p>")
    expect(seen).toEqual(["request hook", "middleware", "error hook"])
  })

  test("a param matcher runs after the request hook and the middleware, and not for a handler's POST", async () => {
    const seen: string[] = []
    const get = matcherApp(() => {
      seen.push("matcher")
      return true
    }, seen)
    expect((await get("/items/1", html)).status).toBe(200)
    expect(seen.slice(0, 3)).toEqual(["request hook", "middleware", "matcher"])
    seen.length = 0
    expect(await (await get("/items/1", { method: "POST" })).json()).toEqual({ saved: true })
    expect(seen).toEqual(["request hook", "middleware"])
  })

  test("the page of a handler's static path is asked of the matcher at each request", () => {
    let open = true
    const routes = checked(() => open)
    const serverRoutes = rawRoutes([handled("new-item", "GET", "/items/new", () => ({}))])
    const find = createFinder({
      routes,
      table: createRouteTable(routes),
      serverRoutes,
      serverRouter: createServerRouter(serverRoutes),
      baseURL: "/",
      caseSensitive: true,
      trailingSlash: "ignore",
      servesFile: () => false,
    })
    expect(find("/items/new", "GET").page?.params).toEqual({ id: "new" })
    open = false
    expect(find("/items/new", "GET").page).toBeUndefined()
  })

  test("the stages after reroute answer the path its input returned", async () => {
    setReroute({
      input: (url) => {
        if (url.pathname === "/moved") url.pathname = "/api/item"
        return url
      },
    })
    const get = app()
    expect(await (await get("/moved", json)).json()).toEqual({ item: 1 })
    expect((await get("/moved", { method: "POST" })).status).toBe(405)
  })
})

describe("a request whose url is not serialized", () => {
  const raw = (url: string) => Object.defineProperty(new Request("http://h/", json), "url", { value: url })

  test("is matched by the path its route rules are checked for", async () => {
    let ran = 0
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      errorPage: "E",
      serverRoutes: rawRoutes([
        handled("admin", "GET", "/admin/:id", () => {
          ran++
          return { admin: true }
        }),
        handled("item", "GET", "/api/item", () => ({ item: 1 })),
      ]),
      routeRules: { "/admin/**": { basicAuth: { username: "a", password: "b" } } },
      writeLine: () => {},
    })
    expect((await handler.fetch(raw("http://h/admin/1"))).status).toBe(401)
    expect((await handler.fetch(raw("http://h/admin/%2e%2e"))).status).toBe(404)
    expect(ran).toBe(0)
    expect(await (await handler.fetch(raw("http://h/api/x/../item"))).json()).toEqual({ item: 1 })
  })
})
