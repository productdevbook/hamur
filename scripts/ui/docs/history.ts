/**
 * Writes the docs history of every component from git.
 *
 *   bun scripts/ui/docs/history.ts            writes scripts/ui/reports/docs/history.json
 *   bun scripts/ui/docs/history.ts --check    writes nothing, exits 1 when the file is stale
 *
 * - Points: each entry of `milestones.json`, then `latest`, the newest commit of HEAD that changed
 *   one of the three report files below. At each point the files are read with
 *   `git show <commit>:scripts/ui/reports/<file>`, so only committed data counts (an unsaved baseline in the
 *   working tree does not).
 * - Tests per framework from `scripts/ui/reports/tests-baseline.json`, summed over the suites `SUITES` maps to
 *   the framework (see `frameworkOf`). A framework with no suite at a point is `null`, not 0.
 * - Size per component and framework: `bundle` from `scripts/ui/reports/size-baseline.json`, `own`, `shared`
 *   and `total` from `scripts/ui/reports/perf.json` (`sizes.components[fw].components[id]`), each `null` when
 *   the file or the entry does not exist at that commit. Upstream's column is not read (07).
 * - Per component: the git authors (names only, from `%aN`; co-author trailers are not read) of
 *   `packages/{core,dom,react-next,vue,svelte,angular,solid}/src/<id>` (a directory, or a file whose
 *   name before the first dot is `<id>` or its camelCase), the commit count, the last eight commits,
 *   and the number of authors of `tests/ui-upstream/react/src/<id>`. Merge commits and `[bot]` authors are
 *   left out.
 */
import { packageDir } from '../lib/layout'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const started = performance.now()
const ROOT = resolve(import.meta.dirname, '../../..')
const OUT = 'scripts/ui/reports/docs/history.json'
const check = process.argv.includes('--check')

const FRAMEWORKS = ['react', 'vue', 'svelte', 'angular', 'solid'] as const
type Framework = (typeof FRAMEWORKS)[number]
const NEXT_PACKAGES = ['core', 'dom', 'react-next', 'vue', 'svelte', 'angular', 'solid']
const REPORTS = ['scripts/ui/reports/tests-baseline.json', 'scripts/ui/reports/size-baseline.json', 'scripts/ui/reports/perf.json']
const RECENT = 8

/**
 * Where a suite of `tests-baseline.json` counts, by its project (the name before `/`). `<package>/build`
 * rows are build checks (one "test" each), not tests, and count nowhere. `core` and `dom` are shared
 * by every framework and count under `shared`. A project not listed fails the run, so a new suite is
 * placed on purpose.
 */
const SUITES: Record<string, Framework | 'shared'> = {
  'react-next-upstream': 'react',
  'react-next': 'react',
  vue: 'vue',
  'neutral-vue': 'vue',
  svelte: 'svelte',
  'neutral-svelte': 'svelte',
  angular: 'angular',
  'neutral-angular': 'angular',
  solid: 'solid',
  'neutral-solid': 'solid',
  core: 'shared',
  dom: 'shared',
}

/** Framework keys of `size-baseline.json` and `perf.json`; `upstream-react` is not read. */
const SIZE_KEYS: Record<Framework, string> = {
  react: 'next-react',
  vue: 'vue',
  svelte: 'svelte',
  angular: 'angular',
  solid: 'solid',
}

