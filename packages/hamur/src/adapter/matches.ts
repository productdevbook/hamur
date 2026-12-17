import { parsePagePath } from "../router/index.ts"
import type { MatchedRoute } from "./api.ts"
import type { ResolvedRoute } from "./types.ts"

const paramNames = new Map<string, string[]>()

function paramsIn(path: string): string[] {
  let names = paramNames.get(path)
  if (!names) {
    names = parsePagePath(path).flatMap((segment) =>
      segment.kind === "static"
        ? []
        : segment.kind === "mixed"
          ? segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
          : [segment.name],
    )
    paramNames.set(path, names)
  }
  return names
}

/**
 * `route.matched`, outermost first, with the `params` its path names and the loader `data` of the route.
 * Only a route of the current chain is read, so another page's data never shows; a route without a loader has `data: undefined`.
 */
export function matchesOf(
  route: Pick<ResolvedRoute, "matched" | "params">,
  data: Record<string, unknown> | undefined,
): MatchedRoute[] {
  return route.matched.map((match) => ({
    ...match,
    params: Object.fromEntries(
      paramsIn(match.path)
        .filter((name) => name in route.params)
        .map((name) => [name, route.params[name]!]),
    ),
    data: data !== undefined && Object.hasOwn(data, match.name) ? data[match.name] : undefined,
  }))
}

/** The loader data of route `name` while it is in `route.matched`, else `undefined`. */
export function routeDataOf(
  route: Pick<ResolvedRoute, "matched">,
  data: Record<string, unknown> | undefined,
  name: string,
): unknown {
  if (data === undefined || !route.matched.some((match) => match.name === name)) return undefined
  return Object.hasOwn(data, name) ? data[name] : undefined
}
