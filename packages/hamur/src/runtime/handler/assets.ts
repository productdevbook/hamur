import type { ResolvedRoute } from "../../adapter/types.ts"
import type { Manifest } from "../../build/context.ts"
import { type LazyRoute, ROOT_NOT_FOUND_ID } from "../../app/routes.ts"
import { chunkClosure, positionsOf } from "../chunk-closure.ts"
import { chunkPrefix } from "../../shared/app-id.ts"
import {
  CHUNK_GRAPH_CHUNK,
  ISLAND_APP_CHUNK,
  ISLAND_PLUGINS_CHUNK,
  ISLANDS_START_CHUNK,
  LIBRARY_CHUNKS,
  WAITING_CHUNK,
} from "../../app/island-keys.ts"
import { renderedIslands } from "../../app/island.ts"
import { renderedServerIslands } from "../../app/server-island.ts"
import type { AppContext } from "../../app/app.ts"
import type { WaitingChunks } from "../chunk-table.ts"
import { importMapText, type Subresources } from "../document.ts"
import { pluginsRan, type RanPlugin } from "../../app/plugin.ts"
import { type LazyStylesTable, placeStyles, type PlacedStyle } from "../lazy-styles.ts"

/**
 * The files a page's start imports: the app modules, the client plugins and the JS of each record its route chain, layout and slots
 * show. `lost`: the URL matches no page, so the not-found component in the `Outlet` of the chain's last route, or the root one, shows
 * too. `slots`: what the slots render.
 */
export function routeRoots(
  manifest: Manifest,
  chain: LazyRoute[],
  layout?: string,
  lost = false,
  slots: string[] = [],
): { roots: string[]; css: string[]; layoutCss: number; styles: Array<{ key: string; own: string[] }> } {
  type Shown = [key: string, entry: { js: string[]; css: string[] } | undefined]
  const last = chain.at(-1)
  const around: Shown[] = [
    ["root", manifest.root],
    ...(layout ? [[`layout/${layout}`, manifest.layouts?.[layout]] as Shown] : []),
  ]
  const entries: Shown[] = [
    ...around,
    ...[...chain.map((route) => route.name), ...slots].flatMap((name): Shown[] => [
      [`route/${name}`, manifest.routes[name]],
      [`error/${name}`, manifest.boundaries?.[name]],
      [`not-found/${name}`, manifest.notFound?.[name]],
      [`template/${name}`, manifest.templates?.[name]],
      [`config/${name}`, manifest.folderConfig?.[name]],
      [`pending/${name}`, manifest.pending?.[name]],
    ]),
    ...(!lost
      ? []
      : last
        ? [[`outlet-not-found/${last.name}`, manifest.outletNotFound?.[last.name]] as Shown]
        : [[`not-found/${ROOT_NOT_FOUND_ID}`, manifest.notFound?.[ROOT_NOT_FOUND_ID]] as Shown]),
  ]
  return {
    roots: [
      ...(manifest.app?.js ?? []),
      ...(manifest.plugins?.js ?? []),
      ...entries.flatMap(([, entry]) => entry?.js ?? []),
    ],
    css: entries.flatMap(([, entry]) => entry?.css ?? []),
    layoutCss: around.flatMap(([, entry]) => entry?.css ?? []).length,
    styles: [{ key: "app", own: manifest.css }, ...entries.map(([key, entry]) => ({ key, own: entry?.css ?? [] }))],
  }
}

/** The stylesheets of a page some `import()` can add to: all it can link, in cascade order, and its CSS keys. */
export interface LazyPage {
  table: LazyStylesTable
  keys: string[]
  placed: PlacedStyle[]
}

const lazyPages = new WeakMap<LazyStylesTable, Map<string, LazyPage | undefined>>()

