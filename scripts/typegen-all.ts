import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { exitOnRootProblems, rootProblems, TYPEGEN_ROOTS } from "./lib/roots.ts"

const repo = join(import.meta.dir, "..")
const cli = join(repo, "packages/hamur/bin/hamur.ts")

exitOnRootProblems(rootProblems("typegen-all.ts", repo, TYPEGEN_ROOTS))

const roots: string[] = []
for (const group of ["apps/playground", "examples"]) {
  for (const entry of await readdir(join(repo, group), { withFileTypes: true })) {
    const root = join(repo, group, entry.name)
    if (entry.isDirectory() && (await Bun.file(join(root, "hamur.config.ts")).exists())) roots.push(root)
  }
}

for (const entry of await readdir(join(repo, "packages"), { withFileTypes: true })) {
  const root = join(repo, "packages", entry.name)
  if (entry.isDirectory() && (await Bun.file(join(root, "hamur.config.ts")).exists())) roots.push(root)
}

roots.push(join(repo, "apps/web"))

const results = await Promise.all(
  roots.map(async (root) => {
    const proc = Bun.spawn(["bun", cli, "typegen", root], { stdout: "pipe", stderr: "pipe" })
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    return { root, code, output: stdout + stderr }
  }),
)

const failed = results.filter((r) => r.code !== 0)
for (const r of failed) console.error(`hamur typegen failed in ${r.root}\n${r.output}`)
if (failed.length) process.exit(1)
console.log(`hamur typegen: ${results.length} apps`)
