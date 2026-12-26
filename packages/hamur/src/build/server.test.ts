import { afterEach, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { builtinModules } from "node:module"
import { dirname, join, resolve, sep } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { loadServer } from "./prerender-server.ts"
import { buildServer } from "./server.ts"
import { cliEnv } from "../../../../tests/utils/cli-env.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

// Every test builds a bundle; bun:test's 5 s default is not enough when the whole suite runs at once.
const LOAD_TIMEOUT = 60_000

const apps: FakeApp[] = []
const servers: ServedOutput[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((served) => served.stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function built(files: Record<string, string> = {}, config?: string) {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      "app/pages/blog/[slug].ts": `export default (p) => "<h1>post " + p.slug + "</h1>";`,
      ...files,
    },
    config,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const outputs = await build(hamur)
  return { app, hamur, outputs }
}

async function listen(app: FakeApp) {
  const served = await serveOutput(app.root, "bun")
  servers.push(served)
  return served.origin
}

test(
  "writes .output/server/index.mjs, manifest.json and hamur.json",
  async () => {
    const { app, hamur } = await built()
    const server = await readdir(join(app.root, ".output/server"))
    expect(server).toContain("index.mjs")
    expect(server).toContain("manifest.json")
    expect(await Bun.file(join(app.root, ".output/server/manifest.json")).json()).toEqual(hamur.manifest)
    const info = await Bun.file(join(app.root, ".output/hamur.json")).json()
    expect(info).toMatchObject({ preset: "bun", version: pkg.version, prerendered: [] })
    expect(info.routes.sort()).toEqual(["/", "/about", "/blog/:slug"])
    expect(Number.isNaN(Date.parse(info.buildTime))).toBe(false)
  },
  LOAD_TIMEOUT,
)

test(
  "a dev watcher probe file left in public/ is not copied into .output",
  async () => {
    const { app } = await built({
      "public/robots.txt": "User-agent: *\n",
      "public/.hamur-probe": "",
      "public/docs/.hamur-probe": "",
      [`public/docs/.hamur-probe-${crypto.randomUUID()}`]: "",
    })
    const files = (await readdir(join(app.root, ".output/public"), { recursive: true })).map(String)
    expect(files).toContain("robots.txt")
    expect(files.filter((file) => file.endsWith(".hamur-probe"))).toEqual([])
    expect(files.filter((file) => file.includes(".hamur-probe-"))).toEqual([])
  },
  LOAD_TIMEOUT,
)

test(
  "the server bundle imports nothing from node_modules",
  async () => {
    const { app } = await built()
    const dir = join(app.root, ".output/server")
    const files = [
      join(dir, "index.mjs"),
      ...(await readdir(join(dir, "chunks"))).filter((f) => f.endsWith(".mjs")).map((f) => join(dir, "chunks", f)),
    ]
    const builtins = new Set([...builtinModules, ...builtinModules.map((m) => `node:${m}`)])
    for (const file of files) {
      const { imports } = new Bun.Transpiler({ loader: "js" }).scan(await Bun.file(file).text())
      for (const { path } of imports) {
        expect(
          path.startsWith("./") || path.startsWith("../") || path.startsWith("bun:") || builtins.has(path),
          `${file}: ${path}`,
        ).toBe(true)
      }
    }
  },
  LOAD_TIMEOUT,
)

test(
  "bun runs the output and serves pages on PORT",
  async () => {
    const { app } = await built()
    const base = await listen(app)
    const home = await fetch(`${base}/`)
    expect(home.status).toBe(200)
    expect(home.headers.get("content-type")).toContain("text/html")
    const html = await home.text()
    expect(html).toContain('<div id="__hamur"><h1>home</h1></div>')
    expect(await (await fetch(`${base}/about`)).text()).toContain("<h1>about</h1>")
    expect(await (await fetch(`${base}/blog/hello`)).text()).toContain("<h1>post hello</h1>")
    expect((await fetch(`${base}/nothing`)).status).toBe(404)
    expect((await fetch(`${base}/blog/%E0%A4%A`)).status).toBe(400)
  },
  LOAD_TIMEOUT,
)

test(
  "code behind import.meta.server stays in the server output",
  async () => {
    const { app } = await built({
      "app/pages/about.ts": `export default () => (import.meta.server ? "SERVER_ONLY_MARKER" : "CLIENT_ONLY_MARKER");`,
    })
    const base = await listen(app)
    const html = await (await fetch(`${base}/about`)).text()
    expect(html).toContain("SERVER_ONLY_MARKER")
    expect(html).not.toContain("CLIENT_ONLY_MARKER")
  },
  LOAD_TIMEOUT,
)

test(
  "a bun-preset build started with node exits 1 with one line, and the node preset has no check",
  async () => {
    const { app } = await built()
    const entry = join(app.root, ".output/server/index.mjs")
    const run = async () => {
      const proc = Bun.spawn(["node", entry], { cwd: app.root, stdout: "pipe", stderr: "pipe" })
      const [code, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()])
      return { code, stderr }
    }
    expect(await run()).toEqual({
      code: 1,
      stderr:
        "This server was built with the bun preset; run it with bun (bun .output/server/index.mjs) or build with --preset node\n",
    })
    const other = await createApp(
      { "app/pages/index.ts": `export default () => "x";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node" }));`,
    )
    apps.push(other)
    await build(await createContext({ rootDir: other.root }))
    expect(await Bun.file(join(other.root, ".output/server/index.mjs")).text()).not.toContain(
      'typeof Bun === "undefined"',
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a page importing a .server file fails the server build too, naming the importing line",
  async () => {
    const files = {
      "app/pages/p2.ts": `import { load } from "../utils/product.server";\nexport default () => "<h1>" + typeof load + "</h1>";\n`,
      "app/utils/product.server.ts": `export const load = () => ({ ok: true });`,
    }
    const app = await createApp({ "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...files })
    apps.push(app)
    const failure = await buildServer(await createContext({ rootDir: app.root })).then(
      () => undefined,
      (error: Error) => error,
    )
    expect(failure?.message).toContain("The server build failed:")
    expect(failure?.message).toContain("app/pages/p2.ts:1:22: ")
    expect(failure?.message).toContain('import { load } from "../utils/product.server";')
    expect(failure?.message).toContain(
      "app/utils/product.server.ts is server-only (.server file) and cannot be imported from client code: app/pages/p2.ts → app/utils/product.server.ts",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a .server plugin importing a .server file, and the route table's imports of handlers and page functions, still build",
  async () => {
    const { app } = await built({
      "app/plugins/audit.server.ts": `import { audit } from "./audit-data.server";\nexport default () => void audit;`,
      "app/plugins/audit-data.server.ts": `export const audit = 1;`,
      "app/pages/post.ts": `import { read } from "hamur/app";\nimport { getPost } from "#server";\nconst loadPost = () => ({ ok: true });\nexport const reads = { post: read(getPost), own: read(loadPost) };\nexport default () => "<h1>post</h1>";`,
      "server/index.ts": `export { getPost } from "./post.ts";\n`,
      "server/post.ts": `import { defineHandler } from "hamur/server";\nexport const getPost = defineHandler({ method: "GET", handler: () => ({ ok: true }) });\n`,
    })
    expect(await Bun.file(join(app.root, ".output/server/index.mjs")).exists()).toBe(true)
  },
  LOAD_TIMEOUT,
)

test(
  "an unknown preset is an error naming it",
  async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "x";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "nope" }));`,
    )
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    await expect(build(hamur)).rejects.toThrow('Unknown preset "nope"')
  },
  LOAD_TIMEOUT,
)

test(
  "a rebuild replaces the previous server and client output",
  async () => {
    const { app, hamur } = await built()
    const before = await readdir(join(app.root, ".output/public/_hamur"))
    await app.write("app/pages/about.ts", `export default () => "<h1>changed</h1>";`)
    await build(hamur)
    const after = await readdir(join(app.root, ".output/public/_hamur"))
    expect(after.length).toBeLessThanOrEqual(before.length)
  },
  LOAD_TIMEOUT,
)

test(
  "hamur build writes .output/ and exits 0",
  async () => {
    const app = await createApp({ "app/pages/index.ts": `export default () => "<h1>cli</h1>";` })
    apps.push(app)
    const proc = Bun.spawn([process.execPath, join(import.meta.dir, "../../bin/hamur.ts"), "build", app.root], {
      env: cliEnv(),
      stdout: "pipe",
      stderr: "pipe",
      cwd: app.root,
    })
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    expect(stderr).toBe("")
    expect(code).toBe(0)
    expect(stdout).toContain(".output")
    expect(await Bun.file(join(app.root, ".output/server/index.mjs")).exists()).toBe(true)
    expect(await Bun.file(join(app.root, ".output/hamur.json")).exists()).toBe(true)
  },
  LOAD_TIMEOUT,
)

test(
  "prerender and the trimmed server load a shared module from distinct chunk URLs in one process",
  async () => {
    const page = 'import { url } from "../shared.ts"; export default () => url;'
    const { app, outputs } = await built(
      {
        "app/shared.ts": "export const url = import.meta.url;",
        "app/pages/index.ts": page,
        "app/pages/about.ts": page,
        "app/pages/live.ts": page,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}
export default defineConfig(() => ({
  framework: "fake",
  preset: "bun",
  prerender: { workers: 1 },
  routeRules: { "/about": { prerender: true } },
}));`,
    )
    expect(outputs.report.routes.find((route) => route.path === "/about")!.serverModule).toBe(false)
    const html = await Bun.file(join(app.root, ".output/public/about/index.html")).text()
    expect(html).toMatch(/\/chunks\/[a-z0-9]+\.mjs/)
    const entry = join(app.root, ".output/server/index.mjs")
    const fetch = await loadServer({ entry, base: "", sharedData: false })
    const answer = await fetch(new Request("http://localhost/live"))
    expect(answer.status).toBe(200)
    expect(await answer.text()).toMatch(/\/chunks\/_[a-z0-9]+\.mjs/)
  },
  LOAD_TIMEOUT,
)

test(
  "a page whose file name is not ASCII is served by bun",
  async () => {
    const { app } = await built({ "app/pages/çalı.ts": `export default () => "<h1>non-ascii</h1>";` })
    const base = await listen(app)
    const response = await fetch(`${base}/${encodeURIComponent("çalı")}`)
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<h1>non-ascii</h1>")
    expect((await readdir(join(app.root, ".output/server/chunks"))).every((name) => /^[\x20-\x7e]+$/.test(name))).toBe(
      true,
    )
  },
  LOAD_TIMEOUT,
)

test(
  "package.json imports resolve in the server build",
  async () => {
    const { app } = await built({
      "package.json": JSON.stringify({
        name: "fixture",
        type: "module",
        imports: { "#app/*": "./app/*", "#lib/*": "./lib/*" },
      }),
      "app/utils/a.ts": `export const a = "AAA";`,
      "lib/c.ts": `export const c = "CCC";`,
      "app/pages/about.ts": `import { a } from "#app/utils/a.ts"; import { c } from "#lib/c.ts"; export default () => "<h1>" + a + c + "</h1>";`,
    })
    const base = await listen(app)
    expect(await (await fetch(`${base}/about`)).text()).toContain("<h1>AAACCC</h1>")
  },
  LOAD_TIMEOUT,
)

test(
  "app.trailingSlash: redirect answers 308 to the canonical path in the built server",
  async () => {
    const { app } = await built(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { trailingSlash: "redirect" } }));`,
    )
    const base = await listen(app)
    const redirect = await fetch(`${base}/about/?a=1`, { redirect: "manual" })
    expect(redirect.status).toBe(308)
    expect(redirect.headers.get("location")).toBe("/about?a=1")
    expect((await fetch(`${base}/about`)).status).toBe(200)
  },
  LOAD_TIMEOUT,
)

const maps = async (root: string) =>
  (await readdir(join(root, ".output/server"), { recursive: true })).filter((file) => file.endsWith(".map"))
const linkedComment = async (root: string) =>
  (await Bun.file(join(root, ".output/server/index.mjs")).text()).includes("sourceMappingURL")

test.each([
  ["none", false, false],
  ["external", true, true],
  ["linked", true, true],
] as const)(
  "build.sourcemap %s on the server: maps %p, sourceMappingURL %p",
  async (value, hasMaps, hasComment) => {
    const { app } = await built(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { sourcemap: "${value}" } }));`,
    )
    expect((await maps(app.root)).length > 0).toBe(hasMaps)
    expect(await linkedComment(app.root)).toBe(hasComment)
  },
  LOAD_TIMEOUT,
)

