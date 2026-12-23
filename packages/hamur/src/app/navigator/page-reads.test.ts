import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import type { GetCachedData, GetCachedDataCause } from "../../adapter/api.ts"
import { defaultGetCachedData, keepCached, refreshCached } from "../../adapter/async-data.ts"
import { dataOfLevel } from "../../adapter/reads.ts"
import type { ClientContext, PageMeta } from "../../adapter/types.ts"
import { settledOf } from "../../shared/deferred.ts"
import type { ReadRecord } from "../../shared/page-reads.ts"
import { asyncDataKey, type AsyncDataOptions } from "../async-data.ts"
import { emptyClientPaths } from "../client-paths.ts"
import { cacheDrops, getCacheDropper, setBuildId, setPrerenderedData } from "../data.ts"
import { deciding } from "../deciding.ts"
import { createError } from "../error.ts"
import { automatically } from "../online.ts"
import type { Middleware } from "../middleware.ts"
import { setPageLayout } from "../page-layout.ts"
import { param, read, searchParam, type ReadContext, type Reads } from "../read.ts"
import { redirect, rewrite } from "../redirect.ts"
import { statusNote } from "../reads.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import { defineMiddleware } from "../server-function.ts"
import { startReads } from "../start-reads.ts"
import { createRouteTable, slotLoads, type LayoutLoader, type LazyRoute } from "../routes.ts"
import { defineHandler, nameServerFunction } from "../../runtime/function.ts"
import { createAppHandler } from "../../runtime/handler.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import {
  bindNavigator,
  documentListeners,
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
beforeEach(install)
beforeEach(() =>
  bindNavigator((made) => {
    navigator = made
  }),
)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
})

interface Call {
  id: string
  input: unknown
  signal: AbortSignal
}

/** `records` of handlers whose stub has middleware: each is called through the page's module, where the test has its function. */
const throughModule = (records: Record<string, ReadRecord>): Record<string, ReadRecord> =>
  Object.fromEntries(Object.entries(records).map(([name, record]) => [name, { ...record, code: true }]))

/** Pages that read, with the calls their handlers got; `answers` replaces what a handler gives. */
function site(
  options: {
    meta?: PageMeta
    module?: object
    /** The `head` of the page's load file, which a navigation asks after the reads. */
    head?: () => unknown
    /** The pending component of the slot page. */
    pending?: boolean
    payload?: object
    navigator?: Partial<NavigatorOptions>
    data?: NavigatorOptions["data"]
    /** The query the first page is opened with. */
    search?: Record<string, string>
    /** The first page. */
    first?: { name: string; path: string; params: Record<string, string> }
    routes?: LazyRoute[]
  } = {},
) {
  const calls: Call[] = []
  const answers: Record<string, (input: { id?: string; page?: string }, signal: AbortSignal) => unknown> = {}
  const handler = (id: string) =>
    Object.assign(
      async (input?: unknown, init?: unknown) => {
        const { signal } = init as { signal: AbortSignal }
        calls.push({ id, input, signal })
        const answer = answers[id]
        return answer
          ? answer(input as { id?: string; page?: string }, signal)
          : [id, ...Object.values(input ?? {})].join(" ")
      },
      { id },
    )
  const post = {
    reads: {
      post: read(handler("post"), { id: param("id") }),
      list: read(handler("list"), { page: searchParam("page") }),
    },
    records: { post: { h: "post", i: { id: { "~p": "id" } } }, list: { h: "list", i: { page: { "~s": "page" } } } },
  }
  const side = { reads: { who: read(handler("who")) }, records: { who: { h: "who" } } }
  const team = { reads: { team: read(handler("team")) }, records: { team: { h: "team" } } }
  const twice = {
    reads: { again: read(handler("team")), who: side.reads.who },
    records: { again: { h: "team" }, who: { h: "who" } },
  }
  const reading = (
    route: LazyRoute,
    { reads, records }: { reads: Reads; records: Record<string, ReadRecord> },
    more: object = {},
  ): LazyRoute => ({
    ...route,
    component: async () => ({ default: route.name, reads, ...more }),
    reads: throughModule(records),
  })
  const failing = (name: string): LazyRoute => ({
    ...loadPage(name, `/${name}`),
    sharedLoader: async () => ({
      load: () => {
        throw createError({ status: 503 })
      },
    }),
  })
  /** A load that writes, which drops the cache, and then leaves for /about. */
  const writes: Pick<LazyRoute, "hasLoader" | "sharedLoader"> = {
    hasLoader: true,
    sharedLoader: async () => ({
      load: async () => {
        await Bun.sleep(5)
        getCacheDropper()!()
        throw redirect("/about")
      },
    }),
  }
  const beside = (name: string, more: Partial<LazyRoute> = {}): LazyRoute => ({
    ...page(name, `/${name}`),
    component: async () => ({ default: name, meta: { layout: false } }),
    slots: { side: { routes: [{ ...reading(page(`${name}@side`, `/${name}`), side), ...writes, ...more }] } },
  })
  const module = { meta: options.meta ?? {}, ...options.module }
  const posts: LazyRoute = {
    ...reading(loadPage("posts-id", "/posts/:id"), post, module),
    sharedLoader: async () => ({
      load: () => ({ user: "ada" }),
      ...(options.head ? { head: options.head as never } : {}),
    }),
    slots: {
      side: {
        routes: [
          {
            ...reading(page("posts-id@side", "/posts/:id"), side),
            ...(options.pending ? { pending: async () => ({ default: "wait" }) } : {}),
          },
        ],
      },
    },
  }
  const layout: LayoutLoader = Object.assign(async () => ({ default: "layout", reads: team.reads }), {
    reads: throughModule(team.records),
  })
  const levels: Array<[id: string, reads: Reads]> = [
    ["layout:default", team.reads],
    ["posts-id", post.reads],
    ["posts-id@side", side.reads],
  ]
  const { search = {}, first = { name: "posts-id", path: "/posts/1", params: { id: "1" } } } = options
  const query = options.search ? `?${new URLSearchParams(search)}` : ""
  history.replaceState(null, "", `${options.navigator?.baseURL?.replace(/\/$/, "") ?? ""}${first.path}${query}`)
  const paints: ClientContext[] = []
  const made = makeNavigator({
    root,
    routes: [
      posts,
      page("about", "/about"),
      reading(page("twice", "/twice"), twice),
      { ...failing("covered"), error: async () => ({ default: "boundary" }) },
      failing("down"),
      {
        ...reading(page("guarded", "/guarded/:id"), post),
        error: async () => ({ default: "boundary" }),
        notFound: async () => ({ default: "lost" }),
      },
      { ...reading(page("written", "/written/:id"), post, { meta: { layout: false } }), ...writes },
      beside("aside"),
      beside("aside-late", { pending: async () => ({ default: "wait" }) }),
      {
        ...reading(loadPage("gated", "/gated/:id"), post),
        sharedLoader: async () => ({
          load: () => {
            throw redirect("/about")
          },
        }),
      },
      ...(options.routes ?? []),
    ],
    layouts: { default: layout },
    errorPage: "E",
    baseURL: "/",
    ...(options.data ? { data: options.data } : {}),
    payload: {
      route: "posts-id",
      data: { "posts-id": { user: "ada" } },
      reads: {
        "layout:default": { team: "of 1" },
        "posts-id": { post: "one", list: "first" },
        "posts-id@side": { who: "beside 1" },
      },
      urlReads: { "posts-id": { params: [], search: [] } },
      serverRendered: true,
      loadedAt: Date.now(),
      ...options.payload,
    },
    route: {
      ...first,
      fullPath: `${first.path}${query}`,
      query: search,
      search,
      hash: "",
      meta: options.meta ?? {},
      matched: [],
    },
    adapter: { update: (ctx) => void paints.push(ctx) },
    ...options.navigator,
  })
  navigator = made
  const last = () => paints.at(-1)!
  return {
    navigator: made,
    paints,
    calls,
    answers,
    last,
    ids: () => calls.map(({ id }) => id),
    /** What `useData(reads)` of the layout, the page and its slot page gives in the last paint, or the code it throws. */
    given: () =>
      levels.map(([id, reads]) => {
        const { tree, payload, route } = last()
        try {
          const values = payload.reads as Record<string, unknown> | undefined
          return dataOfLevel("useData", reads, { tree, id, reads: values, route }) as unknown
        } catch (error) {
          return (error as { code?: string }).code
        }
      }),
    async back(state: unknown, path = "/posts/1") {
      const before = paints.length
      pop(path, state)
      await until(() => paints.length > before && last().route.path === path)
    },
  }
}

const SERVED = [{ team: "of 1" }, { post: "one", list: "first" }, { who: "beside 1" }]
const SECOND = [{ team: "of 1" }, { post: "post 2", list: "first" }, { who: "beside 1" }]
const FRESH = { data: { staleReload: "blocking" } } as const

