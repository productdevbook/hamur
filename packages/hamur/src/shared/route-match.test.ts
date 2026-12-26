import { expect, test } from "bun:test"
import { parsePattern } from "../router/index.ts"
import { createRouteRules } from "./route-rules.ts"
import { appliesWithin, assertRoutePattern, requestMatcher, type RoutedEntry } from "./route-match.ts"

const appliesToRequest = (entry: RoutedEntry, path: string, method: string, base: string, sensitive: boolean) =>
  requestMatcher(path, base, sensitive)(entry, method)

test("an entry without route and method applies to every request", () => {
  expect(appliesToRequest({}, "/anything", "DELETE", "/", true)).toBe(true)
})

test("a route matches its own path, and a last ** the subtree", () => {
  expect(appliesToRequest({ route: "/api/admin" }, "/api/admin", "GET", "/", true)).toBe(true)
  expect(appliesToRequest({ route: "/api/admin" }, "/api/admin/users", "GET", "/", true)).toBe(false)
  expect(appliesToRequest({ route: "/api/admin/**" }, "/api/admin", "GET", "/", true)).toBe(true)
  expect(appliesToRequest({ route: "/api/admin/**" }, "/api/admin/users/1", "GET", "/", true)).toBe(true)
  expect(appliesToRequest({ route: "/api/admin/**" }, "/api/other", "GET", "/", true)).toBe(false)
  expect(appliesToRequest({ route: "/api/*" }, "/api/x", "GET", "/", true)).toBe(true)
  expect(appliesToRequest({ route: "/api/*" }, "/api/x/y", "GET", "/", true)).toBe(false)
})

test("the route is matched below the base URL", () => {
  expect(appliesToRequest({ route: "/api/admin/**" }, "/app/api/admin/users", "GET", "/app/", true)).toBe(true)
  expect(appliesToRequest({ route: "/api/admin/**" }, "/api/admin/users", "GET", "/app/", true)).toBe(false)
})

test("a method matches itself, and GET also HEAD", () => {
  expect(appliesToRequest({ method: "POST" }, "/x", "POST", "/", true)).toBe(true)
  expect(appliesToRequest({ method: "POST" }, "/x", "GET", "/", true)).toBe(false)
  expect(appliesToRequest({ method: "GET" }, "/x", "HEAD", "/", true)).toBe(true)
  expect(appliesToRequest({ method: "POST", route: "/api/admin/**" }, "/api/admin/users", "GET", "/", true)).toBe(false)
  expect(appliesToRequest({ method: "POST", route: "/api/admin/**" }, "/api/admin/users", "POST", "/", true)).toBe(true)
})

test("assertRoutePattern rejects what is not a route-rule pattern", () => {
  expect(() => assertRoutePattern("admin")).toThrow('must start with "/"')
  expect(() => assertRoutePattern("/a/**/b")).toThrow("only as its last segment")
  expect(() => assertRoutePattern("/a/**")).not.toThrow()
})

test("one entry matches exactly with caseSensitive, and in any case without", () => {
  const entry = { route: "/admin/**" }
  for (const caseSensitive of [true, false, true])
    expect(appliesToRequest(entry, "/app/Admin/users", "GET", "/app/", caseSensitive)).toBe(!caseSensitive)
})

test("an entry applies to every request of a route, to none, or as the request tells", () => {
  const scope = { method: "POST", shapes: [{ patterns: [parsePattern("/api/:id")], caseSensitive: true }] }
  expect(appliesWithin({}, scope, true)).toBe(true)
  expect(appliesWithin({ method: "GET" }, scope, true)).toBe(false)
  expect(appliesWithin({ route: "/api/**" }, scope, true)).toBe(true)
  expect(appliesWithin({ route: "/admin/**" }, scope, true)).toBe(false)
  expect(appliesWithin({ route: "/api/admin" }, scope, true)).toBeUndefined()
  expect(appliesWithin({ route: "/API/**" }, scope, true)).toBe(false)
  expect(appliesWithin({ route: "/API/**" }, scope, false)).toBe(true)
  expect(appliesWithin({ route: "/**" }, { method: "POST", shapes: [] }, true)).toBeUndefined()
})

test("one middleware pass shares its path and decides the method at each step", () => {
  const match = requestMatcher("/app/Books/%34%32", "/app/", false)
  const get = { method: "GET", route: "/books/:id([0-9]+)" }
  expect(match(get, "HEAD")).toBe(true)
  expect(match(get, "POST")).toBe(false)
  expect(match({ route: "/books/**" }, "POST")).toBe(true)
  expect(match({ route: "/books/42" }, "GET")).toBe(true)
  expect(match({ route: "/books/43" }, "GET")).toBe(false)
  expect(requestMatcher("/app/books/abc", "/app/", false)(get, "GET")).toBe(false)
})

test("middleware patterns keep the same decisions as an empty route rule", () => {
  for (const sensitive of [true, false]) {
    const routes = ["/", "/a", "/a/*", "/a/**", "/a/:id?", "/a/:id([0-9]+)", "GET /a/**", "POST /a/**"]
    const checks = routes.map((route) => ({ entry: { route }, rules: createRouteRules({ [route]: {} }, sensitive) }))
    for (const path of ["/", "/a", "/A/", "/a/1", "/a//b", "/a/%2F", "/a/%FF", "/a/b/c"]) {
      const match = requestMatcher(path, "/", sensitive)
      for (const { entry, rules } of checks) expect(match(entry, "GET")).toBe(rules.match(path).matches.length > 0)
    }
  }
})
