import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildModuleFixture, forEachAdapter } from "./modules.ts"

let dir: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "hamur-modules-test-"))
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe("buildModuleFixture", () => {
  test("a rootDir that does not exist throws before any build", async () => {
    const missing = join(dir, "missing")
    const error = await buildModuleFixture(missing).then(
      () => undefined,
      (thrown: Error) => thrown,
    )
    expect(error).toMatchObject({ code: "HAMUR_E1346" })
    expect(error?.message).toContain(`HAMUR_E1346 hamur/test: buildModuleFixture rootDir ${missing} does not exist`)
  })

  test("the options of setup are checked first", async () => {
    const error = await buildModuleFixture(dir, { overrides: { outputDir: "x" } }).then(
      () => undefined,
      (thrown: Error) => thrown,
    )
    expect(error).toMatchObject({ code: "HAMUR_E1337" })
    expect(error?.message).toContain("HAMUR_E1337 hamur/test: setup builds into a temp dir; remove overrides.outputDir")
  })
})

describe("forEachAdapter", () => {
  test("a rootDir with no library directory throws", () => {
    mkdirSync(join(dir, "empty", "other"), { recursive: true })
    expect(() => forEachAdapter(join(dir, "empty"), () => {})).toThrow(
      `HAMUR_E1346 hamur/test: forEachAdapter found no library directory in ${join(dir, "empty")}; expected react, vue, preact, svelte, solid or html`,
    )
  })

  test("a bad option fails when forEachAdapter is called", () => {
    mkdirSync(join(dir, "some", "html"), { recursive: true })
    expect(() => forEachAdapter(join(dir, "some"), () => {}, { server: "deno" as never })).toThrow(
      'HAMUR_E1337 hamur/test: server must be "in-process", "bun" or "node" (got "deno")',
    )
  })
})
