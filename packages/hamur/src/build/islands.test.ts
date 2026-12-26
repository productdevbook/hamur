import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { existsSync, realpathSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import type { Adapter } from "../adapter/types.ts"
import type { ResolvedConfig } from "../config/types.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import { kitState } from "../kit/context.ts"
import {
  buildsIslandPages,
  checkAppHydrate,
  checkIslandPages,
  checkIslandRules,
  devIslandModulesFile,
  islandAppLibraries,
  islandChunkEntries,
  islandDirectivesOption,
  islandPageFile,
  islandReferenceServerFile,
  islandServerFile,
  islandPluginTable,
  islandsRuntimeModule,
  leavesClient,
  ownIslandLibrary,
  resolveHydration,
  scanStandaloneHydrate,
  writeIslandReferences,
} from "./islands.ts"
import { pageComponentFile, setPageStyles } from "./server-only-pages.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const adapter = (name: string, islandEntry?: string): Adapter => ({
  name,
  contract: ADAPTER_CONTRACT,
  extensions: [".tsx"],
  clientEntry: "",
  serverEntry: "",
  peers: [],
  ...(islandEntry ? { islandEntry } : {}),
})
const options = (islands: boolean, hydrate = "full") =>
  ({ rootDir: "/app", islands, app: { hydrate } }) as unknown as ResolvedConfig
const post: RouteRecord = {
  name: "post",
  path: "/post",
  file: "/app/app/pages/post.tsx",
  hydrate: "islands",
  islands: true,
  children: [],
}
const about: RouteRecord = { name: "about", path: "/about", file: "/app/app/pages/about.tsx", children: [] }

test('meta.hydrate: "islands" needs islands and an adapter that renders islands; "full" needs neither', () => {
  expect(() => checkIslandPages([about, post], adapter("react", "x"), options(false))).toThrow(
    "meta.hydrate in app/pages/post.tsx needs islands",
  )
  expect(() => checkIslandPages([{ ...about, children: [post] }], adapter("react", "x"), options(false))).toThrow(
    "meta.hydrate in app/pages/post.tsx needs islands",
  )
  expect(() => checkIslandPages([{ ...post, hydrate: "full" }], adapter("vue"), options(false))).not.toThrow()
  expect(() => checkIslandPages([post], adapter("vue"), options(true))).toThrow(
    `meta.hydrate: "islands" in app/pages/post.tsx needs islands, which the vue adapter does not render yet`,
  )
  expect(() => checkIslandPages([{ ...post, hydrate: "full" }], adapter("vue"), options(true))).not.toThrow()
  expect(() => checkIslandPages([about], adapter("vue"), options(false))).not.toThrow()
  expect(() => checkIslandPages([post], adapter("react", "x"), options(true))).not.toThrow()
})

test("an island page under a config or route rule ssr that is not true fails the build", () => {
  const hamur = (ssr: boolean | "data-only", routeRules = {}) =>
    ({
      routes: [about, post],
      routeRules,
      options: { rootDir: "/app", ssr, islands: true, app: { caseSensitive: true } },
    }) as unknown as HamurContext
  const shown = 'meta.hydrate: "islands" in app/pages/post.tsx needs ssr'
  expect(() => checkIslandRules(hamur(false))).toThrow(`${shown}, but ssr is false`)
  expect(() => checkIslandRules(hamur("data-only"))).toThrow(`${shown}, but ssr is "data-only"`)
  expect(() => checkIslandRules(hamur(true, { "/post": { ssr: false } }))).toThrow(
    `${shown}, but a route rule sets ssr: false on /post`,
  )
  expect(() => checkIslandRules(hamur(true, { "/**": { ssr: "data-only" } }))).toThrow(
    `${shown}, but a route rule sets ssr: "data-only" on /post`,
  )
  expect(() => checkIslandRules(hamur(true, { "/about": { ssr: false } }))).not.toThrow()
})

test("app.hydrate needs an adapter that renders islands, whatever the pages say", () => {
  expect(() => checkAppHydrate(adapter("qwik"), options(true, "islands"))).toThrow(
    'app.hydrate: "islands" needs islands, which the qwik adapter does not render yet',
  )
  expect(() => checkAppHydrate(adapter("react", "x"), options(true, "islands"))).not.toThrow()
  expect(() => checkAppHydrate(adapter("qwik"), options(false))).not.toThrow()
})

