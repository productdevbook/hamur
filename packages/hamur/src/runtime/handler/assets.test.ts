import { expect, test } from "bun:test"
import type { Manifest } from "../../build/context.ts"
import type { LazyRoute } from "../../app/routes.ts"
import { chunkClosure } from "../chunk-closure.ts"
import { chunkTable, routeAssets, routeRoots, tableIslandKeys } from "./assets.ts"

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
  loaders: { "docs-page": files("loader"), "layout:guide": files("layout-loader") },
  chunks: {
    urls: [
      "/_hamur/app.js",
      "/_hamur/docs.js",
      "/_hamur/layout-loader.js",
      "/_hamur/layout.js",
      "/_hamur/loader.js",
      "/_hamur/page.js",
      "/_hamur/plugin.js",
      "/_hamur/shared.js",
      "/_hamur/side.js",
    ],
    keys: ["", "docs0001", "lload001", "layout01", "loader01", "page0001", "plugin01", "shared01", "side0001"],
    imports: [[7], [7], [], [7], [], [7], [], [], []],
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
      "island-app": files("island-app"),
      swap: files("swap"),
      "chunk-graph": files("chunk-graph"),
    },
    appLibraries: ["vue"],
  },
}

test("a route chain with a layout, a loader and a slot: each root file with a key, and none the import map names", () => {
  const chain = [route("docs"), route("docs-page")]
  const { roots } = routeRoots(manifest, chain, "guide", false, ["side"])
  expect(chunkTable(manifest, roots, [], "shop")).toEqual({
    "#shop-chunk/plugin01": "/_hamur/plugin.js",
    "#shop-chunk/layout01": "/_hamur/layout.js",
    "#shop-chunk/lload001": "/_hamur/layout-loader.js",
    "#shop-chunk/docs0001": "/_hamur/docs.js",
    "#shop-chunk/page0001": "/_hamur/page.js",
    "#shop-chunk/loader01": "/_hamur/loader.js",
    "#shop-chunk/side0001": "/_hamur/side.js",
  })
  const assets = routeAssets(manifest, chain, "guide", false, ["side"])
  expect(assets.js).toEqual(chunkClosure(manifest, roots))
  expect(assets.js).not.toContain("/_hamur/graph.json")
  expect(assets.js.filter((url) => url === "/_hamur/shared.js")).toHaveLength(1)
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

test("a build without chunk keys or islands writes no table", () => {
  const bare: Manifest = { entry: manifest.entry, css: [], routes: manifest.routes }
  expect(chunkTable(bare, ["/_hamur/docs.js"], tableIslandKeys(["islands/vue/Card"], true), "shop")).toBeUndefined()
})
