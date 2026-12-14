import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2195 } from "../../shared/diagnostics/server/HAMUR_E2195.ts"

const NEWLINE = 10
const encoder = new TextEncoder()
const decoder = new TextDecoder()

/** `<expires ms or 0>\n<bytes>`: the stored form for drivers whose backend has no exact expiry time. */
export function wrap(value: Uint8Array, expires?: number): Uint8Array {
  const header = encoder.encode(`${expires ?? 0}\n`)
  const bytes = new Uint8Array(header.length + value.length)
  bytes.set(header)
  bytes.set(value, header.length)
  return bytes
}

/** Bytes enough for the header: an expiry time in ms has at most 16 digits, then the newline. */
export const HEADER_MAX = 32

function header(bytes: Uint8Array, where: string): { end: number; expires: number } | undefined {
  const end = bytes.indexOf(NEWLINE)
  const expires = end === -1 ? Number.NaN : Number(decoder.decode(bytes.subarray(0, end)))
  if (!Number.isFinite(expires)) throw new DiagnosticError(HAMUR_E2195, { where })
  return expires !== 0 && expires <= Date.now() ? undefined : { end, expires }
}

/** The value of a wrapped item, or `undefined` when it has expired; throws when the bytes are not wrapped. */
export function unwrap(bytes: Uint8Array, where: string): Uint8Array | undefined {
  const found = header(bytes, where)
  return found && bytes.slice(found.end + 1)
}

/** The value's size and expiry time of a wrapped item from its first bytes and its whole stored size; `undefined` when it has expired. */
export function wrappedMeta(
  head: Uint8Array,
  total: number,
  where: string,
): { size: number; expires?: number } | undefined {
  const found = header(head, where)
  if (!found) return undefined
  return { size: total - found.end - 1, ...(found.expires === 0 ? {} : { expires: found.expires }) }
}
