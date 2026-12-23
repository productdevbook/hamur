import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import type { RenderContext } from "../../adapter/types.ts"
import { asyncDataKey, type HandlerReference } from "../../app/async-data.ts"
import { createError } from "../../app/error.ts"
import type { LoaderModule } from "../../app/loader.ts"
import { setPageLayout } from "../../app/page-layout.ts"
import type { ReadContext } from "../../app/read.ts"
import { redirect, rewrite } from "../../app/redirect.ts"
import type { LayoutLoader, LazyRoute } from "../../app/routes.ts"
import { defineMiddleware, type Handler } from "../../app/server-function.ts"
import { useSiteConfig } from "../../server/config.ts"
import {
  defineCachedFunction,
  keepUnstored,
  markPlatformKept,
  noStore,
  notePrerenderCheck,
} from "../../server/cache.ts"
import { useEvent, type RequestStore } from "../../server/context.ts"
import { getCookie, setCookie } from "../../server/cookie.ts"
import type { HamurEvent } from "../../server/event.ts"
import { $fetch } from "../../server/fetch.ts"
import { eventHandler } from "../../server/handler.ts"
import { useSession } from "../../server/session.ts"
import { std } from "../../server/std.ts"
import { memoryDriver } from "../../server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../server/storage/index.ts"
import { setTenantResolver } from "../../server/tenant-source.ts"
import { setHeader } from "../../server/utils.ts"
import type { ReadRecord } from "../../shared/page-reads.ts"
import {
  collectChecks,
  collectShell,
  collectStaticReads,
  createSharedData,
  markFullPayload,
  markPrerender,
  markSharedData,
} from "../../shared/prerender.ts"
import { parse } from "../../shared/serialize.ts"
import { CDN_CACHE_HEADERS } from "../../shared/shells.ts"
import { siteBase } from "../../shared/site.ts"
import { defineHandler, nameServerFunction } from "../function.ts"
import { createAppHandler, type AppHandlerOptions } from "../handler.ts"
import type { ReadRun } from "./reads.ts"

type Fn = Handler<any, any>
/** A read as the tables hold it: the handler, its input and `lazy`. */
type Declared = Record<string, { fn: Fn; i?: unknown; lazy?: true }>

const p = (name: string) => ({ "~p": name })
const s = (name: string) => ({ "~s": name })
const HTML = { accept: "text/html" }

let ids = 0
/** A `GET` handler with an id, as the build names one. */
function named(fn: unknown): Fn {
  const id = `read-${++ids}`
  nameServerFunction(fn, { id, label: `posts.ts#${id}`, url: `/_hamur/fn/${id}` })
  return fn as Fn
}
const get = (handler: (input: any, ctx: any) => unknown) => named(defineHandler({ method: "GET", handler } as never))

function tables(declared: Declared) {
  const entries = Object.entries(declared)
  return {
    reads: Object.fromEntries(
      entries.map(([name, { fn, i, lazy }]): [string, ReadRecord] => [
        name,
        { h: fn.id, ...(i === undefined ? {} : { i }), ...(lazy ? { lazy } : {}) },
      ]),
    ),
    readHandlers: Object.fromEntries(entries.map(([name, { fn }]) => [name, async () => fn])),
  }
}

const page = (name: string, path: string, declared?: Declared, more: Partial<LazyRoute> = {}): LazyRoute => ({
  name,
  path,
  file: `/srv/app/pages/${name}.ts`,
  children: [],
  component: async () => ({ default: name }),
  ...(declared ? tables(declared) : {}),
  ...more,
})
const layout = (name: string, declared: Declared): LayoutLoader =>
  Object.assign(async () => ({ default: name }), tables(declared))

function app(routes: LazyRoute[], more: Partial<AppHandlerOptions> = {}) {
  const rendered: RenderContext[] = []
  const handler = createAppHandler({
    routes,
    adapter: {
      render: async (ctx: RenderContext) => {
        rendered.push(ctx)
        return { body: `<main>${ctx.tree.components.map(({ id }) => id).join(" ")}</main>` }
      },
    } as never,
    rootId: "r",
    errorPage: "error",
    manifest: { entry: "/_hamur/e.js", css: [], routes: {} },
    server: { logLevel: "silent" },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    ...more,
  })
  const errors: unknown[] = []
  handler.hooks.hook("error", (error) => void errors.push(error))
  const ask = (path: string, headers: Record<string, string> = {}, origin = "http://localhost") =>
    handler.fetch(new Request(new URL(path, origin), { headers: { ...HTML, ...headers }, redirect: "manual" }))
  return { handler, ask, rendered, errors, values: () => rendered.at(-1)!.payload.reads as Record<string, any> }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

describe("the values", () => {
  test("payload.reads holds them by read name under the route, and a page and its layout keep one name apart", async () => {
    const post = get(({ id }) => ({ post: id }))
    const { ask, values, rendered } = app(
      [
        page("posts", "/posts", undefined, {
          children: [page("posts-id", "/posts/:id", { post: { fn: post, i: { id: p("id"), size: 2 } } })],
        }),
      ],
      { layouts: { default: layout("default", { post: { fn: post, i: { id: "layout" } } }) } },
    )
    expect((await ask("/posts/7")).status).toBe(200)
    expect(values()).toEqual({ "layout:default": { post: { post: "layout" } }, "posts-id": { post: { post: "7" } } })
    expect(rendered).toHaveLength(1)
    expect(rendered[0]!.tree.components.map(({ id, reads }) => [id, Object.keys(reads ?? {})])).toEqual([
      ["layout:default", ["post"]],
      ["posts", []],
      ["posts-id", ["post"]],
    ])
  })

  test("a page without reads has no data and no reads in its tree", async () => {
    const { ask, rendered } = app([page("x", "/x")])
    await ask("/x")
    expect(rendered[0]!.payload).not.toHaveProperty("reads")
    expect(rendered[0]!.tree.components).toEqual([{ id: "x", component: "x" }])
  })

  test("equal reads of the layout, the page and a slot are one run, and start before any of them ends", async () => {
    let runs = 0
    const started: string[] = []
    const me = get(async () => {
      runs++
      started.push("me")
      await wait(20)
      started.push("me done")
      return "ada"
    })
    const other = get(() => (started.push("other"), "o"))
    const { ask, values } = app(
      [
        page(
          "x",
          "/x",
          { user: { fn: me }, other: { fn: other } },
          {
            slots: { side: { routes: [page("x@side", "/x", { who: { fn: me } })] } },
          },
        ),
      ],
      { layouts: { default: layout("default", { user: { fn: me } }) } },
    )
    await ask("/x")
    expect(runs).toBe(1)
    expect(started).toEqual(["me", "other", "me done"])
    expect(values()).toEqual({
      "layout:default": { user: "ada" },
      x: { user: "ada", other: "o" },
      "x@side": { who: "ada" },
    })
  })

  test("a failure that two equal reads share is one run too", async () => {
    let runs = 0
    const broken = get(() => {
      runs++
      throw createError({ status: 503 })
    })
    const { ask } = app([page("x", "/x", { a: { fn: broken } })], {
      layouts: { default: layout("default", { b: { fn: broken } }) },
    })
    expect((await ask("/x")).status).toBe(503)
    expect(runs).toBe(1)
  })

  test("a lazy read does not hold the page: its value is a promise", async () => {
    let renderedBefore: number | undefined
    const late = get(async () => {
      await wait(50)
      renderedBefore = rendered.length
      return "later"
    })
    const { ask, values, rendered } = app([page("x", "/x", { late: { fn: late, lazy: true } })])
    expect(await (await ask("/x")).text()).toContain("later")
    expect(values().x.late).toBeInstanceOf(Promise)
    expect(renderedBefore).toBe(1)
  })

  const beside = (loaded: unknown, more: object = {}): Partial<LazyRoute> => {
    const mod = { load: () => loaded, ...more } as LoaderModule
    return { loader: async () => mod, sharedLoader: async () => mod }
  }

  test("a load file beside the reads of a page, a layout or a slot keeps its data apart from them", async () => {
    const own = (name: string): Declared => ({ post: { fn: get(() => `read of ${name}`) } })
    for (const loaded of [{ user: "ada", post: "loaded" }, ["a"], "text"]) {
      const { ask, values, rendered } = app([
        page("x", "/x", own("x"), {
          ...beside(loaded),
          slots: { side: { routes: [page("x@side", "/x", own("side"), beside(loaded))] } },
        }),
      ])
      await ask("/x")
      expect(rendered[0]!.payload.data).toEqual({ x: loaded, "x@side": loaded })
      expect(values()).toEqual({ x: { post: "read of x" }, "x@side": { post: "read of side" } })
    }
  })

  test("the document holds the reads of a page whose load data it leaves out", async () => {
    const declared = { post: { fn: get(() => "read") } }
    for (const [serialization, loaded] of [
      ["never", { n: 1 }],
      ["auto", { s: "y".repeat(9000) }],
    ] as const) {
      const { ask } = app([page("x", "/x", declared, beside(loaded, { serialization }))])
      const html = await (await ask("/x")).text()
      const payload = parse(/id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)![1]!)
      expect(payload).toMatchObject({ data: {}, omitted: ["x"], reads: { x: { post: "read" } } })
    }
  })

  test("a deferred value of the load and a lazy read of one name each reach the document", async () => {
    const late = get(async () => {
      await wait(5)
      return "of the read"
    })
    const { ask } = app([
      page("x", "/x", { late: { fn: late, lazy: true } }, beside({ late: wait(5).then(() => "of the load") })),
    ])
    const html = await (await ask("/x")).text()
    expect(html).toContain("of the read")
    expect(html).toContain("of the load")
  })

  test("with ssr: false no read runs on the document, and the page's module is not loaded", async () => {
    let runs = 0
    const { ask } = app(
      [
        page(
          "x",
          "/x",
          { post: { fn: get(() => ++runs) } },
          {
            shellMeta: {},
            component: async () => {
              throw new Error("window is not defined")
            },
          },
        ),
      ],
      {
        routeRules: { "/x": { ssr: false } },
        layouts: { default: layout("default", { n: { fn: get(() => ++runs) } }) },
      },
    )
    expect((await ask("/x")).status).toBe(200)
    expect(runs).toBe(0)
  })

  test("with ssr: false the whole payload the prerender asks for holds the reads", async () => {
    const { handler } = app([page("x", "/x", { post: { fn: get(() => "post") } })], {
      routeRules: { "/x": { ssr: false } },
      layouts: { default: layout("default", { n: { fn: get(() => 1) } }) },
    })
    const document = async (request: Request) => {
      const html = await (await handler.fetch(request)).text()
      return parse(/id="__hamur_payload">([\s\S]*?)<\/script>/.exec(html)![1]!) as { reads?: unknown }
    }
    const request = () => new Request("http://localhost/x", { headers: HTML })
    expect(await document(request())).not.toHaveProperty("reads")
    expect((await document(markFullPayload(markPrerender(request())))).reads).toEqual({
      "layout:default": { n: 1 },
      x: { post: "post" },
    })
  })

  test("a page with reads and no load data carries the time they were asked for", async () => {
    const { ask, rendered } = app([page("x", "/x", { post: { fn: get(() => "post") } })])
    const before = Date.now()
    await ask("/x")
    expect(rendered[0]!.payload.loadedAt).toBeGreaterThanOrEqual(before)
  })
})

