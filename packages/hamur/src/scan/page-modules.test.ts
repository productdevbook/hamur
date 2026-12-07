import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadFields, LOAD_EXPORTS, unknownLoadExports } from "./page-modules.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function scanned(source: string): Promise<string[]> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-load-"))
  dirs.push(dir)
  await writeFile(join(dir, "x.load.ts"), source)
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await loadFields(join(dir, "x.load.ts"), dir)
    return warn.mock.calls.map((call) => String(call[0]))
  } finally {
    warn.mockRestore()
  }
}

test("a misspelled export warns once with its place and the suggestion", async () => {
  const lines = await scanned("export const load = () => 1;\n\nexport const laod = () => 2;\n")
  expect(lines).toHaveLength(1)
  expect(lines[0]).toContain("x.load.ts:3:14: ")
  expect(lines[0]).toContain("HAMUR_W1242")
  expect(lines[0]).toContain('Unknown export "laod" in x.load.ts (did you mean "load"?)')
})

test("known exports and type-only exports do not warn", async () => {
  const values: Record<string, string> = {
    head: "() => ({})",
    headers: "{}",
    dynamicParams: "true",
    blocking: "false",
    searchKeys: '["q"]',
    serialization: '"never"',
  }
  for (const name of LOAD_EXPORTS.filter((known) => known !== "load" && known !== "entries")) {
    const source = `export const load = () => 1;\nexport const entries = () => [];\nexport const ${name} = ${values[name]};\nexport type Data = { a: number };\nexport interface Other {}\n`
    expect(await scanned(source), name).toEqual([])
  }
})

test("an export far from every known name warns without a suggestion", () => {
  const [line] = unknownLoadExports(
    "export const load = 1;\nexport { helper };\nconst helper = 1;",
    ["load", "helper"],
    "app/pages/x.load.ts",
  )
  expect(line).toContain('Unknown export "helper" in app/pages/x.load.ts')
  expect(line).not.toContain("did you mean")
  expect(line).toContain("app/pages/x.load.ts:2:10")
})
