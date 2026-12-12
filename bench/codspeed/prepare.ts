import { cp, rm } from "node:fs/promises"
import { join } from "node:path"
import { linkPackages } from "../../tests/utils/app.ts"

const repo = join(import.meta.dir, "../..")
const work = join(repo, "bench/.work/codspeed")
const fixture = join(repo, "tests/fixtures/conformance-html")

await rm(work, { recursive: true, force: true })
for (const name of ["build", "render"]) {
  const root = join(work, name)
  await cp(fixture, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
}

const built = Bun.spawn(
  ["bun", join(repo, "packages/hamur/bin/hamur.ts"), "build", join(work, "render"), "--preset", "bun"],
  {
    stdout: "inherit",
    stderr: "inherit",
  },
)
const code = await built.exited
if (code !== 0) {
  process.stderr.write(`prepare: hamur build exited ${code}\n`)
  process.exit(1)
}
