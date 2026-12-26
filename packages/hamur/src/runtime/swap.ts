import { pageAnnouncement, ROUTE_ANNOUNCER_ID } from "../app/announcer.ts"
import { carrierOf, linkFlag, linkHref, linkOf, linkOption, navigationOptions, submitOption } from "../app/anchor.ts"
import { noteCall } from "../app/authz.ts"
import { reserveChunkReload } from "../app/chunk.ts"
import { setCacheDropper } from "../app/data.ts"
import { logClient } from "../app/client-log.ts"
import { deepActive, focusAfterNavigation, isTextEntry } from "../app/focus.ts"
import { ISLAND_ELEMENT } from "../app/island.ts"
import { islandPageConfig, setIslandSwap } from "../app/island-page.ts"
import { decideSubmit, submissionOf, urlEncoded } from "../app/intercept.ts"
import type { NavigateOptions } from "../app/navigator/index.ts"
import type { NavigationFailure } from "../app/router-api.ts"
import { PARTIAL_ELEMENT, SWAP_ATTRIBUTE } from "../app/partial.ts"
import { pageScriptHost } from "../app/page-script-host.ts"
import { pageScriptElements, pageScriptsOf, pageScriptTag } from "../app/page-scripts.ts"
import { animatedByBrowser, newKey } from "../app/history.ts"
import {
  createScrollStore,
  hashId,
  indicatedPart,
  loadScroll,
  persistScroll,
  type ScrollPosition,
} from "../app/scroll.ts"
import { trustedAttribute, trustedHTML } from "../app/trusted.ts"
import { startViewTransition, viewTransitionSupported } from "../app/view-transition.ts"
import { resolveViewTransition, type ViewTransitionHandle } from "../app/view-transition-option.ts"
import { cspNonce } from "../shared/csp.ts"
import { parse } from "../shared/parse.ts"
import { appGlobal, payloadId } from "../shared/app-id.ts"
import { movedAway } from "../shared/moved-away.ts"
import { serverMarked, type SwapHost, type SwapKind } from "./islands.ts"
import { createHeldDocuments, watchSwapLinks } from "./swap-prefetch.ts"
import { withoutHash } from "../app/reload.ts"

export { swapHost } from "./swap-host.ts"

/** The key of a swap's history entries: `{ index, key }`, the entry's place in the session and the slot of its scroll position. */
export const SWAP_STATE = appGlobal("Swap")

interface SwapEntry {
  index: number
  key: string
}

interface ClickLike {
  defaultPrevented: boolean
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

interface AnchorLike {
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  closest(selector: string): AnchorLike | null
}

interface Marked {
  has(element: AnchorLike): boolean
}

/** Whether the closest `data-hamur-swap` element is one the server wrote and not `"false"`. */
function swaps(element: AnchorLike, marked: Marked): boolean {
  const carrier = carrierOf(element, SWAP_ATTRIBUTE)
  return carrier !== null && carrier.getAttribute(SWAP_ATTRIBUTE) !== "false" && marked.has(carrier)
}

/** Puts the route announcer's own region, emptied, into the body that replaced the one it was in. */
export function keepAnnouncer(region: Element): void {
  if (region.isConnected || document.getElementById(ROUTE_ANNOUNCER_ID)) return
  region.textContent = ""
  document.body.append(region)
}

/** Whether a swap may show `url`: not another origin, outside `baseURL` or a hash of the page on screen. */
function swappable(url: URL, current: URL, baseURL: string): boolean {
  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.origin !== current.origin) return false
  const base = baseURL.replace(/\/+$/, "")
  if (base !== "" && url.pathname !== base && !url.pathname.startsWith(`${base}/`)) return false
  return !(url.pathname === current.pathname && url.search === current.search && url.href.includes("#"))
}

/**
 * The URL a click on `anchor` swaps to, or `undefined` for a click the browser keeps: the closest `data-hamur-swap` element
 * must be one the server wrote (`marked`) and not `"false"`; the navigator's click rules apply (button, modifier
 * keys, `target`, `download`, `data-hamur-reload`, `rel="external"`, another origin, outside `baseURL`, a hash on the same page).
 */
