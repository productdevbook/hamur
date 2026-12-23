import { statSync } from "node:fs"
import { join } from "node:path"

/** `<script>: <path> does not exist` or `<script>: no files under <path>`; `pattern` narrows which files count. */
export function rootProblem(script: string, root: string, path: string, pattern = "**/*"): string | undefined {
  const full = join(root, path)
  let isDir: boolean
  try {
    isDir = statSync(full).isDirectory()
  } catch {
    return `${script}: ${path} does not exist`
  }
  if (!isDir) return undefined
  for (const _ of new Bun.Glob(pattern).scanSync({ cwd: full, onlyFiles: true })) return undefined
  return `${script}: no files under ${path}`
}

export function rootProblems(
  script: string,
  root: string,
  paths: ReadonlyArray<string | readonly [path: string, pattern: string]>,
): string[] {
  const found: string[] = []
  for (const entry of paths) {
    const [path, pattern] = typeof entry === "string" ? [entry, undefined] : entry
    const problem = rootProblem(script, root, path, pattern)
    if (problem) found.push(problem)
  }
  return found
}

export const TYPEGEN_ROOTS = ["apps/playground", "examples", "packages", "apps/web", "apps/migrate"] as const
export const TYPECHECK_ROOTS = ["apps/web", "apps/playground", "examples"] as const

export function exitOnRootProblems(problems: string[]): void {
  for (const problem of problems) console.error(problem)
  if (problems.length > 0) process.exit(1)
}
