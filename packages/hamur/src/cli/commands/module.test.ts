import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run } from "../index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../config/use.ts"))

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

async function add(library: string, name: string) {
  await writeFile(join(dir, "package.json"), "{}")
  await writeFile(
    join(dir, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "${library}" }))\n`,
  )
  const errors: string[] = []
  const code = await run(["module", "add", name, "--no-install"], {
    out: () => {},
    err: (line) => void errors.push(line),
  })
  return { code, errors: errors.join("\n"), config: await Bun.file(join(dir, "hamur.config.ts")).text() }
}

test.each(["angular", "qwik"])("module add takes a module that has a part for a %s app", async (library) => {
  const result = await add(library, "cms")
  expect(result.code, result.errors).toBe(0)
  expect(result.config).toContain('import cms from "@hamur/cms"')
  expect(result.config).toContain("cms()")
})

test.each(["angular", "qwik"])("module add refuses a module that has nothing for a %s app", async (library) => {
  const result = await add(library, "og-image")
  expect(result.code).toBe(1)
  expect(result.errors).toContain(
    `@hamur/og-image supports html, preact, react, solid, svelte, vue; this app uses ${library}`,
  )
})
