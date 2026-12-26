import type { AdapterIslandEntry, IslandContext, ResolvedRoute } from "../adapter/types.ts"
import type { AppConfigs, AppContext } from "../app/app.ts"
import type { ErrorPageProps } from "../app/error.ts"
import type { AppPluginRecord } from "../app/plugin.ts"
import type { HeadDocument } from "../app/head.ts"
import { logClient } from "../app/client-log.ts"
import type { EarlyTaps } from "../app/early-taps.ts"
import { islandFailed, noteIslandCall, noteIslandFailing } from "../app/island-run.ts"
import {
  BUILT_IN_DIRECTIVES,
  CHUNK_GRAPH_CHUNK,
  DIRECTIVE_CHUNKS,
  ISLAND_APP_CHUNK,
  ISLAND_ELEMENT,
  LIBRARY_CHUNKS,
  SLOT_ELEMENT,
  SLOT_UID,
  WAITING_CHUNK,
} from "../app/island-keys.ts"
import { PARTIAL_ELEMENT, SWAP_ATTRIBUTE } from "../app/partial.ts"
import type { ViewTransitionOption } from "../app/view-transition-option.ts"
import type { AuthzDecisions } from "../shared/authz.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3077 } from "../shared/diagnostics/client/HAMUR_E3077.ts"
import { parse } from "../shared/parse.ts"
import { appGlobal, chunkPrefix, payloadId } from "../shared/app-id.ts"
import { setChunkTable, tableURL, type WaitingChunks } from "./chunk-table.ts"

export interface IslandsOptions {
  /** The libraries with islands in the build, the app's own included; the island entry of one is its own chunk, loaded when the first island of that `library` starts. */
  libraries?: readonly string[]
  /** The libraries of `libraries` whose island entry reads `IslandContext.app` (`Adapter.islandApp`); absent means all. An island of any other starts without the islands' app. */
  appLibraries?: readonly string[]
  baseURL?: string
  buildAssetsDir?: string
  /** Config `app.trailingSlash`, for the `href` of the islands' context. */
  trailingSlash?: string
  /** Config `app.cdnURL`; absent under `hamur dev`. */
  cdnURL?: string
  /** Imports the chunk graph module (`#hamur/chunk-graph` under the chunk key `chunk-graph`, which the chunk table names), the first time a chunk the chunk table does not name loads; absent under `hamur dev`. */
  chunkGraph?: () => Promise<ChunkGraphModule>
  /** The server-island element, imported only when the build has a server island. */
  serverIslands?: (app: AppContext) => void
  /** Config `app.viewTransition`, for swaps. */
  viewTransition?: ViewTransitionOption
  /**
   * The app's plugins (`#hamur/plugins`), only when it has client plugins. Those the page's payload lists in `plugins` run once
   * on the islands' app, which then loads at start, and the islands hydrate once they ran or `pluginWait` passed.
   */
  plugins?: AppPluginRecord[]
  /** The longest the islands wait on the plugins, and a swap's islands on its `page:start`, in ms; default `PLUGIN_WAIT`. */
  pluginWait?: number
}

/** How long the islands wait on the plugins before they hydrate without them, in ms. */
export const PLUGIN_WAIT = 5000

const noop = () => {}

/** `promise` settled, or `ms` passed; never rejects. */
export function bounded(promise: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const waited = new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)))
  return Promise.race([promise.then(noop, noop), waited]).finally(() => clearTimeout(timer))
}

/** The chunk of the swap module `#hamur/swap` (`#<appId>-chunk/swap`), loaded when the document holds a `data-hamur-swap` element. */
export const SWAP_CHUNK = `${chunkPrefix()}swap`

/** The elements a swap trusts only when the server wrote them: swap links' ancestors, partials and islands. */
export const SERVER_MARKED = `[${SWAP_ATTRIBUTE}], ${PARTIAL_ELEMENT}, ${ISLAND_ELEMENT}`

/**
 * The elements of `root` a swap may trust: the `SERVER_MARKED` ones outside any island's element (an island's server HTML may
 * hold raw HTML a visitor wrote) and the children of `head`, which only the server wrote before any island ran.
 */