const at = (name: string, extra: Partial<RouteRecord> = {}): RouteRecord => ({
  name,
  path: `/${name}`,
  file: `/app/app/pages/${name}.tsx`,
  children: [],
  ...extra,
})
const islandNames = (routes: RouteRecord[]): string[] =>
  routes.flatMap((route) => [
    ...(route.islands ? [route.name] : []),
    ...islandNames(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => islandNames([...slot.routes, ...slot.intercepts])),
  ])

test("a page takes the nearest meta.hydrate of its chain, else app.hydrate, and a slot page the mode of the page it renders in", () => {
  const routes = () => [
    at("home"),
    at("docs", {
      hydrate: "islands",
      children: [
        at("docs-a"),
        at("docs-live", { hydrate: "full", children: [at("docs-live-x")] }),
        at("group", { pathless: true, hydrate: "full", children: [at("docs-form")] }),
      ],
    }),
    at("feed", {
      hydrate: "full",
      slots: { modal: { routes: [at("feed-modal")], intercepts: [at("feed-photo")] } },
    }),
    at("shop", { slots: { side: { routes: [at("shop-side", { children: [at("shop-side-x")] })], intercepts: [] } } }),
  ]
  const full = routes()
  resolveHydration(full, options(true))
  expect(islandNames(full)).toEqual(["docs", "docs-a"])
  const islands = routes()
  resolveHydration(islands, options(true, "islands"))
  expect(islandNames(islands)).toEqual(["home", "docs", "docs-a", "shop", "shop-side", "shop-side-x"])
  resolveHydration(islands, options(true))
  expect(islandNames(islands)).toEqual(["docs", "docs-a"])
})

test("the client build leaves a page file out only when every page that renders it is an island page", () => {
  const routes = [
    at("text"),
    at("docs", {
      slots: { side: { routes: [at("docs-side")], intercepts: [] } },
      children: [at("docs-a"), at("docs-live", { hydrate: "full" })],
    }),
    at("group", { pathless: true, children: [at("a"), at("b")] }),
    at("tools", { pathless: true, children: [at("c"), at("d", { hydrate: "full" })] }),
    at("shop", { slots: { side: { routes: [at("shop-side")], intercepts: [at("shop-photo")] } } }),
  ]
  resolveHydration(routes, options(true, "islands"))
  const hamur = { routes, options: options(true, "islands") } as unknown as HamurContext
  const all = (list: RouteRecord[]): RouteRecord[] =>
    list.flatMap((route) => [
      route,
      ...all(route.children),
      ...Object.values(route.slots ?? {}).flatMap((slot) => all([...slot.routes, ...slot.intercepts])),
    ])
  expect(
    all(routes)
      .filter((route) => !leavesClient(hamur, route))
      .map((route) => route.name),
  ).toEqual(["docs", "docs-live", "docs-side", "tools", "d"])
})

