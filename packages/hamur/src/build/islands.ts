import { readFileSync } from "node:fs"
import { isAbsolute, join, relative } from "node:path"
import type { ResolvedConfig } from "../config/types.ts"
import type { Adapter } from "../adapter/types.ts"
import { hydrateOf, metaLiteralsOf, ssrOf, type SsrLiteral } from "../scan/page-meta.ts"
import { ignoreOf } from "../scan/ignore.ts"
import { scanIslands, type IslandEntry } from "../scan/islands.ts"
import {
  CHUNK_GRAPH_CHUNK,
  ISLAND_PLUGINS_CHUNK,
  ISLANDS_START_CHUNK,
  REPLAY_TAPS_CHUNK,
  WAITING_CHUNK,
} from "../app/island-keys.ts"
import { BUILT_IN_DIRECTIVES, DIRECTIVE_CHUNKS, ISLAND_APP_CHUNK, LIBRARY_CHUNKS } from "../app/island.ts"
import { kitState } from "../kit/context.ts"
import { ScanError } from "../scan/pages.ts"
import { pluginsFor } from "../scan/plugins.ts"
import { createRouteRules } from "../shared/route-rules.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import { importPath, metafilePath, realPath, shownFile } from "./paths.ts"
import { slashPath } from "../shared/slash-path.ts"
import { DEFAULT_LINK_PROTOCOLS } from "../shared/url.ts"
import { sourceDirs } from "./layers.ts"
import { appGlobal, globalReference } from "../shared/app-id.ts"
import { styleImports, writeGenerated } from "./server-only-pages.ts"
import { startsOnEvent } from "./module-parts.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const q = JSON.stringify
const ISLAND = join(import.meta.dir, "../app/island.ts")
const RUNTIME = join(import.meta.dir, "../runtime/islands.ts")
const DEFINE_ISLANDS = join(import.meta.dir, "../runtime/define-islands.ts")
const ISLAND_APP = join(import.meta.dir, "../runtime/island-app.ts")
const REPLAY_TAPS = join(import.meta.dir, "../app/replay-taps.ts")
const ISLAND_PLUGINS = join(import.meta.dir, "../runtime/island-plugins.ts")
const ISLAND_CHUNK_GRAPH = join(import.meta.dir, "../runtime/island-chunk-graph.ts")
const ISLAND_WAITING = join(import.meta.dir, "../runtime/waiting-chunks.ts")
const ISLANDS_START = join(import.meta.dir, "../runtime/islands-start.ts")
const ISLAND_LINK = join(import.meta.dir, "../app/island-link.ts")
const ISLAND_PAGE = join(import.meta.dir, "../app/island-page.ts")
const URLS = join(import.meta.dir, "../shared/url.ts")
const SERVER_ISLAND = join(import.meta.dir, "../app/server-island.ts")
const SWAP = join(import.meta.dir, "../runtime/swap.ts")

const holdsServerIslands = (hamur: HamurContext) => (hamur.serverIslands?.length ?? 0) > 0
/** The client entry and the islands runtime import the server-island element only when the build has a server island. */
export const serverIslandsImport = (hamur: HamurContext): string[] =>
  holdsServerIslands(hamur) ? [`import { startServerIslands } from ${q(SERVER_ISLAND)};`] : []
export const serverIslandsOption = (hamur: HamurContext): string[] =>
  holdsServerIslands(hamur) ? ["serverIslands: startServerIslands"] : []

const DOCUMENT_NAMES = join(import.meta.dir, "../app/document-names.ts")
const CHUNK = join(import.meta.dir, "../app/chunk.ts")
const PRELOAD = join(import.meta.dir, "../runtime/preload.ts")
/** What a component loaded after the start links its stylesheet with (`ChunkStyles`). */
export const CHUNK_STYLES = "cssURL, integrityOf, loadGraph"
export const holdsDocuments = (hamur: HamurContext) => (hamur.documentComponents?.length ?? 0) > 0
/** The islands runtime waits for a document's components before an island hydrates only when the app or a layer has a component file. */
export const islandDocumentsImport = (hamur: HamurContext): string[] =>
  holdsDocuments(hamur) ? [`import { islandDocuments } from ${q(DOCUMENT_NAMES)};`] : []
