import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"

const BIN = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FIXTURE = join(import.meta.dir, "fixtures/reproducible")

interface TraceEvent {
  name: string
  ph: string
  args: Record<string, unknown>
}

let base = ""

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), "hamur-size-memo-"))
})

afterAll(() => rm(base, { recursive: true, force: true }))

async function build(root: string) {
  const proc = Bun.spawn([process.execPath, BIN, "build", root, "--preset", "bun", "--trace", "--json"], {
    cwd: root,
    env: { ...process.env, NODE_ENV: "production", SOURCE_DATE_EPOCH: "1700000000" },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  expect(code, stdout + stderr).toBe(0)
  const table = stdout.split("\n").slice(0, stdout.split("\n").indexOf("Routes:"))
  const trace = (await Bun.file(join(root, ".output/trace.json")).json()) as { traceEvents: TraceEvent[] }
  const report = (await Bun.file(join(root, ".output/report.json")).json()) as {
    routes: { path: string; firstLoad: unknown }[]
  }
  const step = (name: string) => trace.traceEvents.find((event) => event.ph === "X" && event.name === name)!.args
  return {
    table,
    firstLoad: report.routes.map((route) => [route.path, route.firstLoad]),
    sizeTable: step("size-table"),
    clientSizes: step("client-sizes"),
  }
}

test("the second build gzips nothing, and a build without sizes.json prints the same table", async () => {
  const root = join(base, "app")
  await mkdir(root, { recursive: true })
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)

  const first = await build(root)
  expect(first.clientSizes.gzipped).toBeGreaterThan(0)
  expect(first.sizeTable.files).toBeGreaterThan(0)
  const memo = join(root, "node_modules/.cache/hamur/build/memo/sizes.json")
  const stored = (await Bun.file(memo).json()) as { version: number; bun: string; gzip: Record<string, number> }
  expect(stored.version).toBe(1)
  expect(stored.bun).toBe(`${Bun.version}+${Bun.revision}`)
  expect(Object.keys(stored.gzip).length).toBeGreaterThan(0)

  const second = await build(root)
  expect(second.table).toEqual(first.table)
  expect(second.firstLoad).toEqual(first.firstLoad)
  expect(second.clientSizes.gzipped).toBe(0)
  expect(second.sizeTable.gzipped).toBe(0)

  await rm(memo)
  const third = await build(root)
  expect(third.table).toEqual(first.table)
  expect(third.firstLoad).toEqual(first.firstLoad)
}, 180_000)
