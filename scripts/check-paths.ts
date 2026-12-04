import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

const WORKFLOWS = ".github/workflows"

export interface Violation {
  file: string
  detail: string
}

function filters(workflow: unknown): string[] {
  const events = (workflow as { on?: unknown } | undefined)?.on
  if (typeof events !== "object" || events === null) return []
  const found: string[] = []
  for (const event of Object.values(events)) {
    if (typeof event !== "object" || event === null) continue
    for (const key of ["paths", "paths-ignore"] as const) {
      const list = (event as Record<string, unknown>)[key]
      if (Array.isArray(list)) for (const entry of list) if (typeof entry === "string") found.push(entry)
    }
  }
  return found
}

/** Every `paths` and `paths-ignore` entry of every workflow, negated or not, matches a file in `files`. */
export function checkPaths(
  root: string,
  files: readonly string[],
): { count: number; workflows: number; violations: Violation[] } {
  const dir = join(root, WORKFLOWS)
  let names: string[]
  try {
    names = readdirSync(dir)
      .filter((name) => /\.ya?ml$/.test(name))
      .sort()
  } catch {
    return { count: 0, workflows: 0, violations: [{ file: WORKFLOWS, detail: `${WORKFLOWS} does not exist` }] }
  }
  if (names.length === 0)
    return { count: 0, workflows: 0, violations: [{ file: WORKFLOWS, detail: `no files under ${WORKFLOWS}` }] }
  const violations: Violation[] = []
  let count = 0
  for (const name of names) {
    const file = `${WORKFLOWS}/${name}`
    for (const entry of filters(Bun.YAML.parse(readFileSync(join(dir, name), "utf8")))) {
      count++
      const glob = new Bun.Glob(entry.startsWith("!") ? entry.slice(1) : entry)
      if (!files.some((path) => glob.match(path)))
        violations.push({ file, detail: `paths entry "${entry}" matches no tracked file` })
    }
  }
  return { count, workflows: names.length, violations }
}

if (import.meta.main) {
  const root = process.cwd()
  const listed = Bun.spawnSync(["git", "ls-files"], { cwd: root })
  if (listed.exitCode !== 0) {
    console.error(`check:paths: git ls-files failed: ${listed.stderr.toString().trim()}`)
    process.exit(1)
  }
  const { count, workflows, violations } = checkPaths(root, listed.stdout.toString().split("\n").filter(Boolean))
  for (const v of violations) console.error(`check:paths: ${v.file}: ${v.detail}`)
  if (violations.length > 0) process.exit(1)
  console.log(`check:paths: ${count} filters in ${workflows} workflows match`)
}
