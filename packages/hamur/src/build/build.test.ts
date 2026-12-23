import { afterEach, expect, spyOn, test } from "bun:test"
import { readdir, readFile, rm, symlink } from "node:fs/promises"
import { join } from "node:path"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import {
  NOT_FOUND_DOCS,
  NOT_FOUND_FILES,
  NOT_FOUND_TEXTS,
  notFoundDocsConfig,
  serverCode,
} from "../../../../tests/utils/file-only.ts"
import { addRouteRules, defineModule } from "../kit/index.ts"
import { build } from "./build.ts"
import { listOutput } from "./report.ts"
import { serverBuilds } from "./shared.ts"
import { buildClient } from "./client.ts"
import type { BuildReport } from "./route-report.ts"
import { type BuildOutputs, createContext } from "./context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

let app: FakeApp | undefined
afterEach(() => app?.cleanup())

const publicFiles = {
  "public/robots.txt": "User-agent: *\n",
  "public/.env": "SECRET=1",
  "public/.DS_Store": "x",
  "public/.well-known/security.txt": "Contact: mailto:a@example.com\n",
  "public/.well-known/.hidden": "inside well-known",
  "public/a/ok.txt": "ok",
  "public/a/.hidden": "x",
  "public/.git/config": "[core]",
}

async function walk(dir: string, prefix = ""): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(join(dir, prefix), { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name
    found.push(...(entry.isDirectory() ? await walk(dir, path) : [path]))
  }
  return found
}

const OWN = [".well-known/.hidden", ".well-known/security.txt", "a/ok.txt", "robots.txt"]
const PUBLISHED = [
  ".well-known/.hidden",
  ".well-known/security.txt",
  "_payloads.json",
  "_version.json",
  "a/ok.txt",
  "robots.txt",
]

test("the build publishes no dotfile of public/ except below .well-known/, and warns once per skipped entry", async () => {
  app = await createApp(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...publicFiles },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const hamur = await createContext({ rootDir: app.root })
    await build(hamur)
    const skipped = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("is not published"))
    expect(skipped.toSorted()).toEqual(
      [".DS_Store", ".env", ".git", "a/.hidden"].map(
        (name) =>
          "[hamur] " +
          diagnostic(
            "HAMUR_W1185",
            `public/${name} is not published (dotfiles are skipped; only public/.well-known/ is)`,
          ),
      ),
    )

    const published = (await walk(join(app.root, ".output/public"))).filter((path) => !path.startsWith("_hamur/"))
    expect(published.toSorted()).toEqual(PUBLISHED)

    const table = (await Bun.file(join(app.root, ".output/server/public-assets.json")).json()) as {
      files: Record<string, unknown>
    }
    expect(Object.keys(table.files).filter((path) => !path.startsWith("_hamur/"))).toEqual(PUBLISHED)

    const source = await hamur.vfs.source("#hamur/client-paths", "client")
    const listed = (JSON.parse(source.replace(/^export default /, "").replace(/;\s*$/, "")) as { public: string[] })
      .public
    expect(listed).toEqual(OWN.map((path) => `/${path}`))
  } finally {
    warn.mockRestore()
  }
})

test("app.trailingSlash redirects the address of a prerendered page in the built server", async () => {
  app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/pages/about.ts": `export default () => "about";`,
      "app/pages/late.ts": `export default () => "late";`,
      "public/docs/index.html": "docs",
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", app: { trailingSlash: "redirect" }, prerender: { routes: ["/about"] } }));`,
  )
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  const { default: server } = (await import(join(app.root, ".output/server/index.mjs"))) as {
    default: { fetch(request: Request): Promise<Response> }
  }
  const answers = await Promise.all(
    ["/about", "/about/?a=1", "/late/", "/docs", "/docs/"].map(async (path) => {
      const answer = await server.fetch(new Request(`http://localhost${path}`))
      return [answer.status, answer.headers.get("location")]
    }),
  )
  expect(answers).toEqual([
    [200, null],
    [308, "/about?a=1"],
    [308, "/late"],
    [200, null],
    [200, null],
  ])
})

