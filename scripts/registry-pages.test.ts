import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { BUILT_IN } from "../packages/scripts/src/build/registry.ts"
import { EXAMPLES, PAGES_DIR, SAMPLES_DIR, kebab, registryFiles } from "./registry-pages.ts"

const root = join(import.meta.dir, "..")
const files = registryFiles()

describe("the registry pages", () => {
  test("every built-in entry has a page and a sample", () => {
    const missing = BUILT_IN.flatMap((entry) => [
      `${PAGES_DIR}/${kebab(entry.name)}.md`,
      `${SAMPLES_DIR}/${kebab(entry.name)}.ts`,
    ]).filter((path) => !existsSync(join(root, path)))
    expect(missing).toEqual([])
  })

  test("every page and sample belongs to an entry", () => {
    const names = new Set(BUILT_IN.map((entry) => kebab(entry.name)))
    const strays = [
      ...readdirSync(join(root, PAGES_DIR)).filter(
        (file) => file !== "00-registry.md" && !names.has(file.replace(/\.md$/, "")),
      ),
      ...readdirSync(join(root, SAMPLES_DIR)).filter((file) => !names.has(file.replace(/\.ts$/, ""))),
    ]
    expect(strays).toEqual([])
  })

  test("the committed files are what the generator writes", () => {
    const stale = [...files]
      .filter(([path, text]) => !existsSync(join(root, path)) || readFileSync(join(root, path), "utf8") !== text)
      .map(([path]) => path)
    expect(stale).toEqual([])
  })

  test("every example belongs to an entry", () => {
    expect(Object.keys(EXAMPLES).sort()).toEqual(BUILT_IN.map((entry) => entry.name).sort())
  })

  test("the registry page links every entry", () => {
    const index = files.get(`${PAGES_DIR}/00-registry.md`)!
    for (const entry of BUILT_IN) expect(index).toContain(`(/scripts/${kebab(entry.name)})`)
  })
})
