import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2318 } from "./diagnostics/server/HAMUR_E2318.ts"
import { HAMUR_E2319 } from "./diagnostics/server/HAMUR_E2319.ts"
import { HAMUR_E2320 } from "./diagnostics/server/HAMUR_E2320.ts"
import { HAMUR_E2321 } from "./diagnostics/server/HAMUR_E2321.ts"

export interface IPRestrictionOptions {
  /** Ranges that may pass (`10.0.0.0/8`, `2001:db8::/32`, or one address); omit it to allow every address the deny list passes. */
  allow?: string[]
  /** Ranges refused before `allow` is read. */
  deny?: string[]
}

interface Range {
  bytes: number[]
  bits: number
}

export interface IPRestrictionPlan {
  allow?: Range[]
  deny: Range[]
}

const DECIMAL = /^(?:0|[1-9]\d{0,2})$/
const HEX_GROUP = /^[0-9A-Fa-f]{1,4}$/

function parseIPv4(text: string): number[] | undefined {
  const parts = text.split(".")
  if (parts.length !== 4) return undefined
  const bytes: number[] = []
  for (const part of parts) {
    if (!DECIMAL.test(part) || Number(part) > 255) return undefined
    bytes.push(Number(part))
  }
  return bytes
}

/** RFC 4291 §2.2: eight groups, one `::` for one or more zero groups, an IPv4 tail in the last 32 bits; no zone. */
function parseIPv6(text: string): number[] | undefined {
  const halves = text.split("::")
  if (halves.length > 2) return undefined
  const groups = (half: string) => (half === "" ? [] : half.split(":"))
  const head = groups(halves[0]!)
  const tail = halves.length === 2 ? groups(halves[1]!) : []
  const last = halves.length === 2 ? tail : head
  let ipv4: number[] = []
  if (last.at(-1)?.includes(".")) {
    const parsed = parseIPv4(last.pop()!)
    if (!parsed) return undefined
    ipv4 = parsed
  }
  if (![...head, ...tail].every((group) => HEX_GROUP.test(group))) return undefined
  const count = head.length + tail.length + ipv4.length / 2
  if (halves.length === 2 ? count > 7 : count !== 8) return undefined
  const words = [...head, ...Array.from({ length: 8 - count }, () => "0"), ...tail].map((group) =>
    Number.parseInt(group, 16),
  )
  return [...words.flatMap((word) => [word >> 8, word & 0xff]), ...ipv4]
}

/** The first 12 bytes of `::ffff:0:0/96`. */
const MAPPED = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff]

/** 16 bytes; an IPv4 address is held as `::ffff:a.b.c.d`, so every spelling in `::ffff:0:0/96` compares as the IPv4 address it is. */
export function parseAddress(text: string): number[] | undefined {
  if (text.includes(":")) return parseIPv6(text)
  const ipv4 = parseIPv4(text)
  return ipv4 && [...MAPPED, ...ipv4]
}

/**
 * What a limit counts a client address under: an IPv4 address, also one written as IPv4-mapped IPv6, or the /64 of an IPv6 address,
 * since one client has every address of its /64. Brackets, a port and a zone are left out; text that is no address stays as it is.
 */
export function addressKey(address: string): string {
  const bytes = parseAddress(
    address
      .replace(/^\[([^\]]*)\](?::\d+)?$/, "$1")
      .replace(/^(\d+(?:\.\d+){3}):\d+$/, "$1")
      .replace(/%.*$/, ""),
  )
  if (!bytes) return address
  if (MAPPED.every((byte, index) => bytes[index] === byte)) return bytes.slice(12).join(".")
  const groups = [0, 2, 4, 6].map((index) => ((bytes[index]! << 8) | bytes[index + 1]!).toString(16))
  return `${groups.join(":")}::/64`
}

function parseRange(text: unknown): Range | undefined {
  if (typeof text !== "string") return undefined
  const slash = text.indexOf("/")
  const written = slash === -1 ? text : text.slice(0, slash)
  const bytes = parseAddress(written)
  if (!bytes) return undefined
  if (slash === -1) return { bytes, bits: 128 }
  const ipv4 = !written.includes(":")
  const prefix = text.slice(slash + 1)
  if (!DECIMAL.test(prefix) || Number(prefix) > (ipv4 ? 32 : 128)) return undefined
  return { bytes, bits: Number(prefix) + (ipv4 ? 96 : 0) }
}

export function contains(range: Range, address: number[]): boolean {
  const whole = range.bits >> 3
  for (let i = 0; i < whole; i++) if (range.bytes[i] !== address[i]) return false
  const rest = range.bits & 7
  if (rest === 0) return true
  const mask = (0xff << (8 - rest)) & 0xff
  return (range.bytes[whole]! & mask) === (address[whole]! & mask)
}

/** True when `ip` lies in `cidr`; an address that does not parse is in no range. A `cidr` that does not parse throws. */
export function isIPInRange(ip: string, cidr: string): boolean {
  const range = parseRange(cidr)
  if (!range) throw new DiagnosticError(HAMUR_E2318, { place: "isIPInRange", range: String(JSON.stringify(cidr)) })
  const address = typeof ip === "string" ? parseAddress(ip) : undefined
  return address !== undefined && contains(range, address)
}

/** The parsed lists, or a `DiagnosticError` with the message the step and the rule (at load) report. */
export function ipRestrictionPlan(options: IPRestrictionOptions): IPRestrictionPlan {
  if (typeof options !== "object" || options === null || (options.allow === undefined && options.deny === undefined))
    throw new DiagnosticError(HAMUR_E2319, {})
  const ranges = (key: "allow" | "deny", list: unknown): Range[] => {
    if (!Array.isArray(list)) throw new DiagnosticError(HAMUR_E2320, { key })
    return list.map((entry) => {
      const range = parseRange(entry)
      if (!range)
        throw new DiagnosticError(HAMUR_E2318, { place: "ipRestriction", range: String(JSON.stringify(entry)) })
      return range
    })
  }
  if (Array.isArray(options.allow) && options.allow.length === 0) throw new DiagnosticError(HAMUR_E2321, {})
  return {
    deny: options.deny === undefined ? [] : ranges("deny", options.deny),
    ...(options.allow === undefined ? {} : { allow: ranges("allow", options.allow) }),
  }
}
