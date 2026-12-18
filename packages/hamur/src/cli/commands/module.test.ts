import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run } from "../index.ts"

let dir: string
let previous: string

beforeEach(async () => {
  previous = process.cwd()
  dir = await mkdtemp(join(tmpdir(), "hamur-module-"))
  process.chdir(dir)
})
afterEach(async () => {
  process.chdir(previous)
  await rm(dir, { recursive: true, force: true })
})

async function replaces(manifest: string) {
  await writeFile(join(dir, "package.json"), manifest)
  const lines: string[] = []
  const errors: string[] = []
  const code = await run(["module", "replaces"], {
    out: (line) => void lines.push(line),
    err: (line) => void errors.push(line),
  })
  return { code, lines, errors }
}

test.each(["null", "[]", "1", '"app"'])(
  "module replaces reads a package.json of %s as invalid, with its code",
  async (text) => {
    const result = await replaces(text)
    expect(result.code).toBe(1)
    expect(result.errors.join("\n")).toContain("HAMUR_E0127")
    expect(result.errors.join("\n")).toContain("the top level is not an object")
  },
)

test("module replaces reads an empty object as an app with nothing to replace", async () => {
  const result = await replaces("{}")
  expect(result.code).toBe(0)
  expect(result.lines.join("\n")).toContain("no package that a module replaces")
})
