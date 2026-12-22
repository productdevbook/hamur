import { expect, test } from "bun:test"
import { mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext, Manifest } from "./context.ts"
import {
  auditFacts,
  createReport,
  writeReport,
  formatReport,
  renderClosure,
  type BuildReport,
  type ClientSizes,
} from "./route-report.ts"

const phases = {} as BuildReport["phases"]
const audit = {} as BuildReport["audit"]
const hydrate = "full"

test("the report writer matches JSON.stringify across empty arrays, Unicode and rows larger than its buffer", async () => {
  const dir = await mkdtemp(join(await realpath(tmpdir()), "hamur-report-"))
  try {
    const file = join(dir, "report.json")
    const report: BuildReport = { routes: [], server: [], audit, phases, cache: "off" }
    const check = async () => {
      await writeReport(file, report)
      expect(await Bun.file(file).text()).toBe(`${JSON.stringify(report, null, 2)}\n`)
    }
    await check()
    const firstLoad = { bytes: 42, gzip: 23, files: Array.from({ length: 5000 }, (_, i) => `/ç/🗺/${i}.js`) }
    const route = { path: '/a\n"b', mode: "request", hydrate, serverModule: true, firstLoad } as const
    report.routes.push(route, { ...route, path: "/二", navigation: firstLoad })
    report.server.push({ path: "/api", methods: ["GET", "POST"] }, { path: "/other", methods: [] })
    await check()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("a route with render imports ends its line with what a navigation preloads beyond its first load", () => {
  const files = { bytes: 0, files: [] }
  const report: BuildReport = {
    routes: [
      {
        path: "/",
        name: "index",
        mode: "prerendered",
        hydrate,
        serverModule: true,
        firstLoad: { ...files, gzip: 52_300 },
      },
      {
        path: "/guide",
        name: "guide",
        mode: "prerendered",
        hydrate,
        serverModule: true,
        firstLoad: { ...files, gzip: 900 },
        navigation: { ...files, gzip: 12_400 },
      },
    ],
    server: [],
    audit,
    phases,
    cache: "off",
  }
  expect(formatReport(report).slice(1, 4)).toEqual([
    "Routes:",
    "  ○ /       52.30 kB",
    "  ○ /guide     900 B  +12.40 kB on navigation",
  ])
})

const context = (routes: RouteRecord[], islands: boolean, pageScripts?: Manifest["pageScripts"]) =>
  ({
    options: { app: { scripts: true, caseSensitive: true }, ssr: true },
    routeRules: {},
    serverRoutes: [],
    routes,
    manifest: {
      publicPath: "/_hamur/",
      entry: "/_hamur/e.js",
      css: [],
      ...(pageScripts ? { pageScripts } : {}),
      routes: { text: { js: ["/_hamur/text.js"], css: [] }, full: { js: ["/_hamur/full.js"], css: [] } },
      ...(islands ? { islands: { runtime: "/_hamur/islands.js", js: [], chunks: {}, appLibraries: [] } } : {}),
    },
  }) as unknown as HamurContext

test("the report matches exact prerendered URLs and checks dynamic routes against concrete paths", () => {
  const routes = ["/guide", "/guidebook", "/posts/:slug"].map((path) => ({
    name: path,
    path,
    file: `/app${path}.ts`,
    children: [],
  }))
  const report = createReport(context(routes, false), new Map(), ["/guidebook", "/posts/one"])
  expect(report.routes.map(({ path, mode }) => [path, mode])).toEqual([
    ["/guide", "request"],
    ["/guidebook", "prerendered"],
    ["/posts/:slug", "prerendered"],
  ])
})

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
    ["/full", "full", ["public/_hamur/e.js", "public/_hamur/full.js"], true],
    ["/text", "islands", ["public/_hamur/islands.js"], false],
  ])
  expect(formatReport({ routes: rows, server, audit, phases, cache: "off" }).slice(2, 4)).toEqual([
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

test("firstLoad adds the page scripts a route may name, once, and scripts lists their sources", () => {
  const routes: RouteRecord[] = [
    { name: "free", path: "/free", file: "/app/free.ts", children: [] },
    { name: "text", path: "/text", file: "/app/text.ts", islands: true, children: [] },
    { name: "full", path: "/full", file: "/app/full.ts", children: [] },
    { name: "none", path: "/none", file: "/app/none.ts", children: [] },
  ]
  const sizes: ClientSizes = new Map(
    ["e", "text", "full", "none", "islands", "toggle", "theme"].map((name) => [
      `/_hamur/${name}.js`,
      { file: `public/_hamur/${name}.js`, bytes: 400, gzip: 200 },
    ]),
  )
  const toggle = { source: "app/components/toggle.ts", url: "/_hamur/toggle.js" }
  const theme = { source: "app/layouts/theme.ts", url: "/_hamur/theme.js" }
  const hamur = context(routes, true, {
    free: [toggle],
    text: [toggle, theme],
    full: [theme, toggle],
  })
  const { routes: rows } = createReport(hamur, sizes, [], new Set())
  const byPath = Object.fromEntries(rows.map((row) => [row.path, row]))
  expect(byPath["/full"]!.firstLoad.files).toEqual([
    "public/_hamur/e.js",
    "public/_hamur/full.js",
    "public/_hamur/theme.js",
    "public/_hamur/toggle.js",
  ])
  expect(byPath["/full"]!.scripts).toEqual(["app/layouts/theme.ts", "app/components/toggle.ts"])
  expect(byPath["/text"]!.firstLoad.files).toEqual([
    "public/_hamur/islands.js",
    "public/_hamur/toggle.js",
    "public/_hamur/theme.js",
  ])
  expect(byPath["/none"]!.scripts).toBeUndefined()
  expect(byPath["/none"]!.firstLoad.files).toEqual(["public/_hamur/e.js"])
})

test("a script-free page that ships a page script shows its size, not 0 B", () => {
  const routes: RouteRecord[] = [{ name: "free", path: "/free", file: "/app/free.ts", children: [] }]
  const sizes: ClientSizes = new Map([
    ["/_hamur/toggle.js", { file: "public/_hamur/toggle.js", bytes: 2000, gzip: 1000 }],
  ])
  const hamur = context(routes, false, {
    free: [{ source: "app/toggle.ts", url: "/_hamur/toggle.js" }],
  })
  hamur.options.app.scripts = false
  const report = createReport(hamur, sizes, [])
  expect(report.routes[0]!.mode).toBe("script-free")
  expect(report.routes[0]!.firstLoad).toEqual({
    bytes: 2000,
    gzip: 1000,
    files: ["public/_hamur/toggle.js"],
  })
  expect(formatReport({ ...report, audit, phases, cache: "off" }).slice(2, 3)).toEqual(["  ∅ /free  1.00 kB"])
})

test("audit holds the config hamur audit needs, a rule's cache-control as the rules apply", () => {
  const app = {
    baseURL: "/docs/",
    buildAssetsDir: "/_hamur/",
    cdnURL: "https://cdn.example.com/a/",
    origin: "https://app.example.com",
  }
  const image = { "~use": { meta: { name: "image" } }, options: { densities: [3, 1, 3], quality: 60 } }
  const full = {
    options: {
      app: { ...app, caseSensitive: false },
      site: { url: "https://example.com" },
      build: { inlineStyles: 2048 },
      audit: { firstLoad: 1024, rules: ["perf"] },
      modules: [{ "~use": { meta: { name: "seo" } }, options: {} }, image],
    },
    routeRules: {
      "/fonts/new/**": { headers: { "Cache-Control": "no-cache" } },
      "/fonts/**": { headers: { "cache-control": "public, max-age=600, immutable" } },
      "GET /a.pdf": [{ headers: { "cache-control": "max-age=60" } }],
      "POST /b": { headers: { "cache-control": "no-store" } },
      "/c": [{ when: { has: [{ type: "cookie", key: "a" }] }, headers: { "cache-control": "no-store" } }],
      "/fonts/new/live/**": { headers: { "cache-control": false, "x-a": "1" } },
    },
  } as unknown as HamurContext
  expect(auditFacts(full)).toEqual({
    baseURL: "/docs/",
    buildAssetsDir: "_hamur/",
    origins: ["https://example.com", "https://app.example.com", "https://cdn.example.com"],
    cdnURL: "https://cdn.example.com/a/",
    densities: [1, 3],
    quality: 60,
    inlineStyles: 2048,
    firstLoad: 1024,
    cache: [
      { pattern: "/fonts/**", value: "public, max-age=600, immutable" },
      { pattern: "/fonts/new/**", value: "no-cache" },
      { pattern: "/fonts/new/live/**", value: false },
      { pattern: "/a.pdf", value: "max-age=60" },
    ],
    caseSensitive: false,
    rules: ["perf"],
  })
  const plain = {
    options: {
      app: { ...app, cdnURL: "", origin: undefined, caseSensitive: true },
      site: {},
      build: { inlineStyles: 0 },
      audit: { rules: [] },
      modules: [],
    },
    routeRules: {},
  } as unknown as HamurContext
  expect(auditFacts(plain)).toEqual({
    baseURL: "/docs/",
    buildAssetsDir: "_hamur/",
    origins: [],
    densities: [1, 2],
    inlineStyles: 0,
    cache: [],
  })
})

test("localized routes with the same imports keep independent load lists and route-specific scripts and preloads", () => {
  const routes = ["en", "fr", "it", "de"].map((name) => ({
    name,
    path: "/" + name,
    file: "/app/page.ts",
    children: [],
  }))
  const hamur = context(routes, false, { it: [{ source: "extra.ts", url: "extra" }] })
  for (const route of routes) hamur.manifest.routes[route.name] = { js: ["page"], css: [] }
  const sizes: ClientSizes = new Map(["page", "extra", "next"].map((file) => [file, { file, bytes: 10, gzip: 5 }]))
  sizes.navigation = new Map(routes.map(({ name }) => [name, name === "de" ? [] : ["page", "next"]]))
  const rows = createReport(hamur, sizes, []).routes
  const [de, en, fr, it] = rows
  expect(de!.navigation?.files).toEqual([])
  expect(it!.firstLoad).toEqual({ bytes: 20, gzip: 10, files: ["page", "extra"] })
  en!.firstLoad.files.push("changed")
  en!.navigation!.files.length = 0
  expect(fr!.firstLoad.files).toEqual(["page"])
  expect(fr!.navigation?.files).toEqual(["next"])
})