/** The client entry loads them as it loads a route, so a chunk that fails is a chunk error of the start. */
export const startDocumentsImport = (hamur: HamurContext): string[] =>
  holdsDocuments(hamur)
    ? [
        `import { startDocument } from ${q(DOCUMENT_NAMES)};`,
        `import { loadChunk } from ${q(CHUNK)};`,
        `import { ${CHUNK_STYLES} } from ${q(PRELOAD)};`,
      ]
    : []
export const startDocumentsOption = (hamur: HamurContext): string[] =>
  holdsDocuments(hamur)
    ? [
        "documents: (payload) => loadChunk(() => startDocument(payload.documentComponents, () => ({ cssURL, integrityOf, loadGraph })))",
      ]
    : []

const records = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [
    route,
    ...records(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...records(slot.routes), ...records(slot.intercepts)]),
  ])

/**
 * The islands of `app/islands/` of the app and every layer: the framework's own under `islands` with an adapter that
 * renders islands, and those of each library folder of `experimental.islandLibraries`.
 */
export function scanIslandFiles(
  options: ResolvedConfig,
  adapter: Adapter,
  libraries: readonly Adapter[] = [],
): Promise<IslandEntry[]> {
  const own = options.islands && adapter.islandEntry !== undefined
  if (!own && !libraries.length) return Promise.resolve([])
  return scanIslands({
    islandsDirs: sourceDirs(options).map(({ srcDir }) => join(srcDir, "islands")),
    framework: adapter.name,
    ...(own ? { own: adapter.extensions } : {}),
    rootDir: options.rootDir,
    libraries: libraries.map(({ name, extensions }) => ({ name, extensions })),
    ignore: ignoreOf(options),
  })
}

/** The names `experimental.islandLibraries` lists. */
export function islandLibraryNames(options: Pick<ResolvedConfig, "experimental">): string[] {
  return options.experimental.islandLibraries ?? []
}

/** The adapters of the island libraries, loaded with the app's own. */
export const islandLibraries = (hamur: HamurContext): Adapter[] => hamur.islandLibraries ?? []

/** The islands of the library folders, which any page may render. */
export const foreignIslands = (hamur: HamurContext): IslandEntry[] =>
  (hamur.islands ?? []).filter((island) => island.library !== undefined)

/** The island libraries with an island in their folders; each one's island entry is a client chunk of its own, `island-libraries/<name>`. */
export function usedIslandLibraries(hamur: HamurContext): Array<{ name: string; file: string }> {
  return islandLibraries(hamur).flatMap(({ name, islandEntry }) =>
    islandEntry && hamur.islands?.some((island) => island.library === name)
      ? [{ name, file: Bun.resolveSync(islandEntry, hamur.options.rootDir) }]
      : [],
  )
}

/**
 * The app's own library, when an island page may render one of its islands: its island entry is a client chunk of its own,
 * `island-libraries/<name>`, as a second library's is, so a page whose islands are all of other libraries never loads it.
 */
export function ownIslandLibrary(hamur: HamurContext): Array<{ name: string; file: string }> {
  const { islandEntry, name } = hamur.adapter
  if (!islandEntry || !buildsIslandPages(hamur) || !hamur.islands?.some((island) => island.library === undefined))
    return []
  return [{ name, file: Bun.resolveSync(islandEntry, hamur.options.rootDir) }]
}

/**
 * The libraries with islands in the build, the app's own included, whose adapter reads `IslandContext.app` (`islandApp` is not
 * `false`): an island of any other starts without the islands' app, and the document preloads the app only beside theirs.
 */
export function islandAppLibraries(hamur: HamurContext): string[] {
  const adapters = [hamur.adapter, ...islandLibraries(hamur)]
  return [...ownIslandLibrary(hamur), ...usedIslandLibraries(hamur)]
    .map(({ name }) => name)
    .filter((name) => adapters.find((adapter) => adapter.name === name)?.islandApp !== false)
}

/** `app.hydrate: "islands"` needs an adapter with `islandEntry`, whatever its pages say. */
export function checkAppHydrate(adapter: Adapter, options: ResolvedConfig): void {
  if (options.app.hydrate === "islands" && !adapter.islandEntry)
    throw new ScanError("HAMUR_E1481", diagnostic("HAMUR_E1481", { adapter: adapter.name }))
}

/**
 * Sets `islands` on each record that is an island page when a URL matches it: the nearest `hydrateOf` of its chain, else
 * `app.hydrate`. The pages of a slot take the mode of the page that owns it.
 */
