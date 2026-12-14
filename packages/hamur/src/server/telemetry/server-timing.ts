import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2422 } from "../../shared/diagnostics/server/HAMUR_E2422.ts"
import { HAMUR_E2423 } from "../../shared/diagnostics/server/HAMUR_E2423.ts"
import { eventInternals, type HamurEvent } from "../event.ts"

export const MAX_TIMING_ENTRIES = 20
const NAME = /^[A-Za-z0-9_-]{1,32}$/

/** The entries of one answer's `Server-Timing` header, in the order they were added; present only while the feature is on. */
export interface ServerTiming {
  entries: string[]
}

/** `HAMUR_SERVER_TIMING`: `1`/`true` on, `0`/`false` off; anything else keeps the config. */
export function resolveServerTiming(setting: boolean | undefined, env: string | undefined): boolean {
  const value = env?.trim().toLowerCase()
  if (value === "1" || value === "true") return true
  if (value === "0" || value === "false") return false
  return setting === true
}

const ms = (duration: number) => (Math.round(duration * 10) / 10).toFixed(1)

// a header value is a ByteString without control characters, so anything else would make the answer throw
const quoted = (text: string) => `"${text.replace(/[\\"]/g, "\\$&").replace(/[^\x20-\x7e]/g, "?")}"`

function entry(name: string, duration: number | undefined, description: string | undefined): string {
  return `${name}${duration === undefined ? "" : `;dur=${ms(duration)}`}${description === undefined ? "" : `;desc=${quoted(description)}`}`
}

/** Starts the event's list; the handler calls it for each request while the feature is on. */
export function startServerTiming(event: HamurEvent): void {
  eventInternals(event).timing = { entries: [] }
}

/** One of Hamur's own entries; never capped. */
export function addServerTiming(
  event: HamurEvent,
  name: string,
  duration: number | undefined,
  description?: string,
): void {
  eventInternals(event).timing?.entries.push(entry(name, duration, description))
}

/** An entry of the app's on this answer's `Server-Timing` header; a no-op when the feature is off. */
export function setServerTiming(event: HamurEvent, name: string, duration: number, description?: string): void {
  const timing = eventInternals(event).timing
  if (!timing) return
  if (typeof name !== "string" || !NAME.test(name))
    throw new DiagnosticError(HAMUR_E2422, { pattern: String(NAME), got: JSON.stringify(name) })
  if (typeof duration !== "number" || !Number.isFinite(duration))
    throw new DiagnosticError(HAMUR_E2423, { got: String(duration) })
  if (timing.entries.length >= MAX_TIMING_ENTRIES) return
  timing.entries.push(entry(name, duration, description === undefined ? undefined : String(description)))
}

/** The header value: an existing `Server-Timing` of the answer first, then the entries. */
export function serverTimingValue(event: HamurEvent, existing: string | null): string | undefined {
  const entries = eventInternals(event).timing?.entries
  if (!entries?.length) return undefined
  const value = entries.join(", ")
  return existing ? `${existing}, ${value}` : value
}
