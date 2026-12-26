import { expect, test } from "bun:test"
import type { Manifest } from "../../build/context.ts"
import type { LazyRoute } from "../../app/routes.ts"
import { chunkClosure } from "../chunk-closure.ts"
import {
  chunkTable,
  clientDocumentComponents,
  documentComponentAssets,
  foreignIslandAssets,
  islandAssets,
  islandModules,
  islandPayloadKeys,
  islandPluginJs,
  islandPluginsOf,
  routeAssets,
  routeChunkTable,
  routeRoots,
  tableIslandKeys,
  waitingOf,
  type IslandPageRender,
} from "./assets.ts"

const route = (name: string): LazyRoute => ({
  name,
  path: `/${name}`,
  children: [],
  component: async () => ({ default: name }) as never,
})

const files = (name: string) => ({ js: [`/_hamur/${name}.js`], css: [] })

/** A build whose files import `shared` statically, which the import map names; `#shop-chunk/` is the chunk prefix. */
const manifest: Manifest = {
  publicPath: "/_hamur/",
  entry: "/_hamur/entry.js",
  css: [],
  app: files("app"),
  plugins: files("plugin"),
  routes: { docs: files("docs"), "docs-page": files("page"), side: files("side") },
  layouts: { guide: files("layout") },
  chunks: {
    urls: [
      "/_hamur/app.js",
      "/_hamur/docs.js",
      "/_hamur/layout.js",
      "/_hamur/page.js",
      "/_hamur/plugin.js",
      "/_hamur/shared.js",
      "/_hamur/side.js",
    ],
    keys: ["", "docs0001", "layout01", "page0001", "plugin01", "shared01", "side0001"],
    imports: [[5], [5], [5], [5], [], [], []],
  },
  importMap: {
    "#shop-chunk/entry": "/_hamur/entry.js",
    "#shop-chunk/graph": "/_hamur/graph.json",
    "#shop-chunk/shared01": "/_hamur/shared.js",
  },
  islands: {
    runtime: "/_hamur/islands.js",
    js: [],
    chunks: {
      "islands/vue/Card": files("card"),
      "island-libraries/vue": files("vue"),
      "island-directives/visible": files("visible"),
      "islands-runtime": files("islands-runtime"),
      "islands-start": files("islands-start"),
      "island-app": files("island-app"),
      swap: files("swap"),
      "chunk-graph": files("chunk-graph"),
      "island-waiting": files("island-waiting"),
    },
    appLibraries: ["vue"],
  },
}

test("a route chain with a layout and a slot: each root file with a key, and none the import map names", () => {
  const chain = [route("docs"), route("docs-page")]
  const { roots } = routeRoots(manifest, chain, "guide", false, ["side"])
  expect(chunkTable(manifest, roots, [], "shop")).toEqual({
    "#shop-chunk/plugin01": "/_hamur/plugin.js",
    "#shop-chunk/layout01": "/_hamur/layout.js",
    "#shop-chunk/docs0001": "/_hamur/docs.js",
    "#shop-chunk/page0001": "/_hamur/page.js",
    "#shop-chunk/side0001": "/_hamur/side.js",
  })
  const assets = routeAssets(manifest, chain, "guide", false, ["side"])
  expect(assets.js).toEqual(chunkClosure(manifest, roots))
  expect(assets.js).not.toContain("/_hamur/graph.json")
  expect(assets.js.filter((url) => url === "/_hamur/shared.js")).toHaveLength(1)
})

