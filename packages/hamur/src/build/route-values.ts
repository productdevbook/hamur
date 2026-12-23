import type { HamurContext } from "./context.ts"
import type { RouteRecord } from "../scan/types.ts"
import { type BuildTarget } from "./vfs.ts"
import { scanMetadataImages, pageKeyOf, metadataImageMeta } from "./metadata-images.ts"
import { type ServerBundles } from "./server-bundles.ts"
import { isFileOnly, FILE_ONLY_MODULE, trimsServer } from "./file-only.ts"
import { pageComponentFile, wrapsServerPage } from "./server-only-pages.ts"
import { leavesClient } from "./islands.ts"
import { readLiterals } from "../scan/page-meta.ts"
import type { ManifestRoute } from "../app/route-manifest.ts"
import { realPath, shownFile } from "./paths.ts"
import { opensByDocument } from "./fixed-params.ts"
import { partitionRoutes } from "./route-manifest.ts"
import { shellMetaOf } from "./shell-meta.ts"
import { entriesOf } from "./page-entries.ts"
import { readHandlersOf, readParamsOf } from "./page-reads.ts"

const q = JSON.stringify

class Load {
  constructor(
    readonly file: string,
    readonly via?: { entry: string; name: string; lazy: boolean },
    /** The export it gives in place of the module. */
    readonly exported?: string,
  ) {}
}

/** The lazy import of each handler the reads call, by the name of the read. */
export const handlerLoads = (handlers: ReturnType<typeof readHandlersOf>): Record<string, unknown> =>
  Object.fromEntries(handlers.map(([name, { file, exported }]) => [name, new Load(file, undefined, exported)]))

/** The last record of `chain` in `#hamur/routes` as data, each `() => import(<file>)` a `Load`; `source` writes it as JS, `routeManifest` as JSON. */
function routeValue(
  hamur: HamurContext,
  chain: RouteRecord[],
  target: BuildTarget,
  rootDir: string,
  images: ReturnType<typeof scanMetadataImages>,
  bundles?: ServerBundles,
): Record<string, unknown> {
  const route = chain.at(-1)!
  const id = bundles?.branchOf.get(route)
  const branch = id === undefined ? undefined : bundles!.branches.get(id)
  const load = (file: string) =>
    new Load(file, branch && { entry: branch.entry, name: branch.exports.get(file)!, lazy: branch.lazy })
  const fileOnly = target === "server" && isFileOnly(hamur, route)
  const value: Record<string, unknown> = {
    name: route.name,
    path: route.path,
    file: target === "server" && hamur.options.dev ? route.file : shownFile(rootDir, route.file),
    component: fileOnly ? new Load(FILE_ONLY_MODULE) : load(pageComponentFile(hamur, route, target)),
  }
  const shellMeta = target === "server" ? shellMetaOf(hamur, route) : undefined
  if (shellMeta) value.shellMeta = shellMeta
  if (fileOnly) value.fileOnly = true
  const serverPage = wrapsServerPage(hamur, route)
  if (serverPage) value.serverOnly = true
  if (route.islands) value.islands = true
  const listing = target === "server" && !trimsServer(hamur) ? entriesOf(route)?.handler : undefined
  if (listing) value.entriesHandler = new Load(listing.file, undefined, listing.exported)
  if (target === "client" && route.fixedParams) value.fixedParams = opensByDocument(hamur, route) ? "document" : true
  if (route.error) value.error = load(route.error)
  if (route.template)
    Object.assign(value, {
      template: load(route.template),
      templateFolder: `/${pageKeyOf(hamur, route.file)?.split("/").slice(0, -1).join("/") ?? ""}`,
    })
  if (route.folderConfig?.length)
    Object.assign(value, {
      folderConfig: route.folderConfig.map(load),
      folderConfigFiles: route.folderConfig.map((file) => shownFile(rootDir, file)),
    })
  if (route.notFound) value.notFound = load(route.notFound)
  if (route.outletNotFound) value.outletNotFound = load(route.outletNotFound)
  if (route.pending) value.pending = target === "client" ? new Load(route.pending) : load(route.pending)
  if (route.pathless) value.pathless = true
  if (route.groups) value.groups = route.groups
  if (route.parents !== undefined) value.parents = route.parents
  if (route.matchers) value.matchers = route.matchers
  const readParams = readParamsOf(chain)
  if (Object.keys(readParams).length) value.readParams = readParams
  if (route.aliases) value.aliases = route.aliases
  if (route.intercept) value.intercept = route.intercept
  if (route.slots) {
    value.slots = Object.fromEntries(
      Object.entries(route.slots).map(([name, slot]) => [
        name,
        {
          routes: routeValues(hamur, slot.routes, target, rootDir, images, bundles, chain),
          ...(slot.default ? { default: load(slot.default) } : {}),
          ...(target === "client" && slot.intercepts.length
            ? { intercepts: routeValues(hamur, slot.intercepts, target, rootDir, images, undefined, chain) }
            : {}),
        },
      ]),
    )
  }
  if (hamur.options.dev) {
    const { parents: _parents, ssr: _ssr, ...read } = readLiterals(route)
    value.read = read
  }
  if (route.waits) value.waits = route.waits
  if (route.known) value.known = route.known
  if (route.reads && !fileOnly && !(target === "client" && (serverPage || leavesClient(hamur, route)))) {
    value.reads = route.reads
    const handlers = target === "server" ? readHandlersOf(route) : []
    if (handlers.length) value.readHandlers = handlerLoads(handlers)
  }
  const meta = metadataImageMeta(images, pageKeyOf(hamur, route.file))
  if (meta.length) value.files = { meta }
  value.children = routeValues(hamur, route.children, target, rootDir, images, bundles, chain)
  return value
}

