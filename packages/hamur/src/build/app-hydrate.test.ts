import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { metaLiteralsChanged, readLiterals } from "../scan/page-meta.ts"
import { addBuildLogSink } from "../log/index.ts"
import { createContext, rescanSources } from "./context.ts"
import { standaloneHydrateChanged } from "./islands.ts"
import { pageComponentFile } from "./server-only-pages.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const ISLAND_ADAPTER = `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", islandEntry: "@hamur/adapter-fake/client", peers: [] };`
const page = (meta = "{}") => `export const meta = ${meta}; export default () => "page";`

async function context(files: Record<string, string>, config = "", adapter = ISLAND_ADAPTER, imports = "") {
  const app = await createApp(
    files,
    `import { defineModule } from "hamur/kit";
${imports}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { hydrate: "islands" }, ${config} }));`,
  )
  apps.push(app)
  if (adapter) await app.write("node_modules/@hamur/adapter-fake/adapter.js", adapter)
  return createContext({ rootDir: app.root })
}

const failure = (files: Record<string, string>, config?: string, adapter?: string) =>
  context(files, config, adapter).then(
    () => undefined,
    (error: unknown) => (error as Error).message,
  )

test("every page without meta.hydrate is an island page, and only the others keep their page file in the client", async () => {
  const hamur = await context({
    "app/pages/index.ts": page(),
    "app/pages/editor.ts": page('{ hydrate: "full", ssr: false }'),
    "app/pages/docs.ts": page(),
    "app/pages/docs/a.ts": page(),
    "app/pages/docs/live.ts": page('{ hydrate: "full" }'),
    "app/pages/_not-found.ts": page(),
  })
  expect(hamur.options.islands).toBe(true)
  const records = hamur.routes.flatMap((route) => [route, ...route.children])
  const left = records.filter((route) => pageComponentFile(hamur, route, "client") !== route.file)
  expect(
    records
      .filter((route) => route.islands)
      .map((route) => route.name)
      .sort(),
  ).toEqual(["docs", "docs-a", "index"])
  expect(left.map((route) => route.name).sort()).toEqual(["docs-a", "index"])
  expect(await hamur.vfs.source("#hamur/routes", "server")).toContain('export const notFoundHydrate = "islands";')
  expect(await hamur.vfs.source("#hamur/server-entry", "server")).toContain("\n  notFoundHydrate,\n")
  for (const target of ["client", "server"] as const)
    expect(await hamur.vfs.source("#hamur/config", target)).not.toContain('"hydrate"')
}, 60_000)

test("the error page's module says islands, its own meta kept, and says what it exports under full", async () => {
  const files = { "app/pages/index.ts": page(), "app/error.ts": page('{ title: "Broken" }') }
  expect(await (await context(files)).vfs.source("#hamur/error-page", "server")).toContain(
    'export const meta = { ...own, hydrate: "islands" };',
  )
  const full = { ...files, "app/error.ts": page('{ hydrate: "full" }') }
  expect(await (await context(full)).vfs.source("#hamur/error-page", "server")).toStartWith("export { default, meta }")
}, 60_000)

test("an adapter without an island entry fails, when every page is full too", async () => {
  expect(await failure({ "app/pages/index.ts": page('{ hydrate: "full" }') }, "", "")).toContain(
    'app.hydrate: "islands" needs islands, which the fake adapter does not render yet',
  )
}, 60_000)

const COPY = `defineModule({ setup(_, hamur) {
  hamur.hooks.hook("pages:extend", (routes) => {
    const copies = routes.map((route) => ({ ...route, name: route.name + "___en", path: "/en" + route.path }))
    routes.splice(0, routes.length, ...copies)
  })
} })()`

test("a copied record keeps what its page says", async () => {
  expect(await failure({ "app/pages/admin.ts": page("{ ssr: false }") }, `use: [${COPY}]`)).toContain(
    'app/pages/admin.ts is an island page by app.hydrate and needs ssr, but meta.ssr is false; set meta.hydrate: "full" on it',
  )
  const hamur = await context({ "app/pages/admin.ts": page('{ alias: "/a", hydrate: "full" }') }, `use: [${COPY}]`)
  expect(hamur.routes.map(({ name, islands }) => [name, islands])).toEqual([["admin___en", undefined]])
  expect(readLiterals(hamur.routes[0]!)).toEqual({ alias: ["/a"], hydrate: "full" })
}, 60_000)

const KIT = JSON.stringify(join(import.meta.dir, "../kit/index.ts"))

test("a record of addPage or app/routes.ts takes meta.hydrate and meta.ssr of its file, again on each scan", async () => {
  const files = {
    "app/pages/index.ts": page(),
    "app/screens/editor.ts": page('{ hydrate: "full", ssr: false }'),
    "app/screens/text.ts": page(),
    "app/screens/added.ts": page('{ hydrate: "full" }'),
    "app/routes.ts": `import { route } from ${KIT};\nexport default (scanned) => [...scanned, route("/editor", "screens/editor.ts"), route("/text", "screens/text.ts")];\n`,
    "modules/added.ts": `import { join } from "node:path";\nimport { addPage, defineModule } from ${KIT};\nexport default defineModule({ meta: { name: "added" }, setup(_, hamur) { addPage({ name: "added", path: "/added", file: join(hamur.options.srcDir, "screens/added.ts") }); } });\n`,
  }
  const hamur = await context(files, "use: [added()]", ISLAND_ADAPTER, 'import added from "./modules/added.ts"\n')
  const island = () => hamur.routes.filter((route) => route.islands).map((route) => route.name)
  expect(island()).toEqual(["index", "text"])
  const added = join(hamur.options.srcDir, "screens/added.ts")
  await Bun.write(added, page())
  expect(await metaLiteralsChanged(hamur.routes, [added])).toBe(true)
  await rescanSources(hamur)
  expect(island()).toEqual(["index", "added", "text"])
  await Bun.write(join(hamur.options.srcDir, "screens/editor.ts"), page("{ ssr: false }"))
  await expect(rescanSources(hamur)).rejects.toThrow("app/screens/editor.ts is an island page by app.hydrate")
}, 60_000)

test("an edit of meta.hydrate in the not-found or error page asks for a scan, another edit does not", async () => {
  const hamur = await context(
    { "app/pages/index.ts": page(), "app/pages/_not-found.ts": page(), "app/error.ts": page() },
    'islands: true, app: { hydrate: "full" }',
  )
  for (const [file, mode] of [
    [hamur.notFound!, "notFoundHydrate"],
    [hamur.errorPage!, "errorPageHydrate"],
  ] as const) {
    await Bun.write(file, page('{ title: "Edited" }'))
    expect(await standaloneHydrateChanged(hamur, [file])).toBe(false)
    await Bun.write(file, page('{ hydrate: "islands" }'))
    expect(await standaloneHydrateChanged(hamur, [file])).toBe(true)
    expect(await standaloneHydrateChanged(hamur, [join(hamur.options.srcDir, "pages/index.ts")])).toBe(false)
    await rescanSources(hamur)
    expect(hamur[mode]).toBe("islands")
    expect(await standaloneHydrateChanged(hamur, [file])).toBe(false)
    await Bun.write(file, page("{ hydrate: mode }"))
    expect(await standaloneHydrateChanged(hamur, [file])).toBe(true)
    await Bun.write(file, page())
    await rescanSources(hamur)
    expect(hamur[mode]).toBe("full")
  }
}, 60_000)

test("a module that sets app.hydrate turns islands on, and fails when the config turned them off", async () => {
  const module = 'app: {}, use: [defineModule({ setup(_, hamur) { hamur.options.app.hydrate = "islands" } })()]'
  const files = { "app/pages/index.ts": page() }
  const hamur = await context(files, module)
  expect(hamur.options.islands).toBe(true)
  expect(hamur.routes[0]!.islands).toBe(true)
  expect(await failure(files, `${module}, islands: false`)).toContain(
    'app.hydrate: "islands" needs islands, but islands is false',
  )
  expect(await failure(files, `${module}, ssr: false`)).toContain('app.hydrate: "islands" needs ssr, but ssr is false')
}, 60_000)

const ADMIN = "app/pages/admin.ts is an island page by app.hydrate and needs ssr, but "

const HINT = '; set meta.hydrate: "full" on it'

const SSR_OFF: Array<[string, Record<string, string>, string, string]> = [
  ["its meta", { "app/pages/admin.ts": page("{ ssr: false }") }, "", `${ADMIN}meta.ssr is false${HINT}`],
  ["its meta", { "app/pages/admin.ts": page('{ ssr: "data-only" }') }, "", `${ADMIN}meta.ssr is "data-only"${HINT}`],
  [
    "a function",
    { "app/pages/admin.ts": page("{ ssr: () => true }") },
    "",
    `${ADMIN}meta.ssr is not the literal true${HINT}`,
  ],
  [
    "its rules",
    { "app/pages/admin.ts": page("{ rules: { ssr: false } }") },
    "",
    `${ADMIN}meta.rules.ssr is false${HINT}`,
  ],
  [
    "a route rule",
    { "app/pages/admin.ts": page() },
    'routeRules: { "/admin": { ssr: false } }',
    `${ADMIN}a route rule sets ssr: false on /admin${HINT}`,
  ],
  [
    "a folder config",
    { "app/pages/admin/users.ts": page(), "app/pages/admin/_meta.ts": "export const meta = { ssr: false };" },
    "",
    `app/pages/admin/users.ts is an island page by app.hydrate and needs ssr, but meta.ssr of app/pages/admin/_meta.ts is false${HINT}`,
  ],
  [
    "a parent page",
    {
      "app/pages/admin.ts": page('{ hydrate: "full", ssr: false }'),
      "app/pages/admin/users.ts": page('{ hydrate: "islands" }'),
    },
    "",
    'meta.hydrate: "islands" in app/pages/admin/users.ts needs ssr, but meta.ssr of app/pages/admin.ts is false',
  ],
  [
    "its meta, below a parent island page",
    { "app/pages/docs.ts": page('{ hydrate: "islands" }'), "app/pages/docs/live.ts": page("{ ssr: false }") },
    "",
    `app/pages/docs/live.ts is an island page by app/pages/docs.ts and needs ssr, but meta.ssr is false${HINT}`,
  ],
]

test.each(SSR_OFF)(
  "ssr turned off by %s on an island page fails the build: %#",
  async (_, files, config, message) => {
    expect(await failure(files, config)).toContain(message)
  },
  60_000,
)

test("a page that exports tools under app.hydrate warns, and a full one does not", async () => {
  const tools = `${page()} export const tools = [];`
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    const hamur = await context(
      {
        "app/pages/search.ts": tools,
        "app/pages/full.ts": `${page('{ hydrate: "full" }')} export const tools = [];`,
      },
      "experimental: { webmcp: true }",
    )
    expect(hamur.pageTools.map((entry) => entry.route)).toEqual(["full"])
  } finally {
    remove()
  }
  const warnings = lines.filter((line) => line.includes("HAMUR_W1484"))
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toContain("app/pages/search.ts exports tools, but it is an island page")
}, 60_000)
