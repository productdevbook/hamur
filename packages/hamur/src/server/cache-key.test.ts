import { diagnostic } from "../shared/diagnostic-link.ts"
import { describe, expect, test } from "bun:test"
import {
  allowedCookieHeader,
  allowedQueryNames,
  allowedSearch,
  cacheVariantOf,
  keyAllow,
  variantKey,
} from "./cache-key.ts"

describe("cache key allowlists", () => {
  test("allowedSearch keeps the listed names sorted, each name's values in request order", () => {
    expect(allowedSearch("?utm=y&page=2&a=1&page=1", ["a", "page"])).toBe("a=1&page=2&page=1")
    expect(allowedSearch("", ["a"])).toBe("")
    expect(allowedSearch("?a=1", [])).toBe("")
  })

  test("allowedCookieHeader keeps the listed cookies by name, the first pair of a name wins", () => {
    expect(allowedCookieHeader("session=s; b=2; a=1; a=9", ["a", "b"])).toBe("a=1; b=2")
    expect(allowedCookieHeader("session=s", ["a"])).toBe("")
    expect(allowedCookieHeader(null, ["a"])).toBe("")
    expect(allowedCookieHeader("a=x%20y", ["a"])).toBe("a=x%20y")
  })

  test("allowedQueryNames sorts and de-duplicates a list and leaves true alone", () => {
    expect(allowedQueryNames(["b", "a", "b"])).toEqual(["a", "b"])
    expect(allowedQueryNames(true)).toBeUndefined()
    expect(allowedQueryNames(undefined)).toBeUndefined()
  })

  test("keyAllow returns nothing for the defaults and throws for each bad value", () => {
    expect(keyAllow({}, "x")).toBeUndefined()
    expect(keyAllow({ allowQuery: true }, "x")).toBeUndefined()
    expect(keyAllow({ allowQuery: ["b", "a"], allowCookies: ["t"] }, "x")).toEqual({
      query: ["a", "b"],
      cookies: ["t"],
    })
    expect(() => keyAllow({ allowQuery: 1 }, "x")).toThrow(
      diagnostic("HAMUR_E2403", "x allowQuery must be true or an array of query names (got 1)"),
    )
    expect(() => keyAllow({ allowCookies: [1] }, "x")).toThrow(
      diagnostic("HAMUR_E2403", "x allowCookies must be an array of cookie names (got [1])"),
    )
    expect(() => keyAllow({ allowCookies: [], varies: ["COOKIE"] }, "x")).toThrow(
      diagnostic(
        "HAMUR_E2404",
        'allowCookies and varies: ["cookie"] cannot be set together; allowCookies already keys on the named cookies',
      ),
    )
  })
})

test("cacheVariant is one more key segment when it is a non-empty string", () => {
  expect(variantKey({ cacheVariant: "locale:fr" })).toBe("\nvariant: locale:fr")
  for (const cacheVariant of [undefined, "", 3, {}]) {
    expect(variantKey({ cacheVariant })).toBe("")
    expect(cacheVariantOf({ cacheVariant })).toBeUndefined()
  }
})
