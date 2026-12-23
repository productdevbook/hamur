import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { join } from "node:path"
import { readdir, readFile } from "node:fs/promises"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient, warnStreamedIslands } from "./client.ts"
import { createContext } from "./context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { adapterLabelOf } from "../kit/context.ts"
import type { Adapter, RenderImportsInput } from "../adapter/types.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function build(files: Record<string, string> = {}, config?: string, binary: Record<string, Uint8Array> = {}) {
  const app = await createApp(
    {
      "app/pages/index.ts": `import "./home.css"; export default () => "home";`,
      "app/pages/home.css": `.home{color:red}`,
      "app/pages/about.ts": `export default () => "about";`,
      "app/pages/blog/index.ts": `export default () => "blog";`,
      "app/pages/blog/[slug].ts": `export default () => "post";`,
      ...files,
    },
    config,
  )
  apps.push(app)
  for (const [file, bytes] of Object.entries(binary)) await Bun.write(join(app.root, file), bytes)
  const hamur = await createContext({ rootDir: app.root })
  const client = await buildClient(hamur)
  return { app, hamur, ...client }
}

test("writes hashed files under .output/public/_hamur/", async () => {
  const { app, manifest } = await build()
  const files = await readdir(join(app.root, ".output/public/_hamur"))
  expect(files.length).toBeGreaterThan(3)
  expect(manifest.entry).toMatch(/^\/_hamur\/[0-9a-f]{16}\.js$/)
  for (const file of files.filter((f) => !f.endsWith(".map"))) expect(file).toMatch(/^[0-9a-f]{16}\.(js|css|json)$/)
  expect(files).toContain(manifest.entry.replace("/_hamur/", ""))
}, 60_000)

test("a production client build leaves out the dev-only check of inline script functions", async () => {
  const { app } = await build({
    "app/pages/about.ts": `import { prehydrate } from "hamur/adapter"; export default () => typeof prehydrate;`,
  })
  const dir = join(app.root, ".output/public/_hamur")
  const code = (
    await Promise.all((await readdir(dir)).filter((f) => f.endsWith(".js")).map((f) => readFile(join(dir, f), "utf8")))
  ).join("\n")
  expect(code).toContain("data-hamur-p")
  expect(code).not.toContain("runs as a standalone script before hydration")
  expect(code).not.toContain("has no source to inline")
}, 60_000)

test("the manifest lists every route with its chunks", async () => {
  const { app, manifest } = await build()
  expect(Object.keys(manifest.routes).sort()).toEqual(["about", "blog", "blog-slug", "index"])
  const files = new Set(await readdir(join(app.root, ".output/public/_hamur")))
  for (const [name, route] of Object.entries(manifest.routes)) {
    expect(route.js.length, name).toBeGreaterThan(0)
    for (const file of [...route.js, ...route.css]) expect(files.has(file.replace("/_hamur/", "")), file).toBe(true)
    expect(route.js).not.toContain(manifest.entry)
  }
  const own = (name: string) => manifest.routes[name]!.js[manifest.routes[name]!.js.length - 1]!
  expect(own("about")).toMatch(/\/[0-9a-f]{16}\.js$/)
  expect(await Bun.file(join(app.root, ".output/public", own("about"))).text()).toContain('"about"')
  expect(own("about")).not.toBe(own("blog"))
}, 60_000)

test("route CSS is listed on the manifest", async () => {
  const { app, manifest } = await build()
  const all = [...manifest.css, ...Object.values(manifest.routes).flatMap((r) => r.css)]
  expect(all.length).toBeGreaterThan(0)
  const css = await Bun.file(join(app.root, ".output/public", all[0]!)).text()
  expect(css).toContain("color")
}, 60_000)

test("a page importing hamur/transitions.css puts the presets in the client CSS", async () => {
  const { app, manifest } = await build({
    "app/pages/about.ts": `import "hamur/transitions.css"; export default () => "about";`,
  })
  const all = [...manifest.css, ...Object.values(manifest.routes).flatMap((route) => route.css)]
  const css = (await Promise.all(all.map((file) => Bun.file(join(app.root, ".output/public", file)).text()))).join("\n")
  expect(css).toContain("view-transition-old")
  expect(css).toContain("hamur-fade-in")
  expect(css).toContain(".fade-enter-active")
  expect(css).toContain("prefers-reduced-motion")
}, 60_000)

