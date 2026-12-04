import { pathSegments } from "./route-rules.ts"

/** One entry of the redirects file as `#hamur/redirects` holds it. */
export interface ListedRedirect {
  to: string
  status: number
}

/** A path as the redirects file compares it, as a rule path is: segments decoded, one trailing `/` dropped, lower case unless `caseSensitive`. */
export function redirectKey(path: string, caseSensitive: boolean): string {
  const key = `/${pathSegments(path).decoded.join("/")}`
  return caseSensitive ? key : key.toLowerCase()
}
