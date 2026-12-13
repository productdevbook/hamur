import type { AdapterIslandEntry, IslandContext, ResolvedRoute } from "../adapter/types.ts"
import { createAppContext, normalizeRuntimeApp, type AppConfigs, type AppContext } from "../app/app.ts"
import { anchorLike, decideIntercept } from "../app/intercept.ts"
import { islandHost, islandRouteOf } from "../app/island-host.ts"
import { navigateToHref } from "../app/redirect.ts"
import { cssURL, importChunk } from "./preload.ts"
import { mergeDecisions } from "../app/authz.ts"
import {
  callAppError,
  islandFailed,
  noteIslandCall,
  reportClientError,
  reportIslandError,
} from "../app/client-error.ts"
import { toPageError } from "../app/error.ts"
import { runAppPlugins, type AppPluginRecord } from "../app/plugin.ts"
import { logClient } from "../app/client-log.ts"
import { setFetchBaseURL } from "../app/fetch.ts"
import { setRouteBase } from "../app/route-paths.ts"
import { createHead, type HeadDocument } from "../app/head.ts"
import {
  BUILT_IN_DIRECTIVES,
  DIRECTIVE_CHUNKS,
  ISLAND_ELEMENT,
  LIBRARY_CHUNKS,
  SLOT_ELEMENT,
  SLOT_UID,
} from "../app/island.ts"
import { PARTIAL_ELEMENT, SWAP_ATTRIBUTE } from "../app/partial.ts"
import { createState } from "../app/state.ts"
import type { ViewTransitionOption } from "../app/view-transition-option.ts"
import type { AuthzDecisions } from "../shared/authz.ts"
import { parse } from "../shared/serialize.ts"
import { chunkPrefix, payloadId } from "../shared/app-id.ts"

export interface IslandsOptions {
  adapter: AdapterIslandEntry
  /** The second libraries an html app lists; the island entry of one is its own chunk, loaded when the first island of that `library` hydrates. */
  libraries?: readonly string[]
  baseURL?: string
  buildAssetsDir?: string
  /** The server-island element, imported only when the build has a server island. */
  serverIslands?: (app: AppContext) => void
  /** Config `app.viewTransition`, for swaps. */
  viewTransition?: ViewTransitionOption
  /** The app's plugins (`#hamur/plugins`): those of the client run once on the islands' app, and the islands hydrate once they ran or `pluginWait` passed. */
  plugins?: AppPluginRecord[]
  /** The longest the islands wait on the plugins, and a swap's islands on its `page:start`, in ms; default `PLUGIN_WAIT`. */
  pluginWait?: number
}

/** How long the islands wait on the plugins before they hydrate without them, in ms. */
export const PLUGIN_WAIT = 5000

const noop = () => {}

/** `promise` settled, or `ms` passed; never rejects. */
function bounded(promise: Promise<unknown>, ms: number): Promise<void> {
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

/** What the islands runtime gives the swap module. */
export interface SwapHost {
  /** The elements the server wrote (`serverMarked`): those of the first document, read before any island renders, and those of each document swapped in. */
  marked: WeakSet<Element>
  baseURL: string
  viewTransition?: ViewTransitionOption
  /** Islands that connect after this call read the route of the payload's text and the state keys the store does not hold yet; `sent` is the number its request was sent with (`noteCall`). */
  adopt(payload: string | null | undefined, sent: number): void
  /** Gives a kept island's live root new props, through the `updateIsland` of the adapter entry that hydrated it; a no-op for an entry without it. */
  updateIsland?(el: Element, props: Record<string, unknown>): void
}

/**
 * The payload of an island page, `{ route, state, config, islands: true }`, with `modules` when the render put module data,
 * `authz` among it when it has decisions, and `islandChunks`, each chunk specifier of the page's islands, their libraries and directives and `swap`, and the URL of its file.
 */
interface IslandPayload {
  route?: Partial<ResolvedRoute>
  state?: Record<string, unknown>
  config?: AppConfigs
  modules?: { authz?: AuthzDecisions } & Record<string, unknown>
  islandChunks?: Record<string, string>
}

export type SharedIslandContext = Omit<IslandContext, "idPrefix" | "slots">

function frozen<T>(value: T): T {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) return value
  for (const item of Object.values(value)) frozen(item)
  return Object.freeze(value)
}

