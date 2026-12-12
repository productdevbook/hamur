import { existsSync } from "node:fs"
import { basename, dirname, join } from "node:path"
import { selectChecks, type Job } from "./select-checks.ts"
import { isSlowTest } from "./lib/slow-tests.ts"
import { testFiles } from "./shard-tests.ts"

const ROOT = join(import.meta.dir, "..")
const TEST_FILE = /[._](?:test|spec)\.[cm]?[jt]sx?$/
/** The jobs of check.yml that `selectChecks` can choose; `preview` belongs to another workflow. */
const JOBS = [
  "static",
  "check",
  "packed",
  "workerd",
  "wrangler-dev",
  "conformance",
  "browser",
  "webkit",
  "check-macos",
  "metrics",
]
/** Setup of a runner, and the tests, which this script runs by itself. */
const NOT_A_CHECK = /^bun (?:install\b|run typegen$)|\btest\b/

interface Workflow {
  jobs: Record<string, { steps?: { run?: string }[] }>
}

export interface LocalChecks {
  /** The commands of the chosen jobs that need nothing but this checkout, in the order of the workflow. */
  commands: string[]
  /** The chosen jobs with no such command: CI runs them. */
  left: string[]
  tests: string[]
  skipped: string[]
}

/** The tests that sit beside the changed files: a changed test itself, and the tests named after a changed source file. */
function besideChanged(changed: readonly string[], all: readonly string[]): string[] {
  const stems = changed.map((file) => ({
    dir: dirname(file),
    stem: basename(file)
      .replace(TEST_FILE, "")
      .replace(/\.[cm]?[jt]sx?$/, ""),
  }))
  return all.filter(
    (test) =>
      changed.includes(test) ||
      stems.some(({ dir, stem }) => dirname(test) === dir && basename(test).startsWith(`${stem}.`)),
  )
}

/**
 * What `check:changed` runs for `changed`: the commands of the jobs `selectChecks` would choose and the unit tests beside
 * the changed files and those it selects, without the `.slow.` ones. `all` is every test file of the repository.
 */
export function localChecks(changed: readonly string[], workflow: Workflow, all: readonly string[]): LocalChecks {
  const { skip, tests } = selectChecks(changed)
  const chosen = JOBS.filter((job) => !skip.includes(job as Job))
  const commands: string[] = []
  const left: string[] = []
  for (const job of chosen) {
    if (!workflow.jobs[job]) continue
    const runs = (workflow.jobs[job]?.steps ?? [])
      .map((step) => step.run?.trim())
      .filter((run): run is string => !!run && run.startsWith("bun ") && !/[\n$]/.test(run) && !NOT_A_CHECK.test(run))
    if (runs.length) commands.push(...runs)
    else if (job !== "check") left.push(job)
  }
  const wanted = new Set([
    ...besideChanged(changed, all),
    ...all.filter((file) => tests.some((filter) => file.includes(filter))),
  ])
  const picked = [...wanted].sort()
  return {
    commands: [...new Set(commands)],
    left,
    tests: picked.filter((file) => !isSlowTest(file)),
    skipped: picked.filter(isSlowTest),
  }
}

function git(...args: string[]): string {
  const run = Bun.spawnSync(["git", ...args], { cwd: ROOT })
  if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${run.stderr.toString().trim()}`)
  return run.stdout.toString()
}

/** The files changed since the branch left origin/main, in the working tree and not yet tracked. */
export function changedFiles(): string[] {
  const base = git("merge-base", "origin/main", "HEAD").trim()
  const tracked = git("diff", "--name-only", "--no-renames", "-z", base, "--")
  const untracked = git("ls-files", "--others", "--exclude-standard", "-z")
  return [...new Set([...tracked.split("\0"), ...untracked.split("\0")].filter(Boolean))].sort()
}

async function run(cmd: string[]): Promise<boolean> {
  console.log(`\n$ ${cmd.join(" ")}`)
  const proc = Bun.spawn(cmd, { cwd: ROOT, stdout: "inherit", stderr: "inherit", stdin: "inherit" })
  return (await proc.exited) === 0
}

if (import.meta.main) {
  const changed = changedFiles()
  const workflow = Bun.YAML.parse(await Bun.file(join(ROOT, ".github/workflows/check.yml")).text()) as Workflow
  const all = [
    ...new Set([
      ...(await testFiles(ROOT)),
      ...changed.filter((file) => TEST_FILE.test(file) && existsSync(join(ROOT, file))),
    ]),
  ]
  const plan = localChecks(changed, workflow, all)
  console.log(`${changed.length} changed files`)
  const failed: string[] = []
  for (const command of plan.commands) if (!(await run(["sh", "-c", command]))) failed.push(command)
  if (plan.tests.length) {
    if (!(await run(["bun", "run", "test", ...plan.tests]))) failed.push("bun run test")
  } else console.log("\nno unit test beside the changed files")
  if (plan.left.length) console.log(`\nleft to CI, they need their own runner: ${plan.left.join(", ")}`)
  const count = plan.skipped.length
  if (failed.length) console.error(`\nfailed: ${failed.join(", ")}`)
  console.log(`skipped ${count} slow test file${count === 1 ? "" : "s"}; CI runs them`)
  process.exit(failed.length ? 1 : 0)
}
