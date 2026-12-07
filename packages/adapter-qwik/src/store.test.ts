import { expect, test } from "bun:test"
import type { ResolvedRoute } from "hamur/adapter"
import { inRoot, routeAt, routeValue, storeValue, treeAt, writeInto } from "./store.ts"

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
