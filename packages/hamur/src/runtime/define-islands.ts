import type { AdapterIslandEntry, IslandContext } from "../adapter/types.ts"
import type { AppContext } from "../app/app.ts"
import { reportIslandError } from "../app/client-error.ts"
import { logClient } from "../app/client-log.ts"
import { linkOf } from "../app/anchor.ts"
import { anchorLike, decideIntercept } from "../app/intercept.ts"
import { islandHost, islandRouteOf } from "../app/island-host.ts"
import { ISLAND_ELEMENT, LIBRARY_CHUNKS, SLOT_UID } from "../app/island.ts"
import { nameNavigateTo } from "../app/island-navigate.ts"
import { islandFailed, islandRun, noteIslandCall, noteIslandFailing, resetIslandRun } from "../app/island-run.ts"
import { createPathHref } from "../app/location.ts"
import { navigateToHref } from "../app/redirect.ts"
import { appGlobal, chunkPrefix } from "../shared/app-id.ts"
import { parse } from "../shared/parse.ts"
import { contextWithoutApp, frozen, hydrateElement, type LoadIsland, type SharedIslandContext } from "./islands.ts"
import { cssURL, importChunk, readParts } from "./preload.ts"
import { preloadWaiting } from "./waiting-chunks.ts"

export interface DefineIslandsOptions {
  /**
   * The page's app: every island's `IslandContext.app`, so islands of every library share its state, config and head. A function
   * starts a page whose client entry waits for an event; it is called when an island hydrates or fails, not before.
   */
  app: AppContext | (() => Promise<AppContext>)
  /** The island elements the server wrote, read before the page hydrated (`readServerIslands`). */
  server?: readonly Element[]
  /** The island libraries with islands in the build; the island entry of one is its own chunk, loaded when its first island starts. */
  libraries?: readonly string[]
  /** The libraries whose island entry reads `IslandContext.app` (`Adapter.islandApp`); absent means all. An island of any other gets a context whose `app` throws. */
  appLibraries?: readonly string[]
  baseURL?: string
  buildAssetsDir?: string
  /** Config `app.trailingSlash`, for the `href` of the islands' context. */
  trailingSlash?: string
}