/** The `LazyPage` of a page, made once for its `routeRoots` arguments; `undefined` when no `import()` of it brings CSS. */
export function lazyPage(
  manifest: Manifest,
  chain: LazyRoute[],
  layout: string | undefined,
  lost: boolean,
  slots: string[],
): LazyPage | undefined {
  const table = manifest.lazyStyles
  if (!table) return undefined
  let pages = lazyPages.get(table)
  if (!pages) lazyPages.set(table, (pages = new Map()))
  const { styles } = routeRoots(manifest, chain, layout, lost, slots)
  const keys = styles.map(({ key }) => key)
  const id = keys.join("\0")
  if (pages.has(id)) return pages.get(id)
  const holders = new Map(table.held.map(({ css, by }) => [css, by]))
  const placed = placeStyles(
    styles.map(({ key, own }) => ({ key, own, later: Object.hasOwn(table.order, key) ? table.order[key]! : [] })),
    (url) => holders.get(url) ?? [],
  )
  const page = placed.some(({ lazy }) => lazy) ? { table, keys, placed } : undefined
  pages.set(id, page)
  return page
}

/** The assets of the components a page's documents took from files. */
export interface DocumentComponentAssets {
  js: string[]
  css: string[]
}

/** The own entry of `name`, which may be `constructor`. */
const documentEntry = ({ documentComponents = {} }: Manifest, name: string): DocumentComponentAssets | undefined =>
  Object.hasOwn(documentComponents, name) ? documentComponents[name] : undefined

export const documentComponentAssets = (
  manifest: Manifest,
  names: readonly string[],
  scripts: boolean,
): DocumentComponentAssets => {
  const found = names.flatMap((name) => documentEntry(manifest, name) ?? [])
  return { js: scripts ? found.flatMap(({ js }) => js) : [], css: found.flatMap(({ css }) => css) }
}

/** Those of `names` the browser can load: each whose chunk the client build holds, and every one in dev and with a single client bundle. */
export const clientDocumentComponents = (manifest: Manifest, names: readonly string[]): string[] =>
  manifest.documentComponents ? names.filter((name) => documentEntry(manifest, name)?.js.length) : [...names]

/** The entry, the static closure of `routeRoots` and `components` and the CSS of a page; the other arguments are `routeRoots`'. */
export function routeAssets(
  manifest: Manifest,
  chain: LazyRoute[],
  layout?: string,
  lost = false,
  slots: string[] = [],
  components: DocumentComponentAssets = { js: [], css: [] },
) {
  const { roots, css, layoutCss } = routeRoots(manifest, chain, layout, lost, slots)
  return {
    entry: manifest.entry,
    js: chunkClosure(manifest, [...roots, ...components.js]),
    css: manifest.css,
    routeCss: css,
    layoutCss,
    componentCss: components.css,
  }
}

/** What an island page's render showed the server, from which it chooses the page's island plugins. */
export interface IslandPageRender {
  /** The chunk keys of the islands it rendered (`renderedIslands`), the `on="only"` and lazy ones included. */
  keys: readonly string[]
  /** The library of each `on="only"` island. */
  only: readonly string[]
  /** An island's own render resolved a `Link`. */
  linked: boolean
  /** The page holds a server island, whose answer brings islands the page cannot know. */
  serverIslands: boolean
  /** The plugins the server ran on the page's app (`pluginsRan`), whose `dependsOn` adds the plugins they name. */
  ran?: readonly RanPlugin[]
}

/** What the island page `app` rendered, for `islandPluginsOf`; `undefined` on any other page. */
export function islandPageRender(app: AppContext): IslandPageRender | undefined {
  const islands = renderedIslands(app)
  if (!islands) return undefined
  return {
    keys: islands.keys,
    only: islands.only,
    linked: islands.linked,
    serverIslands: renderedServerIslands(app).length > 0,
    ran: pluginsRan(app),
  }
}

/**
 * The page's island plugins, by `file` in `#hamur/plugins` order: each client plugin registered without `islands`; each whose
 * `keys` holds an island the page rendered; each with `links` when an island rendered a `Link`, or the page holds an `on="only"`
 * island of a library that reads the islands' app; each with `keys` or `links` when the page holds a server island; and each a
 * listed plugin the server ran names in `dependsOn`.
 */
