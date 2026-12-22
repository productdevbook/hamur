import { join } from "node:path"
import { type DevRouteTable, devRouteTable } from "../dev/routes.ts"
import type { HamurContext } from "./context.ts"
import type { PageRead } from "./page-reads.ts"

/** `.hamur/routes.json`, `version: 1`; fields are only added within it. */
export interface RoutesManifest {
  version: 1
  pages: Array<{
    name: string
    path: string
    file: string
    loader?: string
    layout?: string
    middleware?: string[]
    reads?: PageRead[]
  }>
  server: Array<{ path: string; method: string; file: string; authorize?: { action: string } }>
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** The manifest of a route table: each i18n copy is a page of its own, named `<name>___<locale>`. */
export function routesManifest(table: DevRouteTable): RoutesManifest {
  const pages: RoutesManifest["pages"] = []
  for (const page of table.pages) {
    const { name, path, file, loader, layout, middleware, reads } = page
    const shared = {
      file,
      ...(loader ? { loader } : {}),
      ...(layout ? { layout } : {}),
      ...(middleware.length ? { middleware } : {}),
      ...(reads ? { reads } : {}),
    }
    pages.push({ name, path, ...shared })
    for (const copy of page.copies ?? []) pages.push({ name: `${name}___${copy.locale}`, path: copy.path, ...shared })
  }
  pages.sort((a, b) => compare(a.path, b.path) || compare(a.name, b.name))
  const server = table.serverRoutes
    .map(({ path, method, file, authorize }) => ({ path, method, file, ...(authorize ? { authorize } : {}) }))
    .sort((a, b) => compare(a.path, b.path) || compare(a.method, b.method))
  return { version: 1, pages, server }
}

/** Writes `.hamur/routes.json` when its bytes differ, so a watcher hears about a change only. */
export async function writeRoutesManifest(hamur: HamurContext): Promise<void> {
  const file = join(hamur.options.buildDir, "routes.json")
  const text = `${JSON.stringify(routesManifest(devRouteTable(hamur)), null, 2)}\n`
  const current = Bun.file(file)
  if ((await current.exists()) && (await current.text()) === text) return
  await Bun.write(file, text)
}
