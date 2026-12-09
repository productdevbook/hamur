/**
 *   bun scripts/ui/perf/index.ts [size] [floor] [runtime] [report] [--no-floor] [--loads 5] [--groups <list>] [--columns <list>] [--skip-build] [--save-baseline [--accept <decision>]]
 * With no stage names it runs all of them. Output: scripts/ui/reports/perf.md and scripts/ui/reports/perf.json.
 *
 * `floor` (part of `size`, or on its own) bundles each framework's floor, a Separator-shaped
 * primitive through its generic renderer (`floor/`, BN-434), and exits 1 over its ceiling.
 *
 * `size` also checks the size budget (BN-182): every component of every adapter bundled on its
 * own, gzip compared with `scripts/ui/reports/size-baseline.json`; a growth over 1% exits 1, and so does a
 * production entry that contains a kernel development message (BN-433). `size --no-floor` checks
 * only the components, as `next-perf.yml` does on a pull request (BN-744).
 * `runtime` starts with the kernel's 1,000-item highlight benchmark (`highlight.ts`, BN-433),
 * then times the production build in Chromium.
 * `--groups switches,menu-keys,popup:<id>,memory[:<kind>]` and `--columns react-next,vue` (BN-659,
 * `groups.ts`) time only those groups and frameworks (upstream React is added for the ratios);
 * `runtime.json` has the same shape plus a `partial` field, and `budget.ts` checks the values in it.
 * They do not go with `report`, which needs every group.
 * `--save-baseline` writes the new sizes when none is over budget. `--save-baseline --accept 84`
 * writes them also when some are, for a change a dated decision accepted (decision 84: Switch and
 * Popover carry the kernel): each growth over 1% is recorded with that decision number, its old
 * and new gzip bytes, in `scripts/ui/reports/size-accepted.json`, and does not fail the run. The 1% rule
 * itself is unchanged: without `--accept` an entry over it fails and nothing is saved.
 *
 * `report` uses the stages' raw files in `.size/`; a stage that has none (not run since `size`
 * cleared the folder) is taken from the last `scripts/ui/reports/perf.json`, so the sizes can be measured
 * again without timing everything again, and the other way round.
 */
import { measureHighlight } from './highlight'
import { measureRuntime } from './runtime'
import { writeReport } from './report'
import { checkBudget, measureFloor, measureSizes } from './size'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = dirname(fileURLToPath(import.meta.url))
const stages = process.argv
  .slice(2)
  .filter((a) => ['size', 'floor', 'runtime', 'report'].includes(a))
const all = stages.length === 0
const acceptIndex = process.argv.indexOf('--accept')
const loadsIndex = process.argv.indexOf('--loads')
const loads = loadsIndex === -1 ? 5 : Number(process.argv[loadsIndex + 1])
if (
  acceptIndex !== -1 &&
  (!/^\d+$/.test(process.argv[acceptIndex + 1] ?? '') || !process.argv.includes('--save-baseline'))
) {
  console.error(
    '--accept takes a decision number and needs --save-baseline: --save-baseline --accept 84',
  )
  process.exit(2)
}
const flagValue = (name: string) => {
  const i = process.argv.indexOf(name)
  return i === -1 ? undefined : process.argv[i + 1]
}
const groups = flagValue('--groups')
const columns = flagValue('--columns')
if ((groups !== undefined || columns !== undefined) && (all || stages.includes('report'))) {
  console.error(
    '--groups and --columns measure part of the run: use `runtime` alone, then budget.ts',
  )
  process.exit(2)
}
const published = () => JSON.parse(readFileSync(resolve(DIR, '../reports/perf.json'), 'utf8'))
const read = (name: string, fallback: 'sizes' | 'runtime') => {
  const file = resolve(DIR, '.size', name)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  console.log(`report: no .size/${name}, using the ${fallback} of scripts/ui/reports/perf.json`)
  return published()[fallback]
}

let overBudget = 0
// Before the sizes, which clear `.size/` and stop when an entry does not build.
const noFloor = process.argv.includes('--no-floor')
if (all || stages.includes('floor') || (stages.includes('size') && !noFloor)) {
  overBudget += (await measureFloor()).length
}
if (all || stages.includes('size')) {
  const started = Date.now()
  const { budget, devMessages } = await measureSizes()
  const failures = checkBudget(budget, {
    save: process.argv.includes('--save-baseline'),
    accept: acceptIndex === -1 ? undefined : process.argv[acceptIndex + 1],
  })
  for (const entry of devMessages) console.log(`  DEVELOPMENT MESSAGE in production: ${entry}`)
  overBudget += failures.length + devMessages.length
  console.log(`size: ${Math.round((Date.now() - started) / 1000)}s`)
}
if (all || stages.includes('runtime')) {
  await measureHighlight()
  await measureRuntime({
    loads,
    skipBuild: process.argv.includes('--skip-build'),
    groups,
    columns,
  })
}
if (all || stages.includes('report')) {
  const notes = JSON.parse(readFileSync(resolve(DIR, 'notes.json'), 'utf8')) as string[]
  writeReport(read('result.json', 'sizes'), read('runtime.json', 'runtime'), notes)
  console.log('scripts/ui/reports/perf.md written')
}
process.exitCode = overBudget > 0 ? 1 : 0
