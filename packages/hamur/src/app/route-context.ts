import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3057 } from "../shared/diagnostics/client/HAMUR_E3057.ts"
import { HAMUR_E3058 } from "../shared/diagnostics/client/HAMUR_E3058.ts"
declare const routeContextValue: unique symbol

/** A typed key of the route context, made by `createRouteContext`. */
export interface RouteContextKey<T> {
  readonly name: string
  readonly [routeContextValue]?: (value: T) => T
}

/** The values route middleware hands to the `load`s of the same navigation; never serialized. */
export interface RouteContext {
  get<T>(key: RouteContextKey<T>): T
  set<T>(key: RouteContextKey<T>, value: NoInfer<T>): void
}

/** Where a `load` runs with no middleware before it; `get` there throws whatever the default. */
export type RouteContextGap = "prefetching" | "hydrating an omitted loader" | "filling the holes of a shell"

export class RouteContextUnavailableError extends Error {
  override name = "RouteContextUnavailableError"
}

export interface RouteContextValues extends RouteContext {
  /** The error of the first `get` that found no value here because no middleware ran, also when the `load` caught it. */
  readonly missed: RouteContextUnavailableError | undefined
}

const defaults = new WeakMap<object, { value: unknown }>()
const sites = new Map<string, string>()

/** The file that called `createRouteContext`, without query, hash, line or column: an HMR update evaluates the same file again, and an edit may move the call. */
export function callSiteFile(stack: string): string | undefined {
  const lines = stack.split("\n")
  const at = lines.findIndex((line) => line.includes("createRouteContext"))
  const line = at === -1 ? undefined : lines[at + 1]?.trim()
  if (!line) return undefined
  const file = line
    .replace(/^at\s+(?:.*?\()?|^[^@]*@/, "")
    .replace(/\)$/, "")
    .replace(/:\d+(?::\d+)?$/, "")
    .replace(/[?#].*$/, "")
  return file || undefined
}

/** Dev: a second key with `name` from another file throws; without a readable call site nothing is checked. */
export function claimName(
  name: string,
  file: string | undefined,
  dev = (import.meta as { dev?: boolean }).dev === true,
): void {
  if (!dev || file === undefined) return
  if (sites.has(name) && sites.get(name) !== file)
    throw new DiagnosticError(HAMUR_E3057, { name: JSON.stringify(name) })
  sites.set(name, file)
}

/** A key that route middleware sets with `ctx.context.set(key, value)` and a `load` reads with `ctx.context.get(key)`. */
export function createRouteContext<T>(name: string, defaultValue?: T): RouteContextKey<T> {
  if ((import.meta as { dev?: boolean }).dev) claimName(name, callSiteFile(new Error().stack ?? ""))
  const key: RouteContextKey<T> = Object.freeze({ name })
  if (arguments.length > 1) defaults.set(key, { value: defaultValue })
  return key
}

/** The route context of one navigation on one side; values are kept by name, so a key made again by an HMR update reads the same value. */
export function createRouteContextValues(gap?: RouteContextGap): RouteContextValues {
  const values = new Map<string, unknown>()
  let missed: RouteContextUnavailableError | undefined
  return {
    get missed() {
      return missed
    },
    get<T>(key: RouteContextKey<T>): T {
      if (values.has(key.name)) return values.get(key.name) as T
      if (gap !== undefined) {
        const error = new RouteContextUnavailableError(
          `Route context ${JSON.stringify(key.name)} is not available while ${gap}`,
        )
        missed ??= error
        throw error
      }
      const fallback = defaults.get(key)
      if (fallback) return fallback.value as T
      throw new DiagnosticError(HAMUR_E3058, { name: JSON.stringify(key.name) })
    },
    set<T>(key: RouteContextKey<T>, value: NoInfer<T>): void {
      values.set(key.name, value)
    },
  }
}