/** The stylesheets of chunk `key` from the chunk graph, linked and loaded before an island mounts without server HTML. */
function linkStyles(key: string): Promise<void> {
  return cssURL(key).then((url) => {
    if (!url) return
    const sheets = [...document.querySelectorAll('link[rel="stylesheet"], style[data-hamur-href]')]
    const own = sheets.find((sheet) => (sheet.getAttribute("href") ?? sheet.getAttribute("data-hamur-href")) === url)
    // It may be a page's too, which a navigation would remove.
    own?.setAttribute("data-hamur-component", "")
    if (own || sheets.some((sheet) => sheet.getAttribute("data-hamur-holds")?.split(" ").includes(url))) return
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

/** What runs the elements of `defineIslands`, called as they enter and leave the document and as their attributes change. */
interface MadeIslands {
  connected(el: Element): void
  /** `props` or `component` was written. */
  changed(el: Element, name: string, before: string | null, after: string | null): void
  disconnected(el: Element): void
}

const OBSERVED = ["props", "component"]

/** Runs the elements islands make on an island page, whose runtime defined `<hamur-island>` for the server's (`i<n>`) and gives those without a `uid` nothing. */
function watchMade(islands: MadeIslands): void {
  const made = new WeakSet<Element>()
  const isMade = (el: Element) => made.has(el) || (el.localName === ISLAND_ELEMENT && !el.hasAttribute("uid"))
  const madeIn = (node: Node) =>
    "querySelectorAll" in node
      ? [node as Element, ...(node as Element).querySelectorAll(ISLAND_ELEMENT)].filter(isMade)
      : []
  new MutationObserver((records) => {
    const moved = new Set<Element>()
    const written = new Map<Element, Map<string, string | null>>()
    for (const { type, target, addedNodes, removedNodes, attributeName, oldValue } of records) {
      if (type === "childList")
        for (const node of [...addedNodes, ...removedNodes]) for (const el of madeIn(node)) moved.add(el)
      if (type !== "attributes" || !isMade(target as Element)) continue
      const names = written.get(target as Element) ?? new Map<string, string | null>()
      if (!names.has(attributeName!)) names.set(attributeName!, oldValue)
      written.set(target as Element, names)
    }
    for (const el of moved) {
      // One seen for the first time starts with the attributes it has now.
      if (!made.has(el)) written.delete(el)
      made.add(el)
      if (el.isConnected) islands.connected(el)
      else islands.disconnected(el)
    }
    for (const [el, names] of written)
      for (const [name, before] of names) islands.changed(el, name, before, el.getAttribute(name))
  }).observe(document, {
    childList: true,
    subtree: true,
    attributeFilter: OBSERVED,
    attributeOldValue: true,
  })
  for (const el of [...document.querySelectorAll(ISLAND_ELEMENT)].filter(isMade)) {
    made.add(el)
    islands.connected(el)
  }
}

/** The pages whose made islands `watchMade` runs, by their `_islands` context. */
const watched = new WeakSet<object>()

/**
 * The islands runtime of a fully hydrated page: defines `<hamur-island>` as `startIslands` does, with the page's `app` as every
 * island's app and its route, frozen, as the island starts. An element without `uid` gets `c<n>`; a change of its `props`
 * attribute calls its library's `updateIsland`, or unmounts and mounts it, and a change of `component` unmounts the old island
 * and mounts the new one. A click on a link inside an island navigates on the client,
 * as does `ctx.navigator`.
 * An element the page makes empty, on the route the server rendered, takes the nodes and `uid` of a `server` element of the same
 * island and props that left the document before any adapter took its nodes, and hydrates them.
 * On an island page, whose runtime defined the element, it runs only the elements an island made in the browser, with the page's shared context.
 */
export function defineIslands(
  { app, appLibraries, baseURL = "/", trailingSlash, server = [] }: DefineIslandsOptions,
  load: LoadIsland = (specifier) => {
    readParts(preloadWaiting(specifier))
    return importChunk(specifier) as Promise<{ default?: unknown }>
  },
): void {
  const pageContext = (globalThis as Record<string, unknown>)[appGlobal("_islands")] as
    (() => SharedIslandContext | Promise<SharedIslandContext>) | undefined
  if (pageContext ? watched.has(pageContext) : customElements.get(ISLAND_ELEMENT)) return
  if (pageContext) watched.add(pageContext)
  nameNavigateTo()
  const base = `${baseURL.replace(/\/+$/, "")}/`
  const href = createPathHref(base, trailingSlash)
  const routeOf = () => islandRouteOf(islandHost()?.route())
  // `navigate` alone, so the rest of an island's router stays what it is on an island page.
  const navigator: IslandContext["navigator"] = {
    navigate: (to, options) => islandHost()!.navigator.navigate(to, options) as Promise<void>,
  }
  const contextWith = (library: string, shared: AppContext): SharedIslandContext => {
    const context =
      !appLibraries || appLibraries.includes(library)
        ? { app: shared, route: frozen(routeOf()), baseURL: base, href }
        : contextWithoutApp(library, frozen(routeOf()), base)
    return islandHost() ? Object.assign(context, { navigator }) : context
  }
  const contextOf = (library: string) => () =>
    pageContext
      ? Promise.resolve(pageContext()).then((shared) =>
          !appLibraries || appLibraries.includes(library) ? shared : contextWithoutApp(library, shared.route, base),
        )
      : typeof app === "function"
        ? app().then((shared) => contextWith(library, shared))
        : contextWith(library, app)
  const report = (el: Element, error: unknown, stale?: () => boolean): void => {
    if (typeof app !== "function") return reportIslandError(app, el, error, { render: true })
    noteIslandFailing(el)
    app()
      .then((shared) => {
        if (!stale?.()) reportIslandError(shared, el, error, { render: true })
      })
      .catch(() => logClient("error", error))
  }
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
  const generations = new WeakMap<Element, object>()
  const changing = new WeakSet<Element>()
  const start = (el: Element) => {
    // An element the page made after a navigation holds no server HTML, so it is mounted whatever its directive.
    const fresh = el.getAttribute("ssr") === null
    const generation = {}
    generations.set(el, generation)
    const stale = () => changing.has(el) || generations.get(el) !== generation
    const failed = (error: unknown) => {
      if (!stale()) report(el, error, stale)
    }
    const running = hydrateElement(el, entryOf(el), contextOf(el.getAttribute("library") ?? ""), load, {
      fresh,
      styles: linkStyles,
      taking: () => taken.add(el),
      failed,
      stale,
    }).catch(failed)
    started.set(el, running)
  }
  const replace = (el: Element) => {
    changing.delete(el)
    // One that left the document meanwhile is unmounted as it left.
    if (!el.isConnected) return
    // A failed island was unmounted by its report; one whose report still waits gets none now.
    if (taken.has(el) && !islandRun(el).failed) islandRun(el).unmount?.(el)
    taken.delete(el)
    resetIslandRun(el)
    el.removeAttribute("ssr")
    el.removeAttribute(SLOT_UID)
    el.replaceChildren()
    started.delete(el)
    start(el)
  }
  const islands: MadeIslands = {
    connected(el) {
      if (started.has(el) || !el.hasAttribute("component")) return
      if (!el.hasAttribute("ssr")) adopt(el)
      if (!el.hasAttribute("uid")) el.setAttribute("uid", `c${uids++}`)
      start(el)
    },
    changed(el, name, before, after) {
      // A host may write the attributes after the element is in the document: it starts once its writes in this task are done.
      if (name === "component") {
        if (after === null || before === after) return
        if (before === null || !started.has(el))
          return void queueMicrotask(() => el.isConnected && islands.connected(el))
        // The host writes `library` and `props` after `component`, so the new island starts once they are written.
        if (!changing.has(el)) queueMicrotask(() => replace(el))
        return void changing.add(el)
      }
      const running = started.get(el)
      if (before === after || !running) return
      const generation = generations.get(el)
      void running.then(async () => {
        const entry = loadedEntries.get(el.getAttribute("library") ?? "")
        if (changing.has(el) || generations.get(el) !== generation) return
        if (!entry || !el.isConnected || islandFailed(el)) return
        const props = parse(after ?? "{}") as Record<string, unknown>
        if (entry.updateIsland) {
          noteIslandCall(el, "update")
          try {
            await entry.updateIsland(el, props)
          } catch (error) {
            report(el, error)
          }
          return
        }
        // A failed mount gives back the nodes from before this one.
        noteIslandCall(el, "update")
        entry.unmountIsland(el)
        el.removeAttribute("ssr")
        started.delete(el)
        start(el)
      })
    },
    disconnected(el) {
      const entry = loadedEntries.get(el.getAttribute("library") ?? "")
      if (!entry) return
      queueMicrotask(() => {
        if (el.isConnected) return
        started.delete(el)
        if (!taken.has(el)) return
        entry.unmountIsland(el)
        // Put back, as inside a failed island's nodes, it holds no server HTML and mounts anew.
        el.removeAttribute("ssr")
      })
    },
  }
  if (pageContext) return watchMade(islands)
  class HamurIsland extends HTMLElement {
    static observedAttributes = OBSERVED
    connectedCallback(): void {
      islands.connected(this)
    }
    attributeChangedCallback(name: string, before: string | null, after: string | null): void {
      islands.changed(this, name, before, after)
    }
    disconnectedCallback(): void {
      islands.disconnected(this)
    }
  }
  customElements.define(ISLAND_ELEMENT, HamurIsland)
  // The bubble phase at `window` runs after every handler of the island and of the document, so a click one of them took stays theirs.
  window.addEventListener("click", (event) => {
    const anchor = linkOf(event)
    if (!anchor) return
    const path = event.composedPath()
    const island = path.slice(path.indexOf(anchor)).find((node) => (node as Element).localName === ISLAND_ELEMENT)
    if (!(island as Element | undefined)?.hasAttribute("library")) return
    const decision = decideIntercept(event, anchorLike(anchor), { current: location.href, baseURL: base })
    if (!decision.intercept) return
    event.preventDefault()
    navigateToHref(decision.to, decision.replace ? { replace: true } : {}).catch((error: unknown) =>
      logClient("error", error),
    )
  })
}