function git(args: string[]): string {
  const result = spawnSync('git', args, { cwd: ROOT, maxBuffer: 1 << 30 })
  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr.toString().trim()}`)
  }
  return result.stdout.toString()
}

/** The file at a commit, parsed, or `null` when it does not exist there. */
function readAt(commit: string, path: string): any {
  const result = spawnSync('git', ['show', `${commit}:${path}`], { cwd: ROOT, maxBuffer: 1 << 30 })
  if (result.status !== 0) return null
  try {
    return JSON.parse(result.stdout.toString())
  } catch {
    throw new Error(`${path} at ${commit.slice(0, 9)} is not valid JSON; pick another commit`)
  }
}

// Points.

interface MilestoneEntry {
  id: string
  label: string
  commit: string
  note?: string
}

const milestones: MilestoneEntry[] = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'milestones.json'), 'utf8'),
).points
const latestCommit = git(['log', '-1', '--format=%H', 'HEAD', '--', ...REPORTS]).trim()
const entries: Array<MilestoneEntry & { kind: string }> = [
  ...milestones.map((m, i) => ({ ...m, kind: i === 0 ? 'first' : 'milestone' })),
  { id: 'latest', label: 'Latest', commit: latestCommit, kind: 'latest' },
]

interface Count {
  passed: number
  failed: number
  skipped: number
}
type Size = { min: number; gzip: number } | null
interface ComponentSize {
  bundle: Size
  own: Size
  shared: Size
  total: Size
}

const pick = (s: any): Size => (s ? { min: s.min, gzip: s.gzip } : null)

function frameworkOf(suite: string): Framework | 'shared' | null {
  const [project, env] = suite.split('/')
  if (env === 'build' || env === 'check') return null
  const target = SUITES[project]
  if (!target) {
    throw new Error(`tests-baseline.json: suite \`${suite}\` has no framework; add it to SUITES`)
  }
  return target
}

const ids: string[] = JSON.parse(
  readFileSync(resolve(ROOT, 'scripts/ui/reports/docs/index.json'), 'utf8'),
).components.map((c: { id: string }) => c.id)
const sizes: Record<string, Record<Framework, Array<ComponentSize | null>>> = {}
for (const id of ids) {
  sizes[id] = Object.fromEntries(FRAMEWORKS.map((fw) => [fw, []])) as any
}

const points = entries.map((entry) => {
  const commit = git(['rev-parse', '--verify', `${entry.commit}^{commit}`]).trim()
  const date = git(['show', '-s', '--format=%cI', commit]).trim()
  const baseline = readAt(commit, 'scripts/ui/reports/tests-baseline.json')
  if (!baseline) throw new Error(`${entry.id}: no scripts/ui/reports/tests-baseline.json at ${commit}`)
  const tests = Object.fromEntries([...FRAMEWORKS, 'shared'].map((key) => [key, null])) as Record<
    Framework | 'shared',
    Count | null
  >
  let failed = 0
  for (const suite of Object.keys(baseline).toSorted()) {
    const row: Count = baseline[suite]
    failed += row.failed
    const target = frameworkOf(suite)
    if (!target) continue
    const sum = (tests[target] ??= { passed: 0, failed: 0, skipped: 0 })
    sum.passed += row.passed
    sum.failed += row.failed
    sum.skipped += row.skipped
  }

  const sizeBaseline = readAt(commit, 'scripts/ui/reports/size-baseline.json')
  const perf = readAt(commit, 'scripts/ui/reports/perf.json')
  for (const id of ids) {
    for (const fw of FRAMEWORKS) {
      const bundle = sizeBaseline?.[SIZE_KEYS[fw]]?.[id] ?? null
      const measured = perf?.sizes?.components?.[SIZE_KEYS[fw]]?.components?.[id] ?? null
      sizes[id][fw].push(
        bundle || measured
          ? {
              bundle: pick(bundle),
              own: pick(measured?.own),
              shared: pick(measured?.shared),
              total: pick(measured?.total),
            }
          : null,
      )
    }
  }

  return {
    id: entry.id,
    label: entry.label,
    kind: entry.kind,
    commit: commit.slice(0, 9),
    date,
    ...(entry.note ? { note: entry.note } : {}),
    tests,
    failed,
    sizeBaseline: sizeBaseline !== null,
    perfDate: perf?.date ?? null,
  }
})

// Contributors and changes.

const idSet = new Set(ids)
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/** The component a changed path belongs to, or `null`. */
function componentOf(path: string, packages: string[]): string | null {
  const match = /^packages\/([^/]+)\/src\/(.+)$/.exec(path)
  if (!match || !packages.includes(match[1])) return null
  const rest = match[2]
  const slash = rest.indexOf('/')
  const id =
    slash === -1
      ? kebab(rest.slice(0, rest.indexOf('.') === -1 ? undefined : rest.indexOf('.')))
      : rest.slice(0, slash)
  return idSet.has(id) ? id : null
}

