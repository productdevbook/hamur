/**
 * One `ui verify` run as the site shows it (`scripts/ui/reports/test-run.json`, written by
 * `tests-from-verify.ts`): the tests its suites passed, and the jobs it had, with what each one did.
 */
import type { TestRun, TestRunJob } from '../../../apps/ui/app/home/test-run'

export interface ApiJob {
  id: number
  name: string
  conclusion: string | null
  started_at: string
  completed_at: string
}

interface MatrixEntry {
  name: string | number
  chromium?: string
  jsdom?: string
  checks?: string
  builds?: string
  scripts?: boolean
}

export interface Workflow {
  jobs: { verify: { strategy: { matrix: { include: MatrixEntry[] } } } }
}

const LIBRARIES: Record<string, string> = {
  react: 'React',
  vue: 'Vue',
  svelte: 'Svelte',
  angular: 'Angular',
  solid: 'Solid',
  web: 'Web',
  html: 'Web',
  core: 'Core',
  dom: 'DOM',
}

/** A check of `test-all.ts`: its name on a cap, and in full. */
const CHECKS: Record<string, [string, string]> = {
  ui: ['Styled', 'the styled layer'],
  'ui-tests': ['Styled', 'the tests of the styled layer'],
  docs: ['Docs', 'the docs data'],
  'logic-budget': ['Budget', 'the logic budget'],
  'gen-parts': ['Parts', 'the generated parts'],
  'docs-site': ['Site', 'the build of this site'],
  'server-bundle': ['Bundle', 'the server bundle'],
  'docs-site-mcp': ['MCP', 'the MCP server of this site'],
}

const JOBS: Record<string, [string, string]> = {
  gate: ['Gate', 'What the change needs tested'],
  nuxt: ['Nuxt', 'The Nuxt module in built apps'],
  'site size': ['Size', 'The size of this site'],
  verified: ['Done', 'Every job passed'],
}

const libraryOf = (suite: string) =>
  suite.replace(/^neutral-/, '').replace(/^react-next(-upstream)?$/, 'react')

const librariesIn = (list = '') => [
  ...new Set(
    list
      .split(/[\s,]+/)
      .filter(Boolean)
      .map((suite) => LIBRARIES[libraryOf(suite)] ?? suite),
  ),
]

const checksIn = (list = '') => list.split(',').filter(Boolean)

const short = (names: string[]) =>
  names.length > 3 ? `${names[0]}, ${names.length - 1} more` : names.join(', ')

/** What a job is called on its cap, and what it did, from the workflow the run used. */
export function describe(name: string, workflow: Workflow): [label: string, does: string] {
  if (JOBS[name]) return JOBS[name]
  const [, job, of] = /^(.+) \((.+)\)$/.exec(name) ?? []
  if (job === 'showcase ssr') {
    const names = librariesIn(of).join(', ')
    return [`SSR ${names}`, `Server rendering and hydration: ${names}`]
  }
  const entry =
    job === 'verify'
      ? workflow.jobs.verify.strategy.matrix.include.find((one) => String(one.name) === of)
      : undefined
  if (!entry) throw new Error(`no name for the job "${name}": add it to ${import.meta.path}`)
  const chromium = librariesIn(entry.chromium)
  const jsdom = librariesIn(entry.jsdom)
  const checks = checksIn(entry.checks)
  const does = [
    chromium.length && `Tests in Chromium: ${chromium.join(', ')}`,
    jsdom.length && `Tests in jsdom: ${jsdom.join(', ')}`,
    entry.builds && `Builds: ${librariesIn(entry.builds).join(', ')}`,
    checks.length && `Checks: ${checks.map((id) => CHECKS[id]?.[1] ?? id).join(', ')}`,
    entry.scripts && 'Lint, format and the scripts',
  ].filter(Boolean)
  const label = entry.scripts
    ? 'Lint'
    : chromium.length
      ? short(chromium)
      : jsdom.length
        ? short(jsdom)
        : checks.map((id) => CHECKS[id]?.[0] ?? id)[0]
  return [label ?? name, does.join('. ')]
}

/** The rows `test-all.ts` prints per suite, `| <suite>/<env> | <passed> | <failed> |`, without its builds and checks. */
export function suitesIn(log: string) {
  return [...log.matchAll(/\| ([\w-]+)\/(chromium|jsdom) \| (\d+) \| (\d+) \|/g)].map(
    ([, suite, env, passed, failed]) => ({
      suite,
      env,
      passed: Number(passed),
      failed: Number(failed),
    }),
  )
}

export function testRunOf(
  run: { id: number; created_at: string },
  jobs: ApiJob[],
  logs: string[],
  workflow: Workflow,
): TestRun {
  const passed = { react: 0, vue: 0, svelte: 0, angular: 0, solid: 0, web: 0, core: 0 }
  let failed = 0
  let chromium = 0
  for (const row of logs.flatMap(suitesIn)) {
    const library = libraryOf(row.suite)
    const id = library === 'dom' ? 'core' : library
    if (!(id in passed)) throw new Error(`no library for the suite "${row.suite}"`)
    passed[id as keyof typeof passed] += row.passed
    failed += row.failed
    if (row.env === 'chromium') chromium += row.passed
  }
  const ran = jobs.filter((job) => job.conclusion !== 'skipped')
  const second = (iso: string) => Date.parse(iso) / 1000
  const first = Math.min(...ran.map((job) => second(job.started_at)))
  const last = Math.max(...ran.map((job) => second(job.completed_at)))
  return {
    id: run.id,
    date: run.created_at.slice(0, 10),
    failed,
    chromium,
    passed,
    seconds: last - first,
    jobs: ran
      .map((job): TestRunJob => {
        const [label, does] = describe(job.name, workflow)
        return {
          name: job.name,
          label,
          does,
          start: second(job.started_at) - first,
          seconds: second(job.completed_at) - second(job.started_at),
          passed: job.conclusion === 'success',
        }
      })
      .toSorted((a, b) => a.start - b.start || b.seconds - a.seconds),
  }
}
