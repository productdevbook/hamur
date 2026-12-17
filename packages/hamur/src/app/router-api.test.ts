import { expect, test } from "bun:test"
import type { ResolvedRoute } from "../adapter/types.ts"
import { createHref } from "./location.ts"
import { createRouterApi } from "./router-api.ts"

const routes = [
  { name: "index", path: "/", children: [] },
  { name: "users", path: "/users", children: [{ name: "users-id", path: "/users/:id", children: [] }] },
]
const route: ResolvedRoute = {
  name: "users-id",
  path: "/users/4",
  fullPath: "/users/4?tab=a",
  params: { id: "4" },
  query: { tab: "a" },
  search: { tab: "a" },
  hash: "",
  meta: {},
  matched: [],
}

test("on the server resolve, getRoutes, hasRoute and currentRoute read the render's route table and route", () => {
  const router = createRouterApi({
    baseURL: "/app/",
    href: createHref(routes, "/app/"),
    route,
    url: new URL("http://localhost/app/users/4?tab=a"),
  })
  expect(router.resolve({ name: "users-id", params: { id: 1 as never } })).toEqual({
    href: "/app/users/1",
    path: "/users/1",
    name: "users-id",
    params: { id: "1" },
    query: {},
    hash: "",
  })
  expect(router.resolve("/users/2?x=1#h")).toEqual({
    href: "/app/users/2?x=1#h",
    path: "/users/2",
    name: "users-id",
    params: { id: "2" },
    query: { x: "1" },
    hash: "#h",
  })
  expect(router.resolve("/nope")).toEqual({ href: "/app/nope", path: "/nope", params: {}, query: {}, hash: "" })
  expect(router.getRoutes()).toEqual([
    { name: "index", path: "/" },
    { name: "users", path: "/users" },
    { name: "users-id", path: "/users/:id" },
  ])
  expect(router.hasRoute("users-id")).toBe(true)
  expect(router.hasRoute("nope")).toBe(false)
  expect(router.currentRoute).toBe(route)
})

test("on the server the guard registrations do nothing and return a remover, go does nothing, isReady is resolved and navigate throws", async () => {
  const router = createRouterApi({ baseURL: "/", href: createHref(routes, "/"), route })
  let ran = false
  const removers = [
    router.beforeEach(() => void (ran = true)),
    router.afterEach(() => void (ran = true)),
    router.onError(() => void (ran = true)),
  ]
  for (const remove of removers) remove()
  router.go(-1)
  await router.isReady()
  expect(ran).toBe(false)
  expect(() => router.push("/x")).toThrow("navigate() is only available in the browser")
  expect(() => createRouterApi({ unavailable: () => new Error("custom") }).back()).toThrow("custom")
})

test("in an island navigate, push and replace throw with the call that works there", () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, "customElements")
  Object.defineProperty(globalThis, "customElements", {
    value: { get: (name: string) => (name === "hamur-island" ? class {} : undefined) },
    configurable: true,
    writable: true,
  })
  try {
    const router = createRouterApi({ baseURL: "/", route, unavailable: () => new Error("custom") })
    const message = "navigate() is not available in an island; call navigateTo(to) of hamur/app"
    expect(() => router.navigate("/x")).toThrow(message)
    expect(() => router.push("/x")).toThrow(message)
    expect(() => router.replace("/x")).toThrow(message)
    expect(() => router.back()).toThrow("custom")
  } finally {
    if (saved) Object.defineProperty(globalThis, "customElements", saved)
    else delete (globalThis as { customElements?: unknown }).customElements
  }
})

test("without a route table a named location resolves through href", () => {
  const router = createRouterApi({
    baseURL: "/",
    href: (to) => (typeof to === "string" ? to : `/users/${String((to.params as { id: unknown }).id)}`),
    route,
  })
  expect(router.resolve({ name: "users-id", params: { id: 1 as never } })).toEqual({
    href: "/users/1",
    path: "/users/1",
    name: "users-id",
    params: { id: "1" },
    query: {},
    hash: "",
  })
})

