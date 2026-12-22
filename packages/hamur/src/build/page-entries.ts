import { entriesError, entriesFormError, type ScannedEntries } from "../scan/page-entries.ts"
import { readLiterals } from "../scan/page-meta.ts"
import { refusalNeedsOf, ScanError } from "../scan/pages.ts"
import type { Layout, RouteRecord } from "../scan/types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { searchNames } from "../shared/page-reads.ts"
import type { HamurContext } from "./context.ts"
import { paramsOf } from "./entries.ts"
import type { DoorExport } from "./functions.ts"
import { realPath } from "./paths.ts"

/** What a page's `entries` give: the list the page holds, or the module and the export of the handler that makes it. */
export type EntriesSource =
  { list: unknown[]; handler?: undefined } | { list?: undefined; handler: { file: string; exported: string } }

/** A handler some page names in `entries`, as an error shows it. */
export interface EntriesHandler {
  /** The name the page imports it by. */
  name: string
  /** The path of that page. */
  path: string
}

const sources = new WeakMap<RouteRecord, EntriesSource>()
/** The records whose `fixedParams` comes from the page's `meta`, not from its load file. */
const fixedByPage = new WeakSet<RouteRecord>()
const named = new WeakMap<HamurContext, ReadonlyMap<string, EntriesHandler>>()

/** The `entries` a page file exports; `undefined` for a page whose load file lists its paths, and for one without a list. */
export const entriesOf = (route: RouteRecord): EntriesSource | undefined => sources.get(route)

/** The handlers the `entries` of the pages name, by id: none has an address, whatever the client output holds. */
export const entriesHandlers = (hamur: HamurContext): ReadonlyMap<string, EntriesHandler> =>
  named.get(hamur) ?? new Map()

/** Whether `path` is the file of a page that exports `entries`. */
export const entriesPage = (hamur: HamurContext, path: string): boolean => {
  const listing = (routes: RouteRecord[]): boolean =>
    routes.some(
      (route) =>
        (sources.has(route) && (route.file === path || realPath(route.file) === path)) || listing(route.children),
    )
  return listing(hamur.routes)
}

/** Takes what `resolveEntries` wrote off `records`, so a scan that runs again starts from what the files say. */
export function clearEntries(records: RouteRecord[]): void {
  for (const route of records) {
    if (sources.delete(route)) delete route.entries
    if (!fixedByPage.delete(route)) continue
    delete route.fixedParams
    delete route.refusalNeeds
  }
}

const NO_ADDRESS = "the build calls entries and gives it no address"
const SECOND = "Write a second handler for it"

interface EntriesScan {
  /** Every page, those of a slot too. */
  records: RouteRecord[]
  /** The pages a URL of the app shows, not those of a slot. */
  pages: ReadonlySet<RouteRecord>
  entries(file: string): ScannedEntries | undefined
  handlerOf(file: string, from: { specifier: string; imported: string }): DoorExport | undefined
  /** The query keys an entry of the page may list. */
  queryNames(route: RouteRecord): string[]
  shown(file: string): string
}

/** Writes into each record what its page's `entries` and `meta.dynamicParams` say, with the handler looked up in the doors. */
export async function resolveEntries(hamur: HamurContext, scan: EntriesScan): Promise<void> {
  const handlers = new Map<string, EntriesHandler>()
  for (const route of scan.records) {
    const entries = scan.entries(route.file)
    if (entries) {
      const load = route.entries ? route.loader : undefined
      if (load !== undefined)
        throw entriesError(entries.at, `is also an export of ${scan.shown(load)}`, "Keep one of the two")
      if (!scan.pages.has(route) || route.pathless)
        throw entriesError(
          entries.at,
          `is the list of a page with a URL of its own, and this is ${route.pathless ? "a group layout" : "a page of a slot"}`,
          "Remove it",
        )
      checkQueryNames(route, scan)
      const handler = entries.list ? undefined : handlerFor(hamur, scan, route, entries)
      if (handler) handlers.set(handler.handler.id, { name: entries.fn!, path: route.path })
      sources.set(
        route,
        handler ? { handler: { file: handler.file, exported: handler.exported } } : { list: entries.list! },
      )
      route.entries = true
    }
    if (readLiterals(route).dynamicParams !== false) continue
    if (!route.entries)
      throw new ScanError(
        "HAMUR_E1073",
        diagnostic("HAMUR_E1073", { shown: scan.shown(route.file), sets: "sets meta.dynamicParams: false" }),
      )
    if (route.fixedParams) continue
    fixedByPage.add(route)
    route.fixedParams = true
    route.refusalNeeds = await refusalNeedsOf(route.file, route.loader)
  }
  // Set only once every page was read, so after a scan that failed in dev the handlers of the last one stay closed.
  named.set(hamur, handlers)
}

function checkQueryNames(route: RouteRecord, scan: EntriesScan): void {
  const params = paramsOf(route.path).map(({ name }) => name)
  if (!params.length && !scan.queryNames(route).length)
    throw new ScanError(
      "HAMUR_E1048",
      diagnostic("HAMUR_E1048", {
        file: scan.shown(route.file),
        path: route.path,
        lacks: "none of its reads takes a searchParam",
      }),
    )
  const clash = searchNames(route.reads).find((name) => params.includes(name))
  if (clash === undefined) return
  const name = JSON.stringify(clash)
  throw new ScanError(
    "HAMUR_E1361",
    diagnostic("HAMUR_E1361", {
      file: scan.shown(route.file),
      clash: `reads take param(${name}) and searchParam(${name})`,
    }),
  )
}

function handlerFor(
  hamur: HamurContext,
  scan: EntriesScan,
  route: RouteRecord,
  { at, fn, from }: Extract<ScannedEntries, { fn: string }>,
): DoorExport {
  if (from.specifier !== "#server") throw entriesFormError(at, `${fn}, imported from ${JSON.stringify(from.specifier)}`)
  const found = scan.handlerOf(route.file, from)
  if (!found) throw entriesFormError(at, `${fn}, which is no handler`)
  const { handler } = found
  if (handler.live) throw entriesFormError(at, `${fn}, which is a live handler`)
  if (handler.route !== undefined) throw entriesError(at, `is ${fn}, which has a route; ${NO_ADDRESS}`, SECOND)
  const reader = [...scan.records, ...hamur.layouts].flatMap((owner: RouteRecord | Layout) =>
    Object.entries(owner.reads ?? {}).flatMap(([name, { h }]) =>
      h === handler.id ? [`reads.${name} of ${scan.shown(owner.file)}`] : [],
    ),
  )[0]
  if (reader) throw entriesError(at, `is ${fn}, which ${reader} reads; ${NO_ADDRESS}`, SECOND)
  return found
}
