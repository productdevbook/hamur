/**
 * Translated tests the neutral layer already covers (BN-354).
 *
 *   bun scripts/ui/translated-coverage.ts [--reports <dir>] [--framework svelte|vue] [--json] [--titles]
 *
 * Reads the per-process Vitest reports of the last full `bun scripts/ui/test-all.ts`
 * (`node_modules/.cache/test-all/<job>/report.json` of this checkout, or `--reports <dir>`). A
 * job's reports are its own, its shards' (`_1`, `_2`), its quarantine job's (`_quarantine`) and
 * their reruns (`-rerun`), whose results replace the first run's for the files they ran.
 *
 * Each file of `packages/<fw>/test/upstream/*.test.ts` is a translation of one upstream file,
 * `tests/ui-upstream/react/src/<id>/**\/<Name>.test.tsx` (`<Name>.svelte.test.ts` in Svelte), which the
 * `neutral-<fw>` project runs as is: its neutral twin (`<Name>.<part>.test.ts`, some describes of
 * `<Name>.test.tsx`, falls back to that file). A file with no twin by name combines several upstream
 * files under its own describes; it is kept, and its titles are counted apart. A title is the test's describe path and
 * name joined with ` > `, the name `testNamePattern` and the divergence lists match. In an env, a
 * translated file is covered when every title it passed there also passed in its twin there; a
 * twin title that a current `knownDivergences` entry of `packages/<fw>/test/neutral/divergences.ts`
 * matches does not count as passed, since the neutral project no longer runs it. A file is on the
 * retire list when it is covered in jsdom and in Chromium. A file covered in one env only holds
 * titles only it covers in the other: it is slimmed to those titles, not deleted.
 *
 * Prints, per framework and env, the covered files with the file-seconds they cost and the titles
 * only the translation covers; `--titles` lists those titles; `--json` writes
 * `scripts/ui/reports/translated-coverage.json`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, relative, resolve } from 'node:path'
import { ROOT } from './lib/sources'

const args = process.argv.slice(2)
const arg = (name: string) => {
  const at = args.indexOf(`--${name}`)
  return at === -1 ? undefined : args[at + 1]
}
const flag = (name: string) => args.includes(`--${name}`)

const REPORTS = resolve(ROOT, arg('reports') ?? 'node_modules/.cache/test-all')
const FRAMEWORKS = arg('framework') ? [arg('framework')!] : ['svelte', 'vue']
const ENVS = ['jsdom', 'chromium'] as const
type Env = (typeof ENVS)[number]

if (!existsSync(REPORTS)) {
  console.error(
    `translated-coverage: no reports in ${REPORTS}. It reads the reports of the last full ` +
      '`bun scripts/ui/test-all.ts`; run one, or pass `--reports <dir>`.',
  )
  process.exit(1)
}

interface Assertion {
  ancestorTitles: string[]
  title: string
  status: string
}
interface FileResult {
  name: string
  startTime?: number
  endTime?: number
  assertionResults: Assertion[]
}
interface FileRun {
  passed: Set<string>
  seconds: number
}

const titleOf = (a: Assertion) => [...a.ancestorTitles, a.title].join(' > ')
/** A report names files by absolute path in the checkout it ran in; keys are repo-relative. */
const repoPath = (name: string) => {
  const at = name.indexOf('/packages/')
  return at === -1 ? relative(ROOT, name) : name.slice(at + 1)
}

/**
 * The results of one suite in one env, by file: `<suite>_<env>`, its shards and quarantine job,
 * then the reruns, which replace a file's first results.
 */
