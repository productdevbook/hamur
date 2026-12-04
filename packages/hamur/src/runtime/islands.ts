import type { AdapterIslandEntry, IslandContext, ResolvedRoute } from "../adapter/types.ts"
import { createAppContext, normalizeRuntimeApp, type AppConfigs, type AppContext } from "../app/app.ts"
import { mergeDecisions } from "../app/authz.ts"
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

/** The payload of an island page, `{ route, state, config, islands: true }`, with `modules.authz` when it has decisions. */
interface IslandPayload {
  route?: Partial<ResolvedRoute>
  state?: Record<string, unknown>
  config?: AppConfigs
  modules?: { authz?: AuthzDecisions }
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
  if (payload.modules?.authz) mergeDecisions(payload.modules.authz)
  const route = routeOf(payload)
  const app = createAppContext({
    state: createState(payload.state),
    config: {
      ...(payload.config ?? { public: {} }),
      runtimeApp: normalizeRuntimeApp({ baseURL, ...(buildAssetsDir ? { buildAssetsDir } : {}) }),
    },
    head: createHead({ ...(document ? { document } : {}), baseURL }),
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
 * kept, the route of the new payload, and the new payload's state only for keys the store does not hold, which the kept islands own.
 */
export function swappedIslandContext(
  shared: SharedIslandContext,
  text: string | null | undefined,
  sent?: number,
): SharedIslandContext {
  const payload = (text ? parse(text) : {}) as IslandPayload
  if (payload.modules?.authz) mergeDecisions(payload.modules.authz, sent)
  for (const [key, value] of Object.entries(payload.state ?? {}))
    if (!shared.app.state.has(key)) shared.app.state.set(key, value)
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

/** An island element that left the document, as one inside a slot its island renders again, has its root unmounted; one moved within a task keeps it. */
export function releaseElement(el: Element, adapter: AdapterIslandEntry): void {
  queueMicrotask(() => {
    if (!el.isConnected) adapter.unmountIsland(el)
  })
}

type LoadIsland = (specifier: string) => Promise<{ default?: unknown }>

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
  shared: SharedIslandContext,
  load: LoadIsland = (specifier) => import(specifier),
): Promise<void> {
  const specifier = el.getAttribute("component")
  if (!specifier) return
  const on = el.getAttribute("on") ?? "load"
  // The server HTML shows these props: an island hydrates with them, and a later change of the attribute is an update.
  const initial = el.getAttribute("props")
  // Read as the element connects, before any island hydrates and changes the nodes inside its slot.
  const slots = islandSlots(el)
  const start = async () => {
    if (!el.isConnected) return
    const [loaded, entry] = await Promise.all([load(specifier), typeof adapter === "function" ? adapter() : adapter])
    if (!el.isConnected) return
    const ctx = { ...shared, idPrefix: el.getAttribute("uid") ?? "", slots }
    if (on === "only")
      return void (await entry.mountIsland(
        el,
        loaded.default,
        parse(el.getAttribute("props") ?? "{}") as Record<string, unknown>,
        ctx,
      ))
    await entry.hydrateIsland(el, loaded.default, parse(initial ?? "{}") as Record<string, unknown>, ctx)
    const current = el.getAttribute("props")
    if (current !== initial && el.isConnected)
      await entry.updateIsland?.(el, parse(current ?? "{}") as Record<string, unknown>)
  }
  if (on === "load" || on === "only") return start()
  const colon = on.indexOf(":")
  const name = colon < 0 ? on : on.slice(0, colon)
  const text = colon < 0 ? undefined : on.slice(colon + 1)
  const options = text === undefined || TEXT_OPTIONS.has(name) ? text : parse(text)
  const directive = (await load(`${chunkPrefix()}${DIRECTIVE_CHUNKS}${name}`)).default as IslandDirective
  let started: Promise<void> | undefined
  directive(() => (started ??= start().catch((error: unknown) => logClient("error", error))), options, el)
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
  }: IslandsOptions,
  load: LoadIsland = (specifier) => import(specifier),
): void {
  const text = document.getElementById(payloadId())?.textContent
  const sent = text ? (parse(text) as { baseURL?: unknown }).baseURL : undefined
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
  const entries = new Map<string, Promise<AdapterIslandEntry>>()
  const loadedEntries = new Map<string, AdapterIslandEntry>()
  const libraryOf = (el: Element): string | undefined => {
    const name = el.getAttribute("library")
    return name !== null && libraries.includes(name) ? name : undefined
  }
  const entryOf = (el: Element): AdapterIslandEntry | (() => Promise<AdapterIslandEntry>) => {
    const name = libraryOf(el)
    if (name === undefined) return adapter
    return () => {
      let entry = entries.get(name)
      if (!entry) {
        const specifier = `${chunkPrefix()}${LIBRARY_CHUNKS}${name}`
        entry = import(specifier).then((loaded: AdapterIslandEntry) => (loadedEntries.set(name, loaded), loaded))
        entries.set(name, entry)
      }
      return entry
    }
  }
  class HamurIsland extends HTMLElement {
    connectedCallback(): void {
      if (started.has(this)) return
      started.add(this)
      hydrateElement(this, entryOf(this), contextOf()).catch((error: unknown) => logClient("error", error))
    }
    disconnectedCallback(): void {
      const name = libraryOf(this)
      const entry = name === undefined ? adapter : loadedEntries.get(name)
      if (entry) releaseElement(this, entry)
    }
  }
  if (!customElements.get(ISLAND_ELEMENT)) customElements.define(ISLAND_ELEMENT, HamurIsland)
  serverIslands?.(contextOf().app)
  if (!document.querySelector(`[${SWAP_ATTRIBUTE}]`)) return
  const host: SwapHost = {
    marked,
    baseURL,
    ...(viewTransition === undefined ? {} : { viewTransition }),
    adopt: (text, sent) => void (shared = swappedIslandContext(contextOf(), text, sent)),
    updateIsland(el, props) {
      const name = libraryOf(el)
      const entry = name === undefined ? adapter : loadedEntries.get(name)
      if (!entry?.updateIsland) return
      try {
        Promise.resolve(entry.updateIsland(el, props)).catch((error: unknown) => logClient("error", error))
      } catch (error) {
        logClient("error", error)
      }
    },
  }
  load(SWAP_CHUNK)
    .then((loaded) => (loaded.default as (host: SwapHost) => void)(host))
    .catch((error: unknown) => logClient("error", error))
}
