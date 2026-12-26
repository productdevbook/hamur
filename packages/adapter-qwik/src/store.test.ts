import { expect, test } from "bun:test"
import type { ResolvedRoute, RouteValue } from "hamur/adapter"
import {
  type StoreEntry,
  type StoreTree,
  holdLink,
  inRoot,
  keepSlotRoutes,
  linkMatch,
  linkOwners,
  navigationOf,
  refreshLinks,
  routeAt,
  routeValue,
  slotOf,
  storeValue,
  treeAt,
  writeInto,
} from "./store.ts"

const route = (state: Record<string, unknown>) =>
  ({ path: "/", search: {}, meta: {}, matched: [], state }) as unknown as ResolvedRoute

test("a navigation state that holds itself is left out of the route instead of overflowing the stack", () => {
  const cyclic: Record<string, unknown> = { name: "loop" }
  cyclic.self = cyclic
  const value = routeValue(route({ cyclic, kept: { n: 1, list: [1, { deep: true }] } }))
  expect(value.state).toEqual({ kept: { n: 1, list: [1, { deep: true }] } })
})

test("a value shared twice without a cycle stays", () => {
  const shared = { n: 1 }
  expect(routeValue(route({ a: shared, b: shared })).state).toEqual({ a: { n: 1 }, b: { n: 1 } })
})

test("an element belongs to a root when the root contains it; an event with no element belongs to every root", () => {
  const inside = {} as Element
  const root = { contains: (candidate: unknown) => candidate === inside } as unknown as Element
  expect(inRoot(root, inside)).toBe(true)
  expect(inRoot(root, {} as Element)).toBe(false)
  expect(inRoot(root, undefined)).toBe(true)
})

const page = (path: string, extra: Partial<ResolvedRoute> = {}) =>
  ({
    name: path,
    path,
    fullPath: path,
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
    ...extra,
  }) as ResolvedRoute

test("a slot's tree is kept on its entry; treeAt walks into it and routeAt gives the slot's own route with the page's history entry", () => {
  const ctx = {
    baseURL: "/",
    payload: {},
    route: page("/dash/a", { key: "k1", navigationType: "push" }),
    tree: {
      components: [
        {
          id: "dash",
          component: "Dash",
          outlets: {
            team: { components: [{ id: "dash/@team/a", component: "TeamA" }] },
            modal: { components: [{ id: "photo", component: "Photo" }], route: page("/photo/1") },
          },
        },
        { id: "dash/a", component: "A" },
      ],
    },
  }
  const store = storeValue(ctx as never)
  expect(treeAt(store, [{ index: 0, name: "team" }])?.components.map((entry) => entry.id)).toEqual(["dash/@team/a"])
  expect(treeAt(store, [{ index: 0, name: "nope" }])).toBeUndefined()
  expect(routeAt(store, [{ index: 0, name: "team" }]).path).toBe("/dash/a")
  const intercepted = routeAt(store, [{ index: 0, name: "modal" }])
  expect(intercepted.path).toBe("/photo/1")
  expect(intercepted.key).toBe("k1")
  expect(intercepted.navigationType).toBe("push")
})

test("the store's route carries the route state of useRoute()", () => {
  const route = storeValue({
    baseURL: "/",
    payload: { status: 201 },
    route: page("/"),
    tree: { components: [] },
  } as never).route
  expect(route.status).toBe(201)
  expect(route.groups).toEqual([])
  expect(route.navigationType).toBe("initial")
  expect(route.error).toBeUndefined()
})

test("writeInto writes changed keys in place, removes the missing ones and keeps an equal value", () => {
  const params = { id: "1" }
  const target: Record<string, unknown> = { path: "/a", params, gone: true }
  writeInto(target, { path: "/b", params: { id: "1" } })
  expect(target).toEqual({ path: "/b", params: { id: "1" } })
  expect(target.params).toBe(params)
})

const slotRoute = (path: string, extra: Partial<ResolvedRoute> = {}) => page(path, extra) as unknown as RouteValue

const withSlot = (name: string, tree: StoreTree): StoreEntry[] => [
  { id: "owner", component: "Owner", outlets: { [name]: tree } },
]

test("keepSlotRoutes writes a slot's new route into the object the previous tree held and puts that object in the new tree", () => {
  const held = slotRoute("/photo/1", { params: { id: "1" } })
  const heldDeep = slotRoute("/deep/1")
  const previous = withSlot("modal", {
    route: held,
    components: withSlot("deep", { components: [], route: heldDeep }),
  })
  const nextDeep = { components: [], route: slotRoute("/deep/2") }
  const next = withSlot("modal", {
    route: slotRoute("/photo/2", { params: { id: "2" } }),
    components: withSlot("deep", nextDeep),
  })
  keepSlotRoutes(previous, next)
  expect(next[0]!.outlets!.modal!.route).toBe(held)
  expect(held.path).toBe("/photo/2")
  expect(held.params).toEqual({ id: "2" })
  expect(nextDeep.route).toBe(heldDeep)
  expect(heldDeep.path).toBe("/deep/2")
})