describe("what a navigation sends", () => {
  test("only the reads whose input changed; the layout, the slot and the load keep their data", async () => {
    const { navigator, calls, given, last } = site()
    await navigator.navigate("/posts/2")
    expect(last().route.params).toEqual({ id: "2" })
    expect(last().payload.data).toEqual({ "posts-id": { user: "ada" } })
    expect(given()).toEqual(SECOND)
    expect(calls).toEqual([expect.objectContaining({ id: "post", input: { id: "2" } })])
  })

  test("a new query runs the read that has it and keeps the others", async () => {
    const { navigator, calls, given } = site()
    await navigator.navigate("/posts/1?page=2")
    expect(given()[1]).toEqual({ post: "one", list: "list 2" })
    expect(calls).toEqual([expect.objectContaining({ id: "list", input: { page: "2" } })])
  })

  test("one request for the reads of one handler and input", async () => {
    const { navigator, ids, last } = site()
    getCacheDropper()!()
    await navigator.navigate("/twice")
    expect(ids().toSorted()).toEqual(["team", "who"])
    expect(last().payload.reads).toEqual({
      "layout:default": { team: "team" },
      twice: { again: "team", who: "who" },
    })
  })

  test("nothing on the way back, where the entry shows what it showed", async () => {
    const { navigator, calls, given, back } = site()
    const first = history.state
    await navigator.navigate("/posts/2")
    calls.length = 0
    await back(first)
    expect(given()).toEqual(SERVED)
    expect(calls).toEqual([])
  })

  test("nothing for a page shown less than its staleTime ago, and again after it", async () => {
    const { navigator, ids, given } = site({ meta: { staleTime: 60_000 }, ...FRESH })
    await navigator.navigate("/posts/2")
    await navigator.navigate("/about")
    await navigator.navigate("/posts/2")
    expect(ids().filter((id) => id === "post")).toEqual(["post"])
    expect(given()[1]).toEqual({ post: "post 2", list: "first" })
    expect(ids()).toEqual(["post"])
  })

  test("a value of the document is as old as its request", async () => {
    const { navigator, ids } = site({
      meta: { staleTime: 60_000 },
      payload: { loadedAt: Date.now() - 120_000 },
      ...FRESH,
    })
    await navigator.navigate("/about")
    await navigator.navigate("/posts/1")
    expect(ids().toSorted()).toEqual(["list", "post", "who"])
  })

  test("a page without a payload file reads its own values, not those a prerendered document shows, also after a login on the way; the way back restores them", async () => {
    const { navigator, answers, ids, last, given, back } = site({
      payload: { prerendered: true },
      navigator: { hydrated: true },
    })
    const first = history.state
    await navigator.navigate("/about")
    expect(ids()).toEqual(["team"])
    expect(last().payload.reads).toEqual({ "layout:default": { team: "team" } })
    await back(first)
    expect(ids()).toEqual(["team"])
    expect(given()).toEqual([{ team: "team" }, ...SERVED.slice(1)])

    const held = Promise.withResolvers<string>()
    answers.post = () => held.promise
    const navigation = navigator.navigate("/posts/2")
    await until(() => ids().includes("post"))
    getCacheDropper()!()
    answers.post = () => "after"
    held.resolve("before")
    await navigation
    expect(given()).toEqual([{ team: "team" }, { post: "after", list: "list" }, { who: "who" }])
  })

  test("a page with a payload file keeps its values for another query, and the next page reads its own", async () => {
    setBuildId("b1")
    try {
      const built = { "layout:default": { team: "built" }, twice: { again: "built", who: "built" } }
      const { navigator, ids, last } = site({
        navigator: {
          paths: { ...emptyClientPaths(), payloads: true },
          fetch: async (input) =>
            String(input).startsWith("/_payloads.json")
              ? jsonResponse({ buildId: "b1", paths: ["/twice"] })
              : jsonResponse({ route: "twice", data: {}, reads: built, state: {}, buildId: "b1" }),
        },
      })
      getCacheDropper()!()
      await navigator.navigate("/twice")
      expect(last().payload.reads).toEqual(built)
      await navigator.navigate("/twice?tab=a")
      expect(last().payload.reads).toEqual(built)
      expect(ids()).toEqual([])
      await navigator.navigate("/about")
      expect(last().payload.reads).toEqual({ "layout:default": { team: "team" } })
    } finally {
      setBuildId(undefined)
    }
  })

  test("a value the page left gcTime ago is gone", async () => {
    const { navigator, ids } = site({ meta: { staleTime: 60_000, gcTime: 0 }, ...FRESH })
    await navigator.navigate("/posts/2")
    await navigator.navigate("/about")
    await new Promise((resolve) => setTimeout(resolve, 5))
    await navigator.navigate("/posts/2")
    expect(ids().filter((id) => id === "post")).toEqual(["post", "post"])
  })

  test("an older value shows at once and is read again after the page shows", async () => {
    const { navigator, answers, ids, given, paints } = site()
    await navigator.navigate("/posts/2")
    await navigator.navigate("/about")
    answers.post = () => "newer"
    const before = paints.length
    await navigator.navigate("/posts/2")
    expect(paints[before]!.payload.reads).toMatchObject({ "posts-id": { post: "post 2", list: "first" } })
    await until(() => (given()[1] as { post: string }).post === "newer")
    expect(ids().filter((id) => id === "post")).toEqual(["post", "post"])
    await Bun.sleep(20)
    const painted = paints.length
    await Bun.sleep(20)
    expect(paints).toHaveLength(painted)
  })

  test.each([createError({ status: 503 }), new TypeError("offline")])(
    "an old value stays on screen beside the new ones when reading it again fails with %s",
    (error) =>
      quiet(async () => {
        const { navigator, answers, ids, given, last } = site()
        await navigator.navigate("/posts/2")
        await navigator.navigate("/about")
        answers.post = () => {
          throw error
        }
        answers.list = () => "newer"
        await navigator.navigate("/posts/2")
        await until(() => (given()[1] as { list?: string }).list === "newer")
        await Bun.sleep(20)
        expect(last().payload.error).toBeUndefined()
        expect(given()[1]).toEqual({ post: "post 2", list: "newer" })
        expect(ids().filter((id) => id === "post")).toHaveLength(2)
      }),
  )

  test.each([401, 403, 404])("an old value whose read now answers %d leaves the screen and the cache", (status) =>
    quiet(async () => {
      const { navigator, answers, last, paints } = site()
      await navigator.navigate("/posts/2")
      await navigator.navigate("/about")
      answers.post = () => {
        throw createError({ status })
      }
      await navigator.navigate("/posts/2")
      await until(() => last().payload.error !== undefined)
      expect(last().payload.error).toMatchObject({ status })
      await navigator.navigate("/about")
      const before = paints.length
      answers.post = () => "again"
      await navigator.navigate("/posts/2")
      expect(JSON.stringify(paints.slice(before).map(({ payload }) => payload.reads))).not.toContain("post 2")
    }),
  )

  test.each([
    [403, "error"],
    [404, "not-found"],
  ])(
    "on a page with its own components, an old value whose read now answers %d gives what a navigation shows, the %s component in the layout",
    (status, kind) =>
      quiet(async () => {
        const { navigator, answers, last, paints } = site()
        await navigator.navigate("/guarded/2")
        await navigator.navigate("/about")
        const error = createError({ status })
        answers.post = () => {
          throw error
        }
        const before = paints.length
        await navigator.navigate("/guarded/2")
        expect(paints[before]!.payload.reads).toMatchObject({ guarded: { post: "post 2" } })
        await until(() => last().payload.boundary !== undefined)
        const renewed = last()
        expect(renewed.payload).toMatchObject({
          status,
          boundary: { id: `guarded:${kind}` },
          reads: { "layout:default": { team: "of 1" } },
        })
        expect(renewed.payload.error).toBeUndefined()
        expect(renewed.payload.reads).not.toHaveProperty("guarded")

        await navigator.navigate("/about")
        await navigator.navigate("/guarded/2")
        expect(last()).not.toBe(renewed)
        expect(last().payload).toEqual(renewed.payload)
        expect(last().tree).toEqual(renewed.tree)
      }),
  )

  test("so does one whose read now redirects, and the redirect is followed", async () => {
    const { navigator, answers, last, paints } = site()
    await navigator.navigate("/posts/2")
    await navigator.navigate("/about")
    answers.post = () => {
      throw redirect("/about")
    }
    await navigator.navigate("/posts/2")
    await until(() => last().route.path === "/about")
    const before = paints.length
    answers.post = () => "again"
    await navigator.navigate("/posts/2")
    expect(JSON.stringify(paints.slice(before).map(({ payload }) => payload.reads))).not.toContain("post 2")
  })

  test("staleReload: blocking waits for the new value", async () => {
    const { navigator, answers, given } = site(FRESH)
    await navigator.navigate("/posts/2")
    await navigator.navigate("/about")
    answers.post = () => "newer"
    await navigator.navigate("/posts/2")
    expect((given()[1] as { post: string }).post).toBe("newer")
  })

  test("shouldRefresh decides for every read of the page and for no other level", async () => {
    let answer = true
    const { navigator, ids, given } = site({ module: { shouldRefresh: () => answer } })
    await navigator.navigate("/posts/1?tab=a")
    expect(ids().toSorted()).toEqual(["list", "post"])
    answer = false
    await navigator.navigate("/posts/2?tab=a")
    expect(ids()).toHaveLength(2)
    expect(given()[1]).toEqual({ post: "post 1", list: "list" })
  })
})

test("a shallow navigation keeps the reads also after a drop of the data, and the next navigation reads all", async () => {
  const { navigator, calls, ids, given, last } = site()
  getCacheDropper()!()
  await navigator.navigate("/posts/1?tab=a", { shallow: true })
  expect(last().route.query).toEqual({ tab: "a" })
  expect(given()).toEqual(SERVED)
  expect(calls).toEqual([])
  await navigator.navigate("/posts/2")
  expect(ids().toSorted()).toEqual(["list", "post", "team", "who"])
})

