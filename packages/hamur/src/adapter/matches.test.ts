import { expect, test } from "bun:test"
import { matchesOf, routeDataOf } from "./index.ts"

const matched = [
  { name: "docs", path: "/docs", meta: {} },
  { name: "docs-lang", path: "/docs/:lang", meta: { a: 1 } },
  { name: "docs-lang-page", path: "/docs/:lang/**:path", meta: {} },
]
const route = { matched, params: { lang: "tr", path: ["a", "b"] } }

test("matches are route.matched outermost first with the params their path names and the values of their reads", () => {
  expect(matchesOf(route, {}, { docs: { title: "Docs" }, "docs-lang": { title: "Lang" } })).toEqual([
    { name: "docs", path: "/docs", meta: {}, params: {}, data: { title: "Docs" } },
    { name: "docs-lang", path: "/docs/:lang", meta: { a: 1 }, params: { lang: "tr" }, data: { title: "Lang" } },
    {
      name: "docs-lang-page",
      path: "/docs/:lang/**:path",
      meta: {},
      params: { lang: "tr", path: ["a", "b"] },
      data: undefined,
    },
  ])
})

test("the values of a route's reads are its data, over those of its loader, and stand alone beside a loader's plain value", () => {
  const reads = {
    docs: { post: "read" },
    "docs-lang": { post: "read" },
    "docs-lang-page": { post: "read" },
    blog: { post: "other" },
  }
  const data = { docs: { post: "loaded", user: "ada" }, "docs-lang": "text" }
  expect(matchesOf(route, data, reads).map((match) => match.data)).toEqual([
    { post: "read", user: "ada" },
    { post: "read" },
    { post: "read" },
  ])
  expect(data.docs).toEqual({ post: "loaded", user: "ada" })
  class Loaded {
    user = "ada"
  }
  const settled = Object.assign(Promise.resolve({ user: "ada" }), { status: "fulfilled", value: { user: "ada" } })
  for (const loaded of [new Map([["user", "ada"]]), new Loaded(), settled, ["ada"]]) {
    expect(matchesOf(route, { docs: loaded }, reads)[0]!.data).toEqual({ post: "read" })
    expect(matchesOf(route, { docs: loaded }, {})[0]!.data).toBe(loaded)
  }
  expect(
    matchesOf({ matched: [{ name: "toString", path: "/x", meta: {} }], params: {} }, {}, {})[0]!.data,
  ).toBeUndefined()
})

test("a route outside the chain gives no data, whatever the payload holds, and an unknown name gives undefined", () => {
  const data = { docs: { title: "Docs" }, blog: { title: "Other page" } }
  expect(routeDataOf(route, data, "docs")).toEqual({ title: "Docs" })
  expect(routeDataOf(route, data, "blog")).toBeUndefined()
  expect(routeDataOf(route, data, "nope")).toBeUndefined()
  expect(routeDataOf(route, data, "docs-lang")).toBeUndefined()
  expect(routeDataOf(route, undefined, "docs")).toBeUndefined()
  expect(matchesOf(route, data).some((entry) => entry.data === data.blog)).toBe(false)
})

test("the data object is not mutated and a name like toString is not read from the prototype", () => {
  const data = { docs: 1 }
  expect(routeDataOf({ matched: [{ name: "toString", path: "/x", meta: {} }] }, data, "toString")).toBeUndefined()
  expect(data).toEqual({ docs: 1 })
})
