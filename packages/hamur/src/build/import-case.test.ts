import { expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { trackDirectory } from "../../../../tests/utils/processes.ts"
import { importCaseStep } from "./import-case.ts"
import { createChainCache, runChain, type StepContext } from "./transform-chain.ts"

async function folder(...files: string[]): Promise<string> {
  const root = await realpath(trackDirectory(await mkdtemp(join(tmpdir(), "hamur-import-case-"))))
  const write = async (file: string, text: string) => {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), text)
  }
  await write("package.json", JSON.stringify({ imports: { "#app/*": "./app/*", "#map": "./app/lib/mapping" } }))
  for (const file of files) await write(file, "")
  return root
}

const context = (root: string, dev = false): StepContext => {
  const path = join(root, "app/pages/index.tsx")
  return { id: path, path, namespace: "file", loader: "tsx", target: "client", dev, rootDir: root }
}
const rewritten = async (root: string, code: string) =>
  (await runChain([importCaseStep(false)], code, context(root)))?.code

test("an import gets the file of its exact name when one beside it differs in case, in every form of import", async () => {
  const root = await folder("app/lib/Mapping.tsx", "app/lib/mapping.ts")
  expect(
    await rewritten(
      root,
      [
        `import Mapping from "#app/lib/Mapping"`,
        `import { mapping } from "#app/lib/mapping"`,
        `export * from '../lib/mapping'`,
        `import "#map"`,
        `const lazy = () => import("../lib/mapping")`,
        `const text = 'from "../lib/mapping"'`,
        `// import "../lib/mapping"`,
        `import { x } from "../lib/mapping.ts"`,
      ].join("\n"),
    ),
  ).toBe(
    [
      `import Mapping from "../lib/Mapping.tsx"`,
      `import { mapping } from "../lib/mapping.ts"`,
      `export * from "../lib/mapping.ts"`,
      `import "../lib/mapping.ts"`,
      `const lazy = () => import("../lib/mapping.ts")`,
      `const text = 'from "../lib/mapping"'`,
      `// import "../lib/mapping"`,
      `import { x } from "../lib/mapping.ts"`,
    ].join("\n"),
  )
})

test("a folder's index counts as the name of the folder", async () => {
  const root = await folder("app/lib/Mapping.tsx", "app/lib/mapping/index.ts")
  expect(await rewritten(root, `import "../lib/mapping"; import "../lib/Mapping"`)).toBe(
    `import "../lib/mapping/index.ts"; import "../lib/Mapping.tsx"`,
  )
})

test("an import is left as written without such a file, and when no file has its exact name", async () => {
  const root = await folder("app/lib/Mapping.tsx", "app/lib/other.ts")
  expect(await rewritten(root, `import "../lib/Mapping"; import "../lib/other"; import "react"`)).toBeUndefined()
  expect(await rewritten(root, `import "../lib/mapping"; import "../none/x"; import "#none"`)).toBeUndefined()
})

test("hamur dev reads an unchanged module again once such a file is added", async () => {
  const root = await folder("app/lib/mapping.ts")
  const step = importCaseStep(true)
  const cache = createChainCache()
  const run = async () => (await runChain([step], `import "../lib/mapping"`, context(root, true), cache))?.code
  expect(await run()).toBeUndefined()
  await writeFile(join(root, "app/lib/Mapping.tsx"), "")
  expect(await run()).toBe(`import "../lib/mapping.ts"`)
})
