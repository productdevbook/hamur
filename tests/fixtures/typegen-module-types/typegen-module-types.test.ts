import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"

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

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "hamur-module-types-")))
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

test(".hamur/types/image.d.ts references the module's env.d.ts", async () => {
  const first = (await Bun.file(join(root, ".hamur/types/image.d.ts")).text()).split("\n")[0]
  const installed = await realpath(join(root, "node_modules/@hamur/image/src/env.d.ts"))
  expect(first).toBe(`/// <reference path="${installed}" />`)
}, 120_000)

test("an app whose tsconfig names nothing of @hamur/image type-checks an import of @hamur/image/html", async () => {
  expect(await run([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-b"])).toEqual({
    output: "",
    code: 0,
  })
}, 120_000)
