import { stripBase } from "./strip-base.ts"

import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2169 } from "./diagnostics/server/HAMUR_E2169.ts"
import { HAMUR_E2475 } from "./diagnostics/server/HAMUR_E2475.ts"
import { HAMUR_E2476 } from "./diagnostics/server/HAMUR_E2476.ts"

export { stripBase }

/** The values of `app.trailingSlash`. */
export const TRAILING_SLASH = ["ignore", "redirect", "always", "strict"] as const
export type TrailingSlash = (typeof TRAILING_SLASH)[number]

/** `pathname` with the slash `app.trailingSlash: "always"` wants, or undefined for the root, a file-like path, `/_hamur/` and a path that has it. */
export function slashForm(pathname: string, baseURL: string): string | undefined {
  const path = stripBase(pathname, baseURL)
  if (
    path === undefined ||
    path.length < 2 ||
    path.endsWith("/") ||
    path.startsWith("/_hamur/") ||
    path.lastIndexOf(".") > path.lastIndexOf("/")
  )
    return undefined
  return `${pathname}/`
}

/** The other form of `pathname` where `app.trailingSlash` answers it with a redirect; undefined for a path in the right form. */
export function redirectedForm(pathname: string, baseURL: string, trailingSlash: TrailingSlash): string | undefined {
  if (trailingSlash === "always") return slashForm(pathname, baseURL)
  if (trailingSlash !== "redirect") return undefined
  const below = stripBase(pathname, baseURL)
  return below !== undefined && below.length > 1 && below.endsWith("/") ? pathname.slice(0, -1) : undefined
}

import { codedError, type HamurError } from "../app/error.ts"
import { HAMUR_E3015 } from "./diagnostics/client/HAMUR_E3015.ts"
import { fill } from "./diagnostics/row.ts"

const SCHEME = /^[A-Za-z][A-Za-z\d+.-]*:/

export const DEFAULT_LINK_PROTOCOLS: readonly string[] = ["http", "https", "mailto", "tel", "sms"]

let linkProtocols: ReadonlySet<string> = new Set(DEFAULT_LINK_PROTOCOLS)

/** Config `app.linkProtocols`, set by the client entry and `createAppHandler`. */
export function setLinkProtocols(protocols: readonly string[] = DEFAULT_LINK_PROTOCOLS): void {
  linkProtocols = new Set(protocols.map((protocol) => protocol.toLowerCase()))
}

/** The scheme of a target as the browser's URL parser reads it, lower-cased and without `:`; `undefined` for a path. */
export function linkScheme(to: string): string | undefined {
  const first = to.charCodeAt(0)
  if (first === 0x2f || first === 0x3f || first === 0x23) return undefined
  return SCHEME.exec(cleanTarget(to))?.[0].slice(0, -1).toLowerCase()
}

/** The scheme of `to` when `app.linkProtocols` does not list it. */
export function blockedScheme(to: string): string | undefined {
  const scheme = linkScheme(to)
  return scheme !== undefined && !linkProtocols.has(scheme) ? scheme : undefined
}

/** Throws `HamurError` 400 for a target whose scheme `app.linkProtocols` does not list. */
export function assertLinkProtocol(to: string): void {
  const scheme = blockedScheme(to)
  if (scheme !== undefined) throw blockedTargetError(scheme)
}

/** A rejected promise carrying that `HamurError` for a string target `assertLinkProtocol` refuses; `undefined` otherwise. */
export function rejectBlockedTarget(to: unknown): Promise<never> | undefined {
  if (typeof to !== "string") return undefined
  const scheme = blockedScheme(to)
  return scheme === undefined ? undefined : Promise.reject(blockedTargetError(scheme))
}

function blockedTargetError(scheme: string): HamurError {
  return codedError(HAMUR_E3015.code, { status: 400, message: fill(HAMUR_E3015.code, HAMUR_E3015.message, { scheme }) })
}

/**
 * A redirect target as it is sent: tab, CR and LF removed and outer C0 controls and spaces trimmed (the URL parser
 * drops them too), a leading run of `/` and `\` collapsed to one `/` so a path stays on this origin, and only
 * `http://` and `https://` accepted as a scheme. Throws a TypeError for any other scheme and for `http:` or `https:`
 * without `//` (a malformed absolute target).
 */
export function redirectTarget(to: string): string {
  const cleaned = cleanTarget(to)
  const scheme = hasScheme(to, cleaned)
  if (scheme === "malformed") throw malformedTargetError(to)
  if (!scheme) return cleaned.replace(/^[\\/]{2,}/, "/")
  return cleaned
}

