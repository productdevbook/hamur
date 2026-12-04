import { expect, test } from "bun:test"
import { resolveOptions } from "../options.ts"
import { negotiate, negotiateAll } from "./negotiate.ts"

const { locales } = resolveOptions({
  locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
  defaultLocale: "en",
})
const codes = (header: string | null) => negotiateAll(header, locales).map((locale) => locale.code)

test("q-values order the list and only configured locales appear", () => {
  expect(codes("fr;q=0.8, en;q=0.9")).toEqual(["en", "fr"])
  expect(codes("de, fr-CA;q=0.9, *;q=0.1, ar;q=0")).toEqual(["fr"])
})

test("a locale two ranges name is listed once", () => {
  expect(codes("fr-CA, fr;q=0.9, en;q=0.5")).toEqual(["fr", "en"])
})

test("no header and no match give an empty list", () => {
  expect(codes(null)).toEqual([])
  expect(codes("de")).toEqual([])
})

test("negotiate is the first of negotiateAll", () => {
  for (const header of ["fr;q=0.8, en;q=0.9", "ar, fr", "de", null])
    expect(negotiate(header, locales)).toBe(negotiateAll(header, locales)[0])
})
