import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createError } from "../error.ts"
import type { Head, HeadInput } from "../head.ts"
import type { Navigator } from "./index.ts"
import type { LazyRoute } from "../routes.ts"
import {
  bindNavigator,
  install,
  makeNavigator,
  page,
  quiet,
  root,
  routesAnswer,
  testApp,
  uninstall,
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

describe("the head of a load file", () => {
  function headSetup(routes: LazyRoute[], errorPage?: unknown) {
    const pushed: HeadInput[] = []
    const layers: Array<string | undefined> = []
    const disposed: HeadInput[] = []
    const updates: string[] = []
    const requests: string[] = []
    let applied = 0
    const app = testApp({
      head: {
        push: (input, options) => (
          pushed.push(input),
          layers.push(options?.layer),
          { patch() {}, dispose: () => void disposed.push(input) }
        ),
        render: () => ({ title: "", head: "", htmlAttrs: "", bodyAttrs: "" }) as unknown as ReturnType<Head["render"]>,
        apply: () => void applied++,
      },
    })
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), ...routes],
      errorPage,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      app,
      adapter: { update: (ctx) => void updates.push(`${ctx.route.name}:${pushed.length - disposed.length}`) },
      fetch: async (input) => (requests.push(input), routesAnswer({})),
    })
    return { navigator, pushed, layers, disposed, updates, requests, applied: () => applied }
  }

  test("a navigation pushes the head of the load's data before adapter.update, without a request, and the next one replaces it", () =>
    quiet(async () => {
      let loads = 0
      const heads: unknown[] = []
      const post = {
        ...page("post", "/blog/:slug"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: ({ params }: { params: Record<string, string | string[]> }) => (
            loads++,
            { title: `Post ${params.slug}` }
          ),
          head: ({ data }: { data: { title: string } }) => (
            heads.push(data),
            { title: data.title, seo: { description: "d" } }
          ),
        }),
      }
      const { navigator, pushed, disposed, updates, requests, applied } = headSetup([post])
      await navigator.navigate("/blog/a")
      expect(loads).toBe(1)
      expect(heads).toEqual([{ title: "Post a" }])
      expect(pushed).toEqual([{ title: "Post a", meta: [{ name: "description", content: "d" }] }])
      expect(updates).toEqual(["post:1"])
      expect(requests).toEqual([])
      expect(applied()).toBeGreaterThan(0)
      await navigator.navigate("/blog/b")
      expect(loads).toBe(2)
      expect(pushed.map((input) => input.title)).toEqual(["Post a", "Post b"])
      expect(disposed.map((input) => input.title)).toEqual(["Post a"])
      expect(requests).toEqual([])
    }))

  test("the entries of a load head go in the route layer", () =>
    quiet(async () => {
      const post = {
        ...page("post", "/blog/:slug"),
        hasLoader: true,
        sharedLoader: async () => ({ load: () => 1, head: () => ({ title: "Post" }) }),
      }
      const { navigator, layers } = headSetup([post])
      await navigator.navigate("/blog/a")
      expect(layers).toEqual(["route"])
    }))

  test("a page without a head export pushes nothing and drops the previous page's head", () =>
    quiet(async () => {
      const withHead = {
        ...page("a", "/a"),
        hasLoader: true,
        sharedLoader: async () => ({ load: () => 1, head: () => ({ title: "A" }) }),
      }
      const plain = { ...page("b", "/b"), hasLoader: true, sharedLoader: async () => ({ load: () => 2 }) }
      const { navigator, pushed, disposed } = headSetup([withHead, plain])
      await navigator.navigate("/a")
      await navigator.navigate("/b")
      expect(pushed.map((input) => input.title)).toEqual(["A"])
      expect(disposed.map((input) => input.title)).toEqual(["A"])
    }))

  const queryPage = (counter: { loads: number }) => ({
    ...page("p", "/p"),
    hasLoader: true,
    sharedLoader: async () => ({
      load: () => ({ n: ++counter.loads }),
      head: ({ data, url }: { data: { n: number }; url: URL }) => ({
        title: `n${data.n} x${url.searchParams.get("x") ?? ""}`,
      }),
    }),
  })

  test("router.refresh re-runs head with the new data and replaces the entries", () =>
    quiet(async () => {
      const counter = { loads: 0 }
      const { navigator, pushed, disposed } = headSetup([queryPage(counter)])
      await navigator.navigate("/p")
      await navigator.refresh()
      expect(counter.loads).toBe(2)
      expect(pushed.map((input) => input.title)).toEqual(["n1 x", "n2 x"])
      expect(disposed.map((input) => input.title)).toEqual(["n1 x"])
    }))

  test("a query-only shallow update re-runs head with the data on screen and the new query", () =>
    quiet(async () => {
      const counter = { loads: 0 }
      const { navigator, pushed, disposed } = headSetup([queryPage(counter)])
      await navigator.navigate("/p")
      await navigator.navigate("/p?x=1", { shallow: true })
      expect(counter.loads).toBe(1)
      expect(pushed.map((input) => input.title)).toEqual(["n1 x", "n1 x1"])
      expect(disposed.map((input) => input.title)).toEqual(["n1 x"])
    }))

  test("a head of a layout route runs with the data the layout kept, outermost first", () =>
    quiet(async () => {
      const seen: string[] = []
      const parent = {
        ...page("blog", "/blog"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: () => "B",
          head: ({ data }: { data: string }) => (seen.push(`blog ${data}`), { title: "Blog" }),
        }),
        children: [
          {
            ...page("post", "/blog/:slug"),
            hasLoader: true,
            sharedLoader: async () => ({
              load: async ({ parent }: { parent(): Promise<string> }) => `${await parent()}P`,
              head: ({ data }: { data: string }) => (seen.push(`post ${data}`), { title: data }),
            }),
          },
        ],
      }
      const { navigator, pushed } = headSetup([parent])
      await navigator.navigate("/blog/a")
      expect(seen).toEqual(["blog B", "post BP"])
      expect(pushed.map((input) => input.title)).toEqual(["Blog", "BP"])
    }))

  test("a throwing head shows the error page and leaves the previous head out", () =>
    quiet(async () => {
      const bad = {
        ...page("bad", "/bad"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: () => 1,
          head: () => {
            throw createError({ status: 500, message: "no head" })
          },
        }),
      }
      const { navigator, updates, pushed } = headSetup([bad], "E")
      await navigator.navigate("/bad")
      expect(updates.at(-1)?.startsWith("error")).toBe(true)
      expect(pushed.every((input) => input.title?.startsWith("500"))).toBe(true)
    }))
})
