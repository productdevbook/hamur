import { expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rename, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { trackDirectory } from "../../../../tests/utils/processes.ts"
import type { HamurContext } from "./context.ts"
import { importCaseChanged, importCaseStep } from "./import-case.ts"
import { buildConditions } from "./imports.ts"
import { createChainCache, runChain, withChain } from "./transform-chain.ts"

const IMPORTS = { "#app/*": "./app/*", "#map": "./app/lib/mapping" }

async function project(files: string[], { dev = false, deny = [] as RegExp[], imports = IMPORTS as object } = {}) {
  const root = await realpath(trackDirectory(await mkdtemp(join(tmpdir(), "hamur-import-case-"))))
  const write = async (file: string, text = "") => {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), text)
  }
  await write("package.json", JSON.stringify({ imports }))
  for (const file of files) await write(file, `export const file = ${JSON.stringify(file)}\n`)
  const hamur = {
    options: {
      rootDir: root,
      srcDir: join(root, "app"),
      serverDir: join(root, "server"),
      publicDir: join(root, "public"),
      buildDir: join(root, ".hamur"),
      outputDir: join(root, ".output"),
      layers: [],
      dev,
      build: { importProtection: { client: { deny } } },
    },
  } as unknown as HamurContext
  const path = join(root, "app/pages/index.ts")
  const step = importCaseStep(hamur, "client")
  const cache = dev ? createChainCache() : undefined
  const run = async (code: string) => {
    const steps = [step].filter(({ sees }) => sees(path, "file", false))
    const ctx = {
      id: path,
      path,
      namespace: "file",
      loader: "js" as const,
      target: "client" as const,
      dev,
      rootDir: root,
    }
    return (await runChain(steps, code, ctx, cache))?.code
  }
  return { root, hamur, path, step, run, write }
}

test("an import gets the file of its exact name when one beside it differs in case, in every form of import", async () => {
  const { run } = await project(["app/lib/Mapping.tsx", "app/lib/mapping.ts"])
  expect(
    await run(
      [
        `import Mapping from "#app/lib/Mapping"`,
        `import { mapping } from "#app/lib/mapping"`,
        `export * from '../lib/mapping'`,
        `import "#map"`,
        `const lazy = () => import(/* a */ /* b */ "../lib/mapping")`,
        `const text = 'from "../lib/mapping"'`,
        `// import "../lib/mapping"`,
        `import { x } from "../lib/mapping.ts"`,
      ].join("\n"),
    ),
  ).toBe(
    [
      `import Mapping from "#app/lib/Mapping.tsx"`,
      `import { mapping } from "#app/lib/mapping.ts"`,
      `export * from "../lib/mapping.ts"`,
      `import "../lib/mapping.ts"`,
      `const lazy = () => import(/* a */ /* b */ "../lib/mapping.ts")`,
      `const text = 'from "../lib/mapping"'`,
      `// import "../lib/mapping"`,
      `import { x } from "../lib/mapping.ts"`,
    ].join("\n"),
  )
})

test("a folder beside a file of its name in another case is its index, and Bun reads the file right", async () => {
  const { run } = await project(["app/lib/Mapping.tsx", "app/lib/mapping/index.ts"])
  expect(await run(`import "../lib/mapping"; import "../lib/Mapping"`)).toBe(
    `import "../lib/mapping/index.ts"; import "../lib/Mapping"`,
  )
})

test("the step sees no module when no two names differ only in case; packages, public files and the output do not count", async () => {
  const { step, path } = await project([
    "app/lib/Mapping.tsx",
    "app/lib/other.ts",
    "app/mapping.ts",
    "node_modules/a/B.js",
    "node_modules/a/b.ts",
    "public/C.js",
    "public/c.ts",
    ".output/D.js",
    ".output/d.ts",
  ])
  expect(step.sees(path, "file", false)).toBe(false)
  expect(step.sees(path, "file", true)).toBe(false)
})

