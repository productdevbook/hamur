import { pathSegments } from "./route-rules.ts"

/** One entry of the redirects file as `#hamur/redirects` holds it. */
export interface ListedRedirect {
  to: string
  status: number
}

/** A path as the redirects file compares it, as a rule path is: segments decoded and kept apart, one trailing `/` dropped, lower case unless `caseSensitive`. */
export function redirectKey(path: string, caseSensitive: boolean): string {
  const { decoded } = pathSegments(path)
  // a segment's own "/" (sent as %2F) must not read as a separator, and its "%" must not read as that escape
  const segments = path.includes("%")
    ? decoded.map((segment) => segment.replaceAll("%", "%25").replaceAll("/", "%2F"))
    : decoded
  const key = `/${segments.join("/")}`
  return caseSensitive ? key : key.toLowerCase()
}
