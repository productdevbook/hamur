import { expect, test } from "bun:test"
import { join } from "node:path"

const docsSite = import.meta.dir
const repo = join(docsSite, "../..")

/** The cells of every table row in the "Supported versions" section of `markdown`, one array per table. */
function tables(markdown: string): string[][][] {
  const start = markdown.indexOf("## Supported versions")
  expect(start).toBeGreaterThanOrEqual(0)
  const rest = markdown.slice(start + 1)
  const end = rest.indexOf("\n## ")
  const section = rest.slice(0, end === -1 ? undefined : end)
  const result: string[][][] = []
  let current: string[][] | undefined
  for (const line of section.split("\n")) {
    if (!line.startsWith("|")) {
      current = undefined
      continue
    }
    if (!current) result.push((current = []))
    current.push(
      line
        .slice(1, -1)
        .split("|")
        .map((cell) => cell.trim()),
    )
  }
  return result
}

test("SECURITY.md and the releases page have the same support tables, cell by cell", async () => {
  const security = tables(await Bun.file(join(repo, "SECURITY.md")).text())
  const releases = tables(await Bun.file(join(docsSite, "content/16.5-releases.md")).text())
  expect(security.length).toBe(2)
  expect(releases).toEqual(security)
})

test("the support table names the runtime minimums", async () => {
  const [, runtimes] = tables(await Bun.file(join(docsSite, "content/16.5-releases.md")).text())
  const cells = runtimes!.flat()
  expect(cells).toContain("Bun ≥ 1.4.4")
  expect(cells).toContain("Node ≥ 24")
  expect(cells).toContain("Dev supported, CI best effort")
})
