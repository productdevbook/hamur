import { afterEach, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { addRouteMiddleware, defineModule } from "../kit/index.ts"
import { createContext } from "./context.ts"
import { routeRulesSource, startTriggerSource } from "./modules/server-entry.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const KIT = join(import.meta.dir, "../kit/index.ts")

let app: FakeApp | undefined
afterEach(() => app?.cleanup())

test("the production client entry starts only when loadAppModules returned the app modules; the dev entry imports them statically", async () => {
  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  const production = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/client-entry", "client")
  expect(production).toContain(`const modules = await loadAppModules(() => import("#hamur/app-modules"));`)
  expect(production).toMatch(
    /\nif \(modules\) start\(\{\n[^]*\n  middleware: modules\.middleware,\n  plugins: modules\.plugins,\n  errorPage: modules\.errorPage,\n/,
  )
  expect(production).not.toContain(`await import("#hamur/app-modules")`)
  const dev = await (await createContext({ rootDir: app.root, dev: true })).vfs.source("#hamur/client-entry", "client")
  expect(dev).not.toContain("loadAppModules")
  expect(dev).not.toContain("#hamur/app-modules")
  expect(dev).toMatch(/\nstart\(\{\n[^]*\n  middleware,\n  plugins,\n  errorPage,\n/)
})

test("the client entry's first statement holds the clicks only when the adapter's client entry exports hydrationCanBeAborted", async () => {
  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  const plain = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/client-entry", "client")
  expect(plain).not.toContain("holdClicks")
  expect(plain).not.toContain("  clicks,\n")
  await app.write(
    "node_modules/@hamur/adapter-fake/client.js",
    "export const hydrate = () => {}; export const mount = () => {}; export const update = () => {}; export const hydrationCanBeAborted = true;",
  )
  for (const dev of [false, true]) {
    const entry = await (await createContext({ rootDir: app.root, dev })).vfs.source("#hamur/client-entry", "client")
    expect(entry.split("\n").find((line) => line !== "" && !line.startsWith("import "))).toBe(
      "const clicks = holdClicks(app.baseURL, false);",
    )
    expect(entry).toContain(
      dev ? "import { holdClicks, start } from " : "import { holdClicks, loadAppModules, start } from ",
    )
    expect(entry).toContain("  paths,\n  clicks,\n")
    if (!dev)
      expect(entry).toContain(`const modules = await loadAppModules(() => import("#hamur/app-modules"), clicks);`)
  }
})

const RESUMING_ADAPTER = `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [], resumes: true };`

test("a resumable adapter's build entry passes resumes, exports started and takes the trigger's held clicks; the error page is a loader; the server entry gets resumes and the trigger; hamur dev leaves them out", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/error.ts": "export default () => 'oops';\n",
  })
  await app.write("node_modules/@hamur/adapter-fake/adapter.js", RESUMING_ADAPTER)
  const hamur = await createContext({ rootDir: app.root })
  const entry = await hamur.vfs.source("#hamur/client-entry", "client")
  expect(entry).toContain("\nexport const started = modules && start({\n")
  expect(entry).toContain("}).catch((error) => (console.error(error), Promise.reject(error)));")
  expect(entry).toContain("\nconst clicks = self.__hamur_start?.clicks;\n")
  expect(entry).not.toContain("restoreScrollEarly")
  expect(entry).toContain(`const modules = await loadAppModules(() => import("#hamur/app-modules"), clicks);`)
  expect(entry).toContain("  clicks,\n  resumes: true,\n")
  expect(entry).not.toContain("holdClicks")
  expect(await hamur.vfs.source("#hamur/app-modules", "client")).toContain(
    `export const errorPage = () => import("#hamur/error-page");`,
  )
  hamur.entryImports = ["#hamur-chunk/a"]
  const server = await hamur.vfs.source("#hamur/server-entry", "server")
  expect(server).toContain("  resumes: true,\n")
  expect(server).toContain(
    `  startTrigger: ${JSON.stringify(startTriggerSource())},\n  entryImports: ["#hamur-chunk/a"],\n`,
  )
  const dev = await createContext({ rootDir: app.root, dev: true })
  const devEntry = await dev.vfs.source("#hamur/client-entry", "client")
  expect(devEntry).not.toContain("resumes")
  expect(devEntry).not.toContain("started")
  expect(await dev.vfs.source("#hamur/server-entry", "server")).not.toContain("startTrigger")
})

test("a build's server entry turns the render preload on for a resumable adapter that reports render imports; hamur dev and an adapter without them leave it off", async () => {
  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  await app.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    RESUMING_ADAPTER.replace("resumes: true", "resumes: true, renderImports: () => ({})"),
  )
  const server = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/server-entry", "server")
  expect(server).toContain("  renderPreload: true,\n")
  const dev = await (await createContext({ rootDir: app.root, dev: true })).vfs.source("#hamur/server-entry", "server")
  expect(dev).not.toContain("renderPreload")
  expect(dev).not.toContain("startTrigger")
  await app.cleanup()
  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  await app.write("node_modules/@hamur/adapter-fake/adapter.js", RESUMING_ADAPTER)
  const without = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/server-entry", "server")
  expect(without).toContain("startTrigger")
  expect(without).not.toContain("renderPreload")
})

test("with a client plugin a resumable adapter's entry starts on load, still resumed, and the server writes no trigger", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/plugins/track.client.ts": "export default () => {};\n",
  })
  await app.write("node_modules/@hamur/adapter-fake/adapter.js", RESUMING_ADAPTER)
  const hamur = await createContext({ rootDir: app.root })
  const entry = await hamur.vfs.source("#hamur/client-entry", "client")
  expect(entry).toContain("\nif (modules) start({\n")
  expect(entry).toContain("}).catch((error) => console.error(error));")
  expect(entry).toContain("  resumes: true,\n")
  expect(entry).not.toContain("__hamur_start")
  expect(await hamur.vfs.source("#hamur/app-modules", "client")).toContain("export const errorPage = undefined;")
  hamur.entryImports = ["#hamur-chunk/a"]
  const server = await hamur.vfs.source("#hamur/server-entry", "server")
  expect(server).toContain("  resumes: true,\n")
  expect(server).not.toContain("startTrigger")
  expect(server).not.toContain("entryImports")
})