test("the root not-found component's meta.hydrate is read and checked as a page's, and an island one builds the islands", async () => {
  const rootDir = await mkdtemp(join(tmpdir(), "hamur-island-not-found-"))
  dirs.push(rootDir)
  const file = join(rootDir, "app/pages/_not-found.tsx")
  const write = (meta: string) =>
    Bun.write(file, `export const meta = ${meta}\nexport default function NotFound() { return null }\n`)
  const config = (islands: boolean, ssr: boolean | "data-only" = true, hydrate = "full") =>
    ({ rootDir, ssr, islands, app: { hydrate } }) as unknown as ResolvedConfig
  await write(`{ hydrate: "islands" }`)
  expect(await scanStandaloneHydrate(file, adapter("react", "x"), config(true))).toBe("islands")
  await expect(scanStandaloneHydrate(file, adapter("react", "x"), config(false))).rejects.toThrow(
    "meta.hydrate in app/pages/_not-found.tsx needs islands",
  )
  await expect(scanStandaloneHydrate(file, adapter("vue"), config(true))).rejects.toThrow(
    `meta.hydrate: "islands" in app/pages/_not-found.tsx needs islands, which the vue adapter does not render yet`,
  )
  const hamur = (ssr: boolean | "data-only", islands = [{}]) =>
    ({
      routes: [about],
      routeRules: {},
      notFound: file,
      notFoundHydrate: "islands",
      islands,
      adapter: adapter("react", "x"),
      options: config(true, ssr),
    }) as unknown as HamurContext
  expect(() => checkIslandRules(hamur(false))).toThrow(
    'meta.hydrate: "islands" in app/pages/_not-found.tsx needs ssr, but ssr is false',
  )
  expect(buildsIslandPages(hamur(true))).toBe(true)
  expect(buildsIslandPages(hamur(true, []))).toBe(false)
  expect(buildsIslandPages({ ...hamur(true), notFoundHydrate: undefined } as HamurContext)).toBe(false)
  await write(`{ hydrate: someValue }`)
  await expect(scanStandaloneHydrate(file, adapter("react", "x"), config(true))).rejects.toThrow(
    'meta.hydrate in app/pages/_not-found.tsx must be the literal "full" or "islands"',
  )
  await write(`{ title: "Lost" }`)
  expect(await scanStandaloneHydrate(file, adapter("react", "x"), config(false))).toBe("full")
  expect(await scanStandaloneHydrate(undefined, adapter("react", "x"), config(true))).toBe("full")
  expect(await scanStandaloneHydrate(file, adapter("react", "x"), config(true, true, "islands"))).toBe("islands")
  expect(await scanStandaloneHydrate(undefined, adapter("react", "x"), config(true, true, "islands"))).toBe("islands")
  await write(`{ hydrate: "full" }`)
  expect(await scanStandaloneHydrate(file, adapter("react", "x"), config(true, true, "islands"))).toBe("full")
})

test("the app error page's meta.hydrate is read and checked as a page's, and an island one builds the islands", async () => {
  const rootDir = await mkdtemp(join(tmpdir(), "hamur-island-error-page-"))
  dirs.push(rootDir)
  const file = join(rootDir, "app/error.tsx")
  const write = (meta: string) =>
    Bun.write(file, `export const meta = ${meta}\nexport default function ErrorPage() { return null }\n`)
  const config = (islands: boolean, ssr: boolean | "data-only" = true) =>
    ({ rootDir, ssr, islands, app: { hydrate: "full" } }) as unknown as ResolvedConfig
  await write(`{ hydrate: "islands" }`)
  expect(await scanStandaloneHydrate(file, adapter("react", "x"), config(true))).toBe("islands")
  await expect(scanStandaloneHydrate(file, adapter("react", "x"), config(false))).rejects.toThrow(
    "meta.hydrate in app/error.tsx needs islands",
  )
  await expect(scanStandaloneHydrate(file, adapter("vue"), config(true))).rejects.toThrow(
    `meta.hydrate: "islands" in app/error.tsx needs islands, which the vue adapter does not render yet`,
  )
  const hamur = (ssr: boolean | "data-only", islands = [{}]) =>
    ({
      routes: [about],
      routeRules: {},
      errorPage: file,
      errorPageHydrate: "islands",
      islands,
      adapter: adapter("react", "x"),
      options: config(true, ssr),
    }) as unknown as HamurContext
  expect(() => checkIslandRules(hamur(false))).toThrow(
    'meta.hydrate: "islands" in app/error.tsx needs ssr, but ssr is false',
  )
  expect(() => checkIslandRules(hamur(true))).not.toThrow()
  expect(buildsIslandPages(hamur(true))).toBe(true)
  expect(buildsIslandPages(hamur(true, []))).toBe(false)
  expect(buildsIslandPages({ ...hamur(true), errorPageHydrate: "full" } as HamurContext)).toBe(false)
  expect(buildsIslandPages({ ...hamur(true), errorPageHydrate: undefined } as HamurContext)).toBe(false)
  await write(`{ hydrate: someValue }`)
  await expect(scanStandaloneHydrate(file, adapter("react", "x"), config(true))).rejects.toThrow(
    'meta.hydrate in app/error.tsx must be the literal "full" or "islands"',
  )
  await write(`{ scripts: false }`)
  expect(await scanStandaloneHydrate(file, adapter("react", "x"), config(false))).toBe("full")
})

async function appWith(page: string) {
  const rootDir = await mkdtemp(join(tmpdir(), "hamur-island-pages-"))
  dirs.push(rootDir)
  const file = join(rootDir, "app/pages/post.tsx")
  await Bun.write(file, page)
  const hamur = {
    adapter: adapter("react", "@hamur/adapter-react/runtime/island"),
    options: { buildDir: join(rootDir, ".hamur"), rootDir, islands: true },
    routes: [],
  } as unknown as HamurContext
  return { hamur, file, rootDir }
}

