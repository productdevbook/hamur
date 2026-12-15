import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../tests/utils/app.ts"

const repo = join(import.meta.dir, "../..")
const roots: Record<string, string> = {}
const APPS = ["start", "full"] as const

const run = async (root: string, cmd: string[]) => {
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout: stdout + stderr, code }
}

beforeAll(async () => {
  for (const app of APPS) {
    const root = await mkdtemp(join(tmpdir(), `hamur-docs-authz-${app}-`))
    roots[app] = root
    await cp(join(import.meta.dir, "samples/authz", app), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|generated)$/.test(source),
    })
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
  "the %s app of the authorization guide builds its policies and typechecks",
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

test("the policy tests of the authorization guide pass", async () => {
  const result = await run(roots.full!, [process.execPath, "test", "test/documents.test.ts"])
  expect(result.stdout).toContain("4 pass")
  expect(result.code).toBe(0)
}, 120_000)
