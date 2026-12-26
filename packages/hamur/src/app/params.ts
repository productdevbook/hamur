import type { ParamMatcher } from "../router/index.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3045 } from "../shared/diagnostics/client/HAMUR_E3045.ts"
import { HAMUR_E3046 } from "../shared/diagnostics/client/HAMUR_E3046.ts"

let registered: Record<string, ParamMatcher> = {}

/** Called by `#hamur/params` with the app's `app/params/*.ts` modules, `file` being the path shown in the error of a bad result. */
export function setParamMatchers(
  modules: Record<string, { file: string; match: (value: string) => unknown }>,
): Record<string, ParamMatcher> {
  registered = Object.fromEntries(
    Object.entries(modules).map(([name, { file, match }]) => [
      name,
      (value: string) => {
        const result = match(value)
        if (typeof result !== "boolean") throw new DiagnosticError(HAMUR_E3045, { file, type: typeof result })
        return result
      },
    ]),
  )
  return registered
}

/** The functions behind a route record's `matchers` (param name → matcher name). */
export function matchersOf(
  names: Readonly<Record<string, string>> | undefined,
): Record<string, ParamMatcher> | undefined {
  if (!names) return undefined
  return Object.fromEntries(
    Object.entries(names).map(([param, name]) => {
      const matcher = registered[name]
      if (!matcher) throw new DiagnosticError(HAMUR_E3046, { name, param })
      return [param, matcher]
    }),
  )
}

/** Two matchers at one place are tried in matcher-name order, which is the order the router gets them in. */
export function inMatcherOrder<T>(
  items: readonly T[],
  names: (item: T) => Readonly<Record<string, string>> | undefined,
): T[] {
  if (!items.some(names)) return [...items]
  const key = (item: T) => Object.values(names(item) ?? {}).join(",")
  return [...items].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
}

/** `app.caseSensitive` and `app.trailingSlash: "strict"`. */
export interface RouteMatching {
  caseSensitive: boolean
  strict: boolean
}

export let matching: RouteMatching = { caseSensitive: true, strict: false }

/** Set by `createAppHandler` and the client `start` before they build a table; every page table built after it matches so. */
export function setRouteMatching({
  caseSensitive = true,
  trailingSlash,
}: { caseSensitive?: boolean; trailingSlash?: string } = {}): void {
  matching = { caseSensitive, strict: trailingSlash === "strict" }
}

export const strictMismatch = (path: string, strict: boolean) => strict && path.length > 1 && path.endsWith("/")
