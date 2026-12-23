import { afterEach, describe, expect, test } from "bun:test"
import { matchersOf, setParamMatchers } from "./params.ts"
import { createRouteTable, type LazyRoute } from "./routes.ts"
import { matchRoute, setRoutePaths } from "./route-paths.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const page = (name: string, path: string, matchers?: Record<string, string>): LazyRoute => ({
  name,
  path,
  component: async () => ({}),
  ...(matchers ? { matchers } : {}),
  children: [],
})

afterEach(() => setParamMatchers({}))

describe("param matchers", () => {
  test("a registered matcher is checked before the route is taken", () => {
    setParamMatchers({ integer: { file: "app/params/integer.ts", match: (value) => /^\d+$/.test(value) } })
    const table = createRouteTable([
      page("items-slug", "/items/:slug"),
      page("items-id", "/items/:id", { id: "integer" }),
    ])
    expect(table.match("/items/12")?.chain.at(-1)?.name).toBe("items-id")
    expect(table.match("/items/abc")?.chain.at(-1)?.name).toBe("items-slug")
    expect(table.match("/items/12")?.params).toEqual({ id: "12" })
  })

  test("a result that is not a boolean is a TypeError naming the file", () => {
    setParamMatchers({ integer: { file: "app/params/integer.ts", match: () => ({}) } })
    const table = createRouteTable([page("items-id", "/items/:id", { id: "integer" })])
    expect(() => table.match("/items/1")).toThrow(
      diagnostic("HAMUR_E3045", "app/params/integer.ts: match must return a boolean (got object)"),
    )
    setParamMatchers({ integer: { file: "app/params/integer.ts", match: () => 1 } })
    expect(() => createRouteTable([page("a", "/a/:id", { id: "integer" })]).match("/a/1")).toThrow(
      "match must return a boolean (got number)",
    )
  })

  test("a route naming a matcher nothing registered fails when the table is built", () => {
    expect(() => createRouteTable([page("items-id", "/items/:id", { id: "integer" })])).toThrow(
      diagnostic(
        "HAMUR_E3046",
        'Unknown param matcher "integer" for the param "id": #hamur/params did not register it',
      ),
    )
    expect(matchersOf(undefined)).toBeUndefined()
  })

  test("matchRoute picks the route the table picks", () => {
    setParamMatchers({ integer: { file: "app/params/integer.ts", match: (value) => /^\d+$/.test(value) } })
    setRoutePaths(
      [
        { name: "items-slug", path: "/items/:slug" },
        { name: "items-id", path: "/items/:id", matchers: { id: "integer" } },
      ],
      "/",
    )
    expect(matchRoute("/items/12")).toEqual({ name: "items-id", params: { id: "12" } })
    expect(matchRoute("/items/abc")).toEqual({ name: "items-slug", params: { slug: "abc" } })
    setRoutePaths([], "/")
  })
})

test("matcher order and the original alias survive expansion of an inner optional param", () => {
  setParamMatchers({
    z: { file: "z.ts", match: () => true },
    a: { file: "a.ts", match: (value) => value === "yes" },
  })
  const table = createRouteTable(
    ["z", "a"].map((name) => ({
      ...page(name, `/${name}/:lang?/post/:id`, { id: name }),
      aliases: ["/alias/:lang?/post/:id"],
    })),
  )
  for (const prefix of ["/alias", "/alias/en"]) {
    const found = table.match(`${prefix}/post/yes`)!
    expect(found.alias).toBe("/alias/:lang?/post/:id")
    expect(found.chain[0]!.name).toBe("a")
    expect(table.match(`${prefix}/post/no`)?.chain[0]!.name).toBe("z")
  }
})
