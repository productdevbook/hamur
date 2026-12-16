/**
 * Writes the docs history of every component to `scripts/ui/reports/docs/history.json` (not committed;
 * the docs build runs this first).
 *
 *   bun scripts/ui/docs/history.ts
 *
 * - The past from before the import is `history-imported.json`, frozen: the points (milestones and
 *   the latest baseline of that repository), the sizes and each component's earlier contributors,
 *   commits and changes. Its commits are not in this repository's git history.
 * - Hamur's own history is read from git: the commits of `packages/ui-<package>/src`, added on top.
 *   A component's `commits` is the frozen count plus the commits here, `contributors` are merged by
 *   name, `updated` is the newest date and `changes` the last eight, newest first.
 * - Without a `.git` directory the file is the frozen data alone. A shallow clone writes what it has
 *   and warns: the docs deploy checks out the full history.
 * - Merge commits and `[bot]` authors are left out, and so is the import commit for a component the
 *   frozen file already covers; for any other it is the first commit.
 */
import { packageDir } from '../lib/layout'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const started = performance.now()
const ROOT = resolve(import.meta.dirname, '../../..')
const OUT = 'scripts/ui/reports/docs/history.json'
const FROZEN = 'scripts/ui/docs/history-imported.json'
const PACKAGES = ['core', 'dom', 'react-next', 'vue', 'svelte', 'angular', 'solid', 'web']
const IMPORT_COMMIT = '234c06122'
const RECENT = 8

/** Git author emails that name a GitHub account the author name does not. */
const LOGINS: Record<string, string> = { 'hi@productdevbook.com': 'productdevbook' }

function git(args: string[]): string | null {
  const result = spawnSync('git', args, { cwd: ROOT, maxBuffer: 1 << 30 })
  return result.status === 0 ? result.stdout.toString() : null
}

interface Change {
  date: string
  commit: string
  scope: string | null
  summary: string
}
interface Entry {
  contributors: { name: string; commits: number }[]
  commits: number
  updated: string | null
  changes: Change[]
  upstreamAuthors: number
  sizes: Record<string, unknown[]>
}

const frozen = JSON.parse(readFileSync(resolve(ROOT, FROZEN), 'utf8')) as {
  frameworks: string[]
  points: unknown[]
  components: Record<string, Entry>
}
const ids: string[] = JSON.parse(
  readFileSync(resolve(ROOT, 'scripts/ui/reports/docs/index.json'), 'utf8'),
).components.map((c: { id: string }) => c.id)
const idSet = new Set(ids)
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/** The component a changed path belongs to, or `null`: `packages/ui-<package>/src/<id>/...` or `<id>.ts`. */
function componentOf(path: string): string | null {
  const match = /^packages\/([^/]+)\/src\/(.+)$/.exec(path)
  if (!match || !PACKAGES.some((p) => packageDir(p) === match[1])) return null
  const rest = match[2]
  const slash = rest.indexOf('/')
  const dot = rest.indexOf('.')
  const id =
    slash === -1 ? kebab(rest.slice(0, dot === -1 ? undefined : dot)) : rest.slice(0, slash)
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

function log(paths: string[]): LogCommit[] {
  const out = git([
    'log',
    '--no-merges',
    '--no-renames',
    '--name-only',
    '--format=%x1e%H%x1f%cs%x1f%cI%x1f%aN%x1f%aE%x1f%s',
    'HEAD',
    '--',
    ...paths,
  ])
  const commits: LogCommit[] = []
  for (const record of (out ?? '').split('\x1e')) {
    if (!record) continue
    const [meta, ...files] = record.split('\n')
    const [hash, date, dateTime, name, email, subject] = meta.split('\x1f')
    const noreply = /^\d+\+(.+)@users\.noreply\.github\.com$/.exec(email)
    const author = noreply?.[1] ?? LOGINS[email] ?? name
    commits.push({ hash, date, dateTime, author, subject, files: files.filter(Boolean) })
  }
  return commits
}

/** `feat(vue): Port X (#1)` and `[vue] Port X` both read as scope `vue`; a type alone is the scope. */
function parseSubject(subject: string): { scope: string | null; summary: string } {
  const bracket = /^((?:\[[^\]]+\])+)\s*(.*)$/.exec(subject)
  if (bracket) {
    const scopes = [...bracket[1].matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])
    return { scope: scopes.join(', '), summary: bracket[2] }
  }
  const conventional = /^(\w+)(?:\(([^)]+)\))?!?:\s*(.*)$/.exec(subject)
  if (conventional) return { scope: conventional[2] ?? conventional[1], summary: conventional[3] }
  return { scope: null, summary: subject }
}