test("an island page's client module holds the stylesheets its render uses and meta.hydrate, never the page file", async () => {
  const { hamur, file, rootDir } = await appWith(
    `import "./post.css";\nimport { Island } from "@hamur/adapter-react";\nimport Counter from "../islands/Counter.tsx";\nimport { SECRET } from "../secret.ts";\nexport const meta = { hydrate: "islands" };\nexport default function Post() { return <Island component={Counter} />; }\n`,
  )
  hamur.routes = [{ ...post, file }]
  setPageStyles(
    hamur,
    new Map([
      [file, [join(rootDir, "app/components/card.css"), "hamur-vue-style:/x/Card.vue.0.css", "#hamur/theme.css"]],
    ]),
  )
  const client = pageComponentFile(hamur, { ...post, file }, "client")
  expect(client).toBe(islandPageFile(hamur, { ...post, file }))
  const text = await readFile(client, "utf8")
  expect(text).toStartWith(
    `import "../../app/components/card.css";\nimport "hamur-vue-style:/x/Card.vue.0.css";\nimport "#hamur/theme.css";\n`,
  )
  expect(text).toContain(`export const meta = { hydrate: "islands" };`)
  for (const absent of ["post.css", "post.tsx", "Counter", "secret", "@hamur/adapter-react"])
    expect(text).not.toContain(absent)
  expect(pageComponentFile(hamur, { ...post, file }, "server")).toBe(file)
  expect(pageComponentFile(hamur, { ...about, file }, "client")).toBe(file)
  const inherited = { ...about, file, islands: true as const }
  hamur.routes = [inherited]
  expect(await readFile(pageComponentFile(hamur, inherited, "client"), "utf8")).toContain("export const meta = {};")
})

test("an island's server module marks the real component with its chunk key", async () => {
  const { hamur, rootDir } = await appWith("")
  const file = join(rootDir, "app/islands/blog/Like.tsx")
  const text = await readFile(islandServerFile(hamur, { name: "blog/Like", key: "islands/blog/Like", file }), "utf8")
  expect(text).toContain(`import component from "../../../app/islands/blog/Like.tsx";`)
  expect(text).toContain(`export default markIsland(component, "islands/blog/Like");`)
})

test("islands cart/Item and cart__Item get server and reference modules of their own", async () => {
  const { hamur, rootDir } = await appWith("")
  const entries = ["cart/Item", "cart__Item"].map((name) => ({
    name,
    key: `islands/${name}`,
    file: join(rootDir, `app/islands/${name}.tsx`),
  }))
  for (const written of [islandServerFile, islandReferenceServerFile]) {
    const [nested, flat] = entries.map((entry) => written(hamur, entry))
    expect(nested).not.toBe(flat)
    expect(await readFile(nested!, "utf8")).toContain(`"islands/cart/Item"`)
  }
})

test("#hamur/islands starts the runtime with the app's own library by name, imports no island entry, no app entry and no chunk graph, and imports the graph only when a chunk needs it", () => {
  const hamur = (dev: boolean) =>
    ({
      routes: [post],
      islands: [{ name: "Counter", key: "islands/Counter", file: "/app/app/islands/Counter.tsx" }],
      adapter: adapter("react", import.meta.path),
      options: { dev, rootDir: "/app", islands: true },
    }) as unknown as HamurContext
  const text = islandsRuntimeModule(hamur(false))
  expect(text).not.toContain(`import "#hamur/chunk-graph";`)
  expect(text).toContain(`import "#hamur/reroute";`)
  expect(text).toContain(
    `startIslands({ libraries: ["react"], appLibraries: ["react"], baseURL: app.baseURL, buildAssetsDir: app.buildAssetsDir, trailingSlash: app.trailingSlash, cdnURL: app.cdnURL, chunkGraph: () => import(${JSON.stringify(join(import.meta.dir, "../runtime/island-chunk-graph.ts"))}), viewTransition: app.viewTransition });`,
  )
  expect(text).not.toContain(import.meta.path)
  expect(text).not.toContain("client-entry")
  expect(islandsRuntimeModule(hamur(true))).not.toContain("chunk-graph")
})

