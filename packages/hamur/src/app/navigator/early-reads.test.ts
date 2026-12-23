import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { ClientContext } from "../../adapter/types.ts"
import type { KnownMeta, ReadRecord, ReadWait } from "../../shared/page-reads.ts"
import { settledOf } from "../../shared/deferred.ts"
import { parse, stringify } from "../../shared/serialize.ts"
import { emptyClientPaths } from "../client-paths.ts"
import { asyncDataKey } from "../async-data.ts"
import { createDocumentCookieJar, useCookie } from "../cookie.ts"
import { getCacheDropper, setBuildId } from "../data.ts"
import { createError } from "../error.ts"
import { createFetch } from "../fetch.ts"
import { primedEpoch, primeReads } from "../function-page.ts"
import { param, read, searchParam, type Reads } from "../read.ts"
import { redirect, refreshData, setNavigateTarget } from "../redirect.ts"
import type { LayoutLoader, LazyRoute } from "../routes.ts"
import { setSearchCodec } from "../search-codec.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import { functionPageOf, type Navigator, type NavigatorOptions } from "./index.ts"
import { addRouteMiddleware, defineRouteMiddleware, type Middleware } from "../middleware.ts"
import type { LoaderContext } from "../loader.ts"
import {
  install,
  jsonResponse,
  loadPage,
  makeNavigator,
  page,
  pop,
  quiet,
  root,
  testApp,
  uninstall,
  until,
} from "./test-helpers.ts"

let navigator: Navigator | undefined
const nativeFetch = globalThis.fetch
beforeEach(install)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
  globalThis.fetch = nativeFetch
  setBuildId(undefined)
  setSearchCodec(undefined)
  setNavigateTarget(undefined)
})

const stub = (id: string) =>
  serverFunctionStub(id, { method: "GET", url: `/_hamur/fn/${id}` }) as unknown as (input?: unknown) => Promise<unknown>
const reading = (reads: object, records: Record<string, ReadRecord>) => ({
  reads: reads as unknown as Reads,
  records,
})
const POST = reading(
  { post: read(stub("post"), { id: param("id") }) },
  { post: { h: "post", i: { id: { "~p": "id" } } } },
)
const LIST = reading(
  { post: read(stub("post"), { id: param("id") }), list: read(stub("list"), { page: searchParam("page") }) },
  { post: POST.records.post!, list: { h: "list", i: { page: { "~s": "page" } } } },
)
const LATE = reading(
  { ...POST.reads, late: read(stub("late"), { id: param("id") }, { lazy: true }) },
  { post: POST.records.post!, late: { h: "late", i: { id: { "~p": "id" } }, lazy: true } },
)
const failure = (fatal: boolean) =>
  new Response(stringify({ error: createError({ status: 500, message: "down", fatal }) }), {
    status: 500,
    headers: { "x-hamur-fn": "error" },
  })
const plain = (id: string) => reading({ [id]: read(stub(id)) }, { [id]: { h: id } })

interface Extra {
  waits?: ReadWait[]
  known?: KnownMeta
  module?: object
  more?: Partial<LazyRoute>
}

/** An app on `/` whose requests and chunks stand in `log` in the order they are asked for; a chunk in `held` waits for its release. */
function site({
  post = {},
  source = POST,
  routes = [],
  layouts,
  options = {},
  names = ["posts"],
}: {
  post?: Extra
  source?: typeof POST
  routes?: LazyRoute[]
  layouts?: Record<string, LayoutLoader>
  options?: Partial<NavigatorOptions>
  names?: string[]
} = {}) {
  const log: string[] = []
  const signals: Record<string, AbortSignal> = {}
  const caches: Array<RequestCache | undefined> = []
  const answers: Record<string, (input: { id?: string } | undefined) => unknown> = {}
  const statuses: Record<string, number> = {}
  const held = new Map(names.map((name) => [name, Promise.withResolvers<void>()]))
  const chunk = (name: string, module: object) => async () => {
    if (!log.includes(`chunk ${name}`)) log.push(`chunk ${name}`)
    await held.get(name)?.promise
    return module
  }
  globalThis.fetch = (async (input: string, init?: RequestInit) => {
    const url = new URL(input, "http://localhost")
    if (!url.pathname.startsWith("/_hamur/fn/")) {
      log.push(`fetch ${url.pathname}`)
      await Bun.sleep(5)
      log.push(`answer ${url.pathname}`)
      return new Response("{}")
    }
    const id = url.pathname.split("/").at(-1)!
    const given = parse(url.searchParams.get("input") ?? "null") as { id?: string } | null
    const name = [`read ${id}`, ...Object.values(given ?? {}).filter((part) => part !== undefined)].join(" ")
    log.push(name)
    signals[name] = init!.signal!
    caches.push(init!.cache)
    const left = new Promise<never>((_, reject) =>
      init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason), { once: true }),
    )
    const value = await Promise.race([
      Promise.resolve(answers[id] ? answers[id](given ?? undefined) : name.slice(5)),
      left,
    ])
    if (value instanceof Response) return value
    return new Response(stringify({ value }), { status: statuses[id] ?? 200, headers: { "x-hamur-fn": "value" } })
  }) as unknown as typeof fetch
  const routeOf = (name: string, path: string, { reads, records }: typeof POST, extra: Extra = {}): LazyRoute => ({
    ...page(name, path),
    component: chunk(name, { default: name, reads, ...extra.module }) as LazyRoute["component"],
    reads: records,
    ...(extra.waits ? { waits: extra.waits } : {}),
    ...(extra.known ? { known: extra.known } : {}),
    ...extra.more,
  })
  history.replaceState(null, "", "/")
  const paints: ClientContext[] = []
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), page("about", "/about"), routeOf("posts", "/posts/:id", source, post), ...routes],
    ...(layouts ? { layouts } : {}),
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    route: {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    adapter: { update: (ctx) => void paints.push(ctx) },
    ...options,
  })
  return {
    navigator,
    log,
    signals,
    caches,
    answers,
    statuses,
    paints,
    chunk,
    routeOf,
    release: (name = "posts") => held.get(name)!.resolve(),
    reads: () => log.filter((entry) => entry.startsWith("read")),
    shown: () => paints.at(-1)!.payload.reads,
    /** Waits until the page's chunk is asked for and whatever would start beside it has. */
    async clicked(name = "posts") {
      await until(() => log.includes(`chunk ${name}`))
      await Bun.sleep(10)
    },
  }
}