export function serverMarked(root: {
  querySelectorAll(selector: string): Iterable<Element>
  head?: { children: Iterable<Element> } | null
}): Element[] {
  return [
    ...[...root.querySelectorAll(SERVER_MARKED)].filter((element) => !element.parentElement?.closest(ISLAND_ELEMENT)),
    ...(root.head ? [...root.head.children] : []),
  ]
}

export type SwapKind = "push" | "replace" | "pop"

/** What the islands runtime gives the swap module. */
export interface SwapHost {
  /** The prefix of the build's files, from which a swap takes the next page's scripts; `undefined` when `app.buildAssetsDir` is the root, where any file could be. */
  assets?: string | undefined
  /** The elements the server wrote (`serverMarked`): those of the first document, read before any island renders, and those of each document swapped in. */
  marked: WeakSet<Element>
  baseURL: string
  /** `payload.path` of the document. */
  path?: string | undefined
  viewTransition?: ViewTransitionOption | undefined
  /** Islands that connect after this call read the route of the payload's text and the state keys the store does not hold yet; `sent` is the number its request was sent with (`noteCall`), `action` what the swap's `page:start` and `page:finish` say. */
  adopt(payload: string | null | undefined, sent: number, action: SwapKind): void
  /** Begins the announcement of a swap that is on screen; the function it returns announces the text. Without it, as under `app.routeAnnouncer: false`, the swap says nothing. */
  announce?(): ((message: () => string) => void) | undefined
  /** Gives a kept island's live root new props, through the `updateIsland` of the adapter entry that hydrated it; a no-op for an entry without it. */
  updateIsland?(el: Element, props: Record<string, unknown>): void
}

/**
 * The payload of an island page, `{ route, state, config, islands: true }`, with `modules` when the render put module data,
 * `authz` among it when it has decisions, and `chunks`, the chunk table: each chunk specifier of the page's islands, their libraries,
 * directives, the islands' app and `swap`, and the URL of its file.
 */
export interface IslandPayload {
  path?: string
  route?: Partial<ResolvedRoute>
  state?: Record<string, unknown>
  config?: AppConfigs
  modules?: { authz?: AuthzDecisions } & Record<string, unknown>
  chunks?: Record<string, string>
  /** What the islands that wait for a directive import, preloaded as it fires. */
  waiting?: WaitingChunks
  /** The page's island plugins, by `file`: the client plugins its islands can read, which run on the islands' app. */
  plugins?: string[]
  /** The components the page's documents took from files, which an island that renders a document loads. */
  documentComponents?: string[]
  /** The error an island error page shows, which its islands read with `useError()`. */
  error?: ErrorPageProps
}

export type SharedIslandContext = Omit<IslandContext, "idPrefix" | "slots">

/** The frozen route the server rendered the page's islands with, from its payload: `hash` is `""`, `meta` `{}` and `matched` `[]`. */
export function islandRoute(payload: IslandPayload): ResolvedRoute {
  return frozen({
    name: "",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    ...payload.route,
    hash: "",
    meta: {},
    matched: [],
  } as ResolvedRoute)
}

/** The shared context of an island whose library sets `islandApp: false`: the route and `baseURL`, and an `app` that throws. */
export function contextWithoutApp(library: string, route: ResolvedRoute, baseURL: string): SharedIslandContext {
  return Object.defineProperty({ route, baseURL }, "app", {
    enumerable: true,
    get(): never {
      throw new DiagnosticError(HAMUR_E3077, { library })
    },
  }) as SharedIslandContext
}

/** What `hydrateElement` takes as the islands' shared context: the context, or a function giving it, once its module loaded. */
type ContextSource = SharedIslandContext | (() => SharedIslandContext | Promise<SharedIslandContext>)

export function frozen<T>(value: T): T {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) return value
  for (const item of Object.values(value)) frozen(item)
  return Object.freeze(value)
}

/**
 * The HTML of the island's own children as the server wrote them, read from the DOM: only for an island the server gave
 * children, from its slot element whose `uid` its `slot-uid` names; a slot of an island inside it is that island's. Two such slots
 * mean the island's own markup holds one, so neither is taken.
 */
export function islandSlots(el: Element): { default?: string } {
  const uid = el.getAttribute(SLOT_UID)
  if (uid === null) return {}
  const own = [...el.querySelectorAll(SLOT_ELEMENT)].filter(
    (slot) => slot.getAttribute("uid") === uid && slot.closest(ISLAND_ELEMENT) === el,
  )
  return { default: own.length === 1 ? own[0]!.innerHTML : "" }
}