export function swapTarget(
  click: ClickLike,
  anchor: AnchorLike,
  current: URL,
  baseURL: string,
  marked: Marked,
): URL | undefined {
  if (click.defaultPrevented || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey)
    return undefined
  if (!swaps(anchor, marked)) return undefined
  const target = anchor.getAttribute("target")
  if ((target && target !== "_self") || anchor.hasAttribute("download") || linkFlag(anchor, "data-hamur-reload"))
    return undefined
  if ((anchor.getAttribute("rel") ?? "").toLowerCase().split(/\s+/).includes("external")) return undefined
  const href = linkHref(anchor)
  if (!href) return undefined
  let url: URL
  try {
    url = new URL(href, current)
  } catch {
    return undefined
  }
  return swappable(url, current, baseURL) ? url : undefined
}

/**
 * The action a submission of `form` swaps to, without its fields, or `undefined` for one the browser keeps: the form follows the
 * `data-hamur-swap` rule of a link and the navigator's rules of a GET form.
 */
export function swapSubmit(
  event: { defaultPrevented: boolean },
  form: AnchorLike,
  submitter: AnchorLike | null,
  current: URL,
  baseURL: string,
  marked: Marked,
): { action: string; replace: boolean } | undefined {
  if (!swaps(form, marked)) return undefined
  const decision = decideSubmit(event, ...submissionOf(form, submitter), { current: current.href, baseURL })
  return decision.intercept ? { action: decision.action, replace: decision.replace } : undefined
}

interface Named {
  getAttribute(name: string): string | null
  parentElement: { closest(selector: string): unknown } | null
}

/**
 * The regions of a document by name: each outermost `hamur-partial` outside any island's element whose name no other such
 * partial has, and that `trusted` holds (the server wrote it); a name two elements claim is no region.
 */
export function regionsOf<T extends Named>(partials: Iterable<T>, trusted: (element: T) => boolean): Map<string, T> {
  const byName = new Map<string, T[]>()
  for (const element of partials) {
    const name = element.getAttribute("name")
    if (name === null || element.parentElement?.closest(`${ISLAND_ELEMENT}, ${PARTIAL_ELEMENT}`)) continue
    byName.set(name, [...(byName.get(name) ?? []), element])
  }
  const regions = new Map<string, T>()
  for (const [name, elements] of byName)
    if (elements.length === 1 && trusted(elements[0]!)) regions.set(name, elements[0]!)
  return regions
}

/** The names to replace alone when both documents have regions of exactly the same names, else `undefined`: the body is replaced. */
export function regionPlan(
  before: ReadonlyMap<string, unknown>,
  after: ReadonlyMap<string, unknown>,
): string[] | undefined {
  if (before.size === 0 || before.size !== after.size) return undefined
  for (const name of before.keys()) if (!after.has(name)) return undefined
  return [...before.keys()]
}

/** The islands kept by `persist` id: each outermost `hamur-island[persist]` whose id no other one has, and that `trusted` holds. */
export function persistedOf<T extends Named>(islands: Iterable<T>, trusted: (element: T) => boolean): Map<string, T> {
  const byId = new Map<string, T[]>()
  for (const element of islands) {
    const id = element.getAttribute("persist")
    if (id === null || element.parentElement?.closest(`${ISLAND_ELEMENT}[persist]`)) continue
    byId.set(id, [...(byId.get(id) ?? []), element])
  }
  const kept = new Map<string, T>()
  for (const [id, elements] of byId) if (elements.length === 1 && trusted(elements[0]!)) kept.set(id, elements[0]!)
  return kept
}

const STYLESHEET = /(?:^|\s)stylesheet(?:\s|$)/i
const isStylesheet = (element: Element): boolean =>
  element.localName === "style" || (element.localName === "link" && STYLESHEET.test(element.getAttribute("rel") ?? ""))