test("startTriggerSource is the minified startTrigger, a function expression with no export", () => {
  const source = startTriggerSource()
  expect(source).toStartWith("function startTrigger(")
  expect(source).not.toContain("\n")
  expect(typeof new Function(`return (${source})`)()).toBe("function")
})

test("#hamur/webmcp: the client entry imports it only with experimental.webmcp on and a tool scanned; the server module is empty", async () => {
  const search = `import { defineTool } from "hamur/app";\nexport default defineTool({ description: "d", execute: () => 1 });\n`
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/tools/search.ts": search,
    "app/tools/broken.ts": "export default 1;\n",
  })
  const off = await createContext({ rootDir: app.root })
  expect(off.tools).toEqual([])
  expect(await off.vfs.source("#hamur/client-entry", "client")).not.toContain("#hamur/webmcp")
  expect(await off.vfs.source("#hamur/webmcp", "client")).toBe("export default undefined;\n")
  await app.cleanup()

  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/tools/search.ts": search,
    "app/tools/a-first.ts": `import { defineTool } from "hamur/app";\nexport default defineTool({ name: "zeta", description: "d", execute: () => 1 });\n`,
  })
  const on = await createContext({ rootDir: app.root, overrides: { experimental: { webmcp: true } } })
  const entry = await on.vfs.source("#hamur/client-entry", "client")
  expect(entry).toContain(`import webmcp from "#hamur/webmcp";`)
  expect(entry).toContain("  paths,\n  webmcp,\n  head: app.head,\n")
  const client = await on.vfs.source("#hamur/webmcp", "client")
  expect(client).toContain("export default (app) => installTools(app, [")
  expect(client).toContain(
    `{ name: "zeta", load: () => import(${JSON.stringify(join(app.root, "app/tools/a-first.ts"))}) },`,
  )
  expect(client.indexOf(`"zeta"`)).toBeLessThan(client.indexOf(`"search"`))
  expect(await on.vfs.source("#hamur/webmcp", "server")).toBe("export default undefined;\n")
  await app.cleanup()

  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  const empty = await createContext({ rootDir: app.root, overrides: { experimental: { webmcp: true } } })
  expect(await empty.vfs.source("#hamur/client-entry", "client")).not.toContain("#hamur/webmcp")
  expect(await empty.vfs.source("#hamur/webmcp", "client")).toBe("export default undefined;\n")
})

const pageWith = (...names: string[]) =>
  `import { defineTool } from "hamur/app";\nexport default () => 'p';\nexport const tools = [${names.map((name) => `defineTool({ name: ${JSON.stringify(name)}, description: "d", execute: () => 1 })`).join(", ")}];\n`
const searchTool = `import { defineTool } from "hamur/app";\nexport default defineTool({ description: "d", execute: () => 1 });\n`