/**
 * An island element that left the document, as one inside a slot its island renders again, has its root unmounted, then
 * `released` runs; one moved within a task keeps it.
 */
export function releaseElement(el: Element, adapter: AdapterIslandEntry, released?: () => void): void {
  queueMicrotask(() => {
    if (el.isConnected) return
    adapter.unmountIsland(el)
    released?.()
  })
}

export type LoadIsland = (specifier: string, from?: string) => Promise<{ default?: unknown }>

/** Reads the payload's text and makes its `chunks` the chunk table, before any island of its page connects. */
export function adoptIslandChunks(text: string | null | undefined): IslandPayload {
  const payload = (text ? parse(text) : {}) as IslandPayload
  setChunkTable(payload.chunks, payload.waiting)
  chunkGraphURL = tableURL(CHUNK_GRAPH_SPECIFIER) ?? chunkGraphURL
  return payload
}

/** `#hamur/chunk-graph`, which installs the chunk graph's readers: its `importChunk` is `preload.ts`'s. */
export interface ChunkGraphModule {
  importChunk(specifier: string, from?: string): Promise<unknown>
  readParts(keys: readonly string[]): void
}

const CHUNK_GRAPH_SPECIFIER = `${chunkPrefix()}${CHUNK_GRAPH_CHUNK}`

let chunkGraph: (() => Promise<ChunkGraphModule>) | undefined
let chunkGraphURL: string | undefined

const WAITING_SPECIFIER = `${chunkPrefix()}${WAITING_CHUNK}`

/** Preloads what chunk `specifier` imports, through `waiting-chunks.ts` at `url`, which the document preloads when an island waits. */
async function preloadImports(url: string, specifier: string): Promise<void> {
  const { preloadWaiting } = (await import(/* @hamur-ignore */ url)) as typeof import("./waiting-chunks.ts")
  const parts = preloadWaiting(specifier)
  // The graph's reader is loaded through here too, and what it imports cannot wait for itself.
  if (parts.length && specifier !== CHUNK_GRAPH_SPECIFIER) (await chunkGraph?.())?.readParts(parts)
}

/**
 * Imports an island's chunk by the URL the chunk table gives, else through the chunk graph module's `importChunk`. The build writes
 * that module's own import as a call of this function, so it is imported by the last URL a table gave it: the table of a page
 * without islands, which a swap brings in, does not name it.
 */
export const loadIslandChunk: LoadIsland = (specifier, from) => {
  const url = tableURL(specifier) ?? (specifier === CHUNK_GRAPH_SPECIFIER ? (chunkGraphURL ?? specifier) : undefined)
  const waiting = tableURL(WAITING_SPECIFIER)
  // Links are a guess ahead of the imports themselves, whose failure is the island's.
  if (waiting !== undefined) preloadImports(waiting, specifier).catch(() => {})
  if (url !== undefined) return import(/* @hamur-ignore */ url) as Promise<{ default?: unknown }>
  return (chunkGraph ? chunkGraph() : import("./preload.ts")).then(
    ({ importChunk }) => importChunk(specifier, from) as Promise<{ default?: unknown }>,
  )
}

let failureModule: Promise<typeof import("../app/client-error.ts")> | undefined

/**
 * The island's failure, reported through the app once it and the failure module loaded; the island counts as failed meanwhile.
 * Without the app, as when its module fails to load, logged.
 */
function reportThrough(
  context: () => SharedIslandContext | Promise<SharedIslandContext>,
  el: Element,
  error: unknown,
): void {
  noteIslandFailing(el)
  let given: SharedIslandContext | Promise<SharedIslandContext>
  try {
    given = context()
  } catch {
    return logClient("error", error)
  }
  Promise.all([given, (failureModule ??= import("../app/client-error.ts"))])
    .then(([{ app }, { reportIslandError }]) => reportIslandError(app, el, error, { render: true }))
    .catch(() => logClient("error", error))
}

/**
 * What a directive module default-exports: it calls `load` when the island should hydrate. `options` is the text after the
 * name and `:` in `on` for a built-in directive, and what that text parses to for one a module adds.
 */
type IslandDirective = (load: () => Promise<void>, options: unknown, el: Element) => void

