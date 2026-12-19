import type { AppContext, HeadEntry } from "hamur/app"
import {
  DiagnosticError,
  createAnnouncer,
  createLoadingIndicator,
  createRouteAnnouncer,
  fetchServerComponent,
  hideAnnouncer,
  paintLoadingIndicator,
  previewDraft,
  serverComponentProps,
  setAdapterInstance,
  setLinkState,
  takeServerHTML,
  writeRouteAnnouncer,
} from "hamur/adapter"
import type { LoadingIndicatorLook, LoadingIndicatorOptions } from "hamur/adapter"
import type { ClientContext, ServerComponentView } from "hamur/adapter"
import {
  RERUN_STATE_KEY,
  CLIENT_MARKERS,
  CLIENT_TEMPLATE,
  LAYOUT_MARKERS,
  LINK_STATE_ATTRIBUTE,
  currentState,
  followNavigation,
  keepingEntries,
  keepsDocuments,
  PAGE_MARKERS,
  linkStateKey,
  renderTree,
  repaintPage,
  setCurrent,
  setRepaint,
  releaseAnnouncerClaims,
  takeAnnouncerRendered,
  takeIndicatorRendered,
  type LinkEntry,
  type RenderOut,
} from "../context.ts"
import { isPage, serverComponentHTML, serverComponentId } from "../server-component.ts"
import { devHydration } from "./hydration.ts"
import { HAMUR_E4501 } from "../diagnostics/HAMUR_E4501.ts"

let entries: HeadEntry[] = []
let scoped: Array<() => void> = []
/** The route records of the page on screen: every navigation makes others, and a repaint of the page has the same. */
let shownMatch: ClientContext["route"]["matched"] | undefined

function keepLinkStates(root: Element, states: Map<string, LinkEntry>): void {
  for (const anchor of root.querySelectorAll(`a[${LINK_STATE_ATTRIBUTE}]`)) {
    const entry = states.get(
      linkStateKey(anchor.getAttribute("href") ?? "", anchor.getAttribute(LINK_STATE_ATTRIBUTE)!),
    )
    anchor.removeAttribute(LINK_STATE_ATTRIBUTE)
    if (entry) setLinkState(anchor, entry.state, entry.onBeforeNavigate)
  }
}

function renderOut(): Required<Omit<RenderOut, "deferred">> {
  for (const remove of scoped) remove()
  scoped = []
  return { linkStates: new Map(), scoped }
}

const COMMENT = 8
const ELEMENT = 1
const isDev = (import.meta as { dev?: boolean }).dev === true
const warnedKeepAlive = new Set<string>()

/** The build cannot read `meta.keepalive`, so a route that sets it is told once in dev that html keeps nothing. */
function warnKeepAlive(ctx: ClientContext): void {
  if (!isDev || ctx.route.meta.keepalive !== true) return
  const route = ctx.route.matched.at(-1)?.path ?? ctx.route.path
  if (warnedKeepAlive.has(route)) return
  warnedKeepAlive.add(route)
  console.warn(`meta.keepalive of ${route} has no effect in html apps (no component state)`)
}

interface Held {
  id: string
  value: string
  start: number | null
  end: number | null
}

/** A focused input or textarea with an id: its value and caret survive the repaint, which replaces the root's HTML. */
function holdFocus(root: Element): Held | undefined {
  if (
    typeof document === "undefined" ||
    typeof HTMLInputElement === "undefined" ||
    typeof HTMLTextAreaElement === "undefined"
  )
    return undefined
  const active = document.activeElement
  if (
    !(active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) ||
    !active.id ||
    typeof root.contains !== "function" ||
    !root.contains(active)
  )
    return undefined
  return { id: active.id, value: active.value, start: active.selectionStart, end: active.selectionEnd }
}

function restoreFocus(root: Element, held: Held): void {
  if (typeof root.querySelectorAll !== "function") return
  const next = [...root.querySelectorAll("input, textarea")].find((element) => element.id === held.id) as
    HTMLInputElement | HTMLTextAreaElement | undefined
  if (!next) return
  next.value = held.value
  next.focus?.({ preventScroll: true })
  if (held.start !== null && held.end !== null) next.setSelectionRange?.(held.start, held.end)
}

