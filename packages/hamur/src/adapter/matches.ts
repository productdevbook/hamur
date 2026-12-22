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

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The data of route `name`: its loader's, with the values of its reads over it; the reads stand alone beside data that is no object. */
function dataOf(name: string, data: Record<string, unknown> = {}, reads: Record<string, unknown> = {}): unknown {
  const loaded = Object.hasOwn(data, name) ? data[name] : undefined
  const read = Object.hasOwn(reads, name) ? reads[name] : undefined
  if (!isObject(read)) return loaded
  return isObject(loaded) ? { ...loaded, ...read } : read
}

/**
 * `route.matched`, outermost first, with the `params` its path names and the `data` of the route: its loader's in `data`
 * (`payload.data`) and its reads' in `reads` (`payload.reads`). Only a route of the current chain is read, so another page's
 * data never shows; a route without either has `data: undefined`.
 */
export function matchesOf(
  route: Pick<ResolvedRoute, "matched" | "params">,
  data: Record<string, unknown> | undefined,
  reads?: Record<string, unknown>,
): MatchedRoute[] {
  return route.matched.map((match) => ({
    ...match,
    params: Object.fromEntries(
      paramsIn(match.path)
        .filter((name) => name in route.params)
        .map((name) => [name, route.params[name]!]),
    ),
    data: dataOf(match.name, data, reads),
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
