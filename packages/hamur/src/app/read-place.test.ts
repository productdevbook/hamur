import { expect, test } from "bun:test"
import { readPlace } from "./read-place.ts"
import type { LazyRoute } from "./routes.ts"

const record = (readParams?: Record<string, string>): LazyRoute => ({
  name: "team",
  path: "/team/:id",
  component: async () => ({}),
  children: [],
  ...(readParams ? { readParams } : {}),
})
const page = { params: { id: "7" }, search: { page: "2" } }

test("a page without readParams gives its own params and search", () => {
  expect(readPlace({ chain: [record()], path: "/team/7" }, page)).toEqual(page)
})

test("the readParams of the last record lie below the params of the page", () => {
  const chain = [record({ area: "above" }), record({ locale: "fr", id: "none" })]
  expect(readPlace({ chain, path: "/team/7" }, page)).toEqual({ ...page, params: { id: "7", locale: "fr" } })
})

test("those of the match win over the record's, by the whole segments its path starts with, the longest path's last", () => {
  const readParams = { "/fr": { locale: "fr" }, "/": { locale: "en", area: "a" } }
  const given = (path: string, chain: LazyRoute[] = []) =>
    readPlace({ chain, path, readParams }, { params: {}, search: {} }).params
  for (const path of ["/fr", "/fr/nope"]) expect(given(path)).toEqual({ locale: "fr", area: "a" })
  for (const path of ["/", "/nope", "/french"]) expect(given(path)).toEqual({ locale: "en", area: "a" })
  expect(given("/nope", [record({ locale: "de", only: "record" })])).toEqual({
    locale: "en",
    area: "a",
    only: "record",
  })
})