function suiteResults(suite: string, env: Env) {
  const prefix = `${suite.replace(/\W+/g, '_')}_${env}`
  const dirs = readdirSync(REPORTS).filter((dir) =>
    new RegExp(`^${prefix}(_(\\d+|quarantine))?(-rerun)?$`).test(dir),
  )
  if (!dirs.some((dir) => !dir.endsWith('-rerun'))) return undefined
  const files = new Map<string, FileRun>()
  for (const dir of [
    ...dirs.filter((d) => !d.endsWith('-rerun')),
    ...dirs.filter((d) => d.endsWith('-rerun')),
  ]) {
    const path = resolve(REPORTS, dir, 'report.json')
    if (!existsSync(path)) continue
    const report = JSON.parse(readFileSync(path, 'utf8')) as { testResults: FileResult[] }
    for (const file of report.testResults) {
      files.set(repoPath(file.name), {
        passed: new Set(
          file.assertionResults.filter((a) => a.status === 'passed').map((a) => titleOf(a)),
        ),
        seconds:
          file.startTime && file.endTime ? Math.max(0, (file.endTime - file.startTime) / 1000) : 0,
      })
    }
  }
  return files
}

/** Every upstream test file, by its name. */
const upstreamTests = new Map<string, string>()
;(function walk(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name)
    if (entry.isDirectory()) walk(path)
    else if (entry.name.endsWith('.test.tsx')) upstreamTests.set(entry.name, relative(ROOT, path))
  }
})(resolve(ROOT, 'tests/ui-upstream/react/src'))

interface FileCoverage {
  file: string
  twin: string | null
  component: string | null
  envs: Record<Env, { ran: boolean; passed: number; seconds: number; only: string[] }>
  covered: Record<Env, boolean>
  action: 'retire' | 'slim' | 'keep'
}

async function frameworkCoverage(fw: string) {
  const { knownDivergences } = (await import(
    resolve(ROOT, `packages/${fw}/test/neutral/divergences.ts`)
  )) as { knownDivergences: string[] }
  const diverges = (title: string) => knownDivergences.some((name) => title.includes(name))
  const results = Object.fromEntries(
    ENVS.map((env) => [
      env,
      { own: suiteResults(fw, env), neutral: suiteResults(`neutral-${fw}`, env) },
    ]),
  ) as Record<Env, { own?: Map<string, FileRun>; neutral?: Map<string, FileRun> }>
  for (const env of ENVS) {
    if (!results[env].own || !results[env].neutral) {
      console.error(
        `translated-coverage: no ${!results[env].own ? fw : `neutral-${fw}`}/${env} reports in ` +
          `${REPORTS}; the reports must come from a full \`bun scripts/ui/test-all.ts\`.`,
      )
      process.exit(1)
    }
  }

  const dir = `packages/${fw}/test/upstream`
  const files: FileCoverage[] = []
  // oxlint-disable-next-line unicorn/no-array-sort -- a new array; `toSorted` is not in ES2021
  for (const name of readdirSync(resolve(ROOT, dir)).sort()) {
    if (!name.endsWith('.test.ts')) continue
    const file = `${dir}/${name}`
    // `DrawerViewport.axis.svelte.test.ts` holds some describe blocks of `DrawerViewport.test.tsx`.
    const stem = name.replace(/(\.svelte)?\.test\.ts$/, '')
    const twin =
      upstreamTests.get(`${stem}.test.tsx`) ??
      upstreamTests.get(`${stem.replace(/\.[^.]+$/, '')}.test.tsx`) ??
      null
    const coverage: FileCoverage = {
      file,
      twin,
      component: twin ? twin.split('/')[3] : null,
      envs: {} as FileCoverage['envs'],
      covered: {} as FileCoverage['covered'],
      action: 'keep',
    }
    for (const env of ENVS) {
      const own = results[env].own!.get(file)
      const neutral = twin ? results[env].neutral!.get(twin) : undefined
      const passedInTwin = (title: string) => {
        if (!neutral) return false
        if (neutral.passed.has(title)) return !diverges(title)
        // A translation sometimes wraps tests in a describe of its own (`describe.skipIf(isJSDOM)
        // ('remains anchored', ...)` around upstream's `it.each`): the twin's title is the same
        // path without it, with the same outer describe and the same test name.
        const path = title.split(' > ')
        return [...neutral.passed].some((other) => {
          const segments = other.split(' > ')
          if (segments.length >= path.length || diverges(other)) return false
          if (segments[0] !== path[0] || segments.at(-1) !== path.at(-1)) return false
          let at = 0
          for (const segment of path) if (segment === segments[at]) at += 1
          return at === segments.length
        })
      }
      const only = [...(own?.passed ?? [])].filter((title) => !passedInTwin(title))
      coverage.envs[env] = {
        ran: !!own,
        passed: own?.passed.size ?? 0,
        seconds: own?.seconds ?? 0,
        only,
      }
      coverage.covered[env] = only.length === 0
    }
    const coveredIn = ENVS.filter((env) => coverage.covered[env]).length
    // A file that ran in neither env (or has no twin) proves nothing, so it stays.
    const ran = ENVS.some((env) => coverage.envs[env].ran)
    // Slimming removes the titles the twin covers wherever they pass; a file that holds only
    // titles of its own (a translation of the tests the neutral run skips) stays as it is.
    const kept = new Set(ENVS.flatMap((env) => coverage.envs[env].only))
    const removable = ENVS.some((env) =>
      [...(results[env].own!.get(file)?.passed ?? [])].some((title) => !kept.has(title)),
    )
    coverage.action =
      !twin || !ran
        ? 'keep'
        : coveredIn === 2
          ? 'retire'
          : coveredIn === 1 && removable
            ? 'slim'
            : 'keep'
    files.push(coverage)
  }
  return files
}

