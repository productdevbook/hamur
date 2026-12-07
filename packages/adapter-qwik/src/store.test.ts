import { expect, test } from "bun:test"
import type { ResolvedRoute } from "hamur/adapter"
import { inRoot, routeValue } from "./store.ts"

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