test("#hamur/webmcp holds the page-tool runtime only for an app with a page that exports tools", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/pages/posts.ts": pageWith("summarize"),
    "app/tools/search.ts": searchTool,
  })
  const on = await createContext({ rootDir: app.root, overrides: { experimental: { webmcp: true } } })
  expect(on.pageTools).toEqual([{ route: "posts", file: join(app.root, "app/pages/posts.ts"), names: ["summarize"] }])
  const client = await on.vfs.source("#hamur/webmcp", "client")
  expect(client).toContain("import { installTools, registerPageTools }")
  expect(client).toContain(`"posts": () => import(${JSON.stringify(join(app.root, "app/pages/posts.ts"))}),`)
  expect(await on.vfs.source("#hamur/webmcp", "server")).toBe("export default undefined;\n")
  const off = await createContext({ rootDir: app.root })
  expect(off.pageTools).toEqual([])
  expect(await off.vfs.source("#hamur/webmcp", "client")).toBe("export default undefined;\n")
  await app.cleanup()

  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n", "app/tools/search.ts": searchTool })
  const none = await createContext({ rootDir: app.root, overrides: { experimental: { webmcp: true } } })
  expect(none.pageTools).toEqual([])
  expect(await none.vfs.source("#hamur/webmcp", "client")).not.toContain("registerPageTools")
  await app.cleanup()

  app = await createApp({ "app/pages/index.ts": pageWith("only") })
  const pagesOnly = await createContext({ rootDir: app.root, overrides: { experimental: { webmcp: true } } })
  expect(await pagesOnly.vfs.source("#hamur/client-entry", "client")).toContain(`import webmcp from "#hamur/webmcp";`)
})

test("a page tool named like an app tool, or twice in one page, fails the build", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/pages/posts/[id].ts": pageWith("search"),
    "app/tools/search.ts": searchTool,
  })
  await expect(createContext({ rootDir: app.root, overrides: { experimental: { webmcp: true } } })).rejects.toThrow(
    'app/pages/posts/[id].ts: HAMUR_E1120 page tool "search" has the name of app/tools/search.ts',
  )
  await createContext({ rootDir: app.root })
  await app.cleanup()

  app = await createApp({ "app/pages/index.ts": pageWith("summarize-post", "summarize-post") })
  await expect(createContext({ rootDir: app.root, overrides: { experimental: { webmcp: true } } })).rejects.toThrow(
    'app/pages/index.ts: HAMUR_E1121 two page tools named "summarize-post"',
  )
})

test("a broken file in app/tools does not fail createContext with the flag off, and fails it with the flag on", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/tools/broken.ts": "export default 1;\n",
  })
  await createContext({ rootDir: app.root })
  await expect(createContext({ rootDir: app.root, overrides: { experimental: { webmcp: true } } })).rejects.toThrow(
    "app/tools/broken.ts must export default defineTool({ … })",
  )
})

test("#hamur/middleware lists the modules' middleware for every route and no app/middleware file", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/middleware/auth.ts": "export default () => {};\n",
    "modules/track.ts": "export default () => {};\n",
  })
  const track = join(app.root, "modules/track.ts")
  const module = defineModule({ setup: () => addRouteMiddleware({ path: track, global: true }) })
  const source = await (
    await createContext({ rootDir: app.root, overrides: { use: [module()] } })
  ).vfs.source("#hamur/middleware", "client")
  expect(source).toMatch(
    /^export default \[\n  \{ name: "[^"]*modules\/track\.ts", load: \(\) => import\("[^"]*modules[\\/]+track\.ts"\) \},\n\];\n$/,
  )
  const bare = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/middleware", "server")
  expect(bare).toBe("export default [];\n")
})