/** The element of `present` in front of which the missing stylesheet `keys[at]` of the next page goes: that of the first key after it. */
export function followingSheet<T>(keys: readonly string[], at: number, present: ReadonlyMap<string, T>): T | undefined {
  const key = keys.slice(at + 1).find((later) => present.has(later))
  return key === undefined ? undefined : present.get(key)
}

/** Puts `sheets`, listed in the order of the next page, in that order, moving only one that stands behind a later one: a moved `link` loads again. */
export function orderSheets<T extends { compareDocumentPosition(other: T): number; before(sheet: T): void }>(
  sheets: readonly T[],
): void {
  let following = sheets.at(-1)
  for (let at = sheets.length - 2; at >= 0; at--) {
    const sheet = sheets[at]!
    // 2 is `DOCUMENT_POSITION_PRECEDING`: `following` comes before `sheet`.
    if (sheet.compareDocumentPosition(following!) & 2) following!.before(sheet)
    following = sheet
  }
}

/** On the stylesheet of a document's component, which stays for the life of the document. */
const COMPONENT_SHEET = "data-hamur-component"

/** A stylesheet's identity across documents: a `link`'s resolved `href` and `media`, a `style`'s `media` and text. */
export function stylesheetKey(
  element: { localName: string; getAttribute(name: string): string | null; textContent: string | null },
  base: string,
): string {
  const media = element.getAttribute("media") ?? ""
  if (element.localName === "style") return `style ${media} ${element.textContent ?? ""}`
  let href = element.getAttribute("href") ?? ""
  try {
    href = new URL(href, base).href
  } catch {}
  return `link ${media} ${href}`
}

/** Head elements a swap never adds or removes: scripts (the new document's never run; its page scripts go to `PageScripts.show`), the CSP and its nonce, the base URL. */
const untouched = (element: Element): boolean =>
  element.localName === "script" ||
  element.localName === "base" ||
  element.localName === "noscript" ||
  (element.localName === "meta" &&
    (element.hasAttribute("http-equiv") || element.getAttribute("property") === "csp-nonce"))

function syncAttributes(target: Element, source: Element, keep: (name: string) => boolean = () => false): void {
  for (const { name } of [...target.attributes])
    if (!source.hasAttribute(name) && !keep(name)) target.removeAttribute(name)
  for (const { name, value } of [...source.attributes])
    if (target.getAttribute(name) !== value)
      target.setAttribute(name, trustedAttribute(target.localName, name, value) as string)
}

interface ParentWithMove {
  moveBefore?: (node: Node, child: Node | null) => void
  insertBefore(node: Node, child: Node | null): Node
}

/** Moves a kept island into the new markup; `moveBefore` keeps a playing media element, an iframe and the focus where the browser has it. */
function move(node: Element, marker: Node): void {
  const parent = marker.parentNode as unknown as ParentWithMove
  try {
    if (typeof parent.moveBefore === "function") return void parent.moveBefore(node, marker)
  } catch {}
  parent.insertBefore(node, marker)
}

function loaded(link: Element): Promise<void> {
  return new Promise((resolve) => {
    const done = () => resolve()
    link.addEventListener("load", done, { once: true })
    link.addEventListener("error", done, { once: true })
  })
}

const aborted = (signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }))

const PLAIN_CLICK: ClickLike = {
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
}

type SwapOptions = Pick<NavigateOptions, "scroll" | "keepFocus" | "viewTransition">

interface SwapRequest extends SwapOptions {
  url: URL
  kind: SwapKind
  /** The history index of the entry a `pop` lands on. */
  index?: number
  /** A pop the browser already animated: no view transition runs over it. */
  uaTransition?: boolean
}

const SUPERSEDED: NavigationFailure = { type: "superseded" }

