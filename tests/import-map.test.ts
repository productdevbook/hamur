import { afterEach, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { clientBundle } from "./utils/dev.ts"
import { buildFixture, freePort, linkPackages, type Fixture, type FixtureOptions } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const REPO = join(import.meta.dir, "..")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")
const URL_OF_WIDGET = "https://r.test/w.js"
const IMPORT_MAP = { "remote/widget": URL_OF_WIDGET }

const WIDGET_FILES: Record<string, string> = {
  "app/widget.ts": `export const load = () => import("remote/widget");\n(globalThis as Record<string, unknown>).__widget = load;\n`,
  "app/pages/index.ts": `import "../widget.ts";\n\nexport default function Home(): string {\n  return "<h1>Home</h1>";\n}\n`,
  "app/pages/about.ts": `export default function About(): string {\n  return "<h1>About</h1>";\n}\n`,
}

const withWidget =
  (prepare?: FixtureOptions["prepare"]): NonNullable<FixtureOptions["prepare"]> =>
  async (root) => {
    for (const [file, source] of Object.entries(WIDGET_FILES)) await writeFile(join(root, file), source)
    await prepare?.(root)
  }

const importMapOf = (html: string) => {
  const text = /<script type="importmap"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1]
  return text === undefined
    ? undefined
    : (JSON.parse(text) as { imports: Record<string, string>; integrity?: Record<string, string> })
}

const fixtures: Fixture[] = []
const roots: string[] = []
const procs: Bun.Subprocess<"ignore", "pipe", "pipe">[] = []

afterEach(async () => {
  for (const fixture of fixtures.splice(0)) await fixture.close()
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

test('app.importMap is in the import map of every prerendered document, the client chunk keeps import("remote/widget"), and build.sri writes no integrity for it', async () => {
  const app = await buildFixture("base-html", {
    preset: "static",
    config: { app: { scripts: true, importMap: IMPORT_MAP }, build: { sri: "sha384" } },
    prepare: withWidget(),
  })
  fixtures.push(app)
  for (const path of ["/", "/about"]) {
    const map = importMapOf(await app.html(path))
    expect(map?.imports["remote/widget"]).toBe(URL_OF_WIDGET)
    expect(map?.imports["#hamur-chunk/entry"]).toMatch(/^\/_hamur\/[0-9a-f]{16}\.js$/)
    expect(Object.keys(map?.integrity ?? {}).length).toBeGreaterThan(0)
    expect(map?.integrity?.[URL_OF_WIDGET]).toBeUndefined()
  }
  const dir = join(app.root, ".output/public/_hamur")
  const chunks = (await readdir(dir)).filter((file) => /^[0-9a-f]{16}\.js$/.test(file))
  const sources = await Promise.all(chunks.map((file) => readFile(join(dir, file), "utf8")))
  expect(sources.some((source) => source.includes('import("remote/widget")'))).toBe(true)
}, 180_000)

test('a server build keeps import("remote/widget") external and succeeds; without the entry it fails to resolve', async () => {
  const app = await buildFixture("base-html", {
    preset: "bun",
    config: { app: { scripts: true, importMap: IMPORT_MAP } },
    prepare: withWidget(),
  })
  fixtures.push(app)
  const served = await app.fetch("/", { headers: { accept: "text/html" } })
  expect(importMapOf(await served.text())?.imports["remote/widget"]).toBe(URL_OF_WIDGET)
  const server = join(app.root, ".output/server")
  const files = (await readdir(server, { recursive: true })).filter((file) => file.endsWith(".mjs"))
  const texts = await Promise.all(files.map((file) => readFile(join(server, file), "utf8")))
  expect(texts.some((text) => text.includes('import("remote/widget")'))).toBe(true)
  await expect(
    buildFixture("base-html", { preset: "bun", config: { app: { scripts: true } }, prepare: withWidget() }),
  ).rejects.toThrow("remote/widget")
}, 180_000)

test('clientBundle "single" and "inline" documents carry the import map', async () => {
  for (const clientBundle of ["single", "inline"] as const) {
    const app = await buildFixture("client-bundle-html", {
      preset: "static",
      config: { build: { clientBundle }, app: { history: "hash", importMap: IMPORT_MAP } },
      prepare: withWidget(),
    })
    fixtures.push(app)
    const html = await readFile(join(app.root, ".output/public/index.html"), "utf8")
    expect(importMapOf(html)).toEqual({ imports: IMPORT_MAP })
  }
}, 240_000)

test("a path value stays as written under app.cdnURL", async () => {
  const app = await buildFixture("base-html", {
    preset: "static",
    config: {
      app: { scripts: true, cdnURL: "https://cdn.test/", importMap: { ...IMPORT_MAP, "local/widget": "/vendor/w.js" } },
    },
    prepare: withWidget(),
  })
  fixtures.push(app)
  const map = importMapOf(await app.html("/"))
  expect(map?.imports["local/widget"]).toBe("/vendor/w.js")
  expect(map?.imports["#hamur-chunk/entry"]).toStartWith("https://cdn.test/")
}, 180_000)

test('hamur dev writes a document import map of these entries only and leaves import("remote/widget") external in the client', async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-import-map-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/base-html"), root, { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { importMap: ${JSON.stringify(IMPORT_MAP)} } }));\n`,
  )
  for (const [file, source] of Object.entries(WIDGET_FILES))
    await writeFile(join(root, file), source.replace("<h1>Home</h1>", "<h1>IMPORT_MAP_MARKER</h1>"))
  await linkPackages(root)
  const port = freePort()
  let output = ""
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  const end = Date.now() + 40_000
  while (!output.includes("Local:") && Date.now() < end) await Bun.sleep(100)
  const html = await (await fetch(`http://localhost:${port}/`, { headers: { accept: "text/html" } })).text()
  expect(importMapOf(html)).toEqual({ imports: IMPORT_MAP })
  const { source } = await clientBundle(`http://localhost:${port}`, "remote/widget")
  // Bun's dev client turns a runtime import into hmr.dynamicImport("remote/widget"); a bundled module would have no specifier left
  const around = [...source.matchAll(/remote\/widget/g)].map((hit) =>
    source.slice(Math.max(0, hit.index - 80), hit.index + 40),
  )
  expect(
    around.some((text) => /(?:import|dynamicImport)\(\s*["'`]remote\/widget["'`]\s*\)/.test(text)),
    JSON.stringify(around),
  ).toBe(true)
}, 120_000)