test("#hamur/middleware lists the root _meta.ts of the app's first pages folder and of a layer, app first, and a route names its folder configs", async () => {
  app = await createApp(
    {
      "app/pages/index.ts": "export default () => 'home';\n",
      "app/pages/_meta.ts": "export const meta = {};\n",
      "app/pages/admin/x.ts": "export default () => 'x';\n",
      "app/pages/admin/_meta.ts": "export const meta = {};\n",
      "app/more/_meta.ts": "export const meta = {};\n",
      "app/more/more.ts": "export default () => 'more';\n",
      "layers/base/hamur.config.ts":
        "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));\n",
      "layers/base/app/pages/from-layer.ts": "export default () => 'layer';\n",
      "layers/base/app/pages/_meta.mts": "export const meta = {};\n",
    },
    `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", dir: { pages: ["pages", "more"] }, use: [base()] }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const entry = (file: string) =>
    new RegExp(
      `^  \\{ name: "${file}", meta: true, load: \\(\\) => import\\(".*[\\\\/]${file.replaceAll("/", String.raw`[\\/]+`)}"\\) \\},$`,
    )
  for (const target of ["client", "server"] as const) {
    const lines = (await hamur.vfs.source("#hamur/middleware", target)).split("\n")
    expect(lines).toHaveLength(5)
    expect(lines[1]).toMatch(entry("app/pages/_meta\\.ts"))
    expect(lines[2]).toMatch(entry("layers/base/app/pages/_meta\\.mts"))
  }
  const routes = await hamur.vfs.source("#hamur/routes", "client")
  expect(routes).toContain('folderConfigFiles: ["app/pages/_meta.ts","app/pages/admin/_meta.ts"]')
  expect(routes).toContain('folderConfigFiles: ["app/more/_meta.ts"]')
})

test("routeRulesSource writes a rule RegExp as a literal and everything else as JSON", () => {
  const rules = {
    "/api/**": {
      cors: { origin: [/^https:\/\/a\/b\.test$/i, "https://c.test"], exposeHeaders: ["x-total"] },
      headers: { "x-note": '"regexp:"' },
    },
    "/b": { cache: false as const },
  }
  const source = routeRulesSource(rules)
  expect(source).toContain("[/^https:\\/\\/a\\/b\\.test$/i,")
  const value = new Function(`return ${source};`)() as typeof rules
  expect(value).toEqual(rules)
  expect(value["/api/**"].cors.origin[0]).toBeInstanceOf(RegExp)
  expect(routeRulesSource({ "/x": { prerender: true } })).toBe(JSON.stringify({ "/x": { prerender: true } }))
})

test("#hamur/routes gives a route its pending component on both targets, the server's for a data-only page", async () => {
  app = await createApp({
    "app/pages/dash.ts": "export default ({ children }) => children;\n",
    "app/pages/dash/a.ts": "export default () => 'a';\n",
    "app/pages/dash/_pending.ts": "export default () => 'loading';\n",
  })
  const hamur = await createContext({ rootDir: app.root })
  const field = `pending: () => import(${JSON.stringify(join(app.root, "app/pages/dash/_pending.ts"))})`
  const client = await hamur.vfs.source("#hamur/routes", "client")
  expect(client).toContain(field)
  expect(client.split(field)).toHaveLength(2)
  expect((await hamur.vfs.source("#hamur/routes", "server")).split(field)).toHaveLength(2)
})

test("#hamur/router-options merges every layer's app/router.options.ts, the app's key winning; the client entry passes it, caseSensitive and the hash history", async () => {
  const options = (mark: string) => `export default { scrollBehavior: () => ({ type: "${mark}" }) };\n`
  app = await createApp(
    {
      "app/pages/index.ts": "export default () => 'home';\n",
      "app/router.options.ts": options("app"),
      "layers/base/hamur.config.ts":
        "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));\n",
      "layers/base/app/router.options.js": options("base"),
    },
    `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ssr: false, use: [base()], app: { history: "hash", caseSensitive: false } }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const merged = await hamur.vfs.source("#hamur/router-options", "client")
  expect(merged).toBe(
    [
      `import options0 from ${JSON.stringify(join(app.root, "layers/base/app/router.options.js"))};`,
      `import options1 from ${JSON.stringify(join(app.root, "app/router.options.ts"))};`,
      "export default Object.assign({}, options0, options1);",
      "",
    ].join("\n"),
  )
  const entry = await hamur.vfs.source("#hamur/client-entry", "client")
  expect(entry).toContain(`import routerOptions from "#hamur/router-options";`)
  expect(entry).toContain("import { hashHistory } from ")
  expect(entry).not.toContain("restoreScrollEarly")
  expect(entry).toContain(
    "  caseSensitive: app.caseSensitive,\n  scrollBehavior: routerOptions.scrollBehavior,\n  history: hashHistory(app.baseURL),\n",
  )
  expect(await hamur.vfs.source("#hamur/server-entry", "server")).not.toContain("router-options")
  expect(await hamur.vfs.source("#hamur/server-entry", "server")).toContain("  caseSensitive: app.caseSensitive,\n")
  await app.cleanup()

  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  const bare = await createContext({ rootDir: app.root })
  expect(await bare.vfs.source("#hamur/router-options", "client")).toBe("export default Object.assign({});\n")
  const bareEntry = await bare.vfs.source("#hamur/client-entry", "client")
  expect(bareEntry).not.toContain("hashHistory")
  expect(bareEntry).not.toContain("restoreScrollEarly")
})

