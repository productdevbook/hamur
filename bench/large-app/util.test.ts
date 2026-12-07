import { expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { keep, readBuildSummary, slug } from "./util.ts"

test("slug turns a row label into a folder name", () => {
  expect(slug("cold, cache on")).toBe("cold-cache-on")
  expect(slug("profile edit-leaf")).toBe("profile-edit-leaf")
})

test("keep copies files under kept/<slug>/ and survives the source being removed", async () => {
  const dir = await mkdtemp(join(tmpdir(), "keep-"))
  try {
    const source = join(dir, "report.json")
    await writeFile(source, '{"cache":"miss"}')
    await keep(dir, "edit leaf", { [source]: "report-run-1.json" })
    await rm(source)
    expect(await readdir(join(dir, "kept/edit-leaf"))).toEqual(["report-run-1.json"])
    expect(await readFile(join(dir, "kept/edit-leaf/report-run-1.json"), "utf8")).toBe('{"cache":"miss"}')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("readBuildSummary reads phases and cache from the tail of a report larger than the tail it reads", async () => {
  const dir = await mkdtemp(join(tmpdir(), "summary-"))
  try {
    const path = join(dir, "report.json")
    const routes = Array.from({ length: 3000 }, (_, i) => ({ path: `/p${i}`, firstLoad: { files: ["a.js", "b.js"] } }))
    const phases = { scan: { start: 0, ms: 12 }, output: { start: 12, ms: 3 } }
    await writeFile(path, `${JSON.stringify({ routes, phases, cache: "hit" }, null, 2)}\n`)
    expect(await readBuildSummary(path)).toEqual({ phases, cache: "hit" })
    await writeFile(path, `${JSON.stringify({ routes: [], phases, cache: "off" }, null, 2)}\n`)
    expect(await readBuildSummary(path)).toEqual({ phases, cache: "off" })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