describe("which answer decides", () => {
  test("the layout before the page, the outer page before the inner, then the order of the declaration", async () => {
    const to = (path: string, ms = 0) =>
      get(async () => {
        await wait(ms)
        throw redirect(path, 301)
      })
    const ok = get(() => "ok")
    const routes = (outer: Declared) => [
      page("outer", "/a", outer, { children: [page("inner", "/a/b", { z: { fn: to("/inner") } })] }),
    ]
    const location = async (outer: Declared, own: Declared) =>
      (await app(routes(outer), { layouts: { default: layout("default", own) } }).ask("/a/b")).headers.get("location")
    expect(await location({ a: { fn: to("/outer") } }, { l: { fn: to("/layout", 20) } })).toBe("/layout")
    expect(await location({ a: { fn: ok }, b: { fn: to("/b", 20) }, c: { fn: to("/c") } }, { l: { fn: ok } })).toBe(
      "/b",
    )
    expect(await location({ a: { fn: ok } }, { l: { fn: ok } })).toBe("/inner")
  })

  test("every holding read ends before a redirect is answered, which carries the cookies they set", async () => {
    const away = get(() => {
      throw redirect("/login")
    })
    const slow = get(async (_input, { event }) => {
      await wait(20)
      setCookie(event, "seen", "1")
    })
    const response = await app([page("x", "/x", { a: { fn: away }, b: { fn: slow } })]).ask("/x")
    expect(response.status).toBe(302)
    expect(response.headers.get("set-cookie")).toContain("seen=1")
  })

  test("so do the reads of a slot, when the load of a page without reads redirects", async () => {
    const slow = get(async (_input, { event }) => {
      await wait(20)
      setCookie(event, "seen", "1")
    })
    const mod = {
      load: () => {
        throw redirect("/login")
      },
    }
    const side = page("x@side", "/x", { a: { fn: slow } })
    const response = await app([
      page("x", "/x", undefined, { loader: async () => mod, slots: { side: { routes: [side] } } }),
    ]).ask("/x")
    expect(response.status).toBe(302)
    expect(response.headers.get("set-cookie")).toContain("seen=1")
  })

  test("also when another slot refuses the query first", async () => {
    const slow = get(async (_input, { event }) => {
      await wait(20)
      setCookie(event, "seen", "1")
    })
    const load = () => {
      throw redirect("/login")
    }
    const search = std.object({ q: std.number() })
    const slots = {
      first: {
        routes: [
          page("x@first", "/x", { b: { fn: get(() => 1) } }, { component: async () => ({ default: "f", search }) }),
        ],
      },
      second: { routes: [page("x@second", "/x", { a: { fn: slow } })] },
    }
    const response = await app([page("x", "/x", undefined, { loader: async () => ({ load }), slots })]).ask("/x?q=bad")
    expect(response.status).toBe(302)
    expect(response.headers.get("set-cookie")).toContain("seen=1")
  })

  test("an error of a page shows its boundary below the layout, that of a layout the app error page", async () => {
    const down = get(() => {
      throw createError({ status: 503 })
    })
    const guarded = page("x", "/x", { a: { fn: down } }, { error: async () => ({ default: "boundary" }) })
    const own = app([guarded], { layouts: { default: layout("default", { l: { fn: get(() => 1) } }) } })
    expect((await own.ask("/x")).status).toBe(503)
    expect(own.rendered[0]!.tree.components.map(({ id }) => id)).toEqual(["layout:default", "x:error"])
    expect(own.values()).toEqual({ "layout:default": { l: 1 } })
    const above = app([guarded], { layouts: { default: layout("default", { l: { fn: down } }) } })
    expect((await above.ask("/x")).status).toBe(503)
    expect(above.rendered.flatMap(({ tree }) => tree.components.map(({ id }) => id))).not.toContain("x:error")
  })

  test.each<[fatal: boolean, shown: string]>([
    [true, "error"],
    [false, "x:error"],
  ])("a createError with fatal: %p of a page with a boundary shows %s", async (fatal, shown) => {
    const down = get(() => {
      throw createError({ status: 500, message: "down", fatal })
    })
    const { ask, rendered } = app([
      page("x", "/x", { a: { fn: down } }, { error: async () => ({ default: "boundary" }) }),
    ])
    expect((await ask("/x")).status).toBe(500)
    expect(rendered.map(({ tree }) => tree.components.map(({ id }) => id))).toEqual([[shown]])
  })

  test("an error in a slot with a boundary stays there, and the page answers 200", async () => {
    const down = get(() => {
      throw createError({ status: 503 })
    })
    const side = page("x@side", "/x", { a: { fn: down } }, { error: async () => ({ default: "boundary" }) })
    const { ask, values, rendered } = app([
      page("x", "/x", { b: { fn: get(() => "b") } }, { slots: { side: { routes: [side] } } }),
    ])
    expect((await ask("/x")).status).toBe(200)
    expect(values()).toEqual({ x: { b: "b" } })
    expect(rendered[0]!.tree.components[0]!.outlets!.side!.components.map(({ id }) => id)).toEqual(["x@side:error"])
  })

  test("a layout picked at run time whose param the page does not have fails naming both; a URL no page matches stays a 404", async () => {
    const team = layout("team", { team: { fn: get(({ team }) => team), i: { team: p("team") } } })
    const pick = {
      name: "pick",
      load: async () => ({ default: (_to: never, _from: never, ctx: never) => setPageLayout("team", ctx) }),
    }
    const { ask, errors, values } = app([page("about", "/about"), page("teams", "/teams/:team")], {
      layouts: { team },
      middleware: [pick] as never,
    })
    expect((await ask("/teams/blue")).status).toBe(200)
    expect(values()["layout:team"]).toEqual({ team: "blue" })
    expect((await ask("/about")).status).toBe(500)
    expect(String(errors.at(-1))).toContain(
      'HAMUR_E3084 layout "team" takes param("team"), but /about has no such param',
    )
    const lost = app([page("teams", "/teams/:team")], { layouts: { default: team } })
    expect((await lost.ask("/nowhere")).status).toBe(404)
  })
})