test('under app.routeDiscovery "lazy" the client #hamur/routes holds the root and the dynamic first segments, the server every record, and only the lazy entry imports the route discovery with the segments that have a file', async () => {
  const pages = {
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/pages/[lang]/intro.ts": "export default () => 'intro';\n",
    "app/pages/blog/[slug].ts": "export default () => 'post';\n",
    "app/pages/about.ts": "export default () => 'about';\n",
  }
  app = await createApp(
    pages,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { routeDiscovery: "lazy" } }));`,
  )
  const lazy = await createContext({ rootDir: app.root })
  const client = await lazy.vfs.source("#hamur/routes", "client")
  expect(client).toContain('file: "app/pages/index.ts"')
  expect(client).toContain('file: "app/pages/[lang]/intro.ts"')
  expect(client).not.toContain("app/pages/blog/[slug].ts")
  expect(client).not.toContain("app/pages/about.ts")
  const server = await lazy.vfs.source("#hamur/routes", "server")
  for (const page of Object.keys(pages)) expect(server).toContain(JSON.stringify(join(app.root, page)))
  const chunks = await lazy.vfs.source("#hamur/route-chunks", "client")
  for (const page of Object.keys(pages))
    expect(chunks).toContain(`component: () => import(${JSON.stringify(join(app.root, page))})`)
  const entry = await lazy.vfs.source("#hamur/client-entry", "client")
  expect(entry).toContain("import { createRouteDiscovery } from ")
  expect(entry).toContain("  discoverRoutes: createRouteDiscovery,\n")
  expect(entry).toContain('  routeSegments: ["about","blog"],\n')
  expect(entry).not.toContain("#hamur/route-chunks")
  const dev = await createContext({ rootDir: app.root, dev: true })
  expect(await dev.vfs.source("#hamur/routes", "client")).toContain("app/pages/about.ts")
  expect(await dev.vfs.source("#hamur/client-entry", "client")).not.toContain("discoverRoutes")
  await app.cleanup()

  app = await createApp(pages)
  const initial = await createContext({ rootDir: app.root })
  expect(await initial.vfs.source("#hamur/routes", "client")).toContain('file: "app/pages/about.ts"')
  expect(await initial.vfs.source("#hamur/client-entry", "client")).not.toContain("discoverRoutes")
})

test("#hamur/reroute imports the highest layer's app/reroute.ts and registers it; without a file it is undefined; every entry imports it", async () => {
  const reroute = "export function input() {}\nexport function output() {}\n"

  app = await createApp(
    {
      "app/pages/index.ts": "export default () => 'home';\n",
      "app/reroute.ts": reroute,
      "layers/base/hamur.config.ts":
        "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));\n",
      "layers/base/app/reroute.ts": reroute,
    },
    `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ssr: false, use: [base()] }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const source = await hamur.vfs.source("#hamur/reroute", "client")
  expect(source).toContain(`import * as reroute from ${JSON.stringify(join(app.root, "app/reroute.ts"))};`)
  expect(source).toContain("setReroute(reroute);")
  expect(await hamur.vfs.source("#hamur/client-entry", "client")).toContain(`import "#hamur/reroute";`)
  expect(await hamur.vfs.source("#hamur/server-entry", "server")).toContain(`import "#hamur/reroute";`)
  await app.cleanup()

  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  expect(await (await createContext({ rootDir: app.root })).vfs.source("#hamur/reroute", "server")).toBe(
    "export default undefined;\n",
  )
})

test("app/reroute.ts that exports neither input nor output, or exports load, fails the build naming the file", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/reroute.ts": "export const x = 1;\n",
  })
  await expect((await createContext({ rootDir: app.root })).vfs.source("#hamur/reroute", "client")).rejects.toThrow(
    "HAMUR_E1435 app/reroute.ts exports neither input nor output",
  )
  await app.cleanup()

  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/reroute.ts": "export function input() {}\nexport function load() {}\n",
  })
  await expect((await createContext({ rootDir: app.root })).vfs.source("#hamur/reroute", "client")).rejects.toThrow(
    "HAMUR_E1434 app/reroute.ts exports load; it exports input and output only",
  )
})

