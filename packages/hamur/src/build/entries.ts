import { matchersOf } from "../app/params.ts"
import { show } from "../config/checks.ts"
import { parsePagePath } from "../router/pattern.ts"
import type { RouteRecord } from "../scan/types.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import type { FixedParams, FixedValue } from "../shared/fixed-params.ts"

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

const describe = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value)

/** An `entries` item after reading, with the `cacheKey` of the `{ params, cacheKey }` form and the query its other keys name. */
export interface Entry {
  params: EntryParams
  cacheKey?: string
  query?: string
}

/** A page with `entries`; `file` is the file that exports them as a message shows it. */
export interface EntriesRoute extends Pick<RouteRecord, "path" | "searchKeys" | "matchers"> {
  file: string
  /** The query keys the reads take, for the `entries` of a page file; absent for those of a load file. */
  readNames?: string[]
}

/** The error of an entry with a query whose payload file no browser asks for. */
export const unreadQuery = (file: string, name: string, why: string): DiagnosticError =>
  new DiagnosticError("HAMUR_E1407", diagnostic("HAMUR_E1407", { file, name, why }))

/** The entries in `given`, the answer to an entries request, each checked; `own` are the params that a page above `route` does not list. */
export function readEntries(given: unknown, route: EntriesRoute, own: ParamInfo[]): Entry[] {
  const answer = given as { entries?: unknown; threw?: string }
  if (answer.threw !== undefined)
    throw new DiagnosticError("HAMUR_E1397", diagnostic("HAMUR_E1397", { route: route.file, threw: answer.threw }))
  const listed = answer.entries
  if (!Array.isArray(listed))
    throw new DiagnosticError("HAMUR_E1398", diagnostic("HAMUR_E1398", { route: route.file, got: describe(listed) }))
  const matchers = matchersOf(route.matchers) ?? {}
  const names = route.readNames ?? route.searchKeys
  return listed.map((entry: unknown): Entry => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry))
      throw new DiagnosticError(
        "HAMUR_E1398",
        diagnostic("HAMUR_E1398", { route: route.file, got: `${describe(entry)} in the array` }),
      )
    const { params } = entry as { params?: unknown }
    const wrapped = typeof params === "object" && params !== null && !Array.isArray(params)
    let cacheKey: string | undefined
    if (wrapped) {
      for (const name of Object.keys(entry))
        if (name !== "params" && name !== "cacheKey")
          throw new DiagnosticError("HAMUR_E1399", diagnostic("HAMUR_E1399", { route: route.file, name }))
      const key = (entry as { cacheKey?: unknown }).cacheKey
      if (key !== undefined && typeof key !== "string")
        throw new DiagnosticError("HAMUR_E1400", diagnostic("HAMUR_E1400", { route: route.file, key: show(key) }))
      cacheKey = key as string | undefined
    }
    const given = (wrapped ? params : entry) as EntryParams
    const set: EntryParams = {}
    const query = new URLSearchParams()
    let unread: string | undefined
    for (const [name, value] of Object.entries(given)) {
      if (own.some((info) => info.name === name) || !names) {
        set[name] = value
        continue
      }
      if (route.readNames?.length === 0) {
        unread ??= name
        continue
      }
      if (!names.includes(name))
        throw new DiagnosticError(
          "HAMUR_E1405",
          diagnostic("HAMUR_E1405", {
            route: route.file,
            name,
            path: route.path,
            known: `${route.readNames ? "a searchParam of its reads" : "a key of its searchKeys"} (${names.join(", ")})`,
          }),
        )
      if (value === undefined) continue
      if (!(typeof value === "string" || (Array.isArray(value) && value.every((item) => typeof item === "string"))))
        throw new DiagnosticError(
          "HAMUR_E1406",
          diagnostic("HAMUR_E1406", { route: route.file, name, value: JSON.stringify(value) }),
        )
      for (const item of [value].flat()) query.append(name, item)
    }
    for (const info of own)
      if (
        !info.optional &&
        (set[info.name] === undefined || (info.array && Array.isArray(set[info.name]) && set[info.name]!.length === 0))
      )
        throw new DiagnosticError("HAMUR_E1401", diagnostic("HAMUR_E1401", { route: route.file, name: info.name }))
    if (unread !== undefined)
      throw unreadQuery(
        route.file,
        unread,
        `no read of the page or its layout takes searchParam(${JSON.stringify(unread)}), so the browser would never look for that file`,
      )
    for (const name of Object.keys(set))
      if (!own.some((info) => info.name === name))
        throw new DiagnosticError(
          "HAMUR_E1402",
          diagnostic("HAMUR_E1402", { route: route.file, name, path: route.path }),
        )
    for (const info of own) {
      const value = set[info.name]
      if (value === undefined) continue
      const valid = info.array
        ? Array.isArray(value) && value.every((item) => typeof item === "string")
        : typeof value === "string"
      if (!valid)
        throw new DiagnosticError(
          "HAMUR_E1403",
          diagnostic("HAMUR_E1403", {
            route: route.file,
            name: info.name,
            value: JSON.stringify(value),
            array: info.array ? " array" : "",
          }),
        )
      for (const item of [value].flat()) {
        if (matchers[info.name]?.(item) === false)
          throw new DiagnosticError(
            "HAMUR_E1404",
            diagnostic("HAMUR_E1404", {
              route: route.file,
              name: info.name,
              value: JSON.stringify(item),
              matcher: String(route.matchers![info.name]),
            }),
          )
      }
    }
    const text = query.toString()
    return { params: set, ...(cacheKey === undefined ? {} : { cacheKey }), ...(text ? { query: text } : {}) }
  })
}

/** The param sets of `entries`, each once, whatever the number of queries listed beside one. */
export function distinctParams(entries: Entry[]): EntryParams[] {
  const seen = new Map<string, EntryParams>()
  for (const { params } of entries) {
    const key = JSON.stringify(Object.entries(params).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    if (!seen.has(key)) seen.set(key, params)
  }
  return [...seen.values()]
}

/** The sets of a `dynamicParams = false` page as the rows of its pattern's params. */
export function fixedParamsOf(path: string, sets: EntryParams[]): FixedParams {
  const names = paramsOf(path).map((info) => info.name)
  return { names, sets: sets.map((set): FixedValue[] => names.map((name) => set[name] ?? null)) }
}
