import { afterEach, expect, test } from "bun:test"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import type { RouteRecord } from "../scan/types.ts"
import { devRouteTable, matchDevRoute, routesResponse, routesText } from "./routes.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const record = (name: string, path: string, rest: Partial<RouteRecord> = {}): RouteRecord => ({
  name,
  path,
  file: `/app/app/pages/${name}.ts`,
  children: [],
  ...rest,
})

function context(routes: RouteRecord[], rest: Partial<HamurContext> = {}): HamurContext {
  return {
    options: { rootDir: "/app", app: { caseSensitive: true } },
    routes,
    serverRoutes: [],
    routeRules: {},
    middleware: [],
    layouts: [],
    ...rest,
  } as unknown as HamurContext
}

test("the JSON table lists pages depth-first in match order, folds i18n copies and attaches the matching rules, layout and middleware", () => {
  const table = devRouteTable(
    context(
      [
        record("slug", "/**:slug"),
        record("blog-id", "/blog/:id"),
        record("blog", "/blog", { children: [record("blog-new", "/blog/new")] }),
        record("about", "/about"),
        record("about___de", "/de/ueber"),
        record("group", "/", { pathless: true, children: [record("pricing", "/pricing")] }),
      ],
      {
        routeRules: { "/blog/**": { appLayout: "wide" }, "/about": { swr: 60 } },
        middleware: [{ path: "/app/modules/log.ts" }],
        layouts: [{ name: "default", file: "/app/app/layouts/default.ts" }],
        serverRoutes: [
          { name: "all", path: "/api/**:rest", file: "/app/server/all.ts", fn: {} as never },
          { name: "ping", path: "/api/ping", method: "GET", file: "/app/server/ping.ts", fn: {} as never },
        ],
      },
    ),
  )
  expect(table.pages.map((page) => page.name)).toEqual(["pricing", "about", "blog", "blog-new", "blog-id", "slug"])
  expect(table.pages.find((page) => page.name === "about")).toMatchObject({
    name: "about",
    path: "/about",
    file: "app/pages/about.ts",
    layout: "default",
    middleware: ["modules/log.ts"],
    rules: { swr: 60 },
    copies: [{ locale: "de", path: "/de/ueber" }],
  })
  expect(table.pages.find((page) => page.name === "blog-new")).toMatchObject({
    parent: "blog",
    layout: "wide",
    middleware: ["modules/log.ts"],
  })
  expect(table.serverRoutes).toEqual([
    { method: "GET", path: "/api/ping", name: "ping", file: "server/ping.ts", rules: {} },
    { method: "*", path: "/api/**:rest", name: "all", file: "server/all.ts", rules: {} },
  ])
  expect(table.routeRules).toEqual({
    "/blog/**": { appLayout: "wide" },
    "/about": { swr: 60 },
  })
  expect(JSON.parse(JSON.stringify(table))).toEqual(table)
})

test("the JSON table names the load file of a page", () => {
  const { pages } = devRouteTable(context([record("blog", "/blog", { loader: "/app/app/pages/blog.load.ts" })]))
  expect(pages).toMatchObject([{ name: "blog", loader: "app/pages/blog.load.ts" }])
})

test("pages of one shape that differ only in param names are listed together", () => {
  const table = devRouteTable(
    context([
      record("items-id", "/items/:id"),
      record("items-slug", "/items/:slug", { file: "/app/app/pages/other.ts" }),
    ]),
  )
  expect(table.pages.map((page) => page.name)).toEqual(["items-id", "items-slug"])
})

test("routesText prints Server routes then Pages in padded columns, and the response is JSON or one HTML table", async () => {
  const table = devRouteTable(
    context([record("index", "/"), record("about", "/about")], {
      serverRoutes: [{ name: "ping", path: "/api/ping", method: "GET", file: "/app/server/ping.ts", fn: {} as never }],
    }),
  )
  expect(routesText(table)).toBe(
    [
      "Server routes:",
      "  GET  /api/ping  ping  server/ping.ts",
      "Pages:",
      "  PAGE  /       index  app/pages/index.ts",
      "  PAGE  /about  about  app/pages/about.ts",
    ].join("\n"),
  )
  const json = routesResponse(
    table,
    new Request("http://localhost/_hamur/routes", { headers: { accept: "application/json" } }),
  )
  expect(json.headers.get("content-type")).toContain("application/json")
  expect(await json.json()).toEqual(table)
  const html = routesResponse(
    table,
    new Request("http://localhost/_hamur/routes", { headers: { accept: "text/html" } }),
  )
  expect(html.headers.get("content-type")).toContain("text/html")
  const text = await html.text()
  expect(text.match(/<table>/g)).toHaveLength(1)
  expect(text).toContain("<td>/api/ping</td>")
  expect(text).not.toContain("<script")
})

test("matchDevRoute runs the router's matcher, so a catch-all answers its segments and a param matcher is honoured", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/blog/[id=integer].ts": `export default () => "post";`,
    "app/pages/blog/[...slug].ts": `export default () => "rest";`,
    "app/params/integer.ts": `export const match = (value: string) => /^\\d+$/.test(value);`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root, dev: true })
  expect(await matchDevRoute(hamur, "/blog/a/b")).toMatchObject({
    chain: [{ path: "/blog/**:slug" }],
    params: { slug: ["a", "b"] },
  })
  expect(await matchDevRoute(hamur, "/blog/42")).toMatchObject({ chain: [{ path: "/blog/:id" }], params: { id: "42" } })
  expect(await matchDevRoute(hamur, "/nope")).toBeUndefined()
  await hamur.hooks.callHook("close")
})