test("the client entry imports a client feature and hands it to start in features only when the config turns it on; dev always has the route-rule app options, intercepting routes, pending components, loads and server-only pages", async () => {
  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  const files = [
    "app/transition.ts",
    "app/view-transition.ts",
    "app/keepalive.ts",
    "app/offline-retry.ts",
    "shared/route-rules.ts",
    "app/navigator/refresh.ts",
    "app/navigator/shallow.ts",
    "app/navigator/intercept.ts",
    "app/navigator/pending.ts",
    "app/page-scripts.ts",
    "app/navigator/loaders.ts",
    "app/navigator/loads.ts",
    "app/navigator/reads-chunk.ts",
    "app/navigator/reads.ts",
    "app/server-component.ts",
    "app/navigator/document-routes.ts",
  ]
  const off = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/client-entry", "client")
  for (const file of files) expect({ file, imported: off.includes(file) }).toEqual({ file, imported: false })
  expect(off).not.toContain("features:")
  const dev = await (await createContext({ rootDir: app.root, dev: true })).vfs.source("#hamur/client-entry", "client")
  expect(dev).toContain(
    `import { matchAppRule as routeRulesFeature } from ${JSON.stringify(join(import.meta.dir, "../shared/route-rules.ts"))};`,
  )
  expect(dev).toContain(
    "  features: { routeRules: { matchAppRule: routeRulesFeature }, intercepts: interceptsFeature, pendingComponents: pendingComponentsFeature, loaders: loadersFeature, loads: loadsFeature, readsChunk: readsChunkFeature, reads: readsFeature, serverHTML: serverHTMLFeature, documentRoutes: documentRoutesFeature },\n",
  )
  const on = await (
    await createContext({
      rootDir: app.root,
      overrides: {
        app: {
          pageTransition: { name: "page" },
          viewTransition: true,
          keepalive: true,
          data: { refreshOnFocus: 5000 },
          offlineRetry: true,
        },
        routeRules: { "/legal": { scripts: false } },
      },
    })
  ).vfs.source("#hamur/client-entry", "client")
  for (const [name, file] of [
    ["transitions", "transition.ts"],
    ["viewTransitions", "view-transition.ts"],
    ["keepAlive", "keepalive.ts"],
    ["offlineRetry", "offline-retry.ts"],
    ["refresh", "navigator/refresh.ts"],
  ]) {
    expect(on).toContain(`import * as ${name}Feature from ${JSON.stringify(join(import.meta.dir, "../app", file!))};`)
  }
  expect(on).toContain(
    "  offlineRetry: true,\n  features: { transitions: transitionsFeature, viewTransitions: viewTransitionsFeature, keepAlive: keepAliveFeature, offlineRetry: offlineRetryFeature, routeRules: { matchAppRule: routeRulesFeature }, refresh: refreshFeature },\n",
  )
  expect(on).not.toContain("navigator/shallow.ts")
  const layoutOnly = await (
    await createContext({
      rootDir: app.root,
      overrides: { app: { layoutTransition: { name: "layout" }, viewTransition: { enabled: false } } },
    })
  ).vfs.source("#hamur/client-entry", "client")
  expect(layoutOnly).toContain("  features: { transitions: transitionsFeature },\n")
})

test("the client entry imports the navigator's refresh with each config switch that refreshes but not for staleReload, and its intercepting routes and pending components only when the route tree has one", async () => {
  app = await createApp({ "app/pages/index.ts": "export default () => 'home';\n" })
  const clientEntry = async (rootDir: string, overrides?: Record<string, unknown>) =>
    (await createContext({ rootDir, ...(overrides ? { overrides } : {}) })).vfs.source("#hamur/client-entry", "client")
  for (const data of [{ refreshOnFocus: 1000 }, { refreshOnReconnect: true }])
    expect({
      data,
      features: (await clientEntry(app.root, { app: { data } })).match(/ {2}features: .*\n/)?.[0],
    }).toEqual({
      data,
      features: "  features: { refresh: refreshFeature },\n",
    })
  expect(
    await clientEntry(app.root, { app: { data: { refreshOnFocus: false, refreshOnReconnect: false } } }),
  ).not.toContain("features:")
  expect(await clientEntry(app.root, { app: { data: { staleReload: "background" } } })).not.toContain("features:")
  await app.cleanup()

  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/pages/feed.ts": "export default () => 'feed';\n",
    "app/pages/feed/@modal/default.ts": "export default () => '';\n",
    "app/pages/feed/@modal/(..)photo/[id].ts": "export default () => 'modal';\n",
    "app/pages/photo/[id].ts": "export default () => 'photo';\n",
  })
  const intercepting = await clientEntry(app.root)
  expect(intercepting).toContain(
    `import * as interceptsFeature from ${JSON.stringify(join(import.meta.dir, "../app/navigator/intercept.ts"))};`,
  )
  expect(intercepting).toContain("  features: { intercepts: interceptsFeature },\n")
  await app.cleanup()

  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/pages/docs/slow.ts": "export default () => 'slow';\n",
    "app/pages/docs/slow.pending.ts": "export default () => 'loading';\n",
  })
  const pending = await clientEntry(app.root)
  expect(pending).toContain(
    `import * as pendingComponentsFeature from ${JSON.stringify(join(import.meta.dir, "../app/navigator/pending.ts"))};`,
  )
  expect(pending).toContain("  features: { pendingComponents: pendingComponentsFeature },\n")
})

