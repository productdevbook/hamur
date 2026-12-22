import type { DevtoolsRead } from "./devtools.ts"

/** A read on screen, without its value, which the page's payload holds. */
export type ShownRead = Omit<DevtoolsRead, "data">

let list: ((staleTime: number) => ShownRead[]) | undefined
let staleTimeNow: (() => number) | undefined
let times: Map<string, number> | undefined

/** What holds the reads of the page tells how to list them, and the times of the one before it go. This and the calls below run under `import.meta.dev` only. */
export function setDevReads(source: typeof list): void {
  list = source
  times = undefined
}

/** The `staleTime` of the page on screen. */
export function setDevStaleTime(read: () => number): void {
  staleTimeNow = read
}

/** The reads the page asked for, and those of the document once a navigation or a refresh came after it. */
export const devReads = (): ShownRead[] => list?.(staleTimeNow?.() ?? 0) ?? []

/** Notes how long `run`, sent now for the reads of `key`, takes. */
export function timeDevRead(key: string, run: Promise<unknown>): void {
  const start = performance.now()
  const own = (times ??= new Map())
  const ended = () => void own.set(key, performance.now() - start)
  run.then(ended, ended)
}

/** How long the last request of `key` took. */
export const devReadTime = (key: string): number | undefined => times?.get(key)