describe("the readParams of a record", () => {
  const readParams = { locale: "fr" }
  const given = get((input) => input)
  const post = { post: { fn: given, i: { id: p("id"), locale: p("locale") } } }

  test("are what param() of the page, its layout and its slot gives, and nothing else of the page has them", async () => {
    const mod = { load: ({ params }) => Object.keys(params) } as LoaderModule
    const { ask, values, rendered } = app(
      [
        page("shop", "/shop", undefined, {
          children: [
            page("shop-id", "/shop/:id", post, {
              loader: async () => mod,
              sharedLoader: async () => mod,
              readParams,
              slots: { side: { routes: [page("shop-id@side", "/shop/:id", post, { readParams })] } },
            }),
          ],
        }),
      ],
      { layouts: { default: layout("default", { menu: { fn: given, i: { locale: p("locale") } } }) } },
    )
    expect((await ask("/shop/7")).status).toBe(200)
    const read = { post: { id: "7", locale: "fr" } }
    expect(values()).toEqual({ "layout:default": { menu: readParams }, "shop-id": read, "shop-id@side": read })
    expect(rendered[0]!.route.params).toEqual({ id: "7" })
    expect(rendered[0]!.payload.data).toEqual({ "shop-id": ["id"] })
  })

  test("of the path a URL no page matches starts with are what its layout reads with, so the root not-found component shows", async () => {
    const notFound = Object.assign(async () => ({ default: "lost" }), { readParams: { "/fr": readParams } })
    const { ask, values, rendered } = app([page("about", "/about")], {
      notFound,
      layouts: { default: layout("default", { menu: { fn: given, i: { locale: p("locale") } } }) },
    })
    const shown = () => rendered.at(-1)!.tree.components.map(({ id }) => id)
    expect((await ask("/fr/nope")).status).toBe(404)
    expect(shown()).toEqual(["layout:default", ":not-found"])
    expect(values()).toEqual({ "layout:default": { menu: readParams } })
    expect((await ask("/nope")).status).toBe(404)
    expect(shown()).not.toContain(":not-found")
  })

  test("lie under a param of the page's own path", async () => {
    const { ask, values } = app([
      page("guide", "/guide/:locale", { post: { fn: given, i: { id: p("locale") } } }, { readParams }),
    ])
    await ask("/guide/ar")
    expect(values()).toEqual({ guide: { post: { id: "ar" } } })
  })
})

describe("a read is a call of its handler", () => {
  test("the input schema gets the values of the URL: a key given twice is a list, which it refuses with a 400", async () => {
    let ran: unknown[] = []
    const list = named(
      defineHandler({
        method: "GET",
        input: std.object({ page: std.optional(std.string()) }),
        handler: (input) => (ran.push(input), "list"),
      }),
    )
    const { ask } = app([page("x", "/x", { list: { fn: list, i: { page: s("page") } } })])
    expect((await ask("/x?page=2")).status).toBe(200)
    expect((await ask("/x")).status).toBe(200)
    expect(ran).toEqual([{ page: "2" }, {}])
    ran = []
    expect((await ask("/x?page=2&page=3")).status).toBe(400)
    expect(ran).toEqual([])
  })

  test("a param is the value the schemas of the page gave", async () => {
    const { ask, values } = app([
      page(
        "x",
        "/x/:id",
        { post: { fn: get(({ id }) => ({ id })), i: { id: p("id") } } },
        {
          component: async () => ({
            default: "x",
            meta: {
              params: {
                id: { "~standard": { version: 1, vendor: "test", validate: (id: string) => ({ value: Number(id) }) } },
              },
            } as never,
          }),
        },
      ),
    ])
    await ask("/x/7")
    expect(values().x).toEqual({ post: { id: 7 } })
  })

  const signedIn = defineMiddleware({
    server: async ({ event, next }: any) => {
      const user = getCookie(event, "user")
      if (!user) throw createError({ status: 401 })
      return next({ context: { user } })
    },
  })
  const mine = (ran: string[]) =>
    named(
      defineHandler({
        method: "GET",
        middleware: [signedIn],
        handler: (_input: unknown, { context }: any) => (ran.push(context.user), `secret of ${context.user}`),
      } as never),
    )

  test("the middleware of the handler refuses the page, and each visitor gets their own value", async () => {
    const ran: string[] = []
    const { ask, values, rendered } = app([page("x", "/x", { mine: { fn: mine(ran) } })])
    expect((await ask("/x")).status).toBe(401)
    expect(ran).toEqual([])
    expect(rendered.flatMap(({ payload }) => Object.keys((payload.reads as object | undefined) ?? {}))).toEqual([])
    for (const user of ["ada", "eve"]) {
      expect((await ask("/x", { cookie: `user=${user}` })).status).toBe(200)
      expect(values().x).toEqual({ mine: `secret of ${user}` })
    }
    expect(ran).toEqual(["ada", "eve"])
  })

  test("a refused lazy read gives no value: the page's promise rejects with the masked error", async () => {
    const ran: string[] = []
    const { ask } = app([page("x", "/x", { mine: { fn: mine(ran), lazy: true } })])
    const response = await ask("/x")
    expect(response.status).toBe(200)
    expect(await response.text()).not.toContain("secret of")
    expect(ran).toEqual([])
  })

  test("a lazy read rejects with the fatal flag its handler set", async () => {
    const failing = (fatal: boolean) => ({
      lazy: true as const,
      fn: get(() => {
        throw createError({ status: 500, message: "down", fatal })
      }),
    })
    const { ask, values } = app([page("x", "/x", { hard: failing(true), soft: failing(false) })])
    const response = await ask("/x")
    expect(response.status).toBe(200)
    await response.text()
    const reasonOf = (value: Promise<unknown>) => value.catch((error: unknown) => error)
    expect(await reasonOf(values().x.hard)).toMatchObject({ message: "down", fatal: true })
    expect(await reasonOf(values().x.soft)).toMatchObject({ message: "down", fatal: false })
  })

  test("route middleware runs before any read: its redirect answers and nothing is read", async () => {
    let runs = 0
    const guard = {
      name: "guard",
      load: async () => ({ default: () => redirect("/login") }),
    }
    const { ask } = app([page("x", "/x", { post: { fn: get(() => ++runs) } })], { middleware: [guard] as never })
    expect((await ask("/x")).headers.get("location")).toBe("/login")
    expect(runs).toBe(0)
  })
})

describe("a component that calls the handler of a read", () => {
  test("takes its value: one run, and one copy in the document", async () => {
    let runs = 0
    const post = get(({ id }) => (runs++, { title: `Post ${id}` }))
    const input = { id: "7" }
    const key = asyncDataKey(post as HandlerReference, input)
    const { ask } = app([page("x", "/x/:id", { post: { fn: post, i: { id: p("id") } } })], {
      adapter: {
        render: async ({ app }: RenderContext) => {
          app.asyncData.fetch(key, () => post(input, { event: app.event }))
          await app.asyncData.settled()
          return { body: "" }
        },
      } as never,
    })
    const html = await (await ask("/x/7")).text()
    expect(runs).toBe(1)
    expect(html.split("Post 7")).toHaveLength(2)
    const { data, reads } = parse(/id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)![1]!) as {
      data: { $async: Record<string, { data: unknown }> }
      reads: { x: { post: unknown } }
    }
    expect(reads.x.post).toEqual({ title: "Post 7" })
    expect(data.$async[key]!.data).toBe(reads.x.post)
  })
})