test("in the browser app paths get the base before they reach the navigator; a guard's string answer reaches it as given, for resolveRedirect", async () => {
  const calls: unknown[][] = []
  let guard: ((to: ResolvedRoute, from: ResolvedRoute) => unknown) | undefined
  const navigator = {
    navigate: async (to: unknown) => void calls.push(["navigate", to]),
    resolve: (to: unknown) => (calls.push(["resolve", to]), { href: "", path: "", params: {}, query: {}, hash: "" }),
    beforeEach: (fn: typeof guard) => ((guard = fn), () => {}),
    currentRoute: route,
  }
  const router = createRouterApi({ navigator, baseURL: "/app/" })
  await router.push("/a")
  router.resolve("/b")
  router.beforeEach(() => "/login")
  expect(await guard!(route, route)).toBe("/login")
  expect(calls).toEqual([
    ["navigate", "/app/a"],
    ["resolve", "/app/b"],
  ])
  expect(router.currentRoute).toBe(route)
})

test('canGoBack is false on the server and pushState throws; in the browser pushState and replaceState get the base, except for ""', () => {
  const server = createRouterApi({ baseURL: "/", href: createHref(routes, "/"), route })
  expect(server.canGoBack()).toBe(false)
  expect(() => server.pushState("/x", {})).toThrow("pushState() is only available in the browser")
  const calls: unknown[][] = []
  const router = createRouterApi({
    navigator: {
      canGoBack: () => true,
      pushState: (to: string, state: unknown) => void calls.push(["push", to, state]),
      replaceState: (to: string, state: unknown) => void calls.push(["replace", to, state]),
    },
    baseURL: "/app/",
  })
  expect(router.canGoBack()).toBe(true)
  router.pushState("/photo/1", { modal: true })
  router.replaceState("", { tab: 2 })
  expect(calls).toEqual([
    ["push", "/app/photo/1", { modal: true }],
    ["replace", "", { tab: 2 }],
  ])
  expect(() => router.pushState("javascript:alert(1)", {})).toThrow(
    'Link target "javascript:…" blocked by app.linkProtocols',
  )
  expect(() => router.replaceState("data:text/html,x", {})).toThrow("blocked by app.linkProtocols")
  expect(calls).toHaveLength(2)
})

test("an updater on a page whose path starts with // asks the navigator for a URL of the origin, under the base", async () => {
  for (const [baseURL, current] of [
    ["/", "http://localhost//evil.test/x"],
    ["/app/", "http://localhost/app//evil.test/x"],
  ] as const) {
    const asked: string[] = []
    const navigator = {
      navigate: async (to: unknown) => void asked.push(new URL(String(to), current).href),
      currentRoute: { ...route, path: "//evil.test/x", fullPath: "//evil.test/x?a=1", search: { a: "1" } },
    }
    await createRouterApi({ navigator, baseURL }).navigate({ query: (query) => query })
    expect(asked).toEqual([`${current}?a=1`])
  }
})

test("a { query } location is the whole query of the page on screen, with the keys of searchRetain", async () => {
  const calls: unknown[][] = []
  const navigator = {
    navigate: async (to: unknown) => void calls.push(["navigate", to]),
    replace: async (to: unknown) => void calls.push(["replace", to]),
    currentRoute: {
      ...route,
      path: "/list",
      fullPath: "/list?view=grid&page=1#top",
      query: { view: "grid", page: "1" },
      search: { view: "grid", page: "1" },
      hash: "#top",
      matched: [{ name: "list", path: "/list", meta: {}, searchRetain: ["view"] }],
    },
  }
  const router = createRouterApi({ navigator, baseURL: "/app/" })
  await router.navigate({ query: { sort: "name" } })
  await router.replace({ query: { sort: ["a", null], view: null }, hash: "end" })
  await router.push({ query: (prev) => ({ ...prev, page: "2" }) })
  expect(calls).toEqual([
    ["navigate", "/app/list?view=grid&sort=name#top"],
    ["replace", "/app/list?sort=a#end"],
    ["navigate", "/app/list?view=grid&page=2#top"],
  ])
  expect(() => createRouterApi({ href: createHref(routes, "/"), route }).resolve({ path: "/a?b=1" })).toThrow(
    "HAMUR_E3079",
  )
  expect(
    createRouterApi({ href: createHref(routes, "/"), route, url: new URL("http://localhost/users/4?tab=a") }).resolve({
      query: { tab: "b" },
    }),
  ).toMatchObject({ href: "/users/4?tab=b", name: "users-id", params: { id: "4" } })
})