const sourcesOf = async (root: string) =>
  Promise.all(
    (await maps(root)).map(
      async (file) =>
        (await Bun.file(join(root, ".output/server", file)).json()) as {
          sources: string[]
          sourcesContent?: Array<string | null>
        },
    ),
  )

const config = (preset: string, sourcemap?: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}"${sourcemap ? `, build: { sourcemap: ${sourcemap} }` : ""} }));`

test.each(["bun", "cloudflare"])(
  "without build.sourcemap the %s server bundle is linked and its maps carry no sources",
  async (preset) => {
    const { app } = await built({}, config(preset))
    const written = await sourcesOf(app.root)
    expect(written.length).toBeGreaterThan(0)
    expect(await linkedComment(app.root)).toBe(true)
    for (const map of written) {
      expect(map.sources.length).toBeGreaterThan(0)
      expect(map.sourcesContent).toEqual(map.sources.map(() => null))
    }
  },
  LOAD_TIMEOUT,
)

test.each(["node", "vercel"])(
  "without build.sourcemap the %s server writes no map and no sourceMappingURL",
  async (preset) => {
    const { app } = await built({}, config(preset))
    expect(await maps(app.root)).toEqual([])
    expect(await Bun.file(join(app.root, ".output/server/index.mjs")).text()).not.toContain("sourceMappingURL=")
  },
  LOAD_TIMEOUT,
)

