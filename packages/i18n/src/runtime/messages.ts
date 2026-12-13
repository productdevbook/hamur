import type { AppContext } from "hamur/app"
import type { RichParts } from "../types.ts"
import { catalogURL } from "./catalog-loader.ts"
import type { Formatters } from "./format.ts"

/** A message with tags returns its parts; any other returns a string. */
export type Message = string | ((args: Record<string, unknown>, f: Formatters) => string | RichParts)
export type Catalog = Record<string, Message>
export type MessageLoaders = Record<string, () => Promise<{ default: Catalog; fallbacks?: string[] }>>
/** Locale code → `_shared` and route base name → its chunk, under `split: "route"` on the client. */
export type RouteMessageLoaders = Record<string, Record<string, () => Promise<{ default: Catalog }>>>
/** `#hamur/i18n/chunks`: a locale's chunk URL, or under `split: "route"` its `_shared` and route chunk URLs. */
export type MessageChunks = Record<string, string | Record<string, string>>
/** The island pages' messages in a build: what the islands read, one chunk per locale, which an island page loads in place of its route's. */
export interface IslandMessages {
  /** The base names of the island pages. */
  pages: readonly string[]
  /** Locale code → its chunk's loader, on the client. */
  loaders: Record<string, () => Promise<{ default: Catalog }>>
  /** Locale code → its chunk's URL. */
  chunks: Record<string, string>
}

export interface MessageStore {
  load(code: string): Promise<void>
  loadAll(): Promise<void>
  get(code: string): Catalog | undefined
  /** Keys the build filled from the default locale (dev builds only). */
  filled(code: string): ReadonlySet<string> | undefined
  /** The `_shared` chunk and the route's chunk of `code` once each; the whole catalog when the build did not split; the islands' chunk for an island page. */
  loadRoute(code: string, base: string | undefined): Promise<void>
  install(loaders: MessageLoaders, chunks?: MessageChunks, routes?: RouteMessageLoaders, islands?: IslandMessages): void
  /** The chunk URLs the page of route `base` needs in `code`. */
  chunksOf(code: string, base: string | undefined): string[]
  /** The run-time catalog of `code`, whose messages win over the file catalog's key by key. */
  remote(code: string): Catalog | undefined
  /** `undefined` drops it, so the file catalog answers. */
  setRemote(code: string, catalog: Catalog | undefined): void
}

/** The compiled catalogs of the locales loaded so far; a locale loads once. */
export function createMessageStore(): MessageStore {
  let loaders: MessageLoaders = {}
  let chunks: MessageChunks = {}
  let routes: RouteMessageLoaders = {}
  let islands: IslandMessages = { pages: [], loaders: {}, chunks: {} }
  const islandPage = (base: string | undefined) => base !== undefined && islands.pages.includes(base)
  const parts = new Map<string, Set<string>>()
  const catalogs = new Map<string, Catalog>()
  const fills = new Map<string, Set<string>>()
  const pending = new Map<string, Promise<void>>()
  const remotes = new Map<string, Catalog>()
  const store: MessageStore = {
    load(code) {
      if (catalogs.has(code)) return Promise.resolve()
      let promise = pending.get(code)
      if (!promise) {
        const loader = loaders[code]
        if (!loader) return Promise.reject(new Error(`i18n: no messages for locale "${code}"`))
        promise = loader().then(
          (module) => {
            catalogs.set(code, module.default)
            if (module.fallbacks?.length) fills.set(code, new Set(module.fallbacks))
            pending.delete(code)
          },
          (error) => {
            pending.delete(code)
            throw error
          },
        )
        pending.set(code, promise)
      }
      return promise
    },
    async loadRoute(code, base) {
      const island = islandPage(base) ? islands.loaders[code] : undefined
      const own = island ? { _islands: island } : routes[code]
      if (!own) return store.load(code)
      const names = island ? ["_islands"] : ["_shared", ...(base !== undefined && own[base] ? [base] : [])]
      const held = parts.get(code) ?? new Set<string>()
      parts.set(code, held)
      const wanted = names.filter((name) => !held.has(name))
      if (wanted.length === 0 && catalogs.has(code)) return
      const loaded = await Promise.all(
        wanted.map((name) => own[name]!().then((module) => [name, module.default] as const)),
      )
      const catalog = catalogs.get(code) ?? {}
      for (const [name, messages] of loaded) {
        held.add(name)
        Object.assign(catalog, messages)
      }
      catalogs.set(code, catalog)
    },
    async loadAll() {
      await Promise.all(Object.keys(loaders).map((code) => store.load(code)))
    },
    get: (code) => catalogs.get(code),
    filled: (code) => fills.get(code),
    install(next, urls = {}, split = {}, island = { pages: [], loaders: {}, chunks: {} }) {
      loaders = next
      chunks = urls
      routes = split
      islands = island
    },
    chunksOf(code, base) {
      const island = islandPage(base) ? islands.chunks[code] : undefined
      if (island !== undefined) return [island]
      const own = chunks[code]
      if (own === undefined) return []
      if (typeof own === "string") return [own]
      return [own._shared, base === undefined ? undefined : own[base]].filter(
        (href): href is string => href !== undefined,
      )
    },
    remote: (code) => remotes.get(code),
    setRemote(code, catalog) {
      if (catalog) remotes.set(code, catalog)
      else remotes.delete(code)
    },
  }
  return store
}

export const messageStore = createMessageStore()

export const loadMessages = (code: string): Promise<void> => messageStore.load(code)

export const loadAllMessages = (): Promise<void> => messageStore.loadAll()

export const loadRouteMessages = (code: string, base: string | undefined): Promise<void> =>
  messageStore.loadRoute(code, base)

/** On the server, `modulepreload` links in the head for the client chunks of `code` and, under `split: "route"`, of route `base`; for an island page, its islands' chunk. */
export function preloadMessages(app: AppContext, code: string, base?: string): void {
  if (!import.meta.server) return
  const links = messageStore.chunksOf(code, base).map((href) => ({ rel: "modulepreload", href }))
  if (links.length) app.head.push({ link: links })
}

/** On the server, the `preload` link of the run-time catalog of `code`, which the browser fetches before it hydrates. */
export function preloadCatalog(app: AppContext, baseURL: string, code: string, version: string | undefined): void {
  if (!import.meta.server) return
  app.head.push({ link: [{ rel: "preload", as: "fetch", crossorigin: "", href: catalogURL(baseURL, code, version) }] })
}