describe("a read of a function of app/", () => {
  type OfApp = Record<string, { fn: (input: any, context: ReadContext) => unknown; i?: unknown; lazy?: true }>
  const declares = (declared: OfApp) => ({
    reads: Object.fromEntries(
      Object.entries(declared).map(([name, { i, lazy }]): [string, ReadRecord] => [
        name,
        { code: true, ...(i === undefined ? {} : { i }), ...(lazy ? { lazy } : {}) } as ReadRecord,
      ]),
    ),
    component: async () => ({ default: "x", reads: declared as never }),
  })
  const ofApp = (name: string, path: string, declared: OfApp, more: Partial<LazyRoute> = {}) =>
    page(name, path, undefined, { ...declares(declared), ...more })

  test("runs with its input, the signal of the request and the public config, for a page and for its layout", async () => {
    const contexts: ReadContext[] = []
    const load = (input: { id: string }, context: ReadContext) => {
      contexts.push(context)
      return `loaded ${input.id}`
    }
    const { component, reads } = declares({ own: { fn: load, i: { id: "layout" } } })
    const { handler, values } = app([ofApp("x", "/x/:id", { post: { fn: load, i: { id: p("id") } } })], {
      layouts: { default: Object.assign(component, { reads }) as LayoutLoader },
    })
    const visit = new AbortController()
    const request = new Request("http://localhost/x/7", { headers: HTML, signal: visit.signal })
    expect((await handler.fetch(request)).status).toBe(200)
    expect(values()).toEqual({ "layout:default": { own: "loaded layout" }, x: { post: "loaded 7" } })
    for (const { signal, runtimeConfig } of contexts) {
      expect(signal.aborted).toBe(false)
      expect(Object.keys(runtimeConfig).toSorted()).toEqual(["app", "public"])
    }
    visit.abort()
    expect(contexts.map(({ signal }) => signal.aborted)).toEqual([true, true])
  })

  test("runs beside the reads of handlers, and a lazy one does not hold the page", async () => {
    const mixed = tables({ post: { fn: get(() => "of the handler") } })
    const own = declares({ late: { fn: async () => (await wait(5), "late"), lazy: true }, now: { fn: () => "now" } })
    const { ask, values } = app([
      page("x", "/x", undefined, { ...mixed, ...own, reads: { ...mixed.reads, ...own.reads } }),
    ])
    const html = await (await ask("/x")).text()
    expect(values().x).toMatchObject({ post: "of the handler", now: "now" })
    expect(values().x.late).toBeInstanceOf(Promise)
    expect(html).toContain("late")
  })

  test("what it throws answers the page: an error with its status, a redirect with its target", async () => {
    const failing = (error: () => unknown) => ({
      x: {
        fn: () => {
          throw error()
        },
      },
    })
    const { ask } = app([
      ofApp(
        "lost",
        "/lost",
        failing(() => createError({ status: 404 })),
      ),
      ofApp(
        "moved",
        "/moved",
        failing(() => redirect("/login")),
      ),
    ])
    expect((await ask("/lost")).status).toBe(404)
    const moved = await ask("/moved")
    expect([moved.status, moved.headers.get("location")]).toEqual([302, "/login"])
  })

  test("devReads hears it with its input and time, beside a handler whose value the request already had", async () => {
    const post = get(() => "post")
    const heard: ReadRun[] = []
    const mixed = tables({ post: { fn: post } })
    const own = declares({ stock: { fn: ({ id }) => id, i: { id: p("id") } }, bare: { fn: () => "bare" } })
    const { ask } = app(
      [page("x", "/x/:id", undefined, { ...mixed, ...own, reads: { ...mixed.reads, ...own.reads } })],
      {
        devReads: (run) => void heard.push(run),
        layouts: { default: layout("default", { post: { fn: post } }) },
      },
    )
    expect((await ask("/x/7")).status).toBe(200)
    const ms = expect.any(Number)
    expect(heard.toSorted((a, b) => `${a.level} ${a.name}`.localeCompare(`${b.level} ${b.name}`))).toEqual([
      { level: "layout:default", name: "post", cache: "miss", ms },
      { level: "x", name: "bare", cache: "miss", ms },
      { level: "x", name: "post", cache: "hit", ms },
      { level: "x", name: "stock", input: { id: "7" }, cache: "miss", ms },
    ])
  })

  test("is static at the build", async () => {
    const { handler } = app([ofApp("x", "/x", { post: { fn: () => "built" } })], {
      routeRules: { "/x": { ensureStatic: true } },
    } as Partial<AppHandlerOptions>)
    const asked = markPrerender(new Request("http://localhost/x", { headers: HTML }))
    const list = collectStaticReads(asked)
    const response = await handler.fetch(asked)
    expect(await response.text()).toContain("built")
    expect([response.status, list]).toEqual([200, []])
  })

  const away = {
    returned: () => rewrite("/login", { status: 401 }),
    thrown: () => {
      throw rewrite("/login", { status: 401 })
    },
  }
  test.each(["returned", "thrown"] as const)("a rewrite it %s shows its target at the URL asked for", async (how) => {
    const { ask, rendered, errors } = app([ofApp("x", "/x", { go: { fn: away[how] } }), page("login", "/login")])
    const response = await ask("/x")
    expect([response.status, response.headers.get("location")]).toEqual([401, null])
    const payload = parse(/id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(await response.text())![1]!)
    expect(payload).toMatchObject({ rewrite: "/login" })
    expect(rendered.map(({ route }) => route.name)).toEqual(["login"])
    expect(errors).toEqual([])
  })

  test("its rewrite comes after a redirect and an error of the level above", async () => {
    const below = (outer: () => unknown) =>
      app([
        ofApp(
          "outer",
          "/a",
          { go: { fn: outer } },
          { children: [ofApp("inner", "/a/b", { go: { fn: away.thrown } })] },
        ),
        page("login", "/login"),
      ])
    const moved = below(() => redirect("/moved"))
    const redirected = await moved.ask("/a/b")
    expect([redirected.status, redirected.headers.get("location")]).toEqual([302, "/moved"])
    const down = below(() => {
      throw createError({ status: 503 })
    })
    expect((await down.ask("/a/b")).status).toBe(503)
    for (const { rendered } of [moved, down]) expect(rendered.map(({ route }) => route.name)).not.toContain("login")
    const open = below(() => "open")
    expect((await open.ask("/a/b")).status).toBe(401)
    expect(open.rendered.map(({ route }) => route.name)).toEqual(["login"])
  })
})

