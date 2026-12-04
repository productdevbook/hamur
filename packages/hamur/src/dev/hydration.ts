import type { WireLogRecord } from "../log/wire.ts"
import { hydrationMessage } from "../shared/hydration.ts"
import { printable } from "./console.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const REMEMBERED = 1_000

/**
 * Prints a page's `hydration` message as `[hamur] hydration mismatch in <component> at <path> (<route>)`, once per
 * component, path and route while the runner lives; a message without the shape of `HydrationMismatch` is dropped.
 */
export function createHydrationPrinter(write: (record: WireLogRecord) => void): (message: unknown) => void {
  const seen = new Set<string>()
  return (raw) => {
    const report = hydrationMessage(raw)
    if (!report) return
    const key = JSON.stringify([report.component, report.path, report.route ?? ""])
    if (seen.has(key)) return
    if (seen.size >= REMEMBERED) seen.clear()
    seen.add(key)
    const msg = diagnostic(
      "HAMUR_W1241",
      `hydration mismatch in ${report.component} at ${report.path}${report.reason ? ` · ${report.reason}` : ""}${report.route ? ` (${report.route})` : ""}`,
    )
    write({ time: Date.now(), level: "warn", msg: printable(msg.replace(/\n/g, " ")), bindings: { name: "hamur" } })
  }
}
