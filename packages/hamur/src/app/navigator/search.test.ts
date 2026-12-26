import { afterEach, beforeEach, expect, test } from "bun:test"
import type { Navigator } from "./index.ts"
import { postsSearch, schemaOf } from "../../../../../tests/utils/search.ts"
import type { StandardSchemaV1 } from "../../server/standard-schema.ts"
import { createRouterApi } from "../router-api.ts"
import { defineSearchCodec, setSearchCodec } from "../search-codec.ts"
import {
  bindNavigator,
  documentListeners,
  install,
  makeNavigator,
  page,
  root,
  routesAnswer,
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

function searchSetup(search: StandardSchemaV1<Record<string, string | string[]>, unknown>) {
  const requests: string[] = []
  const posts = { ...page("posts", "/posts"), component: async () => ({ default: "posts", search }) }
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), posts],
    baseURL: "/",
    payload: { route: "posts", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update() {} },
    fetch: async (input) => (requests.push(input), routesAnswer({})),
  })
  return { requests }
}

test("searchQuery leaves out every key whose removal validates to the same search and keeps a value that differs", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts")
  expect(navigator!.searchQuery({ page: 1 })).toBe("")
  expect(navigator!.searchQuery({ page: 1, tab: "a" })).toBe("tab=a")
  expect(navigator!.searchQuery({ page: 2, tab: "a" })).toBe("page=2&tab=a")
  expect(navigator!.searchQuery({ page: 1, junk: "x" })).toBe("junk=x")
  expect(navigator!.searchQuery({ page: "abc" })).toBe("page=abc")
  expect(navigator!.searchQuery({ tab: undefined, page: 3 })).toBe("page=3")
  expect(await navigator!.searchQueryAsync({ page: 1, tab: "a" })).toBe("tab=a")
})

test("with an asynchronous search schema searchQuery keeps the whole query and searchQueryAsync trims it", async () => {
  searchSetup(schemaOf(async (input) => postsSearch["~standard"].validate(input) as never))
  await navigator!.navigate("/posts")
  expect(navigator!.searchQuery({ page: 1, tab: "a" })).toBe("page=1&tab=a")
  expect(await navigator!.searchQueryAsync({ page: 1, tab: "a" })).toBe("tab=a")
})

test("navigate({ query }) and replace({ query }) write the trimmed result of the updater", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts?page=3&tab=a")
  const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
  await router.navigate({ query: (prev) => ({ ...prev, page: 1 }) })
  expect(location.href).toBe("http://localhost/posts?tab=a")
  await router.replace({ query: () => ({ page: 1 }) })
  expect(location.href).toBe("http://localhost/posts")
})

test("a { query } location is the page on screen with that query, trimmed, from the navigator and a guard", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts?page=3&tab=a")
  await navigator!.navigate({ query: { page: 1, tab: "b" } })
  expect(location.href).toBe("http://localhost/posts?tab=b")
  await navigator!.replace({ query: { page: 2 }, hash: "top" })
  expect(location.href).toBe("http://localhost/posts?page=2#top")
  const remove = navigator!.beforeEach((to) => (to.query.page === "4" ? { query: { page: "5" } } : undefined))
  await navigator!.navigate("/posts?page=4&tab=a")
  remove()
  expect(location.href).toBe("http://localhost/posts?page=5")
})

test("a { query } location a later navigation overtakes while its trim runs goes nowhere", async () => {
  searchSetup(schemaOf(async (input) => (await Bun.sleep(5), postsSearch["~standard"].validate(input)) as never))
  await navigator!.navigate("/posts?page=3")
  const query = navigator!.navigate({ query: { page: 2 } })
  const index = navigator!.navigate("/")
  await Promise.all([query, index])
  expect(location.href).toBe("http://localhost/")
})

test("the navigator reads and writes the search through the codec of app/search.ts", async () => {
  const encode = (value: Record<string, unknown>) =>
    Object.keys(value).length ? `q=${encodeURIComponent(JSON.stringify(value))}` : ""
  setSearchCodec(
    defineSearchCodec({
      parse: (search) => JSON.parse(decodeURIComponent(new URLSearchParams(search).get("q") ?? "{}")),
      stringify: encode,
    }),
  )
  try {
    searchSetup(postsSearch)
    await navigator!.navigate(`/posts?${encode({ page: 3, tab: "a" })}`)
    expect(navigator!.currentRoute.search).toEqual({ page: 3, tab: "a" })
    expect(navigator!.searchQuery({ page: 1, tab: "a" })).toBe(encode({ tab: "a" }))
    const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
    await router.navigate({ query: (prev) => ({ ...prev, page: 1 }) })
    expect(location.href).toBe(`http://localhost/posts?${encode({ tab: "a" })}`)
  } finally {
    setSearchCodec(undefined)
  }
})