test("#hamur/islands sets the config swaps and navigateTo read only when it is not the default, so any other entry does not grow", () => {
  const entry = (app?: object) =>
    islandsRuntimeModule({
      routes: [post],
      islands: [{ name: "Counter", key: "islands/Counter", file: "/app/app/islands/Counter.tsx" }],
      adapter: adapter("react", import.meta.path),
      options: { dev: false, rootDir: "/app", islands: true, app },
    } as unknown as HamurContext)
  expect(
    entry({
      routeAnnouncer: { politeness: "polite" },
      linkProtocols: ["https", "HTTP", "mailto", "tel", "sms"],
    }),
  ).toBe(entry())
  expect(entry({ routeAnnouncer: false })).toContain("setIslandPageConfig({ routeAnnouncer: app.routeAnnouncer });")
  expect(entry({ routeAnnouncer: { politeness: "assertive" } })).toContain("setIslandPageConfig(")
  expect(entry({ linkProtocols: ["https"] })).toContain("setLinkProtocols(app.linkProtocols);")
})

test("#hamur/islands runs the app's plugins when one runs in the browser", () => {
  const withPlugins = (plugins: HamurContext["plugins"]) =>
    islandsRuntimeModule({
      routes: [post],
      islands: [{ name: "Counter", key: "islands/Counter", file: "/app/app/islands/Counter.tsx" }],
      adapter: adapter("react", import.meta.path),
      options: { dev: false, rootDir: "/app", islands: true },
      plugins,
    } as unknown as HamurContext)
  const client = withPlugins([
    { src: "/app/app/plugins/a.server.ts", mode: "server" },
    { src: "/app/app/plugins/b.ts" },
  ])
  expect(client).toContain(`import plugins from "#hamur/plugins";`)
  expect(client).toContain("viewTransition: app.viewTransition, plugins });")
  const server = withPlugins([{ src: "/app/app/plugins/a.server.ts", mode: "server" }])
  expect(server).not.toContain("#hamur/plugins")
  expect(server).not.toContain("plugins });")
})

test("#hamur/islands names the plugins that add a link resolver, by the file addAppPlugin returns", () => {
  const text = islandsRuntimeModule({
    routes: [post],
    islands: [{ name: "Counter", key: "islands/Counter", file: "/app/app/islands/Counter.tsx" }],
    adapter: adapter("react", import.meta.path),
    options: { dev: false, rootDir: "/app", islands: true },
    plugins: [
      { src: "/app/modules/i18n/plugin.ts", mode: "all", islands: { files: [], links: true } },
      { src: "/app/modules/seo/plugin.ts", mode: "all", islands: { files: [], links: false } },
    ],
  } as unknown as HamurContext)
  expect(text).toContain(`setLinkPlugins(["modules/i18n/plugin.ts"]);`)
})

