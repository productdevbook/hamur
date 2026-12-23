import { afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { devRouteTable, routesText } from "../dev/routes.ts"
import { createContext, rescanSources, type HamurContext } from "./context.ts"
import { checkStaticReads, layoutReadsOf, pageReadsChanged, readPageReads, resolvedReads } from "./page-reads.ts"
import { routeValues } from "./route-values.ts"
import { routesManifest } from "./routes-manifest.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
const contexts: HamurContext[] = []
afterEach(async () => {
  await Promise.all(contexts.splice(0).map((hamur) => hamur.hooks.callHook("close")))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const POSTS = `import { defineHandler } from "hamur/server";
import { sign } from "./sign.ts";
export const getPost = defineHandler({ method: "GET", handler: () => ({ title: "A" }) });
export const getOwn = defineHandler({ method: "GET", middleware: [sign], handler: () => 1 });
export const listPosts = defineHandler({ method: "GET", prerender: true, handler: () => [] });
export const savePost = defineHandler({ handler: () => 1 });
export const ticks = defineHandler({ live: true, async *handler() { yield 1; } });
`
const GET_POST = 'getPost = defineHandler({ method: "GET",'
const SERVER = {
  "server/sign.ts":
    'import { defineMiddleware } from "hamur/server";\nexport const sign = defineMiddleware({ client: ({ next }) => next() });\n',
  "server/posts.ts": POSTS,
  "server/index.ts": 'export { getOwn, getPost, listPosts, savePost, ticks } from "./posts.ts";\n',
}

const page = (reads: string, more = "") => `import { param, read, searchParam } from "hamur/app";
import { getOwn, getPost, listPosts, savePost, ticks } from "#server";
const loadStock = async () => 1;
${more}
export const reads = { ${reads} };
export default () => "page";
`

async function appOf(files: Record<string, string>, config = "") {
  const app = await createApp(
    { ...SERVER, ...files },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ${config} }));`,
  )
  apps.push(app)
  return app
}

/** A module's hook that sets `readParams` on the route `name`. */
const adds = (name: string, readParams: Record<string, string>) =>
  `hooks: { "pages:extend": (routes) => { routes.find((route) => route.name === "${name}").readParams = ${JSON.stringify(readParams)}; } }`

async function context(files: Record<string, string>, config = "") {
  const app = await appOf(files, config)
  const hamur = await createContext({ rootDir: app.root })
  contexts.push(hamur)
  return { app, hamur }
}

const recordOf = (hamur: HamurContext, name: string) =>
  hamur.routes.flatMap((route) => [route, ...route.children]).find((route) => route.name === name)!

async function failure(files: Record<string, string>, config = ""): Promise<string> {
  const app = await appOf(files, config)
  try {
    contexts.push(await createContext({ rootDir: app.root }))
  } catch (error) {
    return (error as Error).message.replace(/; see \S+$/, "")
  }
  throw new Error("the scan did not fail")
}

describe("the route table", () => {
  test("holds the reads of a page as plain data, and on the server the import of each handler", async () => {
    const { hamur } = await context({
      "app/pages/posts/[id].ts": page(
        'post: read(getPost, { id: param("id") }), all: read(listPosts, undefined, { lazy: true }), own: read(getOwn), stock: read(loadStock)',
      ),
    })
    const record = recordOf(hamur, "posts-id")
    const id: unknown = expect.stringMatching(/^[0-9a-f]{16}$/)
    expect(record.reads as unknown).toEqual({
      post: { h: id, i: { id: { "~p": "id" } } },
      all: { h: id, lazy: true, prerender: true },
      own: { h: id, code: true },
      stock: { code: true },
    })
    expect(record).not.toHaveProperty("waits")
    expect(record).not.toHaveProperty("known")

    const client = await hamur.vfs.source("#hamur/routes", "client")
    expect(client).toContain(JSON.stringify(record.reads))
    expect(client).not.toContain("readHandlers")
    expect(client).not.toContain("server/posts.ts")
    const server = await hamur.vfs.source("#hamur/routes", "server")
    expect(server).toContain(JSON.stringify(record.reads))
    const file = join(hamur.options.serverDir, "posts.ts")
    let attempts = 0
    const bindings = { getPost: 1, listPosts: 2 }
    const load = async (path: string) => {
      expect(path).toBe(file)
      if (++attempts === 1) throw new Error("offline")
      return bindings
    }
    const routes = new Function(
      "load",
      server.replace("export default", "return").split("export const notFound")[0]!.replaceAll("import(", "load("),
    )(load) as { readHandlers: { post: () => Promise<number>; all: () => Promise<number> } }[]
    const { post, all } = routes[0]!.readHandlers
    expect(attempts).toBe(0)
    await expect(post()).rejects.toThrow("offline")
    expect(await post()).toBe(1)
    bindings.getPost = 3
    expect(await all()).toBe(2)
    expect(await post()).toBe(3)
    expect(attempts).toBe(2)
    expect(server).not.toContain("stock: () =>")
  }, 60_000)

  test("has no new key in an app without reads", async () => {
    const { hamur } = await context({
      "app/layouts/default.ts": 'export default () => "layout";',
      "app/pages/posts/[id].ts":
        'export const search = {};\nexport const meta = { layout: "default", staleTime: 5, middleware: [] };\nexport default () => "post";',
    })
    for (const target of ["client", "server"] as const)
      expect(await hamur.vfs.source("#hamur/routes", target)).not.toMatch(/\b(?:reads|waits|known|readHandlers)"?:/)
    expect(devRouteTable(hamur).pages.some((entry) => entry.reads)).toBe(false)
  }, 60_000)

  test("holds what the pages around a read decide, with the folder configs", async () => {
    const { hamur } = await context({
      "app/pages/shop.ts": page("post: read(getPost)", "export const search = {};"),
      "app/pages/shop/_meta.ts": "export const meta = { staleTime: 5, middleware: [] };",
      "app/pages/shop/[id].ts": 'export const meta = { params: {}, layout: false };\nexport default () => "item";',
      "app/pages/shop/picked.ts":
        'export const meta = { layout: pick(), gcTime: DAY, validate: () => true };\nexport default () => "picked";',
      "app/pages/about.ts": 'export const meta = { layout: false };\nexport default () => "about";',
    })
    expect(recordOf(hamur, "shop").waits).toEqual(["search"])
    expect(recordOf(hamur, "shop-id")).toMatchObject({
      waits: ["params", "middleware"],
      known: { layout: false, staleTime: 5 },
    })
    expect(recordOf(hamur, "about")).not.toHaveProperty("known")
    expect(recordOf(hamur, "shop-picked")).toMatchObject({
      waits: ["validate", "middleware"],
      known: { layout: null, staleTime: 5 },
    })
    expect(recordOf(hamur, "shop-picked").known).not.toHaveProperty("gcTime")
  }, 60_000)

  test("holds the reads of a pathless layout and of a slot page", async () => {
    const { hamur } = await context({
      "app/pages/(shop).ts": page("post: read(getPost)"),
      "app/pages/(shop)/cart.ts": 'export default () => "cart";',
      "app/pages/board.ts": 'export default () => "board";',
      "app/pages/board/@side/index.ts": page("all: read(listPosts)"),
    })
    expect(Object.keys(hamur.routes.find((route) => route.pathless)!.reads!)).toEqual(["post"])
    expect(Object.keys(recordOf(hamur, "board").slots!.side!.routes[0]!.reads!)).toEqual(["all"])
    expect(JSON.stringify(hamur.routes).match(/"reads":/g)).toHaveLength(2)
  }, 60_000)

  test("leaves out the reads of an island page on the client only", async () => {
    const { hamur } = await context({
      "app/pages/terms.ts": page("post: read(getPost)"),
      "app/pages/about.ts": page("all: read(listPosts)"),
    })
    const terms = recordOf(hamur, "terms")
    terms.islands = true
    hamur.routes = [...hamur.routes]
    expect(await hamur.vfs.source("#hamur/routes", "client")).not.toContain(terms.reads!.post!.h!)
    expect(await hamur.vfs.source("#hamur/routes", "server")).toContain(terms.reads!.post!.h!)
  }, 60_000)

  test("#hamur/layouts holds the reads of a layout", async () => {
    const { hamur } = await context({
      "app/layouts/team.ts": page("post: read(getPost)"),
      "app/pages/index.ts": 'export const meta = { layout: "team" };\nexport default () => "home";',
    })
    const id = hamur.layouts.find(({ name }) => name === "team")!.reads!.post!.h
    const reads = `export const reads = {"team":{"post":{"h":"${id}"}}};`
    const client = await hamur.vfs.source("#hamur/layouts", "client")
    expect(client).toContain(reads)
    expect(client).toContain('{ reads: reads["team"] })')
    expect(client).not.toContain("readHandlers")
    const server = await hamur.vfs.source("#hamur/layouts", "server")
    expect(server).toContain(reads)
    expect(server).toContain(')["getPost"]')
    expect(server).toContain('{ reads: reads["team"], readHandlers: readHandlers["team"] })')
    expect(recordOf(hamur, "index").known).toEqual({ layout: "team" })
  }, 60_000)
})

describe("a param a module sets on a record", () => {
  const LOCALE = 'post: read(getPost, { id: param("locale") })'

  test("is one a read of the page, of its children, of its slots and of its layout takes", async () => {
    const { hamur } = await context(
      {
        "app/layouts/default.ts": page(LOCALE),
        "app/pages/shop.ts": page(LOCALE),
        "app/pages/shop/[id].ts": page('post: read(getPost, { id: param("id"), locale: param("locale") })'),
        "app/pages/shop/@side/index.ts": page(LOCALE),
        "app/pages/shop/@side/(.)photo/[id].ts": page(LOCALE),
        "app/pages/shop/photo/[id].ts": 'export default () => "photo";',
      },
      adds("shop", { locale: "fr" }),
    )
    expect(recordOf(hamur, "shop").reads!.post!.i as unknown).toEqual({ id: { "~p": "locale" } })
    expect(recordOf(hamur, "shop-id").reads!.post!.i as unknown).toEqual({
      id: { "~p": "id" },
      locale: { "~p": "locale" },
    })
    const { side } = recordOf(hamur, "shop").slots!
    for (const route of [side!.routes[0]!, side!.intercepts[0]!])
      expect(route.reads!.post!.i as unknown).toEqual({ id: { "~p": "locale" } })
    expect(hamur.layouts[0]!.reads!.post!.i as unknown).toEqual({ id: { "~p": "locale" } })
    for (const target of ["client", "server"] as const)
      expect(await hamur.vfs.source("#hamur/routes", target)).toMatch(/"?readParams"?: ?\{ ?"?locale"?: ?"fr" ?\}/)
  }, 60_000)

  test("goes to each record of the route table below it, a nearer one's value over it and none for a name in the path", async () => {
    const plain = 'export default () => "page"'
    const { app, hamur } = await context(
      {
        "app/pages/shop.ts": plain,
        "app/pages/shop/[id].ts": plain,
        "app/pages/shop/near.ts": plain,
        "app/pages/shop/own/[locale].ts": plain,
        "app/pages/shop/maybe/[[locale]].ts": plain,
        "app/pages/shop/@side/index.ts": plain,
        "app/pages/shop/@side/(.)photo/[id].ts": plain,
        "app/pages/shop/photo/[id].ts": plain,
        "app/pages/other.ts": plain,
      },
      `hooks: { "pages:extend": (routes) => {
        const shop = routes.find((route) => route.name === "shop");
        shop.readParams = { locale: "fr", area: "a" };
        shop.children.find((route) => route.path === "/shop/near").readParams = { locale: "de" };
      } }`,
    )
    const given: Record<string, unknown> = {}
    const visit = (records: Array<Record<string, any>>) => {
      for (const { path, intercept, readParams, children, slots } of records) {
        given[intercept ? `${intercept} ${path}` : path] ??= readParams
        visit(children)
        for (const slot of Object.values<any>(slots ?? {})) {
          for (const record of [...slot.routes, ...(slot.intercepts ?? [])])
            expect(record.readParams).toEqual({ locale: "fr", area: "a" })
        }
      }
    }
    visit(routeValues(hamur, hamur.routes, "client", app.root))
    expect(given).toEqual({
      "/": undefined,
      "/other": undefined,
      "/shop": { locale: "fr", area: "a" },
      "/shop/:id": { locale: "fr", area: "a" },
      "/shop/near": { locale: "de", area: "a" },
      "/shop/own/:locale": { area: "a" },
      "/shop/maybe/:locale?": { area: "a" },
      "/shop/photo/:id": { locale: "fr", area: "a" },
    })
  }, 60_000)

  test("is named in the message for another one, and another page has none of it", async () => {
    const slug = page('post: read(getPost, { id: param("slug") })')
    const config = adds("shop", { locale: "fr" })
    expect(await failure({ "app/pages/shop.ts": slug }, config)).toBe(
      'HAMUR_E1500 app/pages/shop.ts:5: reads.post takes param("slug"), but /shop has only "locale"',
    )
    const board = {
      "app/pages/board.ts": 'export default () => "board";',
      "app/pages/board/@side/index.ts": page(LOCALE),
    }
    expect(await failure({ "app/pages/shop.ts": 'export default () => "shop";', ...board }, config)).toBe(
      'HAMUR_E1500 app/pages/board/@side/index.ts:5: reads.post takes param("locale"), but /board has no params',
    )
    const other = { "app/pages/shop.ts": 'export default () => "shop";', "app/pages/about.ts": page(LOCALE) }
    expect(await failure(other, config)).toBe(
      'HAMUR_E1500 app/pages/about.ts:5: reads.post takes param("locale"), but /about has no params',
    )
    expect(
      await failure(
        {
          "app/layouts/default.ts": page(LOCALE),
          "app/pages/shop.ts": 'export default () => "shop";',
          "app/pages/about.ts": 'export default () => "about";',
        },
        config,
      ),
    ).toBe(
      'HAMUR_E1501 app/layouts/default.ts:5: reads.post takes param("locale"), but /about, which uses this layout, has no such param; give /about another layout',
    )
  }, 60_000)

  test("lies under the spelling of the page's own path", async () => {
    expect(await failure({ "app/pages/docs/[[locale]].ts": page(LOCALE) }, adds("docs-locale", { locale: "fr" }))).toBe(
      'HAMUR_E1500 app/pages/docs/[[locale]].ts:5: reads.post takes param("locale"), but /docs/:locale? has only "locale?"',
    )
  }, 60_000)
})

describe("what fails", () => {
  test("a param the path does not have, or in another spelling", async () => {
    expect(await failure({ "app/pages/posts/[id].ts": page('post: read(getPost, { id: param("slug") })') })).toBe(
      'HAMUR_E1500 app/pages/posts/[id].ts:5: reads.post takes param("slug"), but /posts/:id has only "id"',
    )
    expect(await failure({ "app/pages/posts/[[id]].ts": page('post: read(getPost, { id: param("id") })') })).toBe(
      'HAMUR_E1500 app/pages/posts/[[id]].ts:5: reads.post takes param("id"), but /posts/:id? has only "id?"',
    )
    expect(await failure({ "app/pages/about.ts": page('post: read(getPost, { id: param("id") })') })).toBe(
      'HAMUR_E1500 app/pages/about.ts:5: reads.post takes param("id"), but /about has no params',
    )
  }, 60_000)

  test("a param of a layout that one of its pages does not have, and not when only a run knows the layout", async () => {
    const files = {
      "app/layouts/team.ts": page('team: read(getPost, { id: param("team") })'),
      "app/pages/teams/[team].ts": 'export const meta = { layout: "team" };\nexport default () => "team";',
      "app/pages/about.ts": 'export const meta = { layout: "team" };\nexport default () => "about";',
    }
    expect(await failure(files)).toBe(
      'HAMUR_E1501 app/layouts/team.ts:5: reads.team takes param("team"), but /about, which uses this layout, has no such param; give /about another layout',
    )
    expect(
      await failure({
        "app/layouts/team.ts": files["app/layouts/team.ts"],
        "app/pages/teams/[[team]].ts": files["app/pages/teams/[team].ts"],
      }),
    ).toBe(
      'HAMUR_E1501 app/layouts/team.ts:5: reads.team takes param("team"), but /teams/:team?, which uses this layout, spells it param("team?"); give /teams/:team? another layout',
    )
    const { hamur } = await context({
      ...files,
      "app/pages/about.ts": 'export const meta = { layout: pick() };\nexport default () => "about";',
    })
    expect(hamur.layouts[0]!.reads).toHaveProperty("team")
  }, 60_000)

  test("a handler that writes, and a live one", async () => {
    expect(await failure({ "app/pages/about.ts": page("post: read(savePost)") })).toBe(
      'HAMUR_E1502 app/pages/about.ts:5: reads.post calls savePost, a POST handler; a read runs on a hover, so it needs method: "GET" in server/posts.ts',
    )
    expect(await failure({ "app/pages/about.ts": page("ticks: read(ticks)") })).toBe(
      "HAMUR_E1503 app/pages/about.ts:5: reads.ticks calls ticks, a live handler; read it in the component: useAsyncData(ticks)",
    )
  }, 60_000)

  test("a read of a handler on a page of a static site that the prerender did not write", async () => {
    const { hamur } = await context({
      "app/pages/index.ts": page("post: read(getPost)"),
      "app/pages/posts/[id].ts": page('post: read(getPost, { id: param("id") })'),
      "app/pages/lists/[id].ts": page("all: read(listPosts), stock: read(loadStock)"),
    })
    expect(() => checkStaticReads(hamur, "static", ["/", "/posts/1"])).not.toThrow()
    expect(() => checkStaticReads(hamur, "static", ["/"])).toThrow(
      "HAMUR_E1504 app/pages/posts/[id].ts:5: reads.post calls getPost, but the static preset has no server and /posts/:id is not prerendered; list it in entries, or read a function of app/ that calls your API",
    )
  }, 60_000)

  test("a read of a handler on a slot page of a static site that no prerendered path shows", async () => {
    const { hamur } = await context({
      "app/pages/board.ts": 'export default () => "board";',
      "app/pages/board/[id].ts": 'export default () => "item";',
      "app/pages/board/@side/[id].ts": page('post: read(getPost, { id: param("id") })'),
    })
    expect(() => checkStaticReads(hamur, "static", ["/board", "/board/1"])).not.toThrow()
    expect(() => checkStaticReads(hamur, "static", ["/board"])).toThrow(
      "HAMUR_E1504 app/pages/board/@side/[id].ts:5: reads.post calls getPost, but the static preset has no server and /board/:id is not prerendered",
    )
  }, 60_000)
})

test("hamur routes and .hamur/routes.json list each read with its handler, its input and when it starts", async () => {
  const { hamur } = await context({
    "app/layouts/default.ts": page("all: read(listPosts)"),
    "app/pages/posts/[id].ts": page(
      'post: read(getPost, { id: param("id"), q: [searchParam("q")] }, { lazy: true }), own: read(getOwn), stock: read(loadStock)',
    ),
    "app/pages/search.ts": page(
      'post: read(getPost, { q: searchParam("q") }), other: read(getPost)',
      "export const search = {};",
    ),
    "app/pages/account.ts": page("post: read(getPost)", "export const meta = { middleware: [] };"),
    "app/pages/checked.ts": page("post: read(getPost)", "export const meta = { validate: () => true };"),
  })
  const table = devRouteTable(hamur)
  const of = (name: string) => table.pages.find((entry) => entry.name === name)!.reads!
  const layout = { level: "layout:default", name: "all", file: "app/layouts/default.ts", handler: "posts.ts#listPosts" }
  const own = { level: "posts-id", file: "app/pages/posts/[id].ts" }
  expect(of("posts-id")).toEqual([
    { ...layout, start: "click" },
    {
      ...own,
      name: "post",
      handler: "posts.ts#getPost",
      input: { id: { "~p": "id" }, q: [{ "~s": "q" }] },
      lazy: true,
      start: "click",
    },
    {
      ...own,
      name: "own",
      handler: "posts.ts#getOwn",
      start: "page",
      reason: "getOwn has middleware the browser runs",
    },
    { ...own, name: "stock", handler: "loadStock", start: "page", reason: "loadStock is a function of app/" },
  ])
  expect(of("search").map(({ name, start, reason }) => [name, start, reason])).toEqual([
    ["all", "click", undefined],
    ["post", "page", "a search schema of the page reads the query first"],
    ["other", "click", undefined],
  ])
  expect(of("account").map(({ name, start, reason }) => [name, start, reason])).toEqual([
    ["all", "page", "route middleware of app/pages/account.ts runs first"],
    ["post", "page", "route middleware of app/pages/account.ts runs first"],
  ])
  expect(of("checked").map(({ start, reason }) => [start, reason])).toEqual([
    ["page", "meta.validate of the page runs first"],
    ["page", "meta.validate of the page runs first"],
  ])
  expect(routesManifest(table).pages.find(({ name }) => name === "posts-id")!.reads).toEqual(of("posts-id"))
  const lines = routesText(table).split("\n")
  const at = lines.findIndex((line) => line.includes("posts/[id].ts"))
  expect(lines.slice(at + 1, at + 5)).toEqual([
    "    reads.all: posts.ts#listPosts(), starts with the click",
    '    reads.post: posts.ts#getPost({ id: param("id"), q: [searchParam("q")] }), lazy, starts with the click',
    "    reads.own: posts.ts#getOwn(), starts with the page: getOwn has middleware the browser runs",
    "    reads.stock: loadStock(), starts with the page: loadStock is a function of app/",
  ])
}, 60_000)

describe("what the list of a page's reads holds", () => {
  const readsOf = (hamur: HamurContext, name: string) =>
    devRouteTable(hamur)
      .pages.find((entry) => entry.name === name)!
      .reads?.map(({ name: read, file, start, reason }) => [read, file, start, reason])

  test("the reads of the slot pages a visit may show, and of an intercepting page", async () => {
    const { hamur } = await context({
      "app/pages/board.ts": 'export default () => "board";',
      "app/pages/board/[id].ts": 'export default () => "item";',
      "app/pages/board/new.ts": 'export default () => "new";',
      "app/pages/board/@side/[id].ts": page("post: read(getPost)"),
      "app/pages/board/@side/new.ts": page("all: read(listPosts)", "export const meta = { middleware: [] };"),
      "app/pages/board/photo/[id].ts": 'export default () => "photo";',
      "app/pages/board/@modal/(.)photo/[id].ts": page("zoom: read(getPost)"),
      "app/pages/about.ts": 'export default () => "about";',
    })
    const side = "app/pages/board/@side"
    const middleware = ["page", `route middleware of ${side}/new.ts runs first`]
    expect(readsOf(hamur, "board")).toBeUndefined()
    expect(readsOf(hamur, "about")).toBeUndefined()
    expect(readsOf(hamur, "board-new")).toEqual([["all", `${side}/new.ts`, ...middleware]])
    expect(readsOf(hamur, "board-photo-id")).toEqual([
      ["zoom", "app/pages/board/@modal/(.)photo/[id].ts", "click", undefined],
    ])
    expect(readsOf(hamur, "board-id")!.toSorted()).toEqual([
      ["all", `${side}/new.ts`, ...middleware],
      ["post", `${side}/[id].ts`, "click", undefined],
    ])
  }, 60_000)

  test("the reads of every layout a page may have, when only a run can tell which", async () => {
    const { hamur } = await context({
      "app/layouts/default.ts": page("all: read(listPosts)"),
      "app/layouts/team.ts": page("post: read(getPost)"),
      "app/pages/index.ts": 'export const meta = { layout: pick() };\nexport default () => "home";',
      "app/pages/about.ts": 'export default () => "about";',
    })
    const reason = "the page may render in another layout"
    expect(readsOf(hamur, "index")).toEqual([
      ["all", "app/layouts/default.ts", "page", reason],
      ["post", "app/layouts/team.ts", "page", reason],
    ])
    expect(readsOf(hamur, "about")).toEqual([["all", "app/layouts/default.ts", "click", undefined]])
  }, 60_000)
})

describe("middleware that runs on every route", () => {
  const starts = (hamur: HamurContext) => devRouteTable(hamur).pages.map(({ reads }) => reads?.[0]?.reason)
  const first = (file: string) => `route middleware of ${file} runs first`

  test("the root _meta.ts of a layer, though no page of the app lies in its folder", async () => {
    const config = `import base from "./layers/base/hamur.config.ts"
import { defineConfig } from ${DEFINE_CONFIG}
export default defineConfig(() => ({ framework: "fake", use: [base()] }));`
    const app = await createApp(
      {
        ...SERVER,
        "layers/base/hamur.config.ts":
          "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
        "layers/base/app/pages/_meta.ts": "export const meta = { middleware: [] };",
        "app/pages/about.ts": page("post: read(getPost)"),
      },
      config,
    )
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    contexts.push(hamur)
    expect(recordOf(hamur, "about").waits).toEqual(["middleware"])
    const meta = "layers/base/app/pages/_meta.ts"
    expect(starts(hamur)).toEqual([first(meta)])
    await app.write(meta, "export const meta = { staleTime: 1 };")
    expect(await pageReadsChanged(hamur, [join(app.root, meta)])).toBe(true)
    await rescanSources(hamur)
    expect(recordOf(hamur, "about")).not.toHaveProperty("waits")
    expect(starts(hamur)).toEqual([undefined])
  }, 60_000)

  test("a module's middleware, and a plugin of the browser that names addRouteMiddleware", async () => {
    const plugin =
      'import { addRouteMiddleware } from "hamur/app";\nexport default () => { addRouteMiddleware(() => {}) };'
    const about = { "app/pages/about.ts": page("post: read(getPost)") }
    const { app, hamur } = await context({ ...about, "app/plugins/guard.ts": plugin })
    expect(recordOf(hamur, "about").waits).toEqual(["middleware"])
    expect(starts(hamur)).toEqual([first("app/plugins/guard.ts")])
    await app.write("app/plugins/guard.ts", "export default () => {};")
    expect(await pageReadsChanged(hamur, [join(app.root, "app/plugins/guard.ts")])).toBe(true)
    await rescanSources(hamur)
    expect(recordOf(hamur, "about")).not.toHaveProperty("waits")
    hamur.middleware.push({ path: join(app.root, "guard.ts") })
    await readPageReads(hamur)
    expect(recordOf(hamur, "about").waits).toEqual(["middleware"])

    const server = await context({ ...about, "app/plugins/guard.server.ts": plugin })
    expect(starts(server.hamur)).toEqual([undefined])
  }, 60_000)
})

describe("route middleware that says readsWait: false", () => {
  const own = (options = "{ readsWait: false }") =>
    `import { defineRouteMiddleware } from "hamur/app";\nexport default defineRouteMiddleware(() => {}, ${options});\n`
  const AUTH = { "app/middleware/auth.ts": own() }
  const reading = page(
    'post: read(getPost, { id: param("id") })',
    'import auth from "../../middleware/auth.ts";\nexport const meta = { middleware: [auth] };',
  )
  const reasonOf = (hamur: HamurContext) =>
    devRouteTable(hamur)
      .pages.find(({ name }) => name === "posts-id")!
      .reads!.at(-1)!.reason

  test("holds no read, and the route table still says the page has middleware", async () => {
    const { hamur } = await context({ ...AUTH, "app/pages/posts/[id].ts": reading })
    const record = recordOf(hamur, "posts-id")
    expect(record).not.toHaveProperty("waits")
    expect(record.known).toEqual({ middleware: true })
    expect(reasonOf(hamur)).toBeUndefined()
    expect(await hamur.vfs.source("#hamur/routes", "client")).toMatch(/"?known"?: ?\{ ?"?middleware"?: ?true ?\}/)
  }, 60_000)

  test("beside one that does not, hamur routes names the file of that one", async () => {
    const meta = "app/pages/posts/_meta.ts"
    const { hamur } = await context({
      ...AUTH,
      "app/pages/posts/[id].ts": reading,
      [meta]: "export const meta = { middleware: () => {} };",
    })
    expect(recordOf(hamur, "posts-id").waits).toEqual(["middleware"])
    expect(reasonOf(hamur)).toBe(`route middleware of ${meta} runs first`)
    expect(routesText(devRouteTable(hamur))).toContain(`starts with the page: route middleware of ${meta} runs first`)
  }, 60_000)

  test("of a module's file and of a plugin holds no read", async () => {
    const plugin = (options: string) =>
      `import { addRouteMiddleware, defineRouteMiddleware } from "hamur/app";
export default ({ app }) => { addRouteMiddleware(defineRouteMiddleware(() => {}${options}), { app }) };`
    const { app, hamur } = await context({
      "app/pages/posts/[id].ts": page("post: read(getPost)"),
      "app/plugins/guard.ts": plugin(", { readsWait: false }"),
      "kit/guard.ts": own(),
    })
    hamur.middleware.push({ path: join(app.root, "kit/guard.ts") })
    await readPageReads(hamur)
    expect(recordOf(hamur, "posts-id")).not.toHaveProperty("waits")
    expect(await hamur.vfs.source("#hamur/middleware", "client")).toContain("readsWait: false, load:")

    await app.write("kit/guard.ts", "export default () => {};")
    expect(await pageReadsChanged(hamur, [join(app.root, "kit/guard.ts")])).toBe(true)
    await readPageReads(hamur)
    expect(reasonOf(hamur)).toBe("route middleware of kit/guard.ts runs first")
    expect(await hamur.vfs.source("#hamur/middleware", "client")).not.toContain("readsWait")

    await app.write("kit/guard.ts", own())
    await app.write("app/plugins/guard.ts", plugin(""))
    expect(await pageReadsChanged(hamur, [join(app.root, "app/plugins/guard.ts")])).toBe(true)
    await readPageReads(hamur)
    expect(reasonOf(hamur)).toBe("route middleware of app/plugins/guard.ts runs first")
  }, 60_000)

  test("in hamur dev, an edit of a file the build followed asks for a new scan where it changes the answer", async () => {
    const { app, hamur } = await context({
      "app/middleware/login.ts": own(),
      "app/middleware/auth.ts": 'export { default } from "./login.ts";\n',
      "app/pages/posts/[id].ts": reading,
    })
    const login = join(app.root, "app/middleware/login.ts")
    await app.write("app/middleware/login.ts", own().replace("{}", "{ void 0 }"))
    expect(await pageReadsChanged(hamur, [login])).toBe(false)
    await app.write("app/middleware/login.ts", own("{ readsWait: true }"))
    expect(await pageReadsChanged(hamur, [login])).toBe(true)
    await rescanSources(hamur)
    expect(recordOf(hamur, "posts-id").waits).toEqual(["middleware"])
    await app.write("app/middleware/login.ts", own())
    expect(await pageReadsChanged(hamur, [login])).toBe(true)
    await rescanSources(hamur)
    expect(recordOf(hamur, "posts-id")).not.toHaveProperty("waits")
  }, 60_000)

  test("may still choose a layout, so the reads of any layout count for the page", async () => {
    const { hamur } = await context({
      ...AUTH,
      "app/layouts/default.ts": 'export default () => "default";',
      "app/layouts/team.ts": page("all: read(listPosts)"),
      "app/pages/plain.ts": 'export default () => "plain";',
      "app/pages/posts/[id].ts":
        'import auth from "../../middleware/auth.ts";\nexport const meta = { middleware: auth };\nexport default () => "post";',
    })
    expect(recordOf(hamur, "posts-id")).not.toHaveProperty("waits")
    expect(layoutReadsOf(hamur, [recordOf(hamur, "posts-id")])).toBe(true)
    expect(layoutReadsOf(hamur, [recordOf(hamur, "plain")])).toBe(false)
  }, 60_000)

  test("must say so with a literal", async () => {
    const files = { "app/pages/posts/[id].ts": reading }
    for (const options of ["{ readsWait: wait }", "{ ...options }", "options"])
      expect(await failure({ ...files, "app/middleware/auth.ts": own(options) })).toContain(
        "HAMUR_E1505 readsWait in app/middleware/auth.ts must be the literal true or false",
      )
  }, 60_000)
})

describe("hamur dev", () => {
  test("an edit that changes the reads of a page, or what they wait for, asks for a new scan", async () => {
    const file = "app/pages/posts/[id].ts"
    const first = page('post: read(getPost, { id: param("id") })')
    const { app, hamur } = await context({ [file]: first, "app/pages/about.ts": 'export default () => "about";' })
    const changed = async (source: string, name = file) => {
      await app.write(name, source)
      return pageReadsChanged(hamur, [join(app.root, name)])
    }
    expect(await changed(first.replace('"page"', '"post"'))).toBe(false)
    expect(await changed(`// a line above\n${first}`)).toBe(false)
    expect(await changed(first.replace("export const reads", "export const search = {};\nexport const reads"))).toBe(
      true,
    )
    expect(await changed(first.replace("read(getPost, {", "read(getPost, { draft: true,"))).toBe(true)
    expect(await changed(first.replace("export const reads", "export let reads"))).toBe(true)
    expect(await changed(page("post: read(getPost)"), "app/pages/about.ts")).toBe(true)
    expect(await pageReadsChanged(hamur, [join(app.root, "server/posts.ts")])).toBe(false)
  }, 60_000)

  test("a new scan follows an edit of the handler, and takes the reads away with the export", async () => {
    const file = "app/pages/posts/[id].ts"
    const { app, hamur } = await context({ [file]: page("post: read(getPost)") })
    const before = resolvedReads(hamur)
    await app.write("server/posts.ts", POSTS.replace(GET_POST, `${GET_POST} prerender: true,`))
    await rescanSources(hamur)
    expect(resolvedReads(hamur)).not.toBe(before)
    expect(recordOf(hamur, "posts-id").reads!.post).toMatchObject({ prerender: true })

    await app.write("server/posts.ts", POSTS.replace(GET_POST, "getPost = defineHandler({"))
    const failed = await rescanSources(hamur).then(
      () => undefined,
      (error: Error) => error.message,
    )
    expect(failed).toContain("HAMUR_E1502")
    expect(await pageReadsChanged(hamur, [join(app.root, file)])).toBe(true)

    await app.write("server/posts.ts", POSTS)
    await app.write(file, 'export default () => "post";')
    await rescanSources(hamur)
    expect(recordOf(hamur, "posts-id")).not.toHaveProperty("reads")
    expect(resolvedReads(hamur)).toBe("[]")
  }, 60_000)
})