test(
  'build.sourcemap: "linked" writes the server maps with their sources',
  async () => {
    const { app } = await built({}, config("bun", '"linked"'))
    const strings = (await sourcesOf(app.root))
      .flatMap((map) => map.sourcesContent ?? [])
      .filter((c) => typeof c === "string")
    expect(strings.length).toBeGreaterThan(0)
  },
  LOAD_TIMEOUT,
)

const clientMaps = async (root: string) =>
  (await readdir(join(root, ".output/public"), { recursive: true })).filter((file) => file.endsWith(".map"))

test(
  "{ client: linked } writes client maps and the preset's own server maps",
  async () => {
    const { app } = await built({}, config("node", '{ client: "linked" }'))
    expect((await clientMaps(app.root)).length).toBeGreaterThan(0)
    expect(await maps(app.root)).toEqual([])
    const bun = await built({}, config("bun", '{ client: "linked" }'))
    expect((await clientMaps(bun.app.root)).length).toBeGreaterThan(0)
    expect((await maps(bun.app.root)).length).toBeGreaterThan(0)
  },
  LOAD_TIMEOUT,
)

test(
  '{ server: "linked" } on node writes server maps and no client maps',
  async () => {
    const { app } = await built({}, config("node", '{ server: "linked" }'))
    expect((await maps(app.root)).length).toBeGreaterThan(0)
    expect(await clientMaps(app.root)).toEqual([])
  },
  LOAD_TIMEOUT,
)

