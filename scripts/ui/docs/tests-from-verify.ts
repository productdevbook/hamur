/**
 * Writes `scripts/ui/reports/tests-by-component.json` from the logs of the latest `ui verify` run on main that tested
 * everything, so no test suite runs here and no artifact is read.
 *
 *   GH_TOKEN=... GITHUB_REPOSITORY=owner/name bun scripts/ui/docs/tests-from-verify.ts
 *
 * `test-all.ts` prints one `BY_COMPONENT <suite> <json>` line per suite it ran in GitHub Actions: the
 * component's `[passed, failed, skipped]`. The run is the newest successful one whose `verify (N)` jobs
 * all succeeded (a push the gate skipped has none) and that holds such lines. A suite the run did not
 * print keeps its row of the file.
 *
 * It also writes `scripts/ui/reports/test-run.json` (`test-run.ts`), the run the site shows: the newest
 * of them whose every job passed at its first attempt, so the times are those of one run.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { suitesIn, testRunOf, type ApiJob, type Workflow } from './test-run'

const ROOT = resolve(import.meta.dirname, '../../..')
const FILE = resolve(ROOT, 'scripts/ui/reports/tests-by-component.json')
const INDEX = resolve(ROOT, 'scripts/ui/reports/docs/index.json')
const RUN_FILE = resolve(ROOT, 'scripts/ui/reports/test-run.json')
const WORKFLOW = 'ui-verify.yml'
const RUNS = 40

export interface Counts {
  passed: number
  failed: number
  skipped: number
}
export type ByComponent = Record<string, Record<string, Counts>>

/** The `BY_COMPONENT` lines of a job log, by suite. */
export function parseLog(log: string): Map<string, Record<string, [number, number, number]>> {
  const suites = new Map<string, Record<string, [number, number, number]>>()
  for (const line of log.split('\n')) {
    const match = /BY_COMPONENT (\S+) (\{.*\})\s*$/.exec(line)
    if (match) suites.set(match[1], JSON.parse(match[2]))
  }
  return suites
}

/** `previous` with each suite of `seen` replaced, over `ids` and `_other`, keys sorted as `test-all.ts` writes them. */
export function merge(
  previous: ByComponent,
  seen: Map<string, Record<string, [number, number, number]>>,
  ids: string[],
): ByComponent {
  const out: ByComponent = {}
  for (const id of [...ids, '_other']) {
    const row: Record<string, Counts> = {}
    for (const [suite, counts] of Object.entries(previous[id] ?? {}))
      if (!seen.has(suite)) row[suite] = counts
    for (const [suite, byId] of seen) {
      const c = byId[id]
      if (c) row[suite] = { passed: c[0], failed: c[1], skipped: c[2] }
    }
    out[id] = Object.fromEntries(Object.entries(row).toSorted(([a], [b]) => a.localeCompare(b)))
  }
  return out
}

function writeByComponent(seen: ReturnType<typeof parseLog>) {
  const ids: string[] = JSON.parse(readFileSync(INDEX, 'utf8')).components.map(
    (c: { id: string }) => c.id,
  )
  const previous: ByComponent = existsSync(FILE)
    ? JSON.parse(readFileSync(FILE, 'utf8')).components
    : {}
  const components = merge(previous, seen, ids)
  writeFileSync(
    FILE,
    `${JSON.stringify({ generatedBy: 'bun scripts/ui/test-all.ts', components }, null, 2)}\n`,
  )
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN
  if (!repo || !token) throw new Error('GITHUB_REPOSITORY and GH_TOKEN are required')
  const api = async (path: string, text = false) => {
    const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
    })
    if (!response.ok) throw new Error(`GET ${path}: ${response.status} ${await response.text()}`)
    return text ? response.text() : response.json()
  }

  const runs = (
    await api(`actions/workflows/${WORKFLOW}/runs?branch=main&status=success&per_page=${RUNS}`)
  ).workflow_runs as {
    id: number
    head_sha: string
    event: string
    created_at: string
    run_attempt: number
  }[]
  let counted = false
  for (const run of runs) {
    const jobs = (await api(`actions/runs/${run.id}/jobs?per_page=100`)).jobs as ApiJob[]
    const verify = jobs.filter((job) => job.name.startsWith('verify ('))
    if (verify.length === 0 || verify.some((job) => job.conclusion !== 'success')) continue
    const whole =
      run.run_attempt === 1 &&
      jobs.every((job) => job.conclusion === 'success' || job.conclusion === 'skipped')
    if (counted && !whole) continue
    const logs: string[] = []
    for (const job of verify) logs.push(await api(`actions/jobs/${job.id}/logs`, true))
    const seen = new Map(logs.flatMap((log) => [...parseLog(log)]))
    if (seen.size === 0) continue
    if (!counted) {
      writeByComponent(seen)
      counted = true
      console.log(
        `tests by component: ${seen.size} suites from ui verify run ${run.id} (${run.event}, ${run.head_sha.slice(0, 9)}, ${run.created_at})`,
      )
    }
    if (!whole || !logs.some((log) => suitesIn(log).length)) continue
    const file = await api(`contents/.github/workflows/${WORKFLOW}?ref=${run.head_sha}`)
    const workflow = Bun.YAML.parse(
      Buffer.from(file.content, 'base64').toString('utf8'),
    ) as Workflow
    const shown = testRunOf(run, jobs, logs, workflow)
    writeFileSync(RUN_FILE, `${JSON.stringify(shown, null, 2)}\n`)
    console.log(
      `test run: ${shown.jobs.length} jobs of ui verify run ${run.id} (${run.created_at})`,
    )
    return
  }
  throw new Error(
    `No successful ${WORKFLOW} run on main in the last ${RUNS} ${counted ? 'passed every job at its first attempt' : 'ran its verify jobs and printed BY_COMPONENT lines'}. ` +
      'A push the gate skipped runs none; the nightly run (03:00 UTC) or a manual dispatch of ui verify does.',
  )
}

if (import.meta.main) await main()
