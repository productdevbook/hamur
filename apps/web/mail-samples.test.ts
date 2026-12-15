import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../tests/utils/app.ts"

const repo = join(import.meta.dir, "../..")
const roots: Record<string, string> = {}
const APPS = ["mail", "inbox"] as const

const run = async (root: string, cmd: string[]) => {
  const env: Record<string, string | undefined> = { ...process.env, NO_COLOR: "1" }
  for (const name of ["VITEST", "HAMUR_TEST_ROOT", "HAMUR_TEST_TARGET"]) delete env[name]
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout: stdout + stderr, code }
}

beforeAll(async () => {
  for (const app of APPS) {
    const root = await mkdtemp(join(tmpdir(), `hamur-docs-${app}-`))
    roots[app] = root
    await cp(join(import.meta.dir, "samples", app), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|generated)$/.test(source),
    })
    await Bun.write(join(root, "package.json"), JSON.stringify({ name: `docs-${app}`, private: true, type: "module" }))
    await linkPackages(root)
    await Bun.write(
      join(root, "tsconfig.json"),
      JSON.stringify({
        extends: "./generated/tsconfig.json",
        compilerOptions: { typeRoots: [join(repo, "node_modules/@types")] },
        include: ["./app", "./server", "./test", "./generated/types"],
      }),
    )
  }
})

afterAll(async () => {
  for (const root of Object.values(roots)) await rm(root, { recursive: true, force: true })
})

test.each(APPS)(
  "the %s app of the mail and notifications guides typechecks against its generated types",
  async (app) => {
    const root = roots[app]!
    const typegen = await run(root, [process.execPath, join(repo, "packages/hamur/bin/hamur.ts"), "typegen", root])
    expect(typegen.stdout).not.toContain("HAMUR_E")
    expect(typegen.code).toBe(0)
    const checked = await run(root, [
      process.execPath,
      join(repo, "node_modules/typescript/bin/tsc"),
      "--noEmit",
      "-p",
      "tsconfig.json",
    ])
    expect(checked.stdout).toBe("")
    expect(checked.code).toBe(0)
  },
  120_000,
)

test("the tests of the mail and notifications guides pass", async () => {
  const result = await run(roots.mail!, [process.execPath, "test"])
  expect(result.stdout).toContain("7 pass")
  expect(result.code).toBe(0)
}, 120_000)