test("a route's chunk table is the table of its roots, for each chain, layout, not-found outlet and slots apart", () => {
  const chain = [route("docs"), route("docs-page")]
  const cases: Array<[LazyRoute[], string | undefined, boolean, string[]]> = [
    [chain, "guide", false, ["side"]],
    [chain, undefined, false, ["side"]],
    [chain, "guide", false, []],
    [chain.slice(0, 1), "guide", false, ["side"]],
    [chain.slice(0, 1), "guide", true, []],
    [[], undefined, true, []],
  ]
  for (const [routes, layout, lost, slots] of cases) {
    const table = routeChunkTable(manifest, routes, layout, lost, slots, "shop")
    expect(table).toEqual(chunkTable(manifest, routeRoots(manifest, routes, layout, lost, slots).roots, [], "shop"))
    const again = routeChunkTable(manifest, [...routes], layout, lost, [...slots], "shop")
    if (slots.length) expect(again).not.toBe(table)
    else expect(again).toBe(table)
  }
  expect(routeChunkTable(manifest, chain, "guide", false, ["side"], "blog")).toEqual(
    chunkTable(manifest, routeRoots(manifest, chain, "guide", false, ["side"]).roots, [], "blog"),
  )
})

test("a fully hydrated page with a lazy foreign island names the island, its library, its directive, islands-runtime, the islands' app and swap", () => {
  const { roots } = routeRoots(manifest, [route("docs")])
  const islands = ["islands/vue/Card", "island-libraries/vue", "island-directives/visible"]
  expect(chunkTable(manifest, roots, tableIslandKeys(islands, true), "shop")).toEqual({
    "#shop-chunk/plugin01": "/_hamur/plugin.js",
    "#shop-chunk/docs0001": "/_hamur/docs.js",
    "#shop-chunk/islands/vue/Card": "/_hamur/card.js",
    "#shop-chunk/island-libraries/vue": "/_hamur/vue.js",
    "#shop-chunk/island-directives/visible": "/_hamur/visible.js",
    "#shop-chunk/islands-runtime": "/_hamur/islands-runtime.js",
    "#shop-chunk/island-app": "/_hamur/island-app.js",
    "#shop-chunk/swap": "/_hamur/swap.js",
  })
})

test("a fully hydrated page preloads its foreign islands, and its script is islands-start only when its entry waits for an event", () => {
  const keys = ["islands/vue/Card", "island-libraries/vue", "island-directives/visible"]
  const assets = (waits?: boolean) => foreignIslandAssets(manifest, manifest.islands!, keys, keys.slice(0, 2), waits)
  expect(assets().entry).toBe("")
  expect([...assets().js].sort()).toEqual(["/_hamur/islands-runtime.js", "/_hamur/visible.js"])
  expect(assets(true).entry).toBe("/_hamur/islands-start.js")
  expect([...assets(true).js].sort()).toEqual([
    "/_hamur/islands-runtime.js",
    "/_hamur/islands-start.js",
    "/_hamur/visible.js",
  ])
})

test("an island page names its islands, the chunk graph module, the islands' app and swap, and no route file", () => {
  expect(
    chunkTable(manifest, [], tableIslandKeys(["islands/vue/Card", "island-libraries/vue"], false), "shop"),
  ).toEqual({
    "#shop-chunk/islands/vue/Card": "/_hamur/card.js",
    "#shop-chunk/island-libraries/vue": "/_hamur/vue.js",
    "#shop-chunk/chunk-graph": "/_hamur/chunk-graph.js",
    "#shop-chunk/island-app": "/_hamur/island-app.js",
    "#shop-chunk/swap": "/_hamur/swap.js",
  })
})

test("an island page names the chunks of the island plugins it lists, and none of a plugin it does not list", () => {
  const islands = {
    ...manifest.islands!,
    plugins: [
      { file: "app/plugins/count.ts", payload: [], js: ["/_hamur/plugin.js"] },
      { file: "app/plugins/side.ts", payload: [], js: ["/_hamur/side.js"], keys: [] },
    ],
  }
  const table = chunkTable(
    { ...manifest, islands },
    islandPluginJs(islands, ["app/plugins/count.ts"]),
    tableIslandKeys(["islands/vue/Card"], false),
    "shop",
  )
  expect(table!["#shop-chunk/plugin01"]).toBe("/_hamur/plugin.js")
  expect(table!["#shop-chunk/side0001"]).toBeUndefined()
  expect(table!["#shop-chunk/islands/vue/Card"]).toBe("/_hamur/card.js")
})

