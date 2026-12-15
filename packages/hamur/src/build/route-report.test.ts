import { expect, test } from "bun:test"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import { createReport, formatReport, renderClosure, type BuildReport, type ClientSizes } from "./route-report.ts"

const phases = {} as BuildReport["phases"]

test("a route with render imports ends its line with what a navigation preloads beyond its first load", () => {
  const files = { bytes: 0, files: [] }
  const report: BuildReport = {
    routes: [
      { path: "/", name: "index", mode: "prerendered", serverModule: true, firstLoad: { ...files, gzip: 52_300 } },
      {
        path: "/guide",
        name: "guide",
        mode: "prerendered",
        serverModule: true,
        firstLoad: { ...files, gzip: 900 },
        navigation: { ...files, gzip: 12_400 },
      },
    ],
    server: [],
    phases,
    cache: "off",
  }
  expect(formatReport(report).slice(1, 4)).toEqual([
    "Routes:",
    "  ○ /       52.30 kB",
    "  ○ /guide     900 B  +12.40 kB on navigation",
  ])
})

const context = (routes: RouteRecord[], islands: boolean) =>
  ({
    options: { app: { scripts: true, caseSensitive: true }, ssr: true },
    routeRules: {},
    serverRoutes: [],
    routes,
    manifest: {
      publicPath: "/_hamur/",
      entry: "/_hamur/e.js",
      css: [],
      routes: { text: { js: ["/_hamur/text.js"], css: [] }, full: { js: ["/_hamur/full.js"], css: [] } },
      ...(islands ? { islands: { runtime: "/_hamur/islands.js", js: [], chunks: {}, appLibraries: [] } } : {}),
    },
  }) as unknown as HamurContext

test("the row of an island page counts the islands runtime alone, nothing without an island, and has no navigation", () => {
  const routes: RouteRecord[] = [
    { name: "full", path: "/full", file: "/app/full.ts", children: [] },
    { name: "text", path: "/text", file: "/app/text.ts", islands: true, children: [] },
  ]
  const sizes: ClientSizes = new Map(
    ["e", "text", "full", "islands"].map((name) => [
      `/_hamur/${name}.js`,
      { file: `public/_hamur/${name}.js`, bytes: 2000, gzip: 1000 },
    ]),
  )
  sizes.navigation = new Map(routes.map(({ name }) => [name, [`/_hamur/${name}.js`]]))
  const { routes: rows, server } = createReport(context(routes, true), sizes, [])
  expect(
    rows.map(({ path, hydrate, firstLoad, navigation }) => [path, hydrate, firstLoad.files, !!navigation]),
  ).toEqual([
    ["/full", undefined, ["public/_hamur/e.js", "public/_hamur/full.js"], true],
    ["/text", "islands", ["public/_hamur/islands.js"], false],
  ])
  expect(formatReport({ routes: rows, server, phases, cache: "off" }).slice(2, 4)).toEqual([
    "  λ /full  2.00 kB  +0 B on navigation",
    "  λ /text  1.00 kB  + its islands",
  ])
  expect(createReport(context(routes, false), sizes, []).routes[1]!.firstLoad).toEqual({ bytes: 0, gzip: 0, files: [] })
})

test("renderClosure walks static and render imports from each named chunk, dependencies first, each chunk once", () => {
  const graph = {
    keys: ["page", "segment", "child", "child-segment", "shared", "layout"],
    imports: [[4], [2], [4], [], [], [4]],
    dynamic: {},
    render: { "0": [1], "2": [3] },
    routes: { guide: 0, "layout:docs": 5 },
  }
  expect(renderClosure(graph, ["guide", "app:root", "layout:docs"]).map((at) => graph.keys[at])).toEqual([
    "shared",
    "child-segment",
    "child",
    "segment",
    "page",
    "layout",
  ])
})
