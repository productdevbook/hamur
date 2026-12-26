import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { sha256 } from "../server/cache.ts"
import type { FixedParamsTable } from "../shared/fixed-params.ts"
import type { RouteRecord } from "../scan/types.ts"
import { pagePatterns } from "./client-paths.ts"
import type { HamurContext } from "./context.ts"
import { assetsPath } from "./asset-name.ts"
import { fileAddress, guardedApart } from "./guarded-apart.ts"
import { flattenRoutes } from "./module-parts.ts"

export const FIXED_PARAMS_PLACEHOLDER = "__HAMUR_FIXED_PARAMS__"

async function jsFiles(dir: string): Promise<string[]> {
  const found = await readdir(dir, { recursive: true, withFileTypes: true })
  return found
    .filter((entry) => entry.isFile() && /\.m?js$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
}

/**
 * Whether an access rule may cover a page of `route` and not its params file: the build writes no such file, and the browser enters the
 * route by a document load. Under `app.history: "hash"` no request names the page, so no rule covers it.
 */
export function opensByDocument(hamur: HamurContext, route: RouteRecord): boolean {
  if (!route.fixedParams || hamur.options.app.history === "hash") return false
  const file = fileAddress(`${assetsPath(hamur)}params/x/${route.name}.json`)
  return guardedApart(hamur).pattern([route.path, ...(route.aliases ?? [])], file)
}

/** The patterns of the pages a navigation enters by a document load: each route `opensByDocument` is true of, and the pages below it. */
export function documentPages(hamur: HamurContext): string[] {
  const pagesOf = (routes: RouteRecord[]): string[] =>
    routes.flatMap((route) => (opensByDocument(hamur, route) ? pagePatterns([route]) : pagesOf(route.children)))
  return [...new Set(pagesOf(hamur.routes))]
}

export async function publicParams(hamur: HamurContext, table: FixedParamsTable) {
  const guarded = new Set(
    flattenRoutes(hamur.routes).flatMap((route) => (opensByDocument(hamur, route) ? [route.name] : [])),
  )
  const read = Object.entries(table).filter(([name]) => !guarded.has(name))
  const paramsId = read.length ? (await sha256(JSON.stringify(read))).slice(0, 16) : undefined
  return { read, paramsId }
}

/**
 * After the prerender has run the entries, the table goes into the server bundle in place of the placeholder of
 * `#hamur/fixed-params` and, per route, into `<buildAssetsDir>params/<params hash>/<route name>.json` for the navigator, except of a route
 * `opensByDocument` is true of.
 */
export async function writeFixedParams(hamur: HamurContext, serverDir: string): Promise<void> {
  const table = hamur.fixedParams
  if (!table || !Object.keys(table).length) return
  const { read, paramsId } = await publicParams(hamur, table)
  if (paramsId) {
    const dir = join(hamur.options.outputDir, "public", assetsPath(hamur), "params", paramsId)
    await mkdir(dir, { recursive: true })
    await Promise.all(read.map(([name, fixed]) => writeFile(join(dir, `${name}.json`), JSON.stringify(fixed))))
  }

  const literal = new RegExp(`(["'\`])${FIXED_PARAMS_PLACEHOLDER}\\1`, "g")
  const text = JSON.stringify(JSON.stringify({ fixedParams: table, paramsId }))
  let replaced = 0
  for (const file of await jsFiles(serverDir)) {
    const code = await readFile(file, "utf8")
    if (!code.includes(FIXED_PARAMS_PLACEHOLDER)) continue
    await writeFile(
      file,
      code.replace(literal, () => (replaced++, text)),
    )
  }
  if (!replaced) throw new Error("The server build lost the fixed params placeholder.")
}
