/**
 * The perf budget (BN-580): what a perf run's `.size/runtime.json` may not exceed.
 *
 *   bun scripts/ui/perf/budget.ts [--runtime <a.json[,b.json]>] [--old <old.json>] [--out <file>]
 *   bun scripts/ui/perf/budget.ts --init [--runtime ...] [--old <old.json>]
 *   bun scripts/ui/perf/budget.ts --lower [--accept <decision>]
 *
 * Per framework column (every column but upstream React) it prints:
 * - the ratio to upstream React of the pooled median of mounting 1000 Switches (`mount.commit`),
 *   opening the 200-item Menu and Dialog (`menu.open`, `dialog.open`) and the Menu keypress
 *   (`menu.keypress`);
 * - the heap (MiB), nodes and listeners after mounting 1000 Switches (`switches.*`) and after one
 *   Menu open and close (`menu.*`), and the Menu's heap growth over cycles 1 to 20 (`menu.heapGrowth`).
 * A run with `--groups` or `--columns` (`runtime.json` has `partial`) is checked on the values it
 * has, and the ones it has not are listed as skipped; a full run's missing value still fails.
 * It exits 1 when a value is over its ceiling in `scripts/ui/reports/perf-budget.json`. Nodes and listeners are
 * deterministic and fail on any rise; a ratio fails over its ceiling by more than
 * `tolerance.timing` (the Menu keypress, whose sub-millisecond samples swing most, by more than
 * `tolerance.keypress`), a heap value by more than `tolerance.heap` (and `heapFloorMiB`, so a
 * ceiling near zero is not a hair trigger). With several runtime files each value is the median of the runs.
 *
 * `--lower` writes each value measured under its ceiling as the new ceiling and never a higher one;
 * `--accept <decision>` also writes the higher ones and records them, with the decision number and
 * the old and new values, in the file's `accepted` list (as `scripts/ui/reports/size-accepted.json` does for
 * sizes). `--init` writes the file with the measured values as ceilings; `--old` gives the old
 * architecture's run (`c38f3b1d0`, measured by the same job) for the `old` field; with `--lower`
 * it rewrites the `old` values the run has.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = dirname(fileURLToPath(import.meta.url))
export const BUDGET_FILE = resolve(DIR, '../reports/perf-budget.json')
export const COLUMNS = ['react-next', 'vue', 'svelte', 'angular', 'solid'] as const
const MIB = 2 ** 20

export type Kind = 'ratio' | 'heap' | 'exact'
export const VALUES: Record<string, Kind> = {
  'mount.commit': 'ratio',
  'menu.open': 'ratio',
  'dialog.open': 'ratio',
  'menu.keypress': 'ratio',
  'switches.heap': 'heap',
  'switches.nodes': 'exact',
  'switches.listeners': 'exact',
  'menu.heap': 'heap',
  'menu.nodes': 'exact',
  'menu.listeners': 'exact',
  'menu.heapGrowth': 'heap',
}

export interface Entry {
  old: number | null
  ceiling: number
  owner: string
}
export interface Budget {
  tolerance: { timing: number; keypress: number; heap: number; heapFloorMiB: number }
  values: Record<string, Record<string, Entry>>
  accepted: { decision: string; value: string; from: number; to: number }[]
}
export type Measured = Record<string, Record<string, number>>

const median = (xs: number[]) => {
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy; toSorted is not in the scripts lib
  const s = Float64Array.from(xs).sort()
  const mid = (s.length - 1) / 2
  return (s[Math.floor(mid)] + s[Math.ceil(mid)]) / 2
}
const round = (n: number) => Math.round(n * 1000) / 1000

/** Brings an owner to a value: the code item that brings it down. */
export function owner(column: string, value: string) {
  if (column === 'angular' && value.endsWith('listeners')) return 'BN-582'
  if (column === 'svelte' && value === 'menu.keypress') return 'BN-583'
  return 'BN-581'
}

function pooled(runtime: any, column: string, group: string, metric: string) {
  const loads: Record<string, number[]>[] = runtime.timing[column]?.[group] ?? []
  const xs = loads.flatMap((l) => l[metric] ?? [])
  return xs.length ? median(xs) : undefined
}
function memory(runtime: any, column: string, kind: string, pick: (r: any) => number) {
  const rows: any[] = runtime.memory[column]?.[kind] ?? []
  return rows.length ? median(rows.map(pick)) : undefined
}