test("many comments between import( and its specifier are read in no time", async () => {
  const { run } = await project(["app/lib/Mapping.tsx", "app/lib/mapping.ts"])
  const routes = Array.from({ length: 200 }, (_, at) => `const P${at} = () => import(/* a */ /* b */ "pages/p${at}");`)
  expect(await run(`${routes.join("\n")}\nimport "../lib/mapping"`)).toBe(
    `${routes.join("\n")}\nimport "../lib/mapping.ts"`,
  )
})

test("hamur dev learns the names again when a file is added, renamed or removed, and changes its cache key only with them", async () => {
  const { root, hamur, run, write, step, path } = await project(["app/lib/mapping.ts"], { dev: true })
  const code = `import "../lib/mapping"`
  const version = () => step.version!(path, code)
  const change = (...files: string[]) => files.forEach((file) => importCaseChanged(hamur, join(root, file)))
  expect(await run(code)).toBeUndefined()
  const first = version()

  await write("app/lib/other.ts")
  change("app/lib/other.ts", "app/lib/mapping.ts")
  expect(version()).toBe(first)

  await write("app/lib/Mapped.tsx")
  await rename(join(root, "app/lib/Mapped.tsx"), join(root, "app/lib/Mapping.tsx"))
  change("app/lib/Mapped.tsx", "app/lib/Mapping.tsx")
  expect(await run(code)).toBe(`import "../lib/mapping.ts"`)
  expect(version()).not.toBe(first)

  await rm(join(root, "app/lib/Mapping.tsx"))
  change("app/lib/Mapping.tsx")
  expect(await run(code)).toBeUndefined()
})

test("a specifier import protection denies stays as written", async () => {
  const { run } = await project(["app/internal/Mapping.tsx", "app/internal/mapping.ts"], {
    deny: [/^#app\/internal\//],
  })
  expect(await run(`import "#app/internal/mapping"`)).toBeUndefined()
  expect(await run(`import "../internal/mapping"`)).toBe(`import "../internal/mapping.ts"`)
})

test("an imports entry with conditions is read as the build that loads the module reads it", async () => {
  const files = ["app/browser/mapping.ts", "app/server/Mapping.tsx", "app/server/mapping.ts", "app/pages/index.ts"]
  const { root, step, write, path } = await project(files, {
    imports: { "#lib/*": { browser: "./app/browser/*", default: "./app/server/*" } },
  })
  await write("app/pages/index.ts", `import { file } from "#lib/mapping"\nconsole.log(file)\n`)
  const built = async (target: Bun.Target) => {
    const plugins = withChain([step], [], { target: "client", dev: false, rootDir: root })
    const { logs, outputs } = await Bun.build({ entrypoints: [path], target, plugins, throw: false })
    expect(logs.map(String)).toEqual([])
    return outputs[0]!.text()
  }
  expect(await built("browser")).toContain("app/browser/mapping.ts")
  expect(await built("bun")).toContain("app/server/mapping.ts")
})

const CONDITIONS = ["bun", "node", "browser", "worker", "production", "development", "module", "import", "require"]

test.each([
  ["browser", [], false],
  ["browser", ["browser", "production"], false],
  ["browser", ["worker"], true],
  ["bun", [], false],
  ["node", [], true],
] as const)(
  "Bun reads an imports entry of target %s, conditions %j, development %j with buildConditions",
  async (target, given, dev) => {
    const conditions = [...given]
    const read = buildConditions({ target, conditions }, dev)
    for (const condition of CONDITIONS) {
      const { path, write } = await project(["app/x.ts"], { imports: { "#x": { [condition]: "./app/x.ts" } } })
      await write("app/pages/index.ts", `import { file } from "#x"\nconsole.log(file)\n`)
      const { success } = await Bun.build({
        entrypoints: [path],
        target,
        ...(conditions.length ? { conditions } : {}),
        define: { "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production") },
        throw: false,
      })
      expect({ condition, read: success }).toEqual({ condition, read: read.has(condition) })
    }
  },
)