/** The swap module `#hamur/swap`: takes clicks on links and submissions of GET forms inside a server-written `data-hamur-swap` element, `navigateTo`, and back and forward between the entries it made. */
export default function startSwaps(host: SwapHost): void {
  const { marked, baseURL } = host
  if (movedAway(new URL(location.href), baseURL, host.path) && reserveChunkReload(location.href))
    return location.reload()
  const trusted = (element: Element) => marked.has(element)
  const stateOf = (state: unknown): SwapEntry | undefined => (state as Record<string, SwapEntry> | null)?.[SWAP_STATE]
  let index = stateOf(history.state)?.index ?? 0
  let shown = withoutHash(location.href)
  let controller: AbortController | undefined
  let running: ViewTransitionHandle | undefined
  const scrolls = createScrollStore()
  loadScroll(scrolls)
  let key = stateOf(history.state)?.key ?? newKey()
  const owners = new Map<Element, AbortSignal>()
  const linkLoads = new WeakMap<Element, Promise<void>>()
  const held = createHeldDocuments(
    (url) => fetchDocument(url, new AbortController().signal),
    (next) => sameBuild(document, next, host.assets),
  )
  const pageScripts = pageScriptsOf(document, pageScriptHost)
  const loadType = (
    globalThis.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined
  )?.type
  const returned = loadType === "back_forward" || loadType === "reload" ? scrolls.get(key) : undefined
  if (returned) restoreReturned(returned)

  const fullLoad = (request: SwapRequest) => {
    if (request.kind === "pop") location.reload()
    else if (request.kind === "replace") location.replace(request.url.href)
    else location.assign(request.url.href)
  }

  /** Resolves once the page shows `request`, its document loads instead, or a newer swap took over. */
  async function swap(request: SwapRequest): Promise<NavigationFailure | undefined> {
    controller?.abort()
    try {
      running?.skipTransition()
    } catch {}
    const current = (controller = new AbortController())
    const { signal } = current
    const added: Element[] = []
    /** The stylesheets of the page's document components, marked once it shows: a mark before that is of a document on screen, which keeps the sheet. */
    const components: Element[] = []
    const drop = () => {
      for (const element of added) {
        if (owners.get(element) !== signal) continue
        owners.delete(element)
        if (!element.hasAttribute(COMPONENT_SHEET)) element.remove()
      }
    }
    let next: Document | undefined
    const prefetched = held.take(request.url)
    const sent = prefetched?.sent ?? noteCall()
    try {
      next = await (prefetched?.document ?? fetchDocument(request.url, signal))
    } catch {}
    if (signal.aborted) return SUPERSEDED
    if (!next || !sameBuild(document, next, host.assets)) {
      fullLoad(request)
      return undefined
    }
    const listed = pageScriptElements(next, pageScriptHost).map(pageScriptTag)
    const head = [...document.head.children]
    const present = new Map<string, Element>()
    const keys = new Map<Element, string>()
    for (const element of head) {
      if (!isStylesheet(element)) continue
      const key = stylesheetKey(element, document.baseURI)
      present.set(key, element)
      keys.set(element, key)
    }
    const { baseURI } = next
    const sheets = [...next.head.children].filter(isStylesheet)
    const order = sheets.map((element) => stylesheetKey(element, baseURI))
    const wanted = new Set(order)
    for (const [at, element] of sheets.entries()) {
      const key = order[at]!
      const have = present.get(key)
      if (have) {
        if (owners.has(have)) {
          owners.set(have, signal)
          added.push(have)
        }
        if (element.hasAttribute(COMPONENT_SHEET)) components.push(have)
        continue
      }
      const copy = imported(element)
      if (copy.hasAttribute(COMPONENT_SHEET)) {
        copy.removeAttribute(COMPONENT_SHEET)
        components.push(copy)
      }
      if (copy.localName === "link") {
        copy.setAttribute("href", new URL(element.getAttribute("href") ?? "", baseURI).href)
        linkLoads.set(copy, loaded(copy))
      }
      owners.set(copy, signal)
      added.push(copy)
      const following = followingSheet(order, at, present)
      if (following) following.before(copy)
      else document.head.append(copy)
      present.set(key, copy)
    }
    await Promise.race([Promise.all(added.map((element) => linkLoads.get(element))), aborted(signal)])
    if (signal.aborted) {
      drop()
      return SUPERSEDED
    }

    let entering: Element[] = []
    let announce: ReturnType<NonNullable<SwapHost["announce"]>>
    const update = (): boolean => {
      if (signal.aborted) return false
      // The URL comes first, so what the new markup loads resolves against its own URL.
      commit(request)
      pageScripts.adopt()
      try {
        entering = apply(next!, wanted, keys, sent, request.kind)
      } catch (error) {
        logClient("error", error)
        fullLoad({ ...request, kind: request.kind === "pop" ? "pop" : "replace" })
        return false
      }
      for (const element of added) owners.delete(element)
      for (const element of components) element.setAttribute(COMPONENT_SHEET, "")
      void pageScripts.show(listed)
      if (request.scroll !== false) scroll(request)
      announce = host.announce?.()
      return true
    }
    const plan = resolveViewTransition(host.viewTransition, undefined, request.viewTransition)
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
    let done = false
    if (plan && !request.uaTransition && (plan.always || !reduced) && viewTransitionSupported(document)) {
      const direction = request.kind === "pop" && (request.index ?? 0) < index ? "back" : "forward"
      const called: { update?: Promise<boolean> } = {}
      const transition = startViewTransition(
        document,
        () => (called.update = Promise.resolve().then(update)),
        plan.types,
        direction,
      )
      if (transition) {
        running = transition
        await transition.updateCallbackDone.catch(() => {})
        done = called.update ? await called.update : !signal.aborted && update()
        if (running === transition) running = undefined
      } else done = update()
    } else done = update()
    if (!done) {
      drop()
      return signal.aborted ? SUPERSEDED : undefined
    }
    const active = deepActive()
    const focuses = !request.keepFocus && request.scroll !== false
    if (!signal.aborted && focuses && !(active?.isConnected && isTextEntry(active)))
      focusAfterNavigation({ mode: "heading", id: hashId(request.url.hash), entering, root: document.body })
    announce?.(() => pageAnnouncement(entering, document.body, request.url.pathname))
    return undefined
  }

  /** The DOM writes of one swap, all in one task, so a newer swap never sees half of them; returns the elements it put on screen. */
  function apply(
    next: Document,
    wanted: ReadonlySet<string>,
    keys: ReadonlyMap<Element, string>,
    sent: number,
    action: SwapKind,
  ): Element[] {
    const oldRegions = regionsOf(document.querySelectorAll(PARTIAL_ELEMENT), trusted)
    const newRegions = regionsOf(next.querySelectorAll(PARTIAL_ELEMENT), () => true)
    const regions = regionPlan(oldRegions, newRegions)
    const oldParts: Element[] = regions ? regions.map((name) => oldRegions.get(name)!) : [document.body]
    const newParts: Element[] = regions ? regions.map((name) => newRegions.get(name)!) : [next.body]
    const kept = persistedOf(document.querySelectorAll(ISLAND_ELEMENT), trusted)
    const incoming = persistedOf(
      newParts.flatMap((part) => [...part.querySelectorAll(ISLAND_ELEMENT)]),
      () => true,
    )
    const moves: Array<[Element, Comment]> = []
    const renewed: Array<[Element, string | null]> = []
    for (const [id, placeholder] of incoming) {
      const old = kept.get(id)
      if (!old || old.getAttribute("component") !== placeholder.getAttribute("component")) continue
      const marker = next.createComment("")
      const props = placeholder.getAttribute("props")
      if (!placeholder.hasAttribute("persist-props") && props !== old.getAttribute("props")) renewed.push([old, props])
      placeholder.replaceWith(marker)
      moves.push([old, marker])
    }
    const region = document.getElementById(ROUTE_ANNOUNCER_ID)
    const own = region?.parentNode === document.body ? region : undefined
    for (const element of serverMarked(next)) marked.add(element)
    host.adopt(next.getElementById(payloadId())?.textContent, sent, action)
    oldParts.forEach((old, i) => old.parentNode!.insertBefore(newParts[i]!, old))
    for (const [old, marker] of moves) {
      move(old, marker)
      marker.remove()
    }
    for (const old of oldParts) old.remove()
    if (own) keepAnnouncer(own)
    for (const [old, props] of renewed) {
      if (props === null) old.removeAttribute("props")
      else old.setAttribute("props", props)
      host.updateIsland?.(old, parse(props ?? "{}") as Record<string, unknown>)
    }
    syncAttributes(document.documentElement, next.documentElement, (name) => name === "data-hamur-direction")
    if (regions) syncAttributes(document.body, next.body)
    mergeHead(next, wanted, keys)
    return newParts
  }

  /** `stylesheets`: the page's stylesheets keyed before the URL changed, against the URL they were loaded from. */
  function mergeHead(next: Document, wanted: ReadonlySet<string>, stylesheets: ReadonlyMap<Element, string>): void {
    const incoming = [...next.head.children].filter((element) => !isStylesheet(element) && !untouched(element))
    const keys = new Set(incoming.map(headKey))
    const have = new Set<string>()
    for (const element of [...document.head.children]) {
      if (!marked.has(element)) continue
      if (isStylesheet(element)) {
        if (
          !wanted.has(stylesheets.get(element) ?? stylesheetKey(element, document.baseURI)) &&
          !owners.has(element) &&
          !element.hasAttribute(COMPONENT_SHEET)
        )
          element.remove()
        continue
      }
      if (untouched(element)) continue
      const key = headKey(element)
      if (keys.has(key)) have.add(key)
      else element.remove()
    }
    const served = new Map<string, Element>()
    for (const element of [...document.head.children]) {
      if (!marked.has(element) || !isStylesheet(element) || element.hasAttribute(COMPONENT_SHEET)) continue
      served.set(stylesheets.get(element) ?? stylesheetKey(element, document.baseURI), element)
    }
    orderSheets<Element>([...wanted].flatMap((key) => served.get(key) ?? []))
    for (const element of incoming) if (!have.has(headKey(element))) document.head.append(imported(element))
  }

  /** A copy of a head element of the new document, marked as the server's, so a later swap may remove it. */
  function imported(element: Element): Element {
    const copy = document.importNode(element, true)
    // The new document's nonce is not in this page's policy.
    if (copy.hasAttribute("nonce")) (copy as HTMLElement).nonce = cspNonce(document.head) ?? ""
    marked.add(copy)
    return copy
  }

  function commit(request: SwapRequest): void {
    if (request.kind === "pop") {
      index = request.index ?? 0
      key = stateOf(history.state)?.key ?? newKey()
    } else {
      if (request.kind === "push") index += 1
      key = newKey()
      const entry: SwapEntry = { index, key }
      if (request.kind === "push") history.pushState({ [SWAP_STATE]: entry }, "", request.url.href)
      else history.replaceState({ ...(history.state as object | null), [SWAP_STATE]: entry }, "", request.url.href)
    }
    shown = withoutHash(location.href)
  }

  function scroll(request: SwapRequest): void {
    if (request.kind === "pop") {
      const at = scrolls.get(key) ?? { x: 0, y: 0 }
      return scrollTo({ left: at.x, top: at.y, behavior: "instant" })
    }
    const target = indicatedPart(document, hashId(request.url.hash))
    if (target && target !== "top") target.scrollIntoView()
    else scrollTo({ left: 0, top: 0, behavior: "instant" })
  }

  const remember = () => {
    scrolls.save(key, { x: scrollX, y: scrollY })
    persistScroll(scrolls)
    history.replaceState({ ...(history.state as object | null), [SWAP_STATE]: { index, key } }, "")
  }

  /** Swaps to a new entry, or in place of the one on screen with `replace` and for the URL on screen. */
  const go = (url: URL, replace: boolean, options: SwapOptions = {}) => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual"
    remember()
    return swap({ url, kind: replace || url.href === location.href ? "replace" : "push", ...options })
  }
  const report = (error: unknown) => logClient("error", error)

  document.addEventListener("click", (event) => {
    const anchor = linkOf(event)
    if (!anchor) return
    const url = swapTarget(event, anchor, new URL(location.href), baseURL, marked)
    if (!url) return
    event.preventDefault()
    const options = navigationOptions((name) => linkOption(anchor, name))
    go(url, linkFlag(anchor, "data-hamur-replace"), options).catch(report)
  })

  document.addEventListener("submit", (event) => {
    const form = event.target as HTMLFormElement | null
    if (typeof form?.getAttribute !== "function") return
    const submitter = event.submitter ?? null
    const submission = swapSubmit(event, form, submitter, new URL(location.href), baseURL, marked)
    if (!submission) return
    event.preventDefault()
    const url = new URL(submission.action)
    url.search = urlEncoded(new FormData(form, submitter)).toString()
    const options = navigationOptions((name) => submitOption(form, submitter, name))
    go(url, submission.replace, options).catch(report)
  })

  setIslandSwap((url, replace) => (swappable(url, new URL(location.href), baseURL) ? go(url, replace) : undefined))

  setCacheDropper(held.clear)
  if (islandPageConfig.prefetch !== false)
    watchSwapLinks((anchor) => swapTarget(PLAIN_CLICK, anchor, new URL(location.href), baseURL, marked), held.hold)

  /** A hash entry of the page on screen: the swap's index of an entry it already stamped, else the next one, written into the entry. */
  const sameDocument = () => {
    const entry = hashEntry(history.state, index)
    index = entry.index
    key = stateOf(history.state)?.key ?? newKey()
    if (!entry.write) return
    history.replaceState({ ...(history.state as object | null), [SWAP_STATE]: { index, key } }, "")
    scrolls.save(key, { x: scrollX, y: scrollY })
  }
  // The browser scrolls a reloaded page itself, before any script of it runs.
  const leaveScroll = () => {
    if ("scrollRestoration" in history) history.scrollRestoration = "auto"
  }
  addEventListener("beforeunload", leaveScroll)
  // Safari on iOS fires no beforeunload.
  addEventListener("pagehide", () => {
    leaveScroll()
    if (!stateOf(history.state)) return
    scrolls.save(key, { x: scrollX, y: scrollY })
    persistScroll(scrolls)
  })
  addEventListener("pageshow", (event) => {
    if ((event as PageTransitionEvent).persisted && stateOf(history.state) && "scrollRestoration" in history)
      history.scrollRestoration = "manual"
  })

  addEventListener("hashchange", () => {
    if (withoutHash(location.href) === shown) sameDocument()
  })

  addEventListener("popstate", (event) => {
    controller?.abort()
    if (withoutHash(location.href) === shown) return sameDocument()
    scrolls.save(key, { x: scrollX, y: scrollY })
    persistScroll(scrolls)
    void swap({
      url: new URL(location.href),
      kind: "pop",
      index: stateOf(history.state)?.index ?? 0,
      uaTransition: animatedByBrowser(event as PopStateEvent),
    }).catch(report)
  })
}

