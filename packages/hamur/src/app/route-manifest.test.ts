import { afterEach, expect, test } from "bun:test"
import type { LazyRoute } from "./routes.ts"
import { createRouteTable } from "./routes.ts"
import { setRoutePaths } from "./route-paths.ts"
import {
  createRouteDiscovery,
  discoverRoutes,
  manifestRoute,
  mergeRoutes,
  pathSegment,
  routeManifestURL,
  type ManifestRoute,
} from "./route-manifest.ts"

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

const lazy = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
  name,
  path,
  component: async () => ({ default: name }),
  children,
})
const record = (name: string, path: string, children: ManifestRoute[] = []): ManifestRoute => ({
  name,
  path,
  file: `app/pages/${name}.ts`,
  component: `#hamur-chunk/${name}`,
  children,
})

test("the segment of a path is its first segment decoded, the root's is empty", () => {
  expect(pathSegment("/")).toBe("")
  expect(pathSegment("/blog")).toBe("blog")
  expect(pathSegment("/blog/a/b/")).toBe("blog")
  expect(pathSegment("/caf%C3%A9/x")).toBe("café")
  expect(pathSegment("/%zz")).toBe("%zz")
  expect(pathSegment("/About/x", false)).toBe("about")
})

test("the route manifest URL is <baseURL><buildAssetsDir>manifest/<build id>/<segment>.json", () => {
  expect(routeManifestURL("/", "/_hamur/", "0123456789abcdef", "blog")).toBe(
    "/_hamur/manifest/0123456789abcdef/blog.json",
  )
  expect(routeManifestURL("/base/", "/assets/", "id", "café")).toBe("/base/assets/manifest/id/caf%C3%A9.json")
  expect(routeManifestURL("/", "/", "id", "a b")).toBe("/manifest/id/a%20b.json")
})

test("a manifest record becomes a LazyRoute whose components load their chunk specifiers", async () => {
  const route = manifestRoute({
    ...record("dash", "/dash", [record("dash-index", "/dash")]),
    hasLoader: true,
    sharedLoader: "#hamur-chunk/loader",
    reads: { dash: { h: "dash" } },
    error: "#hamur-chunk/error",
    folderConfig: ["#hamur-chunk/meta-a", "#hamur-chunk/meta-b"],
    matchers: { id: "integer" },
    files: { meta: [{ property: "og:image", content: "/og.png" }] },
    slots: { team: { routes: [record("dash@team-members", "/dash/members")], default: "#hamur-chunk/team-default" } },
  })
  expect(route).toMatchObject({
    name: "dash",
    path: "/dash",
    file: "app/pages/dash.ts",
    hasLoader: true,
    reads: { dash: { h: "dash" } },
    matchers: { id: "integer" },
    files: { meta: [{ property: "og:image", content: "/og.png" }] },
  })
  for (const key of ["component", "sharedLoader", "error"] as const) expect(typeof route[key]).toBe("function")
  expect(route.folderConfig).toHaveLength(2)
  expect(route.children.map((child) => child.name)).toEqual(["dash-index"])
  expect(route.slots!.team!.routes[0]!.name).toBe("dash@team-members")
  expect(typeof route.slots!.team!.default).toBe("function")
  expect(route.slots!.team!.intercepts).toBeUndefined()
  const imported: string[] = []
  const globals = globalThis as { __hamur_import?: (specifier: string) => Promise<unknown> }
  globals.__hamur_import = async (specifier) => (imported.push(specifier), { default: "page" })
  try {
    expect(await route.component()).toEqual({ default: "page" })
  } finally {
    delete globals.__hamur_import
  }
  expect(imported).toEqual(["#hamur-chunk/dash"])
})

test("merging keeps the records already there and adds the children a parent lacked", () => {
  const index = lazy("index", "/")
  const layout: LazyRoute = { ...lazy("layout", "/", [lazy("layout-user", "/:user")]), pathless: true }
  const routes = [index, layout]
  expect(mergeRoutes(routes, [])).toBe(routes)
  expect(mergeRoutes(routes, [{ ...lazy("layout", "/", [lazy("layout-user", "/:user")]), pathless: true }])).toBe(
    routes,
  )
  const merged = mergeRoutes(routes, [
    { ...lazy("layout", "/", [lazy("layout-pricing", "/pricing")]), pathless: true },
    lazy("blog", "/blog"),
  ])
  expect(merged.map((route) => route.name)).toEqual(["index", "layout", "blog"])
  expect(merged[0]).toBe(index)
  expect(merged[1]!.children.map((route) => route.name)).toEqual(["layout-user", "layout-pricing"])
  expect(merged[1]!.children[0]).toBe(layout.children[0]!)
  expect(
    createRouteTable(merged)
      .match("/pricing")
      ?.chain.map((route) => route.name),
  ).toEqual(["layout", "layout-pricing"])
  expect(
    createRouteTable(merged)
      .match("/ada")
      ?.chain.map((route) => route.name),
  ).toEqual(["layout", "layout-user"])
})

test("the document's routes come from payload.routes, without a request", async () => {
  globalThis.fetch = (async () => {
    throw new Error("no request expected")
  }) as unknown as typeof fetch
  const routes = await discoverRoutes([lazy("index", "/")], {
    payload: { buildId: "b1", routes: [record("blog", "/blog")] },
    pathname: "/blog",
    served: true,
    baseURL: "/",
    buildAssetsDir: "/_hamur/",
  })
  expect(routes.map((route) => route.name)).toEqual(["index", "blog"])
})

