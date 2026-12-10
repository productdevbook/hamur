import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { formatSize } from "../build/report.ts"
import type { BuildReport } from "../build/route-report.ts"
import { chunkClosure } from "../runtime/chunk-closure.ts"
import { linkPackages } from "../../../../tests/utils/app.ts"

const bin = join(import.meta.dir, "../../bin/hamur.ts")
const fixture = join(import.meta.dir, "../../../../tests/fixtures/route-report-html")
const LEGEND = "○ prerendered  ◇ cached by a route rule  λ rendered per request  ◌ SPA  ∅ script-free"
let root: string
let stdout: string
let report: BuildReport

const gzipOf = async (file: string) => Bun.gzipSync(await Bun.file(file).bytes()).length

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-route-report-"))
  await cp(fixture, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$/.test(source),
  })
  await linkPackages(root)
  const proc = Bun.spawn([process.execPath, bin, "build", root, "--debug"], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) throw new Error(`hamur build exited ${code}:\n${out}\n${err}`)
  stdout = out
  report = await Bun.file(join(root, ".output/report.json")).json()
}, 120_000)
afterAll(() => rm(root, { recursive: true, force: true }))

test("the route report lists each page route with the mark of its rule, sorted by path", () => {
  const lines = stdout.split("\n")
  const start = lines.indexOf("Routes:")
  expect(start).toBeGreaterThan(0)
  const rows = lines.slice(start + 1, lines.indexOf("", start + 1)).map((line) => line.match(/^ {2}(\S) (\S+) +(.+)$/)!)
  expect(rows.map((row) => [row[1], row[2]])).toEqual([
    ["λ", "/"],
    ["○", "/about"],
    ["◇", "/cached"],
    ["∅", "/free"],
    ["λ", "/post/:slug"],
    ["◌", "/spa"],
  ])
  expect(rows.find((row) => row[2] === "/free")![3]).toBe("0 B")
})

test("each first-load size is the gzip sum of the route's chunks read from disk", async () => {
  const manifest = await Bun.file(join(root, ".output/server/manifest.json")).json()
  const publicPath: string = manifest.publicPath ?? ""
  const onDisk = (url: string) => join(root, ".output/public/_hamur", url.slice(publicPath.length))
  const lines = stdout.split("\n")
  for (const route of report.routes) {
    const name = route.name!
    const urls =
      route.mode === "script-free"
        ? []
        : ([
            ...new Set([
              manifest.entry,
              ...chunkClosure(manifest, [
                ...manifest.app.js,
                ...(manifest.root?.js ?? []),
                ...manifest.routes[name].js,
              ]),
            ]),
          ] as string[])
    const expected = (await Promise.all(urls.map((url) => gzipOf(onDisk(url))))).reduce((sum, size) => sum + size, 0)
    expect(route.firstLoad.gzip).toBe(expected)
    expect(route.firstLoad.files.toSorted()).toEqual(
      urls.map((url) => `public/_hamur/${url.slice(publicPath.length)}`).toSorted(),
    )
    if (route.mode !== "script-free") expect(expected).toBeGreaterThan(0)
    expect(
      lines.some((line) => line.includes(` ${route.path} `) && line.trimEnd().endsWith(formatSize(expected))),
    ).toBe(true)
  }
})

test("the prerendered page leaves the server bundle, and the build says what that saved after the prerender summary", () => {
  expect(report.routes.map((route) => [route.path, route.serverModule])).toEqual([
    ["/", true],
    ["/about", false],
    ["/cached", true],
    ["/free", true],
    ["/post/:slug", true],
    ["/spa", true],
  ])
  const lines = stdout.split("\n")
  const summary = lines.findIndex((line) => /^\d+ prerendered, \d+ on demand$/.test(line))
  expect(lines[summary + 1]).toMatch(
    /^1 prerendered page is served as a file only; the server bundle is \d+(\.\d+)? (B|kB|MB) instead of \d+(\.\d+)? (B|kB|MB)$/,
  )
})

test("server routes list their methods and the legend closes the report", () => {
  expect(stdout).toContain("Server routes:\n  GET,POST  /api/hello\n")
  expect(stdout).toContain(`\n${LEGEND}\n`)
})

test("every build writes the report beside the printed one", () => {
  expect(report.routes.map((route) => [route.path, route.mode])).toEqual([
    ["/", "request"],
    ["/about", "prerendered"],
    ["/cached", "cached"],
    ["/free", "script-free"],
    ["/post/:slug", "request"],
    ["/spa", "spa"],
  ])
  expect(report.server).toEqual([{ path: "/api/hello", methods: ["GET", "POST"] }])
})

test("--debug prints the resolved route rules and redirects", () => {
  const after = stdout.slice(stdout.indexOf("Route rules:"))
  const rule = (pattern: string) => after.split("\n").find((line) => line.startsWith(`  ${pattern}  `))
  expect(rule("/about")).toContain('"prerender":true')
  expect(rule("/cached")).toContain('"swr":60')
  expect(rule("/old")).toContain('"redirect"')
  expect(after).toContain("Redirects:")
})

test("--debug prints the Phases block after the route rules, the cache state and the total included", () => {
  const block = stdout.slice(stdout.indexOf("\nPhases:\n") + 1)
  expect(stdout.indexOf("Redirects:")).toBeLessThan(stdout.indexOf("Phases:"))
  const names = ["scan", "checks", "cache", "client", "server", "store", "prerender", "trim", "output"] as const
  const lines = block.split("\n").slice(1, 11)
  expect(lines.map((line) => line.trim().split(/\s+/)[0])).toEqual([...names, "total"])
  expect(lines[2]).toMatch(/^ {2}cache +\d+\.\d s {2}off$/)
  const seconds = lines.map((line) => Number(/(\d+\.\d) s/.exec(line)![1]))
  const sum = names.reduce((all, name) => all + report.phases[name].ms, 0) / 1000
  expect(Math.abs(seconds[9]! - sum)).toBeLessThanOrEqual(0.05)
})

test("report.json has the phases and the cache state", () => {
  expect(Object.keys(report.phases)).toEqual([
    "scan",
    "checks",
    "cache",
    "client",
    "server",
    "store",
    "prerender",
    "trim",
    "output",
  ])
  expect(report.cache).toBe("off")
})

test("a build without --debug prints no Phases block", async () => {
  const proc = Bun.spawn([process.execPath, bin, "build", root], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [out, , code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  expect(code).toBe(0)
  expect(out).not.toContain("Phases:")
}, 120_000)