test("keepSlotRoutes leaves a slot that had no route, or has none now, as it is", () => {
  const route = slotRoute("/photo/1")
  const next = withSlot("modal", { components: [], route })
  keepSlotRoutes(withSlot("modal", { components: [] }), next)
  expect(next[0]!.outlets!.modal!.route).toBe(route)
  keepSlotRoutes(undefined, next)
  expect(next[0]!.outlets!.modal!.route).toBe(route)
  const closed = withSlot("modal", { components: [] })
  keepSlotRoutes(withSlot("modal", { components: [], route }), closed)
  expect(closed[0]!.outlets!.modal!.route).toBeUndefined()
})

test("a slot name is an own key of the entry's slots: constructor is not a slot unless it is declared", () => {
  const entries = withSlot("team", { components: [] })
  expect(slotOf(entries[0], "team")).toEqual({ components: [] })
  expect(slotOf(entries[0], "constructor")).toBeUndefined()
  expect(treeAt({ tree: entries }, [{ index: 0, name: "constructor" }])).toBeUndefined()
  expect(slotOf(withSlot("constructor", { components: [] })[0], "constructor")).toEqual({ components: [] })
})

test("writeInto compares by value and type: a Date is not its ISO string, a bigint compares by value, and a bigint does not throw", () => {
  const at = new Date(0)
  const target: Record<string, unknown> = { state: { at, big: 1n, list: [1, { n: 1 }] } }
  writeInto(target, { state: { at: at.toISOString(), big: 1n, list: [1, { n: 1 }] } })
  expect((target.state as { at: unknown }).at).toBe(at.toISOString())
  const state = target.state
  writeInto(target, { state: { at: at.toISOString(), big: 1n, list: [1, { n: 1 }] } })
  expect(target.state).toBe(state)
  writeInto(target, { state: { at: at.toISOString(), big: 2n, list: [1, { n: 1 }] } })
  expect((target.state as { big: unknown }).big).toBe(2n)
})

test("a page entry keeps its markdownPage in the store and a layout entry has none", () => {
  const markdownPage = { frontmatter: { title: "A" }, headings: [{ depth: 1, id: "a", text: "A" }], toc: [] }
  const value = storeValue({
    baseURL: "/",
    payload: {},
    route: page("/a"),
    tree: {
      components: [
        { id: "layout:default", component: "Layout" },
        { id: "a", component: "Page", markdownPage },
      ],
    },
  } as never)
  expect(value.tree[0]).not.toHaveProperty("markdownPage")
  expect(value.tree[1]!.markdownPage).toEqual(markdownPage)
})

test("a level keeps the records of its reads in the store, and their values are beside the data", () => {
  const reads = { post: { h: "post-id", i: { id: { "~p": "id" } } } }
  const value = storeValue({
    baseURL: "/",
    payload: { reads: { a: { post: "seven" } } },
    route: page("/a"),
    tree: {
      components: [
        { id: "layout:default", component: "Layout" },
        { id: "a", component: "Page", reads },
      ],
    },
  } as never)
  expect(value.tree[0]).not.toHaveProperty("reads")
  expect(value.tree[1]!.reads).toEqual(reads)
  expect(value.reads).toEqual({ a: { post: "seven" } })
})

test("the navigation store copies pending on every change, so a Qwik app always counts as reading it and keeps the pending hold", () => {
  const seen = { read: false }
  const state = Object.defineProperty({ state: "loading" as const }, "pending", {
    enumerable: true,
    get() {
      seen.read = true
      return false
    },
  })
  expect(navigationOf(state)).toEqual({ state: "loading", pending: false })
  expect(seen.read).toBe(true)
})

test("a navigation writes the match of each known link path that changed and leaves the others", () => {
  const about = page("/docs/about", {
    matched: [
      { name: "docs", path: "/docs" },
      { name: "docs-about", path: "/docs/about" },
    ],
  } as never)
  const written: string[] = []
  const links = new Proxy<Record<string, number>>(
    { "/": 2, "/docs": 0, "/docs/about": 0, "/blog": 0 },
    { set: (target, key, value) => (written.push(String(key)), (target[String(key)] = value), true) },
  )
  refreshLinks({ links, route: about as RouteValue })
  expect({ ...links }).toEqual({ "/": 0, "/docs": 1, "/docs/about": 2, "/blog": 0 })
  expect(written.sort()).toEqual(["/", "/docs", "/docs/about"])
  expect(linkMatch("/docs/about?tab=1", about as RouteValue)).toBe(1)
})

test("a shared destination leaves the route store with its last link", () => {
  const links: Record<string, number> = { "/next": 0 }
  linkOwners(links)
  links["/first"] = 1
  const release = holdLink(links, "/first")
  const other = holdLink(links, "/first")
  release()
  expect(links["/first"]).toBe(1)
  other()
  expect(links).toEqual({ "/next": 0 })
})

test("a resumed link still follows navigation after a browser link to the same path leaves", () => {
  const links = { "/next": 0 }
  const release = holdLink(links, "/next")
  release()
  refreshLinks({ links, route: page("/next") as RouteValue })
  expect(links["/next"]).toBe(2)
})
