import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2463 } from "./diagnostics/server/HAMUR_E2463.ts"
import { HAMUR_E2464 } from "./diagnostics/server/HAMUR_E2464.ts"
import { HAMUR_E2465 } from "./diagnostics/server/HAMUR_E2465.ts"
import { HAMUR_E2466 } from "./diagnostics/server/HAMUR_E2466.ts"

export interface CookieOptions {
  domain?: string
  /** Defaults to `/`. */
  path?: string
  expires?: Date
  /** Seconds. */
  maxAge?: number
  httpOnly?: boolean
  secure?: boolean
  sameSite?: "lax" | "strict" | "none"
  partitioned?: boolean
}

export const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const ATTRIBUTE = /^[\x21-\x3a\x3c-\x7e]+$/
const SAME_SITE = new Map([
  ["lax", "Lax"],
  ["strict", "Strict"],
  ["none", "None"],
])

function decode(value: string): string {
  if (!value.includes("%")) return value
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** RFC 6265 §5.4: each `name=value` pair of a `cookie` header in order, quotes around a value dropped and the value decoded. */
function* cookiePairs(header: string | null): Generator<[name: string, value: string]> {
  if (!header) return
  for (const pair of header.split(";")) {
    const index = pair.indexOf("=")
    if (index === -1) continue
    const name = pair.slice(0, index).trim()
    if (!name) continue
    let value = pair.slice(index + 1).trim()
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1)
    yield [name, decode(value)]
  }
}

/** RFC 6265 §5.4 cookie header: the first pair of a name wins, quotes around a value are dropped. */
export function parseCookies(header: string | null): Record<string, string> {
  const cookies: Record<string, string> = {}
  for (const [name, value] of cookiePairs(header)) {
    if (Object.hasOwn(cookies, name)) continue
    Object.defineProperty(cookies, name, { value, enumerable: true, writable: true, configurable: true })
  }
  return cookies
}

const PREFIX = /^__(host|secure)-/i

/** RFC 6265bis §4.1.3: a browser drops a `__Host-` or `__Secure-` cookie (matched case-insensitively) that breaks these rules, so a write that does is an error. */
function checkPrefix(name: string, options: CookieOptions): void {
  const prefix = PREFIX.exec(name)?.[1]?.toLowerCase()
  if (prefix === "host" && !(options.secure === true && (options.path ?? "/") === "/" && options.domain === undefined))
    throw new DiagnosticError(HAMUR_E2463, { name, needs: 'secure, path "/" and no domain' })
  if (prefix === "secure" && options.secure !== true) throw new DiagnosticError(HAMUR_E2463, { name, needs: "secure" })
}

export function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  if (!TOKEN.test(name)) throw new DiagnosticError(HAMUR_E2464, { name })
  checkPrefix(name, options)
  // A lone surrogate has no UTF-8 form; it is written as U+FFFD, as TextEncoder writes it.
  const parts = [`${name}=${encodeURIComponent(value.toWellFormed())}`]
  if (options.maxAge !== undefined) {
    if (!Number.isFinite(options.maxAge))
      throw new DiagnosticError(HAMUR_E2465, { option: "maxAge", value: options.maxAge })
    parts.push(`Max-Age=${Math.floor(options.maxAge)}`)
  }
  if (options.expires) {
    if (Number.isNaN(options.expires.getTime())) throw new DiagnosticError(HAMUR_E2466, {})
    parts.push(`Expires=${options.expires.toUTCString()}`)
  }
  if (options.domain !== undefined) {
    if (!ATTRIBUTE.test(options.domain))
      throw new DiagnosticError(HAMUR_E2465, { option: "domain", value: `"${options.domain}"` })
    parts.push(`Domain=${options.domain}`)
  }
  const path = options.path ?? "/"
  if (!ATTRIBUTE.test(path)) throw new DiagnosticError(HAMUR_E2465, { option: "path", value: `"${path}"` })
  parts.push(`Path=${path}`)
  if (options.httpOnly) parts.push("HttpOnly")
  if (options.secure) parts.push("Secure")
  if (options.sameSite) {
    const sameSite = typeof options.sameSite === "string" ? SAME_SITE.get(options.sameSite.toLowerCase()) : undefined
    if (!sameSite)
      throw new DiagnosticError(HAMUR_E2465, { option: "sameSite", value: JSON.stringify(options.sameSite) })
    parts.push(`SameSite=${sameSite}`)
  }
  if (options.partitioned) parts.push("Partitioned")
  return parts.join("; ")
}
