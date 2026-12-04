import type { SlowKind } from "../app/dev-warn.ts"

/** A navigation to a page with `meta.instant` that waits longer than this, with nothing to show, warns. */
export const INSTANT_BLOCK_MS = 200

const seconds = (ms: number): string => String(Math.round(ms) / 1000)

/** `loader of blog-slug is still running after 4 s (/blog/x)`; the other kinds read `middleware auth`, `plugin session`, `async data user`. */
export function slowMessage(kind: SlowKind, name: string, ms: number, where: string | undefined): string {
  return `${kind === "loader" ? "loader of" : kind} ${name} is still running after ${seconds(ms)} s${where === undefined ? "" : ` (${where})`}`
}

export function outletMessage(parent: string, child: string): string {
  return `Route "${parent}" rendered no Outlet; "${child}" is not shown`
}

export function instantMessage(path: string, ms: number, file: string | undefined): string {
  return `${path} blocked ${Math.round(ms)} ms${file === undefined ? "" : ` on ${file}`}`
}

/** A `slow` for `DevWarnings`: one timer per call, cleared when the call settles. */
export function createSlowWatch(
  ms: number,
  warn: (message: string) => void,
): <T>(kind: SlowKind, name: string, where: string | undefined, work: () => T) => T {
  return (kind, name, where, work) => {
    const timer = setTimeout(() => warn(slowMessage(kind, name, ms, where)), ms)
    const stop = () => clearTimeout(timer)
    let result: ReturnType<typeof work>
    try {
      result = work()
    } catch (error) {
      stop()
      throw error
    }
    if (result instanceof Promise) result.then(stop, stop)
    else stop()
    return result
  }
}
