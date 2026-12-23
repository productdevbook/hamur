import { expect, test } from "bun:test"
import { diagnostic, type RouteRecord } from "hamur/kit"
import { redirectWarnings } from "./pages.ts"

const page = (path: string, more: Partial<RouteRecord> = {}): RouteRecord => ({
  name: path,
  path,
  file: "",
  children: [],
  ...more,
})
const missing = (pricing: string, routes: RouteRecord[], caseSensitive = true) =>
  redirectWarnings({ pricing, account: "/" }, [page("/"), ...routes], caseSensitive).length === 1

test("a path of polar.redirect without a page warns, word for word", () => {
  const warning = (key: string, path: string) =>
    diagnostic({ code: "HAMUR_W7224", message: `polar.redirect.${key} "${path}" is no page of the app` }, {})
  expect(redirectWarnings({ pricing: "/pricing", account: "/account" }, [page("/")], true)).toEqual([
    warning("pricing", "/pricing"),
    warning("account", "/account"),
  ])
  expect(redirectWarnings({ pricing: "/pricing", account: "/account" }, [page("/account")], true)).toEqual([
    warning("pricing", "/pricing"),
  ])
})

test("a page is found by its path, an alias, a param, below a parent and with a query", () => {
  expect(missing("/plans?from=wall#top", [page("/plans")])).toBe(false)
  expect(missing("/plans/", [page("/plans")])).toBe(false)
  expect(missing("/plans", [page("/pricing", { aliases: ["/plans"] })])).toBe(false)
  expect(missing("/shop/plans", [page("/shop", { children: [page("/shop/plans")] })])).toBe(false)
  expect(missing("/shop", [page("/shop", { pathless: true })])).toBe(true)
  expect(missing("/en/plans", [page("/:locale/plans")])).toBe(false)
  expect(missing("/plans", [page("/:locale?/plans")])).toBe(false)
  expect(missing("/plans", [page("/plans/:id?")])).toBe(false)
  expect(missing("/plans", [page("/plans/:id")])).toBe(true)
  expect(missing("/docs/a/b", [page("/docs/**:path")])).toBe(false)
  expect(missing("/docs", [page("/docs/**:path")])).toBe(true)
  expect(missing("/docs", [page("/docs/**:path?")])).toBe(false)
  expect(missing("/v2/plans", [page("/v:version/plans")])).toBe(false)
  expect(missing("/a.b", [page("/axb")])).toBe(true)
})

test("app.caseSensitive decides whether another case is the same page", () => {
  expect(missing("/Plans", [page("/plans")])).toBe(true)
  expect(missing("/Plans", [page("/plans")], false)).toBe(false)
})
