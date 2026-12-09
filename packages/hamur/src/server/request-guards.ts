import { createError } from "../app/error.ts"
import { parseAcceptHeader, safeRelativePath, type AcceptEntry } from "../shared/static.ts"
import type { HandlerMethod } from "../runtime/function.ts"
import type { HamurEvent } from "./event.ts"
import { assertStaticRead, requestHeaders } from "./static-guard.ts"
import { getRequestURL, sendRedirect } from "./utils.ts"

const HEADERS = { type: "accept", language: "accept-language", encoding: "accept-encoding" } as const

/** How well `range` covers `candidate` for `kind`: 2 exact, 1 a wildcard of the type or a language prefix, 0 `*`, -1 not at all. */
function specificity(kind: keyof typeof HEADERS, range: string, candidate: string): number {
  if (range === candidate) return 2
  if (range === "*" || (kind === "type" && range === "*/*")) return 0
  if (kind === "type") return range.endsWith("/*") && candidate.startsWith(range.slice(0, -1)) ? 1 : -1
  return kind === "language" && candidate.startsWith(`${range}-`) ? 1 : -1
}

function qualityOf(kind: keyof typeof HEADERS, entries: AcceptEntry[], candidate: string): number {
  let best = -1
  let quality = kind === "encoding" && candidate === "identity" ? 1 : 0
  for (const { range, q } of entries) {
    const found = specificity(kind, range, candidate)
    if (found <= best) continue
    best = found
    quality = q
  }
  return quality
}

/**
 * The best of `supported` for the request's `Accept`, `Accept-Language` or `Accept-Encoding` by q-value; a wildcard
 * counts, `q=0` excludes, a tie keeps the order of `supported`. An absent header accepts everything; `fallback` when none fits.
 */
export function accepts(
  event: HamurEvent,
  kind: "type" | "language" | "encoding",
  supported: string[],
  fallback?: string,
): string | undefined {
  assertStaticRead(event, `the header ${JSON.stringify(HEADERS[kind])}`)
  const header = requestHeaders(event.request).get(HEADERS[kind])
  if (header === null) return supported[0] ?? fallback
  if (header.trim() === "") {
    // RFC 9110 §12.5.3: an empty Accept-Encoding asks for no content coding.
    if (kind === "encoding") return supported.find((candidate) => candidate.toLowerCase() === "identity") ?? fallback
    return supported[0] ?? fallback
  }
  const entries = parseAcceptHeader(header)
  let chosen: string | undefined
  let top = 0
  for (const candidate of supported) {
    const quality = qualityOf(kind, entries, candidate.toLowerCase())
    if (quality > top) {
      chosen = candidate
      top = quality
    }
  }
  return chosen ?? fallback
}

/** Throws 405 with `Allow` unless the request's method is one of `methods`; `GET` allows `HEAD` too unless `allowHead` is false, and `"*"` allows any. */
export function assertMethod(
  event: HamurEvent,
  methods: HandlerMethod | HandlerMethod[],
  { allowHead = true }: { allowHead?: boolean } = {},
): void {
  const allowed = new Set((Array.isArray(methods) ? methods : [methods]).map((method) => method.toUpperCase()))
  if (allowed.has("*")) return
  if (allowHead && allowed.has("GET")) allowed.add("HEAD")
  if (allowed.has(event.method.toUpperCase())) return
  event.response.headers.set("allow", [...allowed].join(", "))
  throw createError({ status: 405 })
}

/** Throws 415 unless the request's media type, without parameters and case, is one of `types`. */
export function requireContentType(event: HamurEvent, types: string[]): void {
  const given = event.request.headers.get("content-type")?.split(";")[0]!.trim().toLowerCase()
  if (given !== undefined && types.some((type) => type.toLowerCase() === given)) return
  throw createError({ status: 415, message: `Content-Type must be one of ${types.join(", ")}` })
}

/** The path (and query) of a `Referer` on the public origin; undefined for any other, a protocol-relative path and a backslash. */
function samePlace(event: HamurEvent, referer: string | null, allowQuery: boolean): string | undefined {
  if (referer === null || referer.includes("\\")) return undefined
  let url: URL
  try {
    url = new URL(referer)
  } catch {
    return undefined
  }
  if (url.origin !== getRequestURL(event).origin || url.pathname.startsWith("//")) return undefined
  return url.pathname + (allowQuery ? url.search : "")
}

/** A redirect to the request's same-origin `Referer`, else to `fallback`; the query is dropped unless `allowQuery`. */
export function redirectBack(
  event: HamurEvent,
  {
    fallback = "/",
    allowQuery = false,
    status = 303,
  }: { fallback?: string; allowQuery?: boolean; status?: number } = {},
): Response {
  return sendRedirect(event, samePlace(event, event.request.headers.get("referer"), allowQuery) ?? fallback, status)
}

/** True when `segment` is a relative path static serving would not refuse: no `..` (also encoded), absolute path, NUL, `\` or empty part. */
export function isSafePath(segment: string): boolean {
  return safeRelativePath(segment) !== undefined
}

/** `base` and `parts` joined with `/`; throws 400 `Unsafe path segment` for a part `isSafePath` refuses. */
export function joinSafe(base: string, ...parts: string[]): string {
  for (const part of parts) if (!isSafePath(part)) throw createError({ status: 400, message: "Unsafe path segment" })
  if (base === "") return parts.join("/")
  return [base.replace(/\/+$/, ""), ...parts].join("/")
}
