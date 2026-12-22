import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { RenderContext } from "../../adapter/types.ts"
import { createError } from "../../app/error.ts"
import type { LoaderModule } from "../../app/loader.ts"
import { setPageLayout } from "../../app/page-layout.ts"
import { redirect } from "../../app/redirect.ts"
import type { LayoutLoader, LazyRoute } from "../../app/routes.ts"
import { defineMiddleware, type Handler } from "../../app/server-function.ts"
import { useSiteConfig } from "../../server/config.ts"
import type { RequestStore } from "../../server/context.ts"
import { getCookie, setCookie } from "../../server/cookie.ts"
import { std } from "../../server/std.ts"
import { memoryDriver } from "../../server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../server/storage/index.ts"
import { setTenantResolver } from "../../server/tenant-source.ts"
import type { ReadRecord } from "../../shared/page-reads.ts"
import { collectShell, collectStaticReads, markFullPayload, markPrerender } from "../../shared/prerender.ts"
import { parse } from "../../shared/serialize.ts"
import { siteBase } from "../../shared/site.ts"
import { defineHandler, nameServerFunction } from "../function.ts"
import { createAppHandler, type AppHandlerOptions } from "../handler.ts"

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

  test("a shell is refused for a lazy read, whose hole nothing fills", async () => {
    const built = async (declared: Declared) => {
      const { handler } = app([page("x", "/x", declared)], { routeRules: { "/x": { prerender: "shell" } } })
      const asked = markPrerender(new Request("http://localhost/x", { headers: HTML }))
      const building = collectShell(asked)
      await (await handler.fetch(asked)).text()
      return building.refused
    }
    expect(await built({ a: { fn: get(() => 1) } })).toBeUndefined()
    expect(await built({ a: { fn: get(() => 1), lazy: true } })).toBe(
      "/x has a lazy read, and nothing fills its hole in a shell yet; remove lazy from the read",
    )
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