test("code behind import.meta.server is absent from the client output", async () => {
  const { app } = await build({
    "app/pages/about.ts": `export default () => { if (import.meta.server) { return "SERVER_ONLY_MARKER"; } return "CLIENT_ONLY_MARKER"; };`,
  })
  const dir = join(app.root, ".output/public/_hamur")
  const text = (
    await Promise.all((await readdir(dir)).filter((f) => f.endsWith(".js")).map((f) => Bun.file(join(dir, f)).text()))
  ).join("\n")
  expect(text).toContain("CLIENT_ONLY_MARKER")
  expect(text).not.toContain("SERVER_ONLY_MARKER")
}, 60_000)

test("build:client:config can change the Bun.build config", async () => {
  const { app } = await build(
    { "app/pages/about.ts": `declare const HOOK_VALUE: string; export default () => HOOK_VALUE;` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", hooks: { "build:client:config": (c) => { c.define = { ...c.define, HOOK_VALUE: JSON.stringify("SET_BY_THE_HOOK") }; } } }));`,
  )
  const dir = join(app.root, ".output/public/_hamur")
  const text = (
    await Promise.all((await readdir(dir)).filter((f) => f.endsWith(".js")).map((f) => Bun.file(join(dir, f)).text()))
  ).join("\n")
  expect(text).toContain("SET_BY_THE_HOOK")
}, 60_000)

test("a failing client build names the problem", async () => {
  const app = await createApp({ "app/pages/index.ts": `import "./missing.ts"; export default () => "x";` })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await expect(buildClient(hamur)).rejects.toThrow(/client build failed[\s\S]*missing/)
}, 60_000)

test("a failing client build names file, line and column, the source line and a caret", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "x";`,
    "app/pages/bad.ts": `import x from "./nothere";\nexport default () => x;\n`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const error = await buildClient(hamur).then(
    () => undefined,
    (e: Error) => e,
  )
  expect(error?.message).toStartWith("HAMUR_E1178 The client build failed:\n")
  expect(error?.message).toContain(
    `app/pages/bad.ts:1:15: Could not resolve: "./nothere"\n  1 | import x from "./nothere";\n    |               ^`,
  )
  expect(error?.message).not.toContain("ResolveMessage")
}, 60_000)

test("a syntax error in a page names its file and line", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "x";`,
    "app/pages/broken.ts": "const a = 1;\nexport default () => `unterminated;\n",
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const error = await buildClient(hamur).then(
    () => undefined,
    (e: Error) => e,
  )
  expect(error?.message).toMatch(/app\/pages\/broken\.ts:2:\d+: /)
  expect(error?.message).toContain("  2 | export default () => `unterminated;")
}, 60_000)

const maps = async (root: string) =>
  (await readdir(join(root, ".output/public"), { recursive: true }))
    .map((file) => posix(file))
    .filter((file) => file.endsWith(".map"))

test("without build.sourcemap a production build writes no client source maps", async () => {
  const { app } = await build()
  expect(await maps(app.root)).toEqual([])
}, 60_000)

test("build.sourcemap: external publishes the client maps", async () => {
  const { app, manifest } = await build(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { sourcemap: "external" } }));`,
  )
  expect((await maps(app.root)).some((file) => file === `_hamur/${manifest.entry.split("/").at(-1)}.map`)).toBe(true)
}, 60_000)

test("app.baseURL without a leading slash serves the manifest under /docs/_hamur/", async () => {
  const { manifest } = await build(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { baseURL: "docs" } }));`,
  )
  expect(manifest.entry).toMatch(/^\/docs\/_hamur\/[0-9a-f]{16}\.js$/)
}, 60_000)

test("buildAssetsDir and baseURL set the manifest's public URLs", async () => {
  const { manifest } = await build(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { baseURL: "/docs/", buildAssetsDir: "/assets/" } }));`,
  )
  expect(manifest.entry).toMatch(/^\/docs\/assets\/[0-9a-f]{16}\.js$/)
}, 60_000)

test("nested routes each get a manifest entry", async () => {
  const { manifest } = await build({
    "app/pages/docs.ts": `export default () => "docs";`,
    "app/pages/docs/intro.ts": `export default () => "intro";`,
  })
  expect(manifest.routes.docs).toBeDefined()
  expect(manifest.routes["docs-intro"]).toBeDefined()
}, 60_000)

test("importing a .server.ts file from client code fails the build naming both files", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import { secret } from "../utils/secret.server"; export default () => String(secret);`,
    "app/utils/secret.server.ts": `export const secret = { secret: 1 };`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const error = await buildClient(hamur).then(
    () => undefined,
    (error: Error) => error,
  )
  expect(error?.message).toContain(
    "app/utils/secret.server.ts is server-only (.server file) and cannot be imported from client code: app/pages/index.ts → app/utils/secret.server.ts",
  )
}, 60_000)

