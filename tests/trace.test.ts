import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"

const BIN = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FIXTURE = join(import.meta.dir, "fixtures/reproducible")
const PHASES = ["scan", "checks", "cache", "client", "server", "store", "prerender", "trim", "output"]
const STEPS = [
  "startup",
  "scan/config",
  "scan/adapter",
  "scan/pages",
  "scan/layouts",
  "scan/components",
  "scan/server",
  "scan/env",
  "scan/kit",
  "scan/tasks",
  "scan/graphql",
  "scan/virtual-modules",
  "scan/types",
  "copy-public",
  "client/bun-build",
  "client/workers",
  "client/stable-chunks",
  "client/stable-chunks/minify",
  "client/css-names",
  "client/env-reads",
  "close-unreached",
  "client-sizes",
  "server-assets-warning",
  "server/bun-build",
  "licenses",
  "route-manifest",
  "server-assets",
  "manifest-json",
  "prerender/pages",
  "output/emitted",
  "output/service-worker",
  "output/version-file",
  "report",
  "size-table",
  "report-json",
]

interface TraceEvent {
  name: string
  cat: string
  ph: string
  ts: number
  dur: number
  pid: number
  tid: number
  args: Record<string, unknown>
}

interface TraceJson {
  traceEvents: TraceEvent[]
  displayTimeUnit: string
  otherData: Record<string, string>
}

let base = ""

async function copy(name: string): Promise<string> {
  const root = join(base, name)
  await mkdir(root, { recursive: true })
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

async function hamurBuild(root: string, ...flags: string[]) {
  const proc = Bun.spawn([process.execPath, BIN, "build", root, "--preset", "bun", ...flags], {
    cwd: root,
    env: { ...process.env, NODE_ENV: "production" },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout, stderr, code }
}

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), "hamur-trace-"))
})

afterAll(() => rm(base, { recursive: true, force: true }))

test("hamur build --trace writes every step in Chrome's trace event format, its phases those of report.json", async () => {
  const root = await copy("traced")
  // hamur-imports answers `#…` subpath imports; the fixture's only one, `#server`, is resolved by a plugin before it.
  await writeFile(
    join(root, "package.json"),
    `${JSON.stringify({ name: "trace-fixture", private: true, type: "module", imports: { "#lib/*": "./app/lib/*" } })}\n`,
  )
  await mkdir(join(root, "app/lib"), { recursive: true })
  await writeFile(join(root, "app/lib/label.ts"), `export const label = "About"\n`)
  await writeFile(
    join(root, "app/pages/about.tsx"),
    `import { label } from "#lib/label.ts"\nexport default function About() {\n  return <p>{label}</p>\n}\n`,
  )
  const run = await hamurBuild(root, "--trace")
  expect(run.code, run.stdout + run.stderr).toBe(0)
  expect(run.stdout.split("\n")).toContain("Wrote .output/trace.json")

  const trace = (await Bun.file(join(root, ".output/trace.json")).json()) as TraceJson
  const report = (await Bun.file(join(root, ".output/report.json")).json()) as {
    phases: Record<string, { start: number; ms: number }>
  }
  expect(trace.displayTimeUnit).toBe("ms")
  expect(trace.otherData).toMatchObject({ command: "build", preset: "bun", cache: "off" })
  expect(trace.traceEvents[0]).toEqual({
    name: "process_name",
    ph: "M",
    pid: 1,
    tid: 1,
    args: { name: "hamur build" },
  })
  const events = trace.traceEvents.filter((event) => event.ph === "X")
  for (const event of events) {
    for (const key of ["name", "cat", "ph", "ts", "dur", "pid", "tid", "args"])
      expect(event, event.name).toHaveProperty(key)
    expect(Number.isInteger(event.ts) && Number.isInteger(event.dur), event.name).toBe(true)
  }

  const byName = new Map(events.map((event) => [event.name, event]))
  for (const name of PHASES) {
    const event = byName.get(name)!
    expect(event.cat, name).toBe("phase")
    expect(Math.abs(event.ts / 1000 - report.phases[name]!.start), name).toBeLessThanOrEqual(0.1)
    expect(Math.abs(event.dur / 1000 - report.phases[name]!.ms), name).toBeLessThanOrEqual(0.1)
  }
  for (const name of STEPS) expect(byName.has(name), name).toBe(true)
  expect(events.some((event) => event.name.startsWith("module:"))).toBe(true)

  for (const [i, a] of events.entries())
    for (const b of events.slice(i + 1)) {
      const disjoint = a.ts + a.dur <= b.ts || b.ts + b.dur <= a.ts
      const nested = (a.ts <= b.ts && b.ts + b.dur <= a.ts + a.dur) || (b.ts <= a.ts && a.ts + a.dur <= b.ts + b.dur)
      expect(disjoint || nested, `${a.name} and ${b.name}`).toBe(true)
    }
  for (const event of events) {
    if (!event.name.includes("/")) continue
    const phase = byName.get(event.name.slice(0, event.name.indexOf("/")))
    expect(phase?.cat, event.name).toBe("phase")
    expect(event.ts >= phase!.ts && event.ts + event.dur <= phase!.ts + phase!.dur, event.name).toBe(true)
  }

  const top = events.filter((event) => !event.name.includes("/")).toSorted((a, b) => a.ts - b.ts)
  const start = byName.get("startup")!.ts
  const end = Math.max(...events.map((event) => event.ts + event.dur))
  let covered = 0
  let reached = start
  for (const event of top) {
    const from = Math.max(event.ts, reached)
    const to = event.ts + event.dur
    if (to > from) covered += to - from
    reached = Math.max(reached, to)
  }
  const uncovered = (end - start - covered) / 1000
  expect(uncovered).toBeLessThanOrEqual(Math.max(50, ((end - start) / 1000) * 0.03))

  const plugins = byName.get("client/bun-build")!.args.plugins as Record<string, Record<string, [number, number]>>
  expect(plugins["hamur-import-hooks"]?.onResolve?.[0]).toBeGreaterThan(0)
  expect(Object.keys(byName.get("server/bun-build")!.args.plugins as object).length).toBeGreaterThan(0)
  for (const step of ["client/bun-build", "server/bun-build"]) {
    const args = byName.get(step)!.args as {
      plugins: Record<string, Partial<Record<"onLoad" | "onResolve", [number, number]>>>
      crossings: { onResolve: number; onLoad: number }
      hooks: Record<string, [number, number, number]>
    }
    const calls = (kind: "onLoad" | "onResolve") =>
      Object.values(args.plugins).reduce((sum, kinds) => sum + (kinds[kind]?.[0] ?? 0), 0)
    expect(args.crossings, step).toEqual({ onResolve: calls("onResolve"), onLoad: calls("onLoad") })
    expect(args.hooks["hamur:server-only-guard"], step).toHaveLength(3)
    for (const [name, [matched, ran, answered]] of Object.entries(args.hooks)) {
      expect(ran, name).toBeLessThanOrEqual(matched)
      expect(answered, name).toBeLessThanOrEqual(ran)
    }
  }
}, 240_000)

