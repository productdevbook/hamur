import { rewriteTarget, stripBase } from "./url.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2469 } from "./diagnostics/server/HAMUR_E2469.ts"

export type RerouteResult = string | URL | void | null | undefined

/** The exports of `app/reroute.ts`. */
export interface Reroute {
  input?(url: URL): RerouteResult | Promise<RerouteResult>
  output?(url: URL): RerouteResult
}

let current: Reroute | undefined

/** Called by `#hamur/reroute` with the module of `app/reroute.ts`. */
export function setReroute(reroute: Reroute | undefined): void {
  current = reroute
}

export function getReroute(): Reroute | undefined {
  return current
}

const ABSOLUTE = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i

/** The app path (below `baseURL`, with its query) a reroute function returned, or undefined for nothing; a URL or an absolute string must be on `origin`. */
export function reroutePath(
  result: RerouteResult,
  origin: string,
  baseURL: string,
  kind: "input" | "output",
): string | undefined {
  if (result === undefined || result === null || result === "") return undefined
  if (typeof result === "string" && !ABSOLUTE.test(result)) return result
  const url = typeof result === "string" ? new URL(result) : result
  if (url.origin !== origin)
    throw new DiagnosticError(HAMUR_E2469, { kind, href: url.href, problem: "is not on this origin" })
  const path = stripBase(url.pathname, baseURL)
  if (path === undefined)
    throw new DiagnosticError(HAMUR_E2469, { kind, href: url.href, problem: `is outside app.baseURL ${baseURL}` })
  return `${path}${url.search}`
}

/** What `input` returns for a copy of the URL asked for: the app path to render, or undefined. */
export function rerouteInput(url: URL, baseURL: string): string | undefined | Promise<string | undefined> {
  const input = current?.input
  if (!input) return undefined
  const result = input(new URL(url))
  return result instanceof Promise
    ? result.then((value) => reroutePath(value, url.origin, baseURL, "input"))
    : reroutePath(result, url.origin, baseURL, "input")
}

/** `href`, an app path under `baseURL` with its query and hash, as `output` wants it shown; `href` as it is for any other target. */
export function rerouteOutput(href: string, baseURL: string, origin: string): string {
  const output = current?.output
  if (!output || !/^\/(?![\\/])/.test(href)) return href
  const [, pathname, search = "", hash = ""] = /^([^?#]*)(\?[^#]*)?(#.*)?$/s.exec(href)!
  const below = stripBase(pathname!, baseURL)
  if (below === undefined) return href
  const path = reroutePath(output(new URL(`${below}${search}`, origin)), origin, "/", "output")
  if (path === undefined) return href
  return `${baseURL.replace(/\/+$/, "")}${rewriteTarget(path)}${hash}`
}

/** The origin `output` sees when its caller names none: the page's on the client, a stand-in elsewhere. A server render names its request's. */
export function rerouteOrigin(): string {
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin
  return origin && origin !== "null" ? origin : "http://localhost"
}