test(
  "a bun server logs the file and line of a throwing handler and page from maps without sources",
  async () => {
    const { app } = await built(
      {
        "app/pages/crash.ts": `export default () => {\n  throw new Error("page boom");\n};`,
        "/api/boom": `export default () => {\n  throw new Error("handler boom");\n};`,
      },
      config("bun"),
    )
    const served = await serveOutput(app.root, "bun")
    servers.push(served)
    expect((await fetch(`${served.origin}/api/boom`)).status).toBe(500)
    expect((await fetch(`${served.origin}/crash`)).status).toBe(500)
    const end = Date.now() + 10_000
    while (!served.output().includes("page boom") && Date.now() < end) await Bun.sleep(50)
    const logged = served.output()
    expect(logged).toMatch(/server[\\/]+handlers[\\/]+route_api_boom\.ts:\d+/)
    expect(logged).toMatch(/app[\\/]+pages[\\/]+crash\.ts:\d+/)
    expect(logged).not.toMatch(/chunks[\\/]+_?[a-z0-9]+\.mjs:\d+/)
    for (const map of await sourcesOf(app.root))
      expect(map.sourcesContent?.some((c) => typeof c === "string")).toBe(false)
  },
  LOAD_TIMEOUT,
)

test(
  "a failing server build names file, line and column",
  async () => {
    const app = await createApp({
      "app/pages/index.ts": `export default () => "x";`,
      "/api/bad": `import x from "./nothere";\nexport default () => x;\n`,
    })
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    const error = await build(hamur).then(
      () => undefined,
      (e: Error) => e,
    )
    expect(error?.message).toContain("The server build failed:")
    expect(error?.message).toContain(
      `server/handlers/route_api_bad.ts:1:15: Could not resolve: "./nothere"\n  1 | import x from "./nothere";\n    |               ^`,
    )
  },
  LOAD_TIMEOUT,
)

test(
  "without build.sourcemap the client maps are not served and the server map exists",
  async () => {
    const { app } = await built()
    const entry = (
      JSON.parse(await Bun.file(join(app.root, ".output/server/manifest.json")).text()) as { entry: string }
    ).entry
      .split("/")
      .at(-1)!
    const base = await listen(app)
    expect((await fetch(`${base}/_hamur/${entry}`)).status).toBe(200)
    expect((await fetch(`${base}/_hamur/${entry}.map`)).status).toBe(404)
    expect(await Bun.file(join(app.root, ".output/server/index.mjs.map")).exists()).toBe(true)
  },
  LOAD_TIMEOUT,
)

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x30, 0x30, 0x30, 0x30])