test("the routes modules of a production build and the client bundle carry page files relative to rootDir, never an absolute path", async () => {
  const { app, hamur } = await build({})
  const routes = await hamur.vfs.source("#hamur/routes", "client")
  expect(routes).toContain('file: "app/pages/about.ts"')
  expect(routes.match(/^\s*file: .*$/gm)!.some((line) => line.includes(app.root))).toBe(false)
  const server = await hamur.vfs.source("#hamur/routes", "server")
  expect(server).toContain('file: "app/pages/about.ts"')
  expect(server.match(/^\s*file: .*$/gm)!.some((line) => line.includes(app.root))).toBe(false)
  const dir = join(app.root, ".output/public/_hamur")
  const text = (
    await Promise.all((await readdir(dir)).filter((f) => f.endsWith(".js")).map((f) => Bun.file(join(dir, f)).text()))
  ).join("\n")
  expect(text).toContain("app/pages/about.ts")
  expect(text).not.toContain(app.root)
}, 60_000)

test("the server's routes module of a production build carries load files relative to rootDir", async () => {
  const { app, hamur } = await build({ "app/pages/about.load.ts": `export const load = () => 1;` })
  const server = await hamur.vfs.source("#hamur/routes", "server")
  expect(server).toContain('loaderFile: "app/pages/about.load.ts"')
  expect(server.match(/^\s*loaderFile: .*$/gm)!.some((line) => line.includes(app.root))).toBe(false)
}, 60_000)

test("the client bundle carries the load of a load file but not its entries, nor what only entries imports", async () => {
  const { app } = await build({
    "app/utils/only-entries.ts": `export const helper = "HELPER_MARKER";`,
    "app/pages/blog/[slug].load.ts": `import { helper } from "../../utils/only-entries";\nexport const entries = () => [{ slug: "ENTRIES_MARKER" + helper }];\nexport const load = () => "LOAD_MARKER";\n`,
  })
  const dir = join(app.root, ".output/public/_hamur")
  const text = (
    await Promise.all((await readdir(dir)).filter((f) => f.endsWith(".js")).map((f) => Bun.file(join(dir, f)).text()))
  ).join("\n")
  expect(text).toContain("LOAD_MARKER")
  expect(text).not.toContain("ENTRIES_MARKER")
  expect(text).not.toContain("HELPER_MARKER")
}, 60_000)

test("client files are named <16 hex>, no output name has brackets and the manifest URLs exist", async () => {
  const { app, manifest } = await build({
    "app/pages/blog/[slug].ts": `import "./post.css"; export default () => "post";`,
    "app/pages/blog/post.css": `.p{color:blue}`,
  })
  const files = await readdir(join(app.root, ".output/public/_hamur"))
  expect(files.filter((file) => /[[\]]/.test(file))).toEqual([])
  expect(files).toContain(manifest.entry.replace("/_hamur/", ""))
  for (const file of files) expect(file).toMatch(/^[0-9a-f]{16}\.(js(\.map)?|css(\.map)?|json)$/)
  const urls = [
    manifest.entry,
    ...manifest.css,
    ...Object.values(manifest.routes).flatMap((route) => [...route.js, ...route.css]),
  ]
  expect(manifest.routes["blog-slug"]!.css).toHaveLength(1)
  for (const url of urls) expect(files).toContain(url.replace("/_hamur/", ""))
}, 60_000)

