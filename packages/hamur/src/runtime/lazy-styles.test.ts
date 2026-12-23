import { expect, test } from "bun:test"
import { fillLazyMark, lazyCss, lazyMark, lazyMarkIn, mergeInOrder, type LazyStylesTable } from "./lazy-styles.ts"

const TABLE: LazyStylesTable = {
  keys: { "route/home": ["dialog", "drawer"], "route/other": ["drawer"] },
  marks: { dialog: 0, drawer: 1, inner: 2 },
  chunks: [
    { css: ["/button.css", "/dialog.css"], loads: ["inner"] },
    { css: ["/button.css", "/drawer.css"] },
    { css: ["/inner.css"] },
  ],
  held: [{ css: "/button.css", by: ["/home.css"] }],
}
const ran =
  (...ids: string[]) =>
  (id: string) =>
    ids.includes(id)

test("mergeInOrder adds what a list lacks in front of the next one it has", () => {
  expect(mergeInOrder(["a", "c"], ["a", "b", "c", "d"])).toEqual(["a", "b", "c", "d"])
})

test("lazyCss links the files of each import() that ran and the page reaches, in cascade order, once", () => {
  expect(lazyCss(TABLE, ["route/home"], [], ran())).toEqual([])
  expect(lazyCss(TABLE, ["route/home"], [], ran("dialog", "drawer"))).toEqual([
    "/button.css",
    "/dialog.css",
    "/drawer.css",
  ])
  expect(lazyCss(TABLE, ["route/other"], [], ran("dialog", "drawer"))).toEqual(["/button.css", "/drawer.css"])
  expect(lazyCss(TABLE, ["route/constructor", "constructor"], [], () => true)).toEqual([])
})

test("lazyCss reaches the import() of a loaded part only once the part around it ran, and leaves out what the page's own stylesheet holds", () => {
  expect(lazyCss(TABLE, ["route/home"], ["/home.css"], ran("inner"))).toEqual([])
  expect(lazyCss(TABLE, ["route/home"], ["/home.css"], ran("dialog", "inner"))).toEqual(["/dialog.css", "/inner.css"])
  expect(lazyCss(TABLE, ["route/home"], ["/dialog.css"], ran("dialog"))).toEqual(["/button.css"])
})

test("a mark in a document becomes the tags lazyCss would give, and holds nothing that ends the comment", () => {
  const tagOf = (url: string) => `<link href="${url}--x">`
  const mark = lazyMark(TABLE, ["route/home"], ["/home.css"], tagOf)
  expect(mark.slice(4, -3)).not.toMatch(/--|[<>]/)
  const html = `<head>${mark}</head>`
  expect(lazyMarkIn(html)).toEqual({ at: 6, mark })
  for (const ids of [[], ["drawer"], ["dialog", "inner"], ["inner"]])
    expect(fillLazyMark(html, ran(...ids))).toBe(
      `<head>${lazyCss(TABLE, ["route/home"], ["/home.css"], ran(...ids))
        .map(tagOf)
        .join("")}</head>`,
    )
  expect(lazyMark(TABLE, ["route/none"], [], tagOf)).toBe("")
  expect(lazyMarkIn("<head></head>")).toBeUndefined()
})
