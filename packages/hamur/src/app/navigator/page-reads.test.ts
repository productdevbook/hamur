import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { dataOfLevel } from "../../adapter/reads.ts"
import type { ClientContext, PageMeta } from "../../adapter/types.ts"
import type { ReadRecord } from "../../shared/page-reads.ts"
import { getCacheDropper } from "../data.ts"
import { createError } from "../error.ts"
import { param, read, searchParam, type Reads } from "../read.ts"
import { redirect } from "../redirect.ts"
import type { LayoutLoader, LazyRoute } from "../routes.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import { bindNavigator, install, makeNavigator, page, pop, quiet, root, uninstall, until } from "./test-helpers.ts"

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

/** Pages that read, with the calls their handlers got; `answers` replaces what a handler gives. */
function site(options: { meta?: PageMeta; module?: object; data?: NavigatorOptions["data"] } = {}) {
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
  ): LazyRoute => ({ ...route, component: async () => ({ default: route.name, reads, ...more }), reads: records })
  const failing = (name: string): LazyRoute => ({
    ...page(name, `/${name}`, true),
    sharedLoader: async () => ({
      load: () => {
        throw createError({ status: 503 })
      },
    }),
  })
  const module = { meta: options.meta ?? {}, ...options.module }
  const posts: LazyRoute = {
    ...reading(page("posts-id", "/posts/:id", true), post, module),
    sharedLoader: async () => ({ load: () => ({ user: "ada" }) }),
    slots: { side: { routes: [reading(page("posts-id@side", "/posts/:id"), side)] } },
  }
  const layout: LayoutLoader = Object.assign(async () => ({ default: "layout", reads: team.reads }), {
    reads: team.records,
  })
  const levels: Array<[id: string, reads: Reads]> = [
    ["layout:default", team.reads],
    ["posts-id", post.reads],
    ["posts-id@side", side.reads],
  ]
  history.replaceState(null, "", "/posts/1")
  const paints: ClientContext[] = []
  const made = makeNavigator({
    root,
    routes: [
      posts,
      page("about", "/about"),
      reading(page("twice", "/twice"), twice),
      { ...failing("covered"), error: async () => ({ default: "boundary" }) },
      failing("down"),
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
    },
    route: {
      name: "posts-id",
      path: "/posts/1",
      fullPath: "/posts/1",
      params: { id: "1" },
      query: {},
      search: {},
      hash: "",
      meta: options.meta ?? {},
      matched: [],
    },
    adapter: { update: (ctx) => void paints.push(ctx) },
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
    await navigator.refresh()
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
    expect(given()[1]).toEqual({ post: "post 2", list: "list" })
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

test("a refresh and a shallow navigation, which stay on the page, keep its reads, and the next navigation reads all", async () => {
  const { navigator, calls, ids, given, last } = site()
  await navigator.refresh()
  expect(given()).toEqual(SERVED)
  await navigator.navigate("/posts/1?tab=a", { shallow: true })
  expect(last().route.query).toEqual({ tab: "a" })
  expect(given()).toEqual(SERVED)
  expect(calls).toEqual([])
  await navigator.navigate("/posts/2")
  expect(ids().toSorted()).toEqual(["list", "post", "team", "who"])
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
    const { navigator, answers, calls, last } = site()
    answers.post = ({ id }) => (id === "2" ? new Promise(() => {}) : `post ${id}`)
    const left = navigator.navigate("/posts/2")
    await until(() => calls.length === 1)
    await Promise.all([left, navigator.navigate("/posts/3")])
    expect(calls[0]!.signal.aborted).toBe(true)
    expect(calls[1]!.signal.aborted).toBe(false)
    expect(last().route.params).toEqual({ id: "3" })
  })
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
