import { afterAll, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { analyzeChunks, chunkSizeWarning, formatSize, formatTable, type OutputFile } from "./report.ts"
import { diagnostic } from "../shared/diagnostics.ts"

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

test("formatSize picks B, kB or MB", () => {
  expect(formatSize(12)).toBe("12 B")
  expect(formatSize(1500)).toBe("1.50 kB")
  expect(formatSize(2_500_000)).toBe("2.50 MB")
})

test("formatTable aligns the columns under a header", () => {
  const lines = formatTable([
    { file: "public/a.js", size: 1500, gzip: 700 },
    { file: "server/index.mjs", size: 12, gzip: 30 },
  ])
  expect(new Set(lines.map((line) => line.length)).size).toBe(1)
  expect(lines[0]).toStartWith("File")
  expect(lines[1]).toContain("1.50 kB")
})

const blog = (count: number): OutputFile[] => [
  ...Array.from({ length: count }, (_, i) => ({ file: `public/blog/post-${i}/index.html`, size: 4000, gzip: 1000 })),
  ...Array.from({ length: count }, (_, i) => ({ file: `public/feed/post-${i}.json`, size: 2000, gzip: 500 })),
  { file: "public/_hamur/chunk-abc.js", size: 9000, gzip: 3000 },
  { file: "public/_hamur/client-entry-abc.js", size: 20_000, gzip: 7000 },
  { file: "public/favicon.ico", size: 100, gzip: 90 },
  { file: "server/index.mjs", size: 50_000, gzip: 12_000 },
  { file: "hamur.json", size: 300, gzip: 200 },
]

test("formatTable sums the files of public/ per directory above 50 files and keeps server files, chunks and top-level files", () => {
  const lines = formatTable(blog(3000), { assetsPath: "_hamur/" })
  expect(lines).toHaveLength(1 + 7)
  const text = lines.join("\n")
  expect(text).toMatch(/^public\/feed\/ \(3000 files\)\s+6\.00 MB\s+1\.50 MB$/m)
  expect(text).toMatch(/^public\/blog\/ \(3000 files\)\s+12\.00 MB\s+3\.00 MB$/m)
  for (const own of [
    "public/_hamur/chunk-abc.js",
    "public/_hamur/client-entry-abc.js",
    "public/favicon.ico",
    "server/index.mjs",
    "hamur.json",
  ])
    expect(text).toContain(own)
  expect(text).not.toContain("post-1")
})

test("formatTable prints every file at 50 files or fewer, and with all", () => {
  const nested = (count: number): OutputFile[] =>
    Array.from({ length: count }, (_, i) => ({ file: `public/dir/f${i}.txt`, size: 1, gzip: 1 }))
  expect(formatTable(nested(50))).toHaveLength(1 + 50)
  expect(formatTable(nested(51))).toHaveLength(1 + 1)
  expect(formatTable(nested(51), { all: true })).toHaveLength(1 + 51)
})

test("analyzeChunks lists each JS chunk with its largest modules, biggest first, capped at the limit", () => {
  const inputs = Object.fromEntries(
    Array.from({ length: 25 }, (_, i) => [
      `${process.cwd()}/app/m${String(i).padStart(2, "0")}.ts`,
      { bytesInOutput: (i + 1) * 100 },
    ]),
  )
  const metafile = {
    inputs: {},
    outputs: {
      "./chunk-b.js": { bytes: 32_500, inputs, imports: [], exports: [] },
      "./client-entry-a.js": {
        bytes: 900,
        inputs: { "hamur-virtual:#hamur/routes": { bytesInOutput: 800 }, "app/empty.ts": { bytesInOutput: 0 } },
        imports: [],
        exports: [],
      },
      "./client-entry-a.css": { bytes: 10, inputs: {}, imports: [], exports: [] },
    },
  } as unknown as Bun.BuildMetafile
  const lines = analyzeChunks(metafile, process.cwd())
  expect(lines[0]).toBe("chunk-b.js  32.50 kB  (25 modules, largest 20)")
  expect(lines[1]).toBe("  2.50 kB  app/m24.ts")
  expect(lines[20]).toBe("    600 B  app/m05.ts")
  expect(lines[21]).toBe("")
  expect(lines.slice(22)).toEqual(["client-entry-a.js  900 B  (1 modules)", "  800 B  hamur-virtual:#hamur/routes"])
})

test("hamur build --analyze prints the client chunks with their modules after the output table", async () => {
  const app = await createApp({
    "app/pages/index.ts": "export default () => 'home';\n",
    "app/pages/about.ts": "export default () => 'about';\n",
  })
  apps.push(app)
  const proc = Bun.spawn(
    [process.execPath, join(import.meta.dir, "../../bin/hamur.ts"), "build", app.root, "--analyze"],
    { stdout: "pipe", stderr: "pipe" },
  )
  const [stdout, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited])
  expect(code).toBe(0)
  const report = stdout.slice(stdout.indexOf("Largest modules per client chunk:"))
  const entry = (
    JSON.parse(await Bun.file(join(app.root, ".output/server/manifest.json")).text()) as { entry: string }
  ).entry
    .split("/")
    .at(-1)!
  expect(report).toContain(`\n${entry}  `)
  expect(report).toMatch(/\n[0-9a-f]{16}\.js  [\d.]+ k?B  \(\d+ modules/)
  expect(report).toContain("app/pages/about.ts")
  expect(report).toContain("Built ")
})

const chunkMetafile = (bytes: number) =>
  ({
    inputs: {},
    outputs: {
      "./client-entry-a.js": {
        bytes: 2000,
        inputs: { "node_modules/react-dom/index.js": { bytesInOutput: 1500 } },
        imports: [],
        exports: [],
      },
      "./0123456789abcdef.js": {
        bytes,
        inputs: {
          "/app/node_modules/react-dom/cjs/react-dom.js": { bytesInOutput: 300_000 },
          "/app/node_modules/.bun/chart.js@4.0.0/node_modules/chart.js/dist/chart.js": { bytesInOutput: 200_000 },
          "/app/node_modules/@scope/small/index.js": { bytesInOutput: 5000 },
          "/app/node_modules/react-dom/index.js": { bytesInOutput: 10_000 },
          "app/pages/index.ts": { bytesInOutput: 90_000 },
        },
        imports: [],
        exports: [],
      },
    },
  }) as unknown as Bun.BuildMetafile

test("chunkSizeWarning names a chunk over the limit with its two largest packages", () => {
  const warning = chunkSizeWarning(chunkMetafile(600 * 1024), 500)
  expect(warning).toBe(
    "[hamur] " +
      diagnostic(
        "HAMUR_W1202",
        "1 client chunk is larger than 500 KiB after minification: 0123456789abcdef.js (600 KiB, react-dom, chart.js); split them with import() or raise build.chunkSizeWarningLimit",
      ),
  )
})

test("chunkSizeWarning is silent under the limit and with a limit of 0", () => {
  expect(chunkSizeWarning(chunkMetafile(400 * 1024), 500)).toBeUndefined()
  expect(chunkSizeWarning(chunkMetafile(600 * 1024), 0)).toBeUndefined()
})

test("chunkSizeWarning counts several large chunks", () => {
  const metafile = chunkMetafile(600 * 1024)
  metafile.outputs["./b.js"] = { ...metafile.outputs["./0123456789abcdef.js"]!, bytes: 700 * 1024 }
  expect(chunkSizeWarning(metafile, 500)).toStartWith(
    "[hamur] HAMUR_W1202 2 client chunks are larger than 500 KiB after minification: 0123456789abcdef.js (600 KiB, react-dom, chart.js), b.js (700 KiB, react-dom, chart.js);",
  )
})