function repaint(ctx: ClientContext): void {
  paint(ctx)
  setCurrent(ctx)
}

function paint(ctx: ClientContext, completesNavigation = false): void {
  setRepaint(() => paint(ctx))
  if (import.meta.hot) void import("./hmr.ts").then((hmr) => hmr.track(ctx, repaint))
  for (const entry of entries) entry.dispose()
  entries = []
  takeIndicatorRendered()
  takeAnnouncerRendered()
  releaseAnnouncerClaims()
  const out = renderOut()
  const held = holdFocus(ctx.root)
  ctx.setRootHTML(renderTree(ctx, entries, completesNavigation, out))
  if (held) restoreFocus(ctx.root, held)
  if (out.linkStates.size) keepLinkStates(ctx.root, out.linkStates)
  ctx.head.apply()
  if (takeIndicatorRendered()) driveLoadingIndicators(ctx)
  if (takeAnnouncerRendered()) driveAnnouncers(ctx)
  else stopAnnouncers()
}

const INDICATOR = "[data-hamur-loading-indicator]"
let driven: { app: AppContext; stop(): void } | undefined

function numberOf(value: string | undefined): number | undefined {
  return value === undefined ? undefined : Number(value)
}

function lookOf({ dataset }: HTMLElement): LoadingIndicatorLook {
  const look: LoadingIndicatorLook = {}
  if (dataset.hamurColor !== undefined) look.color = dataset.hamurColor
  if (dataset.hamurErrorColor !== undefined) look.errorColor = dataset.hamurErrorColor
  if (dataset.hamurHeight !== undefined) look.height = Number(dataset.hamurHeight)
  return look
}

/** Binds every `[data-hamur-loading-indicator]` under the root to the app's store; the options are the first element's. */
function driveLoadingIndicators(ctx: ClientContext): void {
  const elements = ctx.root.querySelectorAll<HTMLElement>(INDICATOR)
  const first = elements[0]
  if (!first) return
  const options: LoadingIndicatorOptions = {}
  const duration = numberOf(first.dataset.hamurDuration)
  const throttle = numberOf(first.dataset.hamurThrottle)
  if (duration !== undefined) options.duration = duration
  if (throttle !== undefined) options.throttle = throttle
  const store = createLoadingIndicator(ctx.app, options)
  followNavigation(ctx.app, ctx.navigator)
  const render = () => {
    for (const element of ctx.root.querySelectorAll<HTMLElement>(INDICATOR))
      paintLoadingIndicator(element, store.get(), lookOf(element))
  }
  render()
  if (driven?.app === ctx.app) return
  driven?.stop()
  driven = { app: ctx.app, stop: store.subscribe(render) }
}

const ANNOUNCER = "[data-hamur-announcer]"

interface DrivenAnnouncers {
  app: AppContext
  route?: () => void
  page?: () => void
  stop?: () => void
}

let announcing: DrivenAnnouncers | undefined

/** Unmounts the regions the runtime drives, so the navigator's own comes back; html has no component lifecycle to do it from. */
function stopAnnouncers(): void {
  announcing?.stop?.()
  announcing?.route?.()
  announcing?.page?.()
  announcing = undefined
}

function announcerElements(root: Element): { route?: HTMLElement; polite?: HTMLElement; assertive?: HTMLElement } {
  const found: { route?: HTMLElement; polite?: HTMLElement; assertive?: HTMLElement } = {}
  for (const element of root.querySelectorAll<HTMLElement>(ANNOUNCER)) {
    const kind = element.dataset.hamurAnnouncer
    if (kind === "route" || kind === "polite" || kind === "assertive") found[kind] ??= element
  }
  return found
}