const TEXT_OPTIONS: ReadonlySet<string> = new Set(BUILT_IN_DIRECTIVES)

/**
 * Hydrates the element's island when its `on` directive says: `load` at once, `only` mounted at once over its fallback,
 * any other through the directive's own chunk, which loads the island's chunk and hands the adapter its parsed `props`.
 */
export async function hydrateElement(
  el: Element,
  adapter: AdapterIslandEntry | (() => Promise<AdapterIslandEntry>),
  shared: ContextSource,
  load: LoadIsland = loadIslandChunk,
  {
    fresh = false,
    styles,
    taking,
    failed,
    stale,
  }: {
    fresh?: boolean
    styles?: (key: string) => Promise<void>
    /** Called as the element's nodes go to the adapter: until then they are the server's, untouched. */
    taking?: () => void
    /** Reports a failure after the directive called `load`; by default through the app of `shared`. */
    failed?: (error: unknown) => void
    /** True once the element was given another component: this start then does nothing. */
    stale?: () => boolean
  } = {},
): Promise<void> {
  const specifier = el.getAttribute("component")
  if (!specifier || islandFailed(el)) return
  const on = el.getAttribute("on") ?? "load"
  const mounting = on === "only" || fresh
  // The first call on the element also takes the nodes it holds, before any directive waits.
  noteIslandCall(el, mounting ? "mount" : "hydrate")
  // The server HTML shows these props: an island hydrates with them, and a later change of the attribute is an update.
  const initial = el.getAttribute("props")
  // Read as the element connects, before any island hydrates and changes the nodes inside its slot.
  const slots = islandSlots(el)
  const contextOf = () => (typeof shared === "function" ? shared() : shared)
  const hydrate = async () => {
    if (!el.isConnected || islandFailed(el) || stale?.()) return
    if (fresh && styles) await styles(specifier.slice(chunkPrefix().length))
    const [loaded, entry, context] = await Promise.all([
      load(specifier),
      typeof adapter === "function" ? adapter() : adapter,
      contextOf(),
    ])
    if (!el.isConnected || stale?.()) return
    const ctx = Object.defineProperties(
      { idPrefix: el.getAttribute("uid") ?? "", slots },
      Object.getOwnPropertyDescriptors(context),
    ) as IslandContext
    const unmount = (target: Element) => entry.unmountIsland(target)
    taking?.()
    if (mounting) {
      noteIslandCall(el, "mount", unmount)
      return void (await entry.mountIsland(
        el,
        loaded.default,
        parse(el.getAttribute("props") ?? "{}") as Record<string, unknown>,
        ctx,
      ))
    }
    noteIslandCall(el, "hydrate", unmount)
    await entry.hydrateIsland(el, loaded.default, parse(initial ?? "{}") as Record<string, unknown>, ctx)
    const current = el.getAttribute("props")
    if (current === initial || !el.isConnected || islandFailed(el) || stale?.() || !entry.updateIsland) return
    noteIslandCall(el, "update")
    await entry.updateIsland(el, parse(current ?? "{}") as Record<string, unknown>)
  }
  // Read here: every island page loads this file, and importing the reader costs it more bytes than the call.
  const start = () =>
    hydrate().finally(() => (globalThis as unknown as Record<string, EarlyTaps | undefined>)[appGlobal("_taps")]?.(el))
  if (on === "load" || on === "only") return start()
  const colon = on.indexOf(":")
  const name = colon < 0 ? on : on.slice(0, colon)
  const text = colon < 0 ? undefined : on.slice(colon + 1)
  const options = text === undefined || TEXT_OPTIONS.has(name) ? text : parse(text)
  const directive = (await load(`${chunkPrefix()}${DIRECTIVE_CHUNKS}${name}`)).default as IslandDirective
  let started: Promise<void> | undefined
  const report = failed ?? ((error: unknown) => reportThrough(contextOf, el, error))
  directive(() => (started ??= start().catch(report)), options, el)
}

/** The chunk of the islands' app (`#<appId>-chunk/island-app`), loaded when the first island whose library reads it starts. */
export const ISLAND_APP_SPECIFIER = `${chunkPrefix()}${ISLAND_APP_CHUNK}`

type IslandAppModule = typeof import("./island-app.ts")

