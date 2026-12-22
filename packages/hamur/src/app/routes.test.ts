import { describe, expect, test } from "bun:test"
import { holdChunks } from "./chunk.ts"
import { stepsOf } from "../../../../tests/utils/steps.ts"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { PageMeta } from "../adapter/types.ts"
import { stripBase } from "../shared/url.ts"
import { appRules, matchAppRule } from "../shared/route-rules.ts"
import { createError, isHamurError } from "./error.ts"
import { redirect } from "./redirect.ts"
import { markdownPageOf } from "./markdown-page.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import type { HeadInput } from "./head.ts"
import {
  boundaryCatch,
  boundaryKind,
  boundaryTree,
  createNotFoundTable,
  createRouteTable,
  failureId,
  appRootOf,
  layoutName,
  loadAppRoot,
  loadBoundaries,
  loadLayout,
  loadModules,
  loadNotFound,
  loadPending,
  loadTemplates,
  metaHeads,
  notFoundTree,
  outletNotFoundId,
  pendingId,
  pendingTree,
  queryOf,
  readPlace,
  renderTree,
  resolveParams,
  resolveSearch,
  toResolvedRoute,
  emptySlots,
  loadSlots,
  slotInput,
  slotLoads,
  slotEntryNames,
  withOutlets,
  matchIntercept,
  type LazyRoute,
  type LazySlot,
  type PageModule,
  type TableMatch,
} from "./routes.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const route = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
  name,
  path,
  children,
  component: async () => ({}),
})

test("stripBase", () => {
  expect(stripBase("/a", "/")).toBe("/a")
  expect(stripBase("/app", "/app/")).toBe("/")
  expect(stripBase("/app/a/b", "/app/")).toBe("/a/b")
  expect(stripBase("/application", "/app/")).toBeUndefined()
  expect(stripBase("/x", "/app/")).toBeUndefined()
})

test("the table matches nested routes as a chain and strips the base", () => {
  const table = createRouteTable([route("parent", "/p", [route("child", "/p/:id")])], "/app/")
  const match = table.match("/app/p/7")
  expect(match?.chain.map((entry) => entry.name)).toEqual(["parent", "child"])
  expect(match?.params).toEqual({ id: "7" })
  expect(match?.path).toBe("/p/7")
  expect(table.match("/p/7")).toBeUndefined()
})

test("queryOf keeps repeated keys as arrays", () => {
  expect(queryOf(new URLSearchParams("a=1&b=2&a=3&a=4"))).toEqual({ a: ["1", "3", "4"], b: "2" })
})

test("queryOf is linear in the repeats of one name", async () => {
  const params = (count: number) => new URLSearchParams("a&".repeat(count))
  expect(queryOf(params(20_000))).toEqual({ a: Array(20_000).fill("") })
  const small = params(2_000)
  const large = params(20_000)
  const ratio = (await stepsOf(() => queryOf(large))) / (await stepsOf(() => queryOf(small)))
  expect(ratio).toBeLessThan(11)
})

test("queryOf keeps single and empty values and names like Object.prototype members as plain data", () => {
  const query = queryOf(new URLSearchParams("a=&b&__proto__=1&constructor=2&constructor=3"))
  expect(Object.keys(query)).toEqual(["a", "b", "__proto__", "constructor"])
  expect(query.a).toBe("")
  expect(Object.getOwnPropertyDescriptor(query, "__proto__")?.value).toBe("1")
  expect(query.constructor as unknown).toEqual(["2", "3"])
  expect(Object.getPrototypeOf(query)).toBe(Object.prototype)
})

test("meta is read from the loaded modules and merged parent first into route.meta", async () => {
  const key = () => "k"
  const auth = () => undefined
  const withMeta = (name: string, path: string, meta: PageMeta | undefined, children: LazyRoute[] = []): LazyRoute => ({
    name,
    path,
    children,
    component: async () => (meta ? { default: name, meta } : { default: name }),
  })
  const routes = [
    withMeta("docs", "/docs", { layout: "docs", section: "docs", key }, [
      withMeta("docs-api", "/docs/api", undefined, [
        withMeta("docs-api-x", "/docs/api/x", { section: "api", middleware: [auth] }),
      ]),
    ]),
  ]
  const url = new URL("http://localhost/docs/api/x")
  const match = createRouteTable(routes).match(url.pathname)!
  const route = toResolvedRoute(url, match, await loadModules(match.chain))
  expect(route.meta).toEqual({ layout: "docs", section: "api", key, middleware: [auth] })
  expect(route.meta.key).toBe(key)
})

describe("pathless layouts", () => {
  const page = { component: async () => ({ default: "P" }) }
  const group = (name: string, path: string, children: LazyRoute[]): LazyRoute => ({
    ...route(name, path, children),
    ...page,
    pathless: true,
  })
  const leaf = (name: string, path: string, groups?: string[]): LazyRoute => ({
    ...route(name, path),
    ...page,
    ...(groups ? { groups } : {}),
  })

  test("a group is matched only through its children and sits in their chain", () => {
    const table = createRouteTable([
      group("(app)", "/", [leaf("settings", "/settings", ["app"]), leaf("index", "/", ["app"])]),
      group("(lone)", "/lone", [leaf("lone-x", "/lone/x", ["lone"])]),
    ])
    expect(table.match("/settings")?.chain.map((entry) => entry.name)).toEqual(["(app)", "settings"])
    expect(table.match("/")?.chain.map((entry) => entry.name)).toEqual(["(app)", "index"])
    expect(table.match("/lone")).toBeUndefined()
    expect(table.match("/lone/x")?.chain.map((entry) => entry.name)).toEqual(["(lone)", "lone-x"])
  })

  test("a parent whose group holds its index is matched through that index; without one it still answers its own path", () => {
    const withIndex = createRouteTable([
      route("admin", "/admin", [
        group("admin-(tools)", "/admin", [leaf("admin-index", "/admin"), leaf("admin-logs", "/admin/logs")]),
      ]),
    ])
    expect(withIndex.match("/admin")?.chain.map((entry) => entry.name)).toEqual([
      "admin",
      "admin-(tools)",
      "admin-index",
    ])
    const without = createRouteTable([
      route("admin", "/admin", [group("admin-(tools)", "/admin", [leaf("admin-logs", "/admin/logs")])]),
    ])
    expect(without.match("/admin")?.chain.map((entry) => entry.name)).toEqual(["admin"])
    expect(without.match("/admin/logs")?.chain.map((entry) => entry.name)).toEqual([
      "admin",
      "admin-(tools)",
      "admin-logs",
    ])
  })

  test("route.groups is the leaf's and each match carries its page's, on a request for the page", async () => {
    const table = createRouteTable([group("(app)", "/", [leaf("settings", "/settings", ["app"])])])
    const url = new URL("http://localhost/settings")
    const match = table.match(url.pathname)!
    const resolved = toResolvedRoute(url, match, await loadModules(match.chain))
    expect(resolved.groups).toEqual(["app"])
    expect(resolved.name).toBe("settings")
    expect(resolved.matched.map((entry) => [entry.name, entry.groups])).toEqual([
      ["(app)", undefined],
      ["settings", ["app"]],
    ])
    expect(resolved.meta).toEqual({})
  })

  test("a page in no group has groups [] and no groups on its match", async () => {
    const url = new URL("http://localhost/p")
    const match = createRouteTable([{ ...route("p", "/p"), component: async () => ({ default: "P" }) }]).match(
      url.pathname,
    )!
    const resolved = toResolvedRoute(url, match, await loadModules(match.chain))
    expect(resolved.groups).toEqual([])
    expect(resolved.matched[0]).not.toHaveProperty("groups")
  })
})

