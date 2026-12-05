export type BuildPhase = "scan" | "checks" | "cache" | "client" | "server" | "store" | "prerender" | "output"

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
  "output",
]

const tenth = (value: number) => Math.round(value * 10) / 10

/** Writes `name` from two `performance.now()` readings; one reading is a phase that did not run. */
export function setPhase(phases: Partial<Record<BuildPhase, PhaseTime>>, name: BuildPhase, from: number, to = from) {
  phases[name] = { start: tenth(from), ms: tenth(to - from) }
}
