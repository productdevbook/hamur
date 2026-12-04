import { expect, test } from "bun:test"
import type { RouteRecord } from "../scan/types.ts"
import { group, index, prefix, route, rootRoutes } from "./routes.ts"

type Shape = { name: string; path: string; file: string; pathless?: true; groups?: string[]; children: Shape[] }
const shape = (records: RouteRecord[]): Shape[] =>
  records.map(({ name, path, file, pathless, groups, children }) => ({
    name,
    path,
    file,
    ...(pathless ? { pathless } : {}),
    ...(groups ? { groups } : {}),
    children: shape(children),
  }))

test("route() names a route after its path, as the scanner names a page file", () => {
  expect(
    shape([
      route("/blog/:slug", "blog.tsx"),
      route("/docs/**:path", "docs.tsx"),
      route("/users/:id?", "user.tsx"),
      route("/shop/:category-:id", "shop.tsx"),
      route("/", "home.tsx"),
    ]),
  ).toEqual([
    { name: "blog-slug", path: "/blog/:slug", file: "blog.tsx", children: [] },
    { name: "docs-path", path: "/docs/**:path", file: "docs.tsx", children: [] },
    { name: "users-id", path: "/users/:id?", file: "user.tsx", children: [] },
    { name: "shop-category-id", path: "/shop/:category-:id", file: "shop.tsx", children: [] },
    { name: "index", path: "/", file: "home.tsx", children: [] },
  ])
})

test("a child with a relative path is below its parent, at every depth; an absolute one keeps its path", () => {
  const table = rootRoutes([
    route("admin", "admin.tsx", [
      route("users", "users.tsx", [route(":id", "user.tsx")]),
      route("/elsewhere", "other.tsx"),
    ]),
  ])
  expect(shape(table)).toEqual([
    {
      name: "admin",
      path: "/admin",
      file: "admin.tsx",
      children: [
        {
          name: "admin-users",
          path: "/admin/users",
          file: "users.tsx",
          children: [{ name: "admin-users-id", path: "/admin/users/:id", file: "user.tsx", children: [] }],
        },
        { name: "elsewhere", path: "/elsewhere", file: "other.tsx", children: [] },
      ],
    },
  ])
})

test("index() is at its parent's path and named <parent>-index below a page, index at the root", () => {
  expect(shape(rootRoutes([index("home.tsx"), route("/shelf", "shelf.tsx", [index("shelf-index.tsx")])]))).toEqual([
    { name: "index", path: "/", file: "home.tsx", children: [] },
    {
      name: "shelf",
      path: "/shelf",
      file: "shelf.tsx",
      children: [{ name: "shelf-index", path: "/shelf", file: "shelf-index.tsx", children: [] }],
    },
  ])
})

test("group() is a pathless layout named after its file, whose routes list the group", () => {
  const table = rootRoutes([
    group("(app).tsx", [route("settings", "settings.tsx")]),
    route("/admin", "admin.tsx", [group("layouts/tools.tsx", [route("logs", "logs.tsx"), index("tools-index.tsx")])]),
  ])
  expect(shape(table)).toEqual([
    {
      name: "(app)",
      path: "/",
      file: "(app).tsx",
      pathless: true,
      children: [{ name: "settings", path: "/settings", file: "settings.tsx", groups: ["app"], children: [] }],
    },
    {
      name: "admin",
      path: "/admin",
      file: "admin.tsx",
      children: [
        {
          name: "admin-(tools)",
          path: "/admin",
          file: "layouts/tools.tsx",
          pathless: true,
          children: [
            { name: "admin-logs", path: "/admin/logs", file: "logs.tsx", groups: ["tools"], children: [] },
            { name: "admin-index", path: "/admin", file: "tools-index.tsx", groups: ["tools"], children: [] },
          ],
        },
      ],
    },
  ])
})

test("prefix() puts its path before every path below it and its name before every name, leaving the records it got alone", () => {
  const scanned: RouteRecord[] = [
    { name: "index", path: "/", file: "/abs/index.tsx", children: [] },
    {
      name: "blog",
      path: "/blog",
      file: "/abs/blog.tsx",
      children: [{ name: "blog-slug", path: "/blog/:slug", file: "/abs/slug.tsx", children: [] }],
    },
  ]
  expect(shape(prefix("/en", scanned))).toEqual([
    { name: "en", path: "/en", file: "/abs/index.tsx", children: [] },
    {
      name: "en-blog",
      path: "/en/blog",
      file: "/abs/blog.tsx",
      children: [{ name: "en-blog-slug", path: "/en/blog/:slug", file: "/abs/slug.tsx", children: [] }],
    },
  ])
  expect(scanned[1]!.path).toBe("/blog")
  expect(scanned[1]!.children[0]!.name).toBe("blog-slug")
})

test("prefix() inside a route is relative to it", () => {
  expect(shape(rootRoutes([route("/docs", "docs.tsx", prefix("v2", [route("intro", "intro.tsx")]))]))).toEqual([
    {
      name: "docs",
      path: "/docs",
      file: "docs.tsx",
      children: [{ name: "docs-v2-intro", path: "/docs/v2/intro", file: "intro.tsx", children: [] }],
    },
  ])
})
