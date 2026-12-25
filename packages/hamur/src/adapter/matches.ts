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
 * `route.matched`, outermost first, with the `params` its path names and as `data` the values of its reads (`payload.reads`).
 * Only a route of the current chain is read, so another page's data never shows; a route without reads has `data: undefined`.
 */
export function matchesOf(
  route: Pick<ResolvedRoute, "matched" | "params">,
  reads: Record<string, unknown> = {},
): MatchedRoute[] {
  return route.matched.map((match) => ({
    ...match,
    params: Object.fromEntries(
      paramsIn(match.path)
        .filter((name) => Object.hasOwn(route.params, name))
        .map((name) => [name, route.params[name]!]),
    ),
    data: Object.hasOwn(reads, match.name) ? reads[match.name] : undefined,
  }))
}
