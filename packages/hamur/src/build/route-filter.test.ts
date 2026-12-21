import { expect, test } from "bun:test"
import type { RouteRecord } from "../scan/types.ts"
import { applyRouteFilter, createMatcher, parseRoutePatterns } from "./route-filter.ts"

const page = (path: string, children: RouteRecord[] = []): RouteRecord => ({
  name: path,
  path,
  file: `${path}.ts`,
  children,
})

test("a pattern list keeps what an include matches and no exclude does", () => {
  const matches = createMatcher(["/blog/**", "!/blog/draft"], true)
  expect(matches("/blog")).toBe(true)
  expect(matches("/blog/hello")).toBe(true)
  expect(matches("/blog/draft")).toBe(false)
  expect(matches("/about")).toBe(false)
})

test("a list of excludes alone keeps every other path", () => {
  const matches = createMatcher(["!/admin/**"], true)
  expect(matches("/about")).toBe(true)
  expect(matches("/admin/users")).toBe(false)
})

test("an empty list and a bad pattern are refused with the pattern's text", () => {
  expect(parseRoutePatterns(" , ")).toBe('--routes needs patterns such as "/blog/**"')
  expect(parseRoutePatterns("/a, /b/**")).toEqual(["/a", "/b/**"])
  expect(typeof parseRoutePatterns("/a/:id(")).toBe("string")
})

test("a pattern of a layout's address keeps the optional child that answers it", () => {
  const routes = [page("/shop", [page("/shop/:view?"), page("/shop/cart")]), page("/b")]
  const { routes: kept, filter } = applyRouteFilter(routes, ["/shop"], true)
  expect(kept.map((route) => [route.path, route.children.map((child) => child.path)])).toEqual([
    ["/shop", ["/shop/:view?"]],
  ])
  expect([filter.served, filter.total]).toEqual([1, 3])
})

test("an optional child that is a layout itself keeps the page that answers below it", () => {
  const view = page("/shop/:view?", [page("/shop/:view?"), page("/shop/:view?/edit")])
  const { routes: kept, filter } = applyRouteFilter([page("/shop", [view])], ["/shop"], true)
  expect(kept).toEqual([page("/shop", [page("/shop/:view?", [page("/shop/:view?")])])])
  expect([filter.served, filter.total]).toEqual([1, 2])
})

test("the filter keeps the matching pages and the parents above them and counts pages", () => {
  const routes = [page("/a"), page("/blog", [page("/blog/:slug"), page("/blog/draft")]), page("/b")]
  const { routes: kept, filter } = applyRouteFilter(routes, ["/blog/**", "!/blog/draft"], true)
  expect(kept.map((route) => [route.path, route.children.map((child) => child.path)])).toEqual([
    ["/blog", ["/blog/:slug"]],
  ])
  expect([filter.served, filter.total]).toEqual([2, 5])
})
