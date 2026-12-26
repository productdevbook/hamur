import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "./context.ts"
import { islandHotStep } from "./island-hot.ts"

let rootDir: string
beforeAll(async () => void (rootDir = await mkdtemp(join(tmpdir(), "hamur-island-hot-"))))
afterAll(() => rm(rootDir, { recursive: true, force: true }))

test("an island's dev module names the islands of its library it imports, directly or through a helper, and accepts its update", async () => {
  const files = {
    Page: `import Panel from "./Panel.tsx"\nimport help from "./_help.ts"\nexport default () => help(Panel)\n`,
    Panel: "export default () => null\n",
    Part: "export default () => null\n",
    Alone: "export default () => null\n",
  }
  const islands = Object.keys(files).map((name) => ({
    name: `solid/${name}`,
    key: `islands/solid/${name}`,
    file: join(rootDir, `${name}.tsx`),
    library: "solid",
  }))
  for (const [name, source] of Object.entries(files)) await Bun.write(join(rootDir, `${name}.tsx`), source)
  const helper = join(rootDir, "_help.ts")
  await Bun.write(
    helper,
    `// import Alone from "./Alone.tsx"\nimport Part from "./Part.tsx"\nexport default (panel: unknown) => [panel, Part]\n`,
  )
  const step = islandHotStep({ islands } as unknown as HamurContext)
  const run = (name: keyof typeof files) =>
    step.transform(files[name], { path: islands.find((entry) => entry.name === `solid/${name}`)!.file } as never)
  const page = run("Page") as string
  expect(page.startsWith(files.Page)).toBe(true)
  expect(page).toContain(`__hamurNoteImports("islands/solid/Page", ["islands/solid/Panel","islands/solid/Part"]);`)
  expect(page).toContain(`import.meta.hot.accept(`)
  expect(run("Alone") as string).toContain(`__hamurNoteImports("islands/solid/Alone", []);`)
  expect(step.sees(helper, "file", false)).toBe(false)
})