test("the island plugin table gives each client plugin the islands whose input graph reaches one of its files", () => {
  const hamur = {
    routes: [post],
    adapter: adapter("react", import.meta.path),
    options: { dev: false, rootDir: resolve("/app"), islands: true },
    islands: [
      { name: "Static", key: "islands/Static", file: resolve("/app/app/islands/Static.tsx") },
      { name: "Lazy", key: "islands/Lazy", file: resolve("/app/app/islands/Lazy.tsx") },
      { name: "Plain", key: "islands/Plain", file: resolve("/app/app/islands/Plain.tsx") },
      {
        name: "html/Clock",
        key: "islands/html/Clock",
        file: resolve("/app/app/islands/html/Clock.ts"),
        library: "html",
      },
    ],
    islandLibraries: [{ ...adapter("html", import.meta.path), islandApp: false }],
    plugins: [
      { src: resolve("/app/app/plugins/everywhere.ts") },
      {
        src: resolve("/app/modules/i18n/plugin.ts"),
        mode: "all",
        payload: ["i18n"],
        islands: { files: [resolve("/app/modules/i18n/bind.ts")], links: true },
      },
      {
        src: resolve("/app/modules/seo/plugin.ts"),
        mode: "all",
        islands: { files: [resolve("/app/modules/seo/store.ts")], links: false },
      },
      { src: resolve("/app/modules/quiet/plugin.ts"), mode: "client", islands: { files: [], links: false } },
      { src: resolve("/app/modules/auth/plugin.ts"), mode: "server" },
    ],
  } as unknown as HamurContext
  const input = (imports: Array<Record<string, unknown>> = []) => ({ bytes: 1, imports })
  const output = (entryPoint: string) => ({ bytes: 1, inputs: {}, imports: [], exports: [], entryPoint })
  const metafile = {
    inputs: {
      [resolve("/app/app/islands/Static.tsx")]: input([
        { path: resolve("/app/modules/i18n/react.ts"), kind: "import-statement" },
      ]),
      [resolve("/app/modules/i18n/react.ts")]: input([
        { path: resolve("/app/modules/i18n/index.ts"), kind: "import-statement" },
      ]),
      [resolve("/app/modules/i18n/index.ts")]: input([
        { path: resolve("/app/modules/i18n/bind.ts"), kind: "import-statement" },
      ]),
      [resolve("/app/modules/i18n/bind.ts")]: input(),
      [resolve("/app/app/islands/Lazy.tsx")]: input([
        {
          path: "./chunk-x.js",
          kind: "dynamic-import",
          external: true,
          entryPoint: resolve("/app/node_modules/schema/index.ts"),
        },
      ]),
      [resolve("/app/node_modules/schema/index.ts")]: input([
        { path: resolve("/app/modules/seo/store.ts"), kind: "import-statement" },
      ]),
      [resolve("/app/modules/seo/store.ts")]: input(),
      [resolve("/app/app/islands/Plain.tsx")]: input([{ path: "react", kind: "import-statement", external: true }]),
      [resolve("/app/app/islands/html/Clock.ts")]: input([
        { path: resolve("/app/modules/seo/store.ts"), kind: "import-statement" },
      ]),
      [resolve("/app/app/plugins/everywhere.ts")]: input(),
      [resolve("/app/modules/i18n/plugin.ts")]: input([
        { path: resolve("/app/modules/i18n/bind.ts"), kind: "import-statement" },
      ]),
      [resolve("/app/modules/seo/plugin.ts")]: input([
        { path: resolve("/app/modules/seo/store.ts"), kind: "import-statement" },
      ]),
      [resolve("/app/modules/quiet/plugin.ts")]: input(),
    },
    outputs: {
      "./a.js": output(resolve("/app/app/plugins/everywhere.ts")),
      "./b.js": output(resolve("/app/modules/i18n/plugin.ts")),
      "./c.js": output(resolve("/app/modules/seo/plugin.ts")),
      "./d.js": output(resolve("/app/modules/quiet/plugin.ts")),
      "./e.js": output(resolve("/app/app/islands/Static.tsx")),
    },
  } as unknown as Bun.BuildMetafile
  expect(islandPluginTable(hamur, metafile, "/_hamur/")).toEqual([
    { file: "app/plugins/everywhere.ts", payload: [], js: ["/_hamur/a.js"] },
    {
      file: "modules/i18n/plugin.ts",
      payload: ["i18n"],
      js: ["/_hamur/b.js"],
      keys: ["islands/Static"],
      links: true,
    },
    { file: "modules/seo/plugin.ts", payload: [], js: ["/_hamur/c.js"], keys: ["islands/Lazy"] },
    { file: "modules/quiet/plugin.ts", payload: [], js: ["/_hamur/d.js"], keys: [] },
  ])
  expect(
    islandPluginTable(
      { ...hamur, plugins: [{ src: resolve("/app/modules/auth/plugin.ts"), mode: "server" }] },
      metafile,
      "/",
    ),
  ).toEqual([])
})

test("the client build's island entries are each island file, each built-in directive module, the swap module, the islands' app and the chunk graph module, only when islands are built", () => {
  const hamur = (islands: boolean) =>
    ({
      routes: [islands ? post : about],
      islands: [{ name: "Counter", key: "islands/Counter", file: "/app/app/islands/Counter.tsx" }],
      adapter: adapter("react", import.meta.path),
      options: { rootDir: "/app", islands },
    }) as unknown as HamurContext
  const entries = islandChunkEntries(hamur(true))
  expect(entries.map((entry) => entry.key)).toEqual([
    "islands/Counter",
    "island-libraries/react",
    "island-directives/idle",
    "island-directives/visible",
    "island-directives/interaction",
    "island-directives/media",
    "island-directives/time",
    "swap",
    "island-app",
    "chunk-graph",
    "island-waiting",
    "replay-taps",
  ])
  for (const entry of entries.slice(1)) expect(existsSync(entry.file), entry.file).toBe(true)
  expect(islandChunkEntries(hamur(false))).toEqual([])
})

