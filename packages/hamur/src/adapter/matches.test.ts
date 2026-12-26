import { expect, test } from "bun:test"
import { matchesOf } from "./index.ts"

const matched = [
  { name: "docs", path: "/docs", meta: {} },
  { name: "docs-lang", path: "/docs/:lang", meta: { a: 1 } },
  { name: "docs-lang-page", path: "/docs/:lang/**:path", meta: {} },
]
const route = { matched, params: { lang: "tr", path: ["a", "b"] } }

test("matches are route.matched outermost first with the params their path names and the values of their reads", () => {
  expect(matchesOf(route, { docs: { title: "Docs" }, "docs-lang": { title: "Lang" } })).toEqual([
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

test("the values of a read keep their identity, and a name like toString is not read from the prototype", () => {
  const posts = [{ id: 1 }]
  const reads = { docs: { posts } }
  expect((matchesOf(route, reads)[0]!.data as typeof reads.docs).posts).toBe(posts)
  expect(matchesOf({ matched: [{ name: "toString", path: "/x", meta: {} }], params: {} }, {})[0]!.data).toBeUndefined()
  expect(reads).toEqual({ docs: { posts } })
})

test("a route outside the chain gives no data, whatever the payload holds", () => {
  const reads = { docs: { title: "Docs" }, blog: { title: "Other page" } }
  expect(matchesOf(route, reads).map((match) => match.data)).toEqual([{ title: "Docs" }, undefined, undefined])
  expect(matchesOf(route).map((match) => match.data)).toEqual([undefined, undefined, undefined])
})

test("an optional parameter named toString is copied only when supplied", () => {
  const matched = [{ name: "catalog", path: "/catalog/:toString?", meta: {} }]
  expect(Object.hasOwn(matchesOf({ matched, params: {} })[0]!.params, "toString")).toBe(false)
  const params = { toString: "books" }
  expect(matchesOf({ matched, params })[0]!.params).toEqual(params)
})