export function routeValues(
  hamur: HamurContext,
  routes: RouteRecord[],
  target: BuildTarget,
  rootDir: string,
  images = scanMetadataImages(hamur),
  bundles?: ServerBundles,
  above: RouteRecord[] = [],
): Record<string, unknown>[] {
  return routes.map((route) => routeValue(hamur, [...above, route], target, rootDir, images, bundles))
}

const loads = (value: unknown): boolean =>
  value instanceof Load || (typeof value === "object" && value !== null && Object.values(value).some(loads))

/** Keep the namespace of a successful server import, never its selected export or a rejected promise. */
export function tableSource(hamur: HamurContext, declaration: string, value: unknown): string {
  const modules = hamur.options.dev ? undefined : new Map<string, string>()
  const table = source(value, "", modules)
  const bindings = modules?.size ? `let ${[...modules.values()].join(", ")};\n` : ""
  return `${bindings}export ${declaration} ${table};\n`
}

/** JS source of `routeValues`: each `Load` as `() => import(<file>)`, the rest as JSON. */
export function source(value: unknown, indent = "", modules?: Map<string, string>): string {
  if (value instanceof Load) {
    if (value.via)
      return `() => import(${q(value.via.entry)}).then((module) => module.${value.via.name}${value.via.lazy ? "()" : ""})`
    if (modules && value.exported !== undefined) {
      const binding = modules.get(value.file) ?? `readModule${modules.size}`
      modules.set(value.file, binding)
      return `async () => (${binding} ??= await import(${q(value.file)}))[${q(value.exported)}]`
    }
    const load = `() => import(${q(value.file)})`
    return value.exported === undefined ? load : `${load}.then((module) => module[${q(value.exported)}])`
  }
  if (!loads(value)) return q(value)
  const inner = `${indent}  `
  if (Array.isArray(value)) {
    if (value.every((item) => item instanceof Load))
      return `[${value.map((item) => source(item, "", modules)).join(", ")}]`
    return `[\n${value.map((item) => `${inner}${source(item, inner, modules)}`).join(",\n")},\n${indent}]`
  }
  const entries = Object.entries(value as Record<string, unknown>).map(
    ([key, item]) => `${inner}${/^[A-Za-z_$][\w$]*$/.test(key) ? key : q(key)}: ${source(item, inner, modules)}`,
  )
  return `{\n${entries.join(",\n")},\n${indent}}`
}

/** The records of each route manifest file by segment, each component as the chunk specifier `specifiers` gives its file. */
export function routeManifest(hamur: HamurContext, specifiers: Map<string, string>): Record<string, ManifestRoute[]> {
  const { rootDir } = hamur.options
  const images = scanMetadataImages(hamur)
  const specifier = (file: string) => {
    const found = specifiers.get(realPath(file))
    if (!found) throw new Error(`The client build produced no chunk for ${shownFile(rootDir, file)}`)
    return found
  }
  const files: Record<string, ManifestRoute[]> = {}
  for (const [segment, routes] of partitionRoutes(hamur.routes, hamur.options.app.caseSensitive).segments) {
    files[segment] = JSON.parse(
      JSON.stringify(routeValues(hamur, routes, "client", rootDir, images), (_key, value: unknown) =>
        value instanceof Load ? specifier(value.file) : value,
      ),
    ) as ManifestRoute[]
  }
  return files
}