/** Every value of one run, per column. */
export function measure(runtime: any): Measured {
  const out: Measured = {}
  for (const column of COLUMNS) {
    const ratio = (group: string, metric: string) => {
      const a = pooled(runtime, column, group, metric)
      const b = pooled(runtime, 'react-upstream', group, metric)
      return a !== undefined && b ? a / b : undefined
    }
    const entries: Record<string, number | undefined> = {
      'mount.commit': ratio('mount', 'commit'),
      'menu.open': ratio('menu', 'open'),
      'dialog.open': ratio('dialog', 'open'),
      'menu.keypress': ratio('navigate', 'keypress'),
      'switches.heap': memory(runtime, column, 'switches', (r) => r.mountedHeap / MIB),
      'switches.nodes': memory(runtime, column, 'switches', (r) => r.mountedNodes),
      'switches.listeners': memory(runtime, column, 'switches', (r) => r.mountedListeners),
      'menu.heap': memory(runtime, column, 'menu', (r) => r.firstHeap / MIB),
      'menu.nodes': memory(runtime, column, 'menu', (r) => r.firstNodes),
      'menu.listeners': memory(runtime, column, 'menu', (r) => r.firstListeners),
      'menu.heapGrowth': memory(runtime, column, 'menu', (r) => (r.cycledHeap - r.firstHeap) / MIB),
    }
    out[column] = {}
    for (const [id, value] of Object.entries(entries)) {
      if (value !== undefined && Number.isFinite(value)) out[column][id] = round(value)
    }
  }
  return out
}

/** The median of several runs' values. */
export function combine(runs: Measured[]): Measured {
  const out: Measured = {}
  for (const column of COLUMNS) {
    out[column] = {}
    for (const id of Object.keys(VALUES)) {
      const xs = runs.map((r) => r[column]?.[id]).filter((x): x is number => x !== undefined)
      if (xs.length) out[column][id] = round(median(xs))
    }
  }
  return out
}

/** The highest value that still passes. */
export function limit(budget: Budget, id: string, ceiling: number) {
  const kind = VALUES[id]
  if (kind === 'exact') return ceiling
  if (id === 'menu.keypress') return ceiling * (1 + budget.tolerance.keypress)
  if (kind === 'ratio') return ceiling * (1 + budget.tolerance.timing)
  return Math.max(ceiling * (1 + budget.tolerance.heap), ceiling + budget.tolerance.heapFloorMiB)
}

/** `skipped` collects the values a partial run has none for; without it a missing one fails. */
export function check(budget: Budget, measured: Measured, skipped?: string[]) {
  const failures: string[] = []
  for (const column of COLUMNS) {
    for (const id of Object.keys(VALUES)) {
      const entry = budget.values[column]?.[id]
      const value = measured[column]?.[id]
      if (!entry) continue
      if (value === undefined) {
        if (skipped) {
          skipped.push(`${column} ${id}`)
          continue
        }
        failures.push(`${column} ${id}: not measured`)
        continue
      }
      const max = limit(budget, id, entry.ceiling)
      if (value > max + 1e-9) {
        failures.push(
          `${column} ${id}: ${value} is over the ceiling ${entry.ceiling} (fails above ${round(max)}), owner ${entry.owner}`,
        )
      }
    }
  }
  return failures
}

export function lower(budget: Budget, measured: Measured, decision?: string, old?: Measured) {
  const changes: string[] = []
  for (const column of COLUMNS) {
    for (const id of Object.keys(VALUES)) {
      const entry = budget.values[column]?.[id]
      const before = old?.[column]?.[id]
      if (!entry || before === undefined || before === entry.old) continue
      changes.push(`${column} ${id}: old ${entry.old} -> ${before}`)
      entry.old = before
    }
  }
  for (const column of COLUMNS) {
    for (const id of Object.keys(VALUES)) {
      const entry = budget.values[column]?.[id]
      const value = measured[column]?.[id]
      if (!entry || value === undefined || value === entry.ceiling) continue
      if (value > entry.ceiling) {
        if (!decision) continue
        budget.accepted.push({ decision, value: `${column}/${id}`, from: entry.ceiling, to: value })
      }
      changes.push(`${column} ${id}: ${entry.ceiling} -> ${value}`)
      entry.ceiling = value
    }
  }
  return changes
}