describe("slots", () => {
  const page = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
    name,
    path,
    children,
    component: async () => ({ default: name }),
  })
  const dash = (team: LazySlot): LazyRoute => ({
    ...page("dash", "/dash", [page("dash-settings", "/dash/settings")]),
    file: "app/pages/dash.tsx",
    slots: { team },
  })
  const team = { routes: [page("dash@team", "/dash"), page("dash@team-members", "/dash/members")] }
  const tree = async (routes: LazyRoute[], pathname: string, kept?: Parameters<typeof withOutlets>[4]) => {
    const match = createRouteTable(routes).match(pathname)!
    const modules = await loadModules(match.chain)
    return withOutlets(
      renderTree(match, modules),
      match,
      await loadSlots(match),
      toResolvedRoute(new URL(`http://x${pathname}`), match, modules),
      kept,
    )
  }

  test("/dash resolves the main chain and slot team, which renders in dash's outlets", async () => {
    const match = createRouteTable([dash(team)]).match("/dash")!
    expect(match.chain.map((entry) => entry.name)).toEqual(["dash"])
    expect(
      match.slots!.map((slot) => ({
        owner: slot.owner,
        name: slot.name,
        chain: slot.match?.chain.map((entry) => entry.name),
      })),
    ).toEqual([{ owner: 0, name: "team", chain: ["dash@team"] }])
    expect(slotLoads(match)).toEqual([])
    expect(slotEntryNames(match)).toEqual(["dash@team"])
    expect(emptySlots(match)).toEqual([])
    const { components } = await tree([dash(team)], "/dash")
    expect(components.map((entry) => entry.id)).toEqual(["dash"])
    expect(components[0]!.outlets).toEqual({
      team: {
        components: [{ id: "dash@team", component: "dash@team" }],
        match: {
          path: "/dash",
          params: {},
          matched: [
            { name: "dash", path: "/dash" },
            { name: "dash@team", path: "/dash" },
          ],
        },
      },
    })
  })

  test("a slot is matched only beside its owner, never alone, and a chain without slots has none", () => {
    const table = createRouteTable([dash(team), page("about", "/about")])
    expect(table.match("/dash/members")).toBeUndefined()
    expect(table.match("/about")!.slots).toBeUndefined()
  })

  test("a load of /dash/settings with no @team/settings resolves @team/default", async () => {
    const withDefault = { ...team, default: async () => ({ default: "team-default" }) }
    const match = createRouteTable([dash(withDefault)]).match("/dash/settings")!
    expect(match.chain.map((entry) => entry.name)).toEqual(["dash", "dash-settings"])
    expect(match.slots).toEqual([{ owner: 0, name: "team" }])
    expect(slotLoads(match)).toEqual([])
    expect(slotEntryNames(match)).toEqual(["dash@team:default"])
    expect(emptySlots(match)).toEqual([])
    const { components } = await tree([dash(withDefault)], "/dash/settings")
    expect(components.map((entry) => entry.id)).toEqual(["dash", "dash-settings"])
    expect(components[0]!.outlets).toEqual({
      team: { components: [{ id: "dash@team:default", component: "team-default" }] },
    })
  })

  test("without @team/settings and without a default, the slot renders nothing and hamur dev has a line for it", async () => {
    const match = createRouteTable([dash(team)]).match("/dash/settings")!
    expect(slotEntryNames(match)).toEqual([])
    expect(emptySlots(match)).toEqual([
      diagnostic(
        "HAMUR_W2014",
        "slot @team of app/pages/dash.tsx has no page for /dash/settings and no default.<ext>; it renders nothing",
      ),
    ])
    const { components } = await tree([dash(team)], "/dash/settings")
    expect(components[0]!.outlets).toEqual({ team: { components: [] } })
  })

  test("a slot with no page shows what kept gives it, as a client navigation keeps the last chain", async () => {
    const shown = { components: [{ id: "dash@team", component: "dash@team" }] }
    const { components } = await tree(
      [dash({ ...team, default: async () => ({ default: "team-default" }) })],
      "/dash/settings",
      (owner, name) => (owner === "dash" && name === "team" ? shown : undefined),
    )
    expect(components[0]!.outlets!.team).toBe(shown)
  })

  test("a slot's load gets the slot's own params and search, not the main route's", async () => {
    const tab: StandardSchemaV1 = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (input: unknown) => ({ value: { tab: `slot:${(input as Record<string, unknown>).tab}` } }),
      },
    }
    const members = {
      ...page("dash@team-teamId", "/dash/:teamId"),
      hasLoader: true,
      component: async () => ({ default: "members", search: tab }),
    }
    const owner: LazyRoute = {
      ...page("dash", "/dash", [page("dash-id", "/dash/:id")]),
      slots: { team: { routes: [members] } },
    }
    const match = createRouteTable([owner]).match("/dash/7")!
    expect(match.params).toEqual({ id: "7" })
    const [load] = slotLoads(match)
    expect(load!.match.chain.map((entry) => entry.name)).toEqual(["dash@team-teamId"])
    expect(await slotInput(new URL("http://x/dash/7?tab=a"), load!.match)).toEqual({
      params: { teamId: "7" },
      search: { tab: "slot:a" },
    })
  })

  test("slotLoads lists only slots with a page and a load, of owners before a caught failure's index", () => {
    const loaded = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
      ...page(name, path, children),
      hasLoader: true,
    })
    const inner: LazyRoute = {
      ...page("dash-x", "/dash/x"),
      slots: { side: { routes: [loaded("dash-x@side", "/dash/x")] } },
    }
    const owner: LazyRoute = {
      ...page("dash", "/dash", [inner]),
      slots: {
        team: { routes: [loaded("dash@team-x", "/dash/x")] },
        empty: { routes: [page("dash@empty-x", "/dash/x")] },
      },
    }
    const match = createRouteTable([owner]).match("/dash/x")!
    const names = (below?: number) => slotLoads(match, below).map((slot) => `${slot.owner}:${slot.name}`)
    expect(names()).toEqual(["0:team", "1:side"])
    expect(names(1)).toEqual(["0:team"])
    expect(names(0)).toEqual([])
    expect(names(-1)).toEqual([])
  })

  test("a slot page's server record has a loader and no hasLoader, and slotLoads still lists it", () => {
    const served: LazyRoute = { ...page("dash@team-x", "/dash/x"), loader: async () => ({ load: () => ({}) }) }
    const owner: LazyRoute = {
      ...page("dash", "/dash", [page("dash-x", "/dash/x")]),
      slots: { team: { routes: [served] } },
    }
    expect(slotLoads(createRouteTable([owner]).match("/dash/x")!).map((slot) => slot.name)).toEqual(["team"])
  })

  test("a slot default without a default export fails, naming the slot and its page", async () => {
    const match = createRouteTable([dash({ ...team, default: async () => ({}) })]).match("/dash/settings")!
    await expect(loadSlots(match)).rejects.toThrow(
      diagnostic(
        "HAMUR_E3060",
        "The default.<ext> of slot @team of app/pages/dash.tsx has no default export; export its component as default",
      ),
    )
  })
})

describe("intercepting routes", () => {
  const page = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
    name,
    path,
    children,
    component: async () => ({ default: name }),
  })
  const modal: LazyRoute = {
    ...page("feed@modal-photo-id", "/photo/:id"),
    intercept: "..",
    hasLoader: true,
    sharedLoader: async () => ({ load: () => ({}) }),
  }
  const feed: LazyRoute = { ...page("feed", "/feed"), slots: { modal: { routes: [], intercepts: [modal] } } }
  const photo = page("photo-id", "/photo/:id")

  test("from a chain that holds feed, /photo/1 matches the intercepting route of its slot modal, with the intercepted path's params", () => {
    const found = matchIntercept([feed], "/photo/1")!
    expect({
      owner: found.owner,
      name: found.name,
      chain: found.match.chain.map((entry) => entry.name),
      params: found.match.params,
    }).toEqual({ owner: 0, name: "modal", chain: ["feed@modal-photo-id"], params: { id: "1" } })
    expect(matchIntercept([feed], "/feed")).toBeUndefined()
    expect(matchIntercept([photo], "/photo/1")).toBeUndefined()
  })

  test("a load of /photo/1 matches the page alone, and feed's slot never matches its intercepting route", () => {
    const table = createRouteTable([feed, photo])
    expect(table.match("/photo/1")!.chain.map((entry) => entry.name)).toEqual(["photo-id"])
    expect(table.match("/photo/1")!.slots).toBeUndefined()
    expect(table.match("/feed")!.slots).toEqual([{ owner: 0, name: "modal" }])
  })

  test("the innermost owner of the chain wins", () => {
    const inner: LazyRoute = {
      ...page("feed-x", "/feed/x"),
      slots: { side: { routes: [], intercepts: [page("feed-x@side-photo-id", "/photo/:id")] } },
    }
    const outer: LazyRoute = { ...feed, children: [inner] }
    const found = matchIntercept([outer, inner], "/photo/2")!
    expect([found.owner, found.name, found.match.chain[0]!.name]).toEqual([1, "side", "feed-x@side-photo-id"])
  })
})

describe("meta.parents and meta.appRoot", () => {
  const page = { component: async () => ({ default: "P" }) }
  const nested = [{ ...route("admin", "/admin", [{ ...route("admin-print", "/admin/print"), ...page }]), ...page }]
  const breakout = [
    { ...route("admin", "/admin"), ...page },
    { ...route("admin-print", "/admin/print"), ...page },
  ]

  test("a record placed among the roots is matched as the page alone; its siblings keep their parent", () => {
    expect(
      createRouteTable(nested)
        .match("/admin/print")
        ?.chain.map((entry) => entry.name),
    ).toEqual(["admin", "admin-print"])
    expect(
      createRouteTable(breakout)
        .match("/admin/print")
        ?.chain.map((entry) => entry.name),
    ).toEqual(["admin-print"])
    expect(
      createRouteTable(breakout)
        .match("/admin")
        ?.chain.map((entry) => entry.name),
    ).toEqual(["admin"])
  })

  test("loading modules for such a chain loads the page's own module only, and route.matched names it alone", async () => {
    const loaded: string[] = []
    const tracked = (name: string): LazyRoute => ({
      ...route(name, name === "admin" ? "/admin" : "/admin/print"),
      component: async () => (loaded.push(name), { default: name }),
    })
    const url = new URL("http://localhost/admin/print")
    const match = createRouteTable([tracked("admin"), tracked("admin-print")]).match(url.pathname)!
    const resolved = toResolvedRoute(url, match, await loadModules(match.chain))
    expect(loaded).toEqual(["admin-print"])
    expect(resolved.matched.map((entry) => entry.name)).toEqual(["admin-print"])
  })

  test("a record placed under the parent its meta.parents names has the chain, loads and middleware of that parent only", async () => {
    const loaded: string[] = []
    const tracked = (name: string, path: string, children: LazyRoute[] = [], parents?: string): LazyRoute => ({
      ...route(name, path, children),
      ...(parents === undefined ? {} : { parents }),
      component: async () => (
        loaded.push(name),
        { default: name, meta: { middleware: () => {}, ...(parents === undefined ? {} : { parents }) } }
      ),
      loader: async () => ({ load: () => name }),
    })
    const table = createRouteTable([
      tracked("dash", "/dash", [
        tracked("dash-a", "/dash/a", [tracked("dash-a-b", "/dash/a/b")]),
        tracked("dash-a-print", "/dash/a/print", [], "dash"),
      ]),
    ])
    const { chain } = table.match("/dash/a/print")!
    expect(chain.map((entry) => entry.name)).toEqual(["dash", "dash-a-print"])
    expect((await loadModules(chain)).map((module) => typeof module.meta?.middleware)).toEqual(["function", "function"])
    expect(loaded.sort()).toEqual(["dash", "dash-a-print"])
    expect(table.match("/dash/a/b")!.chain.map((entry) => entry.name)).toEqual(["dash", "dash-a", "dash-a-b"])
  })

  test("a module whose meta.parents names another parent than the scan read fails", async () => {
    const named = (parents: LazyRoute["parents"], meta: PageModule["meta"]): LazyRoute => ({
      ...route("print", "/dash/a/print"),
      ...(parents === undefined ? {} : { parents }),
      component: async () => ({ default: "P", meta: meta! }),
    })
    const refusal = "sets meta.parents in a form the build cannot read"
    await expect(loadModules([named(undefined, { parents: "dash" })])).rejects.toThrow(refusal)
    await expect(loadModules([named("dash", { parents: "dash-a" })])).rejects.toThrow(refusal)
    await expect(loadModules([named("dash", { parents: "dash" })])).resolves.toHaveLength(1)
    await expect(loadModules([named(undefined, { parents: true })])).resolves.toHaveLength(1)
  })

  test("a module whose meta.parents disagrees with the scan fails, either way, naming the page", async () => {
    const hidden: LazyRoute = {
      ...route("hidden", "/hidden"),
      file: "/x/app/pages/hidden.tsx",
      component: async () => ({ default: "P", meta: { parents: false } }),
    }
    await expect(loadModules([hidden])).rejects.toThrow(
      "The page app/pages/hidden.tsx sets meta.parents in a form the build cannot read; write parents as a literal key of export const meta = { … }",
    )
    await expect(loadModules([hidden]).catch((error: unknown) => error)).resolves.toMatchObject({ status: 500 })
    const scannedOnly: LazyRoute = { ...hidden, parents: false, component: async () => ({ default: "P", meta: {} }) }
    await expect(loadModules([scannedOnly])).rejects.toThrow("sets meta.parents in a form the build cannot read")
    const agreed: LazyRoute = {
      ...hidden,
      parents: false,
      component: async () => ({ default: "P", meta: { parents: false } }),
    }
    await expect(loadModules([agreed])).resolves.toHaveLength(1)
  })

  test("meta.appRoot: false renders the page without the app root, and meta.layout still applies", async () => {
    const root = async () => ({ default: "R" })
    expect(appRootOf(root, {})).toBe(root)
    expect(appRootOf(root, { appRoot: false })).toBeUndefined()
    expect(appRootOf(undefined, {})).toBeUndefined()
    const match = createRouteTable([{ ...route("print", "/print"), ...page }]).match("/print")!
    const modules = await loadModules(match.chain)
    const layout = await loadLayout({ layout: "plain" }, { plain: async () => ({ default: "L" }) })
    const without = await loadAppRoot(appRootOf(root, { appRoot: false }))
    expect(renderTree(match, modules, layout, without).components.map((entry) => entry.id)).toEqual([
      "layout:plain",
      "print",
    ])
  })
})

