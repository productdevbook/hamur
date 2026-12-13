import type { ResolvedRoute } from "../../adapter/types.ts"
import type { Manifest } from "../../build/context.ts"
import { type LazyRoute, ROOT_NOT_FOUND_ID } from "../../app/routes.ts"
import { chunkClosure } from "../chunk-closure.ts"
import { chunkPrefix } from "../../shared/app-id.ts"
import { ISLAND_APP_CHUNK, LIBRARY_CHUNKS } from "../../app/island.ts"
import { importMapText } from "../document.ts"

/** `lost`: the URL matches no page, so the not-found component in the `Outlet` of the chain's last route, or the root one, shows too. `slots`: what the slots render. */
export function routeAssets(
  manifest: Manifest,
  chain: LazyRoute[],
  layout?: string,
  lost = false,
  slots: string[] = [],
) {
  const shown = lost
    ? [chain.length ? manifest.outletNotFound?.[chain.at(-1)!.name] : manifest.notFound?.[ROOT_NOT_FOUND_ID]]
    : []
  const entries = [
    ...(manifest.root ? [manifest.root] : []),
    ...(layout ? [manifest.layouts?.[layout], manifest.loaders?.[`layout:${layout}`]] : []),
    ...[...chain.map((route) => route.name), ...slots].flatMap((name) => [
      manifest.routes[name],
      manifest.loaders?.[name],
      manifest.boundaries?.[name],
      manifest.notFound?.[name],
      manifest.templates?.[name],
      manifest.folderConfig?.[name],
      manifest.pending?.[name],
    ]),
    ...shown,
  ]
  return {
    entry: manifest.entry,
    js: chunkClosure(manifest, [
      ...(manifest.app?.js ?? []),
      ...(manifest.plugins?.js ?? []),
      ...entries.flatMap((entry) => entry?.js ?? []),
    ]),
    css: manifest.css,
    routeCss: entries.flatMap((entry) => entry?.css ?? []),
  }
}

/**
 * The islands runtime, the app's client plugins it runs, and the chunks an island page rendered, by chunk key; the JS of a
 * `lazy` key waits for its directive, and the islands' app (`island-app`) is preloaded only beside an island that starts at load
 * whose library reads it (`islands.appLibraries`).
 */
export function islandAssets(
  manifest: Manifest,
  islands: NonNullable<Manifest["islands"]>,
  keys: string[],
  lazy: string[],
) {
  const chunks = keys.flatMap((key) => islands.chunks[key] ?? [])
  const eagerKeys = keys.filter((key) => !lazy.includes(key))
  const readsApp = eagerKeys.some(
    (key) => key.startsWith(LIBRARY_CHUNKS) && islands.appLibraries.includes(key.slice(LIBRARY_CHUNKS.length)),
  )
  const eager = [...eagerKeys, ...(readsApp ? [ISLAND_APP_CHUNK] : [])].flatMap((key) => islands.chunks[key] ?? [])
  const { runtime = "" } = islands
  return {
    entry: runtime,
    js: chunkClosure(manifest, [
      runtime,
      ...islands.js,
      ...(manifest.plugins?.js ?? []),
      ...eager.flatMap((chunk) => chunk.js),
    ]).filter((url) => url !== runtime),
    css: chunks.flatMap((chunk) => chunk.css),
  }
}

/** An island page's island chunk table: the specifier of each chunk of `keys`, of `island-app` and of `swap`, and the URL of its file; `undefined` when none has one. */
export function islandChunkTable(
  islands: NonNullable<Manifest["islands"]>,
  keys: string[],
  appId: string,
): Record<string, string> | undefined {
  const prefix = chunkPrefix(appId)
  const table: Record<string, string> = {}
  for (const key of [...keys, ISLAND_APP_CHUNK, "swap"]) {
    const url = islands.chunks[key]?.js[0]
    if (url) table[`${prefix}${key}`] = url
  }
  return Object.keys(table).length ? table : undefined
}

/** The islands runtime of a fully hydrated page, `islands-runtime`, and the chunks of the foreign islands it rendered: preloads only, as the page's own entry runs. */
export function foreignIslandAssets(
  manifest: Manifest,
  islands: NonNullable<Manifest["islands"]>,
  keys: string[],
  lazy: string[],
) {
  const runtime = islands.chunks[FOREIGN_RUNTIME]
  const eager = keys.filter((key) => !lazy.includes(key)).flatMap((key) => islands.chunks[key] ?? [])
  return {
    entry: "",
    js: chunkClosure(manifest, [...(runtime?.js ?? []), ...eager.flatMap((chunk) => chunk.js)]),
    css: keys.flatMap((key) => islands.chunks[key]?.css ?? []),
  }
}

const FOREIGN_RUNTIME = "islands-runtime"

/** An island page's `modules`: `authz` and the keys the client plugins read, the rest of the module data staying on the server. */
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