async function builtWithImage(config?: string, preset?: string) {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/img.ts": `import "../style.css";\nimport logo from "../logo.png";\nexport default () => \`<img src="\${logo}">\`;`,
      "app/style.css": `body { background: url(./bg.png); }`,
      "/api/logo": `import icon from "../icon.png";\nexport default () => ({ icon });`,
    },
    config,
  )
  apps.push(app)
  await Bun.write(join(app.root, "app/logo.png"), PNG)
  await Bun.write(join(app.root, "server/icon.png"), new Uint8Array([...PNG, 0x31]))
  await Bun.write(join(app.root, "app/bg.png"), new Uint8Array([...PNG, ...new Uint8Array(200_000).fill(0x32)]))
  await linkPackages(app.root)
  const hamur = await createContext({ rootDir: app.root, ...(preset ? { overrides: { preset } } : {}) })
  await build(hamur)
  return app
}

async function clientSources(root: string, dir: string): Promise<string> {
  const files = (await readdir(join(root, ".output/public", dir))).filter((file) => file.endsWith(".js"))
  return (await Promise.all(files.map((file) => Bun.file(join(root, ".output/public", dir, file)).text()))).join("\n")
}

test.each([
  [undefined, "", "/_hamur/", "_hamur"],
  [
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { baseURL: "/docs/" } }));`,
    "/docs",
    "/docs/_hamur/",
    "_hamur",
  ],
  [
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { buildAssetsDir: "/assets/" } }));`,
    "",
    "/assets/",
    "assets",
  ],
] as const)(
  "an imported image has one URL in the SSR HTML and the client bundle and is served (%p)",
  async (config, base, prefix, dir) => {
    const app = await builtWithImage(config)
    const origin = await listen(app)
    const html = await (await fetch(`${origin}${base}/img`)).text()
    const src = html.match(/<img src="([^"]+)">/)?.[1]
    expect(src).toMatch(new RegExp(`^${prefix}logo-[a-z0-9]+\\.png$`))
    expect(await clientSources(app.root, dir)).toContain(JSON.stringify(src))
    const image = await fetch(`${origin}${src}`)
    expect(image.status).toBe(200)
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(PNG)
    const { icon } = (await (await fetch(`${origin}${base}/api/logo`)).json()) as { icon: string }
    expect(icon).toMatch(new RegExp(`^${prefix}icon-[a-z0-9]+\\.png$`))
    expect((await fetch(`${origin}${icon}`)).status).toBe(200)
    expect(await readdir(join(app.root, ".output/public", dir))).toContain(icon.slice(prefix.length))
    expect(
      (await readdir(join(app.root, ".output/server"), { recursive: true })).filter((file) => file.endsWith(".png")),
    ).toEqual([])
    const css = (await readdir(join(app.root, ".output/public", dir))).find((file) => file.endsWith(".css"))!
    const background =
      (await Bun.file(join(app.root, ".output/public", dir, css)).text()).match(/url\("?([^")]+)"?\)/)?.[1] ?? ""
    expect(background).toStartWith(prefix)
    expect((await fetch(`${origin}${background}`)).status).toBe(200)
  },
  LOAD_TIMEOUT,
)

test(
  "hamur generate writes imported images under .output/public/_hamur/",
  async () => {
    const app = await builtWithImage(undefined, "static")
    const files = await readdir(join(app.root, ".output/public/_hamur"))
    const html = await Bun.file(join(app.root, ".output/public/img/index.html")).text()
    const src = html.match(/<img src="([^"]+)">/)?.[1] ?? ""
    expect(src).toMatch(/^\/_hamur\/logo-[a-z0-9]+\.png$/)
    expect(files).toContain(src.slice("/_hamur/".length))
  },
  LOAD_TIMEOUT,
)

test(
  "the node server entry passes the node config to serve",
  async () => {
    const { app } = await built(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", node: { requestTimeout: 31000, headersTimeout: 11000, maxConnections: 7 } }));`,
    )
    const text = await Bun.file(join(app.root, ".output/server/index.mjs")).text()
    const node = /\bnode:\s*(\{\s*"?requestTimeout"?:[^{}]*\})/.exec(text)?.[1]
    expect(Bun.JSON5.parse(node!)).toEqual({ requestTimeout: 31000, headersTimeout: 11000, maxConnections: 7 })
  },
  LOAD_TIMEOUT,
)

