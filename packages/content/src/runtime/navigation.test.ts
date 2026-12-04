import { describe, expect, test } from "bun:test"
import type { ContentEntry } from "../types.ts"
import { createClientQuery, type ClientQueryConfig } from "./client.ts"
import {
  buildNavigation,
  findPageBreadcrumb,
  findPageChildren,
  findPageHeadline,
  findPageSiblings,
  navigationOf,
  surroundingsOf,
  type NavigationItem,
} from "./navigation.ts"
import { createQuery, runQuery } from "./query.ts"

const GUIDE = { "1.guide": { title: "Guide", icon: "book" } }
const API = { "2.api": { title: "Reference", order: 0 } }

const page = (stem: string, path: string, fields: Record<string, unknown> = {}): ContentEntry =>
  ({
    collection: "docs",
    id: stem,
    stem,
    extension: "md",
    path,
    title: undefined,
    description: undefined,
    seo: {},
    navigation: true,
    draft: false,
    body: ["root", {}],
    excerpt: undefined,
    headings: [],
    toc: [],
    readingTime: 1,
    ...fields,
  }) as unknown as ContentEntry

const ROWS: ContentEntry[] = [
  page("1.guide/1.install", "/guide/install", { title: "Install", description: "Get it.", navigationDirs: GUIDE }),
  page("1.guide/2.config", "/guide/config", {
    title: "Config",
    navigation: { title: "Configuration", icon: "cog" },
    navigationDirs: GUIDE,
  }),
  page("1.guide/3.secret", "/guide/secret", { title: "Secret", navigation: false, navigationDirs: GUIDE }),
  page("1.guide/4.advanced-topics/1.tips", "/guide/advanced-topics/tips", { title: "Tips", navigationDirs: GUIDE }),
  page("1.guide/index", "/guide", { title: "Guide home", navigationDirs: GUIDE }),
  page("2.api/1.query", "/api/query", { title: "Query", navigationDirs: API }),
  page("2.api/index", "/api", { title: "API", navigationDirs: API }),
  page("3.hidden/1.page", "/hidden/page", { title: "Page" }),
  page("3.hidden/index", "/hidden", { title: "Hidden", navigation: false }),
  page("about", "/about", { title: "About" }),
  page("index", "/", { title: "Home" }),
]

const TREE: NavigationItem[] = [
  { title: "Home", path: "/", stem: "index" },
  {
    title: "Reference",
    path: "/api",
    stem: "2.api",
    children: [{ title: "Query", path: "/api/query", stem: "2.api/1.query" }],
  },
  {
    title: "Guide",
    path: "/guide",
    stem: "1.guide",
    icon: "book",
    children: [
      { title: "Install", path: "/guide/install", stem: "1.guide/1.install" },
      { title: "Configuration", path: "/guide/config", stem: "1.guide/2.config", icon: "cog" },
      {
        title: "Advanced topics",
        path: "/guide/advanced-topics",
        stem: "1.guide/4.advanced-topics",
        children: [{ title: "Tips", path: "/guide/advanced-topics/tips", stem: "1.guide/4.advanced-topics/1.tips" }],
      },
    ],
  },
  { title: "About", path: "/about", stem: "about" },
]

const server = () =>
  createQuery<ContentEntry>((query) => Promise.resolve(runQuery("docs", { type: "page" }, ROWS, query)))

const config = (mode: "api" | "local", expose = true): ClientQueryConfig => ({
  mode,
  collections: {
    docs: { type: "page", expose, ...(mode === "local" ? { load: async () => ({ default: ROWS }) } : {}) },
  },
})
const clients = [
  ["server", () => server()],
  ["client local", () => createClientQuery(config("local"))<ContentEntry>("docs")],
  [
    "client api",
    () =>
      createClientQuery(config("api"), async ({ collection, query }) =>
        runQuery(collection, { type: "page" }, ROWS, query),
      )<ContentEntry>("docs"),
  ],
] as const

describe.each(clients)("%s", (_, query) => {
  test("the navigation tree is fixed: directories, .navigation.yml, navigation false and renames", async () => {
    expect(await navigationOf(query)).toEqual(TREE)
  })

  test.each<[string, { before?: number; after?: number; fields?: string[] }, unknown]>([
    ["/guide/install", {}, [null, { id: "1.guide/2.config", path: "/guide/config" }]],
    [
      "/guide/config",
      { fields: ["title"] },
      [
        { id: "1.guide/1.install", path: "/guide/install", title: "Install" },
        { id: "1.guide/3.secret", path: "/guide/secret", title: "Secret" },
      ],
    ],
    ["/", { before: 1, after: 3 }, [{ id: "about", path: "/about" }, null, null, null]],
    [
      "/api/query",
      { before: 2, after: 0 },
      [
        { id: "1.guide/4.advanced-topics/1.tips", path: "/guide/advanced-topics/tips" },
        { id: "1.guide/index", path: "/guide" },
      ],
    ],
    ["/nope", {}, [null, null]],
  ])("the surroundings of %s %j", async (path, options, expected) => {
    expect(await surroundingsOf(query, path, options)).toEqual(expected as never)
  })
})

test("the surroundings follow the collection's order", async () => {
  const dated = [page("a", "/a", { n: 2 }), page("b", "/b", { n: 1 }), page("c", "/c", { n: 3 })]
  const ordered = () =>
    createQuery<ContentEntry>((query) =>
      Promise.resolve(runQuery("docs", { type: "page", order: ["n", "ASC"] }, dated, query)),
    )
  expect(await surroundingsOf(ordered, "/a")).toEqual([
    { id: "b", path: "/b" },
    { id: "c", path: "/c" },
  ])
})

