import { afterAll, beforeAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative, sep } from "node:path"
import { linkPackages } from "./utils/app.ts"

const BIN = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FIXTURE = join(import.meta.dir, "fixtures/reproducible")
const MEASURED = new Set(["report.json", "trace.json"])
const EPOCH = "86400"
// A map, the report and the trace reach the hamur package by a relative path that may pass through its directory.
const HAMUR_DIRS = [
  ...new Set([join(import.meta.dir, "../packages/hamur"), realpathSync(join(import.meta.dir, "../packages/hamur"))]),
]

let base = ""
let first = ""
let second = ""

async function copy(dir: string): Promise<string> {
  const root = join(base, dir, "app")
  await mkdir(join(base, dir), { recursive: true })
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

beforeAll(async () => {
  base = join(await mkdtemp(join(tmpdir(), "hamur-")), "reproducible")
  first = await copy("a")
  second = await copy("second-copy")
})

afterAll(() => rm(join(base, ".."), { recursive: true, force: true }))

async function buildIn(
  root: string,
  preset: string,
  epoch: string | undefined,
  extra: Record<string, string> = {},
): Promise<void> {
  const env: Record<string, string | undefined> = { ...process.env, SOURCE_DATE_EPOCH: epoch, ...extra }
  if (epoch === undefined) delete env.SOURCE_DATE_EPOCH
  const proc = Bun.spawn([process.execPath, BIN, "build", root, "--preset", preset], {
    cwd: root,
    env,
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) throw new Error(`hamur build --preset ${preset} in ${root} exited with ${code}:\n${stdout}${stderr}`)
}

/** Every file of `.output`, by its path from there with `/`, as bytes. */
async function outputOf(root: string): Promise<Map<string, Buffer>> {
  const dir = join(root, ".output")
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  const files = new Map<string, Buffer>()
  for (const name of entries.map((entry) => relative(dir, join(entry.parentPath, entry.name))).toSorted())
    files.set(name.split(sep).join("/"), await readFile(join(dir, name)))
  return files
}

const sha256 = (bytes: Buffer) => new Bun.CryptoHasher("sha256").update(bytes).digest("hex")
const measured = (path: string) => MEASURED.has(path.split("/").at(-1)!)

function differing(a: Map<string, Buffer>, b: Map<string, Buffer>): string[] {
  return [...a.keys()].filter((path) => !measured(path) && sha256(a.get(path)!) !== sha256(b.get(path)!))
}

function differenceLine(preset: string, a: Map<string, Buffer>, b: Map<string, Buffer>): string | undefined {
  const compared = [...a.keys()].filter((path) => !measured(path)).length
  const found = differing(a, b)
  if (!found.length) return undefined
  const first = found[0]!
  const [x, y] = [a.get(first)!, b.get(first)!]
  let at = 0
  while (at < x.length && x[at] === y[at]) at++
  const around = (bytes: Buffer) => JSON.stringify(bytes.subarray(Math.max(0, at - 60), at + 60).toString("utf8"))
  return `reproducible (${preset}): ${found.length} of ${compared} files differ: ${found.join(", ")}; ${first} first differs at byte ${at}: ${around(x)} against ${around(y)}`
}

// An unminified bundle's module comments are relative to the working directory, so `../../<dir>` names no directory.
function absoluteAt(bytes: Buffer, dir: string): number {
  for (let at = bytes.indexOf(dir); at !== -1; at = bytes.indexOf(dir, at + 1)) if (bytes[at - 1] !== 0x2e) return at
  return -1
}

async function holdingLines(preset: string, outputs: Array<Map<string, Buffer>>): Promise<string[]> {
  const dirs = [...new Set([first, second, await realpath(first), await realpath(second)])]
  const lines: string[] = []
  for (const files of outputs)
    for (const [path, bytes] of files)
      for (const dir of path.endsWith(".map") || measured(path) ? dirs : [...dirs, ...HAMUR_DIRS]) {
        const at = absoluteAt(bytes, dir)
        if (at === -1) continue
        const around = bytes.subarray(Math.max(0, at - 20), at + 20).toString("utf8")
        lines.push(
          `reproducible (${preset}): ${path} holds the directory ${dir} at byte ${at}: ${JSON.stringify(around)}`,
        )
      }
  return lines
}

const CASES: Array<{ label: string; preset: string; env?: Record<string, string> }> = [
  { label: "bun", preset: "bun" },
  { label: "vercel", preset: "vercel" },
  { label: "static", preset: "static" },
  { label: "bun, build.minify false", preset: "bun", env: { REPRODUCIBLE_MINIFY: "0" } },
]

for (const { label, preset, env } of CASES) {
  test(`the ${label} output is the same in two directories under SOURCE_DATE_EPOCH and names neither`, async () => {
    await buildIn(first, preset, EPOCH, env)
    const a = await outputOf(first)
    await buildIn(second, preset, EPOCH, env)
    const b = await outputOf(second)
    expect([...b.keys()]).toEqual([...a.keys()])
    expect(differenceLine(label, a, b)).toBeUndefined()
    expect(await holdingLines(label, [a, b])).toEqual([])
  }, 240_000)
}

test("without SOURCE_DATE_EPOCH only the build-time fields differ", async () => {
  await buildIn(first, "bun", undefined)
  const a = await outputOf(first)
  await buildIn(second, "bun", undefined)
  const b = await outputOf(second)
  expect([...b.keys()]).toEqual([...a.keys()])
  expect(differing(a, b)).toEqual(["hamur.json", "public/_version.json", "server/public-assets.json"])
}, 240_000)
