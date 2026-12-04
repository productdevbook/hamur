import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { DevAnalyzeReport } from "hamur/kit"
import { createAnalyzer } from "../dev/analyze.ts"
import { chunkName, compareRuns, formatDelta, trend } from "./analyze-model.ts"

type Chunk = DevAnalyzeReport["client"]["chunks"][number]

const chunk = (file: string, bytes: number, module: string, key?: string): Chunk => ({
  file,
  bytes,
  gzip: Math.round(bytes / 2),
  ...(key ? { key } : {}),
  packages: [{ name: "(app)", bytes, modules: [{ path: module, bytes }] }],
})

const run = (hashes: { entry: string; home: string; about: string }, aboutBytes: number): DevAnalyzeReport => {
  const entry = chunk(`entry-${hashes.entry}.js`, 4000, "#hamur/client-entry")
  const home = chunk(`home-${hashes.home}.js`, 1000, "app/pages/home.ts")
  const about = chunk(`about-${hashes.about}.js`, aboutBytes, "app/pages/about.ts")
  const chunks = [entry, home, about]
  const sizes = (...parts: Chunk[]) => ({
    bytes: parts.reduce((sum, part) => sum + part.bytes, 0),
    gzip: parts.reduce((sum, part) => sum + part.gzip, 0),
  })
  return {
    client: { ...sizes(...chunks), chunks },
    routes: [
      { path: "/", name: "home", ...sizes(entry, home), files: [entry.file, home.file] },
      { path: "/about", name: "about", ...sizes(entry, about), files: [entry.file, about.file] },
    ],
  }
}

const roots: string[] = []
afterEach(async () => {
  for (const dir of roots.splice(0)) await rm(dir, { recursive: true, force: true })
})

test("two saved runs, a dependency added to /about in the second, change that route and its chunk only", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-analyze-model-"))
  roots.push(dir)
  const reports = [
    run({ entry: "11111111", home: "22222222", about: "33333333" }, 1500),
    run({ entry: "11111111", home: "22222222", about: "44444444" }, 1500 + 2500),
  ]
  const ids = ["2026-11-26T10:00:00.000Z", "2026-11-26T10:05:00.000Z"]
  const analyzer = createAnalyzer({ dir, build: async () => reports.shift(), now: () => new Date(ids.shift()!) })
  const before = await analyzer.run()
  const after = await analyzer.run()
  const saved = [await analyzer.read(before.id), await analyzer.read(after.id)] as const
  const comparison = compareRuns(saved[0], saved[1])

  expect(
    comparison.routes
      .filter((row) => row.bytes !== 0 || row.gzip !== 0)
      .map(({ name, bytes, gzip }) => ({ name, bytes, gzip })),
  ).toEqual([{ name: "/about", bytes: 2500, gzip: 1250 }])
  expect(comparison.routes.find((row) => row.name === "/")).toMatchObject({ bytes: 0, gzip: 0 })
  expect(comparison.chunks.filter((row) => row.bytes !== 0).map(({ name, bytes }) => ({ name, bytes }))).toEqual([
    { name: "about.js", bytes: 2500 },
  ])
  expect(comparison.bytes).toBe(2500)
})

test("a route or chunk only one run has is a row with the size missing on the other side", () => {
  const base = run({ entry: "aaaaaaaa", home: "bbbbbbbb", about: "cccccccc" }, 1500)
  const next = {
    ...base,
    routes: base.routes.slice(0, 1),
    client: { ...base.client, chunks: base.client.chunks.slice(0, 2), bytes: 5000, gzip: 2500 },
  }
  const comparison = compareRuns(base, next)
  expect(comparison.routes.find((row) => row.name === "/about")).toEqual({
    name: "/about",
    before: { bytes: 5500, gzip: 2750 },
    bytes: -5500,
    gzip: -2750,
  })
  expect(comparison.chunks.find((row) => row.name === "about.js")).toMatchObject({
    bytes: -1500,
    before: { bytes: 1500 },
  })
})

test("a chunk keeps its name across builds by import map key, hash-free file name, or largest module for chunk-<hash>", () => {
  expect(chunkName(chunk("x-abcdefgh.js", 1, "m.ts", "pages/index"))).toBe("pages/index")
  expect(chunkName(chunk("assets/index-abcd1234.js", 1, "m.ts"))).toBe("index.js")
  expect(chunkName(chunk("chunk-abcd1234.js", 1, "node_modules/react/index.js"))).toBe("node_modules/react/index.js")
})

test("deltas read as +/- sizes and a larger bundle is the red direction", () => {
  expect([formatDelta(0), formatDelta(300), formatDelta(-300), formatDelta(2560), formatDelta(-1048576)]).toEqual([
    "0 B",
    "+300 B",
    "-300 B",
    "+2.5 KB",
    "-1.0 MB",
  ])
  expect([trend(5), trend(-5), trend(0)]).toEqual(["up", "down", "same"])
})
