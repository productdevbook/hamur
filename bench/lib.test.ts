import { expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildClient, clientOutDir } from "../packages/hamur/src/build/client.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { linkPackages } from "../tests/utils/app.ts"
import { CLIENT_ENTRY_INPUT } from "../packages/hamur/src/build/manifest.ts"
import {
  attribute,
  clientBytes,
  entryClosure,
  floorAppSource,
  generateTree,
  homeRoute,
  median,
  pageSource,
  parseOha,
  sourceKey,
  verdict,
} from "./lib.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

async function tree(n: number) {
  const dir = await mkdtemp(join(tmpdir(), "bench-tree-"))
  await generateTree(dir, n)
  const read = (i: number) => readFile(join(dir, `C${i}.tsx`), "utf8")
  return { dir, read }
}

test("a tree of 7 has 7 files, the root renders C1 and C2, a leaf renders no child", async () => {
  const { dir, read } = await tree(7)
  try {
    expect((await readdir(dir)).length).toBe(7)
    const root = await read(0)
    expect(root).toContain("<C1 />")
    expect(root).toContain("<C2 />")
    expect(root).not.toContain("<C3 />")
    const leaf = await read(6)
    expect(leaf).not.toMatch(/<C\d+ \/>/)
    expect(leaf).not.toContain("import { C")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("exactly the indices divisible by ten use useState", async () => {
  const { dir, read } = await tree(35)
  try {
    for (let i = 0; i < 35; i++) {
      const source = await read(i)
      expect(source.includes("useState")).toBe(i % 10 === 0)
      expect(source.includes("<button")).toBe(i % 10 === 0)
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("the Hamur page and the floor entry import the same tree root", () => {
  const root = (source: string) => /import \{ C0 \} from "(?:\.\.?)\/tree\/C0"/.test(source)
  expect(root(pageSource(7))).toBe(true)
  expect(root(floorAppSource(7))).toBe(true)
})

test("median takes the middle run", () => {
  expect(median([3, 1, 2])).toBe(2)
})

test("verdict appends over budget past the budget only", () => {
  expect(verdict(10000, 0.42)).toBe("over the floor at 10,000: 0.42 s (budget 1.0 s)")
  expect(verdict(10000, 1.5)).toBe("over the floor at 10,000: 1.50 s (budget 1.0 s) over budget")
})

test("attribute gives every byte to a key, the bytes no segment claims to glue", () => {
  const rows = attribute("ab\ncd", { sources: ["x", "y"], mappings: "CAAA;ACAA" }, (source) => source)
  expect([...rows].map(([key, bytes]) => [key, Buffer.concat(bytes).toString()])).toEqual([
    ["glue", "a\n"],
    ["x", "b"],
    ["y", "cd"],
  ])
})

test("sourceKey names the row of a source", () => {
  expect(sourceKey("/r/node_modules/.bun/react-dom@1/node_modules/react-dom/client.js", "/r")).toBe("package:react-dom")
  expect(sourceKey("/r/packages/hamur/src/app/head.ts", "/r")).toBe("runtime:src/app/head.ts")
  expect(sourceKey("/x/hamur-virtual:#hamur/config", "/r")).toBe("runtime:#hamur/config")
  expect(sourceKey("/r/packages/adapter-react/src/context.ts", "/r")).toBe("adapter:src/context.ts")
  expect(sourceKey("/r/app/tree/C0.tsx", "/r")).toBe("app")
})

test("entryClosure follows import-statement edges from the entry and the given chunks, not dynamic imports", () => {
  const outputs = {
    "./client-entry-a.js": {
      entryPoint: CLIENT_ENTRY_INPUT,
      imports: [
        { path: "./chunk-b.js", kind: "import-statement" },
        { path: "./chunk-lazy.js", kind: "dynamic-import" },
        { path: "./style.css", kind: "import-statement" },
      ],
    },
    "./chunk-b.js": { imports: [] },
    "./chunk-lazy.js": { imports: [{ path: "./chunk-b.js", kind: "import-statement" }] },
    "./chunk-home.js": { imports: [{ path: "./chunk-c.js", kind: "import-statement" }] },
    "./chunk-c.js": { imports: [] },
    "./chunk-other.js": { imports: [] },
  }
  expect([...entryClosure(outputs, CLIENT_ENTRY_INPUT, ["chunk-home.js"])].sort()).toEqual([
    "chunk-b.js",
    "chunk-c.js",
    "chunk-home.js",
    "client-entry-a.js",
  ])
  expect(() => entryClosure(outputs, "hamur-virtual:#hamur/none", [])).toThrow(
    "no output has the entry point hamur-virtual:#hamur/none",
  )
})

test("homeRoute names the page at /, nested or not", () => {
  expect(
    homeRoute([
      { name: "about", path: "/about", children: [] },
      { name: "index", path: "/", children: [] },
    ]),
  ).toBe("index")
  expect(homeRoute([{ name: "shell", path: "", children: [{ name: "home", path: "/", children: [] }] }])).toBe("home")
  expect(homeRoute([{ name: "about", path: "/about", children: [] }])).toBe("")
})

test("a tree of 7 built with an external source map gives rows that sum to the written bytes, for all files and for the entry closure", async () => {
  const root = await mkdtemp(join(tmpdir(), "bench-client-bytes-"))
  try {
    await mkdir(join(root, "app/pages"), { recursive: true })
    await writeFile(
      join(root, "hamur.config.ts"),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react" }));\n`,
    )
    await writeFile(join(root, "app/pages/index.tsx"), pageSource(7))
    await generateTree(join(root, "app/tree"), 7)
    await linkPackages(root)
    const build = async (sourcemap: "none" | "external") => {
      const hamur = await createContext({ rootDir: root, overrides: { preset: "bun", build: { sourcemap } } })
      const { output, manifest } = await buildClient(hamur)
      const home = manifest.routes[homeRoute(hamur.routes)]!.js.map((url) => url.slice(url.lastIndexOf("/") + 1))
      return { dir: clientOutDir(hamur), closure: entryClosure(output.metafile!.outputs, CLIENT_ENTRY_INPUT, home) }
    }
    const written = join(root, "client-written")
    await cp((await build("none")).dir, written, { recursive: true })
    const mapped = await build("external")
    const bytes = await clientBytes(written, mapped.dir, root, mapped.closure)
    const total = [...bytes.rows.values()].reduce((sum, row) => sum + row.length, 0)
    expect(total).toBe(bytes.raw)
    const entryTotal = [...bytes.entry.rows.values()].reduce((sum, row) => sum + row.length, 0)
    expect(entryTotal).toBe(bytes.entry.raw)
    expect(bytes.entry.files).toBe(mapped.closure.size)
    expect(bytes.entry.files).toBeLessThanOrEqual(bytes.files)
    expect(bytes.entry.rows.get("app")!.length).toBeGreaterThan(0)
    expect(bytes.entry.rows.get("package:react")!.length).toBeGreaterThan(0)
    expect(bytes.rows.get("app")!.length).toBeGreaterThan(0)
    expect(bytes.rows.get("package:react")!.length).toBeGreaterThan(0)
    expect(bytes.rows.has("other")).toBe(false)
    expect([...bytes.rows.keys()].some((key) => key.startsWith("runtime:"))).toBe(true)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 60_000)

test("parseOha reads req/s, the p50 and p99 latency in ms and the 200 count", () => {
  const json = JSON.stringify({
    summary: { requestsPerSec: 18234.5 },
    latencyPercentiles: { p50: 0.0026, p99: 0.0191 },
    statusCodeDistribution: { "200": 900, "500": 3 },
  })
  const result = parseOha(json)
  expect(result.rps).toBe(18234.5)
  expect(result.p50Ms).toBeCloseTo(2.6, 9)
  expect(result.p99Ms).toBeCloseTo(19.1, 9)
  expect([result.ok, result.total]).toEqual([900, 903])
})
