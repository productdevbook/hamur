/** The `on.push.paths` of a workflow file; `undefined` when a push of any path starts it. */
export async function pushPaths(workflow: string): Promise<string[] | undefined> {
  const { on } = Bun.YAML.parse(await Bun.file(workflow).text()) as { on?: { push?: { paths?: string[] } } }
  const paths = on?.push?.paths
  const excluding = paths?.find((glob) => glob.startsWith("!"))
  if (excluding) throw new Error(`${workflow}: a path filter that excludes (${excluding}) is not read`)
  return paths
}

/** Whether a push that changes `changed` would start a workflow whose push filter is `paths`. */
export function startsWorkflow(paths: readonly string[] | undefined, changed: readonly string[]): boolean {
  if (!paths) return changed.length > 0
  return changed.some((path) => paths.some((glob) => new Bun.Glob(glob).match(path)))
}

function changedPaths(from: string, to: string): string[] {
  const diff = Bun.spawnSync(["git", "diff", "--name-only", "--no-renames", "-z", from, to, "--"])
  if (diff.exitCode !== 0) throw new Error(`git diff ${from} ${to} failed: ${diff.stderr.toString().trim()}`)
  return diff.stdout.toString().split("\0").filter(Boolean)
}

if (import.meta.main) {
  const [workflow, from, to] = process.argv.slice(2)
  if (!workflow || !from || !to) {
    console.error("usage: bun scripts/workflow-paths.ts <workflow file> <from commit> <to commit>")
    process.exit(1)
  }
  const changed = changedPaths(from, to)
  const starts = startsWorkflow(await pushPaths(workflow), changed)
  const verdict = starts ? "start" : "do not start"
  console.error(`${changed.length} paths changed between ${from} and ${to}; they ${verdict} ${workflow}`)
  console.log(starts)
}
