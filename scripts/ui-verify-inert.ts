import { pushPaths, startsWorkflow } from "./workflow-paths.ts"

type Json = Record<string, unknown>

const matches = (paths: readonly string[], file: string) => paths.some((glob) => new Bun.Glob(glob).match(file))
const same = (a: unknown, b: unknown) => Bun.deepEquals(a, b, true)

/** The root package.json with the one field no resolution reads. */
function withoutVersion(source: string): Json {
  const { version: _version, ...rest } = JSON.parse(source) as Json
  return rest
}

/** The lockfile without the entries of the workspaces the filter does not name: what a UI package can resolve is what remains. */
function resolvable(source: string, paths: readonly string[]): Json {
  const lock = Bun.JSONC.parse(source) as { workspaces: Record<string, unknown> } & Json
  const workspaces = Object.fromEntries(
    Object.entries(lock.workspaces).filter(([dir]) => dir === "" || matches(paths, `${dir}/package.json`)),
  )
  return { ...lock, workspaces }
}

/**
 * Whether the files changed between `from` and `to` that the filter names are only the root `package.json` and
 * `bun.lock`, and neither changes what a UI package resolves: the root manifest differs in `version` only, and the
 * lockfile differs only in the entries of workspaces outside the filter.
 */
export function onlyInertChanges(
  paths: readonly string[],
  changed: readonly string[],
  read: (file: string, side: "from" | "to") => string | undefined,
): boolean {
  const matching = changed.filter((file) => startsWorkflow(paths, [file]))
  if (!matching.length || matching.some((file) => file !== "package.json" && file !== "bun.lock")) return false
  try {
    if (matching.includes("package.json")) {
      const [before, after] = [read("package.json", "from"), read("package.json", "to")]
      if (before === undefined || after === undefined || !same(withoutVersion(before), withoutVersion(after)))
        return false
    }
    if (matching.includes("bun.lock")) {
      const [before, after] = [read("bun.lock", "from"), read("bun.lock", "to")]
      if (before === undefined || after === undefined || !same(resolvable(before, paths), resolvable(after, paths)))
        return false
    }
  } catch {
    return false
  }
  return true
}

function gitShow(commit: string, file: string): string | undefined {
  const shown = Bun.spawnSync(["git", "show", `${commit}:${file}`])
  return shown.exitCode === 0 ? shown.stdout.toString() : undefined
}

if (import.meta.main) {
  const [workflow, from, to] = process.argv.slice(2)
  if (!workflow || !from || !to) {
    console.error("usage: bun scripts/ui-verify-inert.ts <workflow file> <from commit> <to commit>")
    process.exit(1)
  }
  const diff = Bun.spawnSync(["git", "diff", "--name-only", "--no-renames", "-z", from, to, "--"])
  if (diff.exitCode !== 0) throw new Error(`git diff ${from} ${to} failed: ${diff.stderr.toString().trim()}`)
  const changed = diff.stdout.toString().split("\0").filter(Boolean)
  const paths = await pushPaths(workflow)
  const inert =
    paths !== undefined && onlyInertChanges(paths, changed, (file, side) => gitShow(side === "from" ? from : to, file))
  console.error(
    `${changed.length} paths changed between ${from} and ${to}; the changes to ${workflow}'s paths ${inert ? "are inert" : "are not all inert"}`,
  )
  console.log(inert)
}
