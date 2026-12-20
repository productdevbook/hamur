import { expect, spyOn, test } from "bun:test"
import { createFetchLoop } from "../shared/fetch.ts"
import { runLoaders, type BaseLoaderContext, type LoaderContext, type LoaderModule } from "./loader.ts"
import { urlReadsOf } from "./data.ts"
import { trackUrlReads, type UrlReads } from "./url-reads.ts"

const href = "http://localhost/docs/en/a?page=2&tab=x#top"
const context = (searchKeys?: string[]): BaseLoaderContext => {
  const params = { lang: "en", slug: "a" }
  const query = searchKeys ? { page: "2" } : { page: "2", tab: "x" }
  return {
    params,
    query,
    search: { ...query },
    url: new URL(searchKeys ? "http://localhost/docs/en/a?page=2#top" : href),
    route: {
      name: "doc",
      path: "/docs/en/a",
      fullPath: "/docs/en/a?page=2&tab=x#top",
      params,
      query,
      search: { ...query },
      hash: "#top",
      meta: { title: "Doc" },
      matched: [],
    },
  } as unknown as BaseLoaderContext
}

async function readsOf(load: (ctx: LoaderContext) => unknown, searchKeys?: string[]): Promise<UrlReads | undefined> {
  const [outcome] = await runLoaders(
    [{ name: "doc", loader: async () => ({ load }) as LoaderModule, ...(searchKeys ? { searchKeys } : {}) }],
    context(searchKeys),
  )
  return outcome?.type === "data" ? outcome.urlReads : undefined
}

const nothing = { params: [], search: [] }

test("a param read by name or through ctx.route.params records that param", async () => {
  expect(await readsOf(({ params }) => params.lang)).toEqual({ params: ["lang"], search: [] })
  expect(await readsOf(({ route }) => route.params.slug)).toEqual({ params: ["slug"], search: [] })
  expect(await readsOf(({ params: { lang } }) => lang)).toEqual({ params: ["lang"], search: [] })
})

test("asking only for names (`in`, `Object.keys`, `for…in`, an absent key) records nothing: the navigator compares the names of the params and query keys itself", async () => {
  const names: Array<(ctx: LoaderContext) => unknown> = [
    ({ params }) => "slug" in params,
    ({ params }) => Object.keys(params),
    ({ params }) => {
      const found: string[] = []
      for (const name in params) found.push(name)
      return found
    },
    ({ params }) => (params as Record<string, unknown>).missing,
    ({ query }) => Object.keys(query),
    ({ query }) => "q" in query,
    ({ route }) => "page" in route.search,
  ]
  for (const load of names) expect(await readsOf(load)).toEqual(nothing)
})

test("any listing of ctx.params or ctx.route.params that reads the values records every param", async () => {
  const listings: Array<(ctx: LoaderContext) => unknown> = [
    ({ params }) => Object.entries(params),
    ({ params }) => ({ ...params }),
    ({ params }) => JSON.stringify(params),
    ({ route }) => Object.values(route.params),
  ]
  for (const load of listings) expect(await readsOf(load)).toEqual({ params: ["lang", "slug"], search: [] })
})

test("a query key read from ctx.query, ctx.route.query or url.searchParams get, getAll and has records that key", async () => {
  expect(await readsOf(({ query }) => query.page)).toEqual({ params: [], search: ["page"] })
  expect(await readsOf(({ route }) => route.query.tab)).toEqual({ params: [], search: ["tab"] })
  expect(await readsOf(({ url }) => url.searchParams.get("page"))).toEqual({ params: [], search: ["page"] })
  expect(await readsOf(({ url }) => url.searchParams.getAll("tab"))).toEqual({ params: [], search: ["tab"] })
  expect(await readsOf(({ url }) => url.searchParams.has("q"))).toEqual({ params: [], search: ["q"] })
})

test("any listing of ctx.query or ctx.route.query that reads the values records each key", async () => {
  const listings: Array<(ctx: LoaderContext) => unknown> = [
    ({ query }) => Object.values(query),
    ({ query }) => ({ ...query }),
    ({ route }) => JSON.stringify(route.query),
  ]
  for (const load of listings) expect(await readsOf(load)).toEqual({ params: [], search: ["page", "tab"] })
})

test("any listing of url.searchParams records every key", async () => {
  const listings: Array<(ctx: LoaderContext) => unknown> = [
    ({ url }) => [...url.searchParams.keys()],
    ({ url }) => [...url.searchParams.entries()],
    ({ url }) => url.searchParams.forEach(() => {}),
    ({ url }) => url.searchParams.size,
    ({ url }) => [...url.searchParams],
    ({ url }) => url.searchParams.toString(),
  ]
  for (const load of listings) expect(await readsOf(load)).toEqual({ params: [], search: true })
})

test("any read of ctx.search records every key", async () => {
  expect(await readsOf(({ search }) => search.page)).toEqual({ params: [], search: true })
  expect(await readsOf(({ route }) => route.search.tab)).toEqual({ params: [], search: true })
})

