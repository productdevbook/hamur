import { beforeEach, expect, test } from "bun:test"
import { setRouteBase } from "./page-base.ts"
import { matchRoute, resolveRoute, setRoutePaths, type RoutePath } from "./route-paths.ts"
import { createRouteTable, setRouteMatching, type LazyRoute } from "./routes.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const route = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
  name,
  path,
  component: async () => ({}),
  children,
})

const TREE: LazyRoute[] = [
  route("index", "/"),
  route("about", "/about"),
  route("blog", "/blog", [
    route("blog-index", "/blog"),
    route("blog-new", "/blog/new"),
    route("blog-slug", "/blog/:slug"),
  ]),
  route("users-id", "/users/:id?"),
  route("docs-path", "/docs/**:path"),
  route("files-path", "/files/**:path?"),
  route("post-id-edit", "/post-:id/edit"),
  route("slug", "/**:slug"),
]

const flatten = (routes: LazyRoute[]): RoutePath[] =>
  routes.flatMap((r) => [{ name: r.name, path: r.path }, ...flatten(r.children)])

beforeEach(() => setRoutePaths(flatten(TREE), "/"))

test("resolveRoute and matchRoute run with no app context", () => {
  expect(resolveRoute("blog-slug", { slug: "a b" })).toBe("/blog/a%20b")
  expect(matchRoute("/blog/a%20b")).toEqual({ name: "blog-slug", params: { slug: "a b" } })
})

test("matchRoute names the optional child at its parent's path, and resolveRoute still knows the parent", () => {
  setRoutePaths(
    [
      { name: "shop", path: "/shop", optionalChild: true },
      { name: "shop-view", path: "/shop/:view?" },
    ],
    "/",
  )
  expect(matchRoute("/shop")?.name).toBe("shop-view")
  expect(matchRoute("/shop/a")).toEqual({ name: "shop-view", params: { view: "a" } })
  expect(resolveRoute("shop")).toBe("/shop")
})

test("resolveRoute adds the query and the hash and throws the errors of locationHref", () => {
  expect(
    resolveRoute(
      "about",
      {},
      { query: { tab: "x y", tags: ["a", "b"], page: 2, skip: undefined, on: true }, hash: "top" },
    ),
  ).toBe("/about?tab=x+y&tags=a&tags=b&page=2&on=true#top")
  expect(() => resolveRoute("nope")).toThrow(diagnostic("HAMUR_E3040", 'No route named "nope"'))
  expect(() => resolveRoute("blog-slug", {})).toThrow('Route "blog-slug" needs the param "slug"')
})

test("resolveRoute puts app.baseURL before the path", () => {
  setRoutePaths(flatten(TREE), "/base/")
  expect(resolveRoute("blog-slug", { slug: "a" })).toBe("/base/blog/a")
  expect(resolveRoute("index")).toBe("/base/")
})

test("the base set at run time replaces the one the routes were listed under, for resolveRoute and matchRoute alike", () => {
  setRoutePaths(flatten(TREE))
  setRouteBase("/docs/")
  expect(resolveRoute("blog-slug", { slug: "a" })).toBe("/docs/blog/a")
  expect(matchRoute("/docs/blog/a")).toEqual({ name: "blog-slug", params: { slug: "a" } })
  expect(matchRoute("/blog/a")).toBeUndefined()
  setRoutePaths(flatten(TREE.slice(0, 2)))
  expect(resolveRoute("about")).toBe("/docs/about")
})

const CASES: Array<[string, string]> = [
  ["/", "/"],
  ["/about", "/"],
  ["/about/", "/"],
  ["/blog", "/"],
  ["/blog/", "/"],
  ["/blog/new", "/"],
  ["/blog/hello", "/"],
  ["/blog/a%20b", "/"],
  ["/blog/a%2Fb", "/"],
  ["/blog/%E2%9C%93", "/"],
  ["/blog/%zz", "/"],
  ["/blog/a/b", "/"],
  ["/users", "/"],
  ["/users/7", "/"],
  ["/users/7/", "/"],
  ["/docs", "/"],
  ["/docs/a", "/"],
  ["/docs/a/b%20c/d", "/"],
  ["/files", "/"],
  ["/files/x/y", "/"],
  ["/post-9/edit", "/"],
  ["/nothing/here", "/"],
  ["/base", "/base/"],
  ["/base/", "/base/"],
  ["/base/about", "/base/"],
  ["/base/blog/a%20b", "/base/"],
  ["/base/docs/a/b", "/base/"],
  ["/base/users", "/base/"],
  ["/baseball", "/base/"],
  ["/about", "/base/"],
  ["/other/blog/a", "/base/"],
]

test.each(CASES)(
  "matchRoute(%p) under %p agrees with the route table the navigator and the server use",
  (href, baseURL) => {
    setRoutePaths(flatten(TREE), baseURL)
    const table = createRouteTable(TREE, baseURL)
    const expected = (() => {
      try {
        const found = table.match(new URL(href, "http://localhost").pathname)
        return found && { name: found.chain[found.chain.length - 1]!.name, params: found.params }
      } catch {
        return undefined
      }
    })()
    expect(matchRoute(href)).toEqual(expected)
  },
)

test("matchRoute reads the pathname of a URL and ignores a query and a hash", () => {
  expect(matchRoute(new URL("https://example.com/blog/a?x=1#h"))).toEqual({ name: "blog-slug", params: { slug: "a" } })
  expect(matchRoute("/blog/a?x=1#h")).toEqual({ name: "blog-slug", params: { slug: "a" } })
})

test("matchRoute resolves the optional param, the catch-all, the priority and the index child", () => {
  expect(matchRoute("/users")).toEqual({ name: "users-id", params: {} })
  expect(matchRoute("/users/7")).toEqual({ name: "users-id", params: { id: "7" } })
  expect(matchRoute("/docs/a/b")).toEqual({ name: "docs-path", params: { path: ["a", "b"] } })
  expect(matchRoute("/files")).toEqual({ name: "files-path", params: { path: [] } })
  expect(matchRoute("/blog/new")?.name).toBe("blog-new")
  expect(matchRoute("/blog")?.name).toBe("blog-index")
  expect(matchRoute("/zzz/y")).toEqual({ name: "slug", params: { slug: ["zzz", "y"] } })
})

test("matchRoute is undefined outside the base and for a page that is not there", () => {
  setRoutePaths(flatten(TREE.slice(0, 3)), "/base/")
  expect(matchRoute("/blog/a")).toBeUndefined()
  expect(matchRoute("/base/missing")).toBeUndefined()
  expect(matchRoute("/base/blog/a")).toEqual({ name: "blog-slug", params: { slug: "a" } })
})

test("matchRoute follows case and slash settings even after caching the router", () => {
  setRoutePaths([{ name: "shop", path: "/shop" }])
  expect(matchRoute("/SHOP")).toBeUndefined()
  try {
    setRouteMatching({ caseSensitive: false, trailingSlash: "strict" })
    expect(matchRoute("/SHOP")?.name).toBe("shop")
    expect(matchRoute("/shop/")).toBeUndefined()
  } finally {
    setRouteMatching()
  }
})

test("a parent keeps its alias when an optional child answers its path", () => {
  setRoutePaths([
    { name: "sale", path: "/sale", aliases: ["/offers"], optionalChild: true },
    { name: "detail", path: "/sale/:id?", aliases: ["/item/:id"] },
  ])
  expect(matchRoute("/offers")?.name).toBe("sale")
  expect(matchRoute("/sale")?.name).toBe("detail")
  expect(matchRoute("/item/42")).toEqual({ name: "detail", params: { id: "42" } })
})
