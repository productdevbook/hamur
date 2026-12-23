import { diagnostic, type RouteRecord } from "hamur/kit"
import type { ResolvedPolarOptions } from "../options.ts"
import { HAMUR_W7224 } from "../diagnostics/HAMUR_W7224.ts"

const literal = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The part of a mixed segment, such as `v:id`: a `\` keeps the character after it, `:name` is a param. */
const mixed = (segment: string): string =>
  segment.replace(/\\(.)|:\w+(\??)|[^\\:]+/g, (match, escaped, optional) =>
    escaped !== undefined ? literal(escaped) : optional === undefined ? literal(match) : optional ? "[^/]*" : "[^/]+",
  )

/** What a page's `path` matches, one trailing slash aside. */
function patternOf(path: string, caseSensitive: boolean): RegExp {
  const segments = path.split("/").filter(Boolean)
  const source = segments.map((segment) => {
    if (segment.startsWith("**:")) return segment.endsWith("?") ? "(?:/.*)?" : "/.+"
    return /^:\w+\?$/.test(segment) ? "(?:/[^/]+)?" : `/${mixed(segment)}`
  })
  return new RegExp(`^${source.join("")}/?$`, caseSensitive ? "" : "i")
}

const pathsOf = (routes: readonly RouteRecord[]): string[] =>
  routes.flatMap(({ path, aliases = [], pathless, children }) => [
    ...(pathless ? [] : [path, ...aliases]),
    ...pathsOf(children),
  ])

/** The warning of each path of `polar.redirect` that no page of the app answers. */
export function redirectWarnings(
  redirect: ResolvedPolarOptions["redirect"],
  routes: readonly RouteRecord[],
  caseSensitive: boolean,
): string[] {
  const pages = pathsOf(routes).map((path) => patternOf(path, caseSensitive))
  return Object.entries(redirect).flatMap(([key, target]) => {
    const path = target.split(/[?#]/, 1)[0]!
    return pages.some((page) => page.test(path))
      ? []
      : [diagnostic(HAMUR_W7224, { key, target: JSON.stringify(target) })]
  })
}