const round = (n: number) => Math.round(n)
const output: Record<string, unknown> = { reports: relative(ROOT, REPORTS) || '.', frameworks: {} }
for (const fw of FRAMEWORKS) {
  const files = await frameworkCoverage(fw)
  console.log(`\n${fw}: ${files.length} translated files in packages/${fw}/test/upstream`)
  const summary: Record<string, unknown> = {}
  const orphans = files.filter((f) => !f.twin)
  for (const env of ENVS) {
    const ran = files.filter((f) => f.envs[env].ran)
    const covered = ran.filter((f) => f.covered[env])
    const seconds = (list: FileCoverage[]) => list.reduce((sum, f) => sum + f.envs[env].seconds, 0)
    const only = (list: FileCoverage[]) =>
      list.flatMap((f) => f.envs[env].only.map((title) => ({ file: f.file, title })))
    const twinned = only(ran.filter((f) => f.twin))
    const orphaned = only(ran.filter((f) => !f.twin))
    console.log(
      `  ${env}: ${covered.length} of ${ran.length} files covered (${round(seconds(covered))} of ` +
        `${round(seconds(ran))} file-s); titles only the translation covers: ${twinned.length} in ` +
        `files with a neutral twin, ${orphaned.length} more in the ${orphans.length} without one`,
    )
    if (flag('titles'))
      for (const { file, title } of twinned) console.log(`    ${basename(file)}: ${title}`)
    summary[env] = {
      files: ran.length,
      covered: covered.length,
      coveredSeconds: round(seconds(covered)),
      seconds: round(seconds(ran)),
      onlyTitles: twinned.length,
      onlyTitlesWithoutTwin: orphaned.length,
    }
  }
  if (orphans.length)
    console.log(
      `  no neutral twin by name (kept; each combines upstream files under its own describes): ` +
        orphans.map((f) => basename(f.file)).join(', '),
    )
  const retire = files.filter((f) => f.action === 'retire')
  const slim = files.filter((f) => f.action === 'slim')
  console.log(`  retire (covered in both envs): ${retire.length} files`)
  for (const f of retire) console.log(`    ${basename(f.file)} (${f.component ?? 'no twin'})`)
  console.log(
    `  slim (covered in one env, titles only it covers in the other): ${slim.length} files`,
  )
  for (const f of slim) {
    const env = ENVS.find((e) => !f.covered[e])!
    console.log(
      `    ${basename(f.file)} (${f.component}): ${f.envs[env].only.length} ${env} titles`,
    )
  }
  ;(output.frameworks as Record<string, unknown>)[fw] = { summary, files }
}

if (flag('json')) {
  const path = resolve(ROOT, 'scripts/ui/reports/translated-coverage.json')
  writeFileSync(path, `${JSON.stringify(output, null, 2)}\n`)
  console.log(`\nwrote ${relative(ROOT, path)}`)
}
