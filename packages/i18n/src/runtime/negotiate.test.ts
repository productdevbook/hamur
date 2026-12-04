import { expect, test } from "bun:test"
import { resolveOptions } from "../options.ts"
import { acceptedRanges, negotiate } from "./negotiate.ts"

const { locales } = resolveOptions({
  locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
  defaultLocale: "en",
})
const code = (header: string | null) => negotiate(header, locales)?.code

test("a region falls to the language subtag", () => {
  expect(code("fr-CA,fr;q=0.9,en;q=0.8")).toBe("fr")
})

test("q=0 is dropped and the next range wins", () => {
  expect(code("en;q=0, fr;q=0.5")).toBe("fr")
})

test("* and malformed entries give no locale", () => {
  expect(code("*")).toBeUndefined()
  expect(code(";;garbage")).toBeUndefined()
  expect(code("en;q=abc")).toBeUndefined()
  expect(code(null)).toBeUndefined()
})

test("equal q keeps header order", () => {
  expect(code("ar;q=0.5, fr;q=0.5")).toBe("ar")
  expect(acceptedRanges("de, ar;q=0.5, fr;q=0.5, en")).toEqual(["de", "en", "ar", "fr"])
})

test("a range equal to a language matches case-insensitively", () => {
  expect(code("FR-fr")).toBe("fr")
})

test("only the first 32 entries are read", () => {
  const filler = Array.from(
    { length: 32 },
    (_, index) => `x${String.fromCharCode(97 + (index % 26))}${index < 26 ? "" : "q"}`,
  ).join(",")
  expect(code(`${filler},fr`)).toBeUndefined()
  expect(code(`${filler.split(",").slice(1).join(",")},fr`)).toBe("fr")
})
