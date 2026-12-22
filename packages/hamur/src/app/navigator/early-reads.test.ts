import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { ClientContext } from "../../adapter/types.ts"
import type { KnownMeta, ReadRecord, ReadWait } from "../../shared/page-reads.ts"
import { parse, stringify } from "../../shared/serialize.ts"
import { emptyClientPaths } from "../client-paths.ts"
import { asyncDataKey } from "../async-data.ts"
import { getCacheDropper, setBuildId } from "../data.ts"
import { primedEpoch, primeReads } from "../function-page.ts"
import { param, read, searchParam, type Reads } from "../read.ts"
import { redirect } from "../redirect.ts"
import type { LayoutLoader, LazyRoute } from "../routes.ts"
import { setSearchCodec } from "../search-codec.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import { functionPageOf, type Navigator, type NavigatorOptions } from "./index.ts"
import { addRouteMiddleware } from "../middleware.ts"
import type { LoaderContext } from "../loader.ts"
import { install, jsonResponse, makeNavigator, page, root, testApp, uninstall, until } from "./test-helpers.ts"

let navigator: Navigator | undefined
const nativeFetch = globalThis.fetch
beforeEach(install)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
  globalThis.fetch = nativeFetch
  setBuildId(undefined)
  setSearchCodec(undefined)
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
      ...page(name, `/${name}`, name === "here"),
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
