import { expect, test } from "bun:test"
import { cp, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../tests/utils/app.ts"
import { linkOnce } from "../../tests/utils/links.ts"

const repo = join(import.meta.dir, "../..")

test("the sample app with islands of other libraries typechecks, each library with its own checker", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-docs-islands-"))
  try {
    await cp(join(import.meta.dir, "samples/islands-libraries"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.hamur)$/.test(source),
    })
    await linkPackages(root)
    // vue-tsc loads typescript/lib/tsc.js, which the repository's TypeScript 7 does not ship.
    for (const name of ["typescript", "vue-tsc", "@types/bun"])
      await linkOnce(
        await realpath(join(repo, "examples/vue-basic/node_modules", name)),
        join(root, "node_modules", name),
      )
    const proc = Bun.spawn(
      [process.execPath, join(repo, "packages/hamur/bin/hamur.ts"), "typecheck", root, "--format", "json"],
      { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } },
    )
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    expect(code, stdout + stderr).toBe(0)
    expect(JSON.parse(stdout).result).toMatchObject({ checkers: ["tsc", "vue-tsc"], errors: 0 })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 120_000)