export function resolveHydration(routes: RouteRecord[], options: Pick<ResolvedConfig, "app">): void {
  const visit = (list: RouteRecord[], above: "full" | "islands", slot: boolean) => {
    for (const route of list) {
      const mode = slot ? above : (hydrateOf(route) ?? above)
      if (mode === "islands") route.islands = true
      else delete route.islands
      visit(route.children, mode, slot)
      for (const { routes: pages, intercepts } of Object.values(route.slots ?? {})) {
        visit(pages, mode, true)
        visit(intercepts, mode, true)
      }
    }
  }
  visit(routes, options.app.hydrate, false)
}

const leftOut = new WeakMap<RouteRecord[], ReadonlySet<string>>()

/** The names of the records whose page file no fully hydrated page renders, with the slots of those. */
function leftOutOf(routes: RouteRecord[]): ReadonlySet<string> {
  const names = new Set<string>()
  const visit = (route: RouteRecord): boolean => {
    const below = route.children.map(visit).every(Boolean)
    if (!below || !(route.pathless || route.islands)) return false
    names.add(route.name)
    for (const slot of Object.values(route.slots ?? {}))
      for (const page of records([...slot.routes, ...slot.intercepts])) names.add(page.name)
    return true
  }
  for (const route of routes) visit(route)
  return names
}

/** Whether the client build leaves the page file of `route` out: every page whose chain holds it is an island page. */
export function leavesClient(hamur: HamurContext, route: RouteRecord): boolean {
  if (!route.islands && !route.pathless) return false
  let names = leftOut.get(hamur.routes)
  if (!names) leftOut.set(hamur.routes, (names = leftOutOf(hamur.routes)))
  return names.has(route.name)
}

/** `meta.hydrate: "islands"` needs `islands` and an adapter with `islandEntry`. */
export function checkIslandPages(routes: RouteRecord[], adapter: Adapter, options: ResolvedConfig): void {
  for (const route of records(routes)) {
    if (hydrateOf(route) !== "islands") continue
    const shown = slashPath(relative(options.rootDir, route.file))
    if (!options.islands) throw new ScanError("HAMUR_E1127", diagnostic("HAMUR_E1127", { shown }))
    if (!adapter.islandEntry)
      throw new ScanError("HAMUR_E1128", diagnostic("HAMUR_E1128", { shown, adapter: adapter.name }))
  }
}

/** The hydration mode of the root not-found component or the error page: its `meta.hydrate`, checked as a page's is, else `app.hydrate`. */
export async function scanStandaloneHydrate(
  file: string | undefined,
  adapter: Adapter,
  options: ResolvedConfig,
): Promise<"full" | "islands"> {
  if (!file) return options.app.hydrate
  const shown = slashPath(relative(options.rootDir, file))
  const { hydrate } = metaLiteralsOf(file, await Bun.file(file).text(), shown)
  if (hydrate === undefined) return options.app.hydrate
  if (hydrate === "full") return hydrate
  if (!options.islands) throw new ScanError("HAMUR_E1127", diagnostic("HAMUR_E1127", { shown }))
  if (!adapter.islandEntry)
    throw new ScanError("HAMUR_E1128", diagnostic("HAMUR_E1128", { shown, adapter: adapter.name }))
  return hydrate
}

/** Dev: whether one of the saved `files` is the root not-found component or the error page, and its hydration mode now differs from the scan's or no longer reads. */
export async function standaloneHydrateChanged(hamur: HamurContext, files: string[]): Promise<boolean> {
  const { adapter, options, notFound, notFoundHydrate, errorPage, errorPageHydrate } = hamur
  for (const [file, scanned] of [
    [notFound, notFoundHydrate],
    [errorPage, errorPageHydrate],
  ] as const) {
    if (!file || !files.includes(file)) continue
    const now = await scanStandaloneHydrate(file, adapter, options).catch(() => undefined)
    if (now !== scanned) return true
  }
  return false
}

const ssrText = (value: SsrLiteral) => (value === null ? "not the literal true" : JSON.stringify(value))

/** Why the last page of `chain` does not render on the server, from the `ssr` its pages and folder configs set. */
function ssrOffIn(chain: RouteRecord[], shown: (file: string) => string): string | undefined {
  const page = chain.at(-1)!
  for (const route of chain.toReversed()) {
    const { value, folder } = ssrOf(route)
    if (value !== undefined && value !== true) {
      const of = folder ?? (route === page ? undefined : route.file)
      return `meta.ssr${of === undefined ? "" : ` of ${shown(of)}`} is ${ssrText(value)}`
    }
    if (route === page && (route.rules?.ssr ?? true) !== true)
      return `meta.rules.ssr is ${JSON.stringify(route.rules!.ssr)}`
  }
  return undefined
}