const isBot = (name: string) => name.endsWith('[bot]')
const inGit = git(['rev-parse', '--git-dir']) !== null
if (inGit && git(['rev-parse', '--is-shallow-repository'])?.trim() === 'true') {
  console.warn(
    'docs history: this clone is shallow, so the commits before its first one are missing',
  )
}

const own = new Map<string, LogCommit[]>(ids.map((id) => [id, []]))
const upstream = new Map<string, Set<string>>(ids.map((id) => [id, new Set()]))
if (inGit) {
  for (const commit of log(PACKAGES.map((p) => `packages/${packageDir(p)}/src`))) {
    if (isBot(commit.author)) continue
    const imported = commit.hash.startsWith(IMPORT_COMMIT)
    const touched = new Set(
      commit.files
        .map(componentOf)
        .filter((id): id is string => id !== null && !(imported && frozen.components[id])),
    )
    for (const id of touched) own.get(id)!.push(commit)
  }
  for (const commit of log(['tests/ui-upstream/react/src'])) {
    if (isBot(commit.author) || commit.hash.startsWith(IMPORT_COMMIT)) continue
    for (const file of commit.files) {
      const match = /^tests\/ui-upstream\/react\/src\/([^/]+)\//.exec(file)
      if (match && idSet.has(match[1])) upstream.get(match[1])!.add(commit.author)
    }
  }
}

const blankSizes = () =>
  Object.fromEntries(frozen.frameworks.map((fw) => [fw, frozen.points.map(() => null)]))

const components: Record<string, Entry> = {}
let withData = 0
for (const id of ids) {
  const before = frozen.components[id]
  const commits = own.get(id)!
  if (!before && commits.length === 0) continue
  withData++
  const counts = new Map<string, number>(before?.contributors.map((c) => [c.name, c.commits]))
  for (const c of commits) counts.set(c.author, (counts.get(c.author) ?? 0) + 1)
  const contributors = [...counts]
    .toSorted((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([name, count]) => ({ name, commits: count }))
  const changes = [
    ...commits.map((c) => ({
      date: c.date,
      commit: c.hash.slice(0, 9),
      ...parseSubject(c.subject),
    })),
    ...(before?.changes ?? []),
  ].slice(0, RECENT)
  components[id] = {
    contributors,
    commits: (before?.commits ?? 0) + commits.length,
    updated: commits[0]?.dateTime ?? before?.updated ?? null,
    changes,
    upstreamAuthors: Math.max(before?.upstreamAuthors ?? 0, upstream.get(id)!.size),
    sizes: before?.sizes ?? blankSizes(),
  }
}

const data = {
  generatedBy: 'bun scripts/ui/docs/history.ts',
  frameworks: frozen.frameworks,
  points: frozen.points,
  components,
}
const path = resolve(ROOT, OUT)
const text = `${JSON.stringify(data, null, 2)}\n`
if (!existsSync(path) || readFileSync(path, 'utf8') !== text) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}
console.log(
  `docs history: ${OUT} has ${withData} of ${ids.length} components in ${Math.round(performance.now() - started)}ms`,
)
