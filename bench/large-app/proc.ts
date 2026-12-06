import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { cpuMicros, processGroup, rssKb } from "./measure.ts"

const read = (pid: number, file: string) => readFileSync(`/proc/${pid}/${file}`, "utf8")

export const cpuOf = (pid: number) => cpuMicros(read(pid, "stat"))
export const rssOf = (pid: number, field: "VmHWM" | "VmRSS") => rssKb(read(pid, "status"), field)

/** Peak RSS of every process in group `group`, summed, in kB. */
export function groupPeakKb(group: number): number {
  let sum = 0
  for (const name of readdirSync("/proc")) {
    if (!/^\d+$/.test(name)) continue
    try {
      if (processGroup(read(Number(name), "stat")) === group) sum += rssOf(Number(name), "VmHWM")
    } catch {}
  }
  return sum
}

/** Starts a new peak for `pid`; false where the kernel does not allow it, and the peak then stays the process's whole-life one. */
export function resetPeak(pid: number): boolean {
  try {
    writeFileSync(`/proc/${pid}/clear_refs`, "5")
    return true
  } catch {
    return false
  }
}
