import { stripBase } from "./strip-base.ts"

const loadType = (): string | undefined =>
  (globalThis.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined)?.type

/**
 * Whether a back or forward moved `location` off the page the document was rendered for, `payload.path`, before anything listened.
 * Only after a reload or a back or forward can an earlier entry belong to this document; the query counts when `rendered` holds a `?`.
 */
export function movedAway(location: URL, baseURL: string, rendered: unknown, type = loadType()): boolean {
  if (typeof rendered !== "string" || (type !== "reload" && type !== "back_forward")) return false
  const path = stripBase(location.pathname, baseURL)
  if (path === undefined) return false
  const mark = rendered.indexOf("?")
  const trimmed = (pathname: string) => pathname.replace(/(.)\/+$/, "$1")
  if (trimmed(path) !== trimmed(mark < 0 ? rendered : rendered.slice(0, mark))) return true
  return mark >= 0 && location.search.slice(1) !== rendered.slice(mark + 1)
}
