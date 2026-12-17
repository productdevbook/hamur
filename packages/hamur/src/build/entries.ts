import { parsePagePath } from "../router/pattern.ts"
import type { RouteRecord } from "../scan/types.ts"

export type EntryParams = Record<string, string | string[] | undefined>

export interface ParamInfo {
  name: string
  array: boolean
  optional: boolean
}

/** The params a page pattern names, in order. */
export function paramsOf(path: string): ParamInfo[] {
  return parsePagePath(path).flatMap((segment): ParamInfo[] => {
    switch (segment.kind) {
      case "static":
        return []
      case "param":
        return [{ name: segment.name, array: false, optional: false }]
      case "optional":
        return [{ name: segment.name, array: false, optional: true }]
      case "catchAll":
        return [{ name: segment.name, array: true, optional: false }]
      case "optionalCatchAll":
        return [{ name: segment.name, array: true, optional: true }]
      case "mixed":
        return segment.parts.flatMap((part) =>
          typeof part === "string" ? [] : [{ name: part.param, array: false, optional: part.optional === true }],
        )
    }
  })
}

/** For each page route with `entries`, the nearest route above it that has `entries` too. */
export function entryParents(
  routes: RouteRecord[],
  above: RouteRecord | undefined,
  found = new Map<RouteRecord, RouteRecord | undefined>(),
): Map<RouteRecord, RouteRecord | undefined> {
  for (const route of routes) {
    if (route.entries) found.set(route, above)
    entryParents(route.children, route.entries ? route : above, found)
  }
  return found
}