test("the client entry imports what runs the loads where no server renders the first page", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/pages/index.load.ts": "export const load = () => 1;\n",
  })
  for (const [overrides, features] of [
    [{}, "{ loaders: loadersFeature }"],
    [{ app: { data: { refreshOnReconnect: true } } }, "{ refresh: refreshFeature, loaders: loadersFeature }"],
    [{ preset: "static" }, "{ loaders: loadersFeature }"],
    [{ preset: "static", ssr: false, app: { history: "hash" } }, "{ loaders: loadersFeature, loads: loadsFeature }"],
  ] as const) {
    const hamur = await createContext({ rootDir: app.root, overrides })
    const entry = await hamur.vfs.source("#hamur/client-entry", "client")
    expect({ overrides, features: entry.match(/ {2}features: (.*),\n/)?.[1] }).toEqual({ overrides, features })
  }
})

describe("the client entry imports the code that runs a load", () => {
  const HOME = { "app/pages/index.ts": "export default () => 'home';\n" }
  const LOAD = "export const load = () => 1;\n"
  const LAYER = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({}));`
  const withUse = (imported: string, use: string) =>
    `import ${use} from "${imported}";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [${use}()] }));`
  const cases: Array<[string, Record<string, string>, string?]> = [
    ["a page's load file", { ...HOME, "app/pages/index.load.ts": LOAD }],
    [
      "the load file of a child page",
      {
        ...HOME,
        "app/pages/docs.ts": "export default () => 'docs';\n",
        "app/pages/docs/a.ts": "export default () => 'a';\n",
        "app/pages/docs/a.load.ts": LOAD,
      },
    ],
    [
      "the load file of a page in a slot",
      {
        ...HOME,
        "app/pages/dash.ts": "export default () => 'dash';\n",
        "app/pages/dash/@team/index.ts": "export default () => 'team';\n",
        "app/pages/dash/@team/index.load.ts": LOAD,
      },
    ],
    [
      "a layout's load file",
      { ...HOME, "app/layouts/default.ts": "export default () => '';\n", "app/layouts/default.load.ts": LOAD },
    ],
    [
      "the load file of a layer's page",
      {
        ...HOME,
        "layers/base/hamur.config.ts": LAYER,
        "layers/base/app/pages/feed.ts": "export default () => 'feed';\n",
        "layers/base/app/pages/feed.load.ts": LOAD,
      },
      withUse("./layers/base/hamur.config.ts", "base"),
    ],
    [
      "the loader of a page a module adds",
      {
        ...HOME,
        "modules/extra/page.ts": "export default () => 'extra';\n",
        "modules/extra/data.ts": LOAD,
        "modules/extra.ts": `import { addPage, createResolver, defineModule } from ${JSON.stringify(KIT)};
const { resolve } = createResolver(import.meta.url);
export default defineModule({ meta: { name: "extra" }, setup() { addPage({ name: "extra", path: "/extra", file: resolve("./extra/page.ts"), loader: resolve("./extra/data.ts"), hasLoader: true, sharedLoader: true }); } });\n`,
      },
      withUse("./modules/extra.ts", "extra"),
    ],
  ]
  for (const [name, files, config] of cases)
    test(`for ${name}`, async () => {
      app = await createApp(files, config)
      const entry = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/client-entry", "client")
      expect(entry).toContain(
        `import * as loadersFeature from ${JSON.stringify(join(import.meta.dir, "../app/navigator/loaders.ts"))};`,
      )
      expect(entry).toContain(
        "app/pages/dash/@team/index.load.ts" in files
          ? "  features: { slots: slotsFeature, loaders: loadersFeature },\n"
          : "  features: { loaders: loadersFeature },\n",
      )
    })

  for (const [name, source, loads] of [
    ["a head beside its load", `${LOAD}export const head = () => ({ title: "Home" });\n`, true],
    ["a head it exports from another file", `${LOAD}export { head } from "../head.ts";\n`, true],
    ["everything of another file", `${LOAD}export * from "../head.ts";\n`, true],
    ["a load that only names head", 'export const load = () => ({ head: "Home" });\n', false],
  ] as const)
    test(`and ${loads ? "what runs it" : "not what runs it"} for a load file with ${name}`, async () => {
      app = await createApp({
        ...HOME,
        "app/pages/index.load.ts": source,
        "app/head.ts": `${LOAD}export const head = () => ({ title: "Home" });\n`,
      })
      const entry = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/client-entry", "client")
      expect(entry).toContain(`  features: { loaders: loadersFeature${loads ? ", loads: loadsFeature" : ""} },\n`)
    })
})

test("the client entry can fetch what runs the reads when a page or a layout has some the browser runs, and holds it where no server renders", async () => {
  const reading = (more = "") => `import { read } from "hamur/app";
