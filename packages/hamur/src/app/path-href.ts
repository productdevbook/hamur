import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W3003 } from "../shared/diagnostics/client/HAMUR_W3003.ts"
import { blockedScheme, slashForm } from "../shared/link-scheme.ts"
import { rerouteOrigin, shownByReroute } from "../shared/reroute-output.ts"
import { logClient } from "./client-log.ts"
import type { RouteLocation } from "./location.ts"
import { partOf } from "./parts.ts"

export const UNBASED = /^(?:\/\/|[^/])/
const warnedSchemes = new Set<string>()

/** `path` under `baseURL`; a target whose scheme `app.linkProtocols` does not list becomes `#`. */
export function withBase(path: string, baseURL: string): string {
  const scheme = blockedScheme(path)
  if (scheme !== undefined) {
    if ((import.meta as { dev?: boolean }).dev && !warnedSchemes.has(scheme)) {
      warnedSchemes.add(scheme)
      logClient("warn", `[hamur] ${diagnostic(HAMUR_W3003, { scheme })}`)
    }
    return "#"
  }
  return UNBASED.test(path) ? path : `${baseURL.replace(/\/+$/, "")}/${path.replace(/^\//, "")}`
}

/** `createHref` for a root without a route table, such as an island's: it takes a path only. */
export function createPathHref(baseURL: string, trailingSlash?: string): (path: string) => string {
  return (path) => shownHref(withBase(path, baseURL), baseURL, trailingSlash)
}

export function shownHref(based: string, baseURL: string, trailingSlash?: string, origin?: string): string {
  const href = shownByReroute(based, baseURL, origin ?? rerouteOrigin())
  return trailingSlash === "always" ? slashed(href, baseURL) : href
}

function slashed(href: string, baseURL: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href
  const [, path, rest] = /^([^?#]*)(.*)$/s.exec(href)!
  return `${slashForm(path!, baseURL) ?? path}${rest}`
}

/** The `href` of an island's root, which holds no route table: a location's path, then `href`, or `withBase` without one. A named route throws what `named` makes. */
export function islandHref(
  { href, baseURL }: { href?(path: string): string; baseURL: string },
  named: (name: string) => Error,
): (to: string | RouteLocation) => string {
  return (to) => {
    const path = typeof to === "string" ? to : partOf("pathTarget")(to, named)
    return href ? href(path) : withBase(path, baseURL)
  }
}
