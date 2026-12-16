import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { usesToJson } from "../kit/module.ts"
import { recordedFile, registerConfigFiles } from "./config-file.ts"
import { defineConfig, moduleFile, sourceFiles } from "./use.ts"
import { loadConfig } from "./load.ts"

const roots: string[] = []

afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const USE = JSON.stringify(join(import.meta.dir, "use.ts"))

async function files(entries: Record<string, string>): Promise<string> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "hamur-config-file-")))
  roots.push(root)
  for (const [file, content] of Object.entries(entries)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await Bun.write(join(root, file), content)
  }
  return root
}

const app = (imports: string, use: string) =>
  `${imports}import { defineConfig } from ${USE};\nexport default defineConfig(() => ({ framework: "x", use: [${use}] }));\n`

test("a .mts, a .mjs and a config with a top-level await are recorded and rooted at their folders", async () => {
  const dir = await files({
    "layers/typed/hamur.config.mts": `import { defineConfig } from ${USE};\nexport default defineConfig(() => ({ name: "typed" }));\n`,
    "layers/plain/hamur.config.mjs": `import { defineConfig } from ${USE};\nexport default defineConfig(() => ({ name: "plain" }));\n`,
    "layers/later/hamur.config.ts": `import { defineConfig } from ${USE};\nconst name = await Promise.resolve("later");\nexport default defineConfig(() => ({ name }));\n`,
    "hamur.config.ts": app(
      'import typed from "./layers/typed/hamur.config.mts";\nimport plain from "./layers/plain/hamur.config.mjs";\nimport later from "./layers/later/hamur.config.ts";\n',
      "typed(), plain(), later()",
    ),
  })
  const config = await loadConfig({ rootDir: dir })
  expect(config.layers.map((entry) => [entry.name, entry.rootDir])).toEqual([
    ["typed", join(dir, "layers/typed")],
    ["plain", join(dir, "layers/plain")],
    ["later", join(dir, "layers/later")],
  ])
  const later = (await import(join(dir, "layers/later/hamur.config.ts"))).default
  expect(recordedFile(later)).toBe(join(dir, "layers/later/hamur.config.ts"))
})

test("a package's hamur.config.ts and a compiled dist/hamur.config.js are rooted at the package and scan its app/", async () => {
  const dir = await files({
    "node_modules/@acme/base/package.json": `{ "name": "@acme/base", "exports": "./hamur.config.ts" }`,
    "node_modules/@acme/base/hamur.config.ts": `import { defineConfig } from ${USE};\nexport default defineConfig(() => ({ name: "base" }));\n`,
    "packages/built/package.json": `{ "name": "@acme/built", "type": "module", "exports": "./dist/hamur.config.js" }`,
    "packages/built/dist/hamur.config.js": `import { defineConfig } from ${USE};\nexport default defineConfig(() => ({ name: "built" }));\n`,
    "hamur.config.ts": app('import base from "@acme/base";\nimport built from "@acme/built";\n', "base(), built()"),
  })
  await mkdir(join(dir, "node_modules/@acme"), { recursive: true })
  await symlink(join(dir, "packages/built"), join(dir, "node_modules/@acme/built"), "dir")
  const config = await loadConfig({ rootDir: dir })
  expect(config.layers.map((entry) => [entry.name, entry.rootDir, entry.srcDir])).toEqual([
    ["base", join(dir, "node_modules/@acme/base"), join(dir, "node_modules/@acme/base/app")],
    ["built", join(dir, "packages/built"), join(dir, "packages/built/app")],
  ])
})