test("a module's directive is a client entry under its directive chunk key, and the server entry names it", () => {
  const hamur = {
    routes: [post],
    islands: [{ name: "Counter", key: "islands/Counter", file: "/app/app/islands/Counter.tsx" }],
    adapter: adapter("react", import.meta.path),
    options: { rootDir: "/app", islands: true },
  } as unknown as HamurContext
  expect(islandDirectivesOption(hamur)).toEqual([])
  kitState(hamur).islandDirectives.push({ name: "hover", entry: "/mod/hover.ts", module: "hover" })
  expect(islandChunkEntries(hamur).at(-1)).toEqual({ key: "island-directives/hover", file: "/mod/hover.ts" })
  expect(islandDirectivesOption(hamur)).toEqual(['islandDirectives: ["hover"]'])
  expect(islandChunkEntries({ ...hamur, routes: [about] } as HamurContext)).toEqual([])
})

test("#hamur/islands of an app whose islands are all of second libraries lists only those, and the app's own library has no chunk", () => {
  const hamur = {
    routes: [post],
    adapter: adapter("react", "/x/react-island.ts"),
    options: { dev: false, rootDir: "/app", islands: true },
    islands: [
      {
        name: "svelte/Like",
        key: "islands/svelte/Like",
        file: "/app/app/islands/svelte/Like.svelte",
        library: "svelte",
      },
    ],
    islandLibraries: [adapter("svelte", import.meta.path), { ...adapter("vue", "/x/vue-island.ts") }],
  } as unknown as HamurContext
  const text = islandsRuntimeModule(hamur)
  expect(text).toContain(
    `startIslands({ libraries: ["svelte"], appLibraries: ["svelte"], baseURL: app.baseURL, buildAssetsDir: app.buildAssetsDir, trailingSlash: app.trailingSlash, cdnURL: app.cdnURL, chunkGraph: () => import(${JSON.stringify(join(import.meta.dir, "../runtime/island-chunk-graph.ts"))}), viewTransition: app.viewTransition });`,
  )
  expect(text).not.toContain(import.meta.path)
  expect(text).not.toContain("react-island")
  expect(ownIslandLibrary(hamur)).toEqual([])
})

test("each used second library's island entry is a chunk entry beside the islands, after the islands runtime", async () => {
  const { rootDir } = await appWith("")
  const island = {
    name: "svelte/Like",
    key: "islands/svelte/Like",
    file: "/app/app/islands/svelte/Like.svelte",
    library: "svelte",
  }
  const hamur = (routes: RouteRecord[], islands: boolean) =>
    ({
      options: { rootDir, buildDir: join(rootDir, ".hamur"), islands },
      adapter: adapter("react", "x"),
      routes,
      islands: [island],
      islandLibraries: [adapter("svelte", import.meta.path), adapter("vue", "/x/vue-island.ts")],
    }) as unknown as HamurContext
  for (const app of [hamur([post], true), hamur([about], false)]) {
    const entries = islandChunkEntries(app)
    expect(entries[0]).toEqual({ key: "islands-runtime", file: join(rootDir, ".hamur/islands/runtime-client.js") })
    expect(entries.filter((entry) => entry.key.startsWith("island-libraries/"))).toEqual([
      { key: "island-libraries/svelte", file: import.meta.path },
    ])
  }
  const runtime = await readFile(join(rootDir, ".hamur/islands/runtime-client.js"), "utf8")
  expect(runtime).toContain(`libraries: ["svelte"], appLibraries: ["svelte"]`)
  expect(runtime).toContain("trailingSlash: app.trailingSlash });")

  const production = hamur([about], false)
  const dev = {
    ...production,
    options: { ...production.options, dev: true, appId: "hamur" },
  } as unknown as HamurContext
  expect(await readFile(devIslandModulesFile(dev), "utf8")).toContain(
    `"islands-runtime": () => import("./runtime-client.js")`,
  )
  expect(await readFile(join(rootDir, ".hamur/islands/runtime-client.js"), "utf8")).toContain(
    "trailingSlash: app.trailingSlash }, __hamur_import);",
  )
})

