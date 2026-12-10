/**
 * Page size: min + gzip of one Vite library build per framework column that imports a fixed set of
 * components together (framework external, minified, as `size.ts` bundles a subpath). A page that
 * uses many components pays the shared primitive kernel and popup layer once; this is what it
 * pays in all.
 *
 *   bun scripts/ui/perf/page-size.ts [--json <file>] [--check] [--save-baseline [--accept <decision>]]
 *
 * Result: `.size/page/result.json` (or the `--json` file) and a line per entry on stdout.
 *
 * `--check` (BN-584) compares each set and column with `scripts/ui/reports/page-size-baseline.json`: the old
 * architecture's bytes (`old`, `c38f3b1d0`, `docs/design/log/m13-page-size.md`), the ceiling and
 * the target growth over `old` per set (decision 190), or, where `goals` names the column and set,
 * an absolute gzip goal with the decision that set it (decision 206). A gzip more than 1% over the
 * ceiling exits 1; a goal not met is printed and never fails.
 * `--save-baseline` lowers the ceilings to the bytes measured and raises none; with `--accept
 * <decision>` it raises the ones over and records them in the file's `accepted` list.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PAGE_SETS } from './page-sets'
import { bundle, bytes, columns, EXTERNAL, gzip, type Size } from './size'

const DIR = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(DIR, '.size/page')
const BASELINE_FILE = resolve(DIR, '../reports/page-size-baseline.json')
const GROWTH = 0.01

export interface PageBaseline {
  /** The old architecture's commit, whose bytes are `old`. */
  reference: string
  /** The growth over `old` each set may reach (decision 190), as a fraction. */
  targets: Record<string, number>
  /** Per column and set, a goal in gzip bytes that replaces the set's `targets` entry. */
  goals?: Record<string, Record<string, { gzip: number; decision: string }>>
  columns: Record<string, Record<string, { old: Size; ceiling: Size }>>
  accepted: { decision: string; column: string; set: string; from: number; to: number }[]
}

const flag = (name: string) => process.argv.includes(name)
const flagValue = (name: string) => {
  const i = process.argv.indexOf(name)
  return i === -1 ? undefined : process.argv[i + 1]
}

/** The lines over budget; with `save`, the ceilings lowered (and raised under `accept`). */
export function checkPages(
  result: Record<string, Record<string, Size>>,
  baseline: PageBaseline,
  { save, accept }: { save: boolean; accept?: string | undefined },
) {
  const failures: string[] = []
  for (const [column, sets] of Object.entries(result)) {
    for (const [set, size] of Object.entries(sets)) {
      const entry = baseline.columns[column]?.[set]
      if (!entry) {
        console.log(`  ${column} · ${set}: not in the baseline, ${size.gzip} B gzip`)
        continue
      }
      const growth = (size.gzip - entry.ceiling.gzip) / entry.ceiling.gzip
      const overOld = (size.gzip - entry.old.gzip) / entry.old.gzip
      const goal = baseline.goals?.[column]?.[set]
      const target = baseline.targets[set]
      const aim = goal
        ? size.gzip <= goal.gzip
          ? `goal ${goal.gzip} B, decision ${goal.decision}, met`
          : `goal ${goal.gzip} B, decision ${goal.decision}, not met (+${size.gzip - goal.gzip} B)`
        : `target +${Math.round(target * 100)}%${overOld <= target ? ', met' : ''}`
      const line =
        `${column} · ${set}: ${size.gzip} B gzip, ceiling ${entry.ceiling.gzip} ` +
        `(${growth >= 0 ? '+' : ''}${(growth * 100).toFixed(1)}%), old ${entry.old.gzip} ` +
        `(+${(overOld * 100).toFixed(1)}%, ${aim})`
      if (growth > GROWTH) {
        failures.push(line)
        if (save && accept) {
          baseline.accepted.push({
            decision: accept,
            column,
            set,
            from: entry.ceiling.gzip,
            to: size.gzip,
          })
          entry.ceiling = size
        }
      } else if (save && size.gzip < entry.ceiling.gzip) {
        entry.ceiling = size
      }
      console.log(`  ${growth > GROWTH ? 'OVER BUDGET ' : ''}${line}`)
    }
  }
  return failures
}

if (import.meta.main) {
  const pageColumns = columns.filter((c) => c.id !== 'web')

  // Every entry file is written first: the Angular plugin reads the file list of tsconfig.json once.
  rmSync(OUT, { recursive: true, force: true })
  const jobs: { column: (typeof pageColumns)[number]; set: string; file: string }[] = []
  for (const column of pageColumns) {
    const dir = resolve(OUT, column.id)
    mkdirSync(dir, { recursive: true })
    for (const [set, components] of Object.entries(PAGE_SETS)) {
      const file = resolve(dir, `${set}.ts`)
      writeFileSync(file, components.map((c) => `export * from '${column.pkg}/${c}'\n`).join(''))
      jobs.push({ column, set, file })
    }
  }

  const result: Record<string, Record<string, Size>> = {}
  for (const { column, set, file } of jobs) {
    const chunks = await bundle(column.plugins(), { [set]: file }, resolve(OUT, 'out'), EXTERNAL)
    const size = chunks.reduce(
      (sum, c) => ({ min: sum.min + bytes(c.code), gzip: sum.gzip + gzip(c.code) }),
      { min: 0, gzip: 0 },
    )
    ;(result[column.id] ??= {})[set] = size
    console.log(`${column.id} · ${set}: ${size.min} B min, ${size.gzip} B gzip`)
  }

  writeFileSync(
    flagValue('--json') ?? resolve(OUT, 'result.json'),
    `${JSON.stringify(result, null, 2)}\n`,
  )
  console.log(`PAGE_SIZE_JSON ${JSON.stringify(result)}`)

  const save = flag('--save-baseline')
  const accept = flagValue('--accept')
  if (accept !== undefined && (!save || !/^\d+$/.test(accept))) {
    console.error(
      '--accept takes a decision number and needs --save-baseline: --save-baseline --accept 84',
    )
    process.exit(1)
  }
  if (flag('--check') || save) {
    const baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) as PageBaseline
    console.log(
      `Page size budget against scripts/ui/reports/page-size-baseline.json (+${GROWTH * 100}% gzip):`,
    )
    const failures = checkPages(result, baseline, { save, accept })
    if (save && (!failures.length || accept)) {
      writeFileSync(BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`)
      console.log('Page size baseline saved: scripts/ui/reports/page-size-baseline.json')
    } else if (save) {
      console.log(
        'Not saving the page size baseline: sets are over budget (--accept <decision> raises them).',
      )
    }
    if (failures.length && !(save && accept)) {
      console.log(`Page size: ${failures.length} over budget`)
      process.exit(1)
    }
    console.log('Page size: within budget')
  }
}
