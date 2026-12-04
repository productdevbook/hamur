import type { ParsedAddress } from "./types.ts"

const CONTROL = /[\x00-\x1f\x7f]/
const LOCAL = /^[^\s@<>()[\],;:\\"\x00-\x1f\x7f]+$/
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/
const ATOM = /^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~ ]+$/
const ASCII = /^[\x00-\x7f]*$/
/** RFC 5321 §4.5.3.1: octets of the local part, and of the whole address. */
const MAX_LOCAL = 64
const MAX_ADDRESS = 254
const encoder = new TextEncoder()

/** A domain in its IDNA form, as `URL` writes a host name; undefined when it is not one. */
export function asciiDomain(domain: string): string | undefined {
  if (domain === "" || /[\s/\\?#@:%[\]]/.test(domain)) return undefined
  let host: string
  try {
    host = new URL(`http://${domain}`).hostname
  } catch {
    return undefined
  }
  if (host.length > 253 || host.split(".").some((label) => !LABEL.test(label))) return undefined
  return host
}

function parseBare(text: string): ParsedAddress | undefined {
  const at = text.lastIndexOf("@")
  if (at <= 0) return undefined
  const local = text.slice(0, at)
  if (!LOCAL.test(local) || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return undefined
  const domain = asciiDomain(text.slice(at + 1))
  if (domain === undefined) return undefined
  const address = `${local}@${domain}`
  return encoder.encode(local).length > MAX_LOCAL || encoder.encode(address).length > MAX_ADDRESS
    ? undefined
    : { address }
}

/** `"Ada <ada@x.dev>"`, `"ada@x.dev"` or `{ name?, address }`; undefined for anything else, a CR or LF included. */
export function parseAddress(value: unknown): ParsedAddress | undefined {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const { name, address } = value as { name?: unknown; address?: unknown }
    if (typeof address !== "string" || (name !== undefined && typeof name !== "string")) return undefined
    if (name !== undefined && CONTROL.test(name)) return undefined
    const parsed = parseBare(address)
    if (!parsed) return undefined
    const trimmed = name?.trim()
    return trimmed ? { name: trimmed, address: parsed.address } : parsed
  }
  if (typeof value !== "string" || CONTROL.test(value)) return undefined
  const text = value.trim()
  const angle = /^(.*?)\s*<([^<>]*)>$/s.exec(text)
  if (!angle) return parseBare(text)
  let name = angle[1]!.trim()
  if (name.length >= 2 && name.startsWith('"') && name.endsWith('"')) name = name.slice(1, -1).replace(/\\(.)/g, "$1")
  else if (/[<>"]/.test(name)) return undefined
  const parsed = parseBare(angle[2]!)
  if (!parsed) return undefined
  return name ? { name, address: parsed.address } : parsed
}

/** An address list as given: one address or an array of them. */
export function addressList(value: unknown): unknown[] {
  if (value === undefined) return []
  return Array.isArray(value) ? value : [value]
}

/** True when the local part needs SMTPUTF8. */
export function needsSmtpUtf8(address: ParsedAddress): boolean {
  return !ASCII.test(address.address)
}

/** RFC 5322 phrase for a display name: atoms as they are, other ASCII quoted, the rest left to the encoder. */
export function quotedName(name: string): string {
  if (ATOM.test(name) && !name.startsWith(" ") && !name.endsWith(" ") && !name.includes("  ")) return name
  return `"${name.replace(/(["\\])/g, "\\$1")}"`
}

export function isAscii(text: string): boolean {
  return ASCII.test(text)
}

/** `Ada <ada@x.dev>` for logs and the outbox record; no encoding. */
export function shownAddress(address: ParsedAddress): string {
  return address.name ? `${address.name} <${address.address}>` : address.address
}
