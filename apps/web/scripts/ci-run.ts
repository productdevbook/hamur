import { join } from "node:path"
import type { CiJob, CiRun } from "../lib/ci.ts"

const OUT = join(import.meta.dir, "../data/ci-run.json")
const REPO = process.env.GITHUB_REPOSITORY ?? "productdevbook/hamur"
const RUNS = 40

/** What each job of the `check` workflow is called on its key. */
const LABELS: Record<string, string> = {
  gate: "Gate",
  static: "Static",
  packed: "Packed",
  workerd: "workerd",
  "wrangler-dev": "Wrangler",
  webkit: "WebKit",
  metrics: "Metrics",
  "metrics-comment": "Note",
  tested: "Done",
  "check-node-latest": "Node",
  "check-windows": "Windows",
}
const PARTS: Record<string, string> = { check: "Check", "check-macos": "macOS", browser: "Browser" }
const PRESETS: Record<string, string> = { "aws-lambda": "Lambda" }

export function labelOf(job: string): string {
  if (LABELS[job]) return LABELS[job]
  const [, name = "", of = ""] = /^([\w-]+) \((.+)\)$/.exec(job) ?? []
  if (PARTS[name]) return `${PARTS[name]} ${of}`
  if (name === "conformance")
    return of
      .split(" ")
      .map((preset) => PRESETS[preset] ?? preset.replace(/^./, (first) => first.toUpperCase()))
      .join(", ")
  throw new Error(`The job "${job}" has no name on its key: add it to ${import.meta.path}`)
}

/** The tests that the `bun test` runs of a job's log passed and failed. */
export function testsIn(log: string): { passed: number; failed: number } {
  let passed = 0
  let failed = 0
  for (const [, pass, fail] of log.matchAll(
    /^\S+Z\s+(\d+) pass\r?\n(?:\S+Z\s+\d+ (?:skip|todo)\r?\n)*\S+Z\s+(\d+) fail\r?$/gm,
  )) {
    passed += Number(pass)
    failed += Number(fail)
  }
  return { passed, failed }
}

export interface ApiJob {
  id: number
  name: string
  conclusion: string | null
  started_at: string
  completed_at: string
}

export function ciRunOf(run: { id: number; created_at: string }, jobs: ApiJob[], logs: Map<number, string>): CiRun {
  const second = (iso: string) => Date.parse(iso) / 1000
  const first = Math.min(...jobs.map((job) => second(job.started_at)))
  let failed = 0
  const list = jobs.map((job): CiJob => {
    const tests = testsIn(logs.get(job.id) ?? "")
    failed += tests.failed
    return {
      name: job.name,
      label: labelOf(job.name),
      start: second(job.started_at) - first,
      seconds: second(job.completed_at) - second(job.started_at),
      passed: tests.passed,
    }
  })
  return {
    id: run.id,
    date: run.created_at.slice(0, 10),
    seconds: Math.max(...list.map((job) => job.start + job.seconds)),
    failed,
    jobs: list.toSorted((a, b) => a.start - b.start || b.seconds - a.seconds),
  }
}

async function main(): Promise<void> {
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN
  const get = async (path: string): Promise<Response> => {
    const response = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
      headers: { accept: "application/vnd.github+json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    })
    if (!response.ok) throw new Error(`GET ${path}: ${response.status} ${await response.text()}`)
    return response
  }
  const { workflow_runs: runs } = (await (
    await get(`actions/workflows/check.yml/runs?branch=main&event=push&status=success&per_page=${RUNS}`)
  ).json()) as { workflow_runs: { id: number; created_at: string; run_attempt: number }[] }
  for (const run of runs) {
    // The times of a run that was started again are those of two runs.
    if (run.run_attempt !== 1) continue
    const { jobs } = (await (await get(`actions/runs/${run.id}/jobs?per_page=100`)).json()) as { jobs: ApiJob[] }
    const ran = jobs.filter((job) => job.conclusion !== "skipped")
    // A push that changed little skips jobs, and its run says less.
    if (
      !["check", "check-macos", "browser", "conformance"].every((name) =>
        ran.some((job) => job.name.startsWith(`${name} (`)),
      )
    )
      continue
    const logs = new Map<number, string>()
    for (const job of ran) logs.set(job.id, await (await get(`actions/jobs/${job.id}/logs`)).text())
    const found = ciRunOf(run, ran, logs)
    await Bun.write(OUT, `${JSON.stringify(found, null, 2)}\n`)
    console.log(`run ${found.id} of ${found.date}: ${found.jobs.length} jobs -> ${OUT}`)
    return
  }
  throw new Error(`None of the last ${runs.length} successful check runs on main ran every test job`)
}

if (import.meta.main) await main()