/** `to` as a `Location` header carries it: the characters outside ASCII percent-encoded, everything else as written. */
export function locationValue(to: string): string {
  return to.toWellFormed().replace(/[^\x00-\x7f]+/g, (run) => encodeURI(run))
}

/** A copy of `headers` with `to` as its `Location`. */
export function locationHeaders(to: string, headers?: HeadersInit): Headers {
  const sent = new Headers(headers)
  sent.set("location", locationValue(to))
  return sent
}

function cleanTarget(to: string): string {
  return to.replace(/[\t\n\r]/g, "").replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "")
}

function hasScheme(to: string, cleaned: string): boolean | "malformed" {
  const scheme = SCHEME.exec(cleaned)?.[0].toLowerCase()
  if (scheme === undefined) return false
  if (scheme !== "http:" && scheme !== "https:") {
    throw new DiagnosticError(HAMUR_E2475, { to: JSON.stringify(to), scheme })
  }
  // `http:evil.com` is a path to a parser on an http: page but host evil.com to a browser on https:
  return /^https?:\/\//i.test(cleaned) ? true : "malformed"
}

function malformedTargetError(to: string): TypeError {
  return new TypeError(
    `Redirect target ${JSON.stringify(to)} has a scheme but no "//"; write the full URL, https://host/path`,
  )
}

export function externalTargetError(to: string): TypeError {
  return new TypeError(
    `Navigation to ${JSON.stringify(to)} leaves the app's origin; pass { external: true } to allow it`,
  )
}

/**
 * A `redirect()` or navigator target: cleaned as in `redirectTarget`; a scheme `app.linkProtocols` does
 * not list throws `HamurError` 400, a listed one other than `http:`/`https:` is external. A scheme-less target
 * starting with `\` or a run of two or more `/`/`\` is protocol-relative: it throws without `external`, and is written
 * `//<rest>` with it. An absolute URL is returned for `isExternal`. A malformed absolute target (`http:evil.com`) is
 * external without `external` and refused with it.
 */
export function appTarget(to: string, external: boolean): string {
  const cleaned = cleanTarget(to)
  const scheme = SCHEME.exec(cleaned)?.[0].slice(0, -1).toLowerCase()
  if (scheme !== undefined) {
    if (!linkProtocols.has(scheme)) throw blockedTargetError(scheme)
    if (scheme !== "http" && scheme !== "https") {
      if (!external) throw externalTargetError(to)
      return cleaned
    }
    if (/^https?:\/\//i.test(cleaned)) return cleaned
    throw external || /^https?:$/i.test(cleaned) ? malformedTargetError(to) : externalTargetError(to)
  }
  const run = /^[\\/]+/.exec(cleaned)?.[0]
  if (run === undefined || run === "/") return cleaned
  if (!external) throw externalTargetError(to)
  return `//${cleaned.slice(run.length)}`
}

/** A rewrite target as it is used, cleaned as in `redirectTarget`; one that does not start with a single `/` (a scheme, `//host`, `/\host`, a relative path) throws. */
export function rewriteTarget(to: string): string {
  const cleaned = cleanTarget(to)
  if (!/^\/(?![\\/])/.test(cleaned)) throw new DiagnosticError(HAMUR_E2476, { to })
  return cleaned
}

/** `base` is an origin or an absolute URL on it; a `file://` page has the opaque origin `"null"`, so the client passes its URL. */
export function isExternal(to: string, base: string): boolean {
  const at = new URL(base)
  return new URL(to, at).origin !== at.origin
}

/**
 * Throws when a wildcard redirect or proxy target names a host but no `/`, `?` or `#` after the host before `**`:
 * `https://a.b**` could be pointed at `a.b@evil.com`. A proxy target names a host protocol-relative too (`//a.b`,
 * `\\a.b`, `/\a.b`), since the proxy resolves it as written; a redirect target collapses that run to a path.
 */
export function assertWildcardHost(to: string, kind: "Redirect" | "Proxy" = "Redirect"): void {
  const at = to.indexOf("**")
  if (at === -1) return
  const raw = cleanTarget(to.slice(0, at))
  const prefix = redirectTarget(raw)
  const open = SCHEME.test(prefix)
    ? !/^https?:\/\/[^/?#\\]+[/?#]/i.test(prefix)
    : kind === "Proxy" && /^[\\/]{2}/.test(raw) && !/^[\\/]+[^/?#\\]+[/?#]/.test(raw)
  if (open) {
    throw new DiagnosticError(HAMUR_E2169, { kind, to: JSON.stringify(to) })
  }
}
