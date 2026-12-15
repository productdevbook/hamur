import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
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
  return { stdout: stdout + stderr, code }
}

const tsc = () => run([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.json"])

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-app-react-types-"))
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

restoreFixtureAfterEach(() => root)

test("the committed generated config types are what typegen writes", async () => {
  expect((await run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root])).code).toBe(0)
  const committed = await Bun.file(join(import.meta.dir, "generated/types/config.d.ts")).text()
  expect(await Bun.file(join(root, "generated/types/config.d.ts")).text()).toBe(committed)
}, 120_000)

test("public runtime config keys are typed without a cast and a typo fails tsc", async () => {
  const result = await tsc()
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
  await Bun.write(
    join(root, "server/typo.ts"),
    [
      `import { defineHandler, useRuntimeConfig } from "hamur/server";`,
      `export const typo = defineHandler({ handler: (_, { event }) => ({ base: useRuntimeConfig(event).public.apiBaze }) });`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("apiBaze")
}, 120_000)