test("islands-start is a chunk entry only where a foreign island's page may wait for an event with its client entry", async () => {
  const { rootDir } = await appWith("")
  const island = {
    name: "react/Like",
    key: "islands/react/Like",
    file: "/app/app/islands/react/Like.tsx",
    library: "react",
  }
  const keys = (given: Partial<HamurContext> = {}, dev = false) =>
    islandChunkEntries({
      options: {
        rootDir,
        buildDir: join(rootDir, ".hamur"),
        dev,
        app: { history: "browser" },
        server: {},
        experimental: {},
      },
      adapter: { ...adapter("qwik", "x"), resumes: true },
      routes: [about],
      islands: [island],
      islandLibraries: [adapter("react", import.meta.path)],
      plugins: [],
      ...given,
    } as unknown as HamurContext).map(({ key }) => key)
  expect(keys()).toContain("islands-start")
  expect(keys({ islands: [] })).toEqual([])
  expect(keys({}, true)).not.toContain("islands-start")
  expect(keys({ adapter: adapter("react", "x") })).not.toContain("islands-start")
  expect(keys({ plugins: [{ src: "/app/app/plugins/a.client.ts", mode: "client" }] })).not.toContain("islands-start")
})

test("the libraries whose islands read the islands' app leave out each one whose adapter sets islandApp: false", () => {
  const html = { ...adapter("html", import.meta.path), islandApp: false }
  const htmlApp = {
    routes: [post],
    adapter: html,
    options: { dev: false, rootDir: "/app", islands: true },
    islands: [{ name: "Counter", key: "islands/Counter", file: "/app/app/islands/Counter.ts" }],
  } as unknown as HamurContext
  expect(islandAppLibraries(htmlApp)).toEqual([])
  expect(islandsRuntimeModule(htmlApp)).toContain(`libraries: ["html"], appLibraries: []`)
  const reactApp = {
    routes: [post],
    adapter: adapter("react", import.meta.path),
    options: { dev: false, rootDir: "/app", islands: true },
    islands: [
      { name: "Counter", key: "islands/Counter", file: "/app/app/islands/Counter.tsx" },
      { name: "html/Clock", key: "islands/html/Clock", file: "/app/app/islands/html/Clock.ts", library: "html" },
    ],
    islandLibraries: [html],
  } as unknown as HamurContext
  expect(islandAppLibraries(reactApp)).toEqual(["react"])
  expect(islandsRuntimeModule(reactApp)).toContain(`libraries: ["react","html"], appLibraries: ["react"]`)
})

test("a second library's island server module imports that library's server entry and hands it to markIsland", async () => {
  const { hamur, rootDir } = await appWith("")
  const serverEntry = join(rootDir, "svelte-server.ts")
  await Bun.write(serverEntry, "export {};\n")
  const withLibrary = { ...hamur, islandLibraries: [{ ...adapter("svelte"), serverEntry }] } as unknown as HamurContext
  const file = join(rootDir, "app/islands/svelte/Like.svelte")
  const module = islandServerFile(withLibrary, {
    name: "svelte/Like",
    key: "islands/svelte/Like",
    file,
    library: "svelte",
  })
  const text = await readFile(module, "utf8")
  const imported = /^import \* as library from ("\.[^"]+");$/m.exec(text)?.[1]
  expect(imported && realpathSync(resolve(dirname(module), JSON.parse(imported)))).toBe(realpathSync(serverEntry))
  expect(text).toContain(`export default markIsland(component, "islands/svelte/Like", "svelte", library);`)
})

test("each island of a library folder gets a reference module that names its chunk key and library, the framework's own none", async () => {
  const { hamur, rootDir } = await appWith("")
  const app = {
    ...hamur,
    islands: [
      { name: "Counter", key: "islands/Counter", file: join(rootDir, "app/islands/Counter.tsx") },
      {
        name: "solid/Chart",
        key: "islands/solid/Chart",
        file: join(rootDir, "app/islands/solid/Chart.tsx"),
        library: "solid",
      },
    ],
  } as unknown as HamurContext
  writeIslandReferences(app)
  expect(await readFile(join(rootDir, ".hamur/islands/solid/Chart.ts"), "utf8")).toBe(
    `import { islandReference } from "hamur/adapter";\n\nexport default islandReference("islands/solid/Chart", "solid");\n`,
  )
  expect(existsSync(join(rootDir, ".hamur/islands/Counter.ts"))).toBe(false)
})