/** Binds the regions `RouteAnnouncer()` and `Announcer()` wrote to the app's stores; each paint replaces the elements, so the state is written again. */
function driveAnnouncers(ctx: ClientContext): void {
  if (announcing && announcing.app !== ctx.app) stopAnnouncers()
  const found = announcerElements(ctx.root)
  const routeStore = createRouteAnnouncer(ctx.app)
  const pageStore = createAnnouncer(ctx.app)
  const driven = (announcing ??= { app: ctx.app })
  if (found.route && !driven.route) driven.route = routeStore.mount()
  if (!found.route && driven.route) {
    driven.route()
    driven.route = undefined
  }
  const paged = !!(found.polite || found.assertive)
  if (paged && !driven.page) driven.page = pageStore.mount()
  if (!paged && driven.page) {
    driven.page()
    driven.page = undefined
  }
  if (found.route && !found.route.hasAttribute("class") && !found.route.hasAttribute("style"))
    hideAnnouncer(found.route)
  if (found.polite) hideAnnouncer(found.polite)
  if (found.assertive) hideAnnouncer(found.assertive)
  const render = () => {
    const now = announcerElements(ctx.root)
    if (now.route)
      writeRouteAnnouncer(now.route, {
        ...routeStore.get(),
        ...(now.route.dataset.hamurPoliteness ? { politeness: now.route.dataset.hamurPoliteness as never } : {}),
      })
    if (now.polite) now.polite.textContent = pageStore.get().regions.polite
    if (now.assertive) now.assertive.textContent = pageStore.get().regions.assertive
  }
  render()
  if (driven.stop) return
  const stops = [routeStore.subscribe(render), pageStore.subscribe(render)]
  driven.stop = () => stops.forEach((stop) => stop())
}

/** Replaces the fallback each `ClientOnly` wrote with the children of the `<template>` after it; a template that came out of another one is found on the next pass. */
function swapClientOnly(root: Element): void {
  for (
    let templates = root.querySelectorAll<HTMLTemplateElement>(CLIENT_TEMPLATE);
    templates.length;
    templates = root.querySelectorAll<HTMLTemplateElement>(CLIENT_TEMPLATE)
  ) {
    for (const template of templates) {
      for (let node = template.previousSibling; node; node = template.previousSibling) {
        const marker = node.nodeType === COMMENT
        const data = marker ? (node as Comment).data : ""
        node.remove()
        if (marker && data === CLIENT_MARKERS[0]) break
      }
      template.replaceWith(template.content)
    }
  }
}

export async function hydrate(ctx: ClientContext): Promise<void> {
  await setAdapterInstance(ctx.app, null)
  const watch = devHydration.watch?.(ctx.root, swapClientOnly)
  ctx.app?.hooks?.hookOnce("app:mounted", () => swapClientOnly(ctx.root))
  warnKeepAlive(ctx)
  shownMatch = ctx.route.matched
  setRepaint(() => paint(ctx))
  if (import.meta.hot) void import("./hmr.ts").then((hmr) => hmr.track(ctx, repaint))
  // Rendered to a string that is thrown away: the composables meet their keys, so a restored entry gets its handler for
  // `router.refresh(key)`, a deferred `server: false` run repaints when it settles, a live handler's entry follows its stream,
  // a `useSyncedState` call opens its socket, the `useHead` entries the server wrote are pushed so the next `apply()` keeps their tags,
  // the `Link` states of the server's HTML are found by the same href and occurrence, and the documents on screen are kept for a paint that waits on another's files.
  const data = ctx.payload.data as { $deferred?: unknown; $async?: Record<string, { live?: unknown }> } | undefined
  const rendered =
    data?.$deferred === true ||
    Object.keys(data?.$async ?? {}).length > 0 ||
    ctx.app?.state?.get(RERUN_STATE_KEY) === true ||
    keepsDocuments() ||
    ctx.root.querySelector(`a[${LINK_STATE_ATTRIBUTE}]`)
  takeIndicatorRendered()
  takeAnnouncerRendered()
  releaseAnnouncerClaims()
  // In dev every first page renders its string, so the hydration report can compare it with the server's; a deferred value's placeholder differs by design.
  if (rendered || watch) {
    const out = renderOut()
    const html = renderTree(ctx, entries, false, out)
    if (data?.$deferred !== true) watch?.done(html)
    if (out.linkStates.size) keepLinkStates(ctx.root, out.linkStates)
  }
  setCurrent(ctx)
  if (takeIndicatorRendered() || (!rendered && ctx.root.querySelector(INDICATOR))) driveLoadingIndicators(ctx)
  if (takeAnnouncerRendered() || (!rendered && ctx.root.querySelector(ANNOUNCER))) driveAnnouncers(ctx)
}

