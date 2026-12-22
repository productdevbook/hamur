import { expect, test } from "bun:test"
import { parsePattern } from "../router/index.ts"
import { appliesToRequest, appliesWithin, assertRoutePattern } from "./route-match.ts"

test("an entry without route and method applies to every request", () => {
  expect(appliesToRequest({}, "/anything", "DELETE")).toBe(true)
})

test("a route matches its own path, and a last ** the subtree", () => {
  expect(appliesToRequest({ route: "/api/admin" }, "/api/admin", "GET")).toBe(true)
  expect(appliesToRequest({ route: "/api/admin" }, "/api/admin/users", "GET")).toBe(false)
  expect(appliesToRequest({ route: "/api/admin/**" }, "/api/admin", "GET")).toBe(true)
  expect(appliesToRequest({ route: "/api/admin/**" }, "/api/admin/users/1", "GET")).toBe(true)
  expect(appliesToRequest({ route: "/api/admin/**" }, "/api/other", "GET")).toBe(false)
  expect(appliesToRequest({ route: "/api/*" }, "/api/x", "GET")).toBe(true)
  expect(appliesToRequest({ route: "/api/*" }, "/api/x/y", "GET")).toBe(false)
})

test("the route is matched below the base URL", () => {
  expect(appliesToRequest({ route: "/api/admin/**" }, "/app/api/admin/users", "GET", "/app/")).toBe(true)
  expect(appliesToRequest({ route: "/api/admin/**" }, "/api/admin/users", "GET", "/app/")).toBe(false)
})

test("a method matches itself, and GET also HEAD", () => {
  expect(appliesToRequest({ method: "POST" }, "/x", "POST")).toBe(true)
  expect(appliesToRequest({ method: "POST" }, "/x", "GET")).toBe(false)
  expect(appliesToRequest({ method: "GET" }, "/x", "HEAD")).toBe(true)
  expect(appliesToRequest({ method: "POST", route: "/api/admin/**" }, "/api/admin/users", "GET")).toBe(false)
  expect(appliesToRequest({ method: "POST", route: "/api/admin/**" }, "/api/admin/users", "POST")).toBe(true)
})

test("assertRoutePattern rejects what is not a route-rule pattern", () => {
  expect(() => assertRoutePattern("admin")).toThrow('must start with "/"')
  expect(() => assertRoutePattern("/a/**/b")).toThrow("only as its last segment")
  expect(() => assertRoutePattern("/a/**")).not.toThrow()
})

test("an entry applies to every request of a route, to none, or as the request tells", () => {
  const scope = { method: "POST", shapes: [{ patterns: [parsePattern("/api/:id")], caseSensitive: true }] }
  expect(appliesWithin({}, scope)).toBe(true)
  expect(appliesWithin({ method: "GET" }, scope)).toBe(false)
  expect(appliesWithin({ route: "/api/**" }, scope)).toBe(true)
  expect(appliesWithin({ route: "/admin/**" }, scope)).toBe(false)
  expect(appliesWithin({ route: "/api/admin" }, scope)).toBeUndefined()
  expect(appliesWithin({ route: "/**" }, { method: "POST", shapes: [] })).toBeUndefined()
})
