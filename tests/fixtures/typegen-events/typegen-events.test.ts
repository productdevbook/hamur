import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"

const REPO = join(import.meta.dir, "../../..")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")
let root: string

async function run(cmd: string[]) {
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout: stdout + stderr, code }
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-typegen-events-"))
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|generated)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  await Bun.write(
    join(root, "tsconfig.json"),
    JSON.stringify({
      extends: "./generated/tsconfig.json",
      compilerOptions: { typeRoots: [join(REPO, "node_modules/@types")] },
    }),
  )
})

afterAll(() => rm(root, { recursive: true, force: true }))

test("hamur typegen writes each route's events type into fetch-routes.d.ts as committed", async () => {
  const result = await run([process.execPath, CLI, "typegen", root])
  expect(result.code).toBe(0)
  expect(await Bun.file(join(root, "generated/types/fetch-routes.d.ts")).text()).toBe(
    await Bun.file(join(import.meta.dir, "generated/types/fetch-routes.d.ts")).text(),
  )
}, 120_000)

test("$fetch.stream types e.data from the route's events, and every @ts-expect-error line fails", async () => {
  const result = await run([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.json"])
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
}, 120_000)