/** The app context and the frozen route every island of the page reads, from the payload's text; the route is the one the server rendered the islands with, so `hash` is `""`. */
export function islandContext(
  text: string | null | undefined,
  { baseURL = "/", buildAssetsDir, document }: { baseURL?: string; buildAssetsDir?: string; document?: HeadDocument },
): SharedIslandContext {
  const payload = (text ? parse(text) : {}) as IslandPayload
  const modules: NonNullable<IslandPayload["modules"]> = payload.modules ?? {}
  const { authz, ...modulePayload } = modules
  if (authz) mergeDecisions(authz)
  const route = routeOf(payload)
  const app = createAppContext({
    state: createState(payload.state),
    config: {
      ...(payload.config ?? { public: {} }),
      runtimeApp: normalizeRuntimeApp({ baseURL, ...(buildAssetsDir ? { buildAssetsDir } : {}) }),
    },
    head: createHead({ ...(document ? { document } : {}), baseURL }),
    modulePayload,
  })
  return { app, route, baseURL: `${baseURL.replace(/\/+$/, "")}/` }
}

function routeOf(payload: IslandPayload): ResolvedRoute {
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

/**
 * The context of the islands a swap brings in: the page's one app, so they share its state store with the islands a swap
 * kept, the route of the new payload, the new payload's state only for keys the store does not hold, which the kept islands own,
 * and the new payload's module data in place of the old.
 */
export function swappedIslandContext(
  shared: SharedIslandContext,
  text: string | null | undefined,
  sent?: number,
): SharedIslandContext {
  const payload = (text ? parse(text) : {}) as IslandPayload
  setIslandChunks(payload.islandChunks)
  const modules: NonNullable<IslandPayload["modules"]> = payload.modules ?? {}
  const { authz, ...modulePayload } = modules
  if (authz) mergeDecisions(authz, sent)
  for (const [key, value] of Object.entries(payload.state ?? {}))
    if (!shared.app.state.has(key)) shared.app.state.set(key, value)
  const held = shared.app.modulePayload
  for (const key of Object.keys(held)) delete held[key]
  Object.assign(held, modulePayload)
  return { ...shared, route: routeOf(payload) }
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

type LoadIsland = (specifier: string) => Promise<{ default?: unknown }>

/** The island chunk table of the page shown, the first or the last a swap brought in: chunk specifier to the URL of its file. */
const islandChunkURLs = new Map<string, string>()

function setIslandChunks(table: Record<string, string> | undefined): void {
  islandChunkURLs.clear()
  for (const [specifier, url] of Object.entries(table ?? {})) islandChunkURLs.set(specifier, url)
}

/** Imports an island's chunk by the URL the island chunk table gives, else through `importChunk`. */
const loadIslandChunk: LoadIsland = (specifier) => {
  const url = islandChunkURLs.get(specifier)
  return (url === undefined ? importChunk(specifier) : import(/* @hamur-ignore */ url)) as Promise<{
    default?: unknown
  }>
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
  shared: SharedIslandContext | (() => SharedIslandContext),
  load: LoadIsland = loadIslandChunk,
  {
    fresh = false,
    styles,
    taking,
  }: {
    fresh?: boolean
    styles?: (key: string) => Promise<void>
    /** Called as the element's nodes go to the adapter: until then they are the server's, untouched. */
    taking?: () => void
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
  const start = async () => {
    if (!el.isConnected || islandFailed(el)) return
    if (fresh && styles) await styles(specifier.slice(chunkPrefix().length))
    const [loaded, entry] = await Promise.all([load(specifier), typeof adapter === "function" ? adapter() : adapter])
    if (!el.isConnected) return
    const ctx = { ...contextOf(), idPrefix: el.getAttribute("uid") ?? "", slots }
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
    if (current === initial || !el.isConnected || islandFailed(el) || !entry.updateIsland) return
    noteIslandCall(el, "update")
    await entry.updateIsland(el, parse(current ?? "{}") as Record<string, unknown>)
  }
  if (on === "load" || on === "only") return start()
  const colon = on.indexOf(":")
  const name = colon < 0 ? on : on.slice(0, colon)
  const text = colon < 0 ? undefined : on.slice(colon + 1)
  const options = text === undefined || TEXT_OPTIONS.has(name) ? text : parse(text)
  const directive = (await load(`${chunkPrefix()}${DIRECTIVE_CHUNKS}${name}`)).default as IslandDirective
  let started: Promise<void> | undefined
  directive(
    () =>
      (started ??= start().catch((error: unknown) => reportIslandError(contextOf().app, el, error, { render: true }))),
    options,
    el,
  )
}

/** The islands runtime: defines `<hamur-island>`, whose every element hydrates on its own as it connects. */
export function startIslands(
  {
    adapter,
    libraries = [],
    baseURL: builtBaseURL = "/",
    buildAssetsDir,
    serverIslands,
    viewTransition,
    plugins = [],
    pluginWait = PLUGIN_WAIT,
  }: IslandsOptions,
  load: LoadIsland = loadIslandChunk,
): void {
  const text = document.getElementById(payloadId())?.textContent
  const payload = text ? (parse(text) as IslandPayload & { baseURL?: unknown }) : undefined
  const sent = payload?.baseURL
  setIslandChunks(payload?.islandChunks)
  const baseURL = typeof sent === "string" ? sent : builtBaseURL
  setFetchBaseURL(baseURL)
  setRouteBase(baseURL)
  // Read before any island renders, so an element an island writes is never taken for the server's.
  const marked = new WeakSet<Element>(serverMarked(document))
  let shared: SharedIslandContext | undefined
  const contextOf = () =>
    (shared ??= islandContext(text, {
      baseURL,
      ...(buildAssetsDir ? { buildAssetsDir } : {}),
      document: document as unknown as HeadDocument,
    }))
  const started = new WeakSet<Element>()
  // Unmounted as they left the document: one put back, as inside a failed island's nodes, holds no server HTML and mounts anew.
  const emptied = new WeakSet<Element>()
  const entries = new Map<string, Promise<AdapterIslandEntry>>()
  const loadedEntries = new Map<string, AdapterIslandEntry>()
  const libraryOf = (el: Element): string | undefined => {
    const name = el.getAttribute("library")
    return name !== null && libraries.includes(name) ? name : undefined
  }
  // What an island that starts now waits on: the plugins at load, the last swap's `page:start` after it.
  let ready: Promise<void> = Promise.resolve()
  const libraryEntryOf = (el: Element): AdapterIslandEntry | (() => Promise<AdapterIslandEntry>) => {
    const name = libraryOf(el)
    if (name === undefined) return adapter
    return () => {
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
  }
  const entryOf = (el: Element): AdapterIslandEntry | (() => Promise<AdapterIslandEntry>) => {
    const entry = libraryEntryOf(el)
    const waited = ready
    return () => waited.then(() => (typeof entry === "function" ? entry() : entry))
  }
  class HamurIsland extends HTMLElement {
    connectedCallback(): void {
      if (started.has(this)) return
      started.add(this)
      const shared = contextOf()
      hydrateElement(this, entryOf(this), shared, load, { fresh: emptied.has(this) }).catch((error: unknown) =>
        reportIslandError(shared.app, this, error, { render: true }),
      )
    }
    disconnectedCallback(): void {
      const name = libraryOf(this)
      const entry = name === undefined ? adapter : loadedEntries.get(name)
      if (entry)
        releaseElement(this, entry, () => {
          started.delete(this)
          emptied.add(this)
        })
    }
  }
  if (plugins.some((plugin) => plugin.load)) {
    const { app } = contextOf()
    ready = bounded(
      runAppPlugins(plugins, app).catch((raw: unknown) => callAppError(app, toPageError(raw), "plugin")),
      pluginWait,
    )
  }
  if (!customElements.get(ISLAND_ELEMENT)) customElements.define(ISLAND_ELEMENT, HamurIsland)
  serverIslands?.(contextOf().app)
  void ready.then(() => {
    const { app } = contextOf()
    return app.hooks
      .callHook("app:mounted", app)
      .catch((error: unknown) => reportClientError(app, error, { render: false }))
  })
  if (!document.querySelector(`[${SWAP_ATTRIBUTE}]`)) return
  /** The swap's page hooks, `page:start` then `page:finish`, which its islands wait on up to `pluginWait`. */
  const swapped = () => {
    const { app, route } = contextOf()
    const hook = (name: "page:start" | "page:finish") =>
      app.hooks
        .callHook(name, route, { action: "push" })
        .catch((error: unknown) => reportClientError(app, error, { render: false }))
    const after = ready
    ready = bounded(
      after.then(() => hook("page:start")),
      pluginWait,
    )
    void ready.then(() => hook("page:finish"))
  }
  const host: SwapHost = {
    marked,
    baseURL,
    ...(viewTransition === undefined ? {} : { viewTransition }),
    adopt(text, sent) {
      shared = swappedIslandContext(contextOf(), text, sent)
      swapped()
    },
    updateIsland(el, props) {
      const name = libraryOf(el)
      const entry = name === undefined ? adapter : loadedEntries.get(name)
      if (!entry?.updateIsland || islandFailed(el)) return
      const fail = (error: unknown) => reportIslandError(contextOf().app, el, error, { render: true })
      noteIslandCall(el, "update")
      try {
        Promise.resolve(entry.updateIsland(el, props)).catch(fail)
      } catch (error) {
        fail(error)
      }
    },
  }
  load(SWAP_CHUNK)
    .then((loaded) => (loaded.default as (host: SwapHost) => void)(host))
    .catch((error: unknown) => logClient("error", error))
}

export interface DefineIslandsOptions {
  /** The page's app: every island's `IslandContext.app`, so islands of every library share its state, config and head. */
  app: AppContext
  /** The island elements the server wrote, read before the page hydrated (`readServerIslands`). */
  server?: readonly Element[]
  /** The island libraries with islands in the build; the island entry of one is its own chunk, loaded when its first island starts. */
  libraries?: readonly string[]
  baseURL?: string
  buildAssetsDir?: string
}

/** The stylesheets of chunk `key` from the chunk graph, linked and loaded before an island mounts without server HTML. */
function linkStyles(key: string): Promise<void> {
  return cssURL(key).then((url) => {
    if (
      !url ||
      [...document.querySelectorAll('link[rel="stylesheet"]')].some((link) => link.getAttribute("href") === url)
    )
      return
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = url
    const loaded = new Promise<void>((resolve) => {
      link.addEventListener("load", () => resolve(), { once: true })
      link.addEventListener("error", () => resolve(), { once: true })
    })
    document.head.append(link)
    return loaded
  })
}

/** The attributes of a server's island element that an element the page made in its place takes with its nodes. */
const SERVER_ATTRIBUTES = ["uid", "ssr", SLOT_UID] as const

/**
 * The islands runtime of a fully hydrated page: defines `<hamur-island>` as `startIslands` does, with the page's `app` as every
 * island's app and its route, frozen, as the island starts. An element without `uid` gets `c<n>`; a change of its `props`
 * attribute calls its library's `updateIsland`, or unmounts and mounts it. A click on a link inside an island navigates on the client.
 * An element the page makes empty, on the route the server rendered, takes the nodes and `uid` of a `server` element of the same
 * island and props that left the document before any adapter took its nodes, and hydrates them.
 */
export function defineIslands(
  { app, baseURL = "/", server = [] }: DefineIslandsOptions,
  load: LoadIsland = loadIslandChunk,
): void {
  if (customElements.get(ISLAND_ELEMENT)) return
  const base = `${baseURL.replace(/\/+$/, "")}/`
  const routeOf = () => islandRouteOf(islandHost()?.route())
  const contextOf = (): SharedIslandContext => ({
    app,
    route: frozen(routeOf()),
    baseURL: base,
  })
  const served = routeOf().fullPath
  const spare = [...server]
  const taken = new WeakSet<Element>()
  const same = (a: Element, b: Element) =>
    ["component", "library", "props"].every((name) => a.getAttribute(name) === b.getAttribute(name))
  const adopt = (el: Element) => {
    if (spare.length === 0 || el.hasChildNodes()) return
    if (routeOf().fullPath !== served) return void (spare.length = 0)
    const index = spare.findIndex(
      (old) => !old.isConnected && !taken.has(old) && old.hasAttribute("ssr") && same(old, el),
    )
    if (index < 0) return
    const [old] = spare.splice(index, 1) as [Element]
    el.replaceChildren(...old.childNodes)
    for (const name of SERVER_ATTRIBUTES) {
      const value = old.getAttribute(name)
      if (value !== null) el.setAttribute(name, value)
    }
    old.removeAttribute("ssr")
  }
  const entries = new Map<string, Promise<AdapterIslandEntry>>()
  const loadedEntries = new Map<string, AdapterIslandEntry>()
  const entryOf = (el: Element) => () => {
    const name = el.getAttribute("library") ?? ""
    let entry = entries.get(name)
    if (!entry) {
      entry = load(`${chunkPrefix()}${LIBRARY_CHUNKS}${name}`).then((loaded) => {
        const module = loaded as unknown as AdapterIslandEntry
        loadedEntries.set(name, module)
        return module
      })
      entries.set(name, entry)
    }
    return entry
  }
  let uids = 0
  const started = new WeakMap<Element, Promise<void>>()
  const start = (el: Element) => {
    // An element the page made after a navigation holds no server HTML, so it is mounted whatever its directive.
    const fresh = el.getAttribute("ssr") === null
    const running = hydrateElement(el, entryOf(el), contextOf, load, {
      fresh,
      styles: linkStyles,
      taking: () => taken.add(el),
    }).catch((error: unknown) => reportIslandError(app, el, error, { render: true }))
    started.set(el, running)
  }
  class HamurIsland extends HTMLElement {
    static observedAttributes = ["props", "component"]
    connectedCallback(): void {
      if (started.has(this) || !this.hasAttribute("component")) return
      if (!this.hasAttribute("ssr")) adopt(this)
      if (!this.hasAttribute("uid")) this.setAttribute("uid", `c${uids++}`)
      start(this)
    }
    attributeChangedCallback(name: string, before: string | null, after: string | null): void {
      // A host may write the attributes after the element is in the document: it starts once its writes in this task are done.
      if (name === "component")
        return void (after !== null && queueMicrotask(() => this.isConnected && this.connectedCallback()))
      const running = started.get(this)
      if (name !== "props" || before === after || !running) return
      void running.then(async () => {
        const entry = loadedEntries.get(this.getAttribute("library") ?? "")
        if (!entry || !this.isConnected || islandFailed(this)) return
        const props = parse(after ?? "{}") as Record<string, unknown>
        if (entry.updateIsland) {
          noteIslandCall(this, "update")
          try {
            await entry.updateIsland(this, props)
          } catch (error) {
            reportIslandError(app, this, error, { render: true })
          }
          return
        }
        // A failed mount gives back the nodes from before this one.
        noteIslandCall(this, "update")
        entry.unmountIsland(this)
        this.removeAttribute("ssr")
        started.delete(this)
        start(this)
      })
    }
    disconnectedCallback(): void {
      const entry = loadedEntries.get(this.getAttribute("library") ?? "")
      if (!entry) return
      queueMicrotask(() => {
        if (this.isConnected) return
        started.delete(this)
        if (!taken.has(this)) return
        entry.unmountIsland(this)
        // Put back, as inside a failed island's nodes, it holds no server HTML and mounts anew.
        this.removeAttribute("ssr")
      })
    }
  }
  customElements.define(ISLAND_ELEMENT, HamurIsland)
  // The bubble phase at `window` runs after every handler of the island and of the document, so a click one of them took stays theirs.
  window.addEventListener("click", (event) => {
    const anchor = (event.target as Element | null)?.closest?.("a[href]")
    if (!anchor?.closest(ISLAND_ELEMENT)?.hasAttribute("library")) return
    const decision = decideIntercept(event, anchorLike(anchor), { current: location.href, baseURL: base })
    if (!decision.intercept) return
    event.preventDefault()
    navigateToHref(decision.to, decision.replace ? { replace: true } : {}).catch((error: unknown) =>
      logClient("error", error),
    )
  })
}
