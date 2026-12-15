import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { Metrics } from "../scripts/lib/measurements.ts"

const REPO = join(import.meta.dir, "..")
const SCRIPT = join(REPO, "scripts/measure.ts")
const USAGE_LINE =
  "usage: bun scripts/measure.ts run --out <file> [--fixtures-root <dir>] [--fixtures <a,b>] [--runs <n>] [--skip rps] | report --head <file> [--base <file>] [--pr-base <sha>] --out <file> | budget --metrics <file> --budget <file>"

async function measure(args: string[], env: Record<string, string> = {}) {
  const proc = Bun.spawn(["bun", SCRIPT, ...args], {
    cwd: REPO,
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { out, err, code }
}

async function serverDiff(left: string, right: string): Promise<string> {
  const names = async (root: string) =>
    (await readdir(root, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1))
      .sort()
  const [a, b] = await Promise.all([names(left), names(right)])
  const out: string[] = []
  if (a.join("\n") !== b.join("\n"))
    out.push(
      `file lists differ: only in run 1: ${a.filter((n) => !b.includes(n)).join(", ")}; only in run 2: ${b.filter((n) => !a.includes(n)).join(", ")}`,
    )
  for (const name of a.filter((n) => b.includes(n))) {
    const scrub = (text: string) =>
      text.replace(/hamur-measure-conformance-html-[A-Za-z0-9]{6}/g, "hamur-measure-conformance-html-XXXXXX")
    const x = scrub(Buffer.from(await readFile(join(left, name))).toString("latin1"))
    const y = scrub(Buffer.from(await readFile(join(right, name))).toString("latin1"))
    if (x === y) continue
    const spots: string[] = []
    for (let at = 0; at < Math.max(x.length, y.length) && spots.length < 5; at++) {
      if (x[at] === y[at]) continue
      const from = Math.max(0, at - 60)
      spots.push(
        `  offset ${at}\n    run 1: ${JSON.stringify(x.slice(from, at + 60))}\n    run 2: ${JSON.stringify(y.slice(from, at + 60))}`,
      )
      while (at < Math.max(x.length, y.length) && x[at] !== y[at]) at++
    }
    out.push(`${name} (lengths ${x.length}, ${y.length})\n${spots.join("\n")}`)
  }
  return out.length
    ? `server files that differ between the two runs:\n${out.join("\n")}`
    : "no server file differs between the two runs"
}

let dir: string
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-measure-run-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

describe("measure.ts run", () => {
  test("measures conformance-html twice and the same tree gives the same bytes", async () => {
    const files = [join(dir, "a.json"), join(dir, "b.json")]
    for (const file of files) {
      const result = await measure(
        ["run", "--fixtures", "conformance-html", "--runs", "1", "--skip", "rps", "--out", file],
        { HAMUR_MEASURE_KEEP: join(dir, `keep-${files.indexOf(file)}`) },
      )
      expect(result.code).toBe(0)
    }
    const [a, b] = (await Promise.all(files.map((file) => readFile(file, "utf8")))).map(
      (text) => JSON.parse(text) as Metrics,
    )
    for (const metrics of [a!, b!]) {
      const html = metrics.fixtures["conformance-html"]!
      expect(metrics.version).toBe(1)
      expect(html.errors).toEqual([])
      expect(html.sizes!.server.raw).toBeGreaterThan(0)
      expect(html.build!.ms.length).toBe(1)
      expect(html.start!.bun!.ms[0]).toBeGreaterThan(0)
      if (process.platform === "linux") expect(html.start!.bun!.rss[0]!).toBeGreaterThan(10 * 1024 * 1024)
      expect(html.load).toBeUndefined()
    }
    if (
      JSON.stringify(a!.fixtures["conformance-html"]!.sizes) !== JSON.stringify(b!.fixtures["conformance-html"]!.sizes)
    )
      console.error(
        await serverDiff(join(dir, "keep-0/conformance-html/server"), join(dir, "keep-1/conformance-html/server")),
      )
    expect(b!.fixtures["conformance-html"]!.sizes).toEqual(a!.fixtures["conformance-html"]!.sizes)
    expect(b!.fixtures["conformance-html"]!.source).toBe(a!.fixtures["conformance-html"]!.source)
  }, 300_000)

  test("an unknown fixture and an unknown command exit 2", async () => {
    const unknown = await measure(["run", "--fixtures", "conformance-reakt", "--out", join(dir, "x.json")])
    expect(unknown.code).toBe(2)
    expect(unknown.err.trim()).toBe(
      'measure: unknown fixture "conformance-reakt"; measured fixtures are conformance-html, conformance-preact, conformance-react, conformance-solid, conformance-svelte, conformance-vue',
    )
    const command = await measure(["frobnicate"])
    expect(command.code).toBe(2)
    expect(command.err.trim()).toBe(USAGE_LINE)
  })

  test("a build that fails is an error in the file, not a failure of run", async () => {
    const root = join(dir, "broken")
    await cp(join(REPO, "tests/fixtures/conformance-html"), join(root, "conformance-html"), {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await writeFile(join(root, "conformance-html/hamur.config.ts"), 'throw new Error("measure test: broken config");\n')
    const file = join(dir, "broken.json")
    const result = await measure([
      "run",
      "--fixtures-root",
      root,
      "--fixtures",
      "conformance-html",
      "--runs",
      "1",
      "--skip",
      "rps",
      "--out",
      file,
    ])
    expect(result.code).toBe(0)
    const metrics = JSON.parse(await readFile(file, "utf8")) as Metrics
    expect(metrics.fixtures["conformance-html"]!.errors[0]).toStartWith(
      "conformance-html: hamur build --preset bun exited 1: ",
    )

    const reportFile = join(dir, "broken.md")
    const report = await measure(["report", "--head", file, "--out", reportFile])
    expect(report.code).toBe(0)
    const text = await readFile(reportFile, "utf8")
    expect(text).toContain("| conformance-html | client | error | error | error |")
    expect(text).toContain("conformance-html: hamur build --preset bun exited 1: ")
  }, 120_000)
})
