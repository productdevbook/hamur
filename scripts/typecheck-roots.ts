import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { exitOnRootProblems, rootProblems, TYPECHECK_ROOTS } from "./lib/roots.ts"

const repo = join(import.meta.dir, "..")

exitOnRootProblems(rootProblems("typecheck-roots.ts", repo, TYPECHECK_ROOTS))

const failed: string[] = []
const roots = [join(repo, "apps/web")]
for (const group of ["apps/playground", "examples"]) {
  for (const entry of await readdir(join(repo, group), { withFileTypes: true }))
    if (entry.isDirectory()) roots.push(join(repo, group, entry.name))
}
for (const root of roots) {
  if (!(await Bun.file(join(root, "tsconfig.json")).exists())) continue
  const proc = Bun.spawn([process.execPath, "check", "--no-script", "-p", root], { stdout: "pipe", stderr: "pipe" })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) {
    failed.push(root)
    console.error(`bun check failed in ${root}\n${stdout}${stderr}`)
  }
}

if (failed.length) process.exit(1)
console.log("hamur typecheck: every app root with a door passes")