describe("the payload file of a page whose reads take the query", () => {
  afterEach(() => {
    setBuildId(undefined)
    setPrerenderedData(false)
  })

  const PLAIN = "/guarded/2/_payload.json"
  const SECOND_PAGE = "/guarded/2/_search/page~3D2/_payload.json"

  /** `site` on a build that wrote `/guarded/2` and its `?page=2`; `files` are the payload files asked for. */
  function built(extra: Partial<NavigatorOptions> = {}) {
    setBuildId("b1")
    const files: string[] = []
    const made = site({
      navigator: {
        paths: { ...emptyClientPaths(), payloads: true },
        fetch: async (input) => {
          const { pathname } = new URL(String(input), "http://localhost")
          if (pathname === "/_payloads.json")
            return jsonResponse({ buildId: "b1", paths: ["/guarded/2", "/guarded/2?page=2"] })
          files.push(pathname)
          const layout = { "layout:default": { team: "built" } }
          const guarded = { post: "built", list: pathname === SECOND_PAGE ? "built 2" : "built 1" }
          return jsonResponse({
            ...(pathname.startsWith("/guarded")
              ? { route: "guarded", reads: { ...layout, guarded } }
              : { route: "about", reads: layout }),
            data: {},
            state: {},
            buildId: "b1",
          })
        },
        ...extra,
      },
    })
    const shown = () => (made.last().payload.reads as Record<string, unknown>).guarded
    return { ...made, files, shown }
  }

  test("a key no read takes gives the plain file, a listed value of one that a read takes gives its own file", async () => {
    const { navigator, files, shown, ids } = built()
    await navigator.navigate("/guarded/2?utm=x")
    expect(files).toEqual([PLAIN])
    // `list` is on screen for the same input, so it stays.
    expect(shown()).toEqual({ post: "built", list: "first" })
    await navigator.navigate("/guarded/2?utm=x&page=2")
    expect(files).toEqual([PLAIN, SECOND_PAGE])
    expect(shown()).toEqual({ post: "built", list: "built 2" })
    expect(ids()).toEqual([])
  })

  test("a value the build did not list is asked of the handler", async () => {
    const { navigator, files, shown } = built()
    await navigator.navigate("/guarded/2?page=3")
    expect(files).toEqual([])
    expect(shown()).toMatchObject({ list: "list 3" })
  })

  test("where route middleware applies the whole query counts: another key has no file, and the listed query has its own", async () => {
    const { navigator, files, shown, ids } = built({
      middleware: [{ name: "pass", load: async () => ({ default: () => undefined }) }],
    })
    await navigator.navigate("/guarded/2?utm=x")
    expect(files).toEqual([])
    expect(shown()).toEqual({ post: "post 2", list: "first" })
    expect(ids()).toEqual(["post"])
    await navigator.navigate("/about")
    await navigator.navigate("/guarded/2?page=2")
    expect(files).toEqual([SECOND_PAGE])
    expect(shown()).toMatchObject({ list: "built 2" })
  })

  test("a static site has one file for the path, whose value of a read that takes the query never shows for another query", async () => {
    setPrerenderedData(true)
    const { navigator, files, shown, calls } = built()
    await navigator.navigate("/guarded/2?utm=x")
    expect(shown()).toEqual({ post: "built", list: "built 1" })
    expect(calls).toEqual([])
    await navigator.navigate("/about")
    await navigator.navigate("/guarded/2?page=2")
    expect(new Set(files.filter((file) => file.startsWith("/guarded")))).toEqual(new Set([PLAIN]))
    expect(shown()).toEqual({ post: "built", list: "list 2" })
    expect(calls).toEqual([expect.objectContaining({ id: "list", input: { page: "2" } })])
  })
})

describe("a refresh", () => {
  const RENEWED = [{ team: "team" }, { post: "post 1", list: "list" }, { who: "who" }]
  const named = (id: string) => Object.assign(() => {}, { id })

  test("runs every read on screen, and the next page takes what it gave", async () => {
    const { navigator, ids, given } = site()
    await navigator.refresh()
    expect(ids().toSorted()).toEqual(["list", "post", "team", "who"])
    expect(given()).toEqual(RENEWED)
    await navigator.navigate("/posts/2")
    expect(ids().slice(4)).toEqual(["post"])
  })

  test("leaves the reads of a page whose shouldRefresh keeps them", async () => {
    const { navigator, ids, given } = site({ module: { shouldRefresh: () => false } })
    await navigator.refresh()
    expect(ids().toSorted()).toEqual(["team", "who"])
    expect(given()).toEqual([RENEWED[0], SERVED[1], RENEWED[2]])
  })

  test.each<[what: string, target: (navigator: Navigator) => Promise<void>, ran: string[]]>([
    ["a handler", (made) => made.refresh(named("post")), ["post"]],
    ["a handler and its input", (made) => made.refresh(named("post"), { id: "1" }), ["post"]],
    ["a handler and another input", (made) => made.refresh(named("post"), { id: "7" }), []],
    ["a list of handlers", (made) => made.refresh([named("post"), named("who")]), ["post", "who"]],
    ["a function of the app", (made) => made.refresh(() => {}), []],
  ])("of %s runs its reads alone", async (_, target, ran) => {
    const { navigator, ids, paints } = site()
    await target(navigator)
    expect(ids().toSorted()).toEqual(ran)
    expect(paints).toHaveLength(ran.length ? 1 : 0)
  })

  test("of a handler drops its values that are not on screen", async () => {
    const { navigator, ids } = site({ meta: { staleTime: 60_000 }, ...FRESH })
    await navigator.navigate("/posts/2")
    await navigator.navigate("/about")
    await navigator.refresh(named("post"))
    expect(ids()).toEqual(["post"])
    await navigator.navigate("/posts/2")
    expect(ids()).toEqual(["post", "post"])
  })

  test("of a handler while a navigation reads it: the answer of before is not shown", async () => {
    const { navigator, answers, ids, given, paints } = site()
    const held = Promise.withResolvers<string>()
    answers.post = () => held.promise
    const navigation = navigator.navigate("/posts/2")
    await until(() => ids().includes("post"))
    void navigator.refresh(named("post"))
    answers.post = () => "after"
    held.resolve("before")
    await navigation
    expect((given()[1] as { post: string }).post).toBe("after")
    expect(JSON.stringify(paints.map(({ payload }) => payload.reads))).not.toContain("before")
  })

  test("asked while another runs drops at the call: the running one sends its reads again and shows that answer alone, and one more follows", async () => {
    const { navigator, answers, ids, given, paints } = site()
    const held = Promise.withResolvers<string>()
    answers.post = () => held.promise
    const running = navigator.refresh()
    const shared = navigator.refresh()
    await until(() => ids().includes("post"))
    const later = navigator.refresh()
    answers.post = () => "after"
    held.resolve("before")
    await Promise.all(
      [running, shared].map(async (each) => {
        await each
        expect((given()[1] as { post: string }).post).toBe("after")
      }),
    )
    await later
    expect(JSON.stringify(paints.map(({ payload }) => payload.reads))).not.toContain("before")
    expect(ids().toSorted()).toEqual(["list", "post", "team", "who"].flatMap((id) => [id, id, id]))
  })

  test("asked again before each answer: the page paints while the calls go on, each call ends, and the last answer shows", async () => {
    const { navigator, answers, given, paints } = site()
    const asked: Array<Promise<void>> = []
    let count = 0
    answers.post = () => {
      if (asked.length < 20) asked.push(navigator.refresh())
      return `answer ${++count}`
    }
    await navigator.refresh()
    expect(asked.length).toBeLessThan(20)
    expect(paints.length).toBeGreaterThan(0)
    expect((given()[1] as { post: string }).post).toStartWith("answer")
    for (const each of asked) await each
    expect(asked).toHaveLength(20)
    expect((given()[1] as { post: string }).post).toBe(`answer ${count}`)
  })

  test("whose follower the page's middleware refuses keeps its new answer on screen, and each page:start has its page:finish", async () => {
    let refuses = false
    const app = testApp()
    const hooks: string[] = []
    app.hooks!.hook("page:start", () => void hooks.push("start"))
    app.hooks!.hook("page:finish", () => void hooks.push("finish"))
    const { navigator, answers, ids, given } = site({
      meta: { middleware: () => (refuses ? false : undefined) },
      navigator: { app },
    })
    const held = Promise.withResolvers<string>()
    answers.post = () => held.promise
    const running = navigator.refresh()
    await until(() => ids().includes("post"))
    refuses = true
    const later = navigator.refresh()
    answers.post = () => "after"
    held.resolve("before")
    await Promise.all([running, later])
    expect((given()[1] as { post: string }).post).toBe("after")
    expect(hooks).toEqual(["start", "finish"])
  })

  test.each(["are there", "are on their way"])(
    "asked during a hash navigation of the first page runs its reads once after it, when the reads of the app %s",
    async (when) => {
      const features = { navigate: undefined, ...(when === "are there" ? {} : { reads: undefined }) }
      const { navigator, ids, paints } = site({
        first: { name: "guarded", path: "/guarded/1", params: { id: "1" } },
        payload: {
          route: "guarded",
          data: {},
          reads: { "layout:default": { team: "of 1" }, guarded: { post: "one", list: "first" } },
        },
        navigator: { features: features as never },
      })
      const shown = () => paints.at(-1)?.payload.reads as Record<string, Record<string, unknown>> | undefined
      const going = navigator.navigate("/guarded/1#list")
      await navigator.refresh()
      await going
      await until(() => shown()?.guarded?.post === "post 1")
      await Bun.sleep(5)
      expect(ids().toSorted()).toEqual(["list", "post", "team"])
      expect(shown()).toEqual({ "layout:default": { team: "team" }, guarded: { post: "post 1", list: "list" } })
    },
  )

  test("of two handlers at once shows both", async () => {
    const { navigator, given } = site()
    await Promise.all([navigator.refresh(named("post")), navigator.refresh(named("who"))])
    expect(given()).toEqual([SERVED[0], { post: "post 1", list: "first" }, { who: "who" }])
  })

  test("keeps the status of the page's load whatever status a read of a slot has", async () => {
    const { navigator, answers, given, last } = site({ payload: { status: 404 } })
    answers.who = (_, signal) => {
      statusNote(signal)!(202)
      return "accepted"
    }
    await navigator.refresh(named("who"))
    expect(last().payload.status).toBe(404)
    await navigator.refresh(named("post"))
    expect(given()).toEqual([SERVED[0], { post: "post 1", list: "first" }, { who: "accepted" }])
    expect(last().payload.status).toBe(404)
  })

  test("of two handlers of one page at once shows both", async () => {
    const { navigator, given } = site()
    await Promise.all([navigator.refresh(named("post")), navigator.refresh(named("list"))])
    expect(given()).toEqual([SERVED[0], { post: "post 1", list: "list" }, SERVED[2]])
  })

  test("of a handler that ends after a login never paints what the page showed when it started", async () => {
    const { navigator, answers, ids, given, paints, back } = site({ meta: { staleTime: 60_000 } })
    const first = history.state
    let account = "first account"
    for (const id of ["post", "list", "who", "team"]) answers[id] = () => `${id} of the ${account}`
    await navigator.refresh()
    const slow = Promise.withResolvers<string>()
    answers.post = () => slow.promise
    const asked = ids().length
    const behind = navigator.refresh(named("post"))
    await until(() => ids().length > asked)
    account = "second account"
    answers.post = () => `post of the ${account}`
    const from = paints.length
    getCacheDropper()!()
    await navigator.refresh()
    slow.resolve("post of the first account")
    await behind
    const second = [
      { team: "team of the second account" },
      { post: "post of the second account", list: "list of the second account" },
      { who: "who of the second account" },
    ]
    expect(given()).toEqual(second)
    await navigator.navigate("/about")
    await back(first)
    expect(given()).toEqual(second)
    expect(JSON.stringify(paints.slice(from).map(({ payload }) => payload.reads))).not.toContain("first account")
  })

  test.each(["gives a value", "fails"])("of a handler that %s after a save leaves what the save shows", (how) =>
    quiet(async () => {
      const { navigator, answers, ids, given, back } = site({ meta: { staleTime: 60_000 } })
      const first = history.state
      const slow = Promise.withResolvers<string>()
      answers.list = () => slow.promise
      const poll = navigator.refresh(named("list"))
      await until(() => ids().includes("list"))
      answers.post = () => "saved"
      await navigator.refresh(named("post"))
      if (how === "fails") slow.reject(createError({ status: 503 }))
      else slow.resolve("polled")
      await poll
      expect(given()[1]).toEqual({ post: "saved", list: how === "fails" ? "first" : "polled" })
      answers.list = () => "asked again"
      await navigator.navigate("/about")
      await back(first)
      expect(given()[1]).toEqual({ post: "saved", list: how === "fails" ? "asked again" : "polled" })
    }),
  )

  test.each(["are there", "are on their way"])(
    "of a handler while the reads of the app %s: the way back does not restore the value of before",
    async (when) => {
      const { navigator, given, back, last } = site(
        when === "are there" ? {} : { navigator: { features: { reads: undefined } as never } },
      )
      const first = history.state
      const refreshed = navigator.refresh(named("post"))
      await navigator.navigate("/posts/2")
      await refreshed
      expect(last().route.path).toBe("/posts/2")
      await back(first)
      expect(given()[1]).toEqual({ post: "post 1", list: "first" })
    },
  )

  test.each([createError({ status: 503 }), new TypeError("offline")])(
    "that fails with %s keeps the value on screen",
    (error) =>
      quiet(async () => {
        const { navigator, answers, given, last } = site()
        answers.post = () => {
          throw error
        }
        await navigator.refresh()
        expect(given()).toEqual([RENEWED[0], { post: "one", list: "list" }, RENEWED[2]])
        expect(last().payload.error).toBeUndefined()
      }),
  )

  test("whose read answers 404 shows the error page, and a redirect is followed", () =>
    quiet(async () => {
      const { navigator, answers, last } = site()
      answers.post = () => {
        throw redirect("/about")
      }
      await navigator.refresh()
      expect(last().route.path).toBe("/about")
      delete answers.post
      await navigator.navigate("/posts/1")
      answers.post = () => {
        throw createError({ status: 404 })
      }
      await navigator.refresh(named("post"))
      expect(last().payload.error).toMatchObject({ status: 404 })
    }))
})

