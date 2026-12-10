import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { differenceLine, outputOf } from "./utils/output.ts"

const BIN = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FIXTURE = join(import.meta.dir, "fixtures/content-memo")

interface TraceEvent {
  name: string
  ph: string
  args: Record<string, unknown>
}

let base = ""

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), "hamur-content-memo-"))
})

afterAll(() => rm(base, { recursive: true, force: true }))

async function build(root: string, flags: string[] = []) {
  const proc = Bun.spawn([process.execPath, BIN, "build", root, "--preset", "bun", "--trace", ...flags], {
    cwd: root,
    env: { ...process.env, NODE_ENV: "production", SOURCE_DATE_EPOCH: "86400", HAMUR_LOG_LEVEL: "debug" },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  expect(code, stdout + stderr).toBe(0)
  const trace = (await Bun.file(join(root, ".output/trace.json")).json()) as { traceEvents: TraceEvent[] }
  const step = (name: string) => trace.traceEvents.find((event) => event.ph === "X" && event.name === name)!.args
  return { log: stdout + stderr, minify: step("client/stable-chunks/minify"), compress: step("output/compress") }
}

/** The client JS files the minifier wrote: every one but the chunk graph's, which is written after it. */
const clientNames = async (root: string) => {
  const manifest = (await Bun.file(join(root, ".output/server/manifest.json")).json()) as {
    importMap: Record<string, string>
  }
  const graph = manifest.importMap["#hamur-chunk/graph"]!.split("/").at(-1)!
  return (await readdir(join(root, ".output/public"), { recursive: true })).filter(
    (name) => name.endsWith(".js") && name.split("/").at(-1) !== graph,
  )
}

test("an edit build with the memo writes what a --force build of the edited tree writes, and so does one with every entry damaged", async () => {
  const root = join(base, "app")
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)

  await build(root)
  const before = new Set(await clientNames(root))
  const page = join(root, "app/pages/about.ts")
  await writeFile(page, (await readFile(page, "utf8")).replace("MEMO-EDIT:0", "MEMO-EDIT:1"))

  const edited = await build(root)
  const changed = (await clientNames(root)).filter((name) => !before.has(name)).length
  const withMemo = await outputOf(root)
  expect(changed).toBeGreaterThanOrEqual(1)
  expect(edited.minify.misses).toBe(changed)
  expect(edited.minify.hits).toBe((edited.minify.files as number) - changed)
  expect(edited.compress.hits).toBeGreaterThan(0)

  await build(root, ["--force"])
  const forced = await outputOf(root)
  expect([...withMemo.keys()]).toEqual([...forced.keys()])
  expect(differenceLine("content memo, edit build", withMemo, forced)).toBeUndefined()

  const memo = join(root, "node_modules/.cache/hamur/build/memo")
  let damaged = 0
  for (const step of ["minify", "compress"])
    for (const name of await readdir(join(memo, step), { recursive: true })) {
      const file = join(memo, step, name)
      if (!/^[0-9a-f]{32}$/.test(name.split("/").at(-1)!)) continue
      const bytes = await Bun.file(file).bytes()
      bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 1
      await writeFile(file, bytes)
      damaged++
    }
  expect(damaged).toBeGreaterThan(0)
  const third = await build(root)
  expect(third.minify.misses).toBeGreaterThan(0)
  expect(third.compress.misses).toBeGreaterThan(0)
  expect(third.log).toContain("; computed again")
  const afterDamage = await outputOf(root)
  expect([...afterDamage.keys()]).toEqual([...forced.keys()])
  expect(differenceLine("content memo, damaged entries", afterDamage, forced)).toBeUndefined()
}, 240_000)
