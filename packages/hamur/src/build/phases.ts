import type { BuildTrace } from "./trace.ts"

export type BuildPhase = "scan" | "checks" | "cache" | "client" | "server" | "store" | "prerender" | "trim" | "output"

export interface PhaseTime {
  start: number
  ms: number
}

export const BUILD_PHASES: readonly BuildPhase[] = [
  "scan",
  "checks",
  "cache",
  "client",
  "server",
  "store",
  "prerender",
  "trim",
  "output",
]

const tenth = (value: number) => Math.round(value * 10) / 10

/** The `phase` steps of `trace` as `BuildReport.phases` gives them: milliseconds with one decimal. */
export function phasesOf(trace: BuildTrace): Record<BuildPhase, PhaseTime> {
  const recorded = new Map<string, PhaseTime>()
  for (const event of trace.events())
    if (event.cat === "phase") recorded.set(event.name, { start: tenth(event.ts / 1000), ms: tenth(event.dur / 1000) })
  const phases = {} as Record<BuildPhase, PhaseTime>
  for (const name of BUILD_PHASES) {
    const time = recorded.get(name)
    if (time) phases[name] = time
  }
  return phases
}
