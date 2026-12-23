import { expect, test } from "bun:test"
import {
  fillLazyMark,
  LAZY_PLACE,
  lazyMark,
  lazyMarkIn,
  lazyReached,
  type LazyStylesTable,
  placeStyles,
} from "./lazy-styles.ts"

const TABLE: LazyStylesTable = {
  keys: { "route/home": ["dialog", "drawer"], "route/other": ["drawer"] },
  marks: { dialog: 0, drawer: 1, inner: 2 },
  chunks: [
    { css: ["/button.css", "/dialog.css"], loads: ["inner"] },
    { css: ["/button.css", "/drawer.css"] },
    { css: ["/inner.css"] },
  ],
  order: {
    "route/home": ["/button.css", "/dialog.css", "/inner.css", "/drawer.css"],
    "route/other": ["/button.css", "/drawer.css"],
  },
  held: [{ css: "/button.css", by: ["/home.css"] }],
}
const ran =
  (...ids: string[]) =>
  (id: string) =>
    ids.includes(id)

const place = (keys: Parameters<typeof placeStyles<string>>[0], held: Record<string, string[]> = {}) =>
  placeStyles(keys, (sheet) => held[sheet] ?? []).map(({ sheet, zone, lazy }) => `${zone}${lazy ? "+" : " "}${sheet}`)

test("the stylesheets of a key's import()s stand behind its own and in front of the next key's", () => {
  expect(
    place([
      { key: "app", own: ["app"], later: ["toast"] },
      { key: "root", own: [], later: ["menu"] },
      { key: "layout/default", own: ["layout"], later: ["search"] },
      { key: "route/docs", own: ["docs"], later: ["note"] },
      { key: "route/docs-page", own: ["page"], later: ["chart", "table"] },
    ]),
  ).toEqual(["0 app", "0+toast", "1+menu", "1 layout", "1+search", "2 docs", "2+note", "2 page", "2+chart", "2+table"])
})

test("a stylesheet several keys load stands at the last of them", () => {
  expect(
    place([
      { key: "layout/default", own: ["layout"], later: ["button", "search"] },
      { key: "route/home", own: ["home"], later: ["button", "dialog"] },
    ]),
  ).toEqual(["1 layout", "1+search", "2 home", "2+button", "2+dialog"])
})

test("a stylesheet is left out where one behind it holds its rules, and not where one in front does", () => {
  const keys = [
    { key: "layout/default", own: ["layout"], later: ["button"] },
    { key: "route/home", own: ["home"], later: [] },
  ]
  expect(place(keys, { button: ["home"] })).toEqual(["1 layout", "2 home"])
  expect(
    place(
      [
        { key: "layout/default", own: ["layout"], later: [] },
        { key: "route/home", own: ["home"], later: ["button"] },
      ],
      { button: ["layout"] },
    ),
  ).toEqual(["1 layout", "2 home", "2+button"])
})

test("lazyReached gives the files of each import() that ran, and reaches that of a loaded part only once the part around it ran", () => {
  const files = (keys: string[], ...ids: string[]) => [...lazyReached(TABLE, keys, ran(...ids))]
  expect(files(["route/home"])).toEqual([])
  expect(files(["route/home"], "dialog", "drawer")).toEqual(["/button.css", "/dialog.css", "/drawer.css"])
  expect(files(["route/other"], "dialog", "drawer")).toEqual(["/button.css", "/drawer.css"])
  expect(files(["route/home"], "inner")).toEqual([])
  expect(files(["route/home"], "dialog", "inner")).toEqual(["/button.css", "/dialog.css", "/inner.css"])
  expect(files(["route/constructor", "constructor"], "dialog")).toEqual([])
})

test("the places of a document get the tags of the import()s that ran, and the mark holds nothing that ends the comment", () => {
  const tagOf = (url: string) => `<link href="${url}--x">`
  const linked = ["/dialog.css", "/inner.css", "/drawer.css"]
  const mark = lazyMark(
    TABLE,
    ["route/home"],
    linked.map((url) => [url, tagOf(url)]),
  )
  expect(mark.slice(4, -3)).not.toMatch(/--|[<>]/)
  const html = `<head><i>${mark}<b>${LAZY_PLACE}${LAZY_PLACE}</head>`
  expect(lazyMarkIn(html)).toEqual({ at: 9, mark: html.slice(9, -7) })
  const filled = (...ids: string[]) => fillLazyMark(html, ran(...ids))
  expect(filled()).toBe("<head><i><b></head>")
  expect(filled("drawer")).toBe(`<head><i><b>${tagOf("/drawer.css")}</head>`)
  expect(filled("dialog", "drawer")).toBe(`<head><i>${tagOf("/dialog.css")}<b>${tagOf("/drawer.css")}</head>`)
  expect(filled("dialog", "inner")).toBe(`<head><i>${tagOf("/dialog.css")}<b>${tagOf("/inner.css")}</head>`)
  expect(lazyMarkIn("<head></head>")).toBeUndefined()
})