test("a shell or the hash history reads the route manifest file of its path's first segment", async () => {
  const asked: string[] = []
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    return String(input).endsWith("/blog.json")
      ? Response.json([record("blog", "/blog")])
      : new Response("", { status: 404 })
  }) as unknown as typeof fetch
  const options = { baseURL: "/base/", buildAssetsDir: "/_hamur/", served: false }
  const shell = await discoverRoutes([lazy("index", "/")], {
    ...options,
    payload: { buildId: "b1" },
    pathname: "/base/blog/a",
  })
  expect(shell.map((route) => route.name)).toEqual(["index", "blog"])
  const hash = await discoverRoutes([lazy("index", "/")], {
    ...options,
    payload: { buildId: "b1", routes: [] },
    pathname: "/base/missing",
  })
  expect(hash.map((route) => route.name)).toEqual(["index"])
  expect(asked).toEqual(["/base/_hamur/manifest/b1/blog.json", "/base/_hamur/manifest/b1/missing.json"])
  const root = await discoverRoutes([lazy("index", "/")], {
    ...options,
    payload: { buildId: "b1" },
    pathname: "/base/",
  })
  expect(root.map((route) => route.name)).toEqual(["index"])
  expect(asked).toHaveLength(2)
  globalThis.fetch = (async () => new Response("", { status: 500 })) as unknown as typeof fetch
  await expect(discoverRoutes([], { ...options, payload: { buildId: "b1" }, pathname: "/base/blog" })).rejects.toThrow(
    "The route manifest /base/_hamur/manifest/b1/blog.json answered 500",
  )
})

const discoveryOptions = {
  payload: { buildId: "b1" },
  pathname: "/",
  served: true,
  baseURL: "/",
  buildAssetsDir: "/_hamur/",
  segments: ["blog", "docs"],
}

test("the discovery reads a listed segment's file once, shares the request in flight, and never reads the document's own or an unlisted segment", async () => {
  const asked: string[] = []
  let answer: () => void = () => {}
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    await new Promise<void>((resolve) => (answer = resolve))
    return Response.json([record("blog", "/blog", [record("blog-slug", "/blog/:slug")])])
  }) as unknown as typeof fetch
  const discovery = await createRouteDiscovery([lazy("index", "/")], {
    ...discoveryOptions,
    payload: { buildId: "b1", routes: [record("docs", "/docs")] },
    pathname: "/docs/intro",
  })
  expect(discovery.routes.map((route) => route.name)).toEqual(["index", "docs"])
  expect(discovery.unread("/docs/x")).toBe(false)
  expect(discovery.read("/docs/x")).toBeUndefined()
  expect(discovery.read("/john")).toBeUndefined()
  expect(discovery.read("/")).toBeUndefined()
  expect(discovery.unread("/blog/a")).toBe(true)
  const first = discovery.read("/blog/a")
  expect(discovery.unread("/blog/a")).toBe(true)
  const second = discovery.read("/blog/b")
  expect(second).toBe(first!)
  await Bun.sleep(0)
  answer()
  await first
  expect(asked).toEqual(["/_hamur/manifest/b1/blog.json"])
  expect(discovery.routes.map((route) => route.name)).toEqual(["index", "docs", "blog"])
  expect(
    createRouteTable(discovery.routes)
      .match("/blog/a")
      ?.chain.map((route) => route.name),
  ).toEqual(["blog", "blog-slug"])
  expect(discovery.unread("/blog/a")).toBe(false)
  expect(discovery.read("/blog/c")).toBeUndefined()
  expect(asked).toHaveLength(1)
})

test("a parent the file adds children to keeps its object", async () => {
  globalThis.fetch = (async () =>
    Response.json([
      { ...record("layout", "/", [record("layout-blog", "/blog")]), pathless: true },
    ])) as unknown as typeof fetch
  const layout: LazyRoute = { ...lazy("layout", "/", [lazy("layout-home", "/")]), pathless: true }
  const discovery = await createRouteDiscovery([layout], discoveryOptions)
  const before = discovery.routes
  await discovery.read("/blog")
  expect(discovery.routes).not.toBe(before)
  expect(discovery.routes[0]).toBe(layout)
  expect(layout.children.map((route) => route.name)).toEqual(["layout-home", "layout-blog"])
})

test("a file that is gone (another build) or a failed request rejects, and the segment is read again next time", async () => {
  let status = 404
  const asked: string[] = []
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    if (status === 0) throw new TypeError("Failed to fetch")
    return status === 200 ? Response.json([record("blog", "/blog")]) : new Response("", { status })
  }) as unknown as typeof fetch
  const discovery = await createRouteDiscovery([], discoveryOptions)
  await expect(discovery.read("/blog")!).rejects.toThrow(
    "The route manifest /_hamur/manifest/b1/blog.json is gone: the app was deployed again",
  )
  expect(discovery.unread("/blog")).toBe(true)
  status = 0
  await expect(discovery.read("/blog")!).rejects.toThrow("Failed to fetch")
  expect(asked).toHaveLength(3)
  status = 200
  await discovery.read("/blog")
  expect(discovery.routes.map((route) => route.name)).toEqual(["blog"])
  expect(asked).toHaveLength(4)
})

test("named locations resolve against every route's name and pattern", async () => {
  setRoutePaths([{ name: "blog-slug", path: "/blog/:slug" }], "/")
  try {
    const discovery = await createRouteDiscovery([], discoveryOptions)
    expect(discovery.names.map((route) => route.name)).toEqual(["blog-slug"])
  } finally {
    setRoutePaths([], "/")
  }
})

test("a manifest record keeps its readParams", () => {
  const table = createRouteTable([
    manifestRoute({
      ...record("team", "/fr/team", [{ ...record("team-id", "/fr/team/:id"), readParams: { locale: "fr" } }]),
    }),
  ])
  expect(table.match("/fr/team/7")!.chain.at(-1)!.readParams).toEqual({ locale: "fr" })
})
