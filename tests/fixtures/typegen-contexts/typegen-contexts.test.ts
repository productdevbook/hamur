import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"
import { restoreFixtureAfterEach } from "../../utils/restore.ts"

const REPO = join(import.meta.dir, "../../..")
let root: string

async function run(cmd: string[]) {
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { output: stdout + stderr, code }
}

const tsc = () => run([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-b"])
const source = (file: string) => Bun.file(join(import.meta.dir, file)).text()

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "hamur-contexts-")))
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (path) => !/(^|[\\/])(node_modules|\.hamur)$|\.test\.ts$/.test(path),
  })
  await linkPackages(root)
  await mkdir(join(root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(root, "node_modules/@types/bun"))
  expect((await run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root])).code).toBe(0)
})

afterAll(() => rm(root, { recursive: true, force: true }))

restoreFixtureAfterEach(
  () => root,
  () => run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root]),
)

test("typegen writes the four contexts, each with its files, Bun's types outside shared, the options and the prepare:types change", async () => {
  const read = async (name: string) =>
    (await Bun.file(join(root, ".hamur", `tsconfig.${name}.json`)).json()) as {
      compilerOptions: Record<string, unknown>
      include: string[]
      exclude?: string[]
    }
  const app = await read("app")
  const server = await read("server")
  const shared = await read("shared")
  const node = await read("node")
  expect(app.include).toEqual(["../app", "../shared", "./types"])
  expect(app.exclude).toEqual(["./types/layers"])
  expect(server.include).toEqual(["../server", "../shared", "./types-server", "../tools"])
  expect(shared.include).toEqual(["../shared", "./types-shared"])
  expect(node.include).toEqual(["../hamur.config.ts", "./types/sitemap.d.ts"])
  expect([app, server, shared, node].map(({ compilerOptions }) => compilerOptions.types)).toEqual([
    ["bun"],
    ["bun"],
    [],
    ["bun"],
  ])
  expect(
    [app, server, shared, node].map(({ compilerOptions }) => [
      compilerOptions.strict,
      compilerOptions.noFallthroughCasesInSwitch,
    ]),
  ).toEqual(Array(4).fill([true, true]))
  expect(await Bun.file(join(root, ".hamur/types-shared/env.d.ts")).text()).toContain("readonly env: ImportMetaEnv;")
}, 120_000)

test("the clean app passes tsc -b over the root solution file", async () => {
  expect(await tsc()).toEqual({ output: "", code: 0 })
}, 120_000)

test("Bun in shared/ fails in the shared project, while URL, console, fetch and import.meta.env compile there", async () => {
  await Bun.write(join(root, "shared/util.ts"), `${await source("shared/util.ts")}export const file = Bun.file("x");\n`)
  const result = await tsc()
  await Bun.write(join(root, "shared/util.ts"), await source("shared/util.ts"))
  expect(result.code).not.toBe(0)
  expect(result.output.trim()).toStartWith("shared/util.ts(7,21): error TS2868: Cannot find name 'Bun'.")
  expect(result.output.trim().split("\n")).toHaveLength(1)
}, 120_000)

test("a package that uses Buffer, imported from shared/, fails in the shared project alone until a prepare:types hook gives it Bun's types", async () => {
  await mkdir(join(root, "node_modules/encode-kit"), { recursive: true })
  await Bun.write(
    join(root, "node_modules/encode-kit/package.json"),
    JSON.stringify({ name: "encode-kit", type: "module", exports: "./index.ts" }),
  )
  await Bun.write(
    join(root, "node_modules/encode-kit/index.ts"),
    `export const encode = (text: string): string => Buffer.from(text).toString("base64")\n`,
  )
  await Bun.write(
    join(root, "shared/encoded.ts"),
    `import { encode } from "encode-kit"\nexport const token = encode("x")\n`,
  )
  const without = await tsc()
  expect(without.code).not.toBe(0)
  expect(without.output.trim()).toStartWith(
    "node_modules/encode-kit/index.ts(1,49): error TS2591: Cannot find name 'Buffer'.",
  )
  expect(without.output.trim().split("\n")).toHaveLength(1)
  await Bun.write(
    join(root, "hamur.config.ts"),
    (await source("hamur.config.ts")).replace(
      `contexts.server.include.push("../tools")`,
      `contexts.server.include.push("../tools")\n      contexts.shared.compilerOptions.types = [...(contexts.shared.compilerOptions.types ?? []), "bun"]`,
    ),
  )
  expect((await run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root])).code).toBe(0)
  expect(await tsc()).toEqual({ output: "", code: 0 })
}, 120_000)

test("a folder a prepare:types hook adds to the server context is checked there, with Bun's types", async () => {
  await Bun.write(join(root, "tools/seed.ts"), `${await source("tools/seed.ts")}export const wrong: string = rows;\n`)
  const result = await tsc()
  await Bun.write(join(root, "tools/seed.ts"), await source("tools/seed.ts"))
  expect(result.code).not.toBe(0)
  expect(result.output.trim()).toBe(
    "tools/seed.ts(2,14): error TS2322: Type 'number' is not assignable to type 'string'.",
  )
}, 120_000)

test("a module's type template reaches hamur.config.ts in the node project, so its options are typed", async () => {
  await Bun.write(
    join(root, "hamur.config.ts"),
    (await source("hamur.config.ts")).replace(`host: "example.com"`, "host: 1"),
  )
  const result = await tsc()
  await Bun.write(join(root, "hamur.config.ts"), await source("hamur.config.ts"))
  expect(result.code).not.toBe(0)
  expect(result.output.trim()).toStartWith(
    "hamur.config.ts(7,14): error TS2322: Type 'number' is not assignable to type 'string'.",
  )
}, 120_000)