test("package.json imports resolve in the client build, and ~/ fails with the file and line", async () => {
  const pkg = JSON.stringify({
    name: "fixture",
    type: "module",
    imports: { "#app/*": "./app/*", "#shared/*": "./shared/*", "#c": "./lib/c.ts" },
  })
  const { app } = await build({
    "package.json": pkg,
    "app/utils/a.ts": `export const a = "AAA";`,
    "shared/s.ts": `export const s = "SSS";`,
    "lib/c.ts": `export const c = "CCC";`,
    "app/pages/index.ts": `import { a } from "#app/utils/a.ts"; import { s } from "#shared/s.ts"; import { c } from "#c"; export default () => a + s + c;`,
  })
  const files = await readdir(join(app.root, ".output/public/_hamur"))
  const text = (
    await Promise.all(
      files.filter((f) => f.endsWith(".js")).map((f) => Bun.file(join(app.root, ".output/public/_hamur", f)).text()),
    )
  ).join("\n")
  for (const value of ["AAA", "SSS", "CCC"]) expect(text).toContain(value)
  await expect(
    build({
      "app/utils/a.ts": `export const a = 1;`,
      "app/pages/index.ts": `export default () => "x";\nimport { a } from "~/utils/a";\nexport const b = a;`,
    }),
  ).rejects.toThrow(
    'app/pages/index.ts:2 imports "~/utils/a"; the ~ alias was removed: write "#app/utils/a" with "#app/*" in package.json imports, or a relative path',
  )
}, 60_000)

test("an imports specifier of a .server file in client code is still refused", async () => {
  await expect(
    build({
      "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }),
      "app/utils/db.server.ts": `export const db = 1;`,
      "app/pages/index.ts": `import { db } from "#app/utils/db.server.ts"; export default () => db;`,
    }),
  ).rejects.toThrow("server-only")
}, 60_000)

test("a page reading process.env.<NAME> fails the build with file, line, column and the runtime config advice", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "x";`,
    "app/components/x.ts": `export const x = (): string => {\n  const key = process.env.API_KEY;\n  return key + process.env["OTHER_KEY"] + process.env.NODE_ENV;\n};\n`,
    "app/pages/about.ts": `import { x } from "../components/x.ts"; export default () => x();`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const error = await buildClient(hamur).then(
    () => undefined,
    (error: Error) => error,
  )
  expect(error?.message).toBe(
    diagnostic(
      "HAMUR_E1179",
      [
        "The client build failed:",
        "app/components/x.ts:2:15: process.env.API_KEY reaches the client bundle; use useRuntimeConfig().public, import.meta.env or #hamur/env/public",
        "app/components/x.ts:3:16: process.env.OTHER_KEY reaches the client bundle; use useRuntimeConfig().public, import.meta.env or #hamur/env/public",
      ].join("\n"),
    ),
  )
}, 60_000)

test("a process.env read behind typeof process, in an import.meta.server branch or of NODE_ENV builds", async () => {
  const { manifest } = await build({
    "app/pages/about.ts": [
      `export default () => {`,
      `  const a = typeof process !== "undefined" ? process.env.GUARDED : "";`,
      `  const b = import.meta.server ? process.env.SERVER_ONLY : "";`,
      `  const c = process.env.NODE_ENV;`,
      `  return a + b + c;`,
      `};`,
    ].join("\n"),
  })
  expect(manifest.routes.about).toBeDefined()
}, 60_000)

test("a process.env read in server code (server/) does not fail the client build", async () => {
  const { manifest } = await build({
    "server/index.ts": `export { readKey } from "./key.ts";`,
    "server/key.ts": `import { defineHandler } from "hamur/server";\nexport const readKey = defineHandler({ method: "GET", handler: () => process.env.API_KEY });`,
  })
  expect(manifest.routes.about).toBeDefined()
}, 60_000)

test("a _meta.ts is a client chunk of the routes it covers, listed under manifest.folderConfig", async () => {
  const { manifest } = await build({
    "app/pages/admin/_meta.ts": `export const meta = { middleware: [() => {}] };`,
    "app/pages/admin/users.ts": `export default () => "users";`,
  })
  expect(Object.keys(manifest.folderConfig ?? {})).toEqual(["admin-users"])
  expect(manifest.folderConfig!["admin-users"]!.js.length).toBeGreaterThan(0)
}, 60_000)

const PIC = { "app/pic.png": new Uint8Array(5000).fill(7) }

test("every JS and CSS base name under _hamur is hex, and an asset keeps <name>-<hash>.<ext>", async () => {
  const { app, manifest } = await build(
    {
      "app/pages/about.ts": `import "./about.css"; export default () => "about";`,
      "app/pages/about.css": `.a{background:url(../pic.png)}`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { assetsInlineLimit: 0 } }));`,
    PIC,
  )
  const files = await readdir(join(app.root, ".output/public/_hamur"))
  const scripts = files.filter((file) => /\.(js|css)(\.map)?$/.test(file))
  expect(scripts.length).toBeGreaterThan(2)
  for (const file of scripts) expect(file.replace(/\.(js|css)(\.map)?$/, "")).toMatch(/^[0-9a-f]+$/)
  expect(files.filter((file) => /^pic-[0-9a-f]+\.png$/.test(file))).toHaveLength(1)
  expect(manifest.routes.about!.css[0]).toMatch(/\/[0-9a-f]{16}\.css$/)
}, 60_000)

