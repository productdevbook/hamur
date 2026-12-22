import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { RenderContext } from "../../packages/hamur/src/adapter/types.ts"
import { createError } from "../../packages/hamur/src/app/error.ts"
import { redirect } from "../../packages/hamur/src/app/redirect.ts"
import { useResponseHeader } from "../../packages/hamur/src/app/response.ts"
import type { LoaderModule } from "../../packages/hamur/src/app/loader.ts"
import type { LayoutLoader, LazyRoute } from "../../packages/hamur/src/app/routes.ts"
import type { Handler } from "../../packages/hamur/src/app/server-function.ts"
import { after } from "../../packages/hamur/src/server/after.ts"
import { defineCachedFunction, markPlatformKept, noStore } from "../../packages/hamur/src/server/cache.ts"
import { getCookie, setCookie } from "../../packages/hamur/src/server/cookie.ts"
import type { HamurEvent } from "../../packages/hamur/src/server/event.ts"
import { useSession } from "../../packages/hamur/src/server/session.ts"
import { memoryDriver } from "../../packages/hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../packages/hamur/src/server/storage/index.ts"
import { setHeader } from "../../packages/hamur/src/server/utils.ts"
import type { ReadRecord } from "../../packages/hamur/src/shared/page-reads.ts"
import { CDN_CACHE_HEADERS } from "../../packages/hamur/src/shared/shells.ts"
import { defineHandler, nameServerFunction } from "../../packages/hamur/src/runtime/function.ts"
import { createAppHandler, type AppHandlerOptions } from "../../packages/hamur/src/runtime/handler.ts"

type Fn = Handler<any, any>
type Run = (event: HamurEvent) => unknown
type Declared = Record<string, Fn | { lazy: Fn }>

const PUBLIC = "public, max-age=60"
const PRIVATE = "private, no-store"
const SECRET = "a-secret-of-at-least-32-characters-long"

let ids = 0
function get(run: Run): Fn {
  const id = `header-${++ids}`
  const fn = defineHandler({ method: "GET", handler: (_input: unknown, { event }: any) => run(event) } as never)
  nameServerFunction(fn as never, { id, label: `posts.ts#${id}`, url: `/_hamur/fn/${id}` })
  return fn as unknown as Fn
}

function tables(declared: Declared) {
  const entries = Object.entries(declared).map(([name, given]) =>
    "lazy" in given ? { name, fn: given.lazy, lazy: true as const } : { name, fn: given, lazy: undefined },
  )
  return {
    reads: Object.fromEntries(
      entries.map(({ name, fn, lazy }): [string, ReadRecord] => [name, { h: fn.id, ...(lazy ? { lazy } : {}) }]),
    ),
    readHandlers: Object.fromEntries(entries.map(({ name, fn }) => [name, async () => fn])),
  }
}

const page = (name: string, path: string, declared: Declared, more: Partial<LazyRoute> = {}): LazyRoute => ({
  name,
  path,
  file: `/srv/app/pages/${name}.ts`,
  children: [],
  component: async () => ({ default: name }),
  ...tables(declared),
  ...more,
})
const layouts = (declared: Declared): Record<string, LayoutLoader> => ({
  default: Object.assign(async () => ({ default: "default" }), tables(declared)),
})

type Load = (ctx: { event: HamurEvent; setHeaders(values: Record<string, string>): void }) => unknown
const loading = (load: Load, more: object = {}): Partial<LazyRoute> => {
  const mod = { load, ...more } as unknown as LoaderModule
  return { loader: async () => mod, sharedLoader: async () => mod }
}
const middleware = (run: Run): Partial<AppHandlerOptions> => ({
  middleware: [
    {
      name: "own",
      load: async () => ({
        default: async (_to: unknown, _from: unknown, { event }: { event: HamurEvent }) => void (await run(event)),
      }),
    },
  ] as never,
})

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const cdnHeaders = (response: Response) => CDN_CACHE_HEADERS.filter((name) => response.headers.has(name))

