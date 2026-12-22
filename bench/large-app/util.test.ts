import { expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { keep, load, readBuildSummary, slug } from "./util.ts"

const pages = (slow: number) => {
  let failures = slow
  const closed: number[] = []
  let count = 0
  const fresh = async () => {
    const id = ++count
    return {
      id,
      goto: async () => {
        if (failures-- > 0) throw new Error("did not load")
      },
      close: async () => void closed.push(id),
    }
  }
  return { fresh, closed }
}

test("load opens a slow page again in a new one", async () => {
  const { fresh, closed } = pages(2)
  const loaded = await load(await fresh(), "http://app/", 60_000, fresh)
  expect(loaded.error).toBeUndefined()
  expect(loaded.page.id).toBe(3)
  expect(closed).toEqual([1, 2])
})

test("load gives the error of a page that never loads within its limit, with a usable page", async () => {
  const { fresh, closed } = pages(Number.POSITIVE_INFINITY)
  const loaded = await load(await fresh(), "http://app/", 0, fresh)
  expect(loaded.error).toEqual(new Error("did not load"))
  expect(loaded.page.id).toBe(2)
  expect(closed).toEqual([1])
})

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