test("the components a page's documents took bring their chunks and stylesheets, a chunk the client does not hold its stylesheet alone", () => {
  const build: Manifest = {
    ...manifest,
    documentComponents: {
      alert: { js: ["/_hamur/side.js"], css: ["/_hamur/alert.css"] },
      secret: { js: [], css: ["/_hamur/secret.css"] },
    },
  }
  const names = ["alert", "gone", "secret"]
  const components = documentComponentAssets(build, names, true)
  expect(components).toEqual({ js: ["/_hamur/side.js"], css: ["/_hamur/alert.css", "/_hamur/secret.css"] })
  expect(documentComponentAssets(build, names, false).js).toEqual([])
  expect(clientDocumentComponents(build, names)).toEqual(["alert"])
  expect(clientDocumentComponents({ ...manifest, documentComponents: {} }, names)).toEqual([])
  expect(clientDocumentComponents(manifest, names)).toEqual(names)
  expect(documentComponentAssets(build, ["constructor"], true)).toEqual({ js: [], css: [] })
  expect(clientDocumentComponents(build, ["constructor"])).toEqual([])
  const assets = routeAssets(build, [route("docs")], undefined, false, [], components)
  expect(assets.js).toContain("/_hamur/side.js")
  expect(assets.componentCss).toEqual(components.css)
  expect(routeAssets(build, [route("docs")]).js).not.toContain("/_hamur/side.js")
})

test("a build without chunk keys or islands writes no table", () => {
  const bare: Manifest = { entry: manifest.entry, css: [], routes: manifest.routes }
  expect(chunkTable(bare, ["/_hamur/docs.js"], tableIslandKeys(["islands/vue/Card"], true), "shop")).toBeUndefined()
})

const pluginIslands: NonNullable<Manifest["islands"]> = {
  runtime: "/_hamur/islands.js",
  js: [],
  chunks: {
    "islands/Counter": { js: ["/_hamur/counter.js"], css: [] },
    "islands/Greeting": { js: ["/_hamur/greeting.js"], css: [] },
    "island-libraries/react": { js: ["/_hamur/react.js"], css: [] },
    "island-libraries/html": { js: ["/_hamur/html.js"], css: [] },
    "island-app": { js: ["/_hamur/island-app.js"], css: [] },
    "island-plugins": { js: ["/_hamur/island-plugins.js"], css: [] },
  },
  appLibraries: ["react"],
  plugins: [
    { file: "app/plugins/count.ts", payload: [], js: ["/_hamur/count.js"] },
    {
      file: "@hamur/i18n/src/runtime/plugin.ts",
      payload: ["i18n", "i18nCatalog"],
      js: ["/_hamur/i18n.js"],
      keys: ["islands/Greeting"],
      links: true,
    },
    { file: "@hamur/seo/src/runtime/schema-plugin.ts", payload: [], js: ["/_hamur/seo.js"], keys: ["islands/Schema"] },
    { file: "@hamur/content/src/runtime/page-plugin.ts", payload: [], js: ["/_hamur/content.js"], keys: [] },
  ],
}

const pluginManifest = {
  publicPath: "/_hamur/",
  entry: "/_hamur/e.js",
  css: [],
  routes: {},
  islands: pluginIslands,
} as Manifest

const page = (render: Partial<IslandPageRender>): IslandPageRender => ({
  keys: ["islands/Counter", "island-libraries/react"],
  only: [],
  linked: false,
  serverIslands: false,
  ...render,
})

const I18N = "@hamur/i18n/src/runtime/plugin.ts"
const SEO = "@hamur/seo/src/runtime/schema-plugin.ts"
const CONTENT = "@hamur/content/src/runtime/page-plugin.ts"
const OWN = "app/plugins/count.ts"