describe("a page whose reads wait for nothing", () => {
  test("takes one round trip: the read leaves beside the chunk and is not asked again", async () => {
    const { navigator, log, clicked, release, shown } = site()
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(log.toSorted()).toEqual(["chunk posts", "read post 2"])
    release()
    await done
    expect(log).toHaveLength(2)
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  test("sends a changed read at once and keeps the value on screen of the others", async () => {
    const { navigator, reads, release, shown } = site({ source: LIST })
    release()
    await navigator.navigate("/posts/2")
    await navigator.navigate("/posts/2?page=3")
    expect(reads().toSorted()).toEqual(["read list", "read list 3", "read post 2"])
    expect(shown()).toEqual({ posts: { post: "post 2", list: "list 3" } })
  })

  test("sends each of them again for a refresh of the whole page", async () => {
    const { navigator, reads, release } = site()
    release()
    await navigator.navigate("/posts/2")
    await navigator.navigate("/posts/2")
    expect(reads()).toEqual(["read post 2", "read post 2"])
  })
})

describe("a read whose handler fails", () => {
  test.each<[fatal: boolean, shown: string]>([
    [true, "error"],
    [false, "posts:error"],
  ])("with fatal: %p shows %s on a page with a boundary", (fatal, shown) =>
    quiet(async () => {
      const { navigator, answers, paints, release } = site({
        post: { more: { error: async () => ({ default: "boundary" }) } },
        options: { errorPage: "E" },
      })
      answers.post = () => failure(fatal)
      release()
      await navigator.navigate("/posts/2")
      expect(paints.at(-1)!.tree.components.map(({ id }) => id)).toEqual([shown])
    }),
  )

  test.each([true, false])("with fatal: %p rejects the promise of a lazy one with it", (fatal) =>
    quiet(async () => {
      const { navigator, answers, release, shown } = site({ source: LATE, options: { errorPage: "E" } })
      answers.late = () => failure(fatal)
      release()
      await navigator.navigate("/posts/2")
      const { late } = (shown() as Record<string, { late: Promise<unknown> }>).posts!
      expect(await late.catch((error: unknown) => error)).toMatchObject({ message: "down", fatal })
    }),
  )
})

describe("a page whose reads wait", () => {
  const nothing = () => {}
  const holds: Array<[what: string, set: Parameters<typeof site>[0], act: (navigator: Navigator) => unknown]> = [
    ["middleware the build found", { post: { waits: ["middleware"] } }, nothing],
    ["meta.validate", { post: { waits: ["validate"] } }, nothing],
    ["a param schema", { post: { waits: ["params"] } }, nothing],
    [
      "client middleware of the handler",
      { source: { ...POST, records: { post: { ...POST.records.post!, code: true } } } },
      nothing,
    ],
    [
      "a module's middleware",
      { options: { middleware: [{ name: "m", load: async () => ({ default: () => {} }) }] } },
      nothing,
    ],
    ["a guard", {}, (made) => made.beforeEach(() => {})],
    ["a blocker", {}, (made) => made.block(() => false)],
    ["a leave guard", {}, (made) => made.routeGuard("leave", "index", () => {})],
    ["onBeforeNavigate", {}, (made) => made.onBeforeNavigate(() => {})],
  ]
  test.each(holds)("for %s takes two round trips: the read leaves after the chunk", async (_, set, act) => {
    const { navigator, log, clicked, release, shown } = site(set)
    act(navigator)
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(log).toEqual(["chunk posts"])
    release()
    await done
    expect(log).toEqual(["chunk posts", "read post 2"])
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  test.each(["page:beforeNavigate", "addRouteMiddleware"])("for %s of the app", async (by) => {
    const app = testApp()
    if (by === "addRouteMiddleware") addRouteMiddleware(() => {}, { app })
    else app.hooks!.hook("page:beforeNavigate", () => {})
    const { navigator, log, clicked, release } = site({ options: { app } })
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(log).toEqual(["chunk posts"])
    release()
    await done
  })

  test.each(["schema", "codec"])("for the %s of the query lets the reads without a query key go first", async (by) => {
    if (by === "codec") setSearchCodec({ parse: () => ({ page: "9" }), stringify: () => "" })
    const { navigator, log, clicked, release } = site({
      source: LIST,
      post: by === "schema" ? { waits: ["search"] } : {},
    })
    const done = navigator.navigate("/posts/2?page=3")
    await clicked()
    expect(log.toSorted()).toEqual(["chunk posts", "read post 2"])
    release()
    await done
    expect(log.at(-1)).toBe(by === "codec" ? "read list 9" : "read list 3")
    expect(log).toHaveLength(3)
  })

  test("for middleware that switches the tenant by a plain fetch sends no read before that fetch ended", async () => {
    const switchTenant = async () => void (await fetch("/switch-tenant"))
    const { navigator, log, release } = site({
      post: { waits: ["middleware"], module: { meta: { middleware: switchTenant } } },
    })
    release()
    await navigator.navigate("/posts/2")
    expect(log).toEqual(["chunk posts", "fetch /switch-tenant", "answer /switch-tenant", "read post 2"])
  })

  test("for a guard registered while the chunk loads: what was sent is let go, and asked for after the guard", async () => {
    const { navigator, log, signals, answers, clicked, release, shown } = site()
    let asked = 0
    let account = "before"
    answers.post = () => (++asked === 1 ? new Promise(() => {}) : account)
    const done = navigator.navigate("/posts/2")
    await clicked()
    navigator.beforeEach(async () => {
      await fetch("/login")
      account = "after"
    })
    const first = signals["read post 2"]!
    release()
    await done
    expect(first.aborted).toBe(true)
    expect(log.toSorted()).toEqual(["answer /login", "chunk posts", "fetch /login", "read post 2", "read post 2"])
    expect(log.at(-1)).toBe("read post 2")
    expect(shown()).toEqual({ posts: { post: "after" } })
  })

  type Once = (made: Navigator, app: ReturnType<typeof testApp>, run: () => Promise<void>) => void
  const once: Array<[what: string, add: Once]> = [
    [
      "a guard",
      (made, _, run) => {
        const remove = made.beforeEach(async () => (remove(), await run()))
      },
    ],
    [
      "route middleware",
      (_, app, run) => {
        const remove = addRouteMiddleware(async () => (remove(), await run()), { app })
      },
    ],
    [
      "a blocker",
      (made, _, run) => {
        const remove = made.block(async () => (remove(), await run(), false))
      },
    ],
    [
      "a leave guard",
      (made, _, run) => {
        const remove = made.routeGuard("leave", "index", async () => (remove(), await run()))
      },
    ],
  ]
  test.each(once)(
    "for %s registered while the chunk loads that switches the tenant and removes itself: the new tenant's value shows and is kept",
    async (_, add) => {
      const app = testApp()
      const { navigator, answers, reads, clicked, release, shown } = site({ options: { app } })
      let tenant = "old"
      answers.post = () => tenant
      const done = navigator.navigate("/posts/2")
      await clicked()
      add(navigator, app, async () => {
        await fetch("/switch-tenant")
        tenant = "new"
      })
      release()
      await done
      expect(reads()).toEqual(["read post 2", "read post 2"])
      expect(shown()).toEqual({ posts: { post: "new" } })
      await navigator.navigate("/about")
      await navigator.navigate("/posts/2")
      expect(shown()).toEqual({ posts: { post: "new" } })
    },
  )

  test.each<[string, Once]>([
    [
      "onBeforeNavigate",
      (made, _, run) => {
        const remove = made.onBeforeNavigate(() => (remove(), void run()))
      },
    ],
    ["page:beforeNavigate", (_, app, run) => void app.hooks!.hookOnce("page:beforeNavigate", () => run())],
  ])("for a %s hook that is there for one run: what was sent is let go", async (_, add) => {
    const app = testApp()
    const { navigator, signals, answers, reads, clicked, release, shown } = site({ options: { app } })
    let asked = 0
    answers.post = () => (++asked === 1 ? new Promise(() => {}) : "post 2")
    const done = navigator.navigate("/posts/2")
    await clicked()
    const first = signals["read post 2"]!
    add(navigator, app, async () => {})
    release()
    await done
    expect(first.aborted).toBe(true)
    expect(reads()).toEqual(["read post 2", "read post 2"])
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  test("not for a hook that runs after the page shows", async () => {
    const { navigator, reads, clicked, release } = site()
    const done = navigator.navigate("/posts/2")
    await clicked()
    navigator.onAfterNavigate(() => {})
    release()
    await done
    expect(reads()).toEqual(["read post 2"])
  })
})

describe("the payload file comes first", () => {
  const LISTED = "/_payloads.json"
  const built = (paths: string[], list: Promise<void>, asked: string[]): Partial<NavigatorOptions> => ({
    paths: { ...emptyClientPaths(), payloads: true },
    fetch: async (input) => {
      const { pathname } = new URL(String(input), "http://localhost")
      asked.push(pathname)
      if (pathname !== LISTED)
        return jsonResponse({ route: "posts", data: {}, reads: { posts: { post: "built" } }, state: {}, buildId: "b1" })
      await list
      return jsonResponse({ buildId: "b1", paths })
    },
  })

  test("a page with a file sends no read", async () => {
    setBuildId("b1")
    const asked: string[] = []
    const { navigator, reads, release, shown } = site({ options: built(["/posts/2"], Promise.resolve(), asked) })
    release()
    await navigator.navigate("/posts/2")
    expect(reads()).toEqual([])
    expect(shown()).toEqual({ posts: { post: "built" } })
  })

  test("while the list of the files is on its way the read waits, then leaves before the chunk is there", async () => {
    setBuildId("b1")
    const list = Promise.withResolvers<void>()
    const { navigator, log, clicked, release } = site({ options: built(["/posts/1"], list.promise, []) })
    const done = navigator.navigate("/posts/2?page=1")
    await clicked()
    expect(log).toEqual(["chunk posts"])
    list.resolve()
    await until(() => log.length === 2)
    expect(log).toEqual(["chunk posts", "read post 2"])
    release()
    await done
    expect(log).toHaveLength(2)
  })
})

describe("the levels around a page", () => {
  const layoutsOf = (...names: string[]) =>
    Object.fromEntries(
      names.map((name) => {
        const { reads, records } = plain(name)
        return [name, Object.assign(async () => ({ default: name, reads }), { reads: records }) as LayoutLoader]
      }),
    )

  test.each([
    ["the literal meta.layout", { layout: "team" }, ["read post 2", "read team"]],
    ["the default one", undefined, ["read default", "read post 2"]],
    ["none", { layout: false }, ["read post 2"]],
    ["one only the page's code tells", { layout: null }, ["read post 2"]],
  ] as const)("the reads of the layout start at the click for %s", async (_, known, early) => {
    const { navigator, clicked, release, reads } = site({
      layouts: layoutsOf("default", "team"),
      post: {
        ...(known ? { known } : {}),
        module: { meta: known?.layout === undefined ? {} : { layout: known.layout ?? "team" } },
      },
    })
    // The page that is left has the default layout, whose value the document did not carry.
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(reads().toSorted()).toEqual([...early])
    release()
    await done
    expect(reads().toSorted()).toEqual(known?.layout === null ? ["read post 2", "read team"] : [...early])
  })

  test.each<[what: string, waits: ReadWait[], early: string[]]>([
    ["at the click by its own params", [], ["read post 2", "read who 2"]],
    ["after its own param schema", ["params"], ["read post 2"]],
    ["after its own middleware", ["middleware"], ["read post 2"]],
  ])("the reads of a slot page start %s", async (_, waits, early) => {
    const { reads: declared, records } = reading(
      { who: read(stub("who"), { who: param("who") }) },
      { who: { h: "who", i: { who: { "~p": "who" } } } },
    )
    const side: LazyRoute = {
      ...page("posts@side", "/posts/:who"),
      component: async () => ({ default: "side", reads: declared }) as never,
      reads: records,
      waits,
    }
    const { navigator, clicked, release, reads } = site({
      post: { more: { slots: { side: { routes: [side] } } } },
    })
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(reads().toSorted()).toEqual(early)
    release()
    await done
    expect(reads().toSorted()).toEqual(["read post 2", "read who 2"])
  })

  /** A slot page with a pending component whose async query schema ends with `gate`; its read takes nothing from the query. */
  function waitingSlot() {
    const gate = Promise.withResolvers<void>()
    const { reads: declared, records } = plain("who")
    const search = {
      "~standard": { version: 1, vendor: "test", validate: async (value: unknown) => (await gate.promise, { value }) },
    }
    const side: LazyRoute = {
      ...page("posts@side", "/posts/:id"),
      component: async () => ({ default: "side", reads: declared, search }) as never,
      pending: async () => ({ default: "wait" }) as never,
      reads: records,
      waits: ["search"],
    }
    return { gate, more: { slots: { side: { routes: [side] } } } }
  }

  test("a slot that still waits when the page shows sends its own read, and the one of the click is aborted", async () => {
    const { gate, more } = waitingSlot()
    const { navigator, answers, signals, reads, release, shown, paints } = site({ post: { more } })
    let asked = 0
    answers.who = () => (++asked === 1 ? new Promise(() => {}) : "beside")
    release()
    await navigator.navigate("/posts/2")
    expect(shown()).toEqual({ posts: { post: "post 2" } })
    expect(signals["read who"]!.aborted).toBe(true)
    gate.resolve()
    await until(() => (shown() as Record<string, unknown>)["posts@side"] !== undefined)
    expect(shown()).toEqual({ posts: { post: "post 2" }, "posts@side": { who: "beside" } })
    expect(paints.some(({ payload }) => payload.slotErrors !== undefined)).toBe(false)
    expect(reads().toSorted()).toEqual(["read post 2", "read who", "read who"])
  })

  test("a slot that still waits reads for the new tenant once the middleware of a cancelled page switched it", async () => {
    const { gate, more } = waitingSlot()
    let tenant = "old"
    const closed: LazyRoute = {
      ...page("closed", "/closed"),
      component: async () =>
        ({
          default: "closed",
          meta: {
            middleware: async () => {
              await fetch("/switch-tenant")
              tenant = "new"
              return false
            },
          },
        }) as never,
      waits: ["middleware"],
    }
    const { navigator, answers, release, shown } = site({ post: { more }, routes: [closed] })
    const side = () => (shown() as Record<string, unknown> | undefined)?.["posts@side"]
    answers.who = () => tenant
    release()
    await navigator.navigate("/posts/2")
    await navigator.navigate("/closed")
    expect(tenant).toBe("new")
    gate.resolve()
    await until(() => side() !== undefined)
    expect(side()).toEqual({ who: "new" })
    await navigator.navigate("/about")
    await navigator.navigate("/posts/2")
    await until(() => side() !== undefined)
    expect(side()).toEqual({ who: "new" })
  })

  test("the next page never joins the read sent for a slot that still waits", async () => {
    const { more } = waitingSlot()
    const old = Promise.withResolvers<string>()
    let tenant = "old"
    const { reads: declared, records } = plain("who")
    const other: LazyRoute = {
      ...page("other", "/other"),
      component: async () =>
        ({
          default: "other",
          reads: declared,
          meta: {
            middleware: async () => {
              await fetch("/switch-tenant")
              tenant = "new"
              old.resolve("old")
            },
          },
        }) as never,
      reads: records,
      waits: ["middleware"],
    }
    const { navigator, answers, release, shown, paints } = site({ post: { more }, routes: [other] })
    let asked = 0
    answers.who = () => (++asked === 1 ? old.promise : tenant)
    release()
    await navigator.navigate("/posts/2")
    await navigator.navigate("/other")
    expect(shown()).toEqual({ other: { who: "new" } })
    await navigator.navigate("/about")
    await navigator.navigate("/other")
    expect(shown()).toEqual({ other: { who: "new" } })
    expect(JSON.stringify(paints.map(({ payload }) => payload.reads))).not.toContain("old")
  })

  test.each(["stays", "removes itself"])(
    "a slot that still waits asks again once a guard that %s switched the tenant and kept the page",
    async (guard) => {
      const { gate, more } = waitingSlot()
      const { navigator, answers, reads, release, shown } = site({ post: { more } })
      const side = () => (shown() as Record<string, unknown> | undefined)?.["posts@side"]
      let tenant = "old"
      answers.who = () => tenant
      release()
      await navigator.navigate("/posts/2")
      const remove = navigator.beforeEach(async () => {
        if (tenant === "new") return
        if (guard === "removes itself") remove()
        await fetch("/switch-tenant")
        tenant = "new"
        return false
      })
      await navigator.navigate("/about")
      expect(side()).toBeUndefined()
      gate.resolve()
      await until(() => side() !== undefined)
      expect(side()).toEqual({ who: "new" })
      expect(reads().filter((name) => name === "read who")).toHaveLength(2)
      await navigator.navigate("/about")
      expect(side()).toBeUndefined()
      await navigator.navigate("/posts/2")
      await until(() => side() !== undefined)
      expect(side()).toEqual({ who: "new" })
    },
  )

  test("a slot that took what was sent before the page showed keeps it", async () => {
    const { gate, more } = waitingSlot()
    const { navigator, answers, signals, reads, clicked, release, shown } = site({ post: { more } })
    const post = Promise.withResolvers<string>()
    const answer = Promise.withResolvers<string>()
    answers.post = () => post.promise
    answers.who = () => answer.promise
    gate.resolve()
    release()
    const done = navigator.navigate("/posts/2")
    await clicked()
    await Bun.sleep(10)
    post.resolve("post 2")
    await done
    navigator.beforeEach(() => false)
    await navigator.navigate("/about")
    expect(signals["read who"]!.aborted).toBe(false)
    answer.resolve("beside")
    await until(() => (shown() as Record<string, unknown>)["posts@side"] !== undefined)
    expect(reads().toSorted()).toEqual(["read post 2", "read who"])
  })

  test("the error page of a failed read lets go of what was sent for a slot that still waits", async () => {
    const { more } = waitingSlot()
    const { navigator, answers, signals, paints, release } = site({ post: { more }, options: { errorPage: "E" } })
    answers.who = () => new Promise(() => {})
    answers.post = () => {
      throw new Error("no post")
    }
    release()
    await navigator.navigate("/posts/2")
    expect(paints.at(-1)!.payload.error).toBeDefined()
    expect(signals["read who"]!.aborted).toBe(true)
  })

  test("an intercepted click asks for the reads of the intercepting page alone", async () => {
    const modal: LazyRoute = {
      ...page("index@modal-photo", "/photo/:id"),
      component: async () => ({ default: "modal", reads: POST.reads }) as never,
      intercept: ".",
      reads: POST.records,
    }
    const whole = plain("whole")
    const { navigator, reads, paints } = site({
      layouts: layoutsOf("default"),
      options: {
        routes: [
          { ...page("index", "/"), slots: { modal: { routes: [], intercepts: [modal] } } },
          {
            ...page("photo", "/photo/:id"),
            component: async () => ({ default: "photo", reads: whole.reads }) as never,
            reads: whole.records,
          },
        ],
      },
    })
    await navigator.navigate("/photo/1")
    expect(reads()).toEqual(["read post 1"])
    expect(paints.at(-1)!.payload.reads).toEqual({ "index@modal-photo": { post: "post 1" } })
  })
})

describe("the readParams of a record", () => {
  const LOCALIZED = reading(
    { post: read(stub("post"), { id: param("id"), locale: param("locale") }) },
    { post: { h: "post", i: { id: { "~p": "id" }, locale: { "~p": "locale" } } } },
  )
  const WHO = reading(
    { who: read(stub("who"), { locale: param("locale") }) },
    { who: { h: "who", i: { locale: { "~p": "locale" } } } },
  )
  const MENU = reading(
    { menu: read(stub("menu"), { locale: param("locale") }) },
    { menu: { h: "menu", i: { locale: { "~p": "locale" } } } },
  )
  const layouts = {
    default: Object.assign(async () => ({ default: "default", reads: MENU.reads }), {
      reads: MENU.records,
    }) as LayoutLoader,
  }

  test.each<[when: string, waits: ReadWait[], hovers: boolean]>([
    ["at the click", [], false],
    ["at the click, after the page's code", ["params"], false],
    ["at the hover", [], true],
    ["at the hover, after the page's code", ["params"], true],
  ])("are what param() of the page, its layout and its slot gives %s", async (_, waits, hovers) => {
    const side: LazyRoute = {
      ...page("posts@side", "/posts/:id"),
      component: async () => ({ default: "side", reads: WHO.reads }) as never,
      reads: WHO.records,
      waits,
      readParams: { locale: "fr" },
    }
    const { navigator, reads, release, shown, paints } = site({
      source: LOCALIZED,
      layouts,
      post: { waits, more: { readParams: { locale: "fr" }, slots: { side: { routes: [side] } } } },
    })
    const sent = ["read menu fr", "read post 2 fr", "read who fr"]
    release()
    if (hovers) {
      await navigator.prefetch("/posts/2")
      expect(reads().toSorted()).toEqual(sent)
    }
    await navigator.navigate("/posts/2")
    expect(reads().toSorted()).toEqual(sent)
    expect(shown()).toEqual({
      "layout:default": { menu: "menu fr" },
      posts: { post: "post 2 fr" },
      "posts@side": { who: "who fr" },
    })
    expect(paints.at(-1)!.route.params).toEqual({ id: "2" })
  })

  test("decide which values of the document the next page keeps", async () => {
    const { navigator, reads, shown } = site({
      layouts,
      options: {
        routes: [
          { ...page("index", "/"), readParams: { locale: "en" } },
          { ...page("about", "/about"), readParams: { locale: "en" } },
          { ...page("about-fr", "/fr/about"), readParams: { locale: "fr" } },
        ],
        payload: {
          route: "index",
          data: {},
          reads: { "layout:default": { menu: "of the document" } },
          state: {},
          config: {},
          serverRendered: true,
          loadedAt: Date.now(),
        },
      },
    })
    await navigator.navigate("/about")
    expect(reads()).toEqual([])
    expect(shown()).toEqual({ "layout:default": { menu: "of the document" } })
    await navigator.navigate("/fr/about")
    expect(reads()).toEqual(["read menu fr"])
    expect(shown()).toEqual({ "layout:default": { menu: "menu fr" } })
  })

  test("of the page at the URL are what an intercepting page reads with", async () => {
    const modal: LazyRoute = {
      ...page("index@modal-photo", "/photo/:id"),
      component: async () => ({ default: "modal", reads: LOCALIZED.reads }) as never,
      intercept: ".",
      reads: LOCALIZED.records,
      readParams: { locale: "fr" },
    }
    const { navigator, reads, paints } = site({
      options: {
        routes: [
          {
            ...page("index", "/"),
            readParams: { locale: "fr" },
            slots: { modal: { routes: [], intercepts: [modal] } },
          },
          { ...page("photo", "/photo/:id"), readParams: { locale: "en" } },
        ],
      },
    })
    await navigator.navigate("/photo/1")
    expect(reads()).toEqual(["read post 1 en"])
    expect(paints.at(-1)!.payload.reads).toEqual({ "index@modal-photo": { post: "post 1 en" } })
  })
})

describe("a lazy read", () => {
  const lateOf = (shown: unknown, level = "posts") => (shown as Record<string, { late: Promise<unknown> }>)[level]!.late
  const valueOf = (promise: Promise<unknown>) => {
    const settled = settledOf(promise)
    return settled?.status === "fulfilled" ? settled.value : undefined
  }

  test("starts at the click and does not hold the page, which shows its value once it is there", async () => {
    const { navigator, answers, log, paints, clicked, release, shown } = site({ source: LATE })
    const answer = Promise.withResolvers<string>()
    answers.late = () => answer.promise
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(log.toSorted()).toEqual(["chunk posts", "read late 2", "read post 2"])
    release()
    await done
    expect(shown()).toMatchObject({ posts: { post: "post 2" } })
    const late = lateOf(shown())
    expect(settledOf(late)).toBeUndefined()
    answer.resolve("comments")
    expect(await late).toBe("comments")
    expect(log).toHaveLength(3)
    expect(paints).toHaveLength(1)
  })

  const run = async () => void (await fetch("/switch-tenant"))
  test.each<[order: string, post: Extra, waits: boolean]>([
    ["after the middleware of its page", { waits: ["middleware"], module: { meta: { middleware: run } } }, true],
    [
      "before one that says readsWait: false",
      { module: { meta: { middleware: defineRouteMiddleware(run, { readsWait: false }) } } },
      false,
    ],
  ])("leaves %s", async (_, post, waits) => {
    const { navigator, log, clicked, release, shown } = site({ source: LATE, post })
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(log.includes("read late 2")).toBe(!waits)
    release()
    await done
    expect(await lateOf(shown())).toBe("late 2")
    expect(log.filter((entry) => entry === "read late 2")).toHaveLength(1)
    expect(log.indexOf("read late 2") > log.indexOf("answer /switch-tenant")).toBe(waits)
  })

  test("sent before a guard that switched the tenant is let go, and the new tenant's value shows and is kept", async () => {
    const { navigator, answers, signals, reads, clicked, release, shown } = site({ source: LATE })
    let tenant = "old"
    answers.late = () => (tenant === "old" ? new Promise(() => {}) : tenant)
    const done = navigator.navigate("/posts/2")
    await clicked()
    const first = signals["read late 2"]!
    const remove = navigator.beforeEach(async () => {
      remove()
      await fetch("/switch-tenant")
      tenant = "new"
    })
    release()
    await done
    expect(first.aborted).toBe(true)
    expect(await lateOf(shown())).toBe("new")
    expect(reads().filter((entry) => entry === "read late 2")).toHaveLength(2)
  })

  test.each(["before it shows", "after it shows"])("ends when its page is left %s", async (when) => {
    const { navigator, answers, signals, clicked, release } = site({ source: LATE })
    answers.late = () => new Promise(() => {})
    const opened = navigator.navigate("/posts/2")
    await clicked()
    if (when === "after it shows") {
      release()
      await opened
    }
    expect(signals["read late 2"]!.aborted).toBe(false)
    await navigator.navigate("/about")
    expect(signals["read late 2"]!.aborted).toBe(true)
    release()
    await opened
  })

  test("on its way when the data is dropped is asked again, and its page never shows the answer of before", async () => {
    const { navigator, answers, reads, release, shown } = site({ source: LATE })
    const before = Promise.withResolvers<string>()
    let asked = 0
    answers.late = () => (++asked === 1 ? before.promise : "after")
    release()
    await navigator.navigate("/posts/2")
    getCacheDropper()!()
    before.resolve("before")
    expect(await lateOf(shown())).toBe("after")
    expect(reads().filter((entry) => entry === "read late 2")).toHaveLength(2)
  })

  test("that fails rejects on its page, which stays", async () => {
    const { navigator, answers, paints, release, shown } = site({ source: LATE, options: { errorPage: "E" } })
    answers.late = () => {
      throw new Error("no comments")
    }
    release()
    await navigator.navigate("/posts/2")
    await expect(lateOf(shown())).rejects.toThrow()
    await Bun.sleep(5)
    expect(new URL(location.href).pathname).toBe("/posts/2")
    expect(paints.some(({ payload }) => payload.error !== undefined)).toBe(false)
  })

  test("is asked again by refresh(), which does not wait for it and keeps the value on screen until then", async () => {
    const { navigator, answers, reads, release, shown } = site({ source: LATE })
    release()
    await navigator.navigate("/posts/2")
    await lateOf(shown())
    const answer = Promise.withResolvers<string>()
    answers.late = () => answer.promise
    answers.post = () => "post again"
    await navigator.refresh()
    expect(shown()).toMatchObject({ posts: { post: "post again" } })
    expect(valueOf(lateOf(shown()))).toBe("late 2")
    answer.resolve("late again")
    await until(() => valueOf(lateOf(shown())) === "late again")
    expect(shown()).toMatchObject({ posts: { post: "post again" } })
    expect(reads()).toHaveLength(4)
  })

  test("is what refresh(handler) waits for when it names it", async () => {
    const { navigator, answers, reads, release, shown } = site({ source: LATE })
    release()
    await navigator.navigate("/posts/2")
    await lateOf(shown())
    const answer = Promise.withResolvers<string>()
    answers.late = () => answer.promise
    let ended = false
    const done = navigator.refresh(Object.assign(() => {}, { id: "late" })).then(() => void (ended = true))
    await until(() => reads().length === 3)
    await Bun.sleep(5)
    expect(ended).toBe(false)
    answer.resolve("late again")
    await done
    expect(valueOf(lateOf(shown()))).toBe("late again")
    expect(reads().toSorted()).toEqual(["read late 2", "read late 2", "read post 2"])
  })

  test("with an old value shows it at once and is read again after its page shows", async () => {
    const { navigator, answers, reads, release, shown } = site({ source: LATE })
    release()
    await navigator.navigate("/posts/2")
    await lateOf(shown())
    await navigator.navigate("/about")
    const answer = Promise.withResolvers<string>()
    answers.late = () => answer.promise
    await Bun.sleep(5)
    await navigator.navigate("/posts/2")
    expect(valueOf(lateOf(shown()))).toBe("late 2")
    answer.resolve("late again")
    await until(() => valueOf(lateOf(shown())) === "late again")
    expect(reads().filter((entry) => entry === "read late 2")).toHaveLength(2)
  })

  test("still on its way from a hover is what the click takes", async () => {
    const { navigator, answers, reads, signals, release, shown } = site({ source: LATE })
    const answer = Promise.withResolvers<string>()
    answers.late = () => answer.promise
    release()
    expect(await navigator.prefetch("/posts/2")).toEqual({ type: "loaded", data: {} })
    await navigator.navigate("/posts/2")
    expect(settledOf(lateOf(shown()))).toBeUndefined()
    expect(signals["read late 2"]!.aborted).toBe(false)
    answer.resolve("shared")
    expect(await lateOf(shown())).toBe("shared")
    expect(reads().toSorted()).toEqual(["read late 2", "read post 2"])
  })

  test("of a slot page with a pending component does not hold that page", async () => {
    const own = reading(
      { ...plain("who").reads, late: read(stub("late"), undefined, { lazy: true }) },
      { who: { h: "who" }, late: { h: "late", lazy: true } },
    )
    const side: LazyRoute = {
      ...page("posts@side", "/posts/:id"),
      component: async () => ({ default: "side", reads: own.reads }) as never,
      pending: async () => ({ default: "wait" }) as never,
      reads: own.records,
    }
    const { navigator, answers, release, shown } = site({ post: { more: { slots: { side: { routes: [side] } } } } })
    const [who, late] = [Promise.withResolvers<string>(), Promise.withResolvers<string>()]
    answers.who = () => who.promise
    answers.late = () => late.promise
    release()
    await navigator.navigate("/posts/2")
    expect(shown()).toEqual({ posts: { post: "post 2" } })
    who.resolve("beside")
    await until(() => (shown() as Record<string, unknown>)["posts@side"] !== undefined)
    expect(shown()).toMatchObject({ "posts@side": { who: "beside" } })
    expect(settledOf(lateOf(shown(), "posts@side"))).toBeUndefined()
    late.resolve("late")
    expect(await lateOf(shown(), "posts@side")).toBe("late")
  })

  const TWO = reading(
    {
      late: read(stub("late"), { id: param("id") }, { lazy: true }),
      slow: read(stub("slow"), { id: param("id") }, { lazy: true }),
    },
    { late: LATE.records.late!, slow: { h: "slow", i: { id: { "~p": "id" } }, lazy: true } },
  )
  test.each(["refresh()", "a renewal of old values"])(
    "of %s shows when it is there, also while another is not",
    async (by) => {
      const { navigator, answers, reads, release, shown } = site({ source: TWO })
      release()
      await navigator.navigate("/posts/2")
      await Bun.sleep(5)
      const slow = Promise.withResolvers<string>()
      answers.slow = () => slow.promise
      answers.late = () => "late again"
      const valueIn = (name: string) =>
        valueOf((shown() as Record<string, Record<string, Promise<unknown>>>).posts![name]!)
      if (by === "refresh()") await navigator.refresh()
      else {
        await navigator.navigate("/about")
        await Bun.sleep(5)
        await navigator.navigate("/posts/2")
      }
      await until(() => valueIn("late") === "late again")
      expect(valueIn("slow")).toBe("slow 2")
      slow.resolve("slow again")
      await until(() => valueIn("slow") === "slow again")
      expect(valueIn("late")).toBe("late again")
      expect(reads()).toHaveLength(4)
    },
  )

  const load = { hasLoader: true, sharedLoader: async () => ({ load: () => ({}) }) }
  test.each<[what: string, source: typeof POST, more: Partial<LazyRoute>]>([
    ["a lazy read", LATE, {}],
    ["no lazy read", POST, {}],
    ["a lazy read and a load file", LATE, load],
  ])("refresh() asks shouldRefresh of a page with %s once", async (_, source, more) => {
    let asked = 0
    const { navigator, reads, release } = site({
      source,
      post: { module: { shouldRefresh: () => (asked++, true) }, more },
    })
    release()
    await navigator.navigate("/posts/2")
    await Bun.sleep(5)
    const before = reads().length
    asked = 0
    await navigator.refresh()
    await until(() => reads().length === 2 * before)
    expect(asked).toBe(1)
  })

  test("of a page keepalive keeps gives the value of its own params once that page is back", async () => {
    const paints: ClientContext[] = []
    const { navigator, answers, signals, release } = site({
      source: LATE,
      options: {
        keepalive: true,
        adapter: { update: (ctx) => void paints.push(ctx), installKeepAlive() {} },
      },
    })
    let asked = 0
    answers.late = (input) => (++asked === 1 ? new Promise(() => {}) : `late ${input!.id}`)
    const shown = () => lateOf(paints.at(-1)!.payload.reads)
    release()
    await navigator.navigate("/posts/1")
    const late = shown()
    await navigator.navigate("/posts/2")
    expect(await shown()).toBe("late 2")
    expect(signals["read late 1"]!.aborted).toBe(true)
    await navigator.navigate("/about")
    await Bun.sleep(5)
    expect(settledOf(late)).toBeUndefined()
    await navigator.navigate("/posts/1")
    expect(await late).toBe("late 1")
  })

  test("still on its way that refresh() beats gives the value of the refresh", async () => {
    const { navigator, answers, signals, release, shown } = site({ source: LATE })
    let asked = 0
    answers.late = () => (++asked === 1 ? new Promise(() => {}) : "newer")
    release()
    await navigator.navigate("/posts/2")
    const late = lateOf(shown())
    const first = signals["read late 2"]!
    await navigator.refresh()
    expect(await late).toBe("newer")
    expect(first.aborted).toBe(true)
  })

  test("ends when the error page takes the place of its page", () =>
    quiet(async () => {
      const gone = plain("gone")
      const broken: LazyRoute = {
        ...page("broken", "/broken"),
        component: async () => ({ default: "broken", reads: gone.reads }) as never,
        reads: gone.records,
      }
      const { navigator, answers, signals, release, paints } = site({
        source: LATE,
        routes: [broken],
        options: { errorPage: "E" },
      })
      answers.late = () => new Promise(() => {})
      answers.gone = () => {
        throw new Error("gone")
      }
      release()
      await navigator.navigate("/posts/2")
      expect(signals["read late 2"]!.aborted).toBe(false)
      await navigator.navigate("/broken")
      expect(paints.at(-1)!.payload.error).toBeDefined()
      await until(() => signals["read late 2"]!.aborted)
    }))

  test.each(["its page", "a pushState entry of its page"])(
    "of an intercepting page ends when that closes to %s",
    async (to) => {
      const modal: LazyRoute = {
        ...page("index@modal-photo", "/photo/:id"),
        component: async () => ({ default: "modal", reads: LATE.reads }) as never,
        intercept: ".",
        reads: LATE.records,
      }
      const { navigator, answers, signals } = site({
        options: {
          routes: [
            { ...page("index", "/"), slots: { modal: { routes: [], intercepts: [modal] } } },
            page("photo", "/photo/:id"),
          ],
        },
      })
      answers.late = () => new Promise(() => {})
      if (to !== "its page") {
        navigator.pushState("/?tab=2", { tab: 2 })
        await Bun.sleep(5)
      }
      const { href } = location
      const under = history.state
      await navigator.navigate("/photo/1")
      expect(signals["read late 1"]!.aborted).toBe(false)
      pop(href, under)
      await until(() => signals["read late 1"]!.aborted)
    },
  )
})

describe("a prefetch", () => {
  test("sends the read beside the chunk, and once it ended the click sends nothing", async () => {
    const { navigator, log, clicked, release, shown, paints } = site()
    const hover = navigator.prefetch("/posts/2")
    await clicked()
    expect(log.toSorted()).toEqual(["chunk posts", "read post 2"])
    release()
    expect(await hover).toEqual({ type: "loaded", data: {} })
    expect(paints).toEqual([])
    await navigator.navigate("/posts/2")
    expect(log).toHaveLength(2)
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  test("sends the reads that wait for the page's code once that is there", async () => {
    const { navigator, reads, clicked, release, shown } = site({ source: LIST, post: { waits: ["search"] } })
    const hover = navigator.prefetch("/posts/2?page=3")
    await clicked()
    expect(reads()).toEqual(["read post 2"])
    release()
    await hover
    expect(reads()).toEqual(["read post 2", "read list 3"])
    await navigator.navigate("/posts/2?page=3")
    expect(reads()).toHaveLength(2)
    expect(shown()).toEqual({ posts: { post: "post 2", list: "list 3" } })
  })

  test("of the chunks alone sends no read", async () => {
    const { navigator, reads, release } = site()
    release()
    expect(await navigator.prefetch("/posts/2", { data: false })).toEqual({ type: "chunks" })
    expect(reads()).toEqual([])
  })

  test("still on its way is what the click waits for", async () => {
    const { navigator, answers, reads, release, clicked, shown } = site()
    const answer = Promise.withResolvers<string>()
    answers.post = () => answer.promise
    release()
    void navigator.prefetch("/posts/2")
    await clicked()
    const done = navigator.navigate("/posts/2")
    await Bun.sleep(10)
    answer.resolve("shared")
    await done
    expect(reads()).toEqual(["read post 2"])
    expect(shown()).toEqual({ posts: { post: "shared" } })
  })

  test("of a page a navigation is reading takes the answer of that read and sends none", async () => {
    const { navigator, answers, reads, release, clicked, shown } = site()
    const answer = Promise.withResolvers<string>()
    answers.post = () => answer.promise
    release()
    const done = navigator.navigate("/posts/2")
    await clicked()
    const hover = navigator.prefetch("/posts/2")
    await Bun.sleep(10)
    answer.resolve("shared")
    await done
    expect(await hover).toEqual({ type: "loaded", data: {} })
    expect(reads()).toEqual(["read post 2"])
    expect(shown()).toEqual({ posts: { post: "shared" } })
  })

  test.each([false, true])(
    "whose read is on its way when another page shows ends it and resolves skipped, with a click that waits for it: %p",
    async (clicks) => {
      const { navigator, answers, signals, release, clicked, paints } = site()
      answers.post = () => new Promise(() => {})
      release()
      const hover = navigator.prefetch("/posts/2")
      await clicked()
      const left = clicks ? navigator.navigate("/posts/2").catch(() => {}) : undefined
      await Bun.sleep(10)
      await navigator.navigate("/about")
      expect(await hover).toEqual({ type: "skipped" })
      await left
      expect(signals["read post 2"]!.aborted).toBe(true)
      expect(paints.map(({ route }) => route.path)).toEqual(["/about"])
    },
  )

  test.each<[what: string, set: Parameters<typeof site>[0], act: (made: Navigator) => unknown]>([
    ["middleware of the page", { post: { waits: ["middleware"] } }, () => {}],
    ["a guard", {}, (made) => made.beforeEach(() => {})],
  ])("sends no read where %s runs at the click", async (_, set, act) => {
    const { navigator, reads, release, shown } = site(set)
    act(navigator)
    release()
    expect(await navigator.prefetch("/posts/2")).toEqual({ type: "chunks" })
    expect(reads()).toEqual([])
    await navigator.navigate("/posts/2")
    expect(reads()).toEqual(["read post 2"])
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  test.each(["stays", "removes itself"])(
    "is not shown after a guard registered since, which %s, switched the tenant",
    async (guard) => {
      const { navigator, answers, reads, release, shown } = site()
      let tenant = "old"
      answers.post = () => tenant
      release()
      await navigator.prefetch("/posts/2")
      const remove = navigator.beforeEach(async () => {
        if (guard === "removes itself") remove()
        await fetch("/switch-tenant")
        tenant = "new"
      })
      await navigator.navigate("/posts/2")
      expect(reads()).toEqual(["read post 2", "read post 2"])
      expect(shown()).toEqual({ posts: { post: "new" } })
    },
  )

  test("is not shown after the middleware of another page switched the tenant and kept the page", async () => {
    let tenant = "old"
    const switches = async () => {
      await fetch("/switch-tenant")
      tenant = "new"
      return false
    }
    const closed: LazyRoute = {
      ...page("closed", "/closed"),
      component: async () => ({ default: "closed", meta: { middleware: switches } }) as never,
      waits: ["middleware"],
    }
    const { navigator, answers, release, shown } = site({ routes: [closed] })
    answers.post = () => tenant
    release()
    await navigator.prefetch("/posts/2")
    await navigator.navigate("/closed")
    await navigator.navigate("/posts/2")
    expect(shown()).toEqual({ posts: { post: "new" } })
  })

  /** Two pages whose middleware is `run`: /here, which has a load and no reads, and /closed. */
  const running = (run: () => unknown): LazyRoute[] =>
    ["here", "closed"].map((name) => ({
      ...(name === "here" ? loadPage : page)(name, `/${name}`),
      component: async () => ({ default: name, meta: { middleware: async () => run() } }) as never,
      waits: ["middleware"],
      ...(name === "here"
        ? {
            sharedLoader: async () => ({
              load: ({ depends }: LoaderContext) => {
                depends("user")
                return {}
              },
            }),
          }
        : {}),
    }))

  test("is not shown after a refresh of a key ran middleware that switched the tenant", async () => {
    let tenant = "old"
    let switches = false
    const { navigator, answers, release, shown } = site({
      routes: running(async () => {
        if (!switches) return
        await fetch("/switch-tenant")
        tenant = "new"
      }),
    })
    answers.post = () => tenant
    release()
    await navigator.navigate("/here")
    await navigator.prefetch("/posts/2")
    switches = true
    await navigator.refresh("user")
    expect(tenant).toBe("new")
    await navigator.navigate("/posts/2")
    expect(shown()).toEqual({ posts: { post: "new" } })
  })

  test.each<[what: string, answer: false | undefined]>([
    ["goes on", undefined],
    ["keeps the page", false],
  ])("is not shown when it was sent while a refresh ran middleware that %s", async (_, answer) => {
    let tenant = "old"
    let started = false
    const gate = Promise.withResolvers<void>()
    let switches = false
    const { navigator, answers, release, shown } = site({
      routes: running(async () => {
        if (!switches) return undefined
        started = true
        await gate.promise
        tenant = "new"
        return answer
      }),
    })
    answers.post = () => tenant
    release()
    await navigator.navigate("/here")
    switches = true
    const refreshed = navigator.refresh()
    await until(() => started)
    await navigator.prefetch("/posts/2")
    gate.resolve()
    await refreshed
    switches = false
    await navigator.navigate("/posts/2")
    expect(shown()).toEqual({ posts: { post: "new" } })
  })

  test.each<[what: string, to: string, options: object]>([
    ["a hash", "/#part", {}],
    ["a shallow navigation", "/?tab=1", { shallow: true }],
    ["a document it cancels", "/about", { document: true }],
  ])("is not shown after the hook of a link to %s switched the tenant", async (_, to, options) => {
    const { navigator, answers, release, shown, paints } = site()
    let tenant = "old"
    answers.post = () => tenant
    release()
    await navigator.prefetch("/posts/2")
    const linkBefore = async (nav: { cancel(): void }) => {
      if ("document" in options) nav.cancel()
      await fetch("/switch-tenant")
      tenant = "new"
    }
    await navigator.navigate(to, { ...options, linkBefore } as never)
    await until(() => tenant === "new")
    expect(paints.some(({ route }) => route.path !== "/")).toBe(false)
    await navigator.navigate("/posts/2")
    expect(shown()).toEqual({ posts: { post: "new" } })
  })

  test.each(["after it was left", "while it still runs"])(
    "is not shown to a click when middleware of a page that was left ends its switch of the tenant %s",
    async (when) => {
      let tenant = "old"
      let started = false
      const gate = Promise.withResolvers<void>()
      const { navigator, answers, release, shown } = site({
        routes: running(async () => {
          started = true
          await gate.promise
        }),
      })
      answers.post = () => tenant
      release()
      const left = navigator.navigate("/closed")
      await until(() => started)
      await navigator.navigate("/about")
      await navigator.prefetch("/posts/2")
      tenant = "new"
      if (when === "after it was left") {
        gate.resolve()
        await Bun.sleep(1)
      }
      await navigator.navigate("/posts/2")
      expect(shown()).toEqual({ posts: { post: "new" } })
      gate.resolve()
      await left
    },
  )

  test("is not shown after meta.validate of a page that was left switched the tenant", async () => {
    let tenant = "old"
    let started = false
    const gate = Promise.withResolvers<void>()
    const checked: LazyRoute = {
      ...page("checked", "/checked"),
      component: async () =>
        ({
          default: "checked",
          meta: {
            validate: async () => {
              started = true
              await gate.promise
              tenant = "new"
              return true
            },
          },
        }) as never,
      waits: ["validate"],
    }
    const { navigator, answers, release, shown } = site({ routes: [checked] })
    answers.post = () => tenant
    release()
    const left = navigator.navigate("/checked")
    await until(() => started)
    await navigator.navigate("/about")
    await navigator.prefetch("/posts/2")
    gate.resolve()
    await left
    await until(() => tenant === "new")
    await navigator.navigate("/posts/2")
    expect(shown()).toEqual({ posts: { post: "new" } })
  })

  const switching: Array<[from: string, by: "middleware" | "validate"]> = [
    ["a hover", "middleware"],
    ["a hover", "validate"],
    ["a refresh of the page on screen", "middleware"],
    ["a refresh of the page on screen", "validate"],
  ]
  test.each(switching)("%s still on its way is not joined by a page whose %s switched the tenant", async (from, by) => {
    let tenant = "old"
    const switches = async () => {
      await fetch("/switch-tenant")
      tenant = "new"
      return by === "validate" ? true : undefined
    }
    const guarded: LazyRoute = {
      ...page("guarded", "/guarded/:id"),
      component: async () => ({ default: "guarded", reads: POST.reads, meta: { [by]: switches } }) as never,
      reads: POST.records,
      waits: [by],
    }
    const { navigator, answers, reads, release, shown } = site({ routes: [guarded] })
    release()
    const refreshes = from !== "a hover"
    if (refreshes) await navigator.navigate("/posts/2")
    const before = reads().length
    const slow = Promise.withResolvers<string>()
    answers.post = () => (tenant === "old" ? slow.promise : tenant)
    const sent = refreshes ? navigator.refresh(Object.assign(() => {}, { id: "post" })) : navigator.prefetch("/posts/2")
    await until(() => reads().length > before)
    const opened = navigator.navigate("/guarded/2")
    await until(() => tenant === "new")
    await Bun.sleep(10)
    slow.resolve("old")
    await opened
    await sent
    expect(shown()).toEqual({ guarded: { post: "new" } })
    await navigator.navigate("/about")
    await navigator.navigate("/posts/2")
    expect(shown()).toEqual({ posts: { post: "new" } })
  })

  test("from a resumed page sends no read, and the click sends each once", async () => {
    const { navigator, reads, release, shown } = site({ options: { resumed: true } })
    release()
    expect(await navigator.prefetch("/posts/2")).toEqual({ type: "chunks" })
    expect(reads()).toEqual([])
    await navigator.navigate("/posts/2")
    expect(reads()).toEqual(["read post 2"])
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  test.each<[what: string, act: (made: Navigator) => unknown]>([
    ["a drop of the data", () => getCacheDropper()!()],
    ["another page showed", (made) => made.navigate("/about")],
    ["a refresh of its handler", (made) => made.refresh(Object.assign(() => {}, { id: "post" }))],
  ])("is read again after %s", async (_, act) => {
    const { navigator, reads, release } = site()
    release()
    await navigator.prefetch("/posts/2")
    await act(navigator)
    await navigator.navigate("/posts/2")
    expect(reads()).toEqual(["read post 2", "read post 2"])
  })

  test("keeps a redirect of a read as its result, and the click follows it", async () => {
    const away = Object.assign(
      async () => {
        throw redirect("/about")
      },
      { id: "away" },
    )
    const { navigator, paints, release } = site({
      source: reading({ away: read(away) }, { away: { h: "away", code: true } }),
    })
    release()
    expect(await navigator.prefetch("/posts/2")).toEqual({ type: "redirect", location: "/about" })
    expect([paints.length, location.href]).toEqual([0, "http://localhost/"])
    await navigator.navigate("/posts/2")
    expect(paints.at(-1)!.route.path).toBe("/about")
  })

  test.each(["before", "after"])("that fails %s the click shows nothing, and the click asks again", async (when) => {
    const { navigator, answers, reads, clicked, release, shown, paints } = site({ options: { errorPage: "E" } })
    const first = Promise.withResolvers<string>()
    first.promise.catch(() => {})
    let asked = 0
    answers.post = () => (++asked === 1 ? first.promise : "again")
    release()
    const hover = navigator.prefetch("/posts/2")
    await clicked()
    if (when === "before") {
      first.reject(new TypeError("offline"))
      expect(await hover).toMatchObject({ type: "error" })
    }
    const done = navigator.navigate("/posts/2")
    await Bun.sleep(10)
    first.reject(new TypeError("offline"))
    await done
    expect(reads()).toEqual(["read post 2", "read post 2"])
    expect(shown()).toEqual({ posts: { post: "again" } })
    expect(paints.some(({ payload }) => payload.error !== undefined)).toBe(false)
  })

  describe("of a page whose old value is kept", () => {
    /** /posts/2 was shown and left; `next` holds what the read answers from the second time on. */
    async function visited(source = POST, next: Array<unknown> = [], set: Parameters<typeof site>[0] = {}) {
      const made = site({ source, ...set })
      let asked = 0
      made.answers.post = () => {
        const count = ++asked
        return count > 1 && count - 2 < next.length ? next[count - 2] : `answer ${count}`
      }
      made.release()
      await made.navigator.navigate("/posts/2")
      await Bun.sleep(5)
      await made.navigator.navigate("/about")
      await Bun.sleep(5)
      const posts = () => made.reads().filter((entry) => entry === "read post 2")
      const post = () => (made.shown() as Record<string, { post: unknown }>).posts!.post
      return { ...made, posts, post }
    }

    test("shows what a finished hover got, and sends nothing", async () => {
      const { navigator, posts, post, paints } = await visited()
      await navigator.prefetch("/posts/2")
      expect(posts()).toHaveLength(2)
      const before = paints.length
      await navigator.navigate("/posts/2")
      expect(post()).toBe("answer 2")
      await Bun.sleep(20)
      expect(posts()).toHaveLength(2)
      expect(paints).toHaveLength(before + 1)
    })

    test("shows the old value while the hover is on its way, then what that gets", async () => {
      const answer = Promise.withResolvers<string>()
      const { navigator, signals, posts, post } = await visited(POST, [answer.promise])
      void navigator.prefetch("/posts/2")
      await until(() => posts().length === 2)
      await navigator.navigate("/posts/2")
      expect(post()).toBe("answer 1")
      await Bun.sleep(20)
      expect(signals["read post 2"]!.aborted).toBe(false)
      expect(posts()).toHaveLength(2)
      answer.resolve("shared")
      await until(() => post() === "shared")
      expect(posts()).toHaveLength(2)
    })

    test("ends the request it took over from the hover when the page is left", async () => {
      const { navigator, signals, posts } = await visited(POST, [new Promise(() => {})])
      void navigator.prefetch("/posts/2")
      await until(() => posts().length === 2)
      await navigator.navigate("/posts/2")
      await Bun.sleep(20)
      expect(signals["read post 2"]!.aborted).toBe(false)
      await navigator.navigate("/about")
      expect(signals["read post 2"]!.aborted).toBe(true)
      expect(posts()).toHaveLength(2)
    })

    test("takes a lazy read from the hover too, finished or on its way", async () => {
      const { navigator, answers, reads, post, shown } = await visited(LATE)
      const late = () => {
        const settled = settledOf((shown() as Record<string, { late: Promise<unknown> }>).posts!.late)
        return settled?.status === "fulfilled" ? settled.value : undefined
      }
      const answer = Promise.withResolvers<string>()
      answers.late = () => answer.promise
      await navigator.prefetch("/posts/2")
      await navigator.navigate("/posts/2")
      expect([post(), late()]).toEqual(["answer 2", "late 2"])
      answer.resolve("late again")
      await until(() => late() === "late again")
      await navigator.navigate("/about")
      answers.late = () => "late at last"
      await navigator.prefetch("/posts/2")
      await Bun.sleep(5)
      await navigator.navigate("/posts/2")
      expect(await (shown() as Record<string, { late: Promise<unknown> }>).posts!.late).toBe("late at last")
      await Bun.sleep(20)
      expect(reads().toSorted()).toEqual([...Array(3).fill("read late 2"), ...Array(3).fill("read post 2")])
    })

    test.each<[what: string, when: string, error: () => unknown]>([
      ["is refused", "before", () => createError({ status: 403 })],
      ["is refused", "after", () => createError({ status: 403 })],
      ["fails", "before", () => new TypeError("offline")],
      ["fails", "after", () => new TypeError("offline")],
    ])("asks once more where the hover %s %s the click", async (what, when, error) => {
      const answer = Promise.withResolvers<string>()
      answer.promise.catch(() => {})
      const { navigator, posts, post, paints } = await visited(POST, [answer.promise])
      const hover = navigator.prefetch("/posts/2")
      await until(() => posts().length === 2)
      if (when === "before") {
        answer.reject(error())
        expect(await hover).toMatchObject({ type: "error" })
      }
      await navigator.navigate("/posts/2")
      if (when === "after" || what === "fails") expect(post()).toBe("answer 1")
      answer.reject(error())
      await until(() => post() === "answer 3")
      await Bun.sleep(20)
      expect(posts()).toHaveLength(3)
      expect(paints.some(({ payload }) => payload.error !== undefined)).toBe(false)
    })

    test("asks again after a guard registered since switched the tenant", async () => {
      const { navigator, answers, posts, post } = await visited()
      let tenant = "old"
      answers.post = () => tenant
      await navigator.prefetch("/posts/2")
      const remove = navigator.beforeEach(async () => {
        remove()
        await fetch("/switch-tenant")
        tenant = "new"
      })
      await navigator.navigate("/posts/2")
      expect(post()).toBe("answer 1")
      await until(() => post() === "new")
      expect(posts()).toHaveLength(3)
    })

    const boundary = { error: async () => ({ default: "boundary" }) as never }
    const beside: LazyRoute = {
      ...page("posts@side", "/posts/:id"),
      component: async () => ({ default: "side", reads: LIST.reads }) as never,
      reads: LIST.records,
    }
    const slot = (more: Partial<LazyRoute>) => ({ slots: { side: { routes: [{ ...beside, ...more }] } } })
    const ends: Array<[where: string, source: typeof POST, more: Partial<LazyRoute>, shows: string]> = [
      ["the error page", LIST, {}, "error"],
      ["the page's error component", LIST, boundary, "boundary"],
      ["the error page for a slot", plain("who"), slot({}), "error"],
      ["the error component of a slot", plain("who"), slot(boundary), "slotErrors"],
    ]
    test.each(ends)("ends the request it took over once %s shows", (_, source, more, shows) =>
      quiet(async () => {
        const { navigator, answers, signals, posts, reads, paints } = await visited(source, [new Promise(() => {})], {
          post: { more },
          options: { errorPage: "E" },
        })
        const lists = () => reads().filter((entry) => entry === "read list 3")
        answers.list = () => {
          throw createError({ status: 500 })
        }
        void navigator.prefetch("/posts/2?page=3")
        await until(() => posts().length === 2 && lists().length === 1)
        await Bun.sleep(5)
        await navigator.navigate("/posts/2?page=3")
        expect((paints.at(-1)!.payload as unknown as Record<string, unknown>)[shows]).toBeDefined()
        expect(signals["read post 2"]!.aborted).toBe(true)
        expect([posts().length, lists().length]).toEqual([2, 2])
      }),
    )

    test("leaves the request to the hover when its navigation is abandoned, and ends it with the hover", async () => {
      const { navigator, answers, signals, reads } = await visited(LIST, [new Promise(() => {})])
      answers.list = () => new Promise(() => {})
      void navigator.prefetch("/posts/2?page=3")
      await until(() => reads().length === 4)
      const left = navigator.navigate("/posts/2?page=3")
      await Bun.sleep(20)
      const next = navigator.navigate("/")
      const aborted = () => ["read post 2", "read list 3"].map((name) => signals[name]!.aborted)
      expect(aborted()).toEqual([false, false])
      await Promise.all([left, next])
      expect(aborted()).toEqual([true, true])
      expect(reads()).toHaveLength(4)
    })
  })

  test("is not aborted by a click that leaves for another link", async () => {
    const { navigator, answers, signals, reads, clicked, release, shown } = site()
    const answer = Promise.withResolvers<string>()
    answers.post = (input) => (input?.id === "2" ? answer.promise : new Promise(() => {}))
    void navigator.prefetch("/posts/2")
    await clicked()
    const left = navigator.navigate("/posts/2")
    const other = navigator.navigate("/posts/3")
    await until(() => reads().length === 2)
    expect(signals["read post 2"]!.aborted).toBe(false)
    const done = navigator.navigate("/posts/2")
    expect(signals["read post 3"]!.aborted).toBe(true)
    release()
    answer.resolve("shared")
    await Promise.all([left, other, done])
    expect(reads()).toEqual(["read post 2", "read post 3"])
    expect(shown()).toEqual({ posts: { post: "shared" } })
  })
})

describe("a refresh", () => {
  test("asks past the browser's HTTP cache, which a click does not", async () => {
    const { navigator, caches, release } = site()
    release()
    await navigator.navigate("/posts/2")
    await navigator.refresh()
    await navigator.refresh(Object.assign(() => {}, { id: "post" }))
    expect(caches).toEqual([undefined, "no-cache", "no-cache"])
  })

  test("a page that opens after a drop asks past the cache once, for what it asked before and for what it did not", async () => {
    const { navigator, caches, release } = site({ options: { data: { staleReload: "blocking" } } })
    release()
    await navigator.navigate("/posts/2")
    getCacheDropper()!()
    for (const path of ["/about", "/posts/2", "/about", "/posts/2", "/posts/3"]) await navigator.navigate(path)
    expect(caches).toEqual([undefined, "no-cache", undefined, "no-cache"])
  })

  test("a drop before the first navigation counts", async () => {
    const { navigator, caches, release } = site()
    release()
    getCacheDropper()!()
    await navigator.navigate("/posts/2")
    expect(caches).toEqual(["no-cache"])
  })

  test("a read sent again for a drop while its page waited goes past the cache", async () => {
    const { navigator, caches, clicked, release } = site()
    const done = navigator.navigate("/posts/2")
    await clicked()
    getCacheDropper()!()
    release()
    await done
    expect(caches).toEqual([undefined, "no-cache"])
  })

  test("a navigation with refreshAll, and the redirect of a handler, ask past the cache", async () => {
    const { navigator, caches, clicked, release } = site()
    const done = navigator.navigate("/posts/2", { refreshAll: true })
    await clicked()
    release()
    await done
    await navigator.navigate("/about")
    await functionPageOf(navigator)!.openRedirect!("/posts/2", {})
    expect(caches).toEqual(["no-cache", "no-cache"])
  })

  test("of a handler gives the page the status of its new answer", async () => {
    const { navigator, statuses, paints, release } = site()
    const post = Object.assign(() => {}, { id: "post" })
    const status = () => paints.at(-1)!.payload.status
    release()
    await navigator.navigate("/posts/2")
    expect(status()).toBeUndefined()
    statuses.post = 202
    await navigator.refresh(post)
    expect(status()).toBe(202)
    statuses.post = 200
    await navigator.refresh(post)
    expect(status()).toBeUndefined()
  })

  test("of a handler keeps the status another read gave the page", async () => {
    const { navigator, statuses, paints, release } = site({ source: LIST })
    release()
    statuses.list = 203
    await navigator.navigate("/posts/2")
    await navigator.refresh(Object.assign(() => {}, { id: "post" }))
    expect(paints.at(-1)!.payload.status).toBe(203)
  })

  test("takes the value a handler primed with no request, unless the data was dropped since", async () => {
    const { navigator, reads, release, shown } = site()
    release()
    await navigator.navigate("/posts/2")
    const prime = () => primeReads([[asyncDataKey({ id: "post" }, { id: "2" }), "primed"]], primedEpoch())
    prime()
    await navigator.refresh()
    expect(reads()).toHaveLength(1)
    expect(shown()).toEqual({ posts: { post: "primed" } })
    prime()
    getCacheDropper()!()
    await navigator.refresh()
    expect(reads()).toHaveLength(2)
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })
})

describe("a navigation that does not show its page", () => {
  test("aborts what it sent when a newer one replaces it, and keeps none of it", async () => {
    const { navigator, signals, reads, clicked, release, shown, answers } = site()
    let count = 0
    answers.post = () => (++count === 1 ? new Promise(() => {}) : `answer ${count}`)
    const left = navigator.navigate("/posts/2")
    await clicked()
    const next = navigator.navigate("/about")
    expect(signals["read post 2"]!.aborted).toBe(true)
    release()
    await Promise.all([left, next])
    expect(shown()).toBeUndefined()
    await navigator.navigate("/posts/2")
    expect(reads()).toEqual(["read post 2", "read post 2"])
    expect(shown()).toEqual({ posts: { post: "answer 2" } })
  })

  test("aborts what it sent when a guard cancels it", async () => {
    const { navigator, answers, signals, reads, paints, clicked, release } = site()
    answers.post = () => new Promise(() => {})
    const done = navigator.navigate("/posts/2")
    await clicked()
    navigator.beforeEach(() => false)
    release()
    await done
    expect(signals["read post 2"]!.aborted).toBe(true)
    expect(reads()).toHaveLength(1)
    expect(paints).toEqual([])
  })

  test("aborts what it sent when a load leaves for another page", async () => {
    const { navigator, answers, signals, paints, release } = site({
      post: {
        more: {
          hasLoader: true,
          sharedLoader: async () => ({
            load: () => {
              throw redirect("/about")
            },
          }),
        },
      },
    })
    answers.post = () => new Promise(() => {})
    release()
    await navigator.navigate("/posts/2")
    expect(paints.at(-1)!.route.path).toBe("/about")
    expect(signals["read post 2"]!.aborted).toBe(true)
  })

  test("asks again for what was sent before a drop of the data", async () => {
    const { navigator, answers, reads, clicked, release, shown } = site()
    let answer = "before"
    answers.post = () => answer
    const done = navigator.navigate("/posts/2")
    await clicked()
    getCacheDropper()!()
    answer = "after"
    release()
    await done
    expect(reads()).toHaveLength(2)
    expect(shown()).toEqual({ posts: { post: "after" } })
  })
})

describe("a thenable that runs its query at then", () => {
  const lazy = (answer: unknown) => {
    const query = { runs: 0 }
    Object.defineProperty(query, "then", {
      value(done: (answer: unknown) => void) {
        query.runs++
        done(answer)
      },
    })
    return query
  }

  test.each<[what: string, answer: unknown, set: (made: Navigator, given: () => never) => unknown]>([
    ["a guard", undefined, (made, given) => made.beforeEach(given)],
    ["a blocker", false, (made, given) => made.block(given)],
  ])("runs once from %s", async (_, answer, set) => {
    const { navigator, paints } = site()
    const query = lazy(answer)
    set(navigator, () => query as never)
    await navigator.navigate("/about")
    expect(paints.at(-1)!.route.path).toBe("/about")
    expect(query.runs).toBe(1)
  })

  test("runs once from the middleware and once from the meta.validate of a page", async () => {
    const queries = [lazy(undefined), lazy(true)]
    const asking: LazyRoute = {
      ...page("asking", "/asking"),
      component: async () =>
        ({
          default: "asking",
          meta: { middleware: () => queries[0], validate: () => queries[1] },
        }) as never,
      waits: ["middleware", "validate"],
    }
    const { navigator, paints } = site({ routes: [asking] })
    await navigator.navigate("/asking")
    expect(paints.at(-1)!.route.path).toBe("/asking")
    expect(queries.map(({ runs }) => runs)).toEqual([1, 1])
  })

  test("is left alone from a hook before a navigation, which nothing waits for", async () => {
    const { navigator, paints } = site()
    const query = lazy(undefined)
    navigator.onBeforeNavigate(() => query as never)
    await navigator.navigate("/about")
    expect(paints.at(-1)!.route.path).toBe("/about")
    expect(query.runs).toBe(0)
  })
})

describe("route middleware that says readsWait: false", () => {
  type Options = NonNullable<Parameters<typeof site>[0]>
  type App = ReturnType<typeof testApp>
  const declared = (run: Middleware) => defineRouteMiddleware(run, { readsWait: false })
  const own = (middleware: Middleware | Middleware[]): Options => ({ post: { module: { meta: { middleware } } } })

  const places: Array<[where: string, set: (middleware: Middleware, app: App) => Options]> = [
    ["in the meta.middleware of the page", (middleware) => own([middleware])],
    ["alone in its meta.middleware", (middleware) => own(middleware)],
    ["in a _meta.ts", (middleware) => ({ post: { more: { folderConfig: [async () => ({ meta: { middleware } })] } } })],
    [
      "in a module's file",
      (middleware) => ({
        options: { middleware: [{ name: "m", readsWait: false, load: async () => ({ default: middleware }) }] },
      }),
    ],
    [
      "in a plugin",
      (middleware, app) => {
        addRouteMiddleware(middleware, { app })
        return {}
      },
    ],
  ]
  const placed = (set: (typeof places)[number][1], middleware: Middleware) => {
    const app = testApp()
    const options = set(middleware, app)
    return site({ ...options, options: { ...options.options, app } })
  }

  test.each(places)("%s: a click sends the read beside the chunk, before the middleware ended", async (_, set) => {
    const gate = Promise.withResolvers<void>()
    const { navigator, log, clicked, release, shown, paints } = placed(
      set,
      declared(async () => {
        log.push("middleware")
        await gate.promise
      }),
    )
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(log.toSorted()).toEqual(["chunk posts", "read post 2"])
    release()
    await until(() => log.includes("middleware"))
    expect(paints).toEqual([])
    gate.resolve()
    await done
    expect(log).toHaveLength(3)
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  test.each(places)("%s: after a finished hover the click sends nothing", async (_, set) => {
    let runs = 0
    const { navigator, reads, release, shown } = placed(
      set,
      declared(async () => {
        runs++
        await Bun.sleep(5)
      }),
    )
    release()
    expect(await navigator.prefetch("/posts/2")).toMatchObject({ type: "loaded" })
    expect([runs, reads()]).toEqual([0, ["read post 2"]])
    await navigator.navigate("/posts/2")
    expect([runs, reads()]).toEqual([1, ["read post 2"]])
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  /** A page a click opens in a slot of the page on screen, whose middleware is `run`. */
  const intercepting = (run: Middleware) => {
    const gate = Promise.withResolvers<void>()
    const modal: LazyRoute = {
      ...page("index@modal-photo", "/photo/:id"),
      component: async () => {
        await gate.promise
        return { default: "modal", reads: POST.reads, meta: { middleware: declared(run) } } as never
      },
      intercept: ".",
      reads: POST.records,
    }
    const made = site({
      options: {
        routes: [
          { ...page("index", "/"), slots: { modal: { routes: [], intercepts: [modal] } } },
          page("photo", "/photo/:id"),
        ],
      },
    })
    return { ...made, gate }
  }

  test("an intercepted click sends the read beside the chunk", async () => {
    const { navigator, reads, gate, paints } = intercepting(() => {})
    const done = navigator.navigate("/photo/1")
    await until(() => reads().length === 1)
    gate.resolve()
    await done
    expect(reads()).toEqual(["read post 1"])
    expect(paints.at(-1)!.payload.reads).toEqual({ "index@modal-photo": { post: "post 1" } })
  })

  test("an intercepted click its middleware cancels lets go of what it sent", async () => {
    const { navigator, answers, reads, signals, gate, paints } = intercepting(() => false)
    answers.post = () => new Promise(() => {})
    const done = navigator.navigate("/photo/1")
    await until(() => reads().length === 1)
    gate.resolve()
    await done
    expect(signals["read post 1"]!.aborted).toBe(true)
    expect(paints).toEqual([])
  })

  const refusals: Array<[what: string, refuse: () => unknown]> = [
    ["a redirect", () => redirect("/about")],
    ["false", () => false],
    [
      "a throw",
      () => {
        throw createError({ status: 403 })
      },
    ],
  ]
  test.each(refusals)("%s ends what the click sent, shows none of it, and a later visit asks again", (_, refuse) =>
    quiet(async () => {
      let refuses = true
      const { navigator, answers, signals, reads, clicked, release, shown, paints } = site({
        ...own(declared(() => (refuses ? refuse() : undefined))),
        options: { errorPage: "E" },
      })
      answers.post = () => (refuses ? new Promise(() => {}) : "allowed")
      const done = navigator.navigate("/posts/2")
      await clicked()
      const sent = signals["read post 2"]!
      release()
      await done
      expect(sent.aborted).toBe(true)
      expect(JSON.stringify(paints.map(({ payload }) => payload.reads ?? {}))).not.toContain("post")
      refuses = false
      await navigator.navigate("/posts/2")
      expect(reads()).toEqual(["read post 2", "read post 2"])
      expect(shown()).toEqual({ posts: { post: "allowed" } })
    }),
  )

  test.each(refusals)(
    "after %s nothing of a finished hover is on screen, and only a cancelled click leaves it for the next one",
    (what, refuse) =>
      quiet(async () => {
        let refuses = true
        const { navigator, answers, reads, release, shown, paints } = site({
          ...own(declared(() => (refuses ? refuse() : undefined))),
          options: { errorPage: "E" },
        })
        let count = 0
        answers.post = () => `answer ${++count}`
        release()
        await navigator.prefetch("/posts/2")
        await navigator.navigate("/posts/2")
        expect(JSON.stringify(paints.map(({ payload }) => payload.reads ?? {}))).not.toContain("answer")
        refuses = false
        await navigator.navigate("/posts/2")
        const asked = what === "false" ? 1 : 2
        expect(reads()).toHaveLength(asked)
        expect(shown()).toEqual({ posts: { post: `answer ${asked}` } })
      }),
  )

  const others: Array<
    [what: string, set: (free: Middleware, app: App) => Options, act?: (made: Navigator) => unknown]
  > = [
    [
      "another middleware of the page",
      (free) => ({ post: { waits: ["middleware"], module: { meta: { middleware: [free, () => {}] } } } }),
    ],
    [
      "a module's middleware",
      (free) => ({
        options: {
          middleware: [
            { name: "free", readsWait: false, load: async () => ({ default: free }) },
            { name: "m", load: async () => ({ default: () => {} }) },
          ],
        },
      }),
    ],
    [
      "a middleware of a plugin",
      (free, app) => {
        addRouteMiddleware(free, { app })
        addRouteMiddleware(() => {}, { app })
        return {}
      },
    ],
    ["meta.validate", (free) => ({ post: { waits: ["validate"], module: { meta: { middleware: free } } } })],
    [
      "a page:beforeNavigate hook",
      (free, app) => {
        app.hooks!.hook("page:beforeNavigate", () => {})
        return own(free)
      },
    ],
    ["a guard", own, (made) => made.beforeEach(() => {})],
    ["a blocker", own, (made) => made.block(() => false)],
    ["a leave guard", own, (made) => made.routeGuard("leave", "index", () => {})],
    ["an update guard", own, (made) => made.routeGuard("update", "index", () => {})],
    ["onBeforeNavigate", own, (made) => made.onBeforeNavigate(() => {})],
  ]
  // A test function with more parameters than its row has values gets `done` for the next one.
  test.each(others.map(([what, set, act = () => {}]) => [what, set, act] as const))(
    "beside %s does not free the reads: they leave after the chunk, and a hover gets the code alone",
    async (_, set, act) => {
      const { navigator, log, reads, clicked, release, shown } = placed(
        set,
        declared(() => {}),
      )
      act(navigator)
      const done = navigator.navigate("/posts/2")
      await clicked()
      expect(log).toEqual(["chunk posts"])
      release()
      await done
      expect(log).toEqual(["chunk posts", "read post 2"])
      expect(shown()).toEqual({ posts: { post: "post 2" } })
      await navigator.navigate("/about")
      expect(await navigator.prefetch("/posts/3")).toEqual({ type: "chunks" })
      expect(reads()).toEqual(["read post 2"])
    },
  )

  test.each([
    ["holds its own reads alone", ["middleware"], false, ["read post 2"]],
    ["that says so too holds none", [], true, ["read post 2", "read who"]],
  ] as const)("on a page with a slot, middleware of the slot page %s", async (_, waits, free, early) => {
    const { reads: own, records } = plain("who")
    const side: LazyRoute = {
      ...page("posts@side", "/posts/:id"),
      component: async () =>
        ({ default: "side", reads: own, meta: { middleware: free ? declared(() => {}) : () => {} } }) as never,
      reads: records,
      waits: [...waits],
    }
    const { navigator, clicked, release, reads } = site({
      post: { module: { meta: { middleware: declared(() => {}) } }, more: { slots: { side: { routes: [side] } } } },
    })
    const done = navigator.navigate("/posts/2")
    await clicked()
    expect(reads().toSorted()).toEqual([...early])
    release()
    await done
    expect(reads().toSorted()).toEqual(["read post 2", "read who"])
  })

  test("the function decides at run time: a page whose record says no read waits asks again after one that says nothing", async () => {
    let tenant = "old"
    const plainMiddleware = async () => {
      await fetch("/switch-tenant")
      tenant = "new"
    }
    const { navigator, answers, reads, caches, release, shown } = site(own(plainMiddleware))
    answers.post = () => tenant
    release()
    await navigator.navigate("/posts/2")
    expect(reads()).toEqual(["read post 2", "read post 2"])
    expect(caches).toEqual([undefined, "no-cache"])
    expect(shown()).toEqual({ posts: { post: "new" } })
  })

  test("a page whose record says its reads wait asks once, through the browser's HTTP cache", async () => {
    const { navigator, reads, caches, release } = site({
      post: { waits: ["middleware"], module: { meta: { middleware: () => {} } } },
    })
    release()
    await navigator.navigate("/posts/2")
    await navigator.navigate("/posts/3")
    expect(reads()).toEqual(["read post 2", "read post 3"])
    expect(caches).toEqual([undefined, undefined])
  })

  const drops: Array<[by: string, drop: (app: App) => unknown]> = [
    ["refreshData()", () => void refreshData()],
    ["a cookie", (app) => useCookie("tenant", { app }).set("new")],
    ["a $fetch that is not a GET", () => createFetch()("/switch-tenant", { method: "POST" })],
  ]
  const moments = ["a finished hover", "a hover on its way", "the click"] as const
  test.each(drops.flatMap(([by, drop]) => moments.map((from) => [by, from, drop] as const)))(
    "that changes who asks and drops the data by %s: what %s sent is asked again, and only the new answer shows",
    async (_, from, drop) => {
      const app = testApp({ cookies: createDocumentCookieJar({ cookie: "" }) })
      let tenant = "old"
      const change = declared(async () => {
        if (tenant === "new") return
        tenant = "new"
        await drop(app)
      })
      const { navigator, answers, reads, clicked, release, shown, paints } = site({ ...own(change), options: { app } })
      setNavigateTarget({ navigator, href: String, origin: location.origin })
      const slow = Promise.withResolvers<string>()
      answers.post = () => (tenant === "new" ? "new" : from === "a finished hover" ? "old" : slow.promise)
      if (from !== "the click") {
        const hover = navigator.prefetch("/posts/2")
        await clicked()
        release()
        if (from === "a finished hover") await hover
      }
      const done = navigator.navigate("/posts/2")
      await clicked()
      release()
      await until(() => tenant === "new")
      await Bun.sleep(10)
      slow.resolve("old")
      await done
      await Bun.sleep(10)
      expect(reads()).toEqual(["read post 2", "read post 2"])
      expect(shown()).toEqual({ posts: { post: "new" } })
      await navigator.navigate("/about")
      await navigator.navigate("/posts/2")
      expect(JSON.stringify(paints.map(({ payload }) => payload.reads))).not.toContain("old")
    },
  )

  test("of a page whose URL has a query the payload list does not name reads its own values, before the page's code is there", async () => {
    setBuildId("b1")
    const { navigator, reads, clicked, release, shown } = site({
      post: { known: { middleware: true }, module: { meta: { middleware: declared(() => {}) } } },
      options: {
        paths: { ...emptyClientPaths(), payloads: true },
        fetch: async () => jsonResponse({ buildId: "b1", paths: ["/posts/2"] }),
      },
    })
    const done = navigator.navigate("/posts/2?utm=1")
    await clicked()
    expect(reads()).toEqual(["read post 2"])
    release()
    await done
    expect(reads()).toEqual(["read post 2"])
    expect(shown()).toEqual({ posts: { post: "post 2" } })
  })

  test("of a page with a payload file sends no read", async () => {
    setBuildId("b1")
    const { navigator, reads, release, shown } = site({
      post: { known: { middleware: true }, module: { meta: { middleware: declared(() => {}) } } },
      options: {
        paths: { ...emptyClientPaths(), payloads: true },
        fetch: async (input) =>
          String(input).includes("_payloads.json")
            ? jsonResponse({ buildId: "b1", paths: ["/posts/2"] })
            : jsonResponse({ route: "posts", data: {}, reads: { posts: { post: "built" } }, state: {}, buildId: "b1" }),
      },
    })
    release()
    await navigator.navigate("/posts/2")
    expect(reads()).toEqual([])
    expect(shown()).toEqual({ posts: { post: "built" } })
  })
})