test(
  "an adapter's runtime-conditional import resolves per preset, so the output holds one renderer",
  async () => {
    const files = {
      "node_modules/@hamur/adapter-fake/package.json": JSON.stringify({
        name: "@hamur/adapter-fake",
        version: "1.0.0",
        type: "module",
        exports: { "./adapter": "./adapter.js", "./client": "./client.js", "./server": "./server.js" },
        imports: { "#renderer": { bun: "./bun-renderer.js", default: "./node-renderer.js" } },
      }),
      "node_modules/@hamur/adapter-fake/server.js": `import { name } from "#renderer";
export async function render() { return { body: name }; }`,
      "node_modules/@hamur/adapter-fake/node-renderer.js": `export const name = "NODE_RENDERER_MARK";`,
      "node_modules/@hamur/adapter-fake/bun-renderer.js": `export const name = "BUN_RENDERER_MARK";`,
    }
    const marks = async (preset: string) => {
      const { app } = await built(
        files,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}" }));`,
      )
      const dir = join(app.root, ".output/server")
      const sources = await Promise.all(
        [
          join(dir, "index.mjs"),
          ...(await readdir(join(dir, "chunks"))).filter((f) => f.endsWith(".mjs")).map((f) => join(dir, "chunks", f)),
        ].map((f) => Bun.file(f).text()),
      )
      return ["NODE_RENDERER_MARK", "BUN_RENDERER_MARK"].filter((mark) =>
        sources.some((source) => source.includes(mark)),
      )
    }
    expect(await marks("bun")).toEqual(["BUN_RENDERER_MARK"])
    expect(await marks("node")).toEqual(["NODE_RENDERER_MARK"])
  },
  LOAD_TIMEOUT,
)

const CSS_PLUGIN = `{ name: "fake-css", setup(build) { build.onLoad({ filter: /\\.css$/ }, () => ({ contents: ".fake{--fake-mark:1}", loader: "css" })); } }`

test(
  "a build plugin that loads CSS does not put a CSS file in the server output; the client output keeps its CSS",
  async () => {
    const { app } = await built(
      {
        "app/pages/styled.ts": `import "../styles/app.css"; export default () => "<h1>styled</h1>";`,
        "app/styles/app.css": `.real{color:red}`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { plugins: [${CSS_PLUGIN}] } }));`,
    )
    const server = (await readdir(join(app.root, ".output/server"), { recursive: true })).map(String)
    expect(server.filter((file) => file.endsWith(".css"))).toEqual([])
    const publicFiles = (await readdir(join(app.root, ".output/public"), { recursive: true }))
      .map(String)
      .filter((file) => file.endsWith(".css"))
    const css = await Promise.all(publicFiles.map((file) => Bun.file(join(app.root, ".output/public", file)).text()))
    expect(css.join("\n")).toContain("--fake-mark")
  },
  LOAD_TIMEOUT,
)

test(
  "a minified build keeps the name of a function expression, so defineCachedFunction integrity works",
  async () => {
    const { app } = await built(
      {
        "server/thing.ts": [
          `import { defineCachedFunction, defineHandler } from "hamur/server";`,
          `const read = defineCachedFunction(async function readThing() { return "THING_OK"; }, { maxAge: 60, integrity: "v1" });`,
          `export const thing = defineHandler({ method: "GET", route: "/api/thing", handler: () => read() });`,
        ].join("\n"),
        "server/index.ts": `export { thing } from "./thing.ts";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { minify: true } }));`,
    )
    const base = await listen(app)
    const response = await fetch(`${base}/api/thing`)
    expect(await response.text()).toContain("THING_OK")
    expect(response.status).toBe(200)
  },
  LOAD_TIMEOUT,
)

test(
  "a minified split server runs a CommonJS module in its own chunk that reassigns what it required from a package the entry imports",
  async () => {
    const { app } = await built(
      {
        "/api/wrapped": `import { version } from "react";\nexport default async () => {\n  const { default: wrapped } = await import("wrapper");\n  return new Response(version + " " + wrapped());\n};`,
        "node_modules/react/package.json": JSON.stringify({ name: "react", version: "19.0.0", main: "index.js" }),
        "node_modules/react/index.js": `"use strict";\nif (process.env.NODE_ENV === "production") module.exports = require("./prod.js");\nelse module.exports = require("./dev.js");\n`,
        "node_modules/react/prod.js": `"use strict";\nvar version = "19.0.0";\nexports.version = version;\n`,
        "node_modules/react/dev.js": `"use strict";\nvar version = "19.0.0-dev";\nexports.version = version;\n`,
        "node_modules/wrapper/package.json": JSON.stringify({ name: "wrapper", version: "1.0.0", main: "index.cjs" }),
        "node_modules/wrapper/index.cjs": `let l = require("react");\nl = Object.assign({ wrapped: true }, l);\nmodule.exports = () => l.wrapped + " " + l.version;\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", build: { minify: true } }));`,
    )
    const served = await serveOutput(app.root, "node")
    servers.push(served)
    const response = await fetch(`${served.origin}/api/wrapped`)
    expect([response.status, await response.text()]).toEqual([200, "19.0.0 true 19.0.0"])
  },
  LOAD_TIMEOUT,
)