describe("a drop of the cache", () => {
  test("while a read runs: its answer is neither shown nor kept", async () => {
    const { navigator, answers, given, paints, ids } = site({ meta: { staleTime: 60_000 } })
    const held = Promise.withResolvers<string>()
    answers.post = () => held.promise
    const navigation = navigator.navigate("/posts/2")
    await until(() => ids().length === 1)
    getCacheDropper()!()
    answers.post = () => "after"
    held.resolve("before")
    await navigation
    expect(given()).toEqual([{ team: "team" }, { post: "after", list: "list" }, { who: "who" }])
    expect(JSON.stringify(paints.map(({ payload }) => payload.reads))).not.toContain("before")
    await navigator.navigate("/about")
    await navigator.navigate("/posts/2")
    expect((given()[1] as { post: string }).post).toBe("after")
  })

  test("after the reads ended, while the page still waits for something else: they run again before it shows", async () => {
    const waiting = Promise.withResolvers<object>()
    let asked = 0
    const { navigator, answers, given, paints } = site({
      head: () => (asked++ ? {} : waiting.promise),
    })
    answers.post = () => "before"
    answers.who = () => "before"
    const navigation = navigator.navigate("/posts/2")
    await until(() => asked === 1)
    getCacheDropper()!()
    answers.post = () => "after"
    answers.who = () => "after"
    waiting.resolve({})
    await navigation
    expect(given()).toEqual([{ team: "team" }, { post: "after", list: "list" }, { who: "after" }])
    expect(JSON.stringify(paints.map(({ payload }) => payload.reads))).not.toContain("before")
  })

  test("while a slot with a pending component waits: its answer of before is never painted", async () => {
    const { navigator, answers, given, ids, paints } = site({ pending: true, ...FRESH })
    await navigator.navigate("/about")
    getCacheDropper()!()
    const held = Promise.withResolvers<string>()
    answers.who = () => held.promise
    await navigator.navigate("/posts/2")
    expect(given()[2]).not.toEqual({ who: "beside 1" })
    expect(ids()).toContain("who")
    getCacheDropper()!()
    answers.who = () => "after"
    held.resolve("before")
    await until(() => (given()[2] as { who?: string } | undefined)?.who === "after")
    expect(JSON.stringify(paints.map(({ payload }) => payload.reads))).not.toContain("before")
  })

  test("before the navigator was there: the values of the document are not kept", async () => {
    const { navigator, ids } = site({ navigator: { drops: cacheDrops() - 1 } })
    await navigator.navigate("/posts/2")
    expect(ids().toSorted()).toEqual(["list", "post", "team", "who"])
  })

  test("a later navigation does not join a run sent before it", async () => {
    const { navigator, answers, given, ids } = site()
    answers.post = () => new Promise(() => {})
    const left = navigator.navigate("/posts/2")
    await until(() => ids().includes("post"))
    getCacheDropper()!()
    answers.post = () => "after"
    await Promise.all([left, navigator.navigate("/posts/2?tab=a")])
    expect((given()[1] as { post: string }).post).toBe("after")
  })

  test("nor is a value of before it restored on the way back", async () => {
    const { navigator, given, back } = site()
    const first = history.state
    await navigator.navigate("/posts/2")
    getCacheDropper()!()
    await back(first)
    expect(given()).toEqual([{ team: "team" }, { post: "post 1", list: "list" }, { who: "who" }])
  })
})

describe("a navigation that ends early", () => {
  test("aborts its reads and leaves the screen as it was", async () => {
    const { navigator, answers, calls, last, paints } = site()
    answers.post = ({ id }) => (id === "2" ? new Promise(() => {}) : `post ${id}`)
    const left = navigator.navigate("/posts/2")
    await until(() => calls.length === 1)
    await Bun.sleep(5)
    expect(paints).toEqual([])
    expect(location.href).toBe("http://localhost/posts/1")
    await Promise.all([left, navigator.navigate("/posts/3")])
    expect(calls[0]!.signal.aborted).toBe(true)
    expect(calls[1]!.signal.aborted).toBe(false)
    expect(last().route.params).toEqual({ id: "3" })
    expect(paints.map(({ route }) => route.path)).toEqual(["/posts/3"])
  })
})

test("the reads of a first page the browser renders take the readParams of its record, those of its layout and slot too", async () => {
  const given = Object.assign(async (input?: unknown) => input, { id: "given" })
  const reads = { given: read(given, { locale: param("locale") }) } as unknown as Reads
  const records = throughModule({ given: { h: "given", i: { locale: { "~p": "locale" } } } })
  const reading = (name: string): LazyRoute => ({
    ...page(name, "/first/:id"),
    component: async () => ({ default: name, reads }) as never,
    reads: records,
    readParams: { locale: "fr" },
  })
  const routes = [{ ...reading("first"), slots: { side: { routes: [reading("first@side")] } } }]
  const url = new URL("http://localhost/first/7")
  const match = createRouteTable(routes).match(url.pathname)!
  const { result, slots } = await startReads({
    params: match.params,
    search: {},
    chain: match.chain,
    layout: "default",
    layouts: { default: Object.assign(async () => ({ default: "layout", reads }), { reads: records }) as LayoutLoader },
    routes,
    baseURL: "/",
    runtimeConfig: () => ({ public: {}, app: { baseURL: "/", buildAssetsDir: "/_hamur/" } }),
    url,
    shown: url,
    match,
    lost: false,
    signal: new AbortController().signal,
    slots: slotLoads(match, undefined, true),
    loading: undefined,
    payloadFile: async () => ({ type: "data", data: {} }),
    loadSlots: async () => [],
    slotInput: async (slot) => ({ params: slot.match.params, search: {} }),
    early: undefined,
    changed: false,
  })
  const own = { given: { locale: "fr" } }
  expect(result).toMatchObject({ type: "data", reads: { "layout:default": own, first: own } })
  expect(slots.map((slot) => slot.result)).toEqual([expect.objectContaining({ reads: { "first@side": own } })])
})

test("a lazy read of a first page the browser rendered, still on its way, ends when that page is left", async () => {
  const signals: AbortSignal[] = []
  const slow = Object.assign(
    (_input?: unknown, init?: unknown) => {
      signals.push((init as { signal: AbortSignal }).signal)
      return new Promise<string>(() => {})
    },
    { id: "slow" },
  )
  const first: LazyRoute = {
    ...page("first", "/first"),
    component: async () => ({ default: "first", reads: { slow: read(slow, undefined, { lazy: true }) } }) as never,
    reads: throughModule({ slow: { h: "slow", lazy: true } }),
  }
  const routes = [first, page("about", "/about")]
  history.replaceState(null, "", "/first")
  const url = new URL(location.href)
  const place = { params: {}, search: {} }
  const { result } = await startReads({
    ...place,
    chain: [first],
    layouts: {},
    routes,
    baseURL: "/",
    url,
    shown: url,
    match: { chain: [first], params: {}, path: "/first" },
    lost: false,
    signal: new AbortController().signal,
    slots: [],
    loading: undefined,
    payloadFile: async () => ({ type: "data", data: {} }),
    loadSlots: async () => [],
    slotInput: async () => place,
    early: undefined,
    changed: false,
    runtimeConfig: () => ({ public: {}, app: { baseURL: "/", buildAssetsDir: "/_hamur/" } }),
  })
  const { reads } = result as unknown as { reads: { first: { slow: Promise<unknown> } } }
  expect(settledOf(reads.first.slow)).toBeUndefined()
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: { route: "first", data: {}, reads, state: {}, config: {}, serverRendered: false, loadedAt: Date.now() },
    route: {
      name: "first",
      path: "/first",
      fullPath: "/first",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    adapter: { update() {} },
  })
  await until(() => signals.length === 1)
  expect(signals[0]!.aborted).toBe(false)
  await navigator.navigate("/about")
  expect(signals[0]!.aborted).toBe(true)
})