export function islandPluginsOf(islands: NonNullable<Manifest["islands"]>, page: IslandPageRender): string[] {
  const table = islands.plugins ?? []
  if (!table.length) return []
  const unseen = page.only.some((library) => islands.appLibraries.includes(library))
  const listed = new Set(
    table
      .filter(
        ({ keys, links }) =>
          !keys ||
          keys.some((key) => page.keys.includes(key)) ||
          (links && (page.linked || unseen)) ||
          (page.serverIslands && (keys.length > 0 || links)),
      )
      .map(({ file }) => file),
  )
  const known = new Set(table.map(({ file }) => file))
  const ran = page.ran ?? []
  for (let added = true; added;) {
    added = false
    for (const plugin of ran) {
      if (plugin.file === undefined || !listed.has(plugin.file)) continue
      for (const other of ran)
        if (
          other.file !== undefined &&
          !listed.has(other.file) &&
          known.has(other.file) &&
          plugin.dependsOn.includes(other.name)
        ) {
          listed.add(other.file)
          added = true
        }
    }
  }
  return table.filter(({ file }) => listed.has(file)).map(({ file }) => file)
}

/** The `app.modulePayload` keys of the island plugins `plugins` names, which an island page's payload carries beside `authz`. */
export function islandPayloadKeys(islands: NonNullable<Manifest["islands"]>, plugins: readonly string[]): string[] {
  return [
    ...new Set((islands.plugins ?? []).filter(({ file }) => plugins.includes(file)).flatMap(({ payload }) => payload)),
  ]
}

/** The chunks of the island plugins `plugins` names, which the islands runtime imports at start. */
export const islandPluginJs = (islands: NonNullable<Manifest["islands"]>, plugins: readonly string[]): string[] =>
  (islands.plugins ?? []).filter(({ file }) => plugins.includes(file)).flatMap(({ js }) => js)

/**
 * The islands runtime, the chunks of the page's island plugins (`plugins`), and the chunks an island page rendered, by chunk
 * key; the JS of a `lazy` key waits for its directive, with what preloads its imports then (`island-waiting`) ahead, and the islands' app (`island-app`) is preloaded when the page lists an
 * island plugin, with what runs them (`island-plugins`), or beside an island that starts at load whose library reads it (`islands.appLibraries`).
 */
export function islandAssets(
  manifest: Manifest,
  islands: NonNullable<Manifest["islands"]>,
  keys: string[],
  lazy: string[],
  plugins: readonly string[] = [],
) {
  const chunks = keys.flatMap((key) => islands.chunks[key] ?? [])
  const eagerKeys = keys.filter((key) => !lazy.includes(key))
  const readsApp =
    plugins.length > 0 ||
    eagerKeys.some(
      (key) => key.startsWith(LIBRARY_CHUNKS) && islands.appLibraries.includes(key.slice(LIBRARY_CHUNKS.length)),
    )
  const eager = [
    ...eagerKeys,
    ...(readsApp ? [ISLAND_APP_CHUNK] : []),
    ...(plugins.length ? [ISLAND_PLUGINS_CHUNK] : []),
    ...(lazy.length ? [WAITING_CHUNK] : []),
  ].flatMap((key) => islands.chunks[key] ?? [])
  const { runtime = "" } = islands
  return {
    entry: runtime,
    js: chunkClosure(manifest, [
      runtime,
      ...islands.js,
      ...islandPluginJs(islands, plugins),
      ...eager.flatMap((chunk) => chunk.js),
    ]).filter((url) => url !== runtime),
    css: chunks.flatMap((chunk) => chunk.css),
  }
}

/**
 * A page's chunk table: the specifier of each of `urls` that has a chunk key, then of the chunk of each of `islandKeys`, and the URL of
 * its file; a specifier the import map names is left out. `undefined` when none is left.
 */
