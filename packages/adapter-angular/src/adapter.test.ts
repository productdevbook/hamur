import { afterAll, expect, test } from "bun:test"
import type { PluginBuilder } from "bun"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { ADAPTER_CONTRACT, type AdapterBuildContext } from "hamur/adapter"
import type { AnalyzeStats } from "../../hamur/src/build/analyze.ts"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { linkPackages } from "../../../tests/utils/app.ts"

const { default: adapter } = await import("./adapter.ts")

const FIXTURE = resolve(import.meta.dir, "../../../tests/fixtures/angular-compile")
const ANGULAR = [
  "@angular/core",
  "@angular/common",
  "@angular/compiler",
  "@angular/platform-browser",
  "@angular/platform-server",
  "@angular/compiler-cli",
]

const dirs: string[] = []
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

interface Installed {
  version: string
  peerDependencies?: Record<string, string>
}

const good = (): Record<string, Installed> => ({
  ...Object.fromEntries(ANGULAR.map((name) => [name, { version: "22.3.0" }])),
  "@angular/compiler-cli": { version: "22.3.0", peerDependencies: { typescript: ">=6.0 <6.1" } },
  rxjs: { version: "7.8.2" },
  typescript: { version: "6.0.3" },
})

async function app(installed: Record<string, Installed>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-angular-versions-"))
  dirs.push(root)
  for (const [name, manifest] of Object.entries(installed)) {
    const dir = join(root, "node_modules", name)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, "package.json"), JSON.stringify({ name, type: "module", main: "index.js", ...manifest }))
    await writeFile(join(dir, "index.js"), "export {};")
  }
  return root
}

const context = (rootDir: string, dev = false, target: "client" | "server" = "client"): AdapterBuildContext => ({
  target,
  dev,
  hmr: false,
  rootDir,
  buildDir: join(rootDir, ".hamur"),
})

test("the adapter object names angular, its contract, .ts, its eight peers, no streaming and Angular's two policies", () => {
  expect(adapter.name).toBe("angular")
  expect(adapter.contract).toBe(ADAPTER_CONTRACT)
  expect(adapter.extensions).toEqual([".ts"])
  expect(adapter.peers).toEqual([...ANGULAR, "rxjs", "typescript"])
  expect(adapter.stream).toBe(false)
  expect(adapter.trustedTypesPolicies).toEqual(["angular", "angular#unsafe-bypass"])
  expect(adapter.transforms!(context(FIXTURE)).map((step) => step.name)).toEqual([
    "hamur-angular-compile",
    "hamur-angular-link",
  ])
})

test("an Angular major other than 22 is one error before any module compiles", async () => {
  const root = await app({ ...good(), "@angular/core": { version: "21.2.4" } })
  expect(() => adapter.plugins!(context(root))).toThrow(
    `HAMUR_E4601 @hamur/adapter-angular supports Angular 22: @angular/core 21.2.4 is installed in ${root}. Install it with: bun add @angular/core@^22.3.0 @angular/common@^22.3.0 @angular/compiler@^22.3.0 @angular/platform-browser@^22.3.0 @angular/platform-server@^22.3.0 @angular/compiler-cli@^22.3.0`,
  )
})

test("@angular packages at different versions are one error naming both", async () => {
  const root = await app({ ...good(), "@angular/platform-server": { version: "22.2.1" } })
  expect(() => adapter.plugins!(context(root))).toThrow(
    `HAMUR_E4602 @hamur/adapter-angular needs every @angular package at one version; found @angular/core 22.3.0 and @angular/platform-server 22.2.1 in ${root}`,
  )
})

test("a TypeScript outside the compiler's range is one error with the command that installs 6.0", async () => {
  const root = await app({ ...good(), typescript: { version: "7.0.2" } })
  expect(() => adapter.plugins!(context(root))).toThrow(
    `HAMUR_E4603 @hamur/adapter-angular needs typescript 6.0 for the Angular compiler (its range is ">=6.0 <6.1"); typescript 7.0.2 is installed in ${root}. Install it with: bun add -d typescript@~6.0.3`,
  )
})

test("a build gets the define plugin with ngServerMode per side; hamur dev gets none", async () => {
  const root = await app(good())
  expect(adapter.plugins!(context(root, true))).toEqual([])
  for (const [target, server] of [
    ["client", "false"],
    ["server", "true"],
  ] as const) {
    const plugins = adapter.plugins!(context(root, false, target))
    expect(plugins.map((plugin) => plugin.name)).toEqual(["hamur-angular-define"])
    const builder = { config: { define: { "process.env.X": '"x"' } } } as unknown as PluginBuilder
    await plugins[0]!.setup(builder)
    expect(builder.config.define).toEqual({
      ngDevMode: "false",
      ngJitMode: "false",
      ngI18nClosureMode: "false",
      ngServerMode: server,
      "process.env.X": '"x"',
    })
  }
})

test("a build of tests/fixtures/angular-compile holds @angular/core and no @angular/compiler module in its client output", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-angular-compile-"))
  dirs.push(root)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$/.test(source),
  })
  await linkPackages(root)
  const hamur = await createContext({ rootDir: root })
  await build(hamur, { analyze: { mode: "json" } })
  const stats = JSON.parse(await readFile(join(hamur.options.buildDir, "analyze/stats.json"), "utf8")) as AnalyzeStats
  const packages = new Set(stats.client.chunks.flatMap((chunk) => chunk.packages.map((pkg) => pkg.name)))
  expect([...packages]).toContain("@angular/core")
  expect([...packages]).not.toContain("@angular/compiler")
}, 180_000)