/** What the islands runtime gives the module that makes its `SwapHost` (`swap-host.ts`). */
export interface SwapRuntime {
  marked: WeakSet<Element>
  baseURL: string
  /** `payload.path` of the document. */
  path?: string | undefined
  /** The base the URL of a page script was written with; `HAMUR_APP_BASE_URL` changes `baseURL` only. */
  builtBaseURL: string
  buildAssetsDir?: string | undefined
  cdnURL?: string | undefined
  viewTransition?: ViewTransitionOption | undefined
  pluginWait: number
  /** Makes `text` the page's payload: its island chunk table, and the text an islands' app made later is made from; `sent` as `SwapHost.adopt`'s. */
  adopt(text: string | null | undefined, sent: number): IslandPayload
  /** The islands' app context, once something made it; `make` makes it from the last payload adopted when nothing did. */
  app(make?: boolean): SharedIslandContext | Promise<SharedIslandContext> | undefined
  /** Makes `next` the islands' app context. */
  settle(next: Promise<SharedIslandContext>): Promise<SharedIslandContext>
  /** The app's client plugins, as `IslandsOptions.plugins`. */
  plugins: AppPluginRecord[]
  loadIslandApp(): Promise<IslandAppModule>
  /** Islands that start after this call wait on what `next` returns from what they waited on until now. */
  hold(next: (waited: Promise<void>) => Promise<void>): void
  /** The island entry that started the island of `el`, once loaded. */
  entryOf(el: Element): AdapterIslandEntry | undefined
  /** Reports a failure of the island of `el`. */
  fail(el: Element, error: unknown): void
}

/**
 * The islands runtime: defines `<hamur-island>`, whose every element the server wrote hydrates on its own as it connects. One an
 * island made in the browser is `defineIslands`'s, which `connectIslands` calls as its `Island` mounts.
 */
