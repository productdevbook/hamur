import { rm } from "node:fs/promises"
import { dirname, isAbsolute, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { shownPath } from "../config/errors.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { show } from "../config/validate.ts"
import { rootRoutes } from "../kit/routes.ts"
import { LOAD_EXTENSIONS, loadFields, loadFileOf } from "../scan/page-modules.ts"
import { checkRouteTable, ScanError } from "../scan/pages.ts"
import type { RouteRecord } from "../scan/types.ts"

/** The app's programmatic route table; layers have none, as for `app/app.<ext>`. */
export const routeTableFile = (options: ResolvedConfig): string => join(options.srcDir, "routes.ts")

let reads = 0

const recordsOf = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [
    route,
    ...recordsOf(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...recordsOf(slot.routes), ...recordsOf(slot.intercepts)]),
  ])

const isRecord = (value: unknown): value is RouteRecord => {
  const record = value as RouteRecord
  return (
    record !== null &&
    typeof record === "object" &&
    typeof record.name === "string" &&
    typeof record.path === "string" &&
    typeof record.file === "string" &&
    Array.isArray(record.children)
  )
}

function checkShape(records: unknown[], shown: string): void {
  for (const record of records) {
    if (!isRecord(record))
      throw new ScanError(
        "HAMUR_E1129",
        `a route record needs a string name, path and file and a children array (got ${show(record)})`,
        { at: shown },
      )
    checkShape(record.children, shown)
  }
}

/** The `x.load.ts` beside a page file outside `app/pages/`, as the scan finds it beside a page. */
async function loadBeside(file: string): Promise<string | undefined> {
  const base = file.replace(/\.[^./\\]+$/, "")
  const found = new Set<string>()
  for (const extension of LOAD_EXTENSIONS)
    if (await Bun.file(`${base}.load${extension}`).exists()) found.add(`${base}.load${extension}`)
  return loadFileOf(base, found)
}

/**
 * Runs the default export of `app/routes.ts` on the routes after `pages:extend` and returns its table. A record it made
 * gets its file resolved from `srcDir` and the load file beside it, and is checked as a scanned one.
 */
export async function applyRouteTable(options: ResolvedConfig, scanned: RouteRecord[]): Promise<RouteRecord[]> {
  const file = routeTableFile(options)
  if (!(await Bun.file(file).exists())) return scanned
  const shown = shownPath(options.rootDir, file)
  let mod: { default?: unknown }
  // Bun caches a module by its path whatever the query, so each read imports a copy beside the file; the watcher ignores dot files.
  const copy = join(dirname(file), `.routes-${process.pid}-${++reads}.ts`)
  try {
    await Bun.write(copy, Bun.file(file))
    mod = (await import(pathToFileURL(copy).href)) as { default?: unknown }
  } catch (error) {
    throw new ScanError(
      "HAMUR_E1130",
      `Cannot load ${shown}: ${(error instanceof Error ? error.message : String(error)).replaceAll(copy, file)}`,
    )
  } finally {
    await rm(copy, { force: true })
  }
  if (typeof mod.default !== "function")
    throw new ScanError(
      "HAMUR_E1131",
      `${shown} must default-export a function (scanned: RouteRecord[]) => RouteRecord[] (got ${show(mod.default)})`,
    )
  const known = new Set(recordsOf(scanned))
  const returned: unknown = await (mod.default as (routes: RouteRecord[]) => unknown)(scanned)
  if (!Array.isArray(returned))
    throw new ScanError("HAMUR_E1132", `${shown} must return an array of route records (got ${show(returned)})`)
  checkShape(returned, shown)
  const routes = rootRoutes(returned)
  const fresh = new Set(recordsOf(routes).filter((record) => !known.has(record)))
  for (const record of fresh) {
    if (!isAbsolute(record.file)) record.file = resolve(options.srcDir, record.file)
    if (!(await Bun.file(record.file).exists()))
      throw new ScanError(
        "HAMUR_E1133",
        `the route ${record.path} renders ${shownPath(options.rootDir, record.file)}, which does not exist`,
        { at: shown },
      )
    if (record.loader !== undefined) continue
    const load = await loadBeside(record.file)
    if (load) Object.assign(record, await loadFields(load, options.rootDir))
  }
  checkRouteTable(routes, { fresh, label: shown })
  return routes
}