/** A head element's identity across documents: its markup without the `nonce`, which differs per answer and the browser hides. */
function headKey(element: Element): string {
  const copy = element.cloneNode(true) as Element
  copy.removeAttribute("nonce")
  return copy.outerHTML
}

type ScrollView = Pick<Window, "scrollX" | "scrollY" | "scrollTo" | "addEventListener">

/** Scrolls a window nobody has scrolled yet to `at`; one the visitor or the browser moved stays, and a page too short to reach `at` is tried again at load if the window is still where it landed. */
export function restoreReturned(at: ScrollPosition, view: ScrollView = window): void {
  if (view.scrollX !== 0 || view.scrollY !== 0) return
  const options: ScrollToOptions = { left: at.x, top: at.y, behavior: "instant" }
  view.scrollTo(options)
  if (view.scrollX === at.x && view.scrollY === at.y) return
  const { scrollX, scrollY } = view
  view.addEventListener(
    "load",
    () => {
      if (view.scrollX === scrollX && view.scrollY === scrollY) view.scrollTo(options)
    },
    { once: true },
  )
}

/** The index of a hash entry of the page on screen: the one its state holds, else the entry after `index`, which is then written into it. */
export function hashEntry(state: unknown, index: number): { index: number; write: boolean } {
  const own = (state as Record<string, { index?: unknown }> | null)?.[SWAP_STATE]?.index
  return typeof own === "number" ? { index: own, write: false } : { index: index + 1, write: true }
}