test("a rule a module adds in server:extend is on the built route's answer and in getRouteRules", async () => {
  app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "/m": `import { getRouteRules } from "hamur/server";\nexport default (event) => Response.json(getRouteRules(event));`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  await linkPackages(app.root)
  const module = defineModule({
    meta: { name: "rules" },
    setup(_options, hamur) {
      hamur.hooks.hook("server:extend", (routes) => {
        if (routes.some((route) => route.path === "/m")) addRouteRules({ "/m": { headers: { "x-m": "1" } } })
      })
    },
  })
  const hamur = await createContext({ rootDir: app.root, overrides: { use: [module()] } })
  await build(hamur)
  const server = await import(join(app.root, ".output/server/index.mjs"))
  const answer: Response = await server.default.fetch(new Request("http://localhost/m"))
  expect(answer.headers.get("x-m")).toBe("1")
  expect(await answer.json()).toEqual({ headers: { "x-m": "1" } })
}, 60_000)

test("a route rule naming a layout no file has fails the build", async () => {
  app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/admin/**": { appLayout: "wide" } } }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  await expect(build(hamur)).rejects.toThrow(
    'routeRules["/admin/**"].appLayout names "wide", which is not in app/layouts',
  )
}, 60_000)

test("a route rule with appMiddleware fails at load and names the folder config", async () => {
  app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/admin/**": { appMiddleware: ["auth"] } } }));`,
  )
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    'routeRules["/admin/**"].appMiddleware was removed; put the middleware in app/pages/admin/_meta.ts',
  )
}, 60_000)

const PHASE_NAMES = ["scan", "checks", "cache", "client", "server", "store", "prerender", "trim", "output"] as const

function expectPhases(report: BuildReport, from: number, to: number) {
  expect(Object.keys(report.phases)).toEqual([...PHASE_NAMES])
  let previous = -Infinity
  for (const name of PHASE_NAMES) {
    const { start, ms } = report.phases[name]
    expect(Number.isFinite(start) && Number.isFinite(ms), name).toBe(true)
    expect(ms, name).toBeGreaterThanOrEqual(0)
    expect(start, name).toBeGreaterThanOrEqual(previous)
    expect(start, name).toBeGreaterThanOrEqual(from - 0.11)
    expect(start + ms, name).toBeLessThanOrEqual(to + 0.11)
    previous = start
  }
}

test("an app built through a symlinked root, as macOS gives /tmp, names its files from the root", async () => {
  app = await createApp({
    "app/pages/index.ts": `import "../main.scss";\nexport default () => "home";`,
    "app/main.scss": `.a { color: red; }`,
  })
  const link = `${app.root}-link`
  await symlink(app.root, link)
  try {
    await expect(buildClient(await createContext({ rootDir: link }))).rejects.toThrow(
      "The client build failed:\napp/main.scss: HAMUR_E1426 Sass needs the @hamur/css module",
    )
  } finally {
    await rm(link, { force: true })
  }
})

const phaseApp = (build: string, preset = "bun") =>
  createApp(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", build: ${build} }));`,
  )

const reportFile = async (app: FakeApp) => Bun.file(join(app.root, ".output/report.json")).json()

test("build() writes .output/report.json as outputs.report, and listOutput does not list it", async () => {
  app = await phaseApp("{ cache: false }")
  const hamur = await createContext({ rootDir: app.root })
  const file = join(app.root, ".output/report.json")
  let seen: BuildReport | undefined
  hamur.hooks.hook("build:done", async ({ report }) => {
    seen = report
    expect(await Bun.file(file).text()).toBe(`${JSON.stringify(report, null, 2)}\n`)
  })
  const { report } = await build(hamur)
  expect(seen).toBe(report)
  expect(await walk(join(app.root, ".output"))).toContain("report.json")
  expect((await listOutput(hamur)).map((entry) => entry.file)).not.toContain("report.json")
}, 60_000)

test("the report times every build phase and says the cache is off", async () => {
  app = await phaseApp("{ cache: false }")
  const from = performance.now()
  const hamur = await createContext({ rootDir: app.root })
  const { report } = await build(hamur)
  expectPhases(report, from, performance.now())
  expect(report.cache).toBe("off")
  expect(report.phases.cache.ms).toBe(0)
  expect(report.phases.store.ms).toBe(0)
  expect(report.phases.trim.ms).toBe(0)
  expect(report.routes.map((route) => [route.path, route.serverModule])).toEqual([["/", true]])
}, 60_000)

test("with build.cache the first build is a miss that stores, the second a hit that builds nothing", async () => {
  app = await phaseApp("{ cache: true }")
  const missFrom = performance.now()
  const miss = (await build(await createContext({ rootDir: app.root }))).report
  expectPhases(miss, missFrom, performance.now())
  expect(miss.cache).toBe("miss")
  expect(await reportFile(app)).toEqual(miss)
  expect(miss.phases.store.ms).toBeGreaterThan(0)
  const hitFrom = performance.now()
  const hit = (await build(await createContext({ rootDir: app.root }))).report
  expectPhases(hit, hitFrom, performance.now())
  expect(hit.cache).toBe("hit")
  expect(await reportFile(app)).toEqual(hit)
  expect(hit.phases.cache.ms).toBeGreaterThan(0)
  expect([hit.phases.client.ms, hit.phases.server.ms, hit.phases.store.ms]).toEqual([0, 0, 0])
}, 60_000)

test("hamur generate's build has every phase too", async () => {
  app = await phaseApp("{ cache: false }", "static")
  const from = performance.now()
  const hamur = await createContext({ rootDir: app.root, generate: true })
  const { report } = await build(hamur)
  expectPhases(report, from, performance.now())
  expect(report.cache).toBe("off")
  expect(await reportFile(app)).toEqual(report)
}, 60_000)

const ABOUT = "about-page-text-only-the-page-module-has"

for (const preset of ["bun", "node"] as const)
  test(`on the ${preset} preset a prerendered page leaves the server bundle and its URL still answers its file`, async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "app/pages/about.ts": `export default () => "<h1>${ABOUT}</h1>";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", routeRules: { "/about": { prerender: true } } }));`,
    )
    await linkPackages(app.root)
    const hamur = await createContext({ rootDir: app.root })
    let factories = 0
    let setups = 0
    const adapter = hamur.adapter
    hamur.adapter = {
      ...adapter,
      plugins(ctx) {
        const plugins = adapter.plugins?.(ctx) ?? []
        if (ctx.target !== "server" || ctx.styleMarks) return plugins
        factories++
        return [
          ...plugins,
          {
            name: "count-server-setups",
            setup() {
              setups++
            },
          },
        ]
      },
    }
    const { report } = await build(hamur)
    expect({ factories, setups }).toEqual({ factories: 1, setups: 2 })
    expect(serverBuilds.has(hamur)).toBe(false)
    expect(report.phases.trim.ms).toBeGreaterThan(0)
    expect(report.routes.map((route) => [route.path, route.serverModule])).toEqual([
      ["/", true],
      ["/about", false],
    ])
    const server = join(app.root, ".output/server")
    const bundled = (await walk(server)).filter((file) => file.endsWith(".mjs") && !file.startsWith("node_modules/"))
    expect(bundled).toContain("index.mjs")
    for (const file of bundled)
      expect([file, (await readFile(join(server, file), "utf8")).includes(ABOUT)]).toEqual([file, false])
    const file = await Bun.file(join(app.root, ".output/public/about/index.html")).text()
    expect(file).toContain(ABOUT)
    const served = await serveOutput(app.root, preset)
    try {
      const html = { headers: { accept: "text/html" } }
      const about = await fetch(`${served.origin}/about`, html)
      expect([about.status, await about.text()]).toEqual([200, file])
      const home = await fetch(`${served.origin}/`, html)
      expect([home.status, await home.text()]).toEqual([200, expect.stringContaining("home")])
      expect((await fetch(`${served.origin}/nope`, html)).status).toBe(404)
    } finally {
      await served.stop()
    }
  }, 120_000)

for (const mode of ["root", "fuzzy"] as const)
  test(`under notFoundMode "${mode}" the pages without params under a not-found component leave the bundle and answer their files; a 404 below them shows the layout and that component`, async () => {
    app = await createApp(NOT_FOUND_DOCS, notFoundDocsConfig("bun", mode))
    await linkPackages(app.root)
    const { report } = await build(await createContext({ rootDir: app.root }))
    expect(report.phases.trim.ms).toBeGreaterThan(0)
    expect(Object.fromEntries(report.routes.map((route) => [route.path, route.serverModule]))).toEqual({
      "/": true,
      "/docs": false,
      "/docs/a": false,
      "/docs/:slug": true,
    })
    const code = await serverCode(app.root)
    const { pages, kept, missing } = NOT_FOUND_TEXTS
    expect([...pages, ...kept].map((text) => [text, code.includes(text)])).toEqual([
      ...pages.map((text) => [text, false]),
      ...kept.map((text) => [text, true]),
    ])
    const served = await serveOutput(app.root, "bun")
    try {
      const html = { headers: { accept: "text/html" } }
      for (const [path, file] of NOT_FOUND_FILES) {
        const written = await Bun.file(join(app.root, ".output/public", file)).text()
        const answer = await fetch(`${served.origin}${path}`, html)
        expect([path, answer.status, (await answer.text()) === written]).toEqual([path, 200, true])
      }
      const listed = await fetch(`${served.origin}/docs/b`, html)
      expect([listed.status, (await listed.text()).includes("docs-slug-page-text b")]).toEqual([200, true])
      const unlisted = await fetch(`${served.origin}/docs/zzz`, html)
      expect([unlisted.status, (await unlisted.text()).includes(missing)]).toEqual([404, true])
      const unmatched = await fetch(`${served.origin}/docs/x/y`, html)
      expect([unmatched.status, (await unmatched.text()).includes(missing)]).toEqual([404, mode === "fuzzy"])
    } finally {
      await served.stop()
    }
  }, 120_000)

test("--check-links on cloudflare checks the pages as the first server build renders them, entries included, and leaves no copy of it", async () => {
  app = await createApp(
    {
      "app/pages/index.ts": `export default () => '<a href="/about">about</a> <a href="/post/a">a</a>';`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      "app/pages/post/[slug].ts": `export const entries = [{ slug: "a" }];\nexport const meta = { dynamicParams: false };\nexport default () => "<h1>post</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", routeRules: { "/about": { prerender: true } } }));`,
  )
  await linkPackages(app.root)
  const { report } = await build(await createContext({ rootDir: app.root }), { checkLinks: true })
  const served = Object.fromEntries(report.routes.map((route) => [route.path, route.serverModule]))
  expect([served["/about"], served["/post/:slug"]]).toEqual([false, false])
  expect(await readdir(join(app.root, ".output"))).not.toContain("server-untrimmed")
}, 120_000)

test("with build.serverBundles the trimmed server imported in the build's process runs its own branch, and build:done gets that build", async () => {
  app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/pages/admin/a.ts": `export default () => "<h1>admin-a-text</h1>";`,
      "app/pages/admin/b.ts": `export default () => "<h1>admin-b-text</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", build: { serverBundles: { admin: ["/admin/**"] } }, routeRules: { "/admin/a": { prerender: true } } }));`,
  )
  await linkPackages(app.root)
  let done: BuildOutputs | undefined
  const hamur = await createContext({ rootDir: app.root })
  hamur.hooks.hook("build:done", (outputs) => void (done = outputs))
  const result = await build(hamur)
  expect(done).toBe(result)
  expect(result.client.outputs.length).toBeGreaterThan(0)
  expect(result.client.metafile).toBeDefined()
  const { report } = result
  const served = Object.fromEntries(report.routes.map((route) => [route.path, route.serverModule]))
  expect([served["/admin/a"], served["/admin/b"]]).toEqual([false, true])
  const inputs = Object.keys(result.server.metafile!.inputs)
  expect(["a", "b"].map((page) => inputs.some((input) => input.endsWith(`pages/admin/${page}.ts`)))).toEqual([
    false,
    true,
  ])
  for (const output of result.server.outputs)
    expect([output.path, await Bun.file(output.path).exists()]).toEqual([output.path, true])
  expect((await readdir(join(app.root, ".output"))).filter((name) => name.startsWith("server-"))).toEqual([])
  const server = (await import(join(app.root, ".output/server/index.mjs"))) as {
    default: { fetch(request: Request): Promise<Response> }
  }
  const page = await server.default.fetch(new Request("http://localhost/admin/b", { headers: { accept: "text/html" } }))
  expect([page.status, await page.text()]).toEqual([200, expect.stringContaining("admin-b-text")])
}, 120_000)

/** The `code` warnings of a build of `files`. */
async function warningsOf(code: string, files: Record<string, string>, config = ""): Promise<string[]> {
  app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun"${config} }));`,
  )
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await build(await createContext({ rootDir: app.root }))
    return warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes(code))
  } finally {
    warn.mockRestore()
  }
}

