import { expect, test } from "bun:test"
import { renderBase } from "./base.ts"

test("without a CDN the base is the request's base and buildAssetsDir", () => {
  expect(renderBase("/_hamur/", "/", "/_hamur/", {})).toBe("/_hamur/")
  expect(renderBase("/docs/assets/", "/docs/", "/assets/", {})).toBe("/docs/assets/")
  expect(renderBase("/docs/assets/", "/site/", "/assets/", {})).toBe("/site/assets/")
})

test("a CDN URL of the build is the base, and HAMUR_APP_CDN_URL replaces it or, empty, removes it", () => {
  const built = "https://cdn.example.com/static/"
  expect(renderBase(built, "/", "/static/", {})).toBe(built)
  expect(renderBase(built, "/", "/static/", { HAMUR_APP_CDN_URL: "https://other.example.net/" })).toBe(
    "https://other.example.net/static/",
  )
  expect(renderBase(built, "/", "/static/", { HAMUR_APP_CDN_URL: "" })).toBe("/static/")
})

test("HAMUR_APP_CDN_URL with or without its trailing slash, or with a path, gives one slash before buildAssetsDir", () => {
  for (const value of ["https://cdn.example.com", "https://cdn.example.com/", "https://cdn.example.com//"])
    expect(renderBase("/_hamur/", "/", "/_hamur/", { HAMUR_APP_CDN_URL: value })).toBe(
      "https://cdn.example.com/_hamur/",
    )
  expect(renderBase("/_hamur/", "/", "/_hamur/", { HAMUR_APP_CDN_URL: "https://cdn.example.com/app" })).toBe(
    "https://cdn.example.com/app/_hamur/",
  )
})

test("a HAMUR_APP_CDN_URL that is not an absolute http(s) URL fails as the server's start does", () => {
  for (const value of ["cdn.example.com", "/cdn/", "ftp://cdn.example.com/", "https://cdn.example.com/?v=1"])
    expect(() => renderBase("/_hamur/", "/", "/_hamur/", { HAMUR_APP_CDN_URL: value })).toThrow(
      `HAMUR_APP_CDN_URL must be an absolute URL such as "https://cdn.example.com/" (got ${JSON.stringify(value)})`,
    )
})
