import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const bin = join(import.meta.dir, "../../bin/hamur.ts")
const apps: FakeApp[] = []

async function hamur(...args: string[]) {
  const proc = Bun.spawn([process.execPath, bin, ...args], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout, stderr, code, all: `${stdout}\n${stderr}` }
}

async function app(files: Record<string, string>, config: string): Promise<FakeApp> {
  const created = await createApp(files, config)
  apps.push(created)
  return created
}

async function textsUnder(dir: string): Promise<string> {
  const names = (await readdir(dir, { recursive: true })).map(String).filter((name) => /\.(?:m?js|html)$/.test(name))
  return (await Promise.all(names.map((name) => Bun.file(join(dir, name)).text()))).join("\n")
}

async function statusOf(root: string, path: string): Promise<number> {
  const script = `const server = (await import(${JSON.stringify(join(root, ".output/server/index.mjs"))})).default; const response = await server.fetch(new Request("http://localhost${path}")); console.log(response.status); process.exit(0);`
  const proc = Bun.spawn([process.execPath, "-e", script], { stdout: "pipe", stderr: "pipe" })
  const out = await new Response(proc.stdout).text()
  await proc.exited
  return Number(out.trim())
}

const FILES = {
  "app/pages/a.ts": `export default () => "page-a-marker";`,
  "app/pages/b.ts": `export default () => "page-b-marker";`,
}
const CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/a": { prerender: true }, "/b": { prerender: true } } }));`

let routed: FakeApp
let built: Awaited<ReturnType<typeof hamur>>

beforeAll(async () => {
  routed = await app(FILES, CONFIG)
  built = await hamur("build", routed.root, "--routes", "/a")
}, 120_000)
afterAll(() => Promise.all(apps.map((created) => created.cleanup())))

test("--routes /a bundles and prerenders only /a, and /b answers 404", async () => {
  expect(built.code).toBe(0)
  const client = await textsUnder(join(routed.root, ".output/public/_hamur"))
  expect(client).toContain("page-a-marker")
  expect(client).not.toContain("page-b-marker")
  expect(await textsUnder(join(routed.root, ".output/server"))).not.toContain("page-b-marker")
  expect(await Bun.file(join(routed.root, ".output/public/a/index.html")).exists()).toBe(true)
  expect(await Bun.file(join(routed.root, ".output/public/b/index.html")).exists()).toBe(false)
  expect(await statusOf(routed.root, "/a")).toBe(200)
  expect(await statusOf(routed.root, "/b")).toBe(404)
}, 60_000)

test("the build prints how many pages the output serves", () => {
  expect(built.all).toContain(
    "[hamur] " + diagnostic("HAMUR_W1200", "--routes: this output serves 1 of 2 pages and is not for deployment"),
  )
})

test("hamur.json records the filter", async () => {
  const info = await Bun.file(join(routed.root, ".output/hamur.json")).json()
  expect(info.routeFilter).toEqual(["/a"])
  expect(info.routes).toEqual(["/a"])
})

test("hamur deploy refuses an output built with --routes", async () => {
  const r = await hamur("deploy", routed.root, "--prebuilt")
  expect(r.code).toBe(1)
  expect(r.stderr).toContain(
    'error: HAMUR_E0119 .output was built with --routes "/a"; build again without --routes before deploying',
  )
})

test("--routes with no pattern or with a pattern that matches no page fails", async () => {
  const empty = await hamur("build", routed.root, "--routes", " , ")
  expect(empty.code).toBe(2)
  expect(empty.stderr).toContain('error: HAMUR_E0081 --routes needs patterns such as "/blog/**"')
  const none = await hamur("build", routed.root, "--routes", "/nope")
  expect(none.code).toBe(1)
  expect(none.stderr).toContain('error: HAMUR_E0083 --routes "/nope" matches no page')
}, 60_000)

test("--debug-prerender stops at the failing page and prints its request path and the mapped stack", async () => {
  const failing = await app(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/pages/x.ts": `import { read } from "hamur/app";\nimport { getX } from "#server";\nexport const reads = { x: read(getX) };\nexport default () => "x";`,
      "server/index.ts": `export { getX } from "./x.ts";\n`,
      "server/x.ts": [
        'import { defineHandler } from "hamur/server";',
        'export const getX = defineHandler({ method: "GET", handler: () => {',
        "  const x = 1;",
        '  throw new Error("boom " + x);',
        "} });",
      ].join("\n"),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  const r = await hamur("generate", failing.root, "--debug-prerender")
  expect(r.code).toBe(1)
  expect(r.stderr).toContain("Prerender stopped at /x (--debug-prerender)")
  expect(r.stderr).toContain("boom 1")
  expect(r.stderr).toContain("server/x.ts:4")
}, 120_000)
