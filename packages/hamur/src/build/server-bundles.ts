import { rm } from "node:fs/promises"
import { join } from "node:path"
import { getPreset } from "../presets/index.ts"
import { createRouteRules } from "../shared/route-rules.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import { isFileOnly } from "./file-only.ts"
import { shellMetaOf } from "./shell-meta.ts"
import { pageComponentFile } from "./server-only-pages.ts"
import { importPath } from "./paths.ts"

export interface ServerBranch {
  /** The generated file the server build bundles as `.output/server/<id>/index.mjs`. */
  entry: string
  /** Each module of the branch's pages, by the name its entry exports the namespace under. */
  exports: Map<string, string>
  /** The modules the entry exports as `() => import(<file>)`: all but the load files where a page of the branch has a shell, which runs no other module. */
  lazy: Set<string>
}

export interface ServerBundles {
  /** The `root` of the branched server build: the main entry file and one folder per branch. */
  dir: string
  main: string
  /** The branches that hold a page, by id. */
  branches: Map<string, ServerBranch>
  branchOf: Map<RouteRecord, string>
  /** `.output/server/bundles.json`: page pattern to branch. */
  table: Record<string, string>
  warnings: string[]
}

function records(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [
    route,
    ...records(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => records(slot.routes)),
  ])
}

function moduleFiles(hamur: HamurContext, route: RouteRecord): string[] {
  const fileOnly = isFileOnly(hamur, route)
  const files = [
    fileOnly ? undefined : pageComponentFile(hamur, route, "server"),
    fileOnly ? undefined : route.loader,
    route.error,
    route.template,
    ...(route.folderConfig ?? []),
    route.notFound,
    route.outletNotFound,
    route.pending,
    ...Object.values(route.slots ?? {}).map((slot) => slot.default),
  ]
  return files.filter((file): file is string => file !== undefined)
}

function listed(ids: string[]): string {
  const quoted = ids.map((id) => JSON.stringify(id))
  return `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`
}

/** The branches of `build.serverBundles`, or `undefined` where the server is one bundle: in dev, with no branch, and on a preset that only prerenders. */
export function serverBundles(hamur: HamurContext): ServerBundles | undefined {
  const config = hamur.options.build.serverBundles
  const ids = Object.keys(config)
  if (hamur.options.dev || getPreset(hamur.options.preset).prerender || !ids.length) return undefined
  const matchers = ids.map((id) => ({
    id,
    rules: createRouteRules(
      Object.fromEntries(config[id]!.map((pattern) => [pattern, {}])),
      hamur.options.app.caseSensitive,
    ),
  }))
  const dir = join(hamur.options.buildDir, "server-bundles")
  const branches = new Map<string, ServerBranch>(
    ids.map((id) => [id, { entry: join(dir, id, "index.ts"), exports: new Map(), lazy: new Set() }]),
  )
  const branchOf = new Map<RouteRecord, string>()
  const table: Record<string, string> = {}
  const problems = new Set<string>()
  for (const route of records(hamur.routes)) {
    if (route.pathless) continue
    const found = matchers.filter(({ rules }) => rules.match(route.path).matches.length).map(({ id }) => id)
    if (found.length > 1) problems.add(`build.serverBundles: ${route.path} is in ${listed(found)}`)
    if (found.length !== 1) continue
    const id = found[0]!
    branchOf.set(route, id)
    table[route.path] = id
    const { exports } = branches.get(id)!
    for (const file of moduleFiles(hamur, route)) if (!exports.has(file)) exports.set(file, `m${exports.size}`)
  }
  if (problems.size) throw new Error([...problems].join("\n"))
  const loaders = new Set([...branchOf.keys()].map((route) => route.loader))
  for (const id of new Set([...branchOf].flatMap(([route, id]) => (shellMetaOf(hamur, route) ? [id] : [])))) {
    const { exports, lazy } = branches.get(id)!
    for (const file of exports.keys()) if (!loaders.has(file)) lazy.add(file)
  }
  const warnings: string[] = []
  for (const id of ids) {
    if (branches.get(id)!.exports.size) continue
    warnings.push(diagnostic("HAMUR_W1198", { id }))
    branches.delete(id)
  }
  for (const [route, id] of branchOf)
    if (!branches.has(id)) {
      branchOf.delete(route)
      delete table[route.path]
    }
  return { dir, main: join(dir, "index.ts"), branches, branchOf, table, warnings }
}

/** Writes the entries of a branched server build: the main one re-exports `#hamur/server-entry`, each branch its modules. */
export async function writeServerBundleEntries(bundles: ServerBundles): Promise<void> {
  await rm(bundles.dir, { recursive: true, force: true })
  await Bun.write(
    bundles.main,
    `export * from "#hamur/server-entry";\nexport { default } from "#hamur/server-entry";\n`,
  )
  for (const branch of bundles.branches.values()) {
    await Bun.write(
      branch.entry,
      [...branch.exports]
        .map(([file, name]) => {
          const path = JSON.stringify(importPath(branch.entry, file))
          return branch.lazy.has(file)
            ? `export const ${name} = () => import(${path});\n`
            : `export * as ${name} from ${path};\n`
        })
        .join(""),
    )
  }
}
