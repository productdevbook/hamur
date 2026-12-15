import { afterAll, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import {
  analyzeHTML,
  analyzeTarget,
  readInsights,
  writeAnalyze,
  type AnalyzeStats,
  type AnalyzeTarget,
} from "./analyze.ts"
import { cliEnv } from "../../../../tests/utils/cli-env.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const apps: FakeApp[] = []
const dirs: string[] = []
afterAll(async () => {
  await Promise.all(apps.map((app) => app.cleanup()))
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

const temp = async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-analyze-"))
  dirs.push(dir)
  return dir
}

const output = (bytes: number, inputs: Record<string, number>) => ({
  bytes,
  inputs: Object.fromEntries(Object.entries(inputs).map(([path, bytesInOutput]) => [path, { bytesInOutput }])),
  imports: [],
  exports: [],
})

const sumOf = (target: AnalyzeTarget, file: string) =>
  target.chunks
    .find((chunk) => chunk.file === file)!
    .packages.reduce((total, pkg) => total + pkg.modules.reduce((n, module) => n + module.bytes, 0), 0)

async function target(
  outputs: Record<string, ReturnType<typeof output>>,
  files: Record<string, string> = {},
  importMap?: Record<string, string>,
) {
  const outdir = await temp()
  for (const [file, text] of Object.entries(files)) await Bun.write(join(outdir, file), text)
  return analyzeTarget({ metafile: { inputs: {}, outputs } as Bun.BuildMetafile, outdir, rootDir: "/app", importMap })
}

test("analyzeTarget groups modules by package, adds an (other) remainder and keeps the sum at the chunk size", async () => {
  const stats = await target(
    {
      "./0123456789abcdef.js": output(1000, {
        "/app/node_modules/react-dom/index.js": 400,
        "/app/node_modules/@scope/pkg/a.js": 100,
        "/app/app/pages/index.ts": 200,
        "hamur-virtual:#hamur/routes": 50,
        "/app/app/empty.ts": 0,
      }),
      "./fedcba9876543210.js": output(100, { "/app/app/a.ts": 70, "/app/app/b.ts": 60 }),
    },
    { "0123456789abcdef.js": "x".repeat(1000) },
    { "#hamur/entry": "/_hamur/0123456789abcdef.js" },
  )
  const [first, second] = stats.chunks
  expect(first!.key).toBe("#hamur/entry")
  expect(first!.gzip).toBeGreaterThan(0)
  expect(first!.gzip).toBeLessThan(1000)
  expect(first!.packages.map((pkg) => [pkg.name, pkg.bytes])).toEqual([
    ["react-dom", 400],
    ["(other)", 250],
    ["(app)", 200],
    ["@scope/pkg", 100],
    ["(virtual)", 50],
  ])
  expect(first!.packages.find((pkg) => pkg.name === "(app)")!.modules).toEqual([
    { path: "app/pages/index.ts", bytes: 200 },
  ])
  expect(sumOf(stats, first!.file)).toBe(1000)
  expect(second!.key).toBeUndefined()
  expect(second!.gzip).toBe(0)
  expect(sumOf(stats, second!.file)).toBe(100)
  expect(stats.bytes).toBe(1100)
})

test("analyzeTarget lists only JS outputs, .mjs included", async () => {
  const stats = await target({
    "./index.mjs": output(10, { "/app/server/a.ts": 10 }),
    "./chunks/x.mjs": output(5, {}),
    "./a.css": output(3, {}),
    "./a.js.map": output(3, {}),
  })
  expect(stats.chunks.map((chunk) => chunk.file)).toEqual(["chunks/x.mjs", "index.mjs"])
})

test("analyzeHTML is one self-contained page with an inline SVG, escaped names and no external URL", async () => {
  const stats = await target(
    { "./<b>&.js": output(300, { '/app/node_modules/x"y/index.js': 100, "/app/app/<img src=x>.ts": 150 }) },
    {},
    { '"><script>': "/_hamur/<b>&.js" },
  )
  const html = analyzeHTML("client", stats, [{ route: "<i>", loads: 2, chunks: [{ file: "<b>&.js", loads: 1 }] }])
  expect(html).toStartWith("<!doctype html>")
  expect(html).toContain("<svg ")
  expect(html).not.toContain("<script")
  expect(html).not.toContain("<b>")
  expect(html).not.toContain("<img")
  expect(html).not.toContain("<i>")
  expect(html).toContain("&#60;b&#62;&#38;.js")
  expect(html).not.toMatch(/(?:src|href)="https?:|url\(https?:|@import/)
  expect(html).toContain("50%")
})

test("readInsights counts the page loads and chunk loads per route from an array or a reports body", () => {
  const chunks = (route: string, files: string[]) => ({ type: "chunks", route, path: "/", chunks: files })
  const reports = [
    chunks("home", ["a.js", "b.js"]),
    chunks("home", ["a.js", "a.js"]),
    chunks("about", ["c.js"]),
    { type: "vital", name: "LCP" },
    { type: "chunks", route: 1, chunks: [] },
  ]
  const expected = [
    {
      route: "home",
      loads: 2,
      chunks: [
        { file: "a.js", loads: 2 },
        { file: "b.js", loads: 1 },
      ],
    },
    { route: "about", loads: 1, chunks: [{ file: "c.js", loads: 1 }] },
  ]
  expect(readInsights(JSON.stringify(reports), "r.json")).toEqual(expected)
  expect(readInsights(JSON.stringify({ reports }), "r.json")).toEqual(expected)
  expect(() => readInsights("nope", "r.json")).toThrow("HAMUR_E1437 --insights r.json is not JSON")
  expect(() => readInsights("{}", "r.json")).toThrow(
    "HAMUR_E1438 --insights r.json must hold an array of client reports",
  )
})

test("writeAnalyze json writes stats.json with the client and server targets and no HTML", async () => {
  const dir = join(await temp(), "analyze")
  const metafile = (name: string) =>
    ({ inputs: {}, outputs: { [name]: output(40, { "/app/app/a.ts": 40 }) } }) as Bun.BuildMetafile
  const written = await writeAnalyze({
    mode: "json",
    dir,
    client: { metafile: metafile("./0123456789abcdef.js"), outdir: dir, rootDir: "/app" },
    server: { metafile: metafile("./index.mjs"), outdir: dir, rootDir: "/app" },
  })
  expect(written).toEqual([join(dir, "stats.json")])
  expect(await readdir(dir)).toEqual(["stats.json"])
  const stats = JSON.parse(await readFile(join(dir, "stats.json"), "utf8")) as AnalyzeStats
  expect(stats).toEqual({
    client: {
      bytes: 40,
      gzip: 0,
      chunks: [
        {
          file: "0123456789abcdef.js",
          bytes: 40,
          gzip: 0,
          packages: [{ name: "(app)", bytes: 40, modules: [{ path: "app/a.ts", bytes: 40 }] }],
        },
      ],
    },
    server: {
      bytes: 40,
      gzip: 0,
      chunks: [
        {
          file: "index.mjs",
          bytes: 40,
          gzip: 0,
          packages: [{ name: "(app)", bytes: 40, modules: [{ path: "app/a.ts", bytes: 40 }] }],
        },
      ],
    },
  })
})

const hamur = (root: string, ...args: string[]) =>
  Bun.spawn([process.execPath, join(import.meta.dir, "../../bin/hamur.ts"), "build", root, ...args], {
    env: cliEnv(),
    stdout: "pipe",
    stderr: "pipe",
  })

async function run(root: string, ...args: string[]) {
  const proc = hamur(root, ...args)
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout, stderr, code }
}

const pages = {
  "app/pages/index.ts": "export default () => 'home';\n",
  "app/pages/about.ts": "export default () => 'about';\n",
}

test("hamur build --analyze=html writes both pages with every client chunk file name and modules within 1 % of each chunk", async () => {
  const app = await createApp(pages)
  apps.push(app)
  const { stdout, code } = await run(app.root, "--analyze=html")
  expect(code).toBe(0)
  expect(stdout).toContain(".hamur/analyze/client.html")
  const html = await readFile(join(app.root, ".hamur/analyze/client.html"), "utf8")
  expect(html).not.toContain('src="http')
  expect(html).not.toContain('href="http')
  expect(html).toContain("<svg ")
  const files = (await readdir(join(app.root, ".output/public"), { recursive: true }))
    .map((file) => posix(file))
    .filter((file) => /(?:^|\/)[0-9a-f]{16}\.js$/.test(file))
    .map((file) => file.split("/").pop()!)
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) expect(html).toContain(file)
  expect(await readFile(join(app.root, ".hamur/analyze/server.html"), "utf8")).toContain(".mjs")
  const json = await run(app.root, "--analyze=json")
  expect(json.code).toBe(0)
  const stats = JSON.parse(await readFile(join(app.root, ".hamur/analyze/stats.json"), "utf8")) as AnalyzeStats
  for (const chunk of stats.client.chunks) {
    const sum = chunk.packages.reduce((total, pkg) => total + pkg.modules.reduce((n, module) => n + module.bytes, 0), 0)
    expect(Math.abs(sum - chunk.bytes)).toBeLessThanOrEqual(chunk.bytes * 0.01)
    expect(chunk.gzip).toBeGreaterThan(0)
  }
  expect(stats.client.chunks.map((chunk) => chunk.file).sort()).toEqual(expect.arrayContaining(files))
  expect(stats.client.chunks.some((chunk) => chunk.key !== undefined)).toBe(true)
  expect(stats.server!.chunks.every((chunk) => chunk.file.endsWith(".mjs"))).toBe(true)
}, 120_000)

test("hamur build --analyze=html --insights shows the chunks each route loaded", async () => {
  const app = await createApp(pages)
  apps.push(app)
  await app.write(
    "reports.json",
    JSON.stringify({ reports: [{ type: "chunks", route: "about", path: "/about", chunks: ["0000000000000000.js"] }] }),
  )
  const { code } = await run(app.root, "--analyze=html", "--insights", join(app.root, "reports.json"))
  expect(code).toBe(0)
  const html = await readFile(join(app.root, ".hamur/analyze/client.html"), "utf8")
  expect(html).toContain("Chunks loaded per route")
  expect(html).toContain("0000000000000000.js")
  expect(html).toContain("(not in this build)")
}, 120_000)

test("--analyze=pdf, --insights without --analyze=html and an unreadable --insights file fail before the build", async () => {
  const app = await createApp(pages)
  apps.push(app)
  const pdf = await run(app.root, "--analyze=pdf")
  expect(pdf.code).toBe(2)
  expect(pdf.stderr).toContain('--analyze takes html or json (got "pdf")')
  for (const args of [
    ["--insights", "r.json"],
    ["--analyze", "--insights", "r.json"],
    ["--analyze=json", "--insights", "r.json"],
  ]) {
    const result = await run(app.root, ...args)
    expect(result.code).toBe(2)
    expect(result.stderr).toContain("--insights needs --analyze=html")
  }
  const missing = await run(app.root, "--analyze=html", "--insights", join(app.root, "none.json"))
  expect(missing.code).toBe(1)
  expect(missing.stderr).toContain("none.json does not exist")
  expect(existsSync(join(app.root, ".output"))).toBe(false)
}, 120_000)
