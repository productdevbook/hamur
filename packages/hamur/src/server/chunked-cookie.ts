import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2288 } from "../shared/diagnostics/texts/server.ts"
import { deleteCookie, setCookie } from "./cookie.ts"
import { parseCookies, serializeCookie, type CookieOptions } from "../shared/cookie.ts"
import { inputOf, type HamurEvent } from "./event.ts"
import { assertStaticRead, requestHeaders } from "./static-guard.ts"

const CHUNK_LIMIT = 4096
const CHUNKED_LIMIT = 6144
const MARKER = /^chunks-([1-9]\d?)$/

function chunkIndexes(event: HamurEvent, name: string): number[] {
  const found = new Set<number>()
  const read = (candidate: string) => {
    if (!candidate.startsWith(`${name}.`)) return
    const rest = candidate.slice(name.length + 1)
    if (/^[01]$/.test(rest)) found.add(Number(rest))
  }
  for (const key of Object.keys(parseCookies(requestHeaders(inputOf(event)).get("cookie")))) read(key)
  for (const line of event.response.headers.getSetCookie()) read(line.slice(0, Math.max(line.indexOf("="), 0)).trim())
  return [...found].sort((a, b) => a - b)
}

function splitEncoded(encoded: string, capacity: number): string[] {
  const parts: string[] = []
  for (let start = 0; start < encoded.length;) {
    let end = Math.min(start + capacity, encoded.length)
    if (end < encoded.length) {
      if (encoded[end - 1] === "%") end -= 1
      else if (encoded[end - 2] === "%") end -= 2
      // A UTF-8 continuation byte: a chunk ending inside a character would not decode.
      while (/^%[89AB]/.test(encoded.slice(end, end + 2))) end -= 3
    }
    parts.push(encoded.slice(start, end))
    start = end
  }
  return parts
}

/**
 * A value whose `name=value` passes 4096 bytes is written as `name=chunks-<n>` and `name.0` … `name.<n-1>`; the
 * four cookies' `name=value` bytes add up to at most 6144 (2 chunks), else `TypeError`. A smaller value is one plain cookie, unless it looks like a marker (`chunks-<n>`), which is chunked so that it reads back.
 * Chunks of an earlier value that this one no longer needs are deleted.
 */
export function setChunkedCookie(event: HamurEvent, name: string, value: string, options?: CookieOptions): void {
  if (options && "signed" in options && (options as { signed?: unknown }).signed !== undefined)
    throw new DiagnosticError(HAMUR_E2288, { name })
  const encoded = encodeURIComponent(value.toWellFormed())
  const tooBig = () =>
    new TypeError(`cookie "${name}" would need more than ${CHUNKED_LIMIT} bytes; keep the data in a session store`)
  let parts: string[] = []
  const looksLikeMarker = MARKER.test(value)
  if (looksLikeMarker || name.length + 1 + encoded.length > CHUNK_LIMIT) {
    const least = looksLikeMarker && name.length + 1 + encoded.length <= CHUNK_LIMIT ? 1 : 2
    const floor = name.length + 1 + "chunks-2".length + least * (name.length + 3) + encoded.length
    if (floor > CHUNKED_LIMIT) throw tooBig()
    parts = splitEncoded(encoded, CHUNK_LIMIT - name.length - 3)
    const total =
      name.length +
      1 +
      `chunks-${parts.length}`.length +
      parts.reduce((sum, part, index) => sum + `${name}.${index}=${part}`.length, 0)
    if (parts.length > 2 || total > CHUNKED_LIMIT) throw tooBig()
  }
  serializeCookie(name, "", options)
  const surplus = chunkIndexes(event, name).filter((index) => index >= parts.length)
  if (!parts.length) setCookie(event, name, value, options)
  else {
    setCookie(event, name, `chunks-${parts.length}`, options)
    parts.forEach((part, index) => setCookie(event, `${name}.${index}`, decodeURIComponent(part), options))
  }
  for (const index of surplus) deleteCookie(event, `${name}.${index}`, options)
}

/** The value `setChunkedCookie` wrote, or `undefined` when it is missing, a chunk is missing, or a chunk beyond the marker's count exists. A cookie that is not a marker is returned as it is. */
export function getChunkedCookie(event: HamurEvent, name: string): string | undefined {
  assertStaticRead(event, `the cookie ${JSON.stringify(name)}`)
  const header = requestHeaders(inputOf(event)).get("cookie")
  if (!header) return undefined
  const cookies = parseCookies(header)
  if (!Object.hasOwn(cookies, name)) return undefined
  const value = cookies[name]!
  const count = MARKER.exec(value)?.[1]
  if (count === undefined) return value
  const n = Number(count)
  if (n > 2 || Object.hasOwn(cookies, `${name}.${n}`)) return undefined
  let joined = ""
  for (let index = 0; index < n; index += 1) {
    const key = `${name}.${index}`
    if (!Object.hasOwn(cookies, key)) return undefined
    joined += cookies[key]
  }
  return joined
}

/** Deletes the cookie and every chunk the request carries or this response set. */
export function deleteChunkedCookie(
  event: HamurEvent,
  name: string,
  options?: Omit<CookieOptions, "maxAge" | "expires">,
): void {
  deleteCookie(event, name, options)
  for (const index of chunkIndexes(event, name)) deleteCookie(event, `${name}.${index}`, options)
}