export function chunkTable(
  manifest: Manifest,
  urls: readonly string[],
  islandKeys: readonly string[],
  appId: string,
): Record<string, string> | undefined {
  const prefix = chunkPrefix(appId)
  const mapped = manifest.importMap ?? {}
  const table: Record<string, string> = {}
  const add = (key: string, url: string | undefined) => {
    const specifier = `${prefix}${key}`
    if (key && url && !Object.hasOwn(mapped, specifier)) table[specifier] ??= url
  }
  const { chunks } = manifest
  const positions = chunks && positionsOf(chunks)
  for (const url of urls) {
    const at = positions?.get(url)
    if (at !== undefined) add(chunks!.keys[at] ?? "", url)
  }
  for (const key of islandKeys) add(key, manifest.islands?.chunks[key]?.js[0])
  return Object.keys(table).length ? table : undefined
}

const mappedURLs = new WeakMap<Manifest, ReadonlySet<string>>()

/** The URLs the import map gives. */
function mappedOf(manifest: Manifest): ReadonlySet<string> {
  let urls = mappedURLs.get(manifest)
  if (!urls) mappedURLs.set(manifest, (urls = new Set(Object.values(manifest.importMap ?? {}))))
  return urls
}

/**
 * The `waiting` member of a page's payload: what each of `lazy`, the chunk keys that wait for a directive, imports statically beyond
 * `loaded`, the files the page's start loads; on an island page also the islands' app, when one of their libraries reads it, and the
 * module that reads the chunk graph, when one of them has `import()`s. `undefined` when there is nothing to tell.
 */
export function waitingOf(
  manifest: Manifest,
  lazy: readonly string[],
  loaded: readonly string[],
  hydrated: boolean,
  crossOrigin?: Subresources["crossOrigin"],
): WaitingChunks | undefined {
  const { chunks, islands } = manifest
  if (!lazy.length || !chunks || !islands) return undefined
  const positions = positionsOf(chunks)
  const loading = new Set(chunks.loads)
  const held = new Set(loaded)
  const mapped = mappedOf(manifest)
  const at = new Map<string, number>()
  const of: Record<string, number[]> = {}
  const loads: Record<string, string[]> = {}
  const add = (key: string) => {
    const file = islands.chunks[key]?.js[0]
    if (file === undefined || held.has(file)) return
    const own: number[] = []
    const parts: string[] = []
    for (const url of chunkClosure(manifest, [file])) {
      const position = positions.get(url)
      const name = position === undefined ? "" : chunks.keys[position]!
      if (!name || held.has(url)) continue
      if (loading.has(position!)) parts.push(name)
      if (url === file) continue
      const named = mapped.has(url) ? name : url
      if (!at.has(named)) at.set(named, at.size)
      own.push(at.get(named)!)
    }
    if (own.length) of[key] = own
    if (parts.length) loads[key] = parts
  }
  for (const key of lazy) add(key)
  if (!hydrated) {
    if (islands.appLibraries.some((library) => lazy.includes(`${LIBRARY_CHUNKS}${library}`))) add(ISLAND_APP_CHUNK)
    if (Object.keys(loads).length) add(CHUNK_GRAPH_CHUNK)
  }
  const reads = Object.keys(loads).length > 0
  if (!at.size && !reads) return undefined
  return { keys: [...at.keys()], of, ...(reads ? { loads } : {}), ...(crossOrigin ? { crossOrigin } : {}) }
}

const routeTables = new WeakMap<Manifest, Map<string, Record<string, string> | undefined>>()

/** `chunkTable` of the `routeRoots` of a page, made once per manifest for each route chain, layout, `lost` and slots; the table is shared and never written. */
export function routeChunkTable(
  manifest: Manifest,
  chain: LazyRoute[],
  layout: string | undefined,
  lost: boolean,
  slots: string[],
  appId: string,
): Record<string, string> | undefined {
  let tables = routeTables.get(manifest)
  if (!tables) routeTables.set(manifest, (tables = new Map()))
  const key = [appId, layout ?? "", lost ? "1" : "", slots.join("\0"), ...chain.map((route) => route.name)].join("\n")
  if (tables.has(key)) return tables.get(key)
  const table = chunkTable(manifest, routeRoots(manifest, chain, layout, lost, slots).roots, [], appId)
  tables.set(key, table)
  return table
}

