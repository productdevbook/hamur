import { expect, test } from "bun:test"
import { fallbackChain } from "./chain.ts"

test("the default locale ends every chain and has none of its own", () => {
  expect(fallbackChain("default", "en", "fr")).toEqual(["en"])
  expect(fallbackChain(undefined, "en", "fr")).toEqual(["en"])
  expect(fallbackChain(false, "en", "fr")).toEqual([])
  expect(fallbackChain({ "es-ar": ["es"] }, "en", "es-ar")).toEqual(["es", "en"])
  expect(fallbackChain({ "es-ar": ["es"] }, "en", "es")).toEqual(["en"])
  expect(fallbackChain({ "es-ar": ["es", "en", "es"] }, "en", "es-ar")).toEqual(["es", "en"])
  expect(fallbackChain({ en: ["es"] }, "en", "en")).toEqual([])
})