/**
 * The document at `url`, parsed through the Trusted Types policy, or `undefined` when a load must show it instead: a redirect
 * (not followed, so one to another origin is the browser's), a status outside 2xx, an answer that is not HTML or comes from another origin.
 */
export async function fetchDocument(
  url: URL,
  signal: AbortSignal,
  fetcher: (input: string, init: RequestInit) => Promise<Response> = (input, init) => globalThis.fetch(input, init),
): Promise<Document | undefined> {
  const response = await fetcher(url.href, { headers: { accept: "text/html" }, redirect: "manual", signal })
  if (
    response.type === "opaqueredirect" ||
    response.redirected ||
    !response.ok ||
    !/^\s*text\/html\b/i.test(response.headers.get("content-type") ?? "")
  )
    return undefined
  if (response.url && new URL(response.url).origin !== url.origin) return undefined
  const parsed = new DOMParser().parseFromString(trustedHTML(await response.text()) as string, "text/html")
  if (!parsed.querySelector("base[href]")) {
    const base = parsed.createElement("base")
    base.setAttribute("href", url.href)
    parsed.head.prepend(base)
  }
  return parsed
}

const SCRIPT_TYPE =
  /^(?:module|(?:text|application)\/(?:x-)?(?:java|ecma)script|text\/(?:javascript1\.[0-5]|jscript|livescript))$/