export async function mount(ctx: ClientContext): Promise<void> {
  await setAdapterInstance(ctx.app, null)
  warnKeepAlive(ctx)
  shownMatch = ctx.route.matched
  paint(ctx)
  setCurrent(ctx)
}

export function update(ctx: ClientContext): void {
  warnKeepAlive(ctx)
  const isPending = ctx.tree.components.at(-1)?.pending === true
  // Under draft mode a script may show other `load` data at each keystroke, and what it put into the entries must stay.
  if (ctx.route.matched === shownMatch && previewDraft(ctx.app)) keepingEntries(() => paint(ctx, !isPending))
  else paint(ctx, !isPending)
  if (!isPending) shownMatch = ctx.route.matched
  setCurrent(ctx)
}

function findComment(parent: Node, data: string): Node | undefined {
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === COMMENT && (node as Comment).data === data) return node
    const inner = node.nodeType === ELEMENT ? findComment(node, data) : undefined
    if (inner) return inner
  }
  return undefined
}

function between(root: Element, [open, close]: readonly [string, string]): Element[] {
  const start = findComment(root, open)
  const found: Element[] = []
  for (let node = start?.nextSibling ?? null; node; node = node.nextSibling) {
    if (node.nodeType === COMMENT && (node as Comment).data === close) return found
    if (node.nodeType === ELEMENT) found.push(node as Element)
  }
  return []
}

/** The element nodes between the page markers and between the layout markers of the HTML under `ctx.root`; a pair the HTML does not hold gives none. */
export function transitionTargets(ctx: ClientContext): { page: Element[]; layout: Element[] } {
  return { page: between(ctx.root, PAGE_MARKERS), layout: between(ctx.root, LAYOUT_MARKERS) }
}

type Shown = { view: ServerComponentView } | { error: unknown } | "loading"

const shown = new WeakMap<AppContext, Map<string, Shown>>()

/**
 * The client side of a server-only component. A paint is a string, so the answer of a component the browser has not
 * seen is requested once and paints again; the server HTML of the page that loaded, and the markup of a server-only page the
 * navigator fetched, are taken from the DOM and kept by name and props.
 */
export function serverComponent(name: string): (props?: Record<string, unknown>) => string {
  return (props = {}) => {
    const state = currentState()
    if (!state) throw new DiagnosticError(HAMUR_E4501, { name: `${name}.server` })
    const { app } = state
    const text = isPage(name) ? "" : serverComponentProps(name, props)
    const uid = serverComponentId(name, text)
    let kept = shown.get(app)
    if (!kept) shown.set(app, (kept = new Map()))
    const key = `${name}\0${text}`
    let entry = kept.get(key)
    if (!entry || isPage(name)) {
      const html = takeServerHTML(app, uid, name)
      if (html !== undefined) kept.set(key, (entry = { view: { html } }))
    }
    if (!entry) {
      kept.set(key, "loading")
      fetchServerComponent(app, name, text)
        .then(
          (view) => kept.set(key, { view }),
          (error: unknown) => kept.set(key, { error }),
        )
        .then(repaintPage)
      return serverComponentHTML(name, uid, "")
    }
    if (entry === "loading") return serverComponentHTML(name, uid, "")
    if ("error" in entry) throw entry.error
    if (entry.view.head) state.entries?.push(state.head.push(entry.view.head))
    return serverComponentHTML(name, uid, String(entry.view.html))
  }
}
