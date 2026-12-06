import { fmt, row } from "./util.ts"

/** The `X` events of a `trace.json` that the steps table reads. */
export interface StepEvent {
  name: string
  cat: string
  ph: string
  ts: number
  dur: number
  args?: { plugins?: Record<string, Partial<Record<"onLoad" | "onResolve", [number, number]>>> }
}

export interface TracedRow {
  label: string
  /** The row's median wall time, in seconds. */
  wall: number
  /** One trace's events per run. */
  traces: StepEvent[][]
}

const BUN_STEPS = ["client/bun-build", "server/bun-build"]
const SHARE = 0.01

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!

/** Seconds per line of one trace: each step but the phases, and the plugins' summed callback time of the two bun steps. */
function linesOf(events: StepEvent[]): Map<string, number> {
  const lines = new Map<string, number>()
  const add = (name: string, seconds: number) => lines.set(name, (lines.get(name) ?? 0) + seconds)
  for (const event of events) {
    if (event.ph !== "X" || event.cat === "phase") continue
    add(event.name, event.dur / 1e6)
    if (!BUN_STEPS.includes(event.name)) continue
    let all = 0
    for (const [plugin, kinds] of Object.entries(event.args?.plugins ?? {}))
      for (const [kind, sum] of Object.entries(kinds)) {
        add(`${event.name}: ${plugin} ${kind}`, sum[1] / 1000)
        all += sum[1] / 1000
      }
    add(`${event.name}: plugin callbacks`, all)
  }
  return lines
}

/**
 * The steps that take at least 1 % of some row's median wall time, as medians of that row's runs in seconds, in the order the
 * first trace runs them; `-` where a row has no such step.
 */
export function stepsTable(rows: readonly TracedRow[]): string[] {
  const perRow = rows.map((r) => {
    const runs = r.traces.map(linesOf)
    const names = new Set(runs.flatMap((run) => [...run.keys()]))
    return new Map([...names].map((name) => [name, middle(runs.map((run) => run.get(name) ?? 0))] as const))
  })
  const order = [...new Set(rows.flatMap((r) => r.traces.flatMap((trace) => [...linesOf(trace).keys()])))]
  const shown = order.filter((name) => perRow.some((medians, i) => (medians.get(name) ?? 0) >= rows[i]!.wall * SHARE))
  return [
    row(["Step", ...rows.map((r) => r.label)]),
    row(["---", ...rows.map(() => "---:")]),
    ...shown.map((name) =>
      row([
        name,
        ...perRow.map((medians) => {
          const seconds = medians.get(name)
          return seconds === undefined ? "-" : fmt(seconds, 2)
        }),
      ]),
    ),
  ]
}
