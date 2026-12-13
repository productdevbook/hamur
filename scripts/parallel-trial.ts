import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseArgs } from "node:util"

const ROOT = join(import.meta.dir, "..")
export const DEFAULT_AGENT = 'claude -p "$1" --permission-mode acceptEdits'
const IDENTITY = ["-c", "user.name=parallel-trial", "-c", "user.email=parallel-trial@localhost"]
const USAGE = "usage: bun scripts/parallel-trial.ts [--base <commit>] [--agent <command>] [--dry-run] [--keep]"

export interface Feature {
  id: string
  area: string
  prompt: string
}

/** Five features on one example app and five on the framework, each in a different area; merged in this order. */
export const FEATURES: Feature[] = [
  {
    id: "app-stats",
    area: "examples/todo-db: a server function",
    prompt:
      "In examples/todo-db, add a server function `todoStats` in its own file under server/ that returns { total, done } from one SQL query, and export it from the app's server entry.",
  },
  {
    id: "app-clear-done",
    area: "examples/todo-db: a second server function",
    prompt:
      "In examples/todo-db, add a server function `clearDone` in its own file under server/ that deletes the todos marked done and returns how many it deleted, and export it from the app's server entry.",
  },
  {
    id: "app-about",
    area: "examples/todo-db: a page",
    prompt: "In examples/todo-db, add a page at /about that says in two sentences what the example shows.",
  },
  {
    id: "app-due-date",
    area: "examples/todo-db: a migration",
    prompt:
      "In examples/todo-db, add a migration that adds a nullable `due_on` date column to todos, and show the date next to a todo on the index page when it is set.",
  },
  {
    id: "app-footer",
    area: "examples/todo-db: the layout",
    prompt: "In examples/todo-db, show the number of open todos in a footer of the default layout.",
  },
  {
    id: "config-key",
    area: "framework: a config key",
    prompt:
      "In packages/hamur, add a boolean config key `dev.clearScreen` (default false) that clears the terminal before `hamur dev` prints its first line; declare it with its type, default and validation where the other config keys are declared, and add a unit test.",
  },
  {
    id: "request-step",
    area: "framework: a request step",
    prompt:
      "In packages/hamur, make the step of the request handler that serves static files answer a request whose path contains a NUL byte with 400 instead of looking the file up, and add a unit test.",
  },
  {
    id: "navigator-part",
    area: "framework: a navigator part",
    prompt:
      'In packages/hamur, make the client navigator\'s prefetch skip links that have rel="nofollow", and add a unit test.',
  },
  {
    id: "diagnostic",
    area: "framework: a diagnostic",
    prompt:
      "In packages/hamur, add a warning diagnostic, with a new code in the core's block, when a page file's name contains an uppercase letter, and add a unit test.",
  },
  {
    id: "preset-fact",
    area: "framework: a preset fact",
    prompt:
      "In packages/hamur, make the node preset write the minimum Node version it needs into the package.json of its output, and add a unit test.",
  },
]

const PREAMBLE =
  "You are one of ten agents changing this repository at the same time, each in its own git worktree. Build the feature below, nothing else. Commit it on the current branch with explicit paths; do not push, do not switch branches, and do not run the whole test suite.\n\n"

export function git(cwd: string, ...args: string[]): string {
  const run = Bun.spawnSync(["git", ...IDENTITY, ...args], { cwd, stdin: "ignore" })
  if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${run.stderr.toString().trim()}`)
  return run.stdout.toString()
}

const lines = (text: string): string[] => text.split("\n").filter(Boolean)

export interface Merged {
  branch: string
  files: string[]
  conflicts: string[]
}

/**
 * Merges each branch, in order, into the branch checked out at `dir`, which starts at `base`. A merge that conflicts is
 * aborted and the next one goes on, so each row says how a branch meets the ones merged before it.
 */
export function mergeInOrder(dir: string, base: string, branches: readonly string[]): Merged[] {
  return branches.map((branch) => {
    const files = lines(git(dir, "diff", "--name-only", "--no-renames", `${base}...${branch}`)).sort()
    const run = Bun.spawnSync(["git", ...IDENTITY, "merge", "--no-ff", "--no-edit", branch], {
      cwd: dir,
      stdin: "ignore",
    })
    if (run.exitCode === 0) return { branch, files, conflicts: [] }
    const conflicts = lines(git(dir, "diff", "--name-only", "--diff-filter=U")).sort()
    if (!conflicts.length) throw new Error(`git merge ${branch} failed: ${run.stderr.toString().trim()}`)
    git(dir, "merge", "--abort")
    return { branch, files, conflicts }
  })
}

export function formatSeconds(ms: number): string {
  const seconds = Math.round(ms / 1000)
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`
}

