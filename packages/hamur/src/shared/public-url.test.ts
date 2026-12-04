import { expect, test } from "bun:test"
import { basePathOf, cdnURLOf, publicPathOf } from "./public-url.ts"

test("cdnURLOf takes an absolute http or https URL without a query or fragment and ends it in a slash", () => {
  expect(cdnURLOf("https://cdn.test")).toBe("https://cdn.test/")
  expect(cdnURLOf("https://cdn.test/")).toBe("https://cdn.test/")
  expect(cdnURLOf("http://cdn.test:8080/assets")).toBe("http://cdn.test:8080/assets/")
  for (const value of [
    "/cdn",
    "cdn",
    "cdn.test",
    "ftp://cdn.test/",
    "https://cdn.test/?v=1",
    "https://cdn.test/#top",
    1,
    undefined,
  ])
    expect(cdnURLOf(value)).toBeUndefined()
})

test("basePathOf takes an absolute path and ends it in a slash", () => {
  expect(basePathOf("/docs")).toBe("/docs/")
  expect(basePathOf("/docs/")).toBe("/docs/")
  expect(basePathOf("/")).toBe("/")
  for (const value of ["docs", "//cdn.test/", "https://x.test/", "/docs?x=1", "/docs#top"])
    expect(basePathOf(value)).toBeUndefined()
})

test("publicPathOf drops the prefix's trailing slash before buildAssetsDir", () => {
  expect(publicPathOf("/", "/_hamur/")).toBe("/_hamur/")
  expect(publicPathOf("/docs/", "/_hamur/")).toBe("/docs/_hamur/")
  expect(publicPathOf("https://cdn.test/", "/_hamur/")).toBe("https://cdn.test/_hamur/")
  expect(publicPathOf("https://cdn.test/v2/", "/assets/")).toBe("https://cdn.test/v2/assets/")
})