test("layout resolution: meta.layout, else default when it exists, false for none", async () => {
  const layouts = { default: async () => ({ default: "D" }), admin: async () => ({ default: "A" }) }
  expect(layoutName({}, layouts)).toBe("default")
  expect(layoutName({}, { admin: layouts.admin })).toBeUndefined()
  expect(layoutName({ layout: "admin" }, layouts)).toBe("admin")
  expect(layoutName({ layout: false }, layouts)).toBeUndefined()
  expect(await loadLayout({ layout: "admin" }, layouts)).toEqual({ name: "admin", component: "A" })
  expect(await loadLayout({}, {})).toBeUndefined()
})

test("an unknown layout name is a 500 HamurError naming it", () => {
  for (const name of ["missing", "constructor"]) {
    let error: unknown
    try {
      layoutName({ layout: name }, {})
    } catch (caught) {
      error = caught
    }
    expect(isHamurError(error) && error.status).toBe(500)
    expect((error as Error).message).toBe(`Unknown layout "${name}"`)
  }
})

test("the render tree puts the layout outside the matched pages", async () => {
  const routes = [{ ...route("parent", "/p", [route("child", "/p/c")]), component: async () => ({ default: "P" }) }]
  routes[0]!.children[0]!.component = async () => ({ default: "C" })
  const match = createRouteTable(routes).match("/p/c")!
  const modules = await loadModules(match.chain)
  expect(renderTree(match, modules, { name: "admin", component: "A" })).toEqual({
    components: [
      { id: "layout:admin", component: "A" },
      { id: "parent", component: "P" },
      { id: "child", component: "C" },
    ],
  })
  expect(renderTree(match, modules).components.map((entry) => entry.id)).toEqual(["parent", "child"])
})

test("a page module's markdownPage is copied to its entry, and markdownPageOf gives the deepest entry's", async () => {
  const outer = { frontmatter: { title: "Docs" }, headings: [], toc: [] }
  const inner = {
    frontmatter: { title: "Intro" },
    headings: [{ depth: 2, id: "setup", text: "Setup" }],
    toc: [{ id: "setup", text: "Setup", depth: 2, children: [] }],
  }
  const routes = [
    {
      ...route("docs", "/d", [route("docs-intro", "/d/i")]),
      component: async () => ({ default: "D", markdownPage: outer }),
    },
  ]
  routes[0]!.children[0]!.component = async () => ({ default: "I", markdownPage: inner })
  const tree = renderTree(
    createRouteTable(routes).match("/d/i")!,
    await loadModules(createRouteTable(routes).match("/d/i")!.chain),
    {
      name: "default",
      component: "L",
    },
  )
  expect(tree.components.map((entry) => entry.markdownPage)).toEqual([undefined, outer, inner])
  expect(markdownPageOf(tree)).toBe(inner)
  routes[0]!.children[0]!.component = async () => ({ default: "I" })
  const plain = createRouteTable(routes).match("/d/i")!
  expect(markdownPageOf(renderTree(plain, await loadModules(plain.chain)))).toBeUndefined()
  expect(markdownPageOf({ components: [{ id: "x", component: "X" }] })).toBeUndefined()
})