test("a plugin without islands runs on every island page, and one with keys only on a page that rendered one of them", () => {
  expect(islandPluginsOf(pluginIslands, page({}))).toEqual([OWN])
  expect(islandPluginsOf(pluginIslands, page({ keys: ["islands/Greeting", "island-libraries/react"] }))).toEqual([
    OWN,
    I18N,
  ])
  expect(islandPluginsOf({ ...pluginIslands, plugins: [] }, page({}))).toEqual([])
})

test("a link plugin runs where an island rendered a Link, or an on=only island of a library that reads the app holds markup the server never saw", () => {
  expect(islandPluginsOf(pluginIslands, page({ linked: true }))).toEqual([OWN, I18N])
  expect(islandPluginsOf(pluginIslands, page({ only: ["react"] }))).toEqual([OWN, I18N])
  expect(islandPluginsOf(pluginIslands, page({ only: ["html"] }))).toEqual([OWN])
})

test("a page with a server island runs every plugin with keys or links, but one no island reads", () => {
  expect(islandPluginsOf(pluginIslands, page({ serverIslands: true }))).toEqual([OWN, I18N, SEO])
})

test("a listed plugin the server ran adds each plugin it names in dependsOn, in table order", () => {
  const ran = [
    { name: "schema", file: SEO, dependsOn: [] },
    { name: "i18n", file: I18N, dependsOn: ["page"] },
    { name: "page", file: CONTENT, dependsOn: ["schema"] },
    { name: "auth", file: "@hamur/auth/src/runtime/plugin.ts", dependsOn: [] },
  ]
  expect(islandPluginsOf(pluginIslands, page({ linked: true, ran }))).toEqual([OWN, I18N, SEO, CONTENT])
  expect(islandPluginsOf(pluginIslands, page({ ran }))).toEqual([OWN])
})

test("an island page carries authz and the payload keys of its island plugins only, and preloads their chunks and the islands' app", () => {
  const modulePayload = { authz: { a: 1 }, i18n: { locale: "fr" }, i18nCatalog: {}, rows: [1] }
  expect(islandModules(modulePayload, islandPayloadKeys(pluginIslands, [OWN]))).toEqual({
    modules: { authz: { a: 1 } },
  })
  expect(islandModules(modulePayload, islandPayloadKeys(pluginIslands, [OWN, I18N]))).toEqual({
    modules: { authz: { a: 1 }, i18n: { locale: "fr" }, i18nCatalog: {} },
  })
  const html = ["islands/Clock", "island-libraries/html"]
  expect(islandAssets(pluginManifest, pluginIslands, html, []).js).toEqual(["/_hamur/html.js"])
  expect(islandAssets(pluginManifest, pluginIslands, html, [], [OWN]).js).toEqual([
    "/_hamur/count.js",
    "/_hamur/html.js",
    "/_hamur/island-app.js",
    "/_hamur/island-plugins.js",
  ])
  expect(tableIslandKeys(html, false, [OWN])).toContain("island-plugins")
  expect(tableIslandKeys(html, false)).not.toContain("island-plugins")
  const react = islandAssets(
    pluginManifest,
    pluginIslands,
    ["islands/Counter", "island-libraries/react"],
    [],
    [OWN, I18N],
  ).js
  expect(react).toContain("/_hamur/i18n.js")
  expect(react).not.toContain("/_hamur/seo.js")
})

/** `card` imports `shared`, which imports `deep`, and has an `import()`; its library and the islands' app import `shared` alone. */
const waitingManifest: Manifest = {
  ...manifest,
  chunks: {
    urls: ["app", "card", "deep", "island-app", "shared", "vue"].map((name) => `/_hamur/${name}.js`),
    keys: ["", "islands/vue/Card", "deep0001", "island-app", "shared01", "island-libraries/vue"],
    imports: [[4], [4], [], [4], [2], [4]],
    loads: [1],
  },
  importMap: { ...manifest.importMap, "#shop-chunk/deep0001": "/_hamur/deep.js" },
}
const waits = ["islands/vue/Card", "island-libraries/vue"]

