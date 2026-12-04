import { logClient } from "../app/client-log.ts"

declare global {
  interface ImportMeta {
    /** Set by the build's `define`; `undefined` in a file no build touched. */
    readonly deprecations?: boolean
  }
}

export interface DeprecateOptions {
  enabled(): boolean
  write(line: string): void
}

export function createDeprecate(options: DeprecateOptions): (id: string, message: string) => void {
  const written = new Set<string>()
  return (id, message) => {
    if (written.has(id) || !options.enabled()) return
    written.add(id)
    options.write(`[hamur] deprecated: ${message} (${id})`)
  }
}

/** Writes one `console.warn` line per id and process, in dev and in tests, never in a production build. */
export const deprecate: (id: string, message: string) => void = createDeprecate({
  enabled: () => import.meta.deprecations ?? (typeof process !== "undefined" && process.env.NODE_ENV === "test"),
  write: (line) => logClient("warn", line),
})

const warned = new Set<string>()

/** One `console.warn` line per key and process, where `deprecate` writes: in `hamur dev`, in the dev browser and in tests, never in a production build. */
export function warnOnce(key: string, line: string): void {
  if (warned.has(key)) return
  if (!(import.meta.deprecations ?? (typeof process !== "undefined" && process.env.NODE_ENV === "test"))) return
  warned.add(key)
  logClient("warn", line)
}