export function startIslands(
  {
    libraries = [],
    appLibraries = libraries,
    baseURL: builtBaseURL = "/",
    buildAssetsDir,
    trailingSlash,
    cdnURL,
    chunkGraph: graph,
    serverIslands,
    viewTransition,
    plugins = [],
    pluginWait = PLUGIN_WAIT,
  }: IslandsOptions,
  load: LoadIsland = loadIslandChunk,
): void {
  chunkGraph = graph
  const globals = globalThis as Record<string, unknown>
  if (graph) globals[appGlobal("_import")] ??= loadIslandChunk
  const loadIslandApp = () => load(ISLAND_APP_SPECIFIER) as Promise<unknown> as Promise<IslandAppModule>
  let text: string | null | undefined = document.getElementById(payloadId())?.textContent
  let payload = adoptIslandChunks(text)
  let sentCalls: number | undefined
  const sentBase = (payload as { baseURL?: unknown }).baseURL
  const baseURL = typeof sentBase === "string" ? sentBase : builtBaseURL
  const base = `${baseURL.replace(/\/+$/, "")}/`
  // Read before any island renders, so an element an island writes is never taken for the server's.
  const marked = new WeakSet<Element>(serverMarked(document))
  // `current` is the context once `shared` resolved, so a failure after the first island started is reported at once.
  let shared: Promise<SharedIslandContext> | undefined
  let current: SharedIslandContext | undefined
  const settle = (next: Promise<SharedIslandContext>) => {
    current = undefined
    const pending: Promise<SharedIslandContext> = next.then((context) => {
      if (shared === pending) current = context
      return context
    })
    return (shared = pending)
  }
  // Made from the last payload adopted, the first time an island, a plugin, a server island or a failure reads it.
  const contextOf = (): SharedIslandContext | Promise<SharedIslandContext> =>
    current ??
    shared ??
    settle(
      loadIslandApp().then(({ islandContext }) =>
        islandContext(text, {
          baseURL,
          buildAssetsDir,
          trailingSlash,
          document: document as unknown as HeadDocument,
          sent: sentCalls,
        }),
      ),
    )
  globals[appGlobal("_islands")] = contextOf
  // The mark of each element's start: one that left the document loses it, and what that start still waits for does nothing.
  const started = new WeakMap<Element, object>()
  const taken = new WeakSet<Element>()
  // Unmounted as they left the document: one put back, as inside a failed island's nodes, holds no server HTML and mounts anew.
  const emptied = new WeakSet<Element>()
  const entries = new Map<string, Promise<AdapterIslandEntry>>()
  const loadedEntries = new Map<string, AdapterIslandEntry>()
  const libraryOf = (el: Element): string | undefined => {
    const name = el.getAttribute("library")!
    // The server's have the `uid` `i<n>`; one made in the browser has none or `c<n>`, and `defineIslands` runs it.
    return libraries.includes(name) && el.getAttribute("uid")?.[0] === "i" ? name : undefined
  }
  // What an island that starts now waits on: the plugins at load, the last swap's `page:start` after it.
  let ready: Promise<void> = Promise.resolve()
  const libraryEntry = (name: string): Promise<AdapterIslandEntry> => {
    let entry = entries.get(name)
    if (!entry) {
      const specifier = `${chunkPrefix()}${LIBRARY_CHUNKS}${name}`
      entry = load(specifier).then((loaded) => {
        const module = loaded as unknown as AdapterIslandEntry
        loadedEntries.set(name, module)
        return module
      })
      entries.set(name, entry)
    }
    return entry
  }
  const entryOf = (name: string) => {
    const waited = ready
    return (): Promise<AdapterIslandEntry> => waited.then(() => libraryEntry(name))
  }
  // The plugins and `app:mounted` wait on the islands' app, so a page that lists no island plugin does not load it at start.
  const listed = payload.plugins
  if (listed?.length) {
    const made = Promise.all([contextOf(), loadIslandApp()])
    // `app:mounted` is called before `ready` settles, so it runs before the islands that wait on `ready` hydrate.
    ready = bounded(
      made.then(([{ app }, { runIslandPlugins }]) => runIslandPlugins(plugins, app, listed)),
      pluginWait,
    )
      .then(() => made)
      .then(
        ([{ app, route }, { callIslandHook }]) => void callIslandHook(app, "app:mounted", route),
        (error: unknown) => logClient("error", error),
      )
  }
  class HamurIsland extends HTMLElement {
    connectedCallback(): void {
      const name = libraryOf(this)
      if (name === undefined || started.has(this)) return
      const mark = {}
      started.set(this, mark)
      const stale = () => started.get(this) !== mark
      const report = (error: unknown) => {
        if (!stale()) reportThrough(contextOf, this, error)
      }
      const context = appLibraries.includes(name)
        ? contextOf
        : () => contextWithoutApp(name, islandRoute(payload), base)
      hydrateElement(this, entryOf(name), context, load, {
        fresh: emptied.has(this),
        taking: () => taken.add(this),
        failed: report,
        stale,
      }).catch(report)
    }
    disconnectedCallback(): void {
      if (!started.has(this)) return
      const entry = taken.has(this) ? loadedEntries.get(this.getAttribute("library")!) : undefined
      if (entry)
        releaseElement(this, entry, () => {
          started.delete(this)
          taken.delete(this)
          emptied.add(this)
        })
      else
        queueMicrotask(() => {
          if (!this.isConnected) started.delete(this)
        })
    }
  }
  if (!customElements.get(ISLAND_ELEMENT)) customElements.define(ISLAND_ELEMENT, HamurIsland)
  if (serverIslands)
    Promise.resolve(contextOf()).then(
      ({ app }) => serverIslands(app),
      (error: unknown) => logClient("error", error),
    )
  if (!document.querySelector(`[${SWAP_ATTRIBUTE}]`)) return
  const runtime: SwapRuntime = {
    marked,
    baseURL,
    path: payload.path,
    builtBaseURL,
    buildAssetsDir,
    cdnURL,
    viewTransition,
    pluginWait,
    adopt(next, sent) {
      text = next
      sentCalls = sent
      return (payload = adoptIslandChunks(next))
    },
    app: (make) => (make ? contextOf() : (current ?? shared)),
    settle,
    plugins,
    loadIslandApp,
    hold(next) {
      ready = next(ready)
    },
    entryOf(el) {
      const name = libraryOf(el)
      return name === undefined ? undefined : loadedEntries.get(name)
    },
    fail: (el, error) => reportThrough(contextOf, el, error),
  }
  load(SWAP_CHUNK)
    .then((loaded) => {
      const swap = loaded as { default: (host: SwapHost) => void; swapHost: (runtime: SwapRuntime) => SwapHost }
      swap.default(swap.swapHost(runtime))
    })
    .catch((error: unknown) => logClient("error", error))
}