/** An island page is its server render, so no config, page, folder config or route rule may turn its ssr off. */
export function checkIslandRules(hamur: HamurContext): void {
  for (const [file, hydrate] of [
    [hamur.notFound, hamur.notFoundHydrate],
    [hamur.errorPage, hamur.errorPageHydrate],
  ] as const)
    if (file && hydrate === "islands" && hamur.options.ssr !== true)
      throw new ScanError(
        "HAMUR_E1059",
        diagnostic("HAMUR_E1059", {
          file: slashPath(relative(hamur.options.rootDir, file)),
          reason: `ssr is ${JSON.stringify(hamur.options.ssr)}`,
        }),
      )
  const rules = createRouteRules(hamur.routeRules, hamur.options.app.caseSensitive)
  const shown = (file: string) => slashPath(relative(hamur.options.rootDir, file))
  const ruleReason = (route: RouteRecord): string | undefined => {
    if (route.pathless) return undefined
    const ssr = rules.match(route.path).rule.ssr
    return ssr === false || ssr === "data-only"
      ? `a route rule sets ssr: ${JSON.stringify(ssr)} on ${route.path}`
      : undefined
  }
  const visit = (route: RouteRecord, above: RouteRecord[]): void => {
    const chain = [...above, route]
    const reason =
      !route.islands || (route.pathless && hydrateOf(route) === undefined)
        ? undefined
        : hamur.options.ssr !== true
          ? `ssr is ${JSON.stringify(hamur.options.ssr)}`
          : (ssrOffIn(chain, shown) ?? ruleReason(route))
    if (reason !== undefined) {
      const file = shown(route.file)
      if (hydrateOf(route) === "islands")
        throw new ScanError("HAMUR_E1059", diagnostic("HAMUR_E1059", { file, reason }))
      const from = above.findLast((parent) => hydrateOf(parent) !== undefined)
      throw new ScanError(
        "HAMUR_E1482",
        diagnostic("HAMUR_E1482", { file, from: from ? shown(from.file) : "app.hydrate", reason }),
      )
    }
    for (const child of route.children) visit(child, chain)
  }
  for (const route of hamur.routes) visit(route, [])
}

/** Whether the root not-found component renders as an island page. */
export const isIslandNotFound = (hamur: HamurContext): boolean =>
  hamur.notFound !== undefined &&
  hamur.notFoundHydrate === "islands" &&
  !!hamur.options?.islands &&
  hamur.adapter?.islandEntry !== undefined

/** Whether the app error page renders as an island page. */
export const isIslandErrorPage = (hamur: HamurContext): boolean =>
  hamur.errorPage !== undefined &&
  hamur.errorPageHydrate === "islands" &&
  !!hamur.options?.islands &&
  hamur.adapter?.islandEntry !== undefined

/**
 * Whether a document may load the app entry: a page, the root not-found component or the error page hydrates whole. A folder without
 * a page renders its not-found component in its own mode, so it counts as a page does; `hamur dev` always may, as a file can appear.
 */
export const hydratesDocuments = (hamur: HamurContext): boolean =>
  hamur.options.dev ||
  hamur.notFoundHydrate !== "islands" ||
  hamur.errorPageHydrate !== "islands" ||
  records(hamur.routes).some((route) => !route.islands)

/** Whether the client build holds an island page. */
export const buildsIslandPages = (hamur: HamurContext): boolean =>
  ((hamur.islands?.length ?? 0) > 0 || (hamur.serverIslands?.length ?? 0) > 0) &&
  (records(hamur.routes).some((route) => route.islands) || isIslandNotFound(hamur) || isIslandErrorPage(hamur))

/** Whether the client build holds the islands runtime and the island chunks: an island page and an island or a server island exist, or an island of a library folder. */
export function buildsIslands(hamur: HamurContext): boolean {
  return buildsIslandPages(hamur) || foreignIslands(hamur).length > 0
}

/** The chunk key of `islands-runtime`, the islands runtime a fully hydrated page loads for its foreign islands. */
export const ISLANDS_RUNTIME = "islands-runtime"

/** The directives modules added with `addIslandDirective`, in call order. */
export function moduleDirectives(hamur: HamurContext): ReadonlyArray<{ name: string; entry: string }> {
  return kitState(hamur).islandDirectives
}

