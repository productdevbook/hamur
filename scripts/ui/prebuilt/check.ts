/**
 * Checks that the bundled Chromium runs (`test-all.ts --prebuilt`) say what the dev server's do:
 *
 *   bun scripts/ui/prebuilt/check.ts <vue|svelte|solid|angular|web>
 *   bun scripts/ui/prebuilt/check.ts <adapter> --names
 *
 * Without a flag it breaks a source, runs the tests of one component from a new bundle and requires
 * them to fail, once per entry of `BREAKS`. The sources are restored, also on a signal.
 * `--names` runs the whole suite both ways and requires the same passed and the same skipped tests.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../../..')
const WORK = resolve(ROOT, 'node_modules/.cache/test-all')
const ADAPTERS = ['vue', 'svelte', 'solid', 'angular', 'web']

interface Break {
  name: string
  adapters: string[]
  source: string
  change: (code: string) => string
  component: string
  /** The test file that has to fail. */
  file: string
}

const BREAKS: Break[] = [
  {
    name: 'an attribute with another name',
    adapters: ADAPTERS,
    source: 'packages/ui-core/src/switch.ts',
    change: (code) => code.replaceAll("'aria-checked'", "'aria-broken'"),
    component: 'switch',
    file: 'tests/ui-upstream/react/src/switch/root/SwitchRoot.test.tsx',
  },
  {
    // Button does not use this module: only what it does when it loads can break the tests.
    name: 'a listener added by a module that loads',
    adapters: ['vue', 'svelte', 'solid', 'angular'],
    source: 'packages/ui-dom/src/swipe-dismiss.ts',
    change: (code) =>
      `${code}\ndocument.addEventListener('click', (event) => event.stopImmediatePropagation(), true)\n`,
    component: 'button',
    file: 'tests/ui/src/button/ButtonAction.test.tsx',
  },
]

const [adapter] = process.argv.slice(2)
if (!ADAPTERS.includes(adapter))
  throw new Error(`usage: check.ts <${ADAPTERS.join('|')}> [--names]`)
const suite = `neutral-${adapter}`

interface Report {
  testResults: {
    name: string
    assertionResults: { status: string; fullName: string }[]
  }[]
}

const reportFiles = () =>
  existsSync(WORK)
    ? readdirSync(WORK)
        .filter((dir) => dir.startsWith(`neutral_${adapter}_chromium`))
        .map((dir) => join(WORK, dir, 'report.json'))
        .filter((file) => existsSync(file))
    : []

/** Runs `test-all.ts` for the suite; its exit code and the reports of its processes. */
function run(args: string[]): { status: number | null; output: string; reports: Report[] } {
  for (const file of reportFiles()) rmSync(file)
  const { status, stdout, stderr } = spawnSync(
    'bun',
    [
      'scripts/ui/test-all.ts',
      '--only',
      suite,
      '--env',
      'chromium',
      '--no-builds',
      '--cold',
      ...args,
    ],
    { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 },
  )
  const reports = reportFiles().map((file) => JSON.parse(readFileSync(file, 'utf8')) as Report)
  return { status, output: `${stdout}${stderr}`, reports }
}

const fail = (message: string, output: string) => {
  console.log(`${output.split('\n').slice(-60).join('\n')}\nFAILED ${suite}: ${message}`)
  process.exitCode = 1
}

function checkBreak({ name, source, change, component, file }: Break) {
  const path = resolve(ROOT, source)
  const original = readFileSync(path, 'utf8')
  const broken = change(original)
  if (broken === original) {
    fail(`${name}: ${source} has nothing to break any more`, '')
    return
  }
  const restore = () => writeFileSync(path, original)
  const stop = () => {
    restore()
    process.exit(1)
  }
  process.once('SIGINT', stop).once('SIGTERM', stop)
  let result: ReturnType<typeof run>
  try {
    writeFileSync(path, broken)
    result = run(['--prebuilt', '--no-rerun', '--components', component])
  } finally {
    restore()
    process.off('SIGINT', stop).off('SIGTERM', stop)
  }
  const tests = result.reports
    .flatMap((report) => report.testResults)
    .filter((entry) => relative(ROOT, entry.name) === file)
    .flatMap((entry) => entry.assertionResults)
  const failed = tests.filter((test) => test.status === 'failed').length
  if (failed && result.status !== 0)
    console.log(`${suite}: ${name}: ${failed} of ${tests.length} tests of ${file} fail`)
  else
    fail(
      `${name} in ${source}: ${failed} of ${tests.length} tests of ${file} fail, test-all exited ${result.status}`,
      result.output,
    )
}

/** The names per outcome, one entry per test; a rerun's result replaces the first one's. */
function names(reports: Report[]) {
  const statuses = new Map<string, string[]>()
  for (const report of reports) {
    const seen = new Map<string, string[]>()
    for (const { name, assertionResults } of report.testResults)
      for (const test of assertionResults) {
        const key = `${relative(ROOT, name)} > ${test.fullName}`
        seen.set(key, [...(seen.get(key) ?? []), test.status])
      }
    for (const [key, list] of seen)
      if (!statuses.has(key) || !list.includes('failed')) statuses.set(key, list)
  }
  return new Set(
    [...statuses].flatMap(([key, list]) =>
      list.toSorted().map((status, index) => `${status} ${key} #${index}`),
    ),
  )
}

function checkNames() {
  const server = run(['--shards', '4', '--jobs', '2'])
  const bundle = run(['--prebuilt', '--jobs', '2', '--workers', '7'])
  if (server.status !== 0) fail('the dev server run failed', server.output)
  if (bundle.status !== 0) fail('the bundled run failed', bundle.output)
  const before = names(server.reports)
  const after = names(bundle.reports)
  const lost = [...before].filter((name) => !after.has(name))
  const added = [...after].filter((name) => !before.has(name))
  for (const name of lost) console.log(`ONLY ON THE DEV SERVER: ${name}`)
  for (const name of added) console.log(`ONLY IN THE BUNDLE: ${name}`)
  if (lost.length || added.length || before.size === 0)
    fail(`${before.size} tests on the dev server, ${after.size} in the bundle`, '')
  else console.log(`${suite}: the same ${before.size} tests both ways`)
}

if (process.argv.includes('--names')) checkNames()
else for (const item of BREAKS) if (item.adapters.includes(adapter)) checkBreak(item)
