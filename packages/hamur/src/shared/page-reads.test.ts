import { expect, test } from "bun:test"
import { bindReadInput, missingParam, readInput, searchNames } from "./page-reads.ts"

const p = (name: string) => ({ "~p": name })
const s = (name: string) => ({ "~s": name })
const place = {
  params: { id: "7", slug: ["a", "b"], n: 3 },
  search: { page: "2", tag: ["x", "y"] },
}

test("each param, spelled as its file name writes it, and each query key takes its value; literals stay", () => {
  expect(
    readInput({ id: p("id"), slug: p("...slug"), n: p("n"), page: s("page"), size: 20, deep: [p("id"), null] }, place),
  ).toEqual({ id: "7", slug: ["a", "b"], n: 3, page: "2", size: 20, deep: ["7", null] })
  expect(readInput(p("id"), place)).toBe("7")
  expect(readInput(undefined, place)).toBeUndefined()
})

test("a query key given twice is a list", () => {
  expect(readInput({ tag: s("tag") }, place)).toEqual({ tag: ["x", "y"] })
})

test("what the URL does not have leaves its key out, and an optional catch-all without a segment is empty", () => {
  const input = readInput({ after: s("after"), lang: p("lang?"), rest: p("...rest?") }, place)
  expect(input).toEqual({ rest: [] })
  expect(Object.keys(input as object)).toEqual(["rest"])
})

test("a name of the prototype is no param and no query key", () => {
  expect(readInput({ a: p("constructor"), b: s("toString") }, place)).toEqual({})
  expect(missingParam({ a: p("constructor") }, place.params)).toBe("constructor")
})

test("missingParam names the first param without a value that is not optional", () => {
  expect(missingParam({ a: p("id"), b: [p("team")] }, place.params)).toBe("team")
  expect(missingParam({ a: p("id"), b: p("lang?"), c: p("...rest?"), d: s("after") }, place.params)).toBeUndefined()
  expect(missingParam(undefined, place.params)).toBeUndefined()
})

test("searchNames gives each name the searchParam calls of the reads have once, at any depth, and no param", () => {
  expect(
    searchNames({
      list: { h: "a", i: { page: s("page"), id: p("id"), filter: { tags: [s("tag"), s("page")] } } },
      next: { h: "b", i: s("after") },
      plain: { h: "c" },
    }),
  ).toEqual(["page", "tag", "after"])
  expect(searchNames(undefined)).toEqual([])
})

test("a read binding builds fresh records and identifies values borrowed from schemas", () => {
  const bind = bindReadInput(JSON.parse('{"__proto__":{"~p":"id"},"nested":[{"~s":"tag"}]}'))
  let borrowed = 0
  const first = bind(place, () => borrowed++) as Record<string, unknown>
  expect(Object.hasOwn(first, "__proto__")).toBe(true)
  expect(first.__proto__).toBe("7")
  expect(borrowed).toBe(1)
  const second = bind({ params: { id: "8" }, search: { tag: "b" } }, () => borrowed++) as Record<string, unknown>
  expect(second.nested).toEqual(["b"])
  expect(second.nested).not.toBe(first.nested)
  expect(borrowed).toBe(1)
})
