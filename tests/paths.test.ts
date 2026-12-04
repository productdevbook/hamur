import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "./utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("basic-react")
})

afterAll(() => fixture.close())

const TEXT = /\.(?:[cm]?js|[cm]?ts|json|map)$/
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bexport\s*\*\s*from\s*|\brequire\s*\(\s*)(["'`])([^"'`\n]*)\1/g
const VIRTUAL = /["'`](#hamur[-/][^"'`]*|virtual:[^"'`]*)["'`]/g

async function textFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return entries
    .filter(
      (entry) => entry.isFile() && TEXT.test(entry.name) && !entry.parentPath.split(/[\\/]/).includes("node_modules"),
    )
    .map((entry) => join(entry.parentPath, entry.name))
}

test("no import specifier or virtual module id under .hamur/ or .output/ contains a backslash", async () => {
  const bad: string[] = []
  let checked = 0
  for (const dir of [".hamur", ".output"]) {
    for (const file of await textFiles(join(fixture.root, dir))) {
      checked++
      const source = await readFile(file, "utf8")
      const name = file
        .slice(fixture.root.length + 1)
        .split("\\")
        .join("/")
      if (file.endsWith(".map")) {
        const map = JSON.parse(source) as { sources?: string[] }
        for (const entry of map.sources ?? []) if (entry.includes("\\")) bad.push(`${name}: source ${entry}`)
        continue
      }
      for (const match of source.matchAll(SPECIFIER))
        if (match[2]!.includes("\\")) bad.push(`${name}: import ${match[2]}`)
      for (const match of source.matchAll(VIRTUAL)) if (match[1]!.includes("\\")) bad.push(`${name}: id ${match[1]}`)
    }
  }
  expect(checked).toBeGreaterThan(0)
  expect(bad).toEqual([])
})