describe("route templates and meta.key", () => {
  const tree = async (path: string, metas: Record<string, unknown> = {}, templated = true) => {
    const routes: LazyRoute[] = [
      {
        ...route("u", "/u", [
          {
            ...route("u-id", "/u/:id"),
            component: async () => ({ default: "Id", meta: metas["u-id"] as never }),
            ...(templated ? { template: async () => ({ default: "T" }), templateFolder: "/u" } : {}),
          },
        ]),
        component: async () => ({ default: "U", meta: metas.u as never }),
      },
    ]
    const match = createRouteTable(routes).match(path)!
    const modules = await loadModules(match.chain)
    const templates = await loadTemplates(match.chain)
    const resolved = toResolvedRoute(new URL(`http://x${path}`), match, modules)
    return renderTree(match, modules, undefined, undefined, [], templates, resolved).components
  }

  test("a template sits before the first entry of its folder, keyed by that entry's path with the params filled", async () => {
    const entries = await tree("/u/7")
    expect(entries.map((entry) => entry.id)).toEqual(["u", "template:/u", "u-id"])
    expect(entries[1]).toEqual({ id: "template:/u", component: "T", key: "/u/7" })
    expect((await tree("/u/8"))[1]!.key).toBe("/u/8")
  })

  test("a page without meta.key has no key", async () => {
    expect((await tree("/u/7", {}, false)).every((entry) => entry.key === undefined)).toBe(true)
  })

  test("meta.key is a string or a function of the route", async () => {
    const fixed = await tree("/u/7", { u: { key: "fixed" } }, false)
    expect(fixed[0]!.key).toBe("fixed")
    expect(fixed[1]!.key).toBeUndefined()
    const byParam = await tree(
      "/u/7",
      { "u-id": { key: (route: { params: { id: string } }) => `id-${route.params.id}` } },
      false,
    )
    expect(byParam[1]!.key).toBe("id-7")
  })

  test("a server-only page is keyed by its URL without the hash, after its meta.key", async () => {
    const server = async (path: string, meta?: Record<string, unknown>) => {
      const routes: LazyRoute[] = [
        {
          ...route("doc", "/docs/:slug"),
          serverOnly: true,
          component: async () => ({ default: "Doc", meta: meta as never }),
        },
      ]
      const match = createRouteTable(routes).match(path.split(/[?#]/)[0]!)!
      const modules = await loadModules(match.chain)
      return renderTree(
        match,
        modules,
        undefined,
        undefined,
        [],
        [],
        toResolvedRoute(new URL(`http://x${path}`), match, modules),
      ).components[0]!.key
    }
    expect(await server("/docs/a?v=1#top")).toBe("/docs/a?v=1")
    expect(await server("/docs/a", { key: "doc" })).toBe("doc /docs/a")
    expect(await server("/docs/b", { key: "doc" })).toBe("doc /docs/b")
  })

  test("a template without a default export fails", async () => {
    const chain = [{ ...route("t", "/t"), template: async () => ({}), templateFolder: "/t" }]
    await expect(loadTemplates(chain)).rejects.toThrow(
      diagnostic(
        "HAMUR_E3060",
        'The route template of route "t" (/t) has no default export; export its component as default',
      ),
    )
  })
})

describe("pending components", () => {
  const pending = async () => ({ default: "DashPending" })
  const table = () =>
    createRouteTable([
      {
        ...route("dash", "/dash", [
          {
            ...route("dash-id", "/dash/:id"),
            component: async () => ({ default: "Id" }),
            pending,
            template: async () => ({ default: "T" }),
            templateFolder: "/dash",
          },
        ]),
        component: async () => ({ default: "Dash" }),
        error: async () => ({ default: "DashError" }),
      },
    ])

  test("the pending tree keeps the root, the layout and the pages above, then the pending entry in the route's place, and no template or page below", async () => {
    const match = table().match("/dash/7")!
    const [modules, boundaries, templates] = await Promise.all([
      loadModules(match.chain),
      loadBoundaries(match.chain),
      loadTemplates(match.chain),
    ])
    const resolved = toResolvedRoute(new URL("http://x/dash/7"), match, modules)
    expect(
      pendingTree(
        match,
        modules,
        { name: "default", component: "L" },
        "R",
        boundaries,
        templates,
        resolved,
        1,
        await loadPending(match.chain[1]!),
      ),
    ).toEqual({
      components: [
        { id: "app:root", component: "R" },
        { id: "layout:default", component: "L" },
        { id: "dash", component: "Dash", boundary: { error: "DashError" } },
        { id: "dash-id:pending", component: "DashPending", pending: true },
      ],
    })
    expect(
      pendingTree(match, modules, undefined, undefined, boundaries, templates, resolved, 0, "P").components,
    ).toEqual([{ id: "dash:pending", component: "P", pending: true }])
    expect(pendingId({ name: "dash-id" })).toBe("dash-id:pending")
  })

  test("a route without a pending component loads none, and one without a default export fails", async () => {
    expect(await loadPending(route("a", "/a"))).toBeUndefined()
    await expect(loadPending({ ...route("a", "/a"), pending: async () => ({}) })).rejects.toThrow(
      diagnostic(
        "HAMUR_E3060",
        'The pending component of route "a" (/a) has no default export; export its component as default',
      ),
    )
  })

  test("the document tree never holds a pending entry", async () => {
    const match = table().match("/dash/7")!
    const modules = await loadModules(match.chain)
    expect(renderTree(match, modules).components.some((entry) => entry.pending)).toBe(false)
  })
})

test("the app root is the outermost entry, around the layout or the pages", async () => {
  const match = createRouteTable([{ ...route("index", "/"), component: async () => ({ default: "I" }) }]).match("/")!
  const modules = await loadModules(match.chain)
  const root = await loadAppRoot(async () => ({ default: "R" }))
  expect(renderTree(match, modules, { name: "default", component: "D" }, root).components).toEqual([
    { id: "app:root", component: "R" },
    { id: "layout:default", component: "D" },
    { id: "index", component: "I" },
  ])
  expect(renderTree(match, modules, undefined, root).components.map((entry) => entry.id)).toEqual(["app:root", "index"])
  expect(await loadAppRoot(undefined)).toBeUndefined()
})

test("with chunks held, each module of a page is imported once across two navigations", async () => {
  const calls: string[] = []
  const counted =
    <T>(name: string, module: T) =>
    async () => (calls.push(name), module)
  const config = counted("config", { meta: { layout: "docs" } })
  const record: LazyRoute = {
    ...route("docs", "/docs"),
    component: counted("page", { default: "P" }),
    folderConfig: [config],
    error: counted("error", { default: "E" }),
    notFound: counted("not-found", { default: "N" }),
    template: counted("template", { default: "T" }),
  }
  const layouts = { docs: counted("layout", { default: "L" }) }
  const appRoot = counted("root", { default: "R" })
  holdChunks(true)
  try {
    for (let visit = 0; visit < 2; visit++) {
      expect(await loadModules([record])).toEqual([{ default: "P" }])
      expect(await loadLayout({ layout: "docs" }, layouts)).toEqual({ name: "docs", component: "L" })
      expect(await loadAppRoot(appRoot)).toBe("R")
      expect(await loadBoundaries([record])).toEqual([{ error: "E", notFound: "N" }])
      expect(await loadTemplates([record])).toEqual(["T"])
    }
  } finally {
    holdChunks(false)
  }
  expect(calls.sort()).toEqual(["config", "error", "layout", "not-found", "page", "root", "template"])
})

test("parent + parent/index share a path: the table matches it through the index child", () => {
  const table = createRouteTable([
    route("parent", "/parent", [route("parent-index", "/parent"), route("parent-child", "/parent/child")]),
    route("solo", "/solo", [route("solo-x", "/solo/x")]),
  ])
  expect(table.match("/parent")!.chain.map((entry) => entry.name)).toEqual(["parent", "parent-index"])
  expect(table.match("/parent/")!.chain.map((entry) => entry.name)).toEqual(["parent", "parent-index"])
  expect(table.match("/parent/child")!.chain.map((entry) => entry.name)).toEqual(["parent", "parent-child"])
  expect(table.match("/solo")!.chain.map((entry) => entry.name)).toEqual(["solo"])
})

test("a child that ends in an optional param answers its parent's path, below the parent", () => {
  const group = (name: string, path: string, children: LazyRoute[]): LazyRoute => ({
    ...route(name, path, children),
    pathless: true,
  })
  const table = createRouteTable([
    route("shop", "/shop", [route("shop-view", "/shop/:view?")]),
    route("docs", "/docs", [route("docs-path", "/docs/**:path?")]),
    route("both", "/both", [route("both-index", "/both"), route("both-view", "/both/:view?")]),
    route("grouped", "/grouped", [group("grouped-(a)", "/grouped", [route("grouped-(a)-view", "/grouped/:view?")])]),
    route("moved", "/magaza", [group("moved-(a)", "/shop", [route("moved-view", "/magaza/:view?")])]),
    route("listed", "/liste", [group("listed-(a)", "/list", [route("listed-index", "/liste")])]),
    route("deep", "/deep", [group("deep-x-(a)", "/deep/x", [route("deep-x-(a)-y", "/deep/x/:y?")])]),
    route("tag", "/tag", [route("tag-x", "/tag/:x"), route("tag-edit", "/tag/edit/:y?")]),
    { ...route("old", "/new", [route("old-view", "/new/:view?")]), aliases: ["/old"] },
  ])
  const names = (path: string) => table.match(path)?.chain.map((entry) => entry.name)
  expect(names("/shop")).toEqual(["shop", "shop-view"])
  expect(names("/shop/")).toEqual(["shop", "shop-view"])
  expect(table.match("/shop")!.params.view).toBeUndefined()
  expect(names("/shop/a")).toEqual(["shop", "shop-view"])
  expect(names("/docs")).toEqual(["docs", "docs-path"])
  expect(names("/docs/a/b")).toEqual(["docs", "docs-path"])
  expect(names("/both")).toEqual(["both", "both-index"])
  expect(names("/both/a")).toEqual(["both", "both-view"])
  expect(names("/grouped")).toEqual(["grouped", "grouped-(a)", "grouped-(a)-view"])
  expect(names("/magaza")).toEqual(["moved", "moved-(a)", "moved-view"])
  expect(names("/liste")).toEqual(["listed", "listed-(a)", "listed-index"])
  expect(names("/deep")).toEqual(["deep"])
  expect(names("/deep/x")).toEqual(["deep", "deep-x-(a)", "deep-x-(a)-y"])
  expect(names("/tag")).toEqual(["tag"])
  expect(names("/new")).toEqual(["old", "old-view"])
  expect(names("/old")).toEqual(["old"])
})

test("a catch-all at the root keeps the pages beside it", () => {
  const table = createRouteTable([route("index", "/"), route("slug", "/**:slug?")])
  expect(table.match("/")!.chain.at(-1)!.name).toBe("index")
  expect(table.match("/a")!.chain.at(-1)!.name).toBe("slug")
})

test("route.matched is { name, path, meta } per page, outermost first, the same from the server and the client chain, and stable", async () => {
  const parentModule = { default: "P", meta: { layout: "shop" } }
  const childModule = { default: "C" }
  const chain = (server: boolean): LazyRoute[] => [
    {
      name: "parent",
      path: "/p",
      file: server ? "/home/me/shop/app/pages/p.ts" : "app/pages/p.ts",
      component: async () => parentModule,
      children: [
        {
          name: "child",
          path: "/p/:id",
          file: server ? "/home/me/shop/app/pages/p/[id].ts" : "app/pages/p/[id].ts",
          hasLoader: true,
          sharedLoader: async () => ({ load: () => ({}) }),
          component: async () => childModule,
          children: [],
        },
      ],
    },
  ]
  const url = new URL("http://localhost/p/7")
  const resolve = async (routes: LazyRoute[]) => {
    const match = createRouteTable(routes).match(url.pathname)!
    return toResolvedRoute(url, match, await loadModules(match.chain)).matched
  }
  const serverRoutes = chain(true)
  const server = await resolve(serverRoutes)
  expect(server).toEqual([
    { name: "parent", path: "/p", meta: { layout: "shop" } },
    { name: "child", path: "/p/:id", meta: {} },
  ])
  for (const entry of server) expect(Object.keys(entry)).toEqual(["name", "path", "meta"])
  expect(JSON.stringify(server)).not.toMatch(/home|app\/pages|loader|file|children/)
  expect(await resolve(chain(false))).toEqual(server)
  const again = await resolve(serverRoutes)
  expect(again[0]).toBe(server[0]!)
  expect(again[1]).toBe(server[1]!)
})

test("loadModules names a page without a default export", async () => {
  const page = (file: string | undefined): LazyRoute => ({
    ...route("p3", "/p3"),
    ...(file ? { file } : {}),
    component: async () => ({ x: 1 }) as never,
  })
  await expect(loadModules([page("app/pages/p3.tsx")])).rejects.toThrow(
    diagnostic("HAMUR_E3060", "The page app/pages/p3.tsx has no default export; export its component as default"),
  )
  await expect(loadModules([page("/home/me/shop/app/pages/p3.tsx")])).rejects.toThrow(
    "The page app/pages/p3.tsx has no default export",
  )
  await expect(loadModules([page(undefined)])).rejects.toThrow(`The page route "p3" (/p3) has no default export`)
  await expect(loadModules([{ ...route("ok", "/ok"), component: async () => ({ default: "C" }) }])).resolves.toEqual([
    { default: "C" },
  ])
})

function flaky<T>(
  value: T,
  failures: number,
  error: () => Error = () => new TypeError("Failed to fetch dynamically imported module: /x.js"),
) {
  const loader = Object.assign(
    async () => {
      if (loader.calls++ < failures) throw error()
      return value
    },
    { calls: 0 },
  )
  return loader
}

test("loadModules, loadLayout and loadAppRoot call a loader that failed with a chunk error once more", async () => {
  const page = flaky({ default: "P" }, 1)
  expect(await loadModules([{ ...route("p", "/p"), component: page }])).toEqual([{ default: "P" }])
  expect(page.calls).toBe(2)
  const layout = flaky({ default: "L" }, 1)
  expect(await loadLayout({ layout: "x" }, { x: layout })).toEqual({ name: "x", component: "L" })
  expect(layout.calls).toBe(2)
  const root = flaky({ default: "R" }, 1)
  expect(await loadAppRoot(root)).toBe("R")
  expect(root.calls).toBe(2)
})

test("with retry false, and for an error that is not a chunk error, the loader is called once", async () => {
  const page = flaky({ default: "P" }, 1)
  await expect(loadModules([{ ...route("p", "/p"), component: page }], false)).rejects.toThrow(
    "Failed to fetch dynamically imported module",
  )
  expect(page.calls).toBe(1)
  const layout = flaky({ default: "L" }, 1)
  await expect(loadLayout({ layout: "x" }, { x: layout }, false)).rejects.toThrow("Failed to fetch")
  expect(layout.calls).toBe(1)
  const root = flaky({ default: "R" }, 1)
  await expect(loadAppRoot(root, false)).rejects.toThrow("Failed to fetch")
  expect(root.calls).toBe(1)
  const broken = flaky({ default: "P" }, 1, () => new TypeError("x is not a function"))
  await expect(loadModules([{ ...route("p", "/p"), component: broken }])).rejects.toThrow("x is not a function")
  expect(broken.calls).toBe(1)
  const brokenLayout = flaky({ default: "L" }, 1, () => new TypeError("x is not a function"))
  await expect(loadLayout({ layout: "x" }, { x: brokenLayout })).rejects.toThrow("x is not a function")
  expect(brokenLayout.calls).toBe(1)
  const brokenRoot = flaky({ default: "R" }, 1, () => new TypeError("x is not a function"))
  await expect(loadAppRoot(brokenRoot)).rejects.toThrow("x is not a function")
  expect(brokenRoot.calls).toBe(1)
})

type Routes = typeof import("./routes.ts")

async function bundled(define: Record<string, string>): Promise<Routes> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-routes-"))
  try {
    const result = await Bun.build({
      entrypoints: [join(import.meta.dir, "routes.ts")],
      outdir: dir,
      target: "bun",
      define,
    })
    expect(result.success).toBe(true)
    return (await import(join(dir, "routes.js"))) as Routes
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function loadsOf(routes: Routes): Promise<{ pages: number; layouts: number }> {
  const loads = { pages: 0, layouts: 0 }
  const chain = [{ ...route("memo", "/memo"), component: async () => (loads.pages++, { default: "C" }) }]
  const layouts = { default: async () => (loads.layouts++, { default: "L" }) }
  for (let i = 0; i < 3; i++) {
    await routes.loadModules(chain)
    expect(await routes.loadLayout({}, layouts)).toEqual({ name: "default", component: "L" })
  }
  return loads
}

test("a production build, server or client, loads a page and a layout once; dev and tests load on every call", async () => {
  expect(await loadsOf(await bundled({ "import.meta.server": "true", "import.meta.dev": "false" }))).toEqual({
    pages: 1,
    layouts: 1,
  })
  expect(await loadsOf(await bundled({ "import.meta.server": "true", "import.meta.dev": "true" }))).toEqual({
    pages: 3,
    layouts: 3,
  })
  expect(await loadsOf(await bundled({ "import.meta.server": "false", "import.meta.dev": "false" }))).toEqual({
    pages: 1,
    layouts: 1,
  })
  expect(await loadsOf({ loadModules, loadLayout } as Routes)).toEqual({ pages: 3, layouts: 3 })
})

test("a page that failed the default-export check is loaded again by a production server build", async () => {
  const routes = await bundled({ "import.meta.server": "true", "import.meta.dev": "false" })
  let loads = 0
  const chain = [
    { ...route("again", "/again"), component: async () => (loads++ === 0 ? ({} as never) : { default: "C" }) },
  ]
  await expect(routes.loadModules(chain)).rejects.toThrow("has no default export")
  await expect(routes.loadModules(chain)).resolves.toEqual([{ default: "C" }])
  await routes.loadModules(chain)
  expect(loads).toBe(2)
})

test("metaHeads lists each matched page's own meta.head, outermost first, and skips pages without one", async () => {
  const outer: HeadInput = { htmlAttrs: { lang: "tr" }, titleTemplate: (title) => `${title ?? ""} | Site` }
  const inner: HeadInput = { title: "Inner" }
  const page = (name: string, path: string, meta: PageMeta | undefined, children: LazyRoute[] = []): LazyRoute => ({
    name,
    path,
    children,
    component: async () => (meta ? { default: name, meta } : { default: name }),
  })
  const routes = [
    page("a", "/a", { head: outer }, [page("a-b", "/a/b", undefined, [page("a-b-c", "/a/b/c", { head: inner })])]),
  ]
  const url = new URL("http://localhost/a/b/c")
  const match = createRouteTable(routes).match(url.pathname)!
  const resolved = toResolvedRoute(url, match, await loadModules(match.chain))
  expect(metaHeads(resolved)).toEqual([outer, inner])
  expect(resolved.meta.head).toBe(inner)
})

describe("route boundaries", () => {
  const dashChain = () => {
    const dashError = async () => ({ default: "DashError" })
    const routes: LazyRoute[] = [
      {
        ...route("dash", "/dash", [
          { ...route("dash-broken", "/dash/broken"), component: async () => ({ default: "Broken" }), error: dashError },
        ]),
        component: async () => ({ default: "Dash" }),
        error: dashError,
      },
      { ...route("about", "/about"), component: async () => ({ default: "About" }) },
    ]
    return createRouteTable(routes)
  }

  test("every page entry a boundary covers carries it; one no boundary covers has none", async () => {
    const table = dashChain()
    const match = table.match("/dash/broken")!
    const [modules, boundaries] = await Promise.all([loadModules(match.chain), loadBoundaries(match.chain)])
    expect(boundaries).toEqual([{ error: "DashError" }, { error: "DashError" }])
    expect(renderTree(match, modules, { name: "default", component: "L" }, undefined, boundaries).components).toEqual([
      { id: "layout:default", component: "L" },
      { id: "dash", component: "Dash", boundary: { error: "DashError" } },
      { id: "dash-broken", component: "Broken", boundary: { error: "DashError" } },
    ])
    const about = table.match("/about")!
    expect(
      renderTree(about, await loadModules(about.chain), undefined, undefined, await loadBoundaries(about.chain))
        .components,
    ).toEqual([{ id: "about", component: "About" }])
  })

  test("the boundary tree keeps the root, the layout and the pages above the failing route, then the boundary in its place and nothing below", async () => {
    const match = dashChain().match("/dash/broken")!
    const [modules, boundaries] = await Promise.all([loadModules(match.chain), loadBoundaries(match.chain)])
    const clearError = async () => {}
    const error = { status: 500, message: "boom", route: "dash-broken", url: "/dash/broken" }
    expect(
      boundaryTree(match, modules, { name: "default", component: "L" }, "R", boundaries, 1, error, clearError),
    ).toEqual({
      components: [
        { id: "app:root", component: "R" },
        { id: "layout:default", component: "L" },
        { id: "dash", component: "Dash", boundary: { error: "DashError" } },
        { id: "dash-broken:error", caught: "error", component: "DashError", props: { error, clearError } },
      ],
    })
    expect(
      boundaryTree(
        match,
        modules,
        { name: "default", component: "L" },
        undefined,
        boundaries,
        0,
        error,
        clearError,
      ).components.map((entry) => entry.id),
    ).toEqual(["layout:default", "dash:error"])
  })

  test("a catch keeps the outermost failure of a covered route; a redirect, a fatal error and an uncovered route are not caught", () => {
    const match = dashChain().match("/dash/broken")!
    const caught = boundaryCatch(match.chain)
    const inner = createError({ status: 500 })
    const outer = new Error("outer")
    expect(caught.take(1, inner)).toBe(true)
    expect(caught.failure).toEqual({ index: 1, error: inner })
    expect(caught.take(0, outer)).toBe(true)
    expect(caught.take(1, inner)).toBe(true)
    expect(caught.failure).toEqual({ index: 0, error: outer })
    expect(caught.take(1, redirect("/login"))).toBe(false)
    expect(caught.take(1, createError({ status: 500, fatal: true }))).toBe(false)
    const about = boundaryCatch(dashChain().match("/about")!.chain)
    expect(about.take(0, inner)).toBe(false)
    expect(about.take(-1, inner)).toBe(false)
    expect(about.failure).toBeUndefined()
  })

  test("a search schema failure a boundary takes ends the validation with the parents' search; without one it throws", async () => {
    const schema = (key: string): StandardSchemaV1 => ({
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (input: unknown) => {
          const value = (input as Record<string, unknown>)[key]
          return typeof value === "string"
            ? { value: { [key]: value } }
            : { issues: [{ message: `${key} is required`, path: [key] }] }
        },
      },
    })
    const routes: LazyRoute[] = [
      {
        ...route("dash", "/dash", [
          {
            ...route("dash-list", "/dash/list"),
            component: async () => ({ default: "List", search: schema("page") }),
            error: async () => ({ default: "E" }),
          },
        ]),
        component: async () => ({ default: "Dash", search: schema("tab") }),
      },
    ]
    const match = createRouteTable(routes).match("/dash/list")!
    const modules = await loadModules(match.chain)
    const url = new URL("http://localhost/dash/list?tab=a")
    const caught = boundaryCatch(match.chain)
    const resolved = await resolveSearch(toResolvedRoute(url, match, modules), modules, caught)
    expect(resolved.search).toEqual({ tab: "a" })
    expect(caught.failure?.index).toBe(1)
    expect((caught.failure!.error as { status: number }).status).toBe(400)
    await expect(
      resolveSearch(
        toResolvedRoute(new URL("http://localhost/dash/list?page=1"), match, modules),
        modules,
        boundaryCatch(match.chain),
      ),
    ).rejects.toThrow("Invalid search params")
  })

  test("a boundary module without a default export fails, naming the route", async () => {
    const chain: LazyRoute[] = [{ ...route("dash", "/dash"), error: async () => ({}) }]
    await expect(loadBoundaries(chain)).rejects.toThrow(
      diagnostic(
        "HAMUR_E3060",
        'The route boundary of route "dash" (/dash) has no default export; export its component as default',
      ),
    )
  })
})

describe("not-found components", () => {
  const shop = () => {
    const shopNotFound = async () => ({ default: "ShopNotFound" })
    const shopError = async () => ({ default: "ShopError" })
    const rootNotFound = async () => ({ default: "RootNotFound" })
    const routes: LazyRoute[] = [
      {
        ...route("shop", "/shop", [
          {
            ...route("shop-id", "/shop/:id"),
            component: async () => ({ default: "Item" }),
            notFound: shopNotFound,
            error: shopError,
          },
        ]),
        component: async () => ({ default: "Shop" }),
        notFound: rootNotFound,
        outletNotFound: shopNotFound,
      },
      {
        ...route("docs", "/docs", [{ ...route("docs-a", "/docs/a"), component: async () => ({ default: "A" }) }]),
        component: async () => ({ default: "Docs" }),
      },
      { ...route("about", "/about"), component: async () => ({ default: "About" }), error: shopError },
    ]
    return { routes, rootNotFound }
  }

  test("a 404 takes the not-found component, any other status the route boundary, and the entry is <route>:not-found or <route>:error", async () => {
    const { routes } = shop()
    const match = createRouteTable(routes).match("/shop/7")!
    const [modules, boundaries] = await Promise.all([loadModules(match.chain), loadBoundaries(match.chain)])
    expect(boundaries).toEqual([{ notFound: "RootNotFound" }, { error: "ShopError", notFound: "ShopNotFound" }])
    const clearError = async () => {}
    const missing = { status: 404, message: "Not Found", route: "shop-id", url: "/shop/7" }
    expect(
      boundaryTree(match, modules, undefined, undefined, boundaries, 1, missing, clearError).components.at(-1),
    ).toEqual({
      id: "shop-id:not-found",
      caught: "not-found",
      component: "ShopNotFound",
      props: { error: missing, clearError },
    })
    const broken = { status: 500, message: "boom", route: "shop-id", url: "/shop/7" }
    expect(
      boundaryTree(match, modules, undefined, undefined, boundaries, 1, broken, clearError).components.at(-1),
    ).toEqual({ id: "shop-id:error", caught: "error", component: "ShopError", props: { error: broken, clearError } })
    expect(failureId(match.chain, 1, 404)).toBe("shop-id:not-found")
    expect(failureId(match.chain, 1, 500)).toBe("shop-id:error")
    expect(failureId(match.chain, 0, 500)).toBe("shop:not-found")
  })

  test("boundaryKind: a not-found component catches only 404s, so a 500 under it alone reaches the app error page", () => {
    expect(boundaryKind({ notFound: "N" }, createError({ status: 404 }))).toBe("not-found")
    expect(boundaryKind({ notFound: "N" }, createError({ status: 500 }))).toBeUndefined()
    expect(boundaryKind({ notFound: "N", error: "E" }, createError({ status: 403 }))).toBe("error")
    expect(boundaryKind({ notFound: "N", error: "E" }, createError({ status: 404, fatal: true }))).toBeUndefined()
    expect(boundaryKind({ notFound: "N" }, redirect("/a"))).toBeUndefined()
    const { routes } = shop()
    const chain = createRouteTable(routes).match("/shop/7")!.chain
    const caught = boundaryCatch(chain)
    expect(caught.take(0, createError({ status: 500 }))).toBe(false)
    expect(caught.take(0, createError({ status: 404 }))).toBe(true)
    expect(caught.failure?.index).toBe(0)
  })

  test('"root" answers a URL no page matches with app/pages/_not-found; "fuzzy" with the deepest parent whose path is a prefix', async () => {
    const { routes, rootNotFound } = shop()
    const root = createNotFoundTable(routes, "/", rootNotFound, "root").match("/shop/7/x")!
    expect(root.match).toEqual({ chain: [], params: {}, path: "/shop/7/x" })
    expect(root.component).toBe(rootNotFound)
    const fuzzy = createNotFoundTable(routes, "/", rootNotFound, "fuzzy")
    const inShop = fuzzy.match("/shop/7/x")!
    expect(inShop.match.chain.map((entry) => entry.name)).toEqual(["shop"])
    expect(inShop.match.params).toEqual({})
    expect(await loadNotFound(inShop)).toBe("ShopNotFound")
    expect(fuzzy.match("/docs/missing")!.match.chain).toEqual([])
    expect(createNotFoundTable(routes, "/", undefined, "fuzzy").match("/docs/missing")).toBeUndefined()
    expect(createNotFoundTable(routes, "/app/", rootNotFound).match("/elsewhere")).toBeUndefined()
  })

  test("both tables match a path with an optional param before other segments with the segment and without it", () => {
    const about = { ...route("lang-shop", "/:lang?/shop", [route("lang-shop-id", "/:lang?/shop/:id")]) }
    const routes: LazyRoute[] = [{ ...about, outletNotFound: async () => ({ default: "ShopNotFound" }) }]
    const table = createRouteTable(routes)
    expect(table.match("/shop")).toMatchObject({ params: {}, chain: [{ name: "lang-shop" }] })
    expect(table.match("/tr/shop/7")).toMatchObject({
      params: { lang: "tr", id: "7" },
      chain: [{}, { name: "lang-shop-id" }],
    })
    const fuzzy = createNotFoundTable(routes, "/", undefined, "fuzzy")
    expect(fuzzy.match("/shop/7/x")!.match).toMatchObject({ params: {}, chain: [{ name: "lang-shop" }] })
    expect(fuzzy.match("/tr/shop/7/x")!.match.params).toEqual({ lang: "tr" })
    expect(fuzzy.match("/tr/x")).toBeUndefined()
  })

  test("the not-found tree renders the parent chain with the component in its Outlet, or the root one below the layout", async () => {
    const { routes, rootNotFound } = shop()
    const clearError = async () => {}
    const error = { status: 404, message: "Not Found", url: "/shop/7" }
    const inShop = createNotFoundTable(routes, "/", rootNotFound, "fuzzy").match("/shop/7/x")!
    const [modules, boundaries] = await Promise.all([
      loadModules(inShop.match.chain),
      loadBoundaries(inShop.match.chain),
    ])
    expect(
      notFoundTree(
        inShop.match,
        modules,
        { name: "default", component: "L" },
        "R",
        boundaries,
        "ShopNotFound",
        error,
        clearError,
      ).components,
    ).toEqual([
      { id: "app:root", component: "R" },
      { id: "layout:default", component: "L" },
      { id: "shop", component: "Shop", boundary: { notFound: "RootNotFound" } },
      { id: "shop:outlet-not-found", caught: "not-found", component: "ShopNotFound", props: { error, clearError } },
    ])
    const root = createNotFoundTable(routes, "/", rootNotFound).match("/nope")!
    expect(
      notFoundTree(
        root.match,
        [],
        { name: "default", component: "L" },
        undefined,
        [],
        "RootNotFound",
        error,
        clearError,
      ).components,
    ).toEqual([
      { id: "layout:default", component: "L" },
      { id: ":not-found", caught: "not-found", component: "RootNotFound", props: { error, clearError } },
    ])
    expect(failureId([], 0, 404)).toBe(":not-found")
    expect(failureId(inShop.match.chain, 1, 404)).toBe("shop:outlet-not-found")
  })

  test("the outlet entry of a URL no page matches and the parent's own 404 in its place have distinct ids", () => {
    const { routes, rootNotFound } = shop()
    const chain = createNotFoundTable(routes, "/", rootNotFound, "fuzzy").match("/shop/7/x")!.match.chain
    expect(failureId(chain, 0, 404)).toBe("shop:not-found")
    expect(failureId(chain, chain.length, 404)).toBe("shop:outlet-not-found")
    expect(outletNotFoundId([])).toBe(":not-found")
  })

  test("a not-found module without a default export fails, naming the route", async () => {
    await expect(loadBoundaries([{ ...route("shop", "/shop"), notFound: async () => ({}) }])).rejects.toThrow(
      diagnostic(
        "HAMUR_E3060",
        'The not-found component of route "shop" (/shop) has no default export; export its component as default',
      ),
    )
  })
})

describe("folder configs", () => {
  const withConfig = (
    name: string,
    path: string,
    meta: PageMeta | undefined,
    folderConfig: PageMeta[],
    children: LazyRoute[] = [],
  ): LazyRoute => ({
    name,
    path,
    children,
    component: async () => (meta ? { default: name, meta } : { default: name }),
    ...(folderConfig.length ? { folderConfig: folderConfig.map((config) => async () => ({ meta: config })) } : {}),
  })

  test("route.meta merges the parent's folder configs, the parent's meta, the child's folder configs, then the child's meta; a page's key wins", async () => {
    const routes = [
      withConfig(
        "a",
        "/a",
        { section: "a" },
        [{ layout: "outer", section: "outer", extra: 1 }],
        [withConfig("a-b", "/a/b", { layout: "own" }, [{ layout: "inner", other: 2 }])],
      ),
    ]
    const url = new URL("http://localhost/a/b")
    const match = createRouteTable(routes).match(url.pathname)!
    const modules = await loadModules(match.chain)
    const route = toResolvedRoute(url, match, modules)
    expect(route.meta).toEqual({ layout: "own", section: "a", extra: 1, other: 2 })
    expect(route.matched[1]!.meta).toEqual({ layout: "own", other: 2 })
    expect(route.matched[0]!.meta).toEqual({ layout: "outer", section: "a", extra: 1 })
  })

  test("a folder config's head reaches metaHeads through route.matched", async () => {
    const routes = [withConfig("x", "/x", { layout: false }, [{ head: { title: "From folder" } }])]
    const url = new URL("http://localhost/x")
    const match = createRouteTable(routes).match(url.pathname)!
    expect(metaHeads(toResolvedRoute(url, match, await loadModules(match.chain)))).toEqual([{ title: "From folder" }])
  })

  test("a page without meta takes the folder config's", async () => {
    const routes = [withConfig("x", "/x", undefined, [{ layout: "admin" }])]
    const url = new URL("http://localhost/x")
    const match = createRouteTable(routes).match(url.pathname)!
    expect(toResolvedRoute(url, match, await loadModules(match.chain)).meta).toEqual({ layout: "admin" })
  })
})

describe("meta.params and meta.validate", () => {
  const integer: StandardSchemaV1<unknown, number> = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (input: unknown) =>
        /^\d+$/.test(String(input))
          ? { value: Number(input) }
          : { issues: [{ message: "not an integer", path: ["x"] }] },
    },
  }
  const page = (
    name: string,
    path: string,
    meta: Record<string, unknown> | undefined,
    children: LazyRoute[] = [],
    folderConfig: Array<Record<string, unknown>> = [],
  ): LazyRoute => ({
    ...route(name, path, children),
    component: async () => ({ default: name, ...(meta ? { meta: meta as PageMeta } : {}) }),
    ...(folderConfig.length
      ? { folderConfig: folderConfig.map((config) => async () => ({ meta: config as PageMeta })) }
      : {}),
  })
  const run = async (routes: LazyRoute[], path: string, caught = false) => {
    const url = new URL(`http://localhost${path}`)
    const match = createRouteTable(routes).match(url.pathname)!
    const modules = await loadModules(match.chain)
    const bound = caught ? boundaryCatch(match.chain) : undefined
    return {
      result: await resolveParams(toResolvedRoute(url, match, modules), modules, bound),
      bound,
      match,
      modules,
      url,
    }
  }

  test("a schema's output replaces the param, in resolveSearch's route too", async () => {
    const routes = [page("u", "/u/:id", { params: { id: integer } })]
    expect((await run(routes, "/u/12")).result.route.params as unknown).toEqual({ id: 12 })
    const { match, modules, url } = await run(routes, "/u/12")
    expect((await resolveSearch(toResolvedRoute(url, match, modules), modules)).params as unknown).toEqual({ id: 12 })
  })

  test("an issue is the 404 Page Not Found: <path>, without issues outside dev", async () => {
    const routes = [page("u", "/u/:id", { params: { id: integer } })]
    const error = await run(routes, "/u/abc").catch((raised) => raised)
    expect(isHamurError(error, 404)).toBe(true)
    expect(error.message).toBe("Page Not Found: /u/abc")
    expect(error.data).toBeUndefined()
  })

  test("validate false is a 404 with the status text Page Not Found; true continues", async () => {
    const routes = [page("u", "/u/:id", { validate: (r: { params: { id: string } }) => /^\d+$/.test(r.params.id) })]
    expect((await run(routes, "/u/1")).result.failed).toBe(false)
    const error = await run(routes, "/u/x").catch((raised) => raised)
    expect(error.status).toBe(404)
    expect(error.statusText).toBe("Page Not Found")
  })

  test("a returned or thrown error is thrown, and a promise is awaited", async () => {
    const gone = createError({ status: 410, message: "Gone" })
    expect(await run([page("a", "/a", { validate: async () => gone })], "/a").catch((raised) => raised)).toBe(gone)
    expect(
      await run(
        [
          page("a", "/a", {
            validate: () => {
              throw gone
            },
          }),
        ],
        "/a",
      ).catch((raised) => raised),
    ).toBe(gone)
    expect((await run([page("a", "/a", { validate: async () => true })], "/a")).result.failed).toBe(false)
  })

  test("validate sees the outputs of params", async () => {
    let seen: unknown
    const routes = [
      page("u", "/u/:id", {
        params: { id: integer },
        validate: (r: { params: { id: unknown } }) => ((seen = r.params.id), true),
      }),
    ]
    await run(routes, "/u/7")
    expect(seen).toBe(7)
  })

  test("a parent's refusal comes before its child's validate runs", async () => {
    const order: string[] = []
    const routes = [
      page("p", "/p", { validate: () => (order.push("p"), false) }, [
        page("p-c", "/p/c", { validate: () => (order.push("c"), true) }),
      ]),
    ]
    await run(routes, "/p/c").catch(() => undefined)
    expect(order).toEqual(["p"])
  })

  test("a boundary takes the refusal of its route and the chain is not asked further", async () => {
    const child = { ...page("p-c", "/p/c", { validate: () => false }), error: async () => ({ default: "E" }) }
    const routes = [page("p", "/p", { params: {} }, [child])]
    const { result, bound } = await run(routes, "/p/c", true)
    expect(result.failed).toBe(true)
    expect(bound!.failure?.index).toBe(1)
    expect((bound!.failure!.error as { status: number }).status).toBe(404)
  })

  test("a folder config's validate and params cover its pages", async () => {
    const routes = [page("u", "/u/:id", undefined, [], [{ params: { id: integer } }])]
    expect((await run(routes, "/u/3")).result.route.params as unknown).toEqual({ id: 3 })
    expect((await run(routes, "/u/z").catch((raised) => raised)).status).toBe(404)
  })

  test("a value that is not a Standard Schema, or a validate that returns another type, fails with a TypeError", async () => {
    const bad = await run([page("u", "/u/:id", { params: { id: {} } })], "/u/1").catch((raised) => raised)
    expect(bad.code).toBe("HAMUR_E3061")
    expect(bad.message).toContain(
      "has meta.params.id, which is not a Standard Schema: ~standard.validate must be a function",
    )
    const text = await run([page("v", "/v", { validate: () => "yes" })], "/v").catch((raised) => raised)
    expect(text.code).toBe("HAMUR_E3063")
    expect(text.message).toContain("must be a function that returns a boolean or a HamurError (got string)")
  })

  test("a page with neither key is untouched", async () => {
    const { result } = await run([page("a", "/a", { layout: false })], "/a")
    expect(result.failed).toBe(false)
  })
})

describe("meta.alias, meta.props and the literal check", () => {
  const page =
    (meta?: Record<string, unknown>): LazyRoute["component"] =>
    async () => ({ default: "P", ...(meta ? { meta: meta as never } : {}) })

  test("an alias matches the same chain under the same name, with the route's params", () => {
    const table = createRouteTable([
      { ...route("user", "/users/:id"), aliases: ["/u/:id", "/people/:id"], component: page() },
      route("other", "/other"),
    ])
    for (const path of ["/users/7", "/u/7", "/people/7"]) {
      const match = table.match(path)!
      expect(match.chain.map((entry) => entry.name)).toEqual(["user"])
      expect(match.params).toEqual({ id: "7" })
    }
    expect(table.match("/x/7")).toBeUndefined()
  })

  test("meta.props: true gives the page entry the route's params as props, other pages none", async () => {
    const routes = [
      {
        ...route("shop", "/shop/:cat", [{ ...route("shop-id", "/shop/:cat/:id"), component: page({ props: true }) }]),
        component: page(),
      },
    ]
    const url = new URL("http://localhost/shop/a/7")
    const match = createRouteTable(routes).match(url.pathname)!
    const modules = await loadModules(match.chain)
    const tree = renderTree(match, modules, undefined, undefined, [], [], toResolvedRoute(url, match, modules))
    expect(tree.components[0]).not.toHaveProperty("props")
    expect(tree.components[1]!.props).toEqual({ cat: "a", id: "7" })
    expect(
      renderTree(match, [modules[0]!, { ...modules[1]!, meta: { props: false } }]).components[1],
    ).not.toHaveProperty("props")
  })

  test("a module whose path, alias or redirect differs from what the build read fails, naming the page and the key", async () => {
    const at = (meta: Record<string, unknown> | undefined, read: NonNullable<LazyRoute["read"]>): LazyRoute => ({
      ...route("p", "/p"),
      file: "/x/app/pages/p.tsx",
      read,
      component: page(meta),
    })
    await expect(loadModules([at({ path: "/p/:id" }, {})])).rejects.toThrow(
      'meta.path of app/pages/p.tsx is "/p/:id" at run time but the build read none; write it as a literal in export const meta = { … }',
    )
    await expect(loadModules([at({ path: "/q" }, { path: "/x" })])).rejects.toThrow(
      'meta.path of app/pages/p.tsx is "/q" at run time but the build read "/x"',
    )
    await expect(loadModules([at(undefined, { alias: ["/a"] })])).rejects.toThrow(
      'meta.alias of app/pages/p.tsx is unset at run time but the build read ["/a"]',
    )
    await expect(loadModules([at({ redirect: "/y" }, { redirect: { to: "/x", status: 307 } })])).rejects.toThrow(
      "meta.redirect of app/pages/p.tsx is",
    )
    await expect(loadModules([at({ path: "/q" }, {})]).catch((error: unknown) => error)).resolves.toMatchObject({
      status: 500,
    })
  })

  test("a module whose rules differ from what the build read fails", async () => {
    const at = (meta: Record<string, unknown> | undefined, read: NonNullable<LazyRoute["read"]>): LazyRoute => ({
      ...route("p", "/p"),
      file: "/x/app/pages/p.tsx",
      read,
      component: page(meta),
    })
    await expect(loadModules([at({ rules: { swr: 60 } }, {})])).rejects.toThrow(
      'meta.rules of app/pages/p.tsx is {"swr":60} at run time but the build read none',
    )
    await expect(loadModules([at({ rules: { swr: 60 } }, { rules: { swr: 60 } })])).resolves.toHaveLength(1)
  })

  test("the same values in the forms the page may write them pass; a route without read is not checked", async () => {
    const read = { path: "/p/:id", alias: ["/a"], redirect: { to: "/x", status: 307 } }
    const file = { ...route("p", "/p/:id"), file: "/x/app/pages/p.tsx", read }
    await expect(
      loadModules([{ ...file, component: page({ path: "/p/:id", alias: "/a", redirect: "/x" }) }]),
    ).resolves.toHaveLength(1)
    await expect(
      loadModules([{ ...file, component: page({ path: "/p/:id", alias: ["/a"], redirect: { to: "/x" } }) }]),
    ).resolves.toHaveLength(1)
    await expect(loadModules([{ ...route("p", "/p"), component: page({ path: "/z" }) }])).resolves.toHaveLength(1)
  })
})

test("the tables match the rule's appLayout for the path below the base; meta.layout wins over appLayout", async () => {
  const rules = appRules({
    "/admin/**": { appLayout: "wide" },
    "/admin/plain": { appLayout: false },
  })
  const appRule = (path: string) => matchAppRule(rules, path, true)
  const page = (name: string, path: string, meta?: PageMeta): LazyRoute => ({
    name,
    path,
    children: [],
    component: async () => (meta ? { default: name, meta } : { default: name }),
  })
  const routes = [
    page("admin-x", "/admin/x"),
    page("admin-own", "/admin/own", { layout: "admin" }),
    page("admin-bare", "/admin/bare", { layout: false }),
    page("admin-plain", "/admin/plain"),
    page("home", "/"),
  ]
  const table = createRouteTable(routes, "/app/", appRule)
  const resolved = async (path: string) => {
    const url = new URL(`http://localhost${path}`)
    const match = table.match(url.pathname)!
    return { match, route: toResolvedRoute(url, match, await loadModules(match.chain)) }
  }
  const x = await resolved("/app/admin/x")
  expect(x.match.rule).toEqual({ appLayout: "wide" })
  expect(x.route.meta.layout).toBe("wide")
  expect((await resolved("/app/admin/own")).route.meta.layout).toBe("admin")
  expect((await resolved("/app/admin/bare")).route.meta.layout).toBe(false)
  expect((await resolved("/app/admin/plain")).route.meta.layout).toBe(false)
  const home = await resolved("/app/")
  expect(home.match.rule).toEqual({})
  expect(home.route.meta.layout).toBeUndefined()
  expect(createRouteTable(routes, "/app/").match("/app/admin/x")?.rule).toBeUndefined()
  const fuzzy = createNotFoundTable(
    [
      {
        ...page("admin", "/admin"),
        children: [page("admin-x", "/admin/x")],
        outletNotFound: async () => ({ default: "N" }),
      },
    ],
    "/",
    undefined,
    "fuzzy",
    appRule,
  )
  expect(fuzzy.match("/admin/nope")?.match.rule).toEqual({ appLayout: "wide" })
})

test("for /admin//help, //admin/help and /admin/help// the server's and the client's tables give the rule of the page the router serves", () => {
  const config = { "/admin/**": { appLayout: "admin" }, "/admin/help": { appLayout: "help" } }
  const server = appRules(config)
  const client = JSON.parse(JSON.stringify(appRules(config))) as typeof server
  const routes = [route("admin-help", "/admin/help"), route("admin-path", "/admin/**:path"), route("slug", "/**:slug")]
  for (const rules of [server, client]) {
    const table = createRouteTable(routes, "/", (path) => matchAppRule(rules, path, true))
    expect(table.match("/admin/help")).toMatchObject({
      chain: [{ name: "admin-help" }],
      rule: { appLayout: "help" },
    })
    expect(table.match("/admin//help")).toMatchObject({
      chain: [{ name: "admin-path" }],
      params: { path: ["", "help"] },
      rule: { appLayout: "admin" },
    })
    expect(table.match("/admin/help//")).toMatchObject({
      chain: [{ name: "admin-path" }],
      rule: { appLayout: "admin" },
    })
    const root = table.match("//admin/help")
    expect(root?.chain.map((entry) => entry.name)).toEqual(["slug"])
    expect(root?.rule).toEqual({})
  }
})

describe("the readParams of a record", () => {
  const added = (record: LazyRoute, readParams: Record<string, string>): LazyRoute => ({ ...record, readParams })
  const shownBy = (match?: TableMatch) => match && [match.params, match.added]

  test("stand beside the params of every URL of the record and of its children", () => {
    const table = createRouteTable([
      added(route("team", "/fr/team", [route("team-id", "/fr/team/:id")]), { locale: "fr", area: "a" }),
      added(route("shop", "/fr/shop", [added(route("shop-id", "/fr/shop/:id"), { locale: "de" })]), { locale: "fr" }),
      route("about", "/about"),
    ])
    expect(shownBy(table.match("/fr/team"))).toEqual([{}, { locale: "fr", area: "a" }])
    expect(shownBy(table.match("/fr/team/7"))).toEqual([{ id: "7" }, { locale: "fr", area: "a" }])
    expect(shownBy(table.match("/fr/shop/7"))).toEqual([{ id: "7" }, { locale: "de" }])
    expect(table.match("/about")).not.toHaveProperty("added")
  })

  test("lie under a param of the path with the same name, also when the URL leaves it out", () => {
    const table = createRouteTable([
      added(route("guide", "/fr/guide/:locale"), { locale: "fr" }),
      added(route("docs", "/fr/docs/:locale?"), { locale: "fr" }),
      added({ ...route("user", "/fr/users/:id"), aliases: ["/fr/u/:id"] }, { locale: "fr", id: "none" }),
    ])
    expect(shownBy(table.match("/fr/guide/ar"))).toEqual([{ locale: "ar" }, undefined])
    expect(shownBy(table.match("/fr/docs/ar"))).toEqual([{ locale: "ar" }, undefined])
    expect(shownBy(table.match("/fr/docs"))).toEqual([{}, undefined])
    for (const path of ["/fr/users/7", "/fr/u/7"])
      expect(shownBy(table.match(path))).toEqual([{ id: "7" }, { locale: "fr" }])
  })

  test("reach the page below its not-found component", () => {
    const team = {
      ...route("team", "/fr/team/:id", [route("team-a", "/fr/team/:id/a")]),
      outletNotFound: async () => ({}),
    }
    const table = createNotFoundTable([added(team, { locale: "fr" })], "/", undefined, "fuzzy")
    expect(shownBy(table.match("/fr/team/7/none")!.match)).toEqual([{ id: "7" }, { locale: "fr" }])
  })

  test("reach a slot page from the page it stands in, one record in the slot of two pages from each", () => {
    const side: LazySlot = {
      routes: [route("team@side", "/team/:id"), added(route("team@side-b", "/b"), { area: "b" })],
    }
    const shown = (locale: string) =>
      createRouteTable([
        added(
          { ...route("team", "/team/:id", [added(route("team-a", "/team/:id/a"), { area: "a" })]), slots: { side } },
          { locale },
        ),
        added({ ...route("b", "/b"), slots: { side } }, { locale }),
      ])
    for (const locale of ["en", "fr"]) {
      expect(shownBy(shown(locale).match("/team/7")!.slots![0]!.match)).toEqual([{ id: "7" }, { locale }])
      expect(shownBy(shown(locale).match("/b")!.slots![0]!.match)).toEqual([{}, { locale, area: "b" }])
    }
    const guide: LazySlot = { routes: [route("guide@side", "/guide/:locale")] }
    const own = createRouteTable([
      added({ ...route("guide", "/guide/:locale"), slots: { side: guide } }, { locale: "fr" }),
    ])
    expect(shownBy(own.match("/guide/ar")!.slots![0]!.match)).toEqual([{ locale: "ar" }, undefined])
  })

  test("reach an intercepting page from the page at the URL, over those of the page on screen", () => {
    const modal: LazySlot = { routes: [], intercepts: [route("feed@modal-photo", "/photo/:id")] }
    const feed = added({ ...route("feed", "/fr/feed"), slots: { modal } }, { locale: "fr", area: "a" })
    const photo = added(route("photo", "/photo/:id"), { locale: "en" })
    expect(shownBy(matchIntercept([feed], "/photo/1", [photo])!.match)).toEqual([
      { id: "1" },
      { locale: "en", area: "a" },
    ])
  })

  test("are in neither route.params, the props of meta.props: true nor what a load of a slot gets", async () => {
    const shop = {
      ...route("shop", "/fr/shop/:id"),
      component: async () => ({ default: "P", meta: { props: true } as never }),
      slots: { side: { routes: [route("shop@side", "/fr/shop/:id")] } },
    }
    const url = new URL("/fr/shop/7", "http://localhost")
    const match = createRouteTable([added(shop, { locale: "fr" })]).match(url.pathname)!
    const modules = await loadModules(match.chain)
    const resolved = toResolvedRoute(url, match, modules)
    expect(resolved.params).toEqual({ id: "7" })
    expect(resolved.matched).toEqual([expect.objectContaining({ name: "shop", path: "/fr/shop/:id" })])
    expect(renderTree(match, modules, undefined, undefined, [], [], resolved).components[0]!.props).toEqual({ id: "7" })
    const slot = match.slots![0]!.match!
    slot.chain[0]!.component = async () => ({ default: "S" })
    expect((await slotInput(url, slot)).params).toEqual({ id: "7" })
  })

  test("are what a read takes its input from, below the params after the schemas of the page", () => {
    const search = { page: "2" }
    expect(readPlace({}, { params: { id: "7" }, search })).toEqual({ params: { id: "7" }, search })
    expect(readPlace({ added: { locale: "fr", id: "none" } }, { params: { id: "7" }, search })).toEqual({
      params: { id: "7", locale: "fr" },
      search,
    })
  })
})