/** The server entry's `islandDirectives`, the names `Island` accepts beyond the built-in ones; none without a module directive. */
export const islandDirectivesOption = (hamur: HamurContext): string[] => {
  const names = moduleDirectives(hamur).map(({ name }) => name)
  return names.length ? [`islandDirectives: ${q(names)}`] : []
}

/**
 * The client build's entries beside `#hamur/islands`, by chunk key: each island file, the island entry of the app's own library
 * (`ownIslandLibrary`) and of each second library, each
 * built-in directive module, the swap module, each module's directive, with an island page `island-app`, `replay-taps`, `island-plugins` where the app
 * has a client plugin and, but under `hamur dev`, `chunk-graph` and `island-waiting`, and, with an island of a library folder, `islands-runtime` and, when the client entry waits for an event
 * (`startsOnEvent`), `islands-start`; empty unless `buildsIslands`.
 */
export function islandChunkEntries(hamur: HamurContext): Array<{ key: string; file: string }> {
  if (!buildsIslands(hamur)) return []
  return [
    ...(foreignIslands(hamur).length ? [{ key: ISLANDS_RUNTIME, file: islandsRuntimeFile(hamur) }] : []),
    ...(foreignIslands(hamur).length && startsOnEvent(hamur)
      ? [{ key: ISLANDS_START_CHUNK, file: ISLANDS_START }]
      : []),
    ...(hamur.islands ?? []),
    ...[...ownIslandLibrary(hamur), ...usedIslandLibraries(hamur)].map(({ name, file }) => ({
      key: `${LIBRARY_CHUNKS}${name}`,
      file,
    })),
    ...BUILT_IN_DIRECTIVES.map((name) => ({
      key: `${DIRECTIVE_CHUNKS}${name}`,
      file: join(import.meta.dir, `../runtime/island-${name}.ts`),
    })),
    { key: "swap", file: SWAP },
    ...(buildsIslandPages(hamur) ? [{ key: ISLAND_APP_CHUNK, file: ISLAND_APP }] : []),
    ...(buildsIslandPages(hamur) && runningPlugins(hamur).length
      ? [{ key: ISLAND_PLUGINS_CHUNK, file: ISLAND_PLUGINS }]
      : []),
    ...(buildsIslandPages(hamur) && !hamur.options.dev
      ? [
          { key: CHUNK_GRAPH_CHUNK, file: ISLAND_CHUNK_GRAPH },
          { key: WAITING_CHUNK, file: ISLAND_WAITING },
        ]
      : []),
    ...(buildsIslandPages(hamur) ? [{ key: REPLAY_TAPS_CHUNK, file: REPLAY_TAPS }] : []),
    ...moduleDirectives(hamur).map(({ name, entry }) => ({ key: `${DIRECTIVE_CHUNKS}${name}`, file: entry })),
  ]
}

/** The chunk key of a component documents name: an island's own when its file is one, else `component/<name>`. */
export function documentChunkKey(hamur: HamurContext, { name, file }: { name: string; file: string }): string {
  const real = realPath(file)
  return (hamur.islands ?? []).find((island) => realPath(island.file) === real)?.key ?? `component/${name}`
}

/**
 * The client module of a page file the client build leaves out: the stylesheets its server render uses and its `meta.hydrate`,
 * never the page file, so neither the page nor what it imports reaches the client build; a navigation to it loads its document.
 */
export function islandPageFile(hamur: HamurContext, route: RouteRecord): string {
  const path = join(
    hamur.options.buildDir,
    "island-pages",
    `${route.name.replace(/[^\w-]/g, "_")}-${Bun.hash(relative(hamur.options.rootDir, route.file)).toString(36)}-client.js`,
  )
  const hydrate = hydrateOf(route)
  const meta = hydrate ? `{ hydrate: ${q(hydrate)} }` : "{}"
  const contents = `${styleImports(hamur, path, route.file)}export const meta = ${meta};\nexport default function IslandPage() {\n  return null;\n}\n`
  return writeGenerated(path, contents)
}

/** What an import of island `entry` of a library folder resolves to in the client build: its island reference, never its code. */
export function islandReferenceFile(hamur: HamurContext, entry: IslandEntry): string {
  return join(islandServerDir(hamur), `${entry.name}.ts`)
}