/** A Markdown table, one row per branch in merge order, then the counts and the wall time. */
export function report(merged: readonly Merged[], wallMs: number): string {
  const rows = merged.map(
    ({ branch, files, conflicts }) =>
      `| ${branch} | ${files.length} | ${files.map((f) => `\`${f}\``).join(", ") || "none"} | ${
        conflicts.length ? conflicts.map((f) => `\`${f}\``).join(", ") : "clean"
      } |`,
  )
  const conflicted = merged.filter((row) => row.conflicts.length).length
  return [
    "| Branch | Files | Files touched | Merge |",
    "| ------ | ----- | ------------- | ----- |",
    ...rows,
    "",
    `${conflicted} of ${merged.length} merges conflicted; wall time ${formatSeconds(wallMs)}.`,
  ].join("\n")
}

interface Lane {
  feature: Feature
  branch: string
  dir: string
  log: string
}

async function runAgent(lane: Lane, agent: string): Promise<{ code: number; ms: number }> {
  const started = performance.now()
  const proc = Bun.spawn(["sh", "-c", agent, "parallel-trial", PREAMBLE + lane.feature.prompt], {
    cwd: lane.dir,
    stdin: "ignore",
    stdout: Bun.file(`${lane.log}.out`),
    stderr: Bun.file(`${lane.log}.err`),
  })
  const code = await proc.exited
  if (git(lane.dir, "status", "--porcelain").trim()) {
    git(lane.dir, "add", "--all")
    git(lane.dir, "commit", "--no-verify", "-m", `trial: ${lane.feature.id}`)
  }
  return { code, ms: performance.now() - started }
}

function cleanUp(lanes: readonly Lane[], scratch: { branch: string; dir: string }): void {
  for (const { dir, branch } of [...lanes, scratch]) {
    Bun.spawnSync(["git", "worktree", "remove", "--force", dir], { cwd: ROOT, stdin: "ignore" })
    Bun.spawnSync(["git", "branch", "-D", branch], { cwd: ROOT, stdin: "ignore" })
  }
  Bun.spawnSync(["git", "worktree", "prune"], { cwd: ROOT, stdin: "ignore" })
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      base: { type: "string", default: "HEAD" },
      agent: { type: "string", default: DEFAULT_AGENT },
      "dry-run": { type: "boolean", default: false },
      keep: { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  })
  if (values.help) {
    console.log(USAGE)
    process.exit(0)
  }
  const base = git(ROOT, "rev-parse", "--verify", `${values.base}^{commit}`).trim()
  const run = `${base.slice(0, 9)}-${Date.now().toString(36)}`
  const work = values["dry-run"]
    ? join(tmpdir(), `hamur-trial-${run}`)
    : mkdtempSync(join(tmpdir(), `hamur-trial-${run}-`))
  const logs = join(work, "logs")
  const lanes: Lane[] = FEATURES.map((feature) => ({
    feature,
    branch: `trial/${run}/${feature.id}`,
    dir: join(work, feature.id),
    log: join(logs, feature.id),
  }))
  const scratch = { branch: `trial/${run}/merged`, dir: join(work, "merged") }

  if (values["dry-run"]) {
    console.log(`base ${base}\nagent sh -c '${values.agent}' parallel-trial "<prompt>"\n`)
    for (const lane of lanes) {
      console.log(`${lane.feature.id} (${lane.feature.area})`)
      console.log(`  git worktree add -b ${lane.branch} ${lane.dir} ${base.slice(0, 9)}`)
      console.log(`  bun install, then the agent, in ${lane.dir}`)
      console.log(`  ${lane.feature.prompt}`)
    }
    console.log(
      `\nthen merge in this order into ${scratch.branch} at ${scratch.dir}: ${lanes.map((l) => l.feature.id).join(", ")}`,
    )
    console.log(values.keep ? "worktrees and branches are kept" : "then remove the worktrees and branches")
    process.exit(0)
  }

  mkdirSync(logs, { recursive: true })
  let failed = false
  try {
    for (const lane of lanes) {
      git(ROOT, "worktree", "add", "-b", lane.branch, lane.dir, base)
      const install = Bun.spawnSync(["bun", "install", "--frozen-lockfile"], { cwd: lane.dir, stdin: "ignore" })
      if (install.exitCode !== 0)
        throw new Error(`bun install in ${lane.dir} failed: ${install.stderr.toString().trim()}`)
    }
    console.log(`base ${base}: ${lanes.length} agents started, logs in ${logs}`)
    const started = performance.now()
    const runs = await Promise.all(
      lanes.map((lane) =>
        runAgent(lane, values.agent).then((result) => {
          console.log(`${lane.feature.id}: exit ${result.code} after ${formatSeconds(result.ms)}`)
          return result
        }),
      ),
    )
    const wall = performance.now() - started
    git(ROOT, "worktree", "add", "-b", scratch.branch, scratch.dir, base)
    const merged = mergeInOrder(
      scratch.dir,
      base,
      lanes.map((lane) => lane.branch),
    )
    console.log(`\n${report(merged, wall)}`)
    failed = runs.some((result) => result.code !== 0)
    if (failed) console.error("an agent exited with an error; see its log")
  } finally {
    if (values.keep) console.log(`kept the worktrees in ${work} and the branches trial/${run}/*`)
    else {
      cleanUp(lanes, scratch)
      for (const lane of [...lanes, scratch]) rmSync(lane.dir, { recursive: true, force: true })
      console.log(`removed the worktrees and branches; logs stay in ${logs}`)
    }
  }
  process.exit(failed ? 1 : 0)
}