test("extra fields are copied onto pages and directories, and a directory's own file wins over its index page", async () => {
  const rows = [
    page("g/index", "/g", {
      description: "index",
      color: "blue",
      navigationDirs: { g: { description: "dir", color: "red" } },
    }),
    page("g/a", "/g/a", { description: "A", navigationDirs: { g: { description: "dir" } } }),
  ]
  const tree = await navigationOf(
    () => createQuery<ContentEntry>((query) => Promise.resolve(runQuery("docs", { type: "page" }, rows, query))),
    ["description", "color"],
  )
  expect(tree).toEqual([
    {
      title: "G",
      path: "/g",
      stem: "g",
      description: "dir",
      color: "red",
      children: [{ title: "A", path: "/g/a", stem: "g/a", description: "A" }],
    },
  ])
})

test("a directory without an index page takes its path from the pages below and its name as title", () => {
  const rows = [{ stem: "1.start/2.first-steps/a", path: "/docs/start/first-steps/a", title: "A", navigation: true }]
  expect(buildNavigation(rows)).toEqual([
    {
      title: "Start",
      path: "/docs/start",
      stem: "1.start",
      children: [
        {
          title: "First steps",
          path: "/docs/start/first-steps",
          stem: "1.start/2.first-steps",
          children: [{ title: "A", path: "/docs/start/first-steps/a", stem: "1.start/2.first-steps/a" }],
        },
      ],
    },
  ])
})

test("siblings sort by number prefix, then name; an order in .navigation.yml replaces a prefix", () => {
  const rows = [
    { stem: "b", path: "/b", title: "B", navigation: true },
    { stem: "10.z", path: "/z", title: "Z", navigation: true },
    { stem: "2.y", path: "/y", title: "Y", navigation: true },
    { stem: "a", path: "/a", title: "A", navigation: true },
    { stem: "d/x", path: "/d/x", title: "X", navigation: true, navigationDirs: { d: { order: 5 } } },
  ]
  expect(buildNavigation(rows).map((item) => item.path)).toEqual(["/y", "/d", "/z", "/a", "/b"])
})

describe("tree helpers", () => {
  test("findPageHeadline is the parent's title", () => {
    expect(findPageHeadline(TREE, "/guide/install")).toBe("Guide")
    expect(findPageHeadline(TREE, "/guide/advanced-topics/tips")).toBe("Advanced topics")
    expect(findPageHeadline(TREE, "/guide")).toBeUndefined()
    expect(findPageHeadline(TREE, "/nope")).toBeUndefined()
  })

  test("findPageBreadcrumb runs from the top level to the page without children", () => {
    const trail = findPageBreadcrumb(TREE, "/guide/advanced-topics/tips")
    expect(trail.map((item) => item.title)).toEqual(["Guide", "Advanced topics", "Tips"])
    expect(trail.some((item) => "children" in item)).toBe(false)
    expect(findPageBreadcrumb(TREE, "/nope")).toEqual([])
  })

  test("findPageChildren and findPageSiblings", () => {
    expect(findPageChildren(TREE, "/guide").map((item) => item.path)).toEqual([
      "/guide/install",
      "/guide/config",
      "/guide/advanced-topics",
    ])
    expect(findPageChildren(TREE, "/about")).toEqual([])
    expect(findPageSiblings(TREE, "/guide/install").map((item) => item.path)).toEqual([
      "/guide/config",
      "/guide/advanced-topics",
    ])
    expect(findPageSiblings(TREE, "/about").map((item) => item.path)).toEqual(["/", "/api", "/guide"])
    expect(findPageSiblings(TREE, "/nope")).toEqual([])
  })
})

describe("errors", () => {
  test("a collection that is not exposed to the client is refused as in queryCollection", async () => {
    const hidden = createClientQuery(config("api", false))
    await expect(navigationOf(() => hidden("docs"))).rejects.toThrow(
      'queryCollection("docs"): the collection is not exposed to the client (expose: false)',
    )
    await expect(surroundingsOf(() => hidden("docs"), "/a")).rejects.toThrow(
      'queryCollection("docs"): the collection is not exposed to the client (expose: false)',
    )
  })

  test("an extra field goes through the field check", async () => {
    await expect(navigationOf(server, ["nope"])).rejects.toThrow(
      'queryCollection: unknown field "nope" in collection "docs"',
    )
    await expect(navigationOf(server, ["__proto__.x"])).rejects.toThrow(
      'queryCollection: a field may not name "__proto__" (got "__proto__.x")',
    )
    await expect(navigationOf(server, "title" as never)).rejects.toThrow(
      "queryCollectionNavigation: extraFields must be an array of field names",
    )
    await expect(surroundingsOf(server, "/a", { fields: ["constructor"] })).rejects.toThrow(
      'queryCollection: a field may not name "constructor" (got "constructor")',
    )
  })

  test("before and after are non-negative integers", async () => {
    await expect(surroundingsOf(server, "/a", { before: -1 })).rejects.toThrow(
      "queryCollectionItemSurroundings: before must be a non-negative integer",
    )
    await expect(surroundingsOf(server, "/a", { after: 1.5 })).rejects.toThrow(
      "queryCollectionItemSurroundings: after must be a non-negative integer",
    )
  })

  test("results are copies", async () => {
    const tree = await navigationOf(server, ["navigation"])
    ;(tree[2]!.children![1]!.navigation as { title: string }).title = "changed"
    expect((ROWS[1] as unknown as { navigation: { title: string } }).navigation.title).toBe("Configuration")
  })
})