/** `.hamur/islands/<library>/<path>.ts`, the island reference of each island of each library folder. */
export function writeIslandReferences(hamur: HamurContext): void {
  for (const entry of foreignIslands(hamur))
    writeGenerated(
      islandReferenceFile(hamur, entry),
      `import { islandReference } from "hamur/adapter";\n\nexport default islandReference(${q(entry.key)}, ${q(entry.library)});\n`,
    )
}

/** The module of `islands-runtime`: `defineIslands`, which `connectIslands` calls with the page's app; in `hamur dev` it loads the island chunks as the client entry does. */
export function islandsRuntimeFile(hamur: HamurContext): string {
  const libraries = usedIslandLibraries(hamur)
  const { dev, appId } = hamur.options
  const importer = dev ? globalReference(appGlobal("_import", appId)) : "importChunk"
  const load = holdsDocuments(hamur) ? `, documentLoad(${importer})` : dev ? `, ${importer}` : ""
  return writeGenerated(
    join(islandServerDir(hamur), "runtime-client.js"),
    [
      `import { app } from "#hamur/config";`,
      `import { defineIslands as define } from ${q(DEFINE_ISLANDS)};`,
      ...(holdsDocuments(hamur)
        ? [
            `import { documentLoad } from ${q(DOCUMENT_NAMES)};`,
            ...(dev ? [] : [`import { importChunk } from ${q(PRELOAD)};`]),
          ]
        : []),
      `export function defineIslands(options) {`,
      `  define({ ...options, libraries: ${q(libraries.map(({ name }) => name))}, appLibraries: ${q(islandAppLibraries(hamur))}, baseURL: app.baseURL, buildAssetsDir: app.buildAssetsDir, trailingSlash: app.trailingSlash }${load});`,
      `}`,
      "",
    ].join("\n"),
  )
}

/**
 * `hamur dev`'s island chunk table, `<buildDir>/islands/dev-modules.js`: each chunk key to a function
 * importing its module, which Bun's dev bundler bundles. It sits beside the island modules, so an import of an island file stays one.
 */
export function devIslandModulesFile(hamur: HamurContext): string {
  const path = join(islandServerDir(hamur), "dev-modules.js")
  const entries = islandChunkEntries(hamur)
  return writeGenerated(
    path,
    `export default {\n${entries.map(({ key, file }) => `  ${q(key)}: () => import(${q(importPath(path, file))}),\n`).join("")}};\n`,
  )
}

/** What an import of island `entry` resolves to in the server build: its default export marked with its chunk key, which `Island` reads. */
export function islandServerFile(hamur: HamurContext, entry: IslandEntry): string {
  const library = islandLibraries(hamur).find(({ name }) => name === entry.library)
  const second = library ? `, ${q(library.name)}, library` : ""
  const path = join(islandServerDir(hamur), `${entry.name.replace(/\//g, "__")}-server.js`)
  const contents = `import component from ${q(importPath(path, entry.file))};\n${library ? `import * as library from ${q(importPath(path, Bun.resolveSync(library.serverEntry, hamur.options.rootDir)))};\n` : ""}import { markIsland } from ${q(importPath(path, ISLAND))};\nexport default markIsland(component, ${q(entry.key)}${second});\n`
  return writeGenerated(path, contents)
}

/**
 * The island's reference module of the server build, `<buildDir>/islands/<name with / as __>-reference.js`: its key and library,
 * no code, for an import whose every use is `on="only"`.
 */
export function islandReferenceServerFile(hamur: HamurContext, entry: IslandEntry): string {
  const path = join(islandServerDir(hamur), `${entry.name.replace(/\//g, "__")}-reference.js`)
  const marked = [q(entry.key), ...(entry.library ? [q(entry.library)] : [])].join(", ")
  return writeGenerated(
    path,
    `import { markIsland, referenceOnly } from ${q(importPath(path, ISLAND))};\nexport default markIsland(referenceOnly(${q(entry.key)}), ${marked});\n`,
  )
}

const islandsByFile = new WeakMap<IslandEntry[], Map<string, IslandEntry>>()

/** The island whose file is `file`, by its real path. */
export function islandOfFile(hamur: HamurContext, file: string): IslandEntry | undefined {
  const islands = hamur.islands
  if (!islands?.length) return undefined
  let byFile = islandsByFile.get(islands)
  if (!byFile) islandsByFile.set(islands, (byFile = new Map(islands.map((entry) => [realPath(entry.file), entry]))))
  return byFile.get(realPath(file))
}

