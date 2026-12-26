import { expect, test } from "bun:test"
import { postsSearch, schemaOf } from "../../../../tests/utils/search.ts"
import { encodeSearch, searchTarget, trimSearch, trimSearchSync } from "./search-query.ts"

test("encodeSearch writes arrays as repeated keys and leaves out undefined and null", () => {
  expect(encodeSearch({ a: 1, tags: ["x", "y"], gone: undefined, none: null }).toString()).toBe("a=1&tags=x&tags=y")
})

test("a key is dropped when validating without it gives the same value, by deep equality", () => {
  const nested = schemaOf((input) => ({ value: { filter: { tags: [].concat((input.tags ?? []) as never) } } }))
  expect(trimSearchSync([nested], { tags: [] })).toBe("")
  expect(trimSearchSync([postsSearch], { page: 1, tab: "a" })).toBe("tab=a")
  expect(trimSearchSync([], { page: 1 })).toBe("page=1")
  expect(trimSearchSync([postsSearch], { page: "abc" })).toBe("page=abc")
})

test("with an asynchronous schema the sync form keeps the whole query and the async form trims it", async () => {
  const slow = schemaOf(async (input) => postsSearch["~standard"].validate(input) as never)
  expect(trimSearchSync([slow], { page: 1, tab: "a" })).toBe("page=1&tab=a")
  expect(await trimSearch([slow], { page: 1, tab: "a" })).toBe("tab=a")
})

test("a key no schema outputs is never dropped, and a fallback key keeps its meaning after another one is removed", () => {
  expect(trimSearchSync([postsSearch], { page: 1, junk: "x", region: "eu" })).toBe("junk=x&region=eu")
  const range = schemaOf((input) => {
    const today = "today"
    const from = (input.from ?? input.to ?? today) as string
    return { value: { from, to: (input.to ?? input.from ?? today) as string } }
  })
  expect(trimSearchSync([range], { from: "d", to: "d" })).toBe("to=d")
})

test("a Link target carries the untrimmed query of the updater and the raw keys no schema outputs, whatever the path had", () => {
  const update = (prev: { page: number }) => ({ ...prev, page: 1 })
  const route = { search: { page: 3 }, query: { page: "3", region: "eu" } }
  expect(searchTarget("/posts?page=9#top", route, update as never)).toBe("/posts?region=eu&page=1#top")
  expect(searchTarget({ name: "posts" } as never, route, update as never)).toEqual({
    name: "posts",
    query: { region: "eu", page: 1 },
  })
  expect(searchTarget("/posts", { search: {} }, (() => ({})) as never)).toBe("/posts")
})

test("trimming compares dates by time and keeps opaque values", async () => {
  const dates = schemaOf(({ day }) => ({ value: { day: new Date(String(day ?? "2026-01-01")) } }))
  expect(trimSearchSync([dates], { day: "2026-01-02" })).toBe("day=2026-01-02")
  expect(await trimSearch([dates], { day: "2026-01-01" })).toBe("")
  const sets = schemaOf(({ tag }) => ({ value: { tag: new Set([tag]) } }))
  expect(trimSearchSync([sets], { tag: "a" })).toBe("tag=a")
})

test("retaining a key leaves a question mark in the fragment alone", () => {
  const route = { search: {}, query: { lang: "en" }, matched: [{ searchRetain: ["lang"] }] }
  expect(searchTarget("/help#faq?panel=2", route)).toBe("/help?lang=en#faq?panel=2")
})
