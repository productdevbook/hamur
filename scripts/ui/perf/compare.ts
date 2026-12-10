/**
 * Do two runs of `bun scripts/ui/perf/index.ts` agree within the noise `scripts/ui/reports/perf.md` states?
 *
 *   bun scripts/ui/perf/compare.ts <a/perf.json> <b/perf.json>
 *
 * - Sizes: every own, shared and total of every component and column, and the framework
 *   runtimes, must be byte-identical (the builds are deterministic).
 * - Timings: for every column, group and metric present in both, the ranges of the per-load
 *   medians must overlap (the test the report's verdict column uses), allowing one step of the
 *   page's clock: Chromium rounds `performance.now()` to 0.1 ms, so two ranges that miss each
 *   other by one step are the same reading. Ranges that touch only within that step are also
 *   counted and printed as "strict".
 * - Memory: per column and fixture, the heap after one open and close, the nodes after unmount and
 *   the node growth over cycles 2 to 20 must have overlapping ranges over the page loads.
 * - `--budget`: only what `scripts/ui/reports/perf-budget.json` holds: mount/commit, menu/open, dialog/open,
 *   navigate/keypress, and the memory of the switches and the menu (BN-580).
 * Prints every disagreement and the counts; exits 1 when any is found.
 */
import { readFileSync } from 'node:fs'

const budgetOnly = process.argv.includes('--budget')
const BUDGETED = new Set(['mount/commit', 'menu/open', 'dialog/open', 'navigate/keypress'])
const [a, b] = process.argv
  .slice(2)
  .filter((arg) => !arg.startsWith('--'))
  .map((file) => JSON.parse(readFileSync(file, 'utf8')))
if (!a || !b) {
  console.log('usage: bun scripts/ui/perf/compare.ts <a/perf.json> <b/perf.json>')
  process.exit(2)
}

const sorted = (xs: number[]) => xs.toSorted((x, y) => x - y)
function median(xs: number[]) {
  const s = sorted(xs)
  const mid = (s.length - 1) / 2
  return (s[Math.floor(mid)] + s[Math.ceil(mid)]) / 2
}
const range = (xs: number[]) => [Math.min(...xs), Math.max(...xs)] as const
/** `performance.now()` resolution in the measured pages (ms); the samples are multiples of it. */
const CLOCK_STEP = 0.1
const overlap = (x: readonly [number, number], y: readonly [number, number], slack = 0) =>
  x[0] <= y[1] + slack + 1e-6 && y[0] <= x[1] + slack + 1e-6
const show = (r: readonly [number, number], digits = 2) =>
  `${r[0].toFixed(digits)} to ${r[1].toFixed(digits)}`

const disagree: string[] = []
const counts = { sizes: 0, timings: 0, memory: 0 }
const strict: string[] = []

// Sizes.
const sizeA = JSON.stringify(a.sizes)
const sizeB = JSON.stringify(b.sizes)
for (const [column, value] of Object.entries<any>(a.sizes.components)) {
  for (const [component, split] of Object.entries<any>(value.components)) {
    counts.sizes++
    const other = b.sizes.components[column]?.components[component]
    if (JSON.stringify(split) !== JSON.stringify(other)) {
      disagree.push(
        `size ${column}/${component}: ${JSON.stringify(split.total)} against ${JSON.stringify(other?.total)}`,
      )
    }
  }
}
if (sizeA !== sizeB && !disagree.some((line) => line.startsWith('size '))) {
  disagree.push('size: the files differ outside the per-component splits (runtimes or shared)')
}

// Timings: per-load medians.
for (const [column, groups] of Object.entries<any>(a.runtime.timing)) {
  for (const [group, loads] of Object.entries<any>(groups)) {
    const other = b.runtime.timing[column]?.[group]
    if (!other?.length || !loads.length) continue
    for (const metric of Object.keys(loads[0] ?? {})) {
      if (budgetOnly && !BUDGETED.has(`${group}/${metric}`)) continue
      const medsA = loads
        .map((l: any) => l[metric])
        .filter((x: any) => x?.length)
        .map(median)
      const medsB = other
        .map((l: any) => l[metric])
        .filter((x: any) => x?.length)
        .map(median)
      if (!medsA.length || !medsB.length) continue
      counts.timings++
      const ra = range(medsA)
      const rb = range(medsB)
      const line = `timing ${column}/${group}/${metric}: ${show(ra)} against ${show(rb)} ms`
      if (!overlap(ra, rb, CLOCK_STEP)) disagree.push(line)
      else if (!overlap(ra, rb)) strict.push(line)
    }
  }
}

// Memory.
const MEMORY: [string, string, string, number][] = [
  ['heap after 1 cycle (MiB)', 'firstHeap', 'mountedHeap', 2 ** 20],
  ['nodes after unmount', 'afterUnmountNodes', 'emptyNodes', 1],
  ['nodes added by cycles 2 to 20', 'cycledNodes', 'firstNodes', 1],
]
for (const [column, kinds] of Object.entries<any>(a.runtime.memory)) {
  for (const [kind, rows] of Object.entries<any>(kinds)) {
    const other = b.runtime.memory[column]?.[kind]
    if (!other?.length || !rows.length) continue
    if (budgetOnly && kind !== 'switches' && kind !== 'menu') continue
    for (const [name, x, y, scale] of MEMORY) {
      counts.memory++
      const ra = range(rows.map((r: any) => (r[x] - r[y]) / scale))
      const rb = range(other.map((r: any) => (r[x] - r[y]) / scale))
      if (!overlap(ra, rb)) {
        disagree.push(
          `memory ${column}/${kind} ${name}: ${show(ra, scale === 1 ? 0 : 2)} against ${show(rb, scale === 1 ? 0 : 2)}`,
        )
      }
    }
  }
}

for (const line of strict) console.log(`within one clock step (${CLOCK_STEP} ms), strict: ${line}`)
for (const line of disagree) console.log(line)
console.log(
  `Compared ${counts.sizes} sizes, ${counts.timings} timings, ${counts.memory} memory values: ${disagree.length} disagree (${strict.length} more timings only within one clock step).`,
)
process.exitCode = disagree.length ? 1 : 0
