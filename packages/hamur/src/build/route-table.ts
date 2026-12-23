import { rm } from "node:fs/promises"
import { dirname, isAbsolute, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { shownPath } from "../config/errors.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { show } from "../config/checks.ts"
import { rootRoutes } from "../kit/routes.ts"
import { oldFileError } from "../scan/page-modules.ts"
import { checkRouteTable, MODULE_EXTENSIONS, ScanError } from "../scan/pages.ts"
import type { RouteRecord } from "../scan/types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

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
      throw new ScanError("HAMUR_E1129", diagnostic("HAMUR_E1129", { got: show(record) }), { at: shown })
    checkShape(record.children, shown)
  }
}

/** Refuses an `x.load.ts` beside a page file outside `app/pages/`, where no scan of the folder finds it. */
async function refuseLoadBeside(file: string, rootDir: string): Promise<void> {
  const base = file.replace(/\.[^./\\]+$/, "")
  for (const extension of [...MODULE_EXTENSIONS, ".tsx", ".jsx"]) {
    const load = `${base}.load${extension}`
    if (await Bun.file(load).exists()) throw oldFileError(load, "page", () => shownPath(rootDir, load))!
  }
}

/**
 * Runs the default export of `app/routes.ts` on the routes after `pages:extend` and returns its table. A record it made
 * gets its file resolved from `srcDir`, and is checked as a scanned one.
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
      diagnostic("HAMUR_E1130", {
        shown,
        reason: (error instanceof Error ? error.message : String(error)).replaceAll(copy, file),
      }),
    )
  } finally {
    await rm(copy, { force: true })
  }
  if (typeof mod.default !== "function")
    throw new ScanError("HAMUR_E1131", diagnostic("HAMUR_E1131", { shown, got: show(mod.default) }))
  const known = new Set(recordsOf(scanned))
  const returned: unknown = await (mod.default as (routes: RouteRecord[]) => unknown)(scanned)
  if (!Array.isArray(returned))
    throw new ScanError("HAMUR_E1132", diagnostic("HAMUR_E1132", { shown, got: show(returned) }))
  checkShape(returned, shown)
  const routes = rootRoutes(returned)
  const fresh = new Set(recordsOf(routes).filter((record) => !known.has(record)))
  for (const record of fresh) {
    if (!isAbsolute(record.file)) record.file = resolve(options.srcDir, record.file)
    if (!(await Bun.file(record.file).exists()))
      throw new ScanError(
        "HAMUR_E1133",
        diagnostic("HAMUR_E1133", { route: record.path, file: shownPath(options.rootDir, record.file) }),
        { at: shown },
      )
    await refuseLoadBeside(record.file, options.rootDir)
  }
  checkRouteTable(routes, { fresh, label: shown })
  return routes
}
