import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import { islandImportsStep, islandSpecifiers, libraryGlobFiles } from "./island-imports.ts"

let root = ""
const at = (file: string) => join(root, file)
const hamur = () =>
  ({
    options: { rootDir: root, srcDir: at("app"), framework: "react", layers: [] },
    islandLibraries: [{ name: "solid" }, { name: "vue" }],
    islands: ["solid/Counter.tsx", "vue/Chart.vue"].map((file) => {
      const name = file.slice(0, file.lastIndexOf("."))
      return { name, key: `islands/${name}`, file: at(`app/islands/${file}`), library: name.split("/")[0]! }
    }),
  }) as unknown as HamurContext
const held = (importer: string, files: string[]) =>
  libraryGlobFiles(
    hamur(),
    at(importer),
    files.map((file): [string] => [at(file)]),
  ).map(([file]) => file)

const SOLID = ["app/islands/solid/Counter.tsx", "app/islands/solid/_play.tsx", "app/islands/solid/theme.css"]
const OTHER = ["app/components/Button.tsx", "app/lib/data.ts", "app/styles/page.css"]

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-island-imports-"))
  for (const file of [...SOLID, ...OTHER, "app/islands/vue/Chart.vue", "app/islands/vue/_axis.ts"]) {
    await mkdir(join(at(file), ".."), { recursive: true })
    await writeFile(at(file), "")
  }
  await writeFile(at("package.json"), JSON.stringify({ name: "app" }))
})
afterAll(() => rm(root, { recursive: true, force: true }))

test("a specifier after a string that ends in the word import is read", () => {
  const code = `import a from "./a.ts"; show("An import", import("./b.ts"), 'from', import('./c.ts'))`
  const read = [...islandSpecifiers(code)].filter((specifier) => specifier.startsWith("."))
  expect(read).toEqual(["./a.ts", "./b.ts", "./c.ts"])
})

test("comments and strings do not import a component of another library", () => {
  const step = islandImportsStep(hamur())
  const path = at("app/components/Button.tsx")
  const run = (source: string) => step.transform("", { path, source } as never)
  const statement = 'import Chart from "../islands/vue/Chart.vue"'
  expect(run(`// ${statement}\n/* ${statement} */\nconst example = '${statement}'`)).toBeUndefined()
  expect(() => run(statement)).toThrow("HAMUR_E1355")
  expect(() => run('import(/* chart */ "../islands/vue/Chart.vue")')).toThrow("HAMUR_E1355")
})

test("JSX text in JavaScript does not hide a later island import", () => {
  const code = `const view = <p>That's it</p>; const load = () => import("./Chart")`
  expect([...islandSpecifiers(code, "view.js")]).toEqual(["./Chart"])
})

test("only script code supplies island specifiers in a component", () => {
  const source = `<template>from "./example"</template><script lang="ts">/* import "./other" */ export {Chart} from "./chart"</script>`
  expect([...islandSpecifiers(source, "page.vue")]).toEqual(["./chart"])
})

test("a glob from outside a library folder holds its islands and none of its other files", () => {
  expect(held("app/pages/pick.tsx", [...SOLID, ...OTHER])).toEqual(["app/islands/solid/Counter.tsx", ...OTHER].map(at))
  expect(held("app/pages/pick.tsx", ["app/islands/solid/_play.tsx"])).toEqual([])
})

test("a glob inside a library folder keeps its folder's files and another folder's islands alone", () => {
  expect(
    held("app/islands/solid/Demo.tsx", [...SOLID, "app/islands/vue/Chart.vue", "app/islands/vue/_axis.ts"]),
  ).toEqual([...SOLID, "app/islands/vue/Chart.vue"].map(at))
  expect(held("app/islands/solid/Demo.tsx", ["app/lib/data.ts", "app/styles/page.css"])).toEqual(
    ["app/lib/data.ts", "app/styles/page.css"].map(at),
  )
})

test("a glob inside a library folder that matches a component file of another library fails as an import does", () => {
  expect(() => held("app/islands/solid/Demo.tsx", ["app/lib/data.ts", "app/components/Button.tsx"])).toThrow(
    "app/islands/solid/Demo.tsx imports app/components/Button.tsx, a react file; a solid island imports its own folder, packages and files of no library",
  )
})