const NOT_A_PATH = /^[a-z][a-z0-9+.-]*:/i

/** Each `sources` entry of each map below `.output/server`, resolved against the map's folder, that names no file; a module of a namespace names none. */
async function unresolvedSources(root: string): Promise<string[]> {
  const dir = join(root, ".output/server")
  const missing: string[] = []
  for (const file of await maps(root)) {
    if (file.split(/[\\/]/).includes("node_modules")) continue
    const map = (await Bun.file(join(dir, file)).json()) as { sources: string[] }
    for (const source of map.sources) {
      if (NOT_A_PATH.test(source) && !/^[a-z]:[\\/]/i.test(source)) continue
      const path = resolve(dirname(join(dir, file)), source)
      if (!(await Bun.file(path).exists())) missing.push(`${file}: ${source}`)
    }
  }
  return missing
}

test(
  "every source of a server chunk's map resolves beside the map",
  async () => {
    const { app } = await built({
      "app/pages/about.ts": `import { read } from "hamur/app";\nconst loadAbout = () => "about-data";\nexport const reads = { about: read(loadAbout) };\nexport default () => "<h1>about</h1>";\n`,
    })
    expect((await maps(app.root)).some((file) => file.startsWith(`chunks${sep}`))).toBe(true)
    expect(await unresolvedSources(app.root)).toEqual([])
  },
  LOAD_TIMEOUT,
)

