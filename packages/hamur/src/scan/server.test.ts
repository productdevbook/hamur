import { expect, test } from "bun:test"
import { ambiguousRoutes, revalidatePathClash, toServerRouteRecords, type ServerRouteRecord } from "./server.ts"

test("ambiguous page and server route pairs are reported for GET routes only", () => {
  const pages = [{ name: "users-id", path: "/users/:id", file: "/app/app/pages/users/[id].tsx", children: [] }]
  const warnings = ambiguousRoutes(
    pages,
    [
      { name: "users-uid", path: "/users/:uid", file: "/app/server/users.ts" },
      { name: "users-id", path: "/users/:id", method: "POST", file: "/app/server/users.ts" },
    ] as ServerRouteRecord[],
    "/app",
  )
  expect(warnings).toEqual([
    "Server route server/users.ts and page app/pages/users/[id].tsx share the path /users/:uid: GET requests accepting text/html render the page",
  ])
})

test("a page whose optional param stands before other segments shares both its paths", () => {
  const pages = [{ name: "lang-about", path: "/:lang?/about", file: "/app/app/pages/[[lang]]/about.tsx", children: [] }]
  const route = { name: "about", path: "/about", file: "/app/server/about.ts" }
  const routes = [route, { ...route, name: "lang", path: "/:code/about" }] as ServerRouteRecord[]
  expect(ambiguousRoutes(pages, routes, "/app")).toHaveLength(2)
  expect(revalidatePathClash("/about", pages, [], "/app", true)).toContain("app/pages/[[lang]]/about.tsx")
})

test("a route of the root is the path /", () => {
  expect(toServerRouteRecords({ route: "/" }, () => "route").map(({ path }) => path)).toEqual(["/"])
})

test("a server route is a literal, so a backslash is not an escape and :name? beside text is still refused", () => {
  const paths = (route: string) => toServerRouteRecords({ route }, () => "route").map(({ path }) => path)
  expect(paths("/a\\b")).toEqual(["/a\\b"])
  expect(paths("/x\\:id")).toEqual(["/x\\:id"])
  expect(() => paths("/a-:b?")).toThrow('unexpected "?" in "a-:b?"')
  expect(() => paths("/:a?-docs")).toThrow('unexpected "?"')
  expect(paths("/users/:id?")).toEqual(["/users/:id?"])
  expect(() => paths("/a\\")).not.toThrow()
})

test("server.revalidate.path on the exact path of a server route or a page fails, a param route on it does not", () => {
  const pages = [
    {
      name: "hooks",
      path: "/hooks",
      file: "/app/app/pages/hooks.tsx",
      children: [
        {
          name: "hooks-revalidate",
          path: "/hooks/revalidate",
          file: "/app/app/pages/hooks/revalidate.tsx",
          children: [],
        },
      ],
    },
  ]
  const serverRoutes = [
    { name: "api-revalidate", path: "/api/revalidate", method: "POST", file: "/app/server/api/revalidate.ts" },
    { name: "api-name", path: "/api/:name", file: "/app/server/api/[name].ts" },
  ] as ServerRouteRecord[]
  expect(revalidatePathClash("/api/revalidate", pages, serverRoutes, "/app", true)).toBe(
    'server.revalidate.path "/api/revalidate" is the path of the server route server/api/revalidate.ts; the revalidation endpoint answers first and would hide it. Set another path',
  )
  expect(revalidatePathClash("/hooks/revalidate", pages, serverRoutes, "/app", true)).toBe(
    'server.revalidate.path "/hooks/revalidate" is the path of the page app/pages/hooks/revalidate.tsx; the revalidation endpoint answers first and would hide it. Set another path',
  )
  expect(revalidatePathClash("/API/Revalidate", pages, serverRoutes, "/app", true)).toBeUndefined()
  expect(revalidatePathClash("/API/Revalidate", pages, serverRoutes, "/app", false)).toContain(
    "server/api/revalidate.ts",
  )
  expect(revalidatePathClash("/api/other", pages, serverRoutes, "/app", true)).toBeUndefined()
  expect(revalidatePathClash("/_hamur/revalidate", pages, serverRoutes, "/app", true)).toBeUndefined()
})

test("an alias of a page is compared as its path is", () => {
  const pages = [
    { name: "about", path: "/about", aliases: ["/company"], file: "/app/app/pages/about.tsx", children: [] },
  ]
  const route = { name: "company", path: "/company", file: "/app/server/company.ts" } as ServerRouteRecord
  expect(ambiguousRoutes(pages, [route], "/app")).toHaveLength(1)
  expect(revalidatePathClash("/company", pages, [], "/app", true)).toContain("app/pages/about.tsx")
})
