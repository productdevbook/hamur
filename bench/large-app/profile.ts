export interface ProfileNode {
  id: number
  callFrame: { functionName: string; url: string; lineNumber: number; columnNumber?: number; scriptId?: string }
  hitCount?: number
  children?: number[]
}

export interface CpuProfile {
  startTime: number
  endTime?: number
  nodes: ProfileNode[]
  samples: number[]
  timeDeltas: number[]
}

export interface PhaseWindow {
  name: string
  start: number
  ms: number
}

export interface TopFunction {
  name: string
  file: string
  line: number
  ms: number
}

export interface PhaseCut {
  name: string
  start: number
  ms: number
  samples: number
  jsMs: number
  top: TopFunction[]
  profile: CpuProfile
}

export interface ProfileSplit {
  phases: PhaseCut[]
  total: number
  inside: number
}

const NOT_JS = new Set(["(idle)", "(program)", "(root)"])
const TOP = 30

const shown = (value: number) => Number(value.toFixed(1))

/** Cuts a profile at the build phases' windows; times are milliseconds from the profile's `startTime`, a sample lasting until the next one, clipped to the window. */
export function splitProfile(profile: CpuProfile, windows: readonly PhaseWindow[]): ProfileSplit {
  const times: number[] = []
  let at = 0
  for (const delta of profile.timeDeltas) times.push((at += delta) / 1000)
  const last = times[times.length - 1] ?? 0
  for (const window of windows) {
    const end = window.start + window.ms
    if (window.ms > 0 && end > last)
      throw new Error(
        `profile: phase ${window.name} ends at ${shown(end)} ms, after the last sample at ${shown(last)} ms`,
      )
  }
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]))
  const phases: PhaseCut[] = []
  let inside = 0
  for (const window of windows) {
    const end = window.start + window.ms
    const samples: number[] = []
    const deltas: number[] = []
    const byFunction = new Map<string, TopFunction>()
    let jsMs = 0
    let previous = window.start
    for (let i = 0; i < times.length; i++) {
      const time = times[i]!
      const overlap = Math.min(end, times[i + 1] ?? time) - Math.max(window.start, time)
      const here = time >= window.start && time < end
      if (!here && !(overlap > 0)) continue
      const id = profile.samples[i]!
      const frame = nodes.get(id)?.callFrame
      const name = frame?.functionName || "(anonymous)"
      if (here) {
        samples.push(id)
        deltas.push(Math.round((time - previous) * 1000))
        previous = time
      }
      if (overlap > 0 && !NOT_JS.has(name)) {
        jsMs += overlap
        const key = `${name}|${frame?.url}|${frame?.lineNumber}`
        const row = byFunction.get(key) ?? { name, file: frame?.url ?? "", line: (frame?.lineNumber ?? -1) + 1, ms: 0 }
        row.ms += overlap
        byFunction.set(key, row)
      }
    }
    inside += samples.length
    phases.push({
      name: window.name,
      start: window.start,
      ms: window.ms,
      samples: samples.length,
      jsMs,
      top: [...byFunction.values()].sort((a, b) => b.ms - a.ms || a.name.localeCompare(b.name)).slice(0, TOP),
      profile: {
        ...profile,
        startTime: profile.startTime + window.start * 1000,
        endTime: profile.startTime + end * 1000,
        samples,
        timeDeltas: deltas,
      },
    })
  }
  return { phases, total: times.length, inside }
}

const location = (row: TopFunction) =>
  row.file ? `${row.file.replace(/^file:\/\//, "")}:${row.line}` : "[native code]"

/** The markdown of one phase: its window, how much of it is JavaScript, and the functions by self time. */
export function phaseMarkdown(title: string, cut: PhaseCut): string {
  const share = cut.ms > 0 ? (cut.jsMs / cut.ms) * 100 : 0
  return [
    `# ${title}: ${cut.name}`,
    "",
    `Window ${shown(cut.start)} ms to ${shown(cut.start + cut.ms)} ms (${shown(cut.ms)} ms), ${cut.samples} samples.`,
    `JavaScript: ${shown(cut.jsMs)} ms of ${shown(cut.ms)} ms (${share.toFixed(1)} %); the rest is Bun's native build, I/O and waiting, which no JavaScript profile shows.`,
    "",
    `| Self ms | Function | File and line |`,
    `| ---: | --- | --- |`,
    ...cut.top.map((row) => `| ${shown(row.ms)} | \`${row.name}\` | ${location(row)} |`),
    "",
  ].join("\n")
}