/** Whether `doc` holds a script the browser would run: no `type`, a JavaScript MIME type or `module`, not data such as JSON; those of `except` are not counted. */
export function executesScript<Script extends { getAttribute(name: string): string | null }>(
  doc: { querySelectorAll(selector: string): Iterable<Script> },
  except: readonly Script[] = [],
): boolean {
  for (const script of doc.querySelectorAll("script")) {
    if (except.includes(script)) continue
    const type = (script.getAttribute("type") ?? "").trim().toLowerCase()
    if (type === "" || SCRIPT_TYPE.test(type)) return true
  }
  return false
}

const importMapOf = (doc: Document): string | undefined =>
  doc.querySelector('script[type="importmap"]')?.textContent ?? undefined

/** Whether the `src` of `script` is a built script of this app: a file that lies in `assets` itself. The answer may be any HTML of the origin, so its markup cannot say it. */
function isBuilt(script: Element, assets: string): boolean {
  try {
    const { src } = pageScriptTag(script)
    const prefix = new URL(assets, location.href).href
    // A server may read an encoded slash as one, which would lead out of the directory.
    return src.startsWith(prefix) && /^(?:(?!%2f|%5c)[^/\\?#])+\.js$/i.test(src.slice(prefix.length))
  } catch {
    return false
  }
}

/**
 * Whether `next` can be swapped into `current`: an island page of the same build (the same import map, which a page cannot
 * change once its modules loaded), or a page with no script but its page scripts; a fully hydrated page needs its own load.
 * So does a page whose page scripts are not all files in `assets`: they would run with this page's nonce.
 */
export function sameBuild(current: Document, next: Document, assets: string | undefined): boolean {
  const pageScripts = pageScriptElements(next, pageScriptHost)
  if (pageScripts.length && !(assets && pageScripts.every((script) => isBuilt(script, assets)))) return false
  const map = importMapOf(next)
  if (map !== undefined && map !== importMapOf(current)) return false
  const text = next.getElementById(payloadId())?.textContent
  if (!text) return map === undefined && !executesScript<Element>(next, pageScripts)
  try {
    return (parse(text) as { islands?: unknown }).islands === true
  } catch {
    return false
  }
}