test(
  "every source of a build.serverBundles branch's map resolves beside the map",
  async () => {
    const { app } = await built(
      {
        "app/pages/admin/[id].ts": `import { read } from "hamur/app";\nconst loadFrom = () => "admin-data";\nexport const reads = { from: read(loadFrom) };\nexport default ({ id }) => "admin " + id;\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", build: { serverBundles: { admin: ["/admin/**"] } } }));`,
    )
    expect(await maps(app.root)).toContain(join("admin", "index.mjs.map"))
    expect(await unresolvedSources(app.root)).toEqual([])
  },
  LOAD_TIMEOUT,
)

test(
  "the server map written with sources leaves out the text of #hamur/manifest and keeps the text of #hamur/routes",
  async () => {
    const { app } = await built({}, config("bun", '"linked"'))
    const map = (await Bun.file(join(app.root, ".output/server/index.mjs.map")).json()) as {
      sources: string[]
      sourcesContent: Array<string | null>
    }
    const at = map.sources.indexOf("hamur-virtual:#hamur/manifest")
    expect(at).toBeGreaterThanOrEqual(0)
    expect(map.sourcesContent[at]).toBeNull()
    const routes = map.sources.indexOf("hamur-virtual:#hamur/routes")
    expect(map.sourcesContent[routes]).toContain("about")
  },
  LOAD_TIMEOUT,
)

test(
  "the stack Bun prints for a function a page reads in a server chunk names the page's own path",
  async () => {
    const { app } = await built({
      "app/pages/boom.ts": [
        'import { read } from "hamur/app"',
        "const loadBoom = () => {",
        '  const error = new Error("read-boom")',
        "  console.error(error.stack)",
        "  throw error",
        "}",
        "export const reads = { boom: read(loadBoom) }",
        'export default () => "<h1>boom</h1>"',
        "",
      ].join("\n"),
    })
    const served = await serveOutput(app.root, "bun")
    servers.push(served)
    await fetch(`${served.origin}/boom`)
    const end = Date.now() + 10_000
    while (!served.output().includes("read-boom") && Date.now() < end) await Bun.sleep(50)
    const output = served.output()
    expect(output).toContain("read-boom")
    const real = realpathSync(app.root)
    const named = [...posix(output).matchAll(/([^\s(]*)app\/pages\/boom\.ts:\d+/g)].map((found) => found[1]!)
    expect(named.length).toBeGreaterThan(0)
    for (const prefix of named) expect(resolve(app.root, prefix)).toBeOneOf([app.root, real])
  },
  LOAD_TIMEOUT,
)

test(
  "compiled GETs keep request data, query conflicts, async errors and response checks",
  async () => {
    const { app } = await built({
      "server/index.ts":
        'export { count, item, search, tick, failure, invalid, contextual, custom, markup, once, method, plain, full } from "./routes.ts"',
      "server/routes.ts": `import { defineHandler } from "hamur/server"
let version = 0
export const custom = defineHandler({method:"GET", route:"/api/custom/:id", raw:true, handler: async input => new Response(JSON.stringify(input), {status:202,headers:{"x-route":"custom"}})})
export const method = defineHandler({method:"GET", route:"/api/method/:id", async handler(input) { return input }})
export const plain = defineHandler({method:"GET", route:"/api/plain", raw:true, handler() { return { ok: true } }})
export const full = defineHandler({method:"GET", route:"/api/full", handler() { return { method: arguments[1].event.method } }})
export const once = defineHandler({method:"GET", route:"/api/once", handler: () => {
  let reads = 0
  return { get then() {
    if (++reads !== 1) throw new Error("then read twice")
    return resolve => resolve({ reads })
  } }
}})
export const markup = defineHandler({method:"GET", route:"/api/markup", raw:true, handler: () => "<b>hello</b>"})
export const search = defineHandler({method:"GET", route:"/api/search", handler: input => input})
export const tick = defineHandler({method:"GET", route:"/api/tick", handler: () => ({ version: ++version })})
export const count = defineHandler({method:"GET", route:"/api/count/:id", handler: () => ({ version: ++version })})
export const item = defineHandler({method:"GET", route:"/api/item/:id", handler: async input => input})
export const failure = defineHandler({method:"GET", route:"/api/failure", handler: async () => { throw new Error("never expose this") }})
export const invalid = defineHandler({method:"GET", route:"/api/invalid", handler: () => ({ n: Infinity })})
export const contextual = defineHandler({method:"GET", route:"/api/context", handler: (_, ctx) => ({ method: ctx.event.method })})`,
    })
    const base = await listen(app)
    const get = (path: string) => fetch(base + "/api/" + path)
    const custom = await get("custom/7?q=one&q=two")
    expect(custom.status).toBe(202)
    expect(custom.headers.get("x-route")).toBe("custom")
    expect(await custom.json()).toEqual({ id: "7", q: ["one", "two"] })
    expect((await get("custom/7?id=8")).status).toBe(400)
    expect(await (await get("method/1?tag=x&tag=y")).json()).toEqual({ id: "1", tag: ["x", "y"] })
    expect((await get("method/1?id=2")).status).toBe(400)
    expect(await (await get("plain")).json()).toEqual({ ok: true })
    expect(await (await get("full")).json()).toEqual({ method: "GET" })
    expect(await (await get("once")).json()).toEqual({ reads: 1 })
    const markup = await get("markup?unused=1")
    expect(markup.headers.get("content-type")).toContain("text/html")
    expect(await markup.text()).toBe("<b>hello</b>")
    const first = await get("count/1")
    expect(first.headers.get("x-content-type-options")).toBe("nosniff")
    expect(await first.json()).toEqual({ version: 1 })
    expect((await get("count/1?id=2")).status).toBe(400)
    expect(await (await get("count/1")).json()).toEqual({ version: 2 })
    expect(await (await get("item/7?q=a&q=b")).json()).toEqual({ id: "7", q: ["a", "b"] })
    expect((await get("item/7?id=7&id=8")).status).toBe(400)
    expect(await (await get("item/7?id=7&flag")).json()).toEqual({ id: "7", flag: "" })
    expect((await get("item/7?id=8")).status).toBe(400)
    expect(await (await get("tick?ignored=1")).json()).toEqual({ version: 3 })
    expect(await (await get("tick?ignored=2")).json()).toEqual({ version: 4 })
    expect(await (await get("search?q=a&q=b&__proto__=ok")).json()).toEqual({ q: ["a", "b"], ["__proto__"]: "ok" })
    expect(await (await get("search?q=x%3Fy+z&constructor=value")).json()).toEqual({ q: "x?y z", constructor: "value" })
    expect(await (await get("search?__proto__=a&__proto__=b&toString=%E2%98%83&empty=&=x")).json()).toEqual({
      ["__proto__"]: ["a", "b"],
      toString: "☃",
      empty: "",
      "": "x",
    })
    expect(await (await get("search")).json()).toEqual({})
    const failure = await get("failure")
    expect(failure.status).toBe(500)
    expect(await failure.text()).not.toContain("never expose this")
    expect((await get("invalid")).status).toBe(500)
    expect(await (await get("context")).json()).toEqual({ method: "GET" })
  },
  LOAD_TIMEOUT,
)