export function islandServerDir(hamur: HamurContext): string {
  return join(hamur.options.buildDir, "islands")
}

/** One client plugin of `#hamur/plugins`, as the server reads it to choose the plugins an island page runs. */
export interface IslandPlugin {
  /** The record's `file`, as `addAppPlugin` returns it. */
  file: string
  /** Its `payload` keys. */
  payload: string[]
  /** Its own chunk; `chunkClosure` adds the static imports when served. */
  js: string[]
  /** Absent: registered without `islands`, it runs on every island page; else the keys of the islands whose client graph reaches a file of `islands.files`. */
  keys?: string[]
  links?: true
}

const STYLE_IMPORT = /import\s*(["'])[^"'\n]+\.(?:css|s[ac]ss|less|styl)\1\s*;?/g
const DEFINE_IMPORT = /import\s*\{\s*definePlugin\s*\}\s*from\s*(["'])hamur\/app\1\s*;?/g
const PARAMS = String.raw`\([\w$\s,]*\)`
const EMPTY = String.raw`(?:async\s*)?(?:(?:${PARAMS}|[\w$]+)\s*=>|function\b\s*[\w$]*\s*${PARAMS})\s*\{\s*\}`
const NO_SETUP = new RegExp(String.raw`^export\s+default\s+(?:definePlugin\s*\(\s*${EMPTY}\s*\)|${EMPTY})\s*;?$`)
const transpiler = new Bun.Transpiler({ loader: "ts" })

/** A plugin that only imports stylesheets: its setup is empty, so a page needs its CSS and none of its JavaScript. */
function onlyStyles(src: string): boolean {
  let code: string
  try {
    code = transpiler.transformSync(readFileSync(src, "utf8"))
  } catch {
    return false
  }
  const rest = code.replace(STYLE_IMPORT, "")
  return rest !== code && NO_SETUP.test(rest.replace(DEFINE_IMPORT, "").trim())
}

/** The client plugins with code to run in the browser. */
const runningPlugins = (hamur: HamurContext) =>
  pluginsFor(hamur.plugins ?? [], "client").filter((plugin) => !onlyStyles(plugin.src))

/** The `file` of each client plugin registered with `islands.links`, known before the bundle. */
export const linkPluginFiles = (hamur: HamurContext): string[] =>
  runningPlugins(hamur)
    .filter((plugin) => plugin.islands?.links)
    .map((plugin) => shownFile(hamur.options.rootDir, plugin.src))

/**
 * `manifest.islands.plugins`: each client plugin that runs code, in `#hamur/plugins` order, with the islands that reach a file of its `islands.files`
 * through the client metafile's input graph, static and dynamic imports, packages included. Only an island of a library that reads
 * the islands' app counts: any other has no app to read.
 */
export function islandPluginTable(
  hamur: HamurContext,
  metafile: Bun.BuildMetafile,
  publicPath: string,
): IslandPlugin[] {
  const plugins = runningPlugins(hamur)
  if (!plugins.length) return []
  const inputs = metafile.inputs
  const inputOf = new Map<string, string>()
  for (const input of Object.keys(inputs))
    if (!/^[\w-]+:/.test(input) || isAbsolute(input)) inputOf.set(realPath(metafilePath(input)), input)
  const chunkOf = new Map<string, string>()
  for (const [path, output] of Object.entries(metafile.outputs))
    if (output.entryPoint && !output.entryPoint.startsWith("hamur-virtual:") && path.endsWith(".js"))
      chunkOf.set(realPath(metafilePath(output.entryPoint)), `${publicPath}${path.replace(/^\.\//, "")}`)
  const reading = islandAppLibraries(hamur)
  const islands = (hamur.islands ?? []).filter((island) => reading.includes(island.library ?? hamur.adapter.name))
  const reached = new Map<IslandEntry, Set<string>>()
  const reachOf = (island: IslandEntry): Set<string> => {
    let found = reached.get(island)
    if (found) return found
    found = new Set<string>()
    const start = inputOf.get(realPath(island.file))
    const queue = start === undefined ? [] : [start]
    for (const input of queue) found.add(input)
    for (let at = 0; at < queue.length; at++)
      for (const dependency of inputs[queue[at]!]?.imports ?? []) {
        const next = dependency.entryPoint ?? dependency.path
        if (inputs[next] === undefined || found.has(next)) continue
        found.add(next)
        queue.push(next)
      }
    reached.set(island, found)
    return found
  }
  return plugins.map((plugin) => {
    const own = chunkOf.get(realPath(plugin.src))
    const entry: IslandPlugin = {
      file: shownFile(hamur.options.rootDir, plugin.src),
      payload: plugin.payload ?? [],
      js: own ? [own] : [],
    }
    if (!plugin.islands) return entry
    const files = plugin.islands.files.flatMap((file) => inputOf.get(realPath(file)) ?? [])
    entry.keys = files.length
      ? islands.filter((island) => files.some((file) => reachOf(island).has(file))).map((island) => island.key)
      : []
    if (plugin.islands.links) entry.links = true
    return entry
  })
}

/** The entry lines that give an island page the config its runtime does not take: none while each key has its default. */
export function islandConfigLines(hamur: HamurContext): { imports: string[]; calls: string[] } {
  const { dev, devServer } = hamur.options
  const app = hamur.options.app as Partial<ResolvedConfig["app"]> | undefined
  const { routeAnnouncer, linkProtocols = DEFAULT_LINK_PROTOCOLS } = app ?? {}
  const protocols = new Set(linkProtocols.map((protocol) => protocol.toLowerCase()))
  const ownProtocols =
    protocols.size !== DEFAULT_LINK_PROTOCOLS.length ||
    DEFAULT_LINK_PROTOCOLS.some((protocol) => !protocols.has(protocol))
  const config = [
    ...(routeAnnouncer === false || (routeAnnouncer && routeAnnouncer.politeness !== "polite")
      ? ["routeAnnouncer: app.routeAnnouncer"]
      : []),
    ...(dev && devServer?.prefetch !== true ? ["prefetch: false"] : []),
  ]
  return {
    imports: [
      ...(config.length ? [`import { setIslandPageConfig } from ${q(ISLAND_PAGE)};`] : []),
      ...(ownProtocols ? [`import { setLinkProtocols } from ${q(URLS)};`] : []),
    ],
    calls: [
      ...(config.length ? [`setIslandPageConfig({ ${config.join(", ")} });`] : []),
      ...(ownProtocols ? ["setLinkProtocols(app.linkProtocols);"] : []),
    ],
  }
}

/**
 * `#hamur/islands`, the islands runtime: one custom element, the transport and the app's client plugins as records, no app entry and no
 * library: the island entry of each library, the app's own included, is a chunk loaded when the first island of that library starts.
 * The chunk graph is imported only for a chunk the page's chunk table does not name.
 */
export function islandsRuntimeModule(hamur: HamurContext): string {
  const libraries = [...ownIslandLibrary(hamur), ...usedIslandLibraries(hamur)]
  const plugins = runningPlugins(hamur).length > 0
  const links = linkPluginFiles(hamur)
  const config = islandConfigLines(hamur)
  const options = [
    `libraries: ${q(libraries.map(({ name }) => name))}`,
    `appLibraries: ${q(islandAppLibraries(hamur))}`,
    "baseURL: app.baseURL",
    "buildAssetsDir: app.buildAssetsDir",
    "trailingSlash: app.trailingSlash",
    ...(hamur.options.dev ? [] : ["cdnURL: app.cdnURL", `chunkGraph: () => import(${q(ISLAND_CHUNK_GRAPH)})`]),
    ...serverIslandsOption(hamur),
    "viewTransition: app.viewTransition",
    ...(plugins ? ["plugins"] : []),
  ]
  return [
    `import "#hamur/transport";`,
    `import "#hamur/reroute";`,
    `import { app } from "#hamur/config";`,
    `import { ${holdsDocuments(hamur) ? "loadIslandChunk, " : ""}startIslands } from ${q(RUNTIME)};`,
    ...(links.length ? [`import { setLinkPlugins } from ${q(ISLAND_LINK)};`] : []),
    ...(plugins ? [`import plugins from "#hamur/plugins";`] : []),
    ...serverIslandsImport(hamur),
    ...islandDocumentsImport(hamur),
    ...config.imports,
    ...config.calls,
    ...(links.length ? [`setLinkPlugins(${q(links)});`] : []),
    `startIslands({ ${options.join(", ")} }${
      holdsDocuments(hamur)
        ? `, islandDocuments(loadIslandChunk${hamur.options.dev ? "" : `, () => import(${q(ISLAND_CHUNK_GRAPH)})`})`
        : ""
    });`,
    "",
  ].join("\n")
}