test("a config in use that no hamur.config file default-exports fails with HAMUR_E0266, in the app's list and in a layer's", async () => {
  const shared = `import { defineConfig } from ${USE};\nexport const makeLayer = (title) => defineConfig(() => ({ app: { head: { title } } }));\n`
  const inApp = await files({
    "layers/shared.ts": shared,
    "hamur.config.ts": app('import { makeLayer } from "./layers/shared.ts";\n', 'makeLayer("Base")()'),
  })
  await expect(loadConfig({ rootDir: inApp })).rejects.toThrow(
    diagnostic(
      "HAMUR_E0266",
      "use[0] is module(), a layer that no hamur.config file default-exports; export it from one: export default defineConfig(() => ({ … }))",
    ),
  )
  const inLayer = await files({
    "layers/shared.ts": shared,
    "layers/base/hamur.config.ts": `import { defineConfig } from ${USE};\nimport { makeLayer } from "../shared.ts";\nexport default defineConfig(() => ({ use: [makeLayer("Inner")()] }));\n`,
    "hamur.config.ts": app('import base from "./layers/base/hamur.config.ts";\n', "base()"),
  })
  await expect(loadConfig({ rootDir: inLayer })).rejects.toThrow(
    `layers/base/hamur.config.ts: ${diagnostic("HAMUR_E0266", "use[0] is module(), a layer that no hamur.config file default-exports; export it from one: export default defineConfig(() => ({ … }))")}`,
  )
})

test("a layer crosses to another process as the hamur.config file that default-exports it", async () => {
  registerConfigFiles()
  const dir = await files({
    "layers/base/hamur.config.ts": `import { defineConfig } from ${USE};\nexport default defineConfig(() => ({}));\n`,
  })
  const base = (await import(join(dir, "layers/base/hamur.config.ts"))).default
  expect(JSON.parse(JSON.stringify(await usesToJson([base()], "overrides.use")))).toEqual([
    { "hamur:module": join(dir, "layers/base/hamur.config.ts"), export: "default", options: {} },
  ])
})

test("a second registration adds no plugin", () => {
  registerConfigFiles()
  const plugin = spyOn(Bun, "plugin")
  try {
    registerConfigFiles()
    expect(plugin).not.toHaveBeenCalled()
  } finally {
    plugin.mockRestore()
  }
})

const REGISTERED = Symbol.for("hamur.configFiles")
const FILE = Symbol.for("hamur.configFile")

function withoutPlugin<T>(body: () => T): T {
  const registry = globalThis as unknown as Record<symbol, unknown>
  const before = registry[REGISTERED]
  delete registry[REGISTERED]
  try {
    return body()
  } finally {
    registry[REGISTERED] = before
  }
}

test("a config made where no plugin loads config files keeps the file that called defineConfig", () => {
  const config = withoutPlugin(() => defineConfig(() => ({})))
  expect(recordedFile(config)).toBeUndefined()
  expect(moduleFile(config)).toBe(import.meta.path)
  expect(sourceFiles(config)).toContain(import.meta.path)
})

test("a file the plugin recorded wins over the file that called defineConfig", () => {
  const config = withoutPlugin(() => defineConfig(() => ({})))
  Object.defineProperty(config, FILE, { value: "/layers/base/hamur.config.ts" })
  expect(moduleFile(config)).toBe("/layers/base/hamur.config.ts")
  expect(sourceFiles(config)[0]).toBe("/layers/base/hamur.config.ts")
})

test("a config made where the plugin loads config files and recorded nowhere has no file", () => {
  registerConfigFiles()
  const config = defineConfig(() => ({}))
  expect(moduleFile(config)).toBeUndefined()
  expect(sourceFiles(config)).toEqual([])
})

test("the plugin loads a config file synchronously, as its text with the record after its last line", async () => {
  const dir = await files({ "hamur.config.ts": "export default 1\n" })
  const path = join(dir, "hamur.config.ts")
  let load: Bun.OnLoadCallback | undefined
  const plugin = spyOn(Bun, "plugin").mockImplementation(
    ((options: Bun.BunPlugin) =>
      void options.setup({
        onLoad: (_constraints: Bun.PluginConstraints, callback: Bun.OnLoadCallback) => void (load = callback),
      } as unknown as Bun.PluginBuilder)) as never,
  )
  try {
    withoutPlugin(() => registerConfigFiles())
  } finally {
    plugin.mockRestore()
  }
  const result = load!({ path } as Bun.OnLoadArgs) as { contents: string; loader: string; then?: unknown }
  expect(result.then).toBeUndefined()
  expect(result.loader).toBe("ts")
  expect(
    result.contents.startsWith(`export default 1\n\nimport * as __hamurConfigFile from ${JSON.stringify(path)}\n`),
  ).toBe(true)
  expect(result.contents).toContain(`})(__hamurConfigFile.default, ${JSON.stringify(path)})`)
})