describe("where the input of a read comes from", () => {
  test("the params below app.baseURL, and a redirect of a handler stays below it", async () => {
    const { navigator, answers, calls, last } = site({ navigator: { baseURL: "/shop/" } })
    answers.post = ({ id }) => {
      if (id === "moved") throw redirect("/posts/2")
      return `post ${id}`
    }
    await navigator.navigate("/shop/posts/moved")
    expect(calls.map(({ input }) => input)).toEqual([{ id: "moved" }, { id: "2" }])
    expect(last().route.params).toEqual({ id: "2" })
    expect(location.href).toBe("http://localhost/shop/posts/2")
  })

  test("the target of a rewrite, under the URL asked for", async () => {
    const { navigator, calls, given } = site({
      navigator: {
        paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/news/**", "/posts/**"]] },
      },
    })
    await navigator.navigate("/news/2")
    expect(location.href).toBe("http://localhost/news/2")
    expect(calls.map(({ input }) => input)).toEqual([{ id: "2" }])
    expect(given()).toEqual(SECOND)
  })

  test("the page's search schema, whose default is the value of a URL without the key", async () => {
    const search = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) => ({ value: { page: (value as { page?: string }).page ?? "1" } }),
      },
    }
    const { navigator, calls } = site({ module: { search } })
    await navigator.navigate("/posts/2")
    await navigator.navigate("/posts/2?page=1")
    expect(calls.filter(({ id }) => id === "list").map(({ input }) => input)).toEqual([{ page: "1" }])
  })
})

test("an intercepted navigation runs the reads of the intercepting page alone, and never paints an answer of before a drop", async () => {
  const calls: unknown[] = []
  let answer = "before"
  const photo = Object.assign(async (input?: unknown) => (calls.push(input), answer), { id: "photo" })
  const reads = { photo: read(photo, { id: param("id") }) } as unknown as Reads
  const records = throughModule({ photo: { h: "photo", i: { id: { "~p": "id" } } } })
  let asked = 0
  const feed: LazyRoute = {
    ...loadPage("feed", "/feed"),
    sharedLoader: async () => ({
      load: () => ({}),
      head: () => {
        if (asked++) return {}
        getCacheDropper()!()
        answer = "after"
        return {}
      },
    }),
    slots: {
      modal: {
        routes: [],
        intercepts: [
          {
            ...page("feed@modal-photo-id", "/photo/:id"),
            component: async () => ({ default: "modal", reads }),
            intercept: "..",
            reads: records,
          },
        ],
      },
    },
  }
  const whole = {
    ...page("photo-id", "/photo/:id"),
    component: async () => ({ default: "photo", reads }),
    reads: records,
  }
  history.replaceState(null, "", "/feed")
  const paints: ClientContext[] = []
  navigator = makeNavigator({
    root,
    routes: [feed, whole],
    baseURL: "/",
    payload: { route: "feed", data: { feed: {} }, state: {}, config: {}, serverRendered: true },
    route: {
      name: "feed",
      path: "/feed",
      fullPath: "/feed",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    adapter: { update: (ctx) => void paints.push(ctx) },
  })
  await navigator.navigate("/photo/1")
  expect(paints.map(({ route, payload }) => [route.name, payload.reads])).toEqual([
    ["feed", { "feed@modal-photo-id": { photo: "after" } }],
  ])
  expect(calls).toEqual([{ id: "1" }, { id: "1" }])
  expect(location.href).toBe("http://localhost/photo/1")
})

describe("a read that ends the navigation", () => {
  test("a redirect is followed", async () => {
    const { navigator, answers, last, given } = site()
    answers.post = ({ id }) => {
      if (id === "moved") throw redirect("/posts/2")
      return `post ${id}`
    }
    await navigator.navigate("/posts/moved")
    expect(last().route.path).toBe("/posts/2")
    expect(given()).toEqual(SECOND)
  })

  test.each(["/written/2", "/aside", "/aside-late"])(
    "the redirect of a load that dropped the cache is followed: %s",
    async (path) => {
      const { navigator, last, paints } = site()
      await navigator.navigate(path)
      await until(() => paints.length > 0 && last().route.path === "/about")
    },
  )

  test("a layout's comes before the redirect of a page's load, as in the document", () =>
    quiet(async () => {
      const { navigator, answers, last } = site()
      getCacheDropper()!()
      answers.team = () => {
        throw createError({ status: 401 })
      }
      await navigator.navigate("/gated/2")
      expect(last().payload.error).toMatchObject({ status: 401 })
      delete answers.team
      await navigator.navigate("/gated/3")
      expect(last().route.path).toBe("/about")
    }))

  test("a 404 shows the error page and no data", () =>
    quiet(async () => {
      const { navigator, answers, last } = site()
      answers.post = () => {
        throw createError({ status: 404, message: "no post" })
      }
      await navigator.navigate("/posts/9")
      expect(last().payload.error).toMatchObject({ status: 404 })
      expect(last().payload.reads).toBeUndefined()
    }))

  test("in a slot without an error component it shows the error page", () =>
    quiet(async () => {
      const { navigator, answers, last } = site()
      await navigator.navigate("/about")
      await navigator.refresh()
      answers.who = () => {
        throw createError({ status: 403 })
      }
      await navigator.navigate("/posts/2")
      expect(last().payload.error).toMatchObject({ status: 403 })
    }))
})

test("a load that fails under an error component keeps the reads of the layout", () =>
  quiet(async () => {
    const { navigator, last } = site()
    await navigator.navigate("/covered")
    expect(last().tree.components.at(-1)!.id).toBe("covered:error")
    expect(last().payload.reads).toEqual({ "layout:default": { team: "of 1" } })
  }))

test("a load that fails with no error component leaves no reads in the payload", () =>
  quiet(async () => {
    const { navigator, last } = site()
    await navigator.navigate("/down")
    expect(last().tree.components.at(-1)!.id).not.toBe("posts-id")
    expect(last().payload.reads).toBeUndefined()
  }))

describe("a component that calls the handler of a read", () => {
  const named = (id: string) => Object.assign(() => {}, { id })
  const postOf = (values: unknown[]) => (values[1] as { post: string }).post

  function componentSite(options: Parameters<typeof site>[0] = {}) {
    const app = testApp()
    const made = site({ ...options, navigator: { app, ...options.navigator } })
    const store = app.asyncData!
    /** The keys whose handler a component called itself. */
    const own: string[] = []
    const ownAnswers: Record<string, () => unknown> = {}
    /** What an adapter does with the first `useAsyncData(handler, input)` of a component. */
    const mount = (
      id: string,
      input?: object,
      settings: AsyncDataOptions<unknown, unknown> = {},
      getCachedData: GetCachedData = defaultGetCachedData,
    ) => {
      const key = asyncDataKey({ id }, input)
      const handler = async (): Promise<unknown> => {
        own.push(id)
        return ownAnswers[id] ? ownAnswers[id]!() : `own ${id}`
      }
      const again = (cause: GetCachedDataCause) =>
        refreshCached<unknown, unknown>(app, key, handler, settings, getCachedData, cause)
      keepCached(app, key, getCachedData)
      const cached = getCachedData(key, app, { cause: "initial" })
      store.fetch<unknown, unknown>(key, handler, { ...settings, cached })
      const ends = [store.subscribe(key, () => {}), store.onRefresh(key, () => again("refresh:hook"))]
      return {
        key,
        refresh: () => again("refresh:manual"),
        data: () => store.get(key)?.data,
        status: () => store.get(key)?.status,
        leave: () => ends.forEach((end) => end()),
      }
    }
    return { ...made, store, own, ownAnswers, mount }
  }

  /** `componentSite` with a page whose lazy read calls `late`; `asked` answers its calls. */
  function lateSite(options: Parameters<typeof site>[0] = {}) {
    const asked: Array<(value: unknown) => void> = []
    const signals: AbortSignal[] = []
    const late = Object.assign(
      (_input?: unknown, init?: unknown) => {
        signals.push((init as { signal: AbortSignal }).signal)
        return new Promise<unknown>((resolve) => void asked.push(resolve))
      },
      { id: "late" },
    )
    const route: LazyRoute = {
      ...page("late", "/late/:id"),
      component: async () =>
        ({ default: "late", reads: { late: read(late, { id: param("id") }, { lazy: true }) } }) as never,
      reads: { late: { h: "late", code: true, lazy: true, i: { id: { "~p": "id" } } } },
    }
    return { ...componentSite({ ...options, routes: [route] }), asked, signals }
  }

  test.each(["are there", "are not there yet"])(
    "takes the value of the document at once when the reads of the app %s, and sends nothing",
    (when) => {
      const features = when === "are there" ? {} : { features: { reads: undefined } as never }
      const { mount, own, calls } = componentSite({ navigator: features })
      expect(mount("post", { id: "1" }).data()).toBe("one")
      expect(mount("team").data()).toBe("of 1")
      expect([own, calls]).toEqual([[], []])
    },
  )

  test("in a slot of the first page takes it as soon as the code of the slot page says what it reads", async () => {
    const { mount, own, store } = componentSite()
    const who = mount("who")
    await store.settled()
    expect(who.data()).toBe("beside 1")
    expect(own).toEqual([])
  })

  test("takes the value of the page a navigation opened, and never one that is only in the cache", async () => {
    const { navigator, mount, own, ids, store } = componentSite()
    await navigator.navigate("/posts/2")
    expect(mount("post", { id: "2" }).data()).toBe("post 2")
    await navigator.navigate("/about")
    mount("post", { id: "1" })
    await store.settled()
    expect(own).toEqual(["post"])
    expect(ids()).toEqual(["post"])
  })

  test("takes the value of a localized page, and that of the other language after a switch", async () => {
    const asked: unknown[] = []
    const words = Object.assign(
      async (input?: unknown) => {
        asked.push(input)
        return `words ${(input as { locale: string }).locale}`
      },
      { id: "words" },
    )
    const localized = (name: string, path: string, locale: string): LazyRoute => ({
      ...page(name, path),
      component: async () => ({ default: name, reads: { words: read(words, { locale: param("locale") }) } }) as never,
      reads: throughModule({ words: { h: "words", i: { locale: { "~p": "locale" } } } }),
      readParams: { locale },
    })
    const { navigator, mount, own, store } = componentSite({
      first: { name: "home", path: "/home", params: {} },
      routes: [localized("home", "/home", "en"), localized("home___fr", "/fr/home", "fr")],
      payload: {
        route: "home",
        data: {},
        reads: { "layout:default": { team: "of 1" }, home: { words: "words of the document" } },
        urlReads: {},
      },
    })
    const english = mount("words", { locale: "en" })
    await store.settled()
    expect([english.data(), own, asked]).toEqual(["words of the document", [], []])
    english.leave()
    await navigator.navigate("/fr/home")
    const french = mount("words", { locale: "fr" })
    await store.settled()
    expect([french.data(), own, asked]).toEqual(["words fr", [], [{ locale: "fr" }]])
  })

  test("another input is another key: the handler runs", async () => {
    const { mount, own, store } = componentSite()
    const post = mount("post", { id: "7" })
    await store.settled()
    expect([post.data(), own]).toEqual(["own post", ["post"]])
  })

  test.each<[query: string, prerendered: boolean, given: string]>([
    ["a document rendered for its URL", false, "first"],
    ["a prerendered document, which has no query", true, "own list"],
  ])("a value that takes the query is taken from %s only when it is that query's", async (_, prerendered, given) => {
    const { mount, store } = componentSite({
      search: { page: "2" },
      payload: { prerendered },
      navigator: { hydrated: true },
    })
    const list = mount("list", { page: "2" })
    await store.settled()
    expect(list.data()).toBe(given)
    expect(mount("post", { id: "1" }).data()).toBe("one")
  })

  test("its refresh() gives the page the value with no second request, and the way back shows it", async () => {
    const { navigator, mount, own, ownAnswers, given, ids, paints, back } = componentSite()
    const first = history.state
    const post = mount("post", { id: "1" })
    ownAnswers.post = () => "renewed"
    await post.refresh()
    await until(() => paints.length > 0)
    expect(post.data()).toBe("renewed")
    expect(given()).toEqual([SERVED[0], { post: "renewed", list: "first" }, SERVED[2]])
    expect([own, ids()]).toEqual([["post"], []])
    post.leave()
    await navigator.navigate("/about")
    await back(first)
    expect(postOf(given())).toBe("renewed")
    expect(ids()).toEqual([])
  })

  test.each<[what: string, refresh: (made: Navigator) => Promise<void>]>([
    ["the page", (made) => made.refresh()],
    ["the handler", (made) => made.refresh(named("post"))],
    ["the handler and its input", (made) => made.refresh(named("post"), { id: "1" })],
  ])("a refresh of %s sends one request, and both show its answer", async (_, refresh) => {
    const { navigator, mount, own, given, ids } = componentSite()
    const post = mount("post", { id: "1" })
    await refresh(navigator)
    expect([post.data(), postOf(given())]).toEqual(["post 1", "post 1"])
    expect(ids().filter((id) => id === "post")).toEqual(["post"])
    expect(own).toEqual([])
  })

  test("its refresh() keeps its value, and gives it to the page, where the clock of the server is ahead", async () => {
    const { mount, ownAnswers, given, paints } = componentSite({ payload: { loadedAt: Date.now() + 60_000 } })
    const post = mount("post", { id: "1" })
    ownAnswers.post = () => "renewed"
    await Bun.sleep(5)
    await post.refresh()
    await until(() => paints.length > 0)
    expect([post.data(), postOf(given())]).toEqual(["renewed", "renewed"])
  })

  test.each<[what: string, refresh: (made: Navigator) => Promise<void>]>([
    ["the page", (made) => made.refresh()],
    ["the handler", (made) => made.refresh(named("post"))],
    ["the handler and its input", (made) => made.refresh(named("post"), { id: "1" })],
  ])("a refresh of %s ends once the transform of the component has made its new data", async (_, refresh) => {
    const { navigator, mount, own, store } = componentSite()
    const transform = async (value: unknown) => {
      await Bun.sleep(5)
      return `${String(value)}!`
    }
    const post = mount("post", { id: "1" }, { transform })
    await store.settled()
    expect(post.data()).toBe("one!")
    await refresh(navigator)
    expect([post.data(), post.status(), own]).toEqual(["post 1!", "success", []])
  })

  test("a refresh of the page waits for a lazy read a component follows, and for no other", async () => {
    const { navigator, mount, own, store, asked } = lateSite()
    await navigator.navigate("/late/1")
    const late = mount("late", { id: "1" })
    await until(() => asked.length === 1)
    asked[0]!("one")
    await store.settled()
    expect(late.data()).toBe("one")
    let ended = false
    const refreshed = navigator.refresh().then(() => void (ended = true))
    await until(() => asked.length === 2)
    await Bun.sleep(10)
    expect(ended).toBe(false)
    asked[1]!("two")
    await refreshed
    expect([late.data(), own]).toEqual(["two", []])
    late.leave()
    await Bun.sleep(1)
    await navigator.refresh()
    await until(() => asked.length === 3)
  })

  test.each<[what: string, refresh: (made: Navigator) => Promise<void>]>([
    ["the page", (made) => made.refresh()],
    ["the handler", (made) => made.refresh(named("late"))],
  ])("a refresh of %s that waits for a lazy read ends with its page, and so does the request", async (_, refresh) => {
    const { navigator, mount, own, ownAnswers, store, asked, signals } = lateSite()
    await navigator.navigate("/late/1")
    const late = mount("late", { id: "1" })
    await until(() => asked.length === 1)
    asked[0]!("one")
    await store.settled()
    ownAnswers.late = () => new Promise(() => {})
    const refreshed = refresh(navigator)
    await until(() => asked.length === 2)
    await Bun.sleep(10)
    await navigator.navigate("/about")
    await refreshed
    expect(signals[1]!.aborted).toBe(true)
    expect(own).toEqual(["late"])
    late.leave()
    await Bun.sleep(1)
    await navigator.refresh()
    expect(asked).toHaveLength(2)
  })

  test("data the app sets after its refresh() stays while the page takes the value of that call", async () => {
    const { mount, store, ownAnswers, given, paints } = componentSite()
    const post = mount("post", { id: "1" })
    ownAnswers.post = () => "renewed"
    await post.refresh()
    store.setData(post.key, "set")
    await until(() => paints.length > 0)
    expect([post.data(), postOf(given())]).toEqual(["set", "renewed"])
  })

  test("a refresh of a static page gives it the lazy value of the payload file, and its handler is not asked", async () => {
    setBuildId("b1")
    setPrerenderedData(true)
    try {
      let files = 0
      const { navigator, mount, own, asked } = lateSite({
        navigator: {
          paths: { ...emptyClientPaths(), payloads: true },
          fetch: async (input) => {
            const { pathname } = new URL(String(input), "http://localhost")
            if (pathname === "/_payloads.json") return jsonResponse({ buildId: "b1", paths: ["/late/1"] })
            const reads = { "layout:default": { team: "built" }, late: { late: `built ${++files}` } }
            return jsonResponse({ route: "late", reads, data: {}, state: {}, buildId: "b1" })
          },
        },
      })
      await navigator.navigate("/late/1")
      const late = mount("late", { id: "1" })
      expect(late.data()).toBe("built 1")
      await navigator.refresh()
      expect([late.data(), own, asked]).toEqual(["built 2", [], []])
    } finally {
      setBuildId(undefined)
      setPrerenderedData(false)
    }
  })

  test("a wait for a lazy read ends when the page is left and then the component", async () => {
    const { navigator, mount, store, asked } = lateSite()
    await navigator.navigate("/late/1")
    const late = mount("late", { id: "1" })
    await until(() => asked.length === 1)
    const { promise } = store.get(late.key)!
    expect(late.status()).toBe("pending")
    await navigator.navigate("/about")
    late.leave()
    await promise
    expect(store.has(late.key)).toBe(false)
  })

  test.each<[what: string, refresh: (made: Navigator) => Promise<unknown>]>([
    ["the page", (made) => made.refresh()],
    ["the handler", (made) => made.refresh(named("post"))],
    ["a navigation", (made) => made.navigate("/posts/1", { refreshAll: true })],
  ])("a refresh of %s asks a getCachedData of its own, and never shows it the page's value", async (_, refresh) => {
    const { navigator, mount, own, store } = componentSite()
    const causes: string[] = []
    const heard: unknown[] = []
    const post = mount("post", { id: "1" }, {}, (_key, _app, { cause }) => {
      causes.push(cause)
      return cause === "initial" ? "mine" : "kept"
    })
    store.subscribe(post.key, () => heard.push(post.data()))
    await refresh(navigator)
    await until(() => causes.length > 1)
    expect(causes).toEqual(["initial", "refresh:hook"])
    expect(new Set(heard)).toEqual(new Set(["mine", "kept"]))
    expect(own).toEqual([])
  })

  test("a refresh of a handler runs the components' other inputs themselves", async () => {
    const { navigator, mount, own, ids, store } = componentSite()
    mount("post", { id: "1" })
    mount("post", { id: "7" })
    await store.settled()
    own.length = 0
    await navigator.refresh(named("post"))
    expect([own, ids()]).toEqual([["post"], ["post"]])
  })

  test("a refresh whose read fails leaves the component its own call, whose value the page then shows", () =>
    quiet(async () => {
      const { navigator, mount, own, answers, given, paints } = componentSite()
      const post = mount("post", { id: "1" })
      answers.post = () => {
        throw createError({ status: 503 })
      }
      await navigator.refresh(named("post"))
      expect([post.data(), own]).toEqual(["own post", ["post"]])
      await until(() => paints.length > 0 && postOf(given()) === "own post")
    }))

  test("a navigation that reads the key again gives the component of the layout the new value", async () => {
    const { navigator, mount, own, ids } = componentSite({ meta: { staleTime: 0 }, ...FRESH })
    const team = mount("team")
    getCacheDropper()!()
    await navigator.navigate("/about")
    expect(ids()).toEqual(["team"])
    expect([team.data(), own]).toEqual(["team", []])
  })

  test("a page that is left leaves the component its value, and what it then calls is no page's", async () => {
    const { navigator, mount, own, paints, last } = componentSite()
    const post = mount("post", { id: "1" })
    await navigator.navigate("/about")
    expect(post.data()).toBe("one")
    const shown = paints.length
    await post.refresh()
    await Bun.sleep(5)
    expect([post.data(), own, paints.length]).toEqual(["own post", ["post"], shown])
    expect(last().payload.reads).toEqual({ "layout:default": { team: "of 1" } })
  })

  test.each(["the document", "a navigation"])("after a drop of the data no value %s gave is taken", async (from) => {
    const { navigator, mount, own, store } = componentSite()
    if (from === "a navigation") await navigator.navigate("/posts/2")
    getCacheDropper()!()
    const post = mount("post", { id: from === "a navigation" ? "2" : "1" })
    await store.settled()
    expect([post.data(), own]).toEqual(["own post", ["post"]])
  })

  test("nor is one a refresh named before the reads of the app were there", async () => {
    const { navigator, mount, own, store } = componentSite({ navigator: { features: { reads: undefined } as never } })
    const refreshed = navigator.refresh(named("post"))
    mount("post", { id: "1" })
    expect(store.get(asyncDataKey(named("post"), { id: "1" }))!.data).not.toBe("one")
    await refreshed
    await store.settled()
    expect(own.length).toBeGreaterThan(0)
  })

  test.each<[what: string, change: () => void]>([
    ["a drop of the data", () => getCacheDropper()!()],
    ["code that may change who asks", () => deciding(() => {})],
  ])("a call sent before %s does not give the page its answer", async (_, change) => {
    const { mount, ownAnswers, own, paints } = componentSite()
    const post = mount("post", { id: "1" })
    const slow = Promise.withResolvers<string>()
    ownAnswers.post = () => slow.promise
    const refreshed = post.refresh()
    await until(() => own.length === 1)
    change()
    slow.resolve("of the first account")
    await refreshed
    await Bun.sleep(5)
    expect(JSON.stringify(paints.map(({ payload }) => payload.reads))).not.toContain("first account")
  })

  test.each<[status: number, given: string]>([
    [403, "own post"],
    [503, "one"],
  ])("after a call that fails with %d the next component gets %s", async (status, given) => {
    const { mount, ownAnswers, store } = componentSite()
    const post = mount("post", { id: "1" })
    ownAnswers.post = () => {
      throw createError({ status })
    }
    await post.refresh()
    expect(post.status()).toBe("error")
    post.leave()
    await Bun.sleep(5)
    delete ownAnswers.post
    const next = mount("post", { id: "1" })
    await store.settled()
    expect(next.data()).toBe(given)
  })
})

describe("a read of a function of app/", () => {
  function functionSite(answer: (id: string) => unknown = (id) => `${id} left`) {
    const app = testApp({ config: { public: { api: "https://api.example" } } as never })
    const inputs: string[] = []
    const contexts: ReadContext[] = []
    const stockOf = ({ id }: { id: string }, context: ReadContext) => {
      inputs.push(id)
      contexts.push(context)
      return answer(id)
    }
    const stock: LazyRoute = {
      ...page("stock", "/stock/:id"),
      component: async () => ({ default: "stock", reads: { left: read(stockOf, { id: param("id") }) } }) as never,
      reads: { left: { code: true, i: { id: { "~p": "id" } } } },
    }
    const made = site({ navigator: { app }, routes: [stock] })
    const left = () => (made.last().payload.reads as { stock?: { left: unknown } }).stock?.left
    return { ...made, stockOf, inputs, contexts, left }
  }

  test("runs in the browser for a navigation, with a signal and the public config, and asks no server", async () => {
    const { navigator, contexts, left, ids } = functionSite()
    await navigator.navigate("/stock/7")
    expect(left()).toBe("7 left")
    expect(contexts).toHaveLength(1)
    expect(contexts[0]!.signal).toBeInstanceOf(AbortSignal)
    expect(contexts[0]!.runtimeConfig).toMatchObject({ public: { api: "https://api.example" }, app: { baseURL: "/" } })
    expect(ids()).toEqual([])
  })

  test("a prefetch runs it, and the navigation takes the value", async () => {
    const { navigator, inputs, left } = functionSite()
    await navigator.prefetch("/stock/7")
    await navigator.navigate("/stock/7")
    expect([left(), inputs]).toEqual(["7 left", ["7"]])
  })

  test("a refresh names it by the function, with its input or without", async () => {
    let count = 0
    const { navigator, stockOf, inputs, left } = functionSite(() => ++count)
    await navigator.navigate("/stock/7")
    await navigator.refresh(stockOf)
    expect(left()).toBe(2)
    await navigator.refresh(stockOf, { id: "7" })
    expect(left()).toBe(3)
    await navigator.refresh(stockOf, { id: "9" })
    expect(inputs).toEqual(["7", "7", "7"])
  })

  test("a redirect it throws is followed, and an error shows the error page", () =>
    quiet(async () => {
      const { navigator, last } = functionSite((id) => {
        throw id === "7" ? redirect("/about") : createError({ status: 404 })
      })
      await navigator.navigate("/stock/7")
      expect(last().route.path).toBe("/about")
      await navigator.navigate("/stock/8")
      expect(last().payload.error).toMatchObject({ status: 404 })
    }))

  test("a navigation that is left aborts it", async () => {
    const { navigator, contexts } = functionSite(() => new Promise(() => {}))
    const going = navigator.navigate("/stock/7")
    await until(() => contexts.length === 1)
    await navigator.navigate("/about")
    await going
    expect(contexts[0]!.signal.aborted).toBe(true)
  })
})

describe("a refresh whose middleware picks the layout", () => {
  const named = (id: string) => Object.assign(() => {}, { id })

  /** A page in the layout `default`, whose middleware picks `by.pick`; `who` is a read of both layouts and of the page. */
  function layouts({
    reads = true,
    lazy = false,
    load = false,
    data,
  }: { reads?: boolean; lazy?: boolean; load?: boolean; data?: NavigatorOptions["data"] } = {}) {
    const calls: string[] = []
    const signals: Record<string, AbortSignal> = {}
    const answers: Record<string, (signal: AbortSignal) => unknown> = {}
    const by: { pick?: string | false; run?: () => unknown } = {}
    const readsOf = (ids: string[], late: string[] = []) => ({
      reads: Object.fromEntries(
        [...ids, ...late].map((id) => {
          const fn = Object.assign(
            async (_input: unknown, { signal }: { signal: AbortSignal }) => {
              calls.push(id)
              signals[id] = signal
              return answers[id] ? answers[id](signal) : `new ${id}`
            },
            { id },
          )
          return [id, late.includes(id) ? read(fn as never, undefined as never, { lazy: true }) : read(fn as never)]
        }),
      ) as Reads,
      records: Object.fromEntries(
        [...ids, ...late].map((id) => [id, { h: id, code: true, ...(late.includes(id) ? { lazy: true } : {}) }]),
      ) as Record<string, ReadRecord>,
    })
    const layout = (name: string, { reads, records }: ReturnType<typeof readsOf>): LayoutLoader =>
      Object.assign(async () => ({ default: name, reads }), { reads: records })
    const own = readsOf(["post", "who"])
    const middleware: Middleware = async (_to, _from, ctx) => {
      if (by.pick !== undefined) setPageLayout(by.pick, ctx)
      return (await by.run?.()) as undefined
    }
    history.replaceState(null, "", "/a")
    const paints: ClientContext[] = []
    const made = makeNavigator({
      root,
      routes: [
        {
          ...page("a", "/a"),
          ...(reads ? { component: async () => ({ default: "a", reads: own.reads }), reads: own.records } : {}),
          ...(load ? { hasLoader: true, sharedLoader: async () => ({ load: () => ({}) }) } : {}),
        },
        page("b", "/b"),
      ],
      layouts: {
        default: layout("D", readsOf(["menu", "who"])),
        guest: layout("G", readsOf(lazy ? ["who"] : ["offers", "who"], lazy ? ["offers"] : [])),
        plain: async () => ({ default: "P" }),
      },
      middleware: [{ name: "pick", load: async () => ({ default: middleware }) }],
      ...(data ? { data } : {}),
      errorPage: "E",
      baseURL: "/",
      payload: {
        route: "a",
        data: {},
        reads: {
          "layout:default": { menu: "old menu", who: "old who" },
          ...(reads ? { a: { post: "old post", who: "old who" } } : {}),
        },
        ...(load ? { deps: { a: ["stock"] } } : {}),
        state: {},
        config: {},
        serverRendered: true,
      },
      route: {
        name: "a",
        path: "/a",
        fullPath: "/a",
        params: {},
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      adapter: { update: (ctx) => void paints.push(ctx) },
    })
    navigator = made
    return {
      navigator: made,
      by,
      answers,
      signals,
      paints,
      ran: () => calls.splice(0).toSorted(),
      calls,
      tree: () => paints.at(-1)!.tree.components.map(({ id }) => id),
      shown: () => paints.at(-1)!.payload.reads as Record<string, Record<string, unknown>>,
    }
  }
  const PAGE = { post: "new post", who: "new who" }

  test("runs the reads of the new layout and not those of the old one, and one they share once", async () => {
    const { navigator, by, ran, tree, shown, paints } = layouts()
    by.pick = "guest"
    for (let round = 0; round < 2; round++) {
      await navigator.refresh()
      expect(ran()).toEqual(["offers", "post", "who"])
      expect(tree()).toEqual(["layout:guest", "a"])
      expect(shown()).toEqual({ "layout:guest": { offers: "new offers", who: "new who" }, a: PAGE })
    }
    expect(paints).toHaveLength(2)
    by.pick = "default"
    await navigator.refresh()
    expect(ran()).toEqual(["menu", "post", "who"])
    expect(shown()).toEqual({ "layout:default": { menu: "new menu", who: "new who" }, a: PAGE })
  })

  test("sends those of a layout that stays once", async () => {
    const { navigator, by, ran, shown } = layouts()
    by.pick = "default"
    await navigator.refresh()
    expect(ran()).toEqual(["menu", "post", "who"])
    expect(shown()).toEqual({ "layout:default": { menu: "new menu", who: "new who" }, a: PAGE })
  })

  test.each<[pick: string | false, reads: boolean, tree: string[]]>([
    ["plain", true, ["layout:plain", "a"]],
    [false, true, ["a"]],
    ["plain", false, ["layout:plain", "a"]],
    [false, false, ["a"]],
  ])(
    "to %p, which reads nothing, leaves those of the old one out, on a page with reads: %p",
    async (pick, reads, ids) => {
      const { navigator, by, ran, tree, shown } = layouts({ reads })
      by.pick = pick
      await navigator.refresh()
      expect(ran()).toEqual(reads ? ["post", "who"] : [])
      expect(tree()).toEqual(ids)
      expect(shown()).toEqual(reads ? { a: PAGE } : {})
    },
  )

  test("shows the page before a lazy read of the new layout has its value", async () => {
    const { navigator, by, answers, ran, shown } = layouts({ lazy: true })
    const slow = Promise.withResolvers<string>()
    answers.offers = () => slow.promise
    by.pick = "guest"
    await navigator.refresh()
    expect(ran()).toEqual(["offers", "post", "who"])
    const { offers, who } = shown()["layout:guest"]!
    expect(who).toBe("new who")
    expect(settledOf(offers as Promise<unknown>)).toBeUndefined()
    slow.resolve("late offers")
    expect(await (offers as Promise<unknown>)).toBe("late offers")
  })

  test("sends no read before the middleware ended", async () => {
    const { navigator, by, calls, ran } = layouts()
    const gate = Promise.withResolvers<void>()
    let started = false
    by.pick = "guest"
    by.run = () => {
      started = true
      return gate.promise
    }
    const refreshed = navigator.refresh()
    await until(() => started)
    await Bun.sleep(5)
    expect(calls).toEqual([])
    gate.resolve()
    await refreshed
    expect(ran()).toEqual(["offers", "post", "who"])
  })

  test("and then cancels it keeps the old layout with its reads", async () => {
    const { navigator, by, ran, tree, shown } = layouts()
    by.pick = "guest"
    by.run = () => false
    await navigator.refresh()
    expect(ran()).toEqual([])
    await navigator.refresh(named("post"))
    expect(ran()).toEqual(["post"])
    expect(tree()).toEqual(["layout:default", "a"])
    expect(shown()).toEqual({
      "layout:default": { menu: "old menu", who: "old who" },
      a: { post: "new post", who: "old who" },
    })
  })

  test("does not run for a refresh of a handler, which keeps the layout", async () => {
    const { navigator, by, ran, tree, shown } = layouts()
    by.pick = "guest"
    await navigator.refresh(named("menu"))
    expect(ran()).toEqual(["menu"])
    expect(tree()).toEqual(["layout:default", "a"])
    await navigator.refresh()
    ran()
    await navigator.refresh(named("menu"))
    expect(ran()).toEqual([])
    await navigator.refresh(named("offers"))
    expect(ran()).toEqual(["offers"])
    expect(Object.keys(shown()).toSorted()).toEqual(["a", "layout:guest"])
  })

  test("ends the reads of the new layout when a navigation supersedes it, and never shows it", async () => {
    const { navigator, by, answers, signals, tree, paints } = layouts()
    answers.offers = () => new Promise(() => {})
    by.pick = "guest"
    const refreshed = navigator.refresh()
    await until(() => signals.offers !== undefined)
    delete by.pick
    await navigator.navigate("/b")
    await refreshed
    expect(signals.offers!.aborted).toBe(true)
    expect(tree()).toEqual(["layout:default", "b"])
    expect(paints.some(({ payload }) => Object.hasOwn(payload.reads as object, "layout:guest"))).toBe(false)
  })

  test("shows the error page when a read of the new layout fails, as a navigation does", () =>
    quiet(async () => {
      const { navigator, by, answers, paints } = layouts()
      answers.offers = () => {
        throw createError({ status: 503 })
      }
      by.pick = "guest"
      await navigator.refresh()
      expect(paints.at(-1)!.payload.error).toMatchObject({ status: 503 })
    }))

  test.each([createError({ status: 503 }), new TypeError("offline")])(
    "keeps the page when it is automatic and a read of the new layout fails with %s, and the next focus tries again",
    (error) =>
      quiet(async () => {
        const { navigator, by, answers, ran, tree, paints } = layouts({ data: { refreshOnFocus: 60_000 } })
        const idle = () => navigator.get().state === "idle" && navigator.get().revalidation === undefined
        const focus = () => {
          ;(document as unknown as { visibilityState: string }).visibilityState = "visible"
          for (const fn of documentListeners.get("visibilitychange") ?? []) fn({} as never)
        }
        answers.offers = () => {
          throw error
        }
        by.pick = "guest"
        focus()
        await until(() => ran().includes("offers"))
        await until(idle)
        await Bun.sleep(5)
        expect(paints).toEqual([])
        delete answers.offers
        focus()
        await until(() => paints.length > 0)
        expect(tree()).toEqual(["layout:guest", "a"])
      }),
  )

  test("shows the error page when it is automatic and a read of the new layout answers 404", () =>
    quiet(async () => {
      const { navigator, by, answers, paints } = layouts()
      answers.offers = () => {
        throw createError({ status: 404 })
      }
      by.pick = "guest"
      await automatically(() => navigator.refresh())
      expect(paints.at(-1)!.payload.error).toMatchObject({ status: 404 })
    }))

  test("gives the page the status of the new layout's read until that layout goes", async () => {
    const { navigator, by, answers, paints } = layouts()
    answers.offers = (signal) => {
      statusNote(signal)!(202)
      return "some"
    }
    by.pick = "guest"
    await navigator.refresh()
    expect(paints.at(-1)!.payload.status).toBe(202)
    by.pick = "default"
    await navigator.refresh()
    expect(paints.at(-1)!.payload.status).toBeUndefined()
  })

  test("runs those of the new layout alone for a refresh by key", async () => {
    const { navigator, by, ran, tree, shown } = layouts({ load: true })
    by.pick = "guest"
    await navigator.refresh("stock")
    expect(ran()).toEqual(["offers", "who"])
    expect(tree()).toEqual(["layout:guest", "a"])
    expect(shown()).toEqual({
      "layout:guest": { offers: "new offers", who: "new who" },
      a: { post: "old post", who: "old who" },
    })
  })
})

describe("rewrite() in a read", () => {
  const reading = (name: string, path: string, fn: (input: { id: string }) => unknown, children: LazyRoute[] = []) =>
    ({
      ...page(name, path),
      component: async () => ({ default: name, reads: { go: read(fn, { id: param("id") }) } }) as never,
      reads: { go: { code: true, i: { id: { "~p": "id" } } } },
      children,
    }) satisfies LazyRoute

  test.each(["returned", "thrown"])(
    "one %s by a function of app/ shows its target at the address asked for",
    async (how) => {
      const gate = reading("gate", "/gate/:id", () => {
        if (how === "thrown") throw rewrite("/login")
        return rewrite("/login")
      })
      const { navigator, last } = site({ routes: [gate, page("login", "/login")] })
      await navigator.navigate("/gate/1")
      expect(last().route.path).toBe("/login")
      expect(navigator.currentRoute.mask).toBe("/gate/1")
      expect(location.href).toBe("http://localhost/gate/1")
    },
  )

  test("comes after a redirect and an error of the level above", () =>
    quiet(async () => {
      const outer = ({ id }: { id: string }) => {
        if (id === "moved") return redirect("/about")
        if (id === "down") throw createError({ status: 503 })
        return "open"
      }
      const inner = reading("shop-gate", "/shop/:id/gate", () => rewrite("/login"))
      const { navigator, last } = site({
        routes: [reading("shop", "/shop/:id", outer, [inner]), page("login", "/login")],
      })
      await navigator.navigate("/shop/moved/gate")
      expect(last().route.path).toBe("/about")
      await navigator.navigate("/shop/down/gate")
      expect(last().payload.error).toMatchObject({ status: 503 })
      await navigator.navigate("/shop/1/gate")
      expect(last().route.path).toBe("/login")
    }))

  test.each(["returned", "thrown"])("one %s by the client part of a handler's middleware shows the error page", (how) =>
    quiet(async () => {
      const client = async () => {
        if (how === "thrown") throw rewrite("/about")
        return rewrite("/about")
      }
      const { navigator, answers, last } = site()
      const stub = serverFunctionStub("post", {
        method: "GET",
        url: "/_hamur/fn/post",
        middleware: [defineMiddleware({ client })],
      })
      answers.post = (_input, signal) => stub(undefined, { signal })
      await navigator.navigate("/posts/2")
      expect(last().route.name).toBe("error")
      expect(last().payload.error).toMatchObject({ status: 500 })
    }),
  )

  test.each(["returned", "thrown"])("one %s by a handler shows the same error on a click as in the document", (how) =>
    quiet(async () => {
      const getPost = defineHandler({
        method: "GET",
        handler: () => {
          if (how === "thrown") throw rewrite("/about")
          return rewrite("/about")
        },
      })
      const url = "/_hamur/fn/post"
      nameServerFunction(getPost, { id: "post", label: "posts.ts#getPost", url })
      const documents: unknown[] = []
      const server = createAppHandler({
        routes: [
          {
            ...page("posts-id", "/posts/:id"),
            reads: { post: { h: "post" } },
            readHandlers: { post: async () => getPost },
          },
          page("about", "/about"),
        ],
        serverFunctions: new Map([
          ["post", { name: "getPost", label: "posts.ts#getPost", method: "GET" as const, load: async () => getPost }],
        ]),
        adapter: { render: async ({ payload }) => (documents.push(payload.error), { body: "" }) },
        rootId: "r",
        errorPage: "E",
        server: { logLevel: "silent" },
      })
      const failed = { status: 500, message: "Internal Server Error" }
      const response = await server.fetch(new Request("http://localhost/posts/2", { headers: { accept: "text/html" } }))
      expect(response.status).toBe(500)
      expect(documents).toMatchObject([failed])
      const fetched = spyOn(globalThis, "fetch").mockImplementation(((input: string, init?: RequestInit) =>
        server.fetch(new Request(new URL(input, "http://localhost"), init))) as typeof fetch)
      try {
        const { navigator, answers, last } = site()
        const stub = serverFunctionStub("post", { method: "GET", url })
        answers.post = (_input, signal) => stub(undefined, { signal })
        await navigator.navigate("/posts/2")
        expect(last().route.name).toBe("error")
        expect(last().payload.error).toMatchObject(failed)
      } finally {
        fetched.mockRestore()
      }
    }),
  )
})
