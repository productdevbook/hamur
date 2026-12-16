/**
 * The readers behind the status strip (07 · Page 2 boards): one place per number. Every number
 * comes from a file in `scripts/ui/reports/`; a value with no measurement reads "Not measured yet". The page
 * compares the frameworks with each other and with our own milestones only.
 */
import {
  METRIC_FWS,
  median,
  perfRuntimeKey,
  perfSizeKey,
  stat,
  suiteFramework,
  type Counts,
  type Fw,
  type History,
  type Perf,
  type Size,
  type Stat,
} from './data'

export const NOT_MEASURED = 'Not measured yet'
export type Unit = 'gzip' | 'min'

export interface MetricsInput {
  id: string
  label: string
  fw: Fw
  history: History | null
  perf: Perf
  perfMachine: string
  sizes: Record<string, Record<string, Size>>
  testsByComponent: Record<string, Counts> | null
}

export function sizeOf(input: MetricsInput, fw: Fw, unit: Unit) {
  return input.sizes[perfSizeKey(fw)]?.[input.id]?.[unit] ?? null
}
/**
 * The timing metrics measured for this component (`open`, `close`), without the frame variants and
 * the mutation counts.
 */
export function timingMetrics(input: MetricsInput) {
  for (const { id } of METRIC_FWS) {
    const loads = input.perf.runtime.timing[perfRuntimeKey(id)]?.[input.id]
    if (loads?.length)
      return Object.keys(loads[0]).filter((k) => !k.endsWith('Frame') && !k.endsWith('Mutations'))
  }
  return []
}
export function timingOf(input: MetricsInput, fw: Fw, metric: string): Stat | null {
  const loads = input.perf.runtime.timing[perfRuntimeKey(fw)]?.[input.id]
  return loads?.length ? stat(loads, metric) : null
}
export function memoryOf(input: MetricsInput, fw: Fw) {
  const rows = input.perf.runtime.memory[perfRuntimeKey(fw)]?.[input.id]
  if (!rows?.length) return null
  return {
    heap: median(rows.map((r) => r.firstHeap - r.mountedHeap)) / 2 ** 20,
    nodes: median(rows.map((r) => r.afterUnmountNodes - r.emptyNodes)),
  }
}
/** This component's tests in a framework, summed over its suites (`tests-by-component.json`). */
export function testsOf(input: MetricsInput, fw: Fw) {
  const suites = input.testsByComponent
  if (!suites) return null
  let found = false
  const sum = { passed: 0, failed: 0, skipped: 0 }
  for (const [suite, counts] of Object.entries(suites)) {
    if (suiteFramework(suite) !== fw) continue
    found = true
    sum.passed += counts.passed
    sum.failed += counts.failed
    sum.skipped += counts.skipped
  }
  return found ? sum : null
}