test("navigate and replace carry the searchRetain keys of the page on screen unless the target sets them", async () => {
  const list = { ...page("list", "/list"), component: async () => ({ default: "list", searchRetain: ["view"] }) }
  const detail = page("detail", "/list/:id")
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), list, detail],
    baseURL: "/",
    payload: { route: "list", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update() {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator!.navigate("/list?view=grid")
  const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
  await router.navigate("/list/a")
  expect(location.href).toBe("http://localhost/list/a?view=grid")
  await router.navigate("/list?view=grid")
  await router.navigate("/list/b?view=table")
  expect(location.href).toBe("http://localhost/list/b?view=table")
  await router.navigate("/list?view=grid")
  await router.replace("/list/c")
  expect(location.href).toBe("http://localhost/list/c?view=grid")
})

test("a link marked data-hamur-trim goes to its href without the keys at their default; an unmarked link is never rewritten", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts?page=3")
  const anchor = (href: string, trim: boolean) => ({
    getAttribute: (name: string) => (name === "href" ? href : null),
    hasAttribute: (name: string) => trim && name === "data-hamur-trim",
  })
  const click = async (target: unknown, goesTo: string) => {
    Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
    for (const fn of documentListeners.get("click") ?? [])
      fn({
        target: { closest: () => target },
        composedPath: () => [target],
        button: 0,
        defaultPrevented: false,
        preventDefault() {},
      } as never)
    await until(() => location.href === goesTo && navigator!.get().state === "idle")
  }
  await click(anchor("/posts?page=1&tab=a", true), "http://localhost/posts?tab=a")
  expect(location.href).toBe("http://localhost/posts?tab=a")
  await click(anchor("/posts?page=1", true), "http://localhost/posts")
  expect(location.href).toBe("http://localhost/posts")
  await navigator!.navigate("/posts?page=3")
  await click(anchor("/posts?page=1", false), "http://localhost/posts?page=1")
  expect(location.href).toBe("http://localhost/posts?page=1")
  delete (globalThis as Record<string, unknown>).HTMLAnchorElement
})

test("the first page after a hard load is trimmed too, with no navigation before the write", async () => {
  searchSetup(postsSearch)
  const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
  history.replaceState(null, "", "/posts?page=3")
  await router.replace({ query: () => ({ page: 1 }) })
  expect(location.href).toBe("http://localhost/posts")
})

test("a schema that throws while a marked link is clicked falls back to the untrimmed href", async () => {
  const throwing = schemaOf((input) => {
    if (input.page === undefined) throw new Error("boom")
    return { value: { page: Number(input.page) } }
  })
  searchSetup(throwing as never)
  await navigator!.navigate("/posts?page=3")
  Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
  const target = {
    getAttribute: (name: string) => (name === "href" ? "/posts?page=1" : null),
    hasAttribute: (name: string) => name === "data-hamur-trim",
  }
  for (const fn of documentListeners.get("click") ?? [])
    fn({
      target: { closest: () => target },
      composedPath: () => [target],
      button: 0,
      defaultPrevented: false,
      preventDefault() {},
    } as never)
  await until(() => location.href === "http://localhost/posts?page=1" && navigator!.get().state === "idle")
  expect(location.href).toBe("http://localhost/posts?page=1")
  delete (globalThis as Record<string, unknown>).HTMLAnchorElement
})

test("updaters in the same tick chain on the search last requested, and a write overtaken by another navigation is dropped", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts?page=3&tab=a")
  const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
  await Promise.all([
    router.replace({ query: (prev) => ({ ...prev, tab: "b" }) }),
    router.replace({ query: (prev) => ({ ...prev, page: 5 }) }),
  ])
  expect(location.href).toBe("http://localhost/posts?page=5&tab=b")
  const write = router.replace({ query: (prev) => ({ ...prev, tab: "late" }) })
  await navigator!.navigate("/")
  expect(await write).toEqual({ type: "superseded" })
  expect(location.href).toBe("http://localhost/")
})

test("a superseded search cannot call navigation hooks or blockers", async () => {
  const started = Promise.withResolvers<void>()
  const gate = Promise.withResolvers<void>()
  searchSetup(
    schemaOf(async () => {
      started.resolve()
      await gate.promise
      return { value: {} }
    }),
  )
  const asked: string[] = []
  navigator!.onBeforeNavigate(({ to }) => void asked.push(to!.path))
  navigator!.block(({ to }) => (asked.push(to!.path), false))
  const old = navigator!.navigate("/posts?page=2")
  await started.promise
  await navigator!.navigate("/")
  gate.resolve()
  await old
  expect(asked).not.toContain("/posts")
})