test("a Tailwind directive left in the built CSS is a warning that names the stylesheet and the module; compiled CSS gives none", async () => {
  const files = {
    "app/pages/index.ts": `import "../styles/main.css"; export default () => "home";`,
    "app/styles/main.css": `/* @apply in a comment */ .button { @apply px-4; color: red }`,
  }
  const line = (directive: string) =>
    `[hamur] ${diagnostic("HAMUR_W1508", `app/styles/main.css keeps @${directive} in the built CSS, which only Tailwind CSS compiles: add tailwind() of "@hamur/tailwind" to use in hamur.config.ts`)}`
  expect(await warningsOf("HAMUR_W1508", files)).toEqual([line("apply")])
  await app!.cleanup()
  const imported = {
    ...files,
    "app/styles/main.css": '@import "tailwindcss";',
    "node_modules/tailwindcss/package.json":
      '{ "name": "tailwindcss", "version": "4.3.5", "exports": { ".": { "style": "./index.css" } } }',
    "node_modules/tailwindcss/index.css": "@theme { --a: 1 } @layer utilities { @tailwind utilities; }",
  }
  expect(await warningsOf("HAMUR_W1508", imported)).toEqual([line('import "tailwindcss"')])
  await app!.cleanup()
  const plugin = `{ name: "compiled", setup: (build) => build.onLoad({ filter: /main\\.css$/ }, () => ({ contents: ".button { padding: 1rem }", loader: "css" })) }`
  expect(await warningsOf("HAMUR_W1508", files, `, build: { plugins: [${plugin}] }`)).toEqual([])
})

test("an import of tailwindcss that is not installed fails with the module to install", async () => {
  const files = {
    "app/pages/index.ts": `import "../styles/main.css"; export default () => "home";`,
    "app/styles/main.css": '@import "tailwindcss";',
  }
  await expect(warningsOf("", files)).rejects.toThrow(
    '"@hamur/tailwind" compiles Tailwind CSS: install it with its peers and add tailwind() to use',
  )
})

test("an HTML file of public/ that stands for a page's path is a warning; any other is none", async () => {
  const lines = await warningsOf("HAMUR_W1509", {
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/blog/[slug].ts": `export default () => "post";`,
    "public/index.html": "<title>old</title>",
    "public/docs/index.html": "docs",
    "public/robots.txt": "User-agent: *",
  })
  expect(lines).toEqual([
    `[hamur] ${diagnostic("HAMUR_W1509", "public/index.html answers / before the page app/pages/index.ts: delete the file, or the page")}`,
  ])
})