test("without --trace there is no trace.json and report.json has its nine phases", async () => {
  const root = await copy("untraced")
  await mkdir(join(root, ".output"), { recursive: true })
  await writeFile(join(root, ".output/trace.json"), "{}")
  const run = await hamurBuild(root)
  expect(run.code, run.stdout + run.stderr).toBe(0)
  expect(run.stdout).not.toContain("trace.json")
  expect(await Bun.file(join(root, ".output/trace.json")).exists()).toBe(false)
  const report = (await Bun.file(join(root, ".output/report.json")).json()) as { phases: Record<string, unknown> }
  expect(Object.keys(report.phases)).toEqual(PHASES)
}, 240_000)

test("a page that does not compile, built with --trace, fails and still writes the file with client/bun-build failed", async () => {
  const root = await copy("broken")
  await writeFile(
    join(root, "app/pages/index.tsx"),
    `import missing from "./not-a-file.ts"\nexport default function Home() {\n  return <p>{missing}</p>\n}\n`,
  )
  const run = await hamurBuild(root, "--trace")
  expect(run.code).not.toBe(0)
  expect(run.stderr).toContain("Wrote .output/trace.json")
  const trace = (await Bun.file(join(root, ".output/trace.json")).json()) as TraceJson
  const bun = trace.traceEvents.find((event) => event.name === "client/bun-build")
  expect(bun?.args.failed).toBe(true)
  expect(trace.traceEvents.find((event) => event.name === "client")?.args.failed).toBe(true)
}, 240_000)

test("a context that fails to build, built with --trace, still writes the file with its open steps failed", async () => {
  const root = await copy("routes-throw")
  await writeFile(join(root, "app/routes.ts"), `export default () => {\n  throw new Error("no route table")\n}\n`)
  const run = await hamurBuild(root, "--trace")
  expect(run.code).not.toBe(0)
  expect(run.stderr).toContain("Wrote .output/trace.json")
  const trace = (await Bun.file(join(root, ".output/trace.json")).json()) as TraceJson
  const named = (name: string) => trace.traceEvents.find((event) => event.name === name)
  expect(named("startup")).toBeDefined()
  expect(named("scan")?.args.failed).toBe(true)
  expect(named("scan/pages")?.args.failed).toBe(true)
  expect(named("scan/config")?.args.failed).toBeUndefined()
}, 240_000)
