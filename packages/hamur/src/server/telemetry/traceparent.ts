/** A `traceparent` read per W3C Trace Context Level 1. */
export interface TraceParent {
  traceId: string
  parentId: string
  sampled: boolean
}

const VERSION_00 = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/
const LATER_VERSION = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})(?:-|$)/
const ZERO_TRACE = "0".repeat(32)
const ZERO_SPAN = "0".repeat(16)
const MAX_TRACESTATE_MEMBERS = 32
const MAX_TRACESTATE_LENGTH = 512

/** Version `00` must match exactly; a higher version (not `ff`) is read from its first four fields; anything else is `undefined`. */
export function parseTraceparent(value: string | null): TraceParent | undefined {
  if (value === null) return undefined
  const header = value.trim()
  const exact = VERSION_00.exec(header)
  const later = exact ? null : LATER_VERSION.exec(header)
  if (!exact && (!later || later[1] === "00" || later[1] === "ff")) return undefined
  const [traceId = "", parentId = "", flags = ""] = exact ? exact.slice(1) : later!.slice(2)
  if (traceId === ZERO_TRACE || parentId === ZERO_SPAN) return undefined
  return { traceId, parentId, sampled: (Number.parseInt(flags, 16) & 1) === 1 }
}

/** Kept as received with at most 32 members and 512 characters, else dropped. */
export function parseTracestate(value: string | null): string | undefined {
  if (value === null) return undefined
  const header = value.trim()
  if (!header || header.length > MAX_TRACESTATE_LENGTH) return undefined
  const members = header.split(",").filter((member) => member.trim() !== "")
  return members.length > MAX_TRACESTATE_MEMBERS ? undefined : header
}

export function formatTraceparent(traceId: string, spanId: string, sampled: boolean): string {
  return `00-${traceId}-${spanId}-${sampled ? "01" : "00"}`
}