test("an island page tells what its waiting islands, their library and the islands' app import, and which have an import()", () => {
  expect(waitingOf(waitingManifest, waits, [], false)).toEqual({
    keys: ["deep0001", "shared01"],
    of: { "islands/vue/Card": [0, 1], "island-libraries/vue": [0, 1], "island-app": [0, 1] },
    loads: { "islands/vue/Card": ["islands/vue/Card"] },
  })
})

test("a file the import map leaves out is told by its URL", () => {
  expect(waitingOf({ ...waitingManifest, importMap: manifest.importMap }, waits, [], true)!.keys).toEqual([
    "/_hamur/deep.js",
    "shared01",
  ])
})

test("a hydrated page leaves out the islands' app, and every page what its start loads", () => {
  const waiting = waitingOf(waitingManifest, waits, ["/_hamur/deep.js"], true, "anonymous")
  expect(waiting).toEqual({
    keys: ["shared01"],
    of: { "islands/vue/Card": [0], "island-libraries/vue": [0] },
    loads: { "islands/vue/Card": ["islands/vue/Card"] },
    crossOrigin: "anonymous",
  })
})

test("a page none of whose islands waits tells nothing", () => {
  expect(waitingOf(waitingManifest, [], [], false)).toBeUndefined()
  expect(waitingOf(manifest, ["islands/vue/Card"], [], false)).toBeUndefined()
})

test("an island page with a waiting island loads what preloads its imports, one without does not", () => {
  const keys = ["island-directives/visible", ...waits]
  const js = (lazy: string[]) => islandAssets(waitingManifest, waitingManifest.islands!, keys, lazy).js
  expect(js(waits)).toContain("/_hamur/island-waiting.js")
  expect(js([])).not.toContain("/_hamur/island-waiting.js")
  expect(tableIslandKeys(keys, false, [], waits)).toContain("island-waiting")
  expect(tableIslandKeys(keys, false)).not.toContain("island-waiting")
})

test("only fixed route files are shared across requests", () => {
  const chain = [route("docs")]
  const base = routeAssets(manifest, chain, "guide")
  expect(routeAssets(manifest, chain, "guide")).toBe(base)
  expect(routeAssets({ ...manifest }, chain, "guide")).not.toBe(base)
  expect(routeAssets(manifest, chain, "guide", true)).not.toBe(base)
  expect(routeAssets(manifest, chain).js).not.toContain("/_hamur/layout.js")
  const slots = () => routeAssets(manifest, chain, "guide", false, ["side"])
  expect(slots()).not.toBe(slots())
  const components = { js: ["/_hamur/page.js", "/_hamur/side.js"], css: ["page.css"] }
  const page = () => routeAssets(manifest, chain, "guide", false, [], components)
  expect(page()).not.toBe(page())
  expect(page().js).toEqual(chunkClosure(manifest, [...routeRoots(manifest, chain, "guide").roots, ...components.js]))
  expect(base.js).not.toContain("/_hamur/page.js")
  expect(base.componentCss).toEqual([])
})

test("island orders and lazy subsets never reuse a previous request's files", () => {
  const keys = ["a", "b", "c", "d", "e", "f", "g"]
  const chunks = Object.fromEntries(keys.map((key) => [key, { js: [key], css: [key + ".css"] }]))
  const islands = { ...manifest.islands!, chunks }
  const build = { ...manifest, islands }
  let orders = 0
  function visit(order: string[]) {
    if (order.length < keys.length) {
      for (const key of keys) if (!order.includes(key)) visit([...order, key])
      return
    }
    const lazy = order.slice(0, orders++ % keys.length)
    for (const select of [islandAssets, foreignIslandAssets]) {
      const first = select(build, islands, order, lazy)
      expect(first.js).toEqual(order.slice(lazy.length))
      expect(first.css).toEqual(order.map((key) => key + ".css"))
      expect(select(build, islands, order, lazy)).not.toBe(first)
    }
  }
  visit([])
  expect(orders).toBe(5040)
})
