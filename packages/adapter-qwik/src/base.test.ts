import { expect, test } from "bun:test"
import { renderBase } from "./base.ts"

test("without a CDN the base is the request's base and buildAssetsDir", () => {
  expect(renderBase("/_hamur/", "/", "/_hamur/", undefined)).toBe("/_hamur/")
  expect(renderBase("/docs/assets/", "/docs/", "/assets/", undefined)).toBe("/docs/assets/")
  expect(renderBase("/docs/assets/", "/site/", "/assets/", undefined)).toBe("/site/assets/")
})

test("a CDN URL of the build is the base, and HAMUR_APP_CDN_URL replaces it or, empty, removes it", () => {
  const built = "https://cdn.example.com/static/"
  expect(renderBase(built, "/", "/static/", undefined)).toBe(built)
  expect(renderBase(built, "/", "/static/", "https://other.example.net/")).toBe("https://other.example.net/static/")
  expect(renderBase(built, "/", "/static/", "")).toBe("/static/")
  expect(renderBase("/_hamur/", "/", "/_hamur/", "https://cdn.example.com")).toBe("https://cdn.example.com/_hamur/")
})
