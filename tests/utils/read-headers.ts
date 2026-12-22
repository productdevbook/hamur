import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { RenderContext } from "../../packages/hamur/src/adapter/types.ts"
import { createError } from "../../packages/hamur/src/app/error.ts"
import { redirect } from "../../packages/hamur/src/app/redirect.ts"
import { useResponseHeader } from "../../packages/hamur/src/app/response.ts"
import type { LayoutLoader, LazyRoute } from "../../packages/hamur/src/app/routes.ts"
import type { Handler } from "../../packages/hamur/src/app/server-function.ts"
import { after } from "../../packages/hamur/src/server/after.ts"
import { markPlatformKept, noStore } from "../../packages/hamur/src/server/cache.ts"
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

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const cdnHeaders = (response: Response) => CDN_CACHE_HEADERS.filter((name) => response.headers.has(name))

/** What the reads of a page write on its answer; `context` is whether the handlers of `base` have a request context. */
export function readHeaderTests(base: Partial<AppHandlerOptions>, context: boolean): void {
  function app(routes: LazyRoute[], more: Partial<AppHandlerOptions> = {}, render?: (ctx: RenderContext) => void) {
    const handler = createAppHandler({
      routes,
      adapter: {
        render: async (ctx: RenderContext) => {
          render?.(ctx)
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