import { getPost } from "#server";
export const reads = { post: read(getPost${more}) };
export default () => "";
`
  const server = {
    "server/posts.ts": `import { defineHandler } from "hamur/server";
export const getPost = defineHandler({ method: "GET", handler: () => 1 });
`,
    "server/index.ts": 'export { getPost } from "./posts.ts";\n',
  }
  const home = { "app/pages/index.ts": "export default () => 'home';\n" }
  const own = `import { read } from "hamur/app";
const loadStock = async () => 1;
export const reads = { stock: read(loadStock) };
export default () => "";
`
  const chunk = "{ readsChunk: readsChunkFeature }"
  for (const [files, overrides, features] of [
    [{ "app/pages/index.ts": reading() }, {}, chunk],
    [{ ...home, "app/layouts/default.ts": reading() }, {}, chunk],
    [{ "app/pages/index.ts": reading() }, { ssr: false }, "{ readsChunk: readsChunkFeature, reads: readsFeature }"],
    [{ "app/pages/index.ts": reading(", undefined, { lazy: true }") }, {}, chunk],
    [{ "app/pages/index.ts": own }, {}, chunk],
    [home, {}, undefined],
  ] as const) {
    app = await createApp({ ...server, ...files })
    const entry = await (
      await createContext({ rootDir: app.root, overrides })
    ).vfs.source("#hamur/client-entry", "client")
    expect({ files, features: entry.match(/ {2}features: (.*),\n/)?.[1] }).toEqual({ files, features })
    await app.cleanup()
  }
})

test("the client entry imports the code of a server-only page's navigation only when the route tree has one", async () => {
  app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/pages/terms.ts": "export const meta = { serverOnly: true };\nexport default () => 'terms';\n",
    "node_modules/@hamur/adapter-fake/adapter.js": `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [], serverComponent: { module: () => ({ contents: "", extension: ".ts" }) } };`,
  })
  const entry = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/client-entry", "client")
  expect(entry).toContain(
    `import * as serverHTMLFeature from ${JSON.stringify(join(import.meta.dir, "../app/server-component.ts"))};`,
  )
  expect(entry).toContain("  features: { serverHTML: serverHTMLFeature },\n")
})

test("a plugin from a package outside the root is named <package name>/<path inside the package>, and no production registry names a file by its absolute path", async () => {
  const outside = await realpath(await mkdtemp(join(tmpdir(), "hamur-kit-")))
  try {
    await mkdir(join(outside, "src/runtime"), { recursive: true })
    await writeFile(join(outside, "package.json"), JSON.stringify({ name: "@acme/kit", type: "module" }))
    await writeFile(join(outside, "src/runtime/plugin.ts"), "export default () => {};\n")
    app = await createApp(
      {
        "app/pages/index.ts": `import { read } from "hamur/app";\nconst loadHome = () => 1;\nexport const reads = { home: read(loadHome) };\nexport default () => 'home';\n`,
        "/api/hello": "export default () => 'hi';\n",
        "modules/kit.ts": `import { addAppPlugin, defineModule } from ${JSON.stringify(KIT)};\nexport default defineModule({ meta: { name: "kit" }, setup() { addAppPlugin(${JSON.stringify(join(outside, "src/runtime/plugin.ts"))}); } });\n`,
      },
      `import kit from "./modules/kit.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [kit()] }));`,
    )
    const hamur = await createContext({ rootDir: app.root })
    for (const target of ["client", "server"] as const) {
      expect(await hamur.vfs.source("#hamur/plugins", target)).toContain(
        `{ name: "plugin", file: "@acme/kit/src/runtime/plugin.ts", module: true, load: () => import(${JSON.stringify(join(outside, "src/runtime/plugin.ts"))}) },`,
      )
    }
    expect(await hamur.vfs.source("#hamur/routes", "server")).toContain(`file: "app/pages/index.ts"`)
    expect(await hamur.vfs.source("#hamur/server-routes", "server")).toContain(
      `"file":"server/handlers/route_api_hello.ts"`,
    )
    const modules = [
      ["#hamur/plugins", "client"],
      ["#hamur/plugins", "server"],
      ["#hamur/routes", "client"],
      ["#hamur/routes", "server"],
      ["#hamur/server-routes", "server"],
      ["#hamur/server-root", "server"],
      ["#hamur/params", "server"],
    ] as const
    for (const [id, target] of modules) {
      for (const field of (await hamur.vfs.source(id, target)).match(/"?(?:file|door)"?: ?"[^"]*"/g) ?? []) {
        expect(field).not.toContain(outside)
        expect(field).not.toContain(app.root)
      }
    }
  } finally {
    await rm(outside, { recursive: true, force: true })
  }
})
