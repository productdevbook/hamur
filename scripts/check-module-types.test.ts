import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkModuleTypes } from "./check-module-types.ts"

const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-module-types-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const report = (root: string) => checkModuleTypes(root).map((v) => `${v.file}:${v.line}: ${v.detail}`)
const ENV = `declare module "#hamur/image/options" {\n  const options: unknown;\n  export default options;\n}\n`
const RUNTIME = `import options from "#hamur/image/options";\nexport { options };\n`

test("a file that references the env.d.ts passes", () => {
  const root = tree({
    "packages/image/src/env.d.ts": ENV,
    "packages/image/src/runtime/index.ts": `/// <reference path="../env.d.ts" />\n${RUNTIME}`,
  })
  expect(report(root)).toEqual([])
})

test("a type template that references the env.d.ts covers every file of the package", () => {
  const root = tree({
    "packages/image/src/env.d.ts": ENV,
    "packages/image/src/runtime/index.ts": RUNTIME,
    "packages/image/src/build/types.ts": `import { addTypeTemplate } from "hamur/kit";\nexport const setup = () => addTypeTemplate({ filename: "image.d.ts", getContents: () => '/// <reference path="../env.d.ts" />' });\n`,
  })
  expect(report(root)).toEqual([])
})

test("a package without an import of its specifiers, a test file and generated source in a string pass", () => {
  const root = tree({
    "packages/image/src/env.d.ts": ENV,
    "packages/image/src/index.ts": `export const x = 1;\n`,
    "packages/image/src/runtime/index.test.ts": RUNTIME,
    "packages/image/src/build/api.ts":
      'export const door = [\n  `import options from "#hamur/image/options";`,\n].join("\\n");\n',
    "packages/other/src/runtime.ts": RUNTIME,
  })
  expect(report(root)).toEqual([])
})

test("an import of a declared specifier that nothing references fails with its file and line", () => {
  const root = tree({ "packages/image/src/env.d.ts": ENV, "packages/image/src/runtime/index.ts": RUNTIME })
  expect(report(root)).toEqual([
    `packages/image/src/runtime/index.ts:1: imports "#hamur/image/options", declared in packages/image/src/env.d.ts, which nothing references`,
  ])
})

test("a multi-line import is found at its closing line", () => {
  const root = tree({
    "packages/image/src/env.d.ts": ENV,
    "packages/image/src/runtime/index.ts": `import {\n  a,\n} from "#hamur/image/options";\n`,
  })
  expect(report(root).map((line) => line.split(": ")[0])).toEqual(["packages/image/src/runtime/index.ts:3"])
})

test("a string constant naming a declared specifier is no import", () => {
  const root = tree({
    "packages/image/src/env.d.ts": ENV,
    "packages/image/src/build/names.ts": `export const OPTIONS_MODULE = "#hamur/image/options";\n`,
  })
  expect(report(root)).toEqual([])
})