/** What the reads of a page write on its answer; `context` is whether the handlers of `base` have a request context. */
export function readHeaderTests(base: Partial<AppHandlerOptions>, context: boolean): void {
  function app(routes: LazyRoute[], more: Partial<AppHandlerOptions> = {}, render?: (ctx: RenderContext) => unknown) {
    const handler = createAppHandler({
      routes,
      adapter: {
        render: async (ctx: RenderContext) => {
          await render?.(ctx)
          return { body: "<main></main>" }
        },
      } as never,
      rootId: "r",
      errorPage: "error",
      manifest: { entry: "/_hamur/e.js", css: [], routes: {} },
      ...base,
      ...more,
    })
    const errors: unknown[] = []
    handler.hooks.hook("error", (error) => void errors.push(error))
    const request = (path: string, headers: Record<string, string> = {}) =>
      new Request(new URL(path, "http://localhost"), { headers: { accept: "text/html", ...headers } })
    const ask = (path: string, headers?: Record<string, string>) => handler.fetch(request(path, headers))
    return { handler, ask, request, errors }
  }

  const me = () => get(async (event) => (await wait(5), `secret of ${getCookie(event, "user")}`))
  const posts = () =>
    get(async (event) => {
      await wait(1)
      setHeader(event, "cache-control", PUBLIC)
      setHeader(event, "cdn-cache-control", PUBLIC)
      setHeader(event, "expires", "Thu, 01 Jan 2099 00:00:00 GMT")
      setHeader(event, "last-modified", "Thu, 01 Jan 2026 00:00:00 GMT")
      setHeader(event, "etag", '"posts"')
      setHeader(event, "content-disposition", "attachment")
      setHeader(event, "x-total", "2")
      return ["a", "b"]
    })
  const says = (value: string, ms: number) =>
    get(async (event) => {
      await wait(ms)
      setHeader(event, "cache-control", value)
      return value
    })

  beforeEach(() => mountStorage("cache", memoryDriver()))
  afterEach(() => unmountStorage("cache"))

  describe("what a handler says of its own answer", () => {
    const OWN = ["cache-control", "cdn-cache-control", "expires", "last-modified", "etag", "content-disposition"]

    test("is not said of the page of a visitor, whose layout reads who they are", async () => {
      const { ask } = app([page("x", "/x", { posts: posts() })], { layouts: layouts({ me: me() }) })
      for (const user of ["ada", "eve"]) {
        const response = await ask("/x", { cookie: `user=${user}`, "if-none-match": '"posts"' })
        expect(response.status).toBe(200)
        expect(await response.text()).toContain(`secret of ${user}`)
        expect(OWN.filter((name) => response.headers.has(name))).toEqual([])
        expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
        expect(response.headers.get("x-total")).toBe("2")
      }
    })

    test("nor of a redirect or an error page, which carry every other header", async () => {
      const away = get(async (event) => {
        await wait(5)
        throw redirect(`/home/${getCookie(event, "user")}`)
      })
      const down = get(async () => {
        await wait(5)
        throw createError({ status: 503 })
      })
      const { ask } = app([
        page("away", "/away", { posts: posts(), away }),
        page("down", "/down", { posts: posts(), down }),
      ])
      for (const user of ["ada", "eve"]) {
        const moved = await ask("/away", { cookie: `user=${user}` })
        expect([moved.status, moved.headers.get("location")]).toEqual([302, `/home/${user}`])
        const failed = await ask("/down", { cookie: `user=${user}` })
        expect(failed.status).toBe(503)
        for (const response of [moved, failed]) {
          expect(OWN.filter((name) => response.headers.has(name))).toEqual([])
          expect(response.headers.get("x-total")).toBe("2")
        }
      }
    })

    test("a read cannot change or remove what the app said before it", async () => {
      const removes = get((event) => {
        event.response.headers.delete("cache-control")
        event.response.headers.append("cache-control", "public")
      })
      const { ask, handler } = app([page("x", "/x", { posts: posts(), removes })])
      handler.hooks.hook("request", (event) => setHeader(event, "cache-control", "private, max-age=5"))
      expect((await ask("/x")).headers.get("cache-control")).toBe("private, max-age=5")
    })

    test("nor by putting other headers or another response in place of the event's", async () => {
      const headers = () => new Headers({ "cache-control": PUBLIC, etag: '"a"', "x-own": "1" })
      const replaces: Run[] = [
        (event) => void (event.response.headers = headers()),
        (event) => void (event.response = { status: 200, headers: headers() }),
        (event) => {
          event.response = { status: 200, headers: new Headers() }
          event.response.headers = headers()
          event.response.headers.set("cache-control", PUBLIC)
        },
      ]
      for (const replace of replaces) {
        const response = await app([page("x", "/x", { a: get(replace) })]).ask("/x")
        expect([
          response.headers.get("cache-control"),
          response.headers.get("etag"),
          response.headers.get("x-own"),
        ]).toEqual([null, null, "1"])
      }
      const hides = get((event) => void (event.response.headers = new Headers({ "cache-control": "private" })))
      const kept = app([page("x", "/x", { hides })], {}, ({ app: rendered }) =>
        useResponseHeader(rendered, "cache-control").set(PUBLIC),
      )
      expect((await kept.ask("/x")).headers.get("cache-control")).toBe(PRIVATE)
    })
  })

  describe("a private, no-store or no-cache of a read", () => {
    const later = {
      nothing: {},
      "a component": { render: true },
      "a route rule": { rule: { headers: { "cache-control": PUBLIC, "cdn-cache-control": PUBLIC } } },
      "a beforeResponse hook": { hook: true },
    } as Record<string, { render?: true; rule?: { headers: Record<string, string> }; hook?: true }>

    for (const [what, { render, rule, hook }] of Object.entries(later))
      for (const [order, first, second] of [
        ["before", 1, 15],
        ["after", 15, 1],
      ] as const)
        test(`written ${order} the max-age of the page's read wins over it and ${what}`, async () => {
          for (const value of ["private", "no-store", "no-cache", "max-age=60, private"]) {
            const { ask, handler } = app(
              [page("x", "/x", { posts: says(PUBLIC, second) })],
              { layouts: layouts({ me: says(value, first) }), ...(rule ? { routeRules: { "/x": rule } } : {}) },
              ({ app: rendered }) => {
                if (render) useResponseHeader(rendered, "cache-control").set(PUBLIC)
              },
            )
            if (hook)
              handler.hooks.hook("beforeResponse", (_event, response) => {
                response.headers.set("cache-control", PUBLIC)
                response.headers.set("cdn-cache-control", PUBLIC)
              })
            const response = await ask("/x")
            expect([value, response.status, response.headers.get("cache-control"), cdnHeaders(response)]).toEqual([
              value,
              200,
              PRIVATE,
              [],
            ])
          }
        })

    test("holds in a header only a CDN reads, in noStore() and in a slot", async () => {
      const reads: Fn[] = [
        get((event) => setHeader(event, "cdn-cache-control", "no-store")),
        get((event) => noStore(event)),
      ]
      const pages = [
        ...reads.map((fn) => page("x", "/x", { a: fn })),
        page(
          "x",
          "/x",
          { posts: posts() },
          { slots: { side: { routes: [page("x@side", "/x", { a: says("private", 10) })] } } },
        ),
      ]
      for (const route of pages) {
        const { ask, handler } = app([route], {}, ({ app: rendered }) =>
          useResponseHeader(rendered, "cache-control").set(PUBLIC),
        )
        handler.hooks.hook("beforeResponse", (_event, response) => response.headers.set("cache-control", PUBLIC))
        expect((await ask("/x")).headers.get("cache-control")).toBe(PRIVATE)
      }
    })

    test("holds on a redirect and on an error page", async () => {
      const rule = { headers: { "cache-control": PUBLIC } }
      for (const [status, ends] of [
        [302, () => redirect("/login")],
        [503, () => createError({ status: 503 })],
      ] as const) {
        const end = get(() => {
          throw ends()
        })
        const { ask } = app([page("x", "/x", { end, me: says("private", 10) })], { routeRules: { "/x": rule } })
        const response = await ask("/x")
        expect([response.status, response.headers.get("cache-control")]).toEqual([status, PRIVATE])
      }
    })

    test("keeps the page out of the app's cache, where a max-age changes nothing", async () => {
      const visits = async (fn: (count: () => void) => Fn) => {
        let runs = 0
        const { ask } = app([page("x", "/x", { a: fn(() => void runs++) })], {
          routeRules: { "/x": { cache: { maxAge: 600 } } },
        })
        const seen: Array<string | null> = []
        for (let visit = 0; visit < 2; visit++) {
          const response = await ask("/x")
          await response.text()
          seen.push(response.headers.get("cache-control"))
        }
        return { runs, seen }
      }
      const writing = (value: string) => (count: () => void) =>
        get((event) => (count(), setHeader(event, "cache-control", value)))
      expect(await visits(writing("private"))).toEqual({ runs: 2, seen: [PRIVATE, PRIVATE] })
      const kept = await visits(writing("public, max-age=5"))
      expect(kept.runs).toBe(1)
      for (const value of kept.seen) expect(value).toContain("s-maxage=600")
    })

    test("keeps an isr page out of the CDN, whose life comes from the rule and not from a read", async () => {
      const isr = {
        routeRules: { "/x": { isr: 600 } },
        runtime: { name: "netlify" },
        cdnCacheHeader: "netlify-cdn-cache-control",
        cdnTagHeader: "x-tags",
      }
      const hidden = await app([page("x", "/x", { a: says("private", 1) })], isr).ask("/x")
      expect([hidden.headers.get("cache-control"), cdnHeaders(hidden), hidden.headers.has("x-tags")]).toEqual([
        PRIVATE,
        [],
        false,
      ])
      const shared = await app([page("x", "/x", { a: says("public, max-age=5", 1) })], isr).ask("/x")
      expect(shared.headers.get("netlify-cdn-cache-control")).toContain("s-maxage=600")
    })

    test("fails an isr page whose answer the platform keeps whatever its headers say", async () => {
      for (const lazy of [false, true]) {
        const hides = says("private", 1)
        const { handler, request, errors } = app([page("x", "/x", { a: lazy ? { lazy: hides } : hides })], {
          routeRules: { "/x": { isr: 600 } },
          runtime: { name: "vercel" },
        })
        expect((await handler.fetch(markPlatformKept(request("/x")))).status).toBe(500)
        expect(errors.map(String).join("\n")).toContain("vercel keeps one answer for everyone; remove isr")
      }
    })
  })

  describe("a call another caller ran, which a read joins", () => {
    const rule = { "/x": { headers: { "cache-control": PUBLIC, "cdn-cache-control": PUBLIC } } }
    const hidden: Record<string, () => Fn> = {
      "sets private": () => says("private", 5),
      "calls noStore()": () => get(async (event) => (await wait(5), noStore(event))),
    }
    const callers: Record<string, (me: Fn) => [Partial<LazyRoute>, Partial<AppHandlerOptions>]> = {
      "middleware that waited for it": (me) => [{}, middleware((event) => me(undefined, { event }))],
      "middleware that did not wait": (me) => [{}, middleware((event) => void me(undefined, { event }))],
      "a load file": (me) => [loading(({ event }) => me(undefined, { event })), {}],
      "a load file with blocking = false": (me) => [
        loading(({ event }) => me(undefined, { event }), { blocking: false }),
        {},
      ],
    }
    for (const [does, make] of Object.entries(hidden))
      for (const [who, call] of Object.entries(callers))
        test(`and which ${does} takes the page out of the caches: ${who}`, async () => {
          const me = make()
          const [route, more] = call(me)
          const { ask } = app(
            [page("x", "/x", { posts: posts() }, route)],
            { ...more, layouts: layouts({ me }), routeRules: rule },
            ({ app: rendered }) => useResponseHeader(rendered, "cache-control").set(PUBLIC),
          )
          const response = await ask("/x")
          expect([response.headers.get("cache-control"), cdnHeaders(response)]).toEqual([PRIVATE, []])
          const kept = app([page("x", "/x", {}, route)], {
            ...more,
            layouts: layouts({ me }),
            routeRules: { "/x": { isr: 600 } },
            runtime: { name: "vercel" },
          })
          expect((await kept.handler.fetch(markPlatformKept(kept.request("/x")))).status).toBe(500)
        })

    test("through a call of its own takes the page out too", async () => {
      const me = says("private", 5)
      const team = get(async (event) => [await me(undefined, { event })])
      const { ask } = app([page("x", "/x", { team })], {
        ...middleware((event) => me(undefined, { event })),
        routeRules: rule,
      })
      expect((await ask("/x")).headers.get("cache-control")).toBe(PRIVATE)
    })

    test("a component that joins the run of a lazy read cannot make the page public", async () => {
      const me = says("private", 5)
      const { ask } = app(
        [page("x", "/x", { me: { lazy: me } })],
        { routeRules: { "/x": { stream: true } } },
        async ({ app: rendered }) => {
          await me(undefined, { event: rendered.event! })
          useResponseHeader(rendered, "cache-control").set(PUBLIC)
        },
      )
      expect((await ask("/x")).headers.get("cache-control")).toBe(PRIVATE)
    })

    test("takes back what it said of its own answer, and leaves what was said before it", async () => {
      const all = posts()
      const joined = (run: Run) =>
        app([page("x", "/x", { all })], { ...middleware(run), layouts: layouts({ me: me() }) }).ask("/x")
      for (const waits of [true, false]) {
        const { headers } = await joined((event) => {
          const call = all(undefined, { event })
          return waits ? call : undefined
        })
        expect([headers.get("cache-control"), headers.get("etag"), headers.get("x-total")]).toEqual([null, null, "2"])
      }
      const before = await joined(async (event) => {
        setHeader(event, "cache-control", "max-age=7")
        await all(undefined, { event })
      })
      expect(before.headers.get("cache-control")).toBe("max-age=7")
    })

    test("leaves what the app wrote after it, also when that is the value the call wrote", async () => {
      const short = says("max-age=5", 1)
      const { ask } = app(
        [page("x", "/x", { short })],
        middleware(async (event) => {
          setHeader(event, "cache-control", "public, max-age=600")
          await short(undefined, { event })
          setHeader(event, "cache-control", "max-age=5")
        }),
      )
      expect((await ask("/x")).headers.get("cache-control")).toBe("max-age=5")
    })

    test("leaves the event as it was for the code around it: a response it is given stays that object", async () => {
      const kept: boolean[] = []
      const all = posts()
      const { ask } = app(
        [page("x", "/x", { me: me() })],
        middleware(async (event) => {
          await all(undefined, { event })
          const response = { status: 200, headers: new Headers() }
          event.response = response
          const headers = new Headers({ "x-own": "1" })
          response.headers = headers
          kept.push(event.response === response, event.response.headers === headers)
          headers.set("x-later", "2")
        }),
      )
      const { headers } = await ask("/x")
      expect(kept).toEqual([true, true])
      expect([headers.get("x-own"), headers.get("x-later"), headers.has("x-total")]).toEqual(["1", "2", false])
    })

    test("two such calls leave nothing of the first when the second wrote over it", async () => {
      const [one, two] = [says("max-age=60", 1), says("max-age=90", 1)]
      const { ask } = app(
        [page("x", "/x", { one, two })],
        middleware(async (event) => {
          await one(undefined, { event })
          await two(undefined, { event })
        }),
      )
      expect((await ask("/x")).headers.get("cache-control")).toBeNull()
    })

    test("a call no read joins writes on the page as before", async () => {
      const all = posts()
      const { ask } = app(
        [page("x", "/x", { me: me() })],
        middleware((event) => all(undefined, { event })),
      )
      expect((await ask("/x")).headers.get("cache-control")).toBe(PUBLIC)
    })

    if (context)
      test("a cached function that called noStore() counts for each request that shared its run", async () => {
        const team = defineCachedFunction(
          async () => {
            noStore()
            await wait(20)
            return "team"
          },
          { maxAge: 60, getKey: () => `team-${ids}` },
        )
        const { ask } = app([page("x", "/x", { team: get(() => team()) })], {}, ({ app: rendered }) =>
          useResponseHeader(rendered, "cache-control").set(PUBLIC),
        )
        for (const { headers } of await Promise.all([ask("/x"), ask("/x")]))
          expect(headers.get("cache-control")).toBe(PRIVATE)
      })
  })

  describe("a private of a read against the headers of", () => {
    const writes: Record<string, () => [Partial<LazyRoute>, Partial<AppHandlerOptions>]> = {
      "route middleware": () => [{}, middleware((event) => setHeader(event, "cache-control", PUBLIC))],
      "a load file": () => [loading(() => "loaded", { headers: () => ({ "cache-control": PUBLIC }) }), {}],
      "a load file's setHeaders, before the read ends": () => [
        loading(({ setHeaders }) => setHeaders({ "cache-control": PUBLIC })),
        {},
      ],
      "a load file's setHeaders, after the read ended": () => [
        loading(async ({ setHeaders }) => (await wait(30), setHeaders({ "cache-control": PUBLIC }))),
        {},
      ],
    }
    for (const [who, make] of Object.entries(writes))
      test(`${who} wins`, async () => {
        const [route, more] = make()
        const { ask } = app([page("x", "/x", { a: says("private", 5) }, route)], more)
        expect((await ask("/x")).headers.get("cache-control")).toBe(PRIVATE)
      })
  })

  test("a redirect of the render fails an isr page the platform keeps, when a lazy read is private", async () => {
    const redirects: Array<(ctx: RenderContext) => unknown> = [
      () => {
        throw redirect("/login")
      },
      ({ app: rendered }) =>
        rendered.asyncData.fetch("away", async () => {
          throw redirect("/login")
        }).promise,
    ]
    for (const render of redirects) {
      const build = () =>
        app(
          [page("x", "/x", { a: { lazy: says("private", 1) } })],
          { routeRules: { "/x": { isr: 600 } }, runtime: { name: "vercel" } },
          render,
        )
      const { handler, request } = build()
      expect((await handler.fetch(request("/x"))).status).toBe(302)
      expect((await build().handler.fetch(markPlatformKept(request("/x")))).status).toBe(500)
    }
  })

  test("a zero lifetime of a read is a no-cache, for the caches it speaks to", async () => {
    const isr = {
      routeRules: { "/x": { isr: 600 } },
      runtime: { name: "netlify" },
      cdnCacheHeader: "netlify-cdn-cache-control",
    }
    for (const value of ["max-age=0", "public, max-age=0, must-revalidate", "max-age=60, s-maxage=0"]) {
      const { headers } = await app([page("x", "/x", { a: says(value, 1) })], isr).ask("/x")
      expect([value, headers.get("cache-control"), headers.has("netlify-cdn-cache-control")]).toEqual([
        value,
        PRIVATE,
        false,
      ])
    }
    const { headers } = await app([page("x", "/x", { a: says("max-age=0, s-maxage=60", 1) })], isr).ask("/x")
    expect(headers.get("netlify-cdn-cache-control")).toContain("s-maxage=600")
  })

  test("the CDN header of a preset is one of those a read does not write on the page", async () => {
    const edge = (value: string) =>
      app([page("x", "/x", { a: get((event) => setHeader(event, "x-edge-control", value)) })], {
        cdnCacheHeader: "X-Edge-Control",
      }).ask("/x")
    expect((await edge(PUBLIC)).headers.has("x-edge-control")).toBe(false)
    const { headers } = await edge("private")
    expect([headers.get("cache-control"), headers.has("x-edge-control")]).toEqual([PRIVATE, false])
  })

  test("two requests at once that share one Headers object: the private of one takes that one out", async () => {
    const shared = new Headers({ "x-own": "1" })
    const both = Promise.withResolvers<void>()
    let given = 0
    const read = get(async (event) => {
      const user = getCookie(event, "user")!
      event.response.headers = shared
      if (++given === 2) both.resolve()
      await both.promise
      if (user === "ada") shared.set("cache-control", "private")
      setCookie(event, "seen", user)
      await wait(10)
    })
    const { ask } = app([page("x", "/x", { read })], {}, ({ app: rendered }) =>
      useResponseHeader(rendered, "cache-control").set(PUBLIC),
    )
    const [ada, eve] = await Promise.all(["ada", "eve"].map((user) => ask("/x", { cookie: `user=${user}` })))
    expect(ada!.headers.get("cache-control")).toBe(PRIVATE)
    // without a request context nothing says which of the two wrote it, so both leave the caches
    expect(eve!.headers.get("cache-control")).toBe(context ? PUBLIC : PRIVATE)
    for (const [user, { headers }] of [
      ["ada", ada!],
      ["eve", eve!],
    ] as const)
      expect(headers.getSetCookie().map((line) => line.split(";")[0])).toEqual([`seen=${user}`])
  })

  test("an error of an isr page is reported beside the refusal of its private read", async () => {
    const { handler, request, errors } = app(
      [
        page(
          "x",
          "/x",
          { a: says("private", 1) },
          loading(async () => {
            await wait(5)
            throw new Error("database down")
          }),
        ),
      ],
      { routeRules: { "/x": { isr: 600 } }, runtime: { name: "vercel" } },
    )
    expect((await handler.fetch(markPlatformKept(request("/x")))).status).toBe(500)
    const reported = errors.map(String).join("\n")
    expect(reported).toContain("database down")
    expect(reported).toContain("vercel keeps one answer for everyone; remove isr")
  })

  test("x-accel-expires of a route rule does not outlive a private", async () => {
    const { ask } = app([page("x", "/x", { a: says("private", 1) })], {
      routeRules: { "/x": { headers: { "x-accel-expires": "600" } } },
    })
    const { headers } = await ask("/x")
    expect([headers.get("cache-control"), headers.has("x-accel-expires")]).toEqual([PRIVATE, false])
  })

  test("a Headers or a response one object of the app gives each request speaks for the request that writes on it", async () => {
    const shared = new Headers({ "x-own": "1" })
    const response = { status: 200, headers: new Headers({ "x-own": "1" }) }
    const writes: Run[] = [
      (event) => {
        event.response.headers = shared
        shared.set("cache-control", getCookie(event, "user") === "eve" ? "private" : PUBLIC)
        setCookie(event, "seen", getCookie(event, "user")!)
      },
      (event) => {
        event.response = response
        event.response.headers.set("cache-control", getCookie(event, "user") === "eve" ? "private" : PUBLIC)
        setCookie(event, "seen", getCookie(event, "user")!)
      },
    ]
    for (const write of writes) {
      const { ask } = app([page("x", "/x", { a: get(write) })])
      for (const [user, control] of [
        ["ada", null],
        ["eve", PRIVATE],
      ] as const) {
        const { headers } = await ask("/x", { cookie: `user=${user}` })
        expect([user, headers.get("cache-control"), headers.get("x-own")]).toEqual([user, control, "1"])
        expect(headers.getSetCookie().map((line) => line.split(";")[0])).toEqual([`seen=${user}`])
      }
    }
  })

  describe("every other write of a read", () => {
    test("reaches the page: headers, the names of each vary, cookies, a session and after()", async () => {
      const ran: string[] = []
      const one = get(async (event) => {
        setHeader(event, "vary", "Cookie")
        setCookie(event, "seen", "1")
        setCookie(event, "sid", "ada", { signed: SECRET })
        after(event, () => void ran.push("after"))
      })
      const two = get(async (event) => {
        await wait(5)
        setHeader(event, "vary", "Accept-Language, cookie")
        const session = await useSession(event, { password: SECRET, name: "login" })
        await session.clear()
      })
      const away = get(() => {
        throw redirect("/login")
      })
      const { ask } = app([page("x", "/x", { one, two }), page("away", "/away", { away, one, two })])
      for (const path of ["/x", "/away"]) {
        const response = await ask(path)
        await response.text()
        const names = response.headers
          .get("vary")!
          .split(",")
          .map((name) => name.trim().toLowerCase())
        expect(names.filter((name) => name === "cookie" || name === "accept-language").sort()).toEqual([
          "accept-language",
          "cookie",
        ])
        const cookies = response.headers.getSetCookie()
        expect(cookies.some((line) => line.startsWith("seen=1"))).toBe(true)
        expect(cookies.some((line) => /^sid=ada\.[\w-]{43}/.test(line))).toBe(true)
        expect(cookies.some((line) => /login=;.*(max-age=0|expires=)/i.test(line))).toBe(true)
      }
      while (ran.length < 2) await wait(5)
      expect(ran).toEqual(["after", "after"])
    })

    test("code that held the headers from before the reads still writes on the answer", async () => {
      let held: Headers | undefined
      const { ask, handler } = app([page("x", "/x", { posts: posts() })], {}, () => {
        held!.set("x-held", "1")
        held!.set("cache-control", "max-age=3")
      })
      handler.hooks.hook("request", (event) => void (held = event.response.headers))
      const { headers } = await ask("/x")
      expect([headers.get("x-held"), headers.get("cache-control")]).toEqual(["1", "max-age=3"])
    })
  })

  describe("a lazy read", () => {
    test("that writes before the headers leave is held to the same rules", async () => {
      const lazily = (value: string) => {
        const { ask } = app(
          [page("x", "/x", { slow: get(() => wait(20)), late: { lazy: says(value, 1) } })],
          { routeRules: { "/x": { stream: true } } },
          ({ app: rendered }) => useResponseHeader(rendered, "x-shown").set("1"),
        )
        return ask("/x")
      }
      expect((await lazily(PUBLIC)).headers.get("cache-control")).toBeNull()
      const hidden = await lazily("private")
      expect([hidden.headers.get("cache-control"), hidden.headers.get("x-shown")]).toEqual([PRIVATE, "1"])
    })

    test("that writes after the headers left changes nothing of them: a private, a cookie and a status are lost", async () => {
      const open = Promise.withResolvers<void>()
      const late = get(async (event) => {
        await open.promise
        setHeader(event, "cache-control", "private")
        setHeader(event, "x-late", "1")
        setCookie(event, "late", "1")
        event.response.status = 404
        return "the late value"
      })
      const { ask } = app(
        [page("x", "/x", { late: { lazy: late } })],
        { routeRules: { "/x": { stream: true } } },
        ({ app: rendered }) => useResponseHeader(rendered, "cache-control").set(PUBLIC),
      )
      const response = await ask("/x")
      open.resolve()
      expect(await response.text()).toContain("the late value")
      expect([
        response.status,
        response.headers.get("cache-control"),
        response.headers.has("x-late"),
        response.headers.has("set-cookie"),
      ]).toEqual([200, PUBLIC, false, false])
    })

    test(`while one is pending, a write on the event ${context ? "is told from one of the read" : "counts as one of the read, useResponseHeader does not"}`, async () => {
      const open = Promise.withResolvers<void>()
      const { ask } = app(
        [page("x", "/x", { late: { lazy: get(() => open.promise) } })],
        { routeRules: { "/x": { stream: true } } },
        ({ app: rendered }) => {
          rendered.event!.response.headers.set("cache-control", PUBLIC)
          useResponseHeader(rendered, "expires").set("0")
        },
      )
      const response = await ask("/x")
      open.resolve()
      await response.text()
      expect(response.headers.get("cache-control")).toBe(context ? PUBLIC : null)
      expect(response.headers.get("expires")).toBe("0")
    })
  })
}