describe("under a cache rule", () => {
  beforeEach(() => mountStorage("cache", memoryDriver()))
  afterEach(async () => {
    setTenantResolver(undefined)
    await unmountStorage("cache")
  })

  test("a read of the kept page does not see the cookie of the visitor who filled it", async () => {
    const who = get((_input, { event }) => `user ${getCookie(event, "user") ?? "nobody"}`)
    const { ask } = app([page("x", "/x", { who: { fn: who } })], { routeRules: { "/x": { cache: { maxAge: 60 } } } })
    for (const user of ["ada", "eve"]) {
      const html = await (await ask("/x", { cookie: `user=${user}` })).text()
      expect(html).toContain("user nobody")
      expect(html).not.toContain(user)
    }
  })

  test("with each caching rule a lazy read settles before the headers are read, so its private or no-store keeps the page out of the cache", async () => {
    const says: Array<(event: HamurEvent) => void> = [
      (event) => setHeader(event, "cache-control", "private"),
      (event) => noStore(event),
      () => {},
    ]
    const shown = []
    for (const rule of [{ cache: { maxAge: 60 } }, { swr: 60 }, { isr: 60 }])
      for (const [at, say] of says.entries()) {
        let runs = 0
        const late = get(async (_input, { event }) => {
          await wait(5)
          say(event)
          return `run ${++runs}`
        })
        const path = `/${Object.keys(rule)[0]}-${at}`
        const { ask } = app([page("x", path, { late: { fn: late, lazy: true } })], { routeRules: { [path]: rule } })
        const first = await ask(path)
        expect(await first.text()).toContain("run 1")
        const second = await ask(path)
        shown.push([
          /run \d/.exec(await second.text())![0],
          first.headers.get("cache-control") === "private, no-store",
          second.headers.get("cache-control") === "private, no-store",
        ])
      }
    const refused = ["run 2", true, true]
    const kept = ["run 1", false, false]
    expect(shown).toEqual([refused, refused, kept, refused, refused, kept, refused, refused, kept])
  })

  test("nor is one kept whose lazy read is still running at app.streamTimeout", async () => {
    let runs = 0
    const never = get(() => (runs++, new Promise(() => {})))
    const { ask } = app([page("x", "/x", { late: { fn: never, lazy: true } })], {
      routeRules: { "/x": { cache: { maxAge: 60 } } },
      streamTimeout: 20,
    })
    for (let asked = 1; asked <= 2; asked++) {
      const response = await ask("/x")
      expect(await response.text()).toContain("Deferred value timed out")
      expect(response.headers.get("cache-control")).toBe("private, no-store")
      expect(runs).toBe(asked)
    }
  })

  test("a page Vercel keeps whatever its headers say fails when a lazy read is still running at app.streamTimeout", async () => {
    const never = get(() => new Promise(() => {}))
    const { handler, errors } = app([page("x", "/x", { late: { fn: never, lazy: true } })], {
      routeRules: { "/x": { isr: 60 } },
      runtime: { name: "vercel" },
      streamTimeout: 20,
    })
    const asked = markPlatformKept(new Request("http://localhost/x", { headers: HTML }))
    expect((await handler.fetch(asked)).status).toBe(500)
    expect(errors.map(String).join("\n")).toContain(
      "or was cut off at app.streamTimeout; vercel keeps one answer for everyone; remove isr from its route rule",
    )
  })

  test("each tenant has its own entry of the page, filled by its own read", async () => {
    let runs = 0
    const site = get((_input, { event }) => `tenant ${useSiteConfig(event).name} ${++runs}`)
    const { ask } = app([page("x", "/x", { site: { fn: site } })], {
      routeRules: { "/x": { cache: { maxAge: 60 } } },
      site: siteBase(
        {
          url: "https://example.com",
          name: "Base",
          tenants: [
            { id: "a", hosts: ["a.com"], url: "https://a.com", name: "A" },
            { id: "b", hosts: ["b.com"], url: "https://b.com", name: "B" },
          ],
        },
        "production",
      ),
      siteEnv: {},
    })
    const shown = async (host: string) => /tenant \w+ \d/.exec(await (await ask("/x", {}, `http://${host}`)).text())![0]
    expect([await shown("a.com"), await shown("b.com")]).toEqual(["tenant A 1", "tenant B 2"])
    expect([await shown("b.com"), await shown("a.com")]).toEqual(["tenant B 2", "tenant A 1"])
  })
})

