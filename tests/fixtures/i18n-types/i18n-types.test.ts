import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"

const CLI = join(import.meta.dir, "../../../packages/hamur/bin/hamur.ts")
let dir: string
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
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-types-"))
  root = join(dir, "app")
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|generated)$|\.test\.ts$/.test(source),
  })
  await linkPackages(dir)
})

afterAll(() => rm(dir, { recursive: true, force: true }))

const committed = () => Bun.file(join(import.meta.dir, "generated/types/i18n.d.ts")).text()

test("hamur typegen writes i18n.d.ts as committed", async () => {
  const result = await run([process.execPath, CLI, "typegen", root])
  expect(result.code).toBe(0)
  expect(await Bun.file(join(root, "generated/types/i18n.d.ts")).text()).toBe(await committed())
  expect(await Bun.file(join(root, "generated/types/hamur.d.ts")).text()).toContain(
    `/// <reference path="./i18n.d.ts" />`,
  )
})

test("hamur build writes i18n.d.ts as committed", async () => {
  await rm(join(root, "generated"), { recursive: true, force: true })
  const result = await run([process.execPath, CLI, "build", root])
  expect(result.stdout.replace(/https:\/\/\S+/g, "")).not.toContain("error")
  expect(result.code).toBe(0)
  expect(await Bun.file(join(root, "generated/types/i18n.d.ts")).text()).toBe(await committed())
}, 60_000)
