import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../tests/utils/app.ts"

const repo = join(import.meta.dir, "../..")
let root = ""

const run = async (cmd: string[]) => {
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout: stdout + stderr, code }
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-docs-typed-"))
  await cp(join(import.meta.dir, "samples/typed"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|generated)$/.test(source),
  })
  await linkPackages(root)
  await Bun.write(
    join(root, "tsconfig.json"),
    JSON.stringify({
      extends: "./generated/tsconfig.json",
      compilerOptions: { typeRoots: [join(repo, "node_modules/@types")] },
    }),
  )
})

afterAll(() => rm(root, { recursive: true, force: true }))

test("the typed sample app typechecks against the types hamur typegen writes for it", async () => {
  expect((await run([process.execPath, join(repo, "packages/hamur/bin/hamur.ts"), "typegen", root])).code).toBe(0)
  const result = await run([
    process.execPath,
    join(repo, "node_modules/typescript/bin/tsc"),
    "--noEmit",
    "-p",
    "tsconfig.json",
  ])
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
}, 120_000)