/** The island keys of the chunk table of a page that rendered the islands `keys`: those, `islands-runtime` on a fully hydrated page and `chunk-graph` on an island page, `island-app`, `island-plugins` when the page lists `plugins`, `island-waiting` when a key is `lazy`, and `swap`. */
export const tableIslandKeys = (
  keys: readonly string[],
  hydrated: boolean,
  plugins: readonly string[] = [],
  lazy: readonly string[] = [],
): string[] => [
  ...keys,
  ...(hydrated ? [FOREIGN_RUNTIME] : [CHUNK_GRAPH_CHUNK]),
  ISLAND_APP_CHUNK,
  ...(plugins.length ? [ISLAND_PLUGINS_CHUNK] : []),
  ...(lazy.length ? [WAITING_CHUNK] : []),
  "swap",
]

/**
 * The islands runtime of a fully hydrated page, `islands-runtime`, and the chunks of the foreign islands it rendered: preloads only, as
 * the page's own entry runs. With `waits`, on a page whose entry waits for an event, `entry` is the script that starts the islands.
 */
export function foreignIslandAssets(
  manifest: Manifest,
  islands: NonNullable<Manifest["islands"]>,
  keys: string[],
  lazy: string[],
  waits = false,
) {
  const runtime = islands.chunks[FOREIGN_RUNTIME]
  const start = waits ? (islands.chunks[ISLANDS_START_CHUNK]?.js ?? []) : []
  const eager = keys.filter((key) => !lazy.includes(key)).flatMap((key) => islands.chunks[key] ?? [])
  return {
    entry: start[0] ?? "",
    js: chunkClosure(manifest, [...start, ...(runtime?.js ?? []), ...eager.flatMap((chunk) => chunk.js)]),
    css: keys.flatMap((key) => islands.chunks[key]?.css ?? []),
  }
}

const FOREIGN_RUNTIME = "islands-runtime"

/** An island page's `modules`: `authz` and the keys its island plugins read, the rest of the module data staying on the server. */
export function islandModules(
  modulePayload: Record<string, unknown> | undefined,
  keys: readonly string[],
): { modules?: Record<string, unknown> } {
  const modules: Record<string, unknown> = {}
  for (const key of ["authz", ...keys]) if (modulePayload && key in modulePayload) modules[key] = modulePayload[key]
  return Object.keys(modules).length ? { modules } : {}
}

/** The route every island reads, on the server and in the browser: `meta` and `matched` stay on the server and the server never sees the hash. */
export const islandRoute = ({ name, path, fullPath, params, query, search }: ResolvedRoute): ResolvedRoute =>
  ({ name, path, fullPath, params, query, search, hash: "", meta: {}, matched: [] }) as ResolvedRoute

export interface Registration {
  /** The registration script's file and the chunks it imports, its imports first. */
  files: string[]
  /** The import map of those chunks alone, `""` when it imports none: the whole map a page with scripts has, for a page that ships only this script. */
  importMapSource: string
  importMapHash?: Promise<string>
}

const registrations = new WeakMap<Manifest, Registration>()

/** The registration script of the service worker, `undefined` when the build has none. */
export function registrationOf(manifest: Manifest): Registration | undefined {
  const script = manifest.registerSW
  if (!script) return undefined
  let found = registrations.get(manifest)
  if (!found) {
    const files = chunkClosure(manifest, [script])
    const loaded = new Set(files)
    const imports = Object.entries(manifest.importMap ?? {}).filter(([, url]) => loaded.has(url))
    const integrity = files.flatMap((url) => {
      const digest = manifest.integrity?.[url]
      return digest ? [[url, digest] as const] : []
    })
    registrations.set(
      manifest,
      (found = {
        files,
        importMapSource: importMapText(Object.fromEntries(imports), Object.fromEntries(integrity)),
      }),
    )
  }
  return found
}