interface LogCommit {
  hash: string
  date: string
  dateTime: string
  author: string
  subject: string
  files: string[]
}

/** `git log` of the paths: one record per non-merge commit, newest first, with its files. */
function log(paths: string[]): LogCommit[] {
  const out = git([
    'log',
    '--no-merges',
    '--no-renames',
    '--name-only',
    '--format=%x1e%H%x1f%cs%x1f%cI%x1f%aN%x1f%s',
    'HEAD',
    '--',
    ...paths,
  ])
  const commits: LogCommit[] = []
  for (const record of out.split('\x1e')) {
    if (!record) continue
    const [meta, ...files] = record.split('\n')
    const [hash, date, dateTime, author, subject] = meta.split('\x1f')
    commits.push({ hash, date, dateTime, author, subject, files: files.filter(Boolean) })
  }
  return commits
}

const isBot = (name: string) => name.endsWith('[bot]')

const ownLog = log(NEXT_PACKAGES.map((p) => `packages/${packageDir(p)}/src`))
const byComponent = new Map<string, LogCommit[]>(ids.map((id) => [id, []]))
for (const commit of ownLog) {
  if (isBot(commit.author)) continue
  const touched = new Set<string>()
  for (const file of commit.files) {
    const id = componentOf(file, NEXT_PACKAGES)
    if (id) touched.add(id)
  }
  for (const id of touched) byComponent.get(id)!.push(commit)
}

const upstreamAuthors = new Map<string, Set<string>>(ids.map((id) => [id, new Set()]))
for (const commit of log(['tests/ui-upstream/react/src'])) {
  if (isBot(commit.author)) continue
  for (const file of commit.files) {
    const id = componentOf(file, ['react'])
    if (id) upstreamAuthors.get(id)!.add(commit.author)
  }
}

function parseSubject(subject: string) {
  const match = /^((?:\[[^\]]+\])+)\s*(.*)$/.exec(subject)
  if (!match) return { scope: null, summary: subject }
  const scopes = [...match[1].matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])
  return { scope: scopes.join(', '), summary: match[2] }
}

const components: Record<string, unknown> = {}
for (const id of ids) {
  const commits = byComponent.get(id)!
  const counts = new Map<string, number>()
  for (const c of commits) counts.set(c.author, (counts.get(c.author) ?? 0) + 1)
  const contributors = [...counts]
    .toSorted((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([name, count]) => ({ name, commits: count }))
  components[id] = {
    contributors,
    commits: commits.length,
    updated: commits[0]?.dateTime ?? null,
    changes: commits.slice(0, RECENT).map((c) => ({
      date: c.date,
      commit: c.hash.slice(0, 9),
      ...parseSubject(c.subject),
    })),
    upstreamAuthors: upstreamAuthors.get(id)!.size,
    sizes: sizes[id],
  }
}

// Write or check.

const data = {
  generatedBy: 'bun scripts/ui/docs/history.ts',
  frameworks: FRAMEWORKS,
  points,
  components,
}
const text = `${JSON.stringify(data, null, 2)}\n`
const path = resolve(ROOT, OUT)
const current = existsSync(path) ? readFileSync(path, 'utf8') : null
const stale = current !== text
const ms = Math.round(performance.now() - started)

const table = points
  .map((p) => {
    const passed = FRAMEWORKS.map((fw) => p.tests[fw]?.passed ?? '-').join(',')
    return `  ${p.id.padEnd(13)} ${p.commit}  passed [${passed}]  failed ${p.failed}`
  })
  .join('\n')

if (check) {
  if (stale) console.log(`${OUT} is stale: run bun scripts/ui/docs/history.ts`)
  console.log(`docs history --check: ${stale ? 'failed' : 'ok'} in ${ms}ms`)
  process.exit(stale ? 1 : 0)
}
if (stale) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}
console.log(table)
console.log(
  `docs history: ${stale ? 'wrote' : 'unchanged'} ${OUT} (${points.length} points, ${ids.length} components) in ${ms}ms`,
)
