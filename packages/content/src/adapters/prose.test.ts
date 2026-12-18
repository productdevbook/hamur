import { expect, test } from "bun:test"
import { dirname, join, relative, resolve } from "node:path"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5375 } from "../diagnostics/HAMUR_E5375.ts"

test("HAMUR_E5375 is the error of a ContentRenderer without a value in dev", () => {
  const error = new DiagnosticError(HAMUR_E5375, {})
  expect(error.code).toBe("HAMUR_E5375")
  expect(error.text).toBe("ContentRenderer: value is required")
})

const FILES = "#hamur/markdown-components"
const SCRIPT = /<script\b[^>]*>([\s\S]*?)<\/script>/g
const transpilers = { ts: new Bun.Transpiler({ loader: "ts" }), tsx: new Bun.Transpiler({ loader: "tsx" }) }

async function importsOf(file: string): Promise<string[]> {
  const source = await Bun.file(file).text()
  const code = file.endsWith(".svelte") ? [...source.matchAll(SCRIPT)].map((match) => match[1]).join("\n") : source
  return transpilers[file.endsWith(".tsx") ? "tsx" : "ts"].scanImports(code).map(({ path }) => path)
}

/** The files of this package that `entry` reaches and that import the app's `Prose<Tag>` files. */
async function readersFrom(entry: string): Promise<string[]> {
  const seen = new Set([entry])
  const readers: string[] = []
  for (const file of seen)
    for (const path of await importsOf(file))
      if (path === FILES) readers.push(relative(import.meta.dir, file))
      else if (path.startsWith(".")) seen.add(resolve(dirname(file), path))
  return readers
}

for (const [library, ext = "ts"] of [
  ["angular"],
  ["html"],
  ["preact"],
  ["qwik", "tsx"],
  ["react"],
  ["solid"],
  ["svelte"],
  ["vue"],
])
  test(`@hamur/content/${library} evaluates its default prose components before the app's Prose<Tag> files, which they never reach`, async () => {
    const entry = join(import.meta.dir, `${library}.${ext}`)
    const source = await Bun.file(entry).text()
    const defaults = `./${library}-prose.${ext}`
    expect(/^(?:import|export)\b[^"]*?\bfrom "([^"]+)"/m.exec(source)?.[1]).toBe(defaults)
    expect(await readersFrom(resolve(import.meta.dir, defaults))).toEqual([])
    expect(await readersFrom(entry)).toEqual(["prose.ts"])
  })