test("build.hashSalt renames every JS and CSS file and no asset", async () => {
  const pages = {
    "app/pages/about.ts": `import "./about.css"; export default () => "about";`,
    "app/pages/about.css": `.a{background:url(../pic.png)}`,
  }
  const config = (salt: string) =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { assetsInlineLimit: 0, hashSalt: ${JSON.stringify(salt)} } }));`
  const names = async (salt: string) =>
    (await readdir(join((await build(pages, config(salt), PIC)).app.root, ".output/public/_hamur"))).sort()
  const plain = await names("")
  const salted = await names("pepper")
  const again = await names("pepper")
  expect(again).toEqual(salted)
  const code = (list: string[]) => list.filter((file) => /^[0-9a-f]{16}\.(js|css)/.test(file))
  const assets = (list: string[]) => list.filter((file) => !/^[0-9a-f]{16}\.(js|css)/.test(file))
  expect(code(plain).length).toBeGreaterThan(2)
  expect(code(salted)).toHaveLength(code(plain).length)
  for (const file of code(salted)) expect(code(plain)).not.toContain(file)
  expect(assets(salted)).toEqual(assets(plain))
  expect(assets(plain).length).toBeGreaterThan(0)
}, 120_000)

describe("Adapter.renderImports", () => {
  async function withRenderImports(renderImports: Adapter["renderImports"], config?: string) {
    const app = await createApp({ "app/pages/index.ts": `export default () => "home";` }, config)
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    hamur.adapter = { ...hamur.adapter, renderImports }
    return { hamur, label: adapterLabelOf(hamur) }
  }

  test("is called once with the client build's metafile and the working directory", async () => {
    const calls: RenderImportsInput[] = []
    const { hamur } = await withRenderImports((input) => (calls.push(input), {}))
    const { output } = await buildClient(hamur)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.cwd).toBe(process.cwd())
    expect(Object.keys(calls[0]!.metafile.inputs)).toEqual(Object.keys(output.metafile!.inputs))
  }, 60_000)

  test("is not called with app.scripts: false", async () => {
    let called = 0
    const { hamur } = await withRenderImports(
      () => (called++, {}),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { scripts: false } }));`,
    )
    await buildClient(hamur)
    expect(called).toBe(0)
  }, 60_000)

  test("a page named root and the app root get two keys of the graph's routes", async () => {
    const app = await createApp({
      "app/pages/index.ts": `export default () => "home";`,
      "app/pages/root.ts": `export default () => import("./_late.ts");`,
      "app/pages/_late.ts": `export default "late";`,
      "app/app.ts": `export default (page: unknown) => page;`,
    })
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    hamur.adapter = {
      ...hamur.adapter,
      renderImports: ({ metafile }) => {
        const key = (end: string) => Object.keys(metafile.inputs).find((input) => input.endsWith(end))!
        return { [key("app/pages/root.ts")]: [key("app/pages/_late.ts")] }
      },
    }
    const { manifest } = await buildClient(hamur)
    const url = manifest.importMap!["#hamur-chunk/graph"]!
    const graph = (await Bun.file(join(app.root, ".output/public", url.slice(1))).json()) as {
      routes: Record<string, number>
    }
    expect(graph.routes.root).toBeNumber()
    expect(graph.routes["app:root"]).toBeNumber()
    expect(graph.routes.root).not.toBe(graph.routes["app:root"])
  }, 60_000)

  test("a result that is not an object of string arrays fails the build", async () => {
    for (const [value, kind] of [
      [[], "array"],
      [null, "null"],
      [{ "app/pages/index.ts": "app/pages/x.ts" }, "string"],
      [{ "app/pages/index.ts": [1] }, "array"],
    ] as const) {
      const { hamur, label } = await withRenderImports(() => value as never)
      await expect(buildClient(hamur)).rejects.toThrow(
        diagnostic("HAMUR_E1350", `${label} renderImports() must return an object of string arrays (got ${kind})`),
      )
    }
  }, 120_000)

  test("a key or a value that is no module of the client build fails the build", async () => {
    const { hamur, label } = await withRenderImports(() => ({ "app/pages/a.tsx_A_component_x.js": [] }))
    await expect(buildClient(hamur)).rejects.toThrow(
      diagnostic(
        "HAMUR_E1351",
        `${label} renderImports(): "app/pages/a.tsx_A_component_x.js" is not a module of the client build`,
      ),
    )
    const own = await withRenderImports(({ metafile }) => ({
      [Object.keys(metafile.inputs).find((key) => key.endsWith("app/pages/index.ts"))!]: ["app/pages/missing.ts"],
    }))
    await expect(buildClient(own.hamur)).rejects.toThrow(
      diagnostic(
        "HAMUR_E1351",
        `${own.label} renderImports(): "app/pages/missing.ts" is not a module of the client build`,
      ),
    )
  }, 120_000)
})