const read = (file: string) => {
  const json = JSON.parse(readFileSync(file, 'utf8'))
  return json.runtime ?? json
}
const isPartial = (files: string) => files.split(',').some((f) => read(f).partial)
const measureFiles = (files: string) => combine(files.split(',').map((f) => measure(read(f))))

function table(budget: Budget, measured: Measured, failures: string[]) {
  const lines: string[] = []
  const names = ['react-next', 'vue', 'svelte', 'angular', 'solid']
  lines.push(`| value | ${names.map((c) => `${c} (old / ceiling / now)`).join(' | ')} |`)
  lines.push(`| --- | ${names.map(() => '---').join(' | ')} |`)
  for (const id of Object.keys(VALUES)) {
    const cells = COLUMNS.map((column) => {
      const entry = budget.values[column]?.[id]
      const now = measured[column]?.[id]
      const over = failures.some((f) => f.startsWith(`${column} ${id}:`)) ? ' OVER' : ''
      return `${entry?.old ?? '-'} / ${entry?.ceiling ?? '-'} / ${now ?? 'n/a'}${over}`
    })
    lines.push(`| ${id} | ${cells.join(' | ')} |`)
  }
  return lines.join('\n')
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const flag = (name: string) => {
    const i = args.indexOf(name)
    return i === -1 ? undefined : (args[i + 1] ?? '')
  }
  const runtimeFiles = flag('--runtime') ?? resolve(DIR, '.size/runtime.json')
  const oldFile = flag('--old')
  const decision = flag('--accept')
  if (decision !== undefined && (!/^\d+$/.test(decision) || !args.includes('--lower'))) {
    console.error('--accept takes a decision number and needs --lower: --lower --accept 84')
    process.exit(2)
  }
  const measured = measureFiles(runtimeFiles)
  const old = oldFile ? measureFiles(oldFile) : undefined

  if (args.includes('--init')) {
    if (existsSync(BUDGET_FILE)) {
      console.error(`${BUDGET_FILE} exists; --lower lowers it`)
      process.exit(2)
    }
    const budget: Budget = {
      tolerance: { timing: 0.25, keypress: 0.25, heap: 0.02, heapFloorMiB: 0.05 },
      values: {},
      accepted: [],
    }
    for (const column of COLUMNS) {
      budget.values[column] = {}
      for (const id of Object.keys(VALUES)) {
        const ceiling = measured[column]?.[id]
        if (ceiling === undefined) continue
        budget.values[column][id] = {
          old: old?.[column]?.[id] ?? null,
          ceiling,
          owner: owner(column, id),
        }
      }
    }
    writeFileSync(BUDGET_FILE, `${JSON.stringify(budget, null, 2)}\n`)
    console.log(`wrote ${BUDGET_FILE}`)
    process.exit(0)
  }

  if (!existsSync(BUDGET_FILE)) {
    console.error(`${BUDGET_FILE} does not exist; --init writes it from a perf run`)
    process.exit(2)
  }
  const budget: Budget = JSON.parse(readFileSync(BUDGET_FILE, 'utf8'))
  const skipped: string[] = []
  const failures = check(budget, measured, isPartial(runtimeFiles) ? skipped : undefined)
  console.log(table(budget, measured, failures))
  console.log(
    `tolerance: timing ${budget.tolerance.timing * 100}%, keypress ${budget.tolerance.keypress * 100}%, heap ${budget.tolerance.heap * 100}% (at least ${budget.tolerance.heapFloorMiB} MiB); nodes and listeners none`,
  )
  if (skipped.length) {
    console.log(
      `partial run: ${skipped.length} value(s) not measured, skipped: ${skipped.join(', ')}`,
    )
  }
  if (args.includes('--lower')) {
    const changes = lower(budget, measured, decision, old)
    writeFileSync(BUDGET_FILE, `${JSON.stringify(budget, null, 2)}\n`)
    console.log(changes.length ? changes.join('\n') : 'nothing to lower')
    process.exit(0)
  }
  for (const line of failures) console.log(`OVER BUDGET ${line}`)
  console.log(failures.length ? `${failures.length} value(s) over budget` : 'within budget')
  const out = flag('--out')
  if (out) writeFileSync(out, `${table(budget, measured, failures)}\n`)
  process.exitCode = failures.length ? 1 : 0
}