test("without a search schema ctx.search is ctx.query, so a read of one key records that key", async () => {
  const ctx = context()
  const query = { page: "2", tab: "x" }
  const [outcome] = await runLoaders(
    [
      {
        name: "doc",
        loader: async () =>
          ({
            load: (run: LoaderContext) => [run.search === run.query, run.params === run.route.params, run.search.page],
          }) as LoaderModule,
      },
    ],
    { ...ctx, query, search: query, route: { ...ctx.route, query, search: query } },
  )
  expect(outcome?.type === "data" && [outcome.data, outcome.urlReads]).toEqual([
    [true, true, "2"],
    { params: [], search: ["page"] },
  ])
})

test("structuredClone, JSON.stringify, a spread and a $fetch body take params, query and search as before and record every key", async () => {
  const sent: unknown[] = []
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (_input: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)))
    return new Response("{}", { headers: { "content-type": "application/json" } })
  }) as typeof fetch)
  try {
    const $fetch = createFetchLoop()
    const uses: Array<[string, (value: object) => unknown]> = [
      ["structuredClone", (value) => structuredClone(value)],
      ["JSON.stringify", (value) => JSON.parse(JSON.stringify(value))],
      ["spread", (value) => ({ ...value })],
      [
        "$fetch body",
        async (value) => (await $fetch("http://localhost/api", { method: "POST", body: value }), sent.at(-1)),
      ],
    ]
    for (const [name, use] of uses) {
      const ctx = context()
      for (const part of ["params", "query", "search"] as const) {
        const [outcome] = await runLoaders(
          [{ name: "doc", loader: async () => ({ load: (run: LoaderContext) => use(run[part]) }) as LoaderModule }],
          ctx,
        )
        expect([name, part, outcome?.type === "data" && outcome.data]).toEqual([name, part, { ...ctx[part] }])
        expect([name, part, outcome?.type === "data" && outcome.urlReads]).toEqual([
          name,
          part,
          part === "params"
            ? { params: ["lang", "slug"], search: [] }
            : { params: [], search: part === "query" ? ["page", "tab"] : true },
        ])
      }
    }
  } finally {
    fetchSpy.mockRestore()
  }
})

test("url.pathname and route.path record every param", async () => {
  expect(await readsOf(({ url }) => url.pathname)).toEqual({ params: true, search: [] })
  expect(await readsOf(({ route }) => route.path)).toEqual({ params: true, search: [] })
})

test("url.href, url.search, url.toString(), url.toJSON() and route.fullPath record every param and every key", async () => {
  const whole: Array<(ctx: LoaderContext) => unknown> = [
    ({ url }) => url.href,
    ({ url }) => url.search,
    ({ url }) => url.toString(),
    ({ url }) => `${url}`,
    ({ url }) => url.toJSON(),
    ({ url }) => JSON.stringify({ url }),
    ({ route }) => route.fullPath,
  ]
  for (const load of whole) expect(await readsOf(load)).toEqual({ params: true, search: true })
})

test("url.origin, host, protocol and hash, route.name, meta and hash record nothing", async () => {
  expect(
    await readsOf(({ url, route }) => [
      url.origin,
      url.host,
      url.hostname,
      url.protocol,
      url.hash,
      route.name,
      route.meta,
      route.hash,
    ]),
  ).toEqual(nothing)
})

test("with searchKeys the reads name the keys the context holds; a listing still counts as every key", async () => {
  expect(await readsOf(({ query }) => query.page, ["page"])).toEqual({ params: [], search: ["page"] })
  expect(await readsOf(({ url }) => url.search, ["page"])).toEqual({ params: true, search: true })
})

test("a read inside ctx.untrack records nothing, and neither does a read after the promise settled", async () => {
  expect(await readsOf(({ params, untrack }) => untrack(() => params.lang))).toEqual(nothing)
  const tracker = trackUrlReads()
  const ctx = tracker.view(context())
  void ctx.query.page
  tracker.stop()
  void ctx.params.slug
  void ctx.url.href
  expect(tracker.reads()).toEqual({ params: [], search: ["page"] })
})

test("a read after the first await counts until the promise settles", async () => {
  expect(
    await readsOf(async ({ params, query }) => {
      await new Promise((resolve) => setTimeout(resolve, 1))
      return [params.slug, query.tab]
    }),
  ).toEqual({ params: ["slug"], search: ["tab"] })
})

test("the URL parts keep their values and types", async () => {
  const [outcome] = await runLoaders(
    [
      {
        name: "doc",
        loader: async () =>
          ({
            load: ({ url, params, query }: LoaderContext) => ({
              url: url instanceof URL,
              path: url.pathname,
              next: new URL("/x", url).href,
              params: { ...params },
              page: query.page,
            }),
          }) as LoaderModule,
      },
    ],
    context(),
  )
  expect(outcome?.type === "data" && outcome.data).toEqual({
    url: true,
    path: "/docs/en/a",
    next: "http://localhost/x",
    params: { lang: "en", slug: "a" },
    page: "2",
  })
})

test("urlReadsOf keeps only well-formed records", () => {
  expect(
    urlReadsOf({
      a: { params: ["lang"], search: true },
      b: { params: "lang", search: [] },
      c: { params: [1], search: [] },
      d: null,
    }),
  ).toEqual({ a: { params: ["lang"], search: true } })
  expect(urlReadsOf([])).toEqual({})
  expect(urlReadsOf(undefined)).toEqual({})
})