describe("the warning of a stream rule on a page a foreign island buffers", () => {
  const page = (meta = "") => `${meta && `export const meta = ${meta}; `}export default () => "page";`
  const rules = `{ "/docs/**": { stream: true }, "/docs/off": { stream: false }, "/docs/ruled": { appLayout: "docs" } }`

  async function warned(held: Record<string, string[]>): Promise<string[]> {
    const app = await createApp(
      {
        "app/layouts/default.ts": page(),
        "app/layouts/docs.ts": page(),
        "app/pages/about.ts": page(`{ layout: "docs" }`),
        "app/pages/docs/basic.ts": page(),
        "app/pages/docs/computed.ts": `const name = "docs"; ${page("{ layout: name }")}`,
        "app/pages/docs/guide.ts": page(`{ layout: "docs" }`),
        "app/pages/docs/object.ts": page(`{ layout: { name: "docs" } }`),
        "app/pages/docs/off.ts": page(`{ layout: "docs" }`),
        "app/pages/docs/plain.ts": page("{ layout: false }"),
        "app/pages/docs/ruled.ts": page(),
        "app/pages/docs/set.ts": page(),
        "app/pages/docs/set/child.ts": page(),
        "app/pages/docs/team/_meta.ts": `export const meta = { layout: "docs" };`,
        "app/pages/docs/team/members.ts": page(),
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: ${rules} }));`,
    )
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      await warnStreamedIslands(hamur, new Map(Object.entries(held)))
      return warn.mock.calls
        .map((call) => String(call[0]))
        .filter((line) => line.includes("HAMUR_W1359"))
        .toSorted()
    } finally {
      warn.mockRestore()
    }
  }

  const lines = (library: string, ...routes: string[]) =>
    routes.map((route) => {
      const values = { route, library, pattern: `"/docs/**"` }
      return `[hamur] ${diagnostic("HAMUR_W1359", diagnostic("HAMUR_W1359", values))}`
    })

  test("a layout's island warns once for each route under the rule that renders the layout", async () => {
    expect(await warned({ "layout:docs": ["vue"] })).toEqual(
      lines("vue", "/docs/guide", "/docs/object", "/docs/ruled", "/docs/team/members"),
    )
    expect(await warned({ "layout:default": ["vue"] })).toEqual(
      lines("vue", "/docs/basic", "/docs/set", "/docs/set/child"),
    )
  }, 60_000)

  test("the root's island warns once for every route under the rule", async () => {
    const routes = ["basic", "computed", "guide", "object", "plain", "ruled", "set", "set/child", "team/members"]
    expect(await warned({ root: ["solid"] })).toEqual(lines("solid", ...routes.map((route) => `/docs/${route}`)))
  }, 60_000)

  test("a parent route's island warns for its children, a not-found component's for none", async () => {
    expect(await warned({ "docs-set": ["vue"] })).toEqual(lines("vue", "/docs/set", "/docs/set/child"))
    expect(await warned({ ":not-found": ["vue"], "docs-guide:not-found": ["vue"] })).toEqual([])
  }, 60_000)

  test("one warning names the libraries of every entry that buffers the route", async () => {
    const found = await warned({ root: ["solid"], "layout:docs": ["vue"], "docs-guide": ["svelte", "vue"] })
    expect(found).toContain(lines("solid, svelte, vue", "/docs/guide")[0]!)
    expect(found.filter((line) => line.includes("/docs/guide "))).toHaveLength(1)
  }, 60_000)
})