describe("on a shell", () => {
  beforeEach(() => mountStorage("cache", memoryDriver()))
  afterEach(() => unmountStorage("cache"))

  const RULES = { routeRules: { "/x": { prerender: "shell" as const } } }
  const who = (event: HamurEvent) => getCookie(event, "user") ?? "guest"
  const loading = (load: () => unknown): Partial<LazyRoute> => {
    const mod = { load } as LoaderModule
    return { loader: async () => mod, sharedLoader: async () => mod }
  }

  /** `/x` as the build renders it. */
  async function built(routes: LazyRoute[], more: Partial<AppHandlerOptions> = {}, settlesReads = false) {
    const { handler } = app(routes, { ...RULES, ...more })
    const asked = markPrerender(new Request("http://localhost/x", { headers: HTML }))
    const building = collectShell(asked, settlesReads)
    const response = await handler.fetch(asked)
    return { ...building, response, html: await response.text() }
  }

  /** The app with the shell its build stored. */
  async function shelled(routes: LazyRoute[], more: Partial<AppHandlerOptions> = {}) {
    const { shell, response } = await built(routes, more)
    expect(response.status).toBe(200)
    return { shell: shell!, response, ...app(routes, { ...RULES, ...more, shells: { "/x": shell! } }) }
  }

  /** What each resolve script of `text` gives: the id, whether it failed, the value. */
  const resolved = (text: string) =>
    [...text.matchAll(/\.push\(\[(\d+),(\d),("(?:[^"\\]|\\.)*")\]\)/g)]
      .map(([, id, failed, value]) => [Number(id), failed === "1", parse(JSON.parse(value!) as string)])
      .toSorted(([a], [b]) => Number(a) - Number(b))

  test("two visitors get the holding values of the build and each their own lazy one, and the stored shell keeps neither", async () => {
    const ran: string[] = []
    const { shell, ask } = await shelled([
      page("x", "/x", {
        post: { fn: get((_input, { event }) => (ran.push("post"), `post for ${who(event)}`)) },
        mine: {
          lazy: true,
          fn: get(async (_input, { event }) => {
            ran.push(`mine of ${who(event)}`)
            await wait(who(event) === "ada" ? 20 : 5)
            return `secret of ${who(event)}`
          }),
        },
      }),
    ])
    expect(ran.splice(0)).toEqual(["post"])
    expect(shell.html).toContain("post for guest")
    expect(shell.html).not.toContain("secret of")
    expect(shell.holes).toEqual([{ kind: "deferred", id: 0, route: "x", key: "mine", read: true }])
    const stored = structuredClone(shell)
    await Promise.all(
      ["ada", "eve"].map(async (user) => {
        const response = await ask("/x", { cookie: `user=${user}` })
        expect(response.headers.get("cache-control")).toBe("private, no-store")
        const html = await response.text()
        expect(html.startsWith(shell.html)).toBe(true)
        expect(html.endsWith(shell.end)).toBe(true)
        expect(resolved(html)).toEqual([[0, false, `secret of ${user}`]])
        expect(html).not.toContain(`secret of ${user === "ada" ? "eve" : "ada"}`)
      }),
    )
    expect(ran.toSorted()).toEqual(["mine of ada", "mine of eve"])
    expect(shell).toEqual(stored)
  })

  test("a lazy read of the layout, the page and a slot each fill their hole, and equal ones are one run", async () => {
    let runs = 0
    const mine = get(async (_input, { event }) => `${who(event)} ${++runs}`)
    const other = get(({ size }) => `size ${size}`)
    const lazy = true as const
    const { shell, ask } = await shelled(
      [
        page(
          "x",
          "/x",
          { mine: { fn: mine, lazy } },
          { slots: { side: { routes: [page("x@side", "/x", { size: { fn: other, i: { size: 2 }, lazy } })] } } },
        ),
      ],
      { layouts: { default: layout("default", { user: { fn: mine, lazy } }) } },
    )
    expect(runs).toBe(0)
    expect(shell.holes.map((hole) => hole.kind === "deferred" && [hole.route, hole.key])).toEqual([
      ["layout:default", "user"],
      ["x", "mine"],
      ["x@side", "size"],
    ])
    expect(resolved(await (await ask("/x", { cookie: "user=ada" })).text())).toEqual([
      [0, false, "ada 1"],
      [1, false, "ada 1"],
      [2, false, "size 2"],
    ])
  })

  test("a lazy read that fills its hole takes the readParams of the page, of its layout and slot too", async () => {
    const declared = (name: string): Declared => ({
      [name]: { fn: get(({ locale }) => `${name} in ${locale}`), i: { locale: p("locale") }, lazy: true },
    })
    const { ask } = await shelled(
      [
        page("x", "/x", declared("post"), {
          readParams: { locale: "fr" },
          slots: { side: { routes: [page("x@side", "/x", declared("side"), { readParams: { locale: "fr" } })] } },
        }),
      ],
      { layouts: { default: layout("default", declared("menu")) } },
    )
    expect(resolved(await (await ask("/x")).text())).toEqual([
      [0, false, "menu in fr"],
      [1, false, "post in fr"],
      [2, false, "side in fr"],
    ])
  })

  test("a load file beside the reads runs for a request when one of its own values is a hole", async () => {
    for (const deferred of [true, false]) {
      let loads = 0
      const late = get(async () => "of the read")
      const { ask } = await shelled([
        page(
          "x",
          "/x",
          { late: { fn: late, lazy: true } },
          loading(() => ({ late: (loads++, deferred ? wait(5).then(() => "of the load") : "of the build") })),
        ),
      ])
      expect(loads).toBe(1)
      expect(resolved(await (await ask("/x")).text())).toEqual(
        deferred
          ? [
              [0, false, "of the load"],
              [1, false, "of the read"],
            ]
          : [[0, false, "of the read"]],
      )
      expect(loads).toBe(deferred ? 2 : 1)
    }
  })

  test("what a lazy read writes is in neither the build's answer nor a visitor's", async () => {
    const writes = get((_input, { event }) => {
      setCookie(event, "seen", who(event))
      setHeader(event, "x-own", "1")
      setHeader(event, "cache-control", "public, max-age=60")
      event.response.status = 418
      return "written"
    })
    const { response: build, ask } = await shelled([page("x", "/x", { late: { fn: writes, lazy: true } })])
    expect([build.headers.has("set-cookie"), build.headers.has("x-own")]).toEqual([false, false])
    const response = await ask("/x", { cookie: "user=ada" })
    expect(resolved(await response.text())).toEqual([[0, false, "written"]])
    expect([
      response.status,
      response.headers.get("cache-control"),
      response.headers.has("set-cookie"),
      response.headers.has("x-own"),
    ]).toEqual([200, "private, no-store", false, false])
  })

  test("a lazy read sees the session a middleware renewed", async () => {
    const options = { password: "a-secret-of-at-least-32-characters-long" }
    const renew = {
      name: "renew",
      load: async () => ({
        default: async (_to: unknown, _from: unknown, { event }: { event: HamurEvent }) =>
          void (await (await useSession(event, options)).update({ user: `renewed ${who(event)}` })),
      }),
    }
    const mine = get(async (_input, { event }) => (await useSession<{ user?: string }>(event, options)).data.user)
    const { ask } = await shelled([page("x", "/x", { mine: { fn: mine, lazy: true } })], {
      middleware: [renew] as never,
    })
    expect(resolved(await (await ask("/x", { cookie: "user=ada" })).text())).toEqual([[0, false, "renewed ada"]])
  })

  test("a lazy read that fails or is refused sends its masked error, and the answer closes", async () => {
    const broken = get(async () => {
      throw new Error("secret detail")
    })
    const refused = get(() => {
      throw createError({ status: 401, message: "Sign in" })
    })
    const fatal = get(() => {
      throw createError({ status: 500, message: "Down", fatal: true })
    })
    const lazy = true as const
    const { shell, ask } = await shelled([
      page("x", "/x", { a: { fn: broken, lazy }, b: { fn: refused, lazy }, c: { fn: fatal, lazy } }),
    ])
    const response = await ask("/x")
    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).not.toContain("secret detail")
    expect(resolved(html).map(([id, failed, error]) => [id, failed, (error as { fatal?: boolean }).fatal])).toEqual([
      [0, true, undefined],
      [1, true, undefined],
      [2, true, true],
    ])
    expect(html.endsWith(shell.end)).toBe(true)
  })

  test("the layout of the build stays, and its lazy read fills its hole, when middleware picks another for the request", async () => {
    const ran: string[] = []
    const lazyOf = (name: string): Declared => ({
      user: { lazy: true, fn: get((_input, { event }) => (ran.push(name), `${name} of ${who(event)}`)) },
    })
    const pick = {
      name: "pick",
      load: async () => ({
        default: (_to: never, _from: never, ctx: { event: HamurEvent }) => {
          if (who(ctx.event) === "ada") setPageLayout("team", ctx as never)
        },
      }),
    }
    const { shell, ask } = await shelled([page("x", "/x")], {
      layouts: { default: layout("default", lazyOf("default")), team: layout("team", lazyOf("team")) },
      middleware: [pick] as never,
    })
    expect(shell.holes).toEqual([{ kind: "deferred", id: 0, route: "layout:default", key: "user", read: true }])
    for (const user of ["ada", "eve"])
      expect(resolved(await (await ask("/x", { cookie: `user=${user}` })).text())).toEqual([
        [0, false, `default of ${user}`],
      ])
    expect(ran).toEqual(["default", "default"])
  })

  test("an abort while a lazy read runs closes the document without its value", async () => {
    const started = Promise.withResolvers<void>()
    const never = get(() => (started.resolve(), new Promise(() => {})))
    const { shell, handler } = await shelled([page("x", "/x", { late: { fn: never, lazy: true } })])
    const client = new AbortController()
    const response = await handler.fetch(new Request("http://localhost/x", { headers: HTML, signal: client.signal }))
    const html = response.text()
    await started.promise
    client.abort()
    expect(await html).toBe(`${shell.html}${shell.end}`)
  })

  test("each answer of a page with the rule is private, no-store and has no CDN header of the rule, the shell or not", async () => {
    const cdn = Object.fromEntries([...CDN_CACHE_HEADERS, "x-accel-expires"].map((name) => [name, "600"]))
    const leave = {
      name: "leave",
      load: async () => ({
        default: (_to: never, _from: never, { event }: { event: HamurEvent }) =>
          who(event) === "out" ? redirect("/login") : undefined,
      }),
    }
    const mine = get(async (_input, { event }) => {
      await wait(5)
      if (who(event) === "broken") throw createError({ status: 503 })
      return who(event)
    })
    const routes = [page("x", "/x", { mine: { fn: mine, lazy: true } })]
    const middleware = [leave] as never
    const { shell } = await built(routes, { middleware })
    const asks: Array<[string, Record<string, string>, number]> = [
      ["/x", { cookie: "user=ada" }, 200],
      ["/x?a=1", { cookie: "user=ada" }, 200],
      ["/x?a=1", { cookie: "user=broken" }, 200],
      ["/x", { "user-agent": "facebookexternalhit/1.1" }, 200],
      ["/x", { cookie: "user=out" }, 302],
    ]
    for (const more of [{}, { cache: { maxAge: 60 } }]) {
      const { ask } = app(routes, {
        middleware,
        shells: { "/x": shell! },
        routeRules: { "/x": { prerender: "shell", headers: { ...cdn, "x-kept": "1" }, ...more } },
      })
      for (const [path, headers, status] of asks) {
        const response = await ask(path, headers)
        await response.text()
        expect([path, response.status, response.headers.get("cache-control"), response.headers.get("x-kept")]).toEqual([
          path,
          "cache" in more ? 200 : status,
          "private, no-store",
          "1",
        ])
        expect(Object.keys(cdn).filter((name) => response.headers.has(name))).toEqual([])
      }
    }
  })

  const SHOW = "docs.ts#show"
  const check = (event: HamurEvent) => {
    notePrerenderCheck(event, SHOW)
    keepUnstored(event)
    return "checked"
  }
  const checked = () => get((_input, { event }) => check(event))
  /** `/api/doc` checks; `/api/outer` asks it in process. */
  const serverRoutes = () =>
    rawRoutes([
      { name: "doc", path: "/api/doc", method: "GET", handler: async () => ({ default: eventHandler(check) }) },
      {
        name: "outer",
        path: "/api/outer",
        method: "GET",
        handler: async () => ({ default: eventHandler(() => $fetch("/api/doc")) }),
      },
    ])
  const fromLoad = (load: (event: HamurEvent) => unknown) =>
    loading((({ event }: { event: HamurEvent }) => load(event)) as never)

  /** Builds the shells of one app in order, and gives for each what fails it: the handlers that check whose answer it stores. */
  async function checksOf(routes: LazyRoute[], settlesReads = false) {
    const { handler } = app(routes, {
      serverRoutes: serverRoutes(),
      routeRules: Object.fromEntries(routes.map(({ path }) => [path, { prerender: "shell" as const }])),
    })
    const shared = createSharedData()
    const listed: string[][] = []
    for (const { path } of routes) {
      const asked = markSharedData(markPrerender(new Request(`http://localhost${path}`, { headers: HTML })), shared)
      const checks = collectChecks(asked, true)
      collectShell(asked, settlesReads)
      const response = await handler.fetch(asked)
      await response.text()
      expect(response.status).toBe(200)
      listed.push(checks)
    }
    return listed
  }

  test("a check a read asks for is listed, through another handler too: of a holding read, and of a lazy one where the build settles it", async () => {
    const direct = checked()
    const nested = get((_input, { event }) => direct(undefined, { event }))
    for (const fn of [direct, nested]) {
      expect(await checksOf([page("x", "/x", { doc: { fn } })])).toEqual([[SHOW]])
      const lazy = [page("x", "/x", { doc: { fn, lazy: true } })]
      expect(await checksOf(lazy)).toEqual([[]])
      expect(await checksOf(lazy, true)).toEqual([[SHOW]])
    }
  })

  test("a check behind an in-process $fetch of a read is listed, through a second one and for the read that joins or shares the call", async () => {
    for (const path of ["/api/doc", "/api/outer"]) {
      const fn = get(() => $fetch(path))
      expect(await checksOf([page("x", "/x", { doc: { fn } })])).toEqual([[SHOW]])
      const lazy = [page("x", "/x", { doc: { fn, lazy: true } })]
      expect(await checksOf(lazy)).toEqual([[]])
      expect(await checksOf(lazy, true)).toEqual([[SHOW]])

      const late = get(async (_input, { event }) => {
        await wait(20)
        return fn(undefined, { event })
      })
      const load = fromLoad(async (event) => ({ doc: await fn(undefined, { event }) }))
      expect(await checksOf([page("x", "/x", { doc: { fn: late } }, load)])).toEqual([[SHOW]])
      const cached = defineCachedFunction(() => $fetch(path), { maxAge: 60, getKey: () => path })
      expect(
        await checksOf([
          page("x", "/x", undefined, load),
          page("y", "/y", { doc: { fn } }),
          page(
            "z",
            "/z",
            undefined,
            fromLoad(async () => ({ doc: await cached() })),
          ),
          page("w", "/w", { doc: { fn: get(() => cached()) } }),
        ]),
      ).toEqual([[], [SHOW], [], [SHOW]])
    }
  })

  test("a check a load file asks for is not listed, whether it waits for the value or not", async () => {
    const show = checked()
    const own = { own: { fn: get(() => "own") } }
    const routes = [
      page(
        "x",
        "/x",
        own,
        fromLoad(async (event) => ({ doc: await show(undefined, { event }) })),
      ),
      page(
        "y",
        "/y",
        own,
        fromLoad((event) => ({ doc: show(undefined, { event }) })),
      ),
    ]
    expect(await checksOf(routes)).toEqual([[], []])
    expect(await checksOf(routes, true)).toEqual([[], []])
  })

  test("a read that takes a value a load began has the check of it listed, on the same page and on a later one", async () => {
    const show = checked()
    const summary = get((_input, { event }) => show(undefined, { event }))
    const late = get(async (_input, { event }) => {
      await wait(20)
      return summary(undefined, { event })
    })
    const load = fromLoad(async (event) => ({ doc: await summary(undefined, { event }) }))
    expect(await checksOf([page("x", "/x", { doc: { fn: late } }, load)])).toEqual([[SHOW]])
    expect(await checksOf([page("x", "/x", undefined, load), page("y", "/y", { doc: { fn: summary } })])).toEqual([
      [],
      [SHOW],
    ])
  })

  test("a read that calls a cached function has its check listed on every page", async () => {
    const show = checked()
    const cached = defineCachedFunction(async () => show(undefined, { event: useEvent() }), { maxAge: 60 })
    const read = (): Declared => ({ doc: { fn: get(() => cached()) } })
    expect(
      await checksOf([
        page(
          "x",
          "/x",
          undefined,
          fromLoad(async () => ({ doc: await cached() })),
        ),
        page("y", "/y", read()),
        page("z", "/z", read()),
      ]),
    ).toEqual([[], [SHOW], [SHOW]])
  })

  test("a HEAD request runs no read", async () => {
    let runs = 0
    const { handler } = await shelled([page("x", "/x", { late: { fn: get(() => ++runs), lazy: true } })])
    const response = await handler.fetch(new Request("http://localhost/x", { method: "HEAD", headers: HTML }))
    expect([response.status, await response.text(), runs]).toEqual([200, "", 0])
  })

  test("a path whose rule lets a cache keep the answer is rendered for itself, not from the shell", async () => {
    const routes = [page("x", "/x", { late: { fn: get(async () => "of the read"), lazy: true } })]
    const { shell } = await built(routes)
    const { ask } = app(routes, {
      routeRules: { "/x": { prerender: "shell", isr: 60 } },
      runtime: { name: "vercel" },
      shells: { "/x": shell! },
    })
    const html = await (await ask("/x")).text()
    expect(html).toContain("of the read")
    expect(resolved(html)).toEqual([])
    expect(html.startsWith(shell!.html)).toBe(false)
  })

  test("for a static host the lazy reads settle into the shell, and the values of a load stay its holes", async () => {
    const late = get(async () => {
      await wait(5)
      return "of the read"
    })
    const { shell, html } = await built(
      [
        page(
          "x",
          "/x",
          { late: { fn: late, lazy: true } },
          loading(() => ({ slow: wait(5).then(() => "of the load") })),
        ),
      ],
      {},
      true,
    )
    expect(html).toContain("of the read")
    expect(html).not.toContain("of the load")
    expect(shell!.holes).toEqual([{ kind: "deferred", id: 0, route: "x", key: "slow" }])
  })

  test("an island page with a lazy read cannot be one, as no payload holds the hole", async () => {
    const adapter = { render: async () => ({ body: "" }), renderComponent: async () => ({ html: "" }) }
    const { refused, shell } = await built(
      [page("x", "/x", { late: { fn: get(() => 1), lazy: true } }, { islands: true })],
      { adapter: adapter as never },
    )
    expect(shell).toBeUndefined()
    expect(refused).toBe(
      '/x has the lazy read "late" and no page payload, as an island page has none, so nothing fills its hole in the shell; remove lazy from the read',
    )
  })
})

describe("ensureStatic", () => {
  const prerendered = async (declared: Declared, noContext = false) => {
    const { handler } = app([page("x", "/x", declared)], {
      routeRules: { "/x": { ensureStatic: true } },
      ...(noContext ? { asyncContext: undefined, server: { logLevel: "silent", asyncContext: false } } : {}),
    } as Partial<AppHandlerOptions>)
    const asked = markPrerender(new Request("http://localhost/x", { headers: HTML }))
    const list = collectStaticReads(asked)
    const response = await handler.fetch(asked)
    await response.text()
    return { status: response.status, list }
  }
  const message = 'app/pages/x.ts reads the cookie "user"; a static page cannot read the request'
  const cookie = () => get((_input, { event }) => getCookie(event, "user") ?? "nobody")

  test("a read whose handler reads the request fails the page, which is named", async () => {
    expect(await prerendered({ who: { fn: cookie() } })).toEqual({ status: 500, list: [message] })
  })

  test("so does a lazy read, also after the reads the page waits for have ended", async () => {
    const late = get(async (_input, { event }) => {
      await wait(20)
      return getCookie(event, "user") ?? "nobody"
    })
    for (const noContext of [false, true])
      expect((await prerendered({ ok: { fn: get(() => 1) }, who: { fn: late, lazy: true } }, noContext)).list).toEqual([
        message,
      ])
  })

  test("reads that ask nothing of the request are static", async () => {
    expect(await prerendered({ ok: { fn: get(() => 1) }, more: { fn: get(async () => 2), lazy: true } })).toEqual({
      status: 200,
      list: [],
    })
  })
})

test("devReads hears each read that ended, with its input at the URL, whether an equal call had the value, and its time", async () => {
  const slow = get(async ({ id }) => {
    await wait(5)
    return id
  })
  const plain = get(() => "plain")
  const failing = get(() => {
    throw new Error("down")
  })
  const heard: ReadRun[] = []
  const { ask } = app(
    [
      page("posts-id", "/posts/:id", {
        post: { fn: slow, i: { id: p("id") } },
        again: { fn: slow, i: { id: p("id") } },
        plain: { fn: plain },
      }),
      page("down", "/down", { post: { fn: failing } }),
    ],
    { devReads: (run) => void heard.push(run) },
  )
  expect((await ask("/posts/7")).status).toBe(200)
  const byName = Object.fromEntries(heard.map(({ name, ms: _ms, ...rest }) => [name, rest]))
  expect(byName).toEqual({
    post: { level: "posts-id", input: { id: "7" }, cache: "miss" },
    again: { level: "posts-id", input: { id: "7" }, cache: "hit" },
    plain: { level: "posts-id", cache: "miss" },
  })
  expect(heard.every(({ ms }) => Number.isFinite(ms) && ms >= 0)).toBe(true)
  heard.length = 0
  expect((await ask("/down")).status).toBe(500)
  expect(heard).toMatchObject([{ level: "down", name: "post", cache: "miss" }])
})

describe("Server-Timing", () => {
  const timing = (on: boolean) => ({ server: { logLevel: "silent" as const, serverTiming: on } })
  const after = (ms: number, value: unknown) =>
    get(async () => {
      await wait(ms)
      return value
    })
  const readEntries = (response: Response) =>
    response.headers
      .get("server-timing")!
      .split(", ")
      .filter((entry) => entry.startsWith("read"))

  test("has one entry for the reads the page waits for: the layout's names, the chain's, then the slots'", async () => {
    const side = page("x@side", "/x", { who: { fn: after(60, "ada") }, more: { fn: after(1, "more"), lazy: true } })
    const { ask } = app(
      [
        page(
          "x",
          "/x",
          { post: { fn: after(5, "post") }, later: { fn: after(5, "later"), lazy: true } },
          { slots: { side: { routes: [side] } } },
        ),
      ],
      { ...timing(true), layouts: { default: layout("default", { nav: { fn: after(5, "nav") } }) } },
    )
    const response = await ask("/x")
    expect(response.headers.get("server-timing")).toMatch(
      /^mw;dur=\d+\.\d, read;dur=\d+\.\d;desc="nav,post,who", render;dur=\d+\.\d, total;dur=\d+\.\d$/,
    )
    expect(Number(/^read;dur=([\d.]+)/.exec(readEntries(response)[0]!)![1])).toBeGreaterThanOrEqual(50)
    await response.text()
  })

  test("has it when a read fails or redirects", async () => {
    const down = get(() => {
      throw new Error("down")
    })
    const { ask } = app(
      [
        page("down", "/down", { post: { fn: down }, more: { fn: after(1, "more") } }),
        page("away", "/away", { post: { fn: get(() => redirect("/login")) } }),
      ],
      timing(true),
    )
    for (const [path, status, names] of [
      ["/down", 500, "post,more"],
      ["/away", 302, "post"],
    ] as const) {
      const response = await ask(path)
      expect(response.status).toBe(status)
      expect(readEntries(response)).toEqual([
        expect.stringMatching(new RegExp(`^read;dur=\\d+\\.\\d;desc="${names}"$`)),
      ])
    }
  })

  test("has the reads of the page a rewrite leads to alone", async () => {
    const from = page("from", "/from", undefined, {
      component: async () => ({ default: "from", reads: { gate: { fn: () => rewrite("/to") } } }) as never,
      reads: { gate: { code: true } },
    })
    const response = await app([from, page("to", "/to", { post: { fn: after(1, "post") } })], timing(true)).ask("/from")
    expect(response.status).toBe(200)
    expect(readEntries(response)).toEqual([expect.stringMatching(/;desc="post"$/)])
  })

  test("has one when a slot rewrites beside an error that a boundary catches", async () => {
    const down = get(() => {
      throw new Error("down")
    })
    const side = page("from@side", "/from", undefined, {
      component: async () => ({ default: "side", reads: { gate: { fn: () => rewrite("/to") } } }) as never,
      reads: { gate: { code: true } },
    })
    const inner = page("from", "/from", { post: { fn: down } }, { error: async () => ({ default: "boundary" }) })
    const outer = page("outer", "/", undefined, { children: [inner], slots: { side: { routes: [side] } } })
    const response = await app([outer, page("to", "/to", { post: { fn: after(1, "post") } })], timing(true)).ask(
      "/from",
    )
    expect(response.status).toBe(200)
    expect(readEntries(response)).toEqual([expect.stringMatching(/;desc="post"$/)])
  })

  test("has none for a page without reads, or with lazy ones alone", async () => {
    const { ask } = app(
      [page("plain", "/plain"), page("lazy", "/lazy", { later: { fn: after(1, "later"), lazy: true } })],
      timing(true),
    )
    for (const path of ["/plain", "/lazy"]) {
      const response = await ask(path)
      expect(readEntries(response)).toEqual([])
      await response.text()
    }
  })

  test("off, a page with reads calls performance.now() no more often than one without", async () => {
    const { ask } = app([page("plain", "/plain"), page("x", "/x", { post: { fn: after(1, "post") } })], timing(false))
    const counts: number[] = []
    for (const path of ["/plain", "/x"]) await (await ask(path)).text()
    for (const path of ["/plain", "/x"]) {
      const now = spyOn(performance, "now")
      try {
        const response = await ask(path)
        expect(response.headers.get("server-timing")).toBeNull()
        await response.text()
        counts.push(now.mock.calls.length)
      } finally {
        now.mockRestore()
      }
    }
    expect(counts[1]).toBe(counts[0]!)
  })
})

test("an error of a read of the page, its layout or a slot has the phase read; what a handler threw is that of its call", async () => {
  const load = () => {
    throw new Error("down")
  }
  const down = { reads: { post: { code: true as const } } }
  const failing = (name: string) => async () => ({ default: name, reads: { post: { fn: load } } }) as never
  const { handler, ask } = app(
    [
      page("x", "/x", undefined, { ...down, component: failing("x") }),
      page("around", "/around", undefined, { component: async () => ({ default: "a", meta: { layout: "team" } }) }),
      page("beside", "/beside", undefined, {
        slots: {
          side: { routes: [page("beside@side", "/beside", undefined, { ...down, component: failing("beside@side") })] },
        },
      }),
      page("called", "/called", { post: { fn: get(load) } }),
    ],
    { layouts: { team: Object.assign(failing("team"), down) } },
  )
  const phases: string[] = []
  handler.hooks.hook("error", (_error, _event, { phase }) => void phases.push(phase))
  for (const path of ["/x", "/around", "/beside", "/called"]) expect((await ask(path)).status).toBe(500)
  expect(phases).toEqual(["read", "read", "read", "function"])
})

describe("a read whose handler answers rewrite()", () => {
  const returned = () => get(() => rewrite("/login"))
  const thrown = () =>
    get(() => {
      throw rewrite("/login")
    })
  const refusal = (fn: Fn) =>
    expect.stringContaining(`HAMUR_E2490 posts.ts#${fn.id} answered rewrite("/login"); a handler`)
  const messages = (errors: unknown[]) => errors.map((error) => (error as Error).message)

  test("fails the page with a masked 500, from the page and from its layout", async () => {
    for (const fn of [returned(), thrown()]) {
      const own = app([page("x", "/x", { post: { fn } }), page("login", "/login")])
      const inLayout = app([page("x", "/x"), page("login", "/login")], {
        layouts: { default: layout("default", { post: { fn } }) },
      })
      for (const { ask, rendered, errors } of [own, inLayout]) {
        const response = await ask("/x")
        expect(response.status).toBe(500)
        expect(await response.text()).not.toContain("HAMUR_E2490")
        expect(rendered.map(({ route }) => route.name)).not.toContain("login")
        expect(messages(errors)).toEqual([refusal(fn)])
      }
    }
  })

  test("rejects the promise of a lazy read with the masked error", async () => {
    const fn = returned()
    const { ask, values, errors } = app([page("x", "/x", { late: { fn, lazy: true } })])
    const response = await ask("/x")
    await response.text()
    expect(response.status).toBe(200)
    expect(await values().x.late.catch((error: unknown) => error)).toMatchObject({ status: 500 })
    expect(messages(errors)).toEqual([refusal(fn)])
  })

  test("fails every page of a prerender that reads it", async () => {
    for (const fn of [returned(), thrown()]) {
      const { handler, errors } = app([page("x", "/x", { post: { fn } }), page("y", "/y", { post: { fn } })])
      const shared = createSharedData()
      for (const path of ["/x", "/y"]) {
        const request = markPrerender(new Request(`http://localhost${path}`, { headers: HTML }))
        const response = await handler.fetch(markSharedData(request, shared))
        await response.text()
        expect(response.status).toBe(500)
      }
      expect(messages(errors)).toEqual([refusal(fn), refusal(fn)])
    }
  })
})
