import { withBase } from "hamur/app"
import type {
  AppContext,
  ClearErrorOptions,
  ErrorPageProps,
  Head,
  HeadEntry,
  HeadInput,
  RouteLocation,
} from "hamur/app"
import type {
  ClientContext,
  Navigation,
  NavigationState,
  RenderContext,
  RenderEntry,
  RenderResult,
  RenderTree,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import {
  APP_ROOT_ID,
  createLoadingIndicator,
  createRouterApi,
  routeBoundary,
  type LoadingIndicatorSource,
  type RouterSource,
} from "hamur/adapter"
import { DiagnosticError, pathTarget, routeStateOf } from "hamur/adapter"
import { HAMUR_E4501 } from "./diagnostics/HAMUR_E4501.ts"
import { HAMUR_E4502 } from "./diagnostics/HAMUR_E4502.ts"

/** The app state key a server render sets to ask `hydrate` to run the page again: a composable that must act in the browser (`useSyncedState` opens its socket, `usePwa` attaches its listener) sets it. */
export const RERUN_STATE_KEY = "hamur:rerun"
/** The inner level of a layout. It renders when it is turned into text: use `${children}` or `String(children)` before you compare it or test it for emptiness. */
export interface HtmlChildren {
  toString(): string
  valueOf(): string
  toJSON(): string
}

export interface HtmlProps extends Record<string, unknown> {
  route: RouteValue
  children?: string | HtmlChildren
  error?: RenderTree["error"]
}

export type HtmlComponent = (props: HtmlProps) => string

type TreeContext = Pick<RenderContext | ClientContext, "route" | "tree"> &
  Pick<RenderContext | ClientContext, "app" | "head"> &
  Partial<Pick<RenderContext | ClientContext, "payload" | "baseURL">> &
  Pick<RenderContext | ClientContext, "href"> & { navigator?: object }

/** A component's head input, pushed once its level rendered; `server` for `useServerHead`. */
export interface HeadPending {
  input: HeadInput
  options?: { server: true }
}

interface Current {
  route: RouteValue
  data: Record<string, unknown>
  reads?: Record<string, unknown>
  handlerState?: unknown
  tree: RenderTree
  head: Head
  entries?: HeadEntry[]
  completesNavigation?: boolean
  pending?: HeadPending[]
  navigator?: { get?(): NavigationState; peek?(): NavigationState } & Partial<RouterApi>
  baseURL: string
  href: RenderContext["href"]
  app: AppContext
  id?: string
  /** The error of the route boundary being rendered, read by `useError()`. */
  boundaryError?: ErrorPageProps
  outlet?: () => string
  /** The slots of the entry being rendered, each rendered once when its `Outlet({ name })` asks. */
  slots?: Record<string, () => string>
  /** The trees of those slots, which `useLayoutSegments(slot)` reads. */
  slotTrees?: RenderEntry["outlets"]
  /** The `context` of the nearest `Outlet({ context })` being rendered, read by `useOutletContext()`. */
  outletValue?: unknown
  /** The `state` of each `Link` this render wrote, by `linkStateKey`. */
  linkStates?: Map<string, LinkEntry>
  /** The removers of what this client render registered (guards, blockers, snapshots); they run before the next paint. */
  scoped?: Array<() => void>
  /** The placeholders of a streamed server render, whose values the core renders when they settle. */
  deferred?: DeferredPart[]
  /** Shared by the copies `renderIn` makes, so a deferred part continues the ids of the page. */
  ids: { next: number }
}

export type DeferredPart = NonNullable<RenderResult["deferred"]>[number]

/** What a render collects: a client render for the paint that follows it, a streamed server render its deferred parts. */
export interface RenderOut {
  linkStates?: Map<string, LinkEntry>
  scoped?: Array<() => void>
  deferred?: DeferredPart[]
}

/** What a `Link` keeps for its anchor: its history `state` and its `onBeforeNavigate` handler. */
export interface LinkEntry {
  state?: Record<string, unknown>
  onBeforeNavigate?: (nav: Navigation) => void
}

/** The occurrence of a `Link`'s `href` among the links with a `state` or an `onBeforeNavigate` of the render that wrote it; the client entry hands the state to `setLinkState` and removes the attribute. */
export const LINK_STATE_ATTRIBUTE = "data-hamur-link"

export const linkStateKey = (href: string, occurrence: string | number): string => `${href} ${occurrence}`

export const PAGE_MARKERS = ["hamur-page", "/hamur-page"] as const
export const LAYOUT_MARKERS = ["hamur-layout", "/hamur-layout"] as const
export const CLIENT_MARKERS = ["hamur-client", "/hamur-client"] as const
export const CLIENT_TEMPLATE = "template[data-hamur-client]"

const wrap = (markers: readonly [string, string], html: string): string =>
  `<!--${markers[0]}-->${html}<!--${markers[1]}-->`
const isLayoutEntry = (id: string): boolean => id === APP_ROOT_ID || id.startsWith("layout:")

/** The entry whose output the layout markers wrap (the layout, else the app root) and the one the page markers wrap (the deepest entry that is neither). */
function markedEntries(components: RenderEntry[]): { layout: number; page: number } {
  const layout = components.findIndex((entry) => entry.id.startsWith("layout:"))
  return {
    layout: layout >= 0 ? layout : components.findIndex((entry) => entry.id === APP_ROOT_ID),
    page: components.findLastIndex((entry) => !isLayoutEntry(entry.id)),
  }
}

let current: Current | undefined
let repaint: (() => void) | undefined
let paints = 0
let keepingData = false

export function setRepaint(next: (() => void) | undefined): void {
  repaint = next
  paints++
}

export function repaintPage(): void {
  repaint?.()
}

/** Paints again with `again` once `loading` settled, unless another paint came since; what that paint throws shows the app error page. */
export function repaintAfter(loading: Promise<unknown>, app: AppContext | undefined, again = repaintPage): void {
  const count = paints
  void loading.then(() => {
    if (count !== paints) return
    try {
      again()
    } catch (error) {
      app?.error?.show(error)
    }
  })
}

export function paintCount(): number {
  return paints
}

/** Paints again for data that settled after paint `count` unless another paint came since; its composables reuse their entries. */
export function repaintWithData(count: number): void {
  if (count === paints && repaint) keepingEntries(repaint)
}

/** Runs `paint`, whose composables reuse the entries that settled: none of their handlers runs again. */
export function keepingEntries(paint: () => void): void {
  keepingData = true
  try {
    paint()
  } finally {
    keepingData = false
  }
}

let hasRenderer = false

/** Marks that a loaded module renders documents, so `hydrate` keeps those of the first page. */
export function keepingDocuments<T>(files: T): T {
  hasRenderer = true
  return files
}

export const keepsDocuments = (): boolean => hasRenderer

/** The documents the paint in progress and the one before it showed, by the entry and the order they render in. */
let documents = { paint: 0, shown: new Map<string, unknown>(), before: new Map<string, unknown>() }
let documentPlaces = new Map<string, number>()

/** Keeps what a document shows in this paint; for one whose files load, `shown` unset, gives what the paint before showed in its place. */
export function keepDocument<T>(entry: string | undefined, shown: T | undefined): T | undefined {
  if (documents.paint !== paints) {
    const before = documents.paint === paints - 1 ? documents.shown : new Map<string, unknown>()
    documents = { paint: paints, shown: new Map(), before }
    documentPlaces = new Map()
  }
  const at = documentPlaces.get(entry ?? "") ?? 0
  documentPlaces.set(entry ?? "", at + 1)
  const place = `${entry ?? ""} ${at}`
  const kept = shown ?? (documents.before.get(place) as T | undefined)
  if (kept) documents.shown.set(place, kept)
  return kept
}

export function isRepaintingWithData(): boolean {
  return keepingData
}

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({
    ...page,
    navigator,
    baseURL,
    unavailable: () => new Error("useRouter() navigates only in the browser"),
  })
}

function currentOf(ctx: TreeContext): Current {
  return {
    route: routeValue(ctx),
    data: (ctx.payload as { data?: Record<string, unknown> } | undefined)?.data ?? {},
    reads: (ctx.payload as { reads?: Record<string, unknown> } | undefined)?.reads,
    handlerState: (ctx.payload as { handlerState?: unknown } | undefined)?.handlerState,
    tree: ctx.tree,
    head: ctx.head,
    app: ctx.app,
    baseURL: ctx.baseURL ?? "/",
    href: ctx.href,
    ids: { next: 0 },
    ...(ctx.navigator ? { navigator: ctx.navigator } : {}),
  }
}

export function detachedHref(to: string | RouteLocation): string {
  const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4501, { name: `Link to the route "${name}"` }))
  return withBase(path, "/")
}

let indicatorRendered = false

/** Set by `LoadingIndicator()`; the runtime paints indicators only after a render that wrote one. */
export function markIndicatorRendered(): void {
  indicatorRendered = true
}

export function takeIndicatorRendered(): boolean {
  const rendered = indicatorRendered
  indicatorRendered = false
  return rendered
}

let announcerRendered = false

/** Set by `RouteAnnouncer()` and `Announcer()`; the runtime binds the regions only after a render that wrote one. */
export function markAnnouncerRendered(): void {
  announcerRendered = true
}

export function takeAnnouncerRendered(): boolean {
  const rendered = announcerRendered
  announcerRendered = false
  return rendered
}

let announcerClaims: Array<() => void> = []

/** html has no unmount: every paint starts by releasing the `RouteAnnouncer` claims of the one before. */
export function keepAnnouncerClaim(release: () => void): void {
  announcerClaims.push(release)
}

export function releaseAnnouncerClaims(): void {
  const releases = announcerClaims
  announcerClaims = []
  for (const release of releases) release()
}

const followed = new WeakSet<object>()

/** Binds the loading indicator of `app` to `navigator` for the life of the app; html has no component lifecycle to remove it from. */
export function followNavigation(app: AppContext, navigator: unknown): void {
  const source = navigator as Partial<LoadingIndicatorSource> | undefined
  if (followed.has(app) || typeof source?.get !== "function" || typeof source.subscribe !== "function") return
  followed.add(app)
  createLoadingIndicator(app).follow(source as LoadingIndicatorSource)
}

export function currentState(): Current | undefined {
  return current
}

export function currentRoute(): RouteValue | undefined {
  return current?.route
}

export function setCurrent(ctx: TreeContext | undefined): void {
  current = ctx ? currentOf(ctx) : undefined
}

/** Runs `render` in a copy of `state` taken during a render that has ended; it collects no deferred parts of its own. */
export function renderIn<T>(state: Current, render: () => T): T {
  const previous = current
  current = { ...state, deferred: undefined }
  try {
    return render()
  } finally {
    current = previous
  }
}

export function routeValue(
  ctx: Pick<RenderContext, "route"> & Partial<Pick<RenderContext, "app" | "payload" | "tree">>,
): RouteValue {
  const { route } = ctx
  return {
    path: route.path,
    fullPath: route.fullPath,
    params: route.params,
    query: route.query,
    search: route.search,
    hash: route.hash,
    name: route.name,
    meta: route.meta,
    matched: route.matched,
    groups: route.groups ?? [],
    ...routeStateOf(ctx),
  } as RouteValue
}

/** Errors a route boundary's own render threw: no route boundary above may catch them. */
const rethrown = new WeakSet<object>()

const lazyStrings = new WeakSet<object>()

// A string stand-in for the inner level: it renders the level when something turns it into text, so a layout may
// destructure `children` and still hand it to an ErrorBoundary, which settles it inside its try.
function lazyString(render: () => string): string {
  const proxy = new Proxy(new String(""), {
    get(_, key) {
      if (key === Symbol.toPrimitive || key === "toJSON") return () => render()
      const text = render()
      const value = Reflect.get(Object(text), key)
      return typeof value === "function" ? value.bind(text) : value
    },
  })
  lazyStrings.add(proxy)
  return proxy as unknown as string
}

/** Renders a lazy `children` into its string; any other value comes back as given. */
export function settle(value: string | HtmlChildren): string {
  return lazyStrings.has(value as object) ? String(value) : (value as string)
}

export function renderTree(
  ctx: TreeContext,
  entries?: HeadEntry[],
  completesNavigation = false,
  out?: RenderOut,
): string {
  const previous = current
  const state = currentOf(ctx)
  if (out?.linkStates) state.linkStates = out.linkStates
  if (out?.scoped) state.scoped = out.scoped
  if (out?.deferred) state.deferred = out.deferred
  state.entries = entries
  if (completesNavigation) state.completesNavigation = true
  current = state
  try {
    const chains: HeadPending[][][] = []
    const once = (render: () => string): (() => string) => {
      let outcome: { value: string } | { error: unknown } | undefined
      return () => {
        if (!outcome) {
          try {
            outcome = { value: render() }
          } catch (error) {
            outcome = { error }
          }
        }
        if ("error" in outcome) throw outcome.error
        return outcome.value
      }
    }
    /** An intercepting chain reads the intercepted route with the history entry of the page kept. */
    const intercepted = (tree: RenderTree, render: () => string): string => {
      if (!tree.route) return render()
      const page = state.route
      const { state: entry, key, navigationType } = page
      state.route = routeValue({ ...ctx, route: { ...tree.route, state: entry, key, navigationType }, tree })
      try {
        return render()
      } finally {
        state.route = page
      }
    }
    const chain = (components: RenderEntry[], marked = false): ((index: number) => string) => {
      const markers = marked ? markedEntries(components) : undefined
      const perComponent: HeadPending[][] = []
      chains.push(perComponent)
      const renderEntry = (
        index: number,
        { id, component, props, caught, outlets }: RenderEntry,
        leaf = false,
      ): string => {
        const input: HtmlProps = { ...props, route: state.route }
        let inner: (() => string) | undefined
        if (!leaf && index + 1 < components.length) {
          inner = once(() => renderLevel(index + 1))
          input.children = lazyString(inner)
        }
        if (ctx.tree.error) input.error = ctx.tree.error
        const slots =
          outlets &&
          Object.fromEntries(
            Object.entries(outlets).map(([name, tree]) => [
              name,
              once(() => intercepted(tree, () => (tree.components.length ? chain(tree.components)(0) : ""))),
            ]),
          )
        const outer = {
          id: state.id,
          outlet: state.outlet,
          slots: state.slots,
          slotTrees: state.slotTrees,
          pending: state.pending,
          boundaryError: state.boundaryError,
        }
        state.id = id
        state.outlet = inner
        state.slots = slots
        state.slotTrees = outlets
        state.pending = perComponent[index] = []
        if (caught) state.boundaryError = props?.error as ErrorPageProps
        try {
          const output = settle((component as HtmlComponent)(input))
          if (typeof output !== "string") throw new DiagnosticError(HAMUR_E4502, { name: `"${id}"` })
          if (index === markers?.page) return wrap(PAGE_MARKERS, output)
          if (index === markers?.layout) return wrap(LAYOUT_MARKERS, output)
          return output
        } catch (error) {
          for (let level = index; level < components.length; level++) perComponent[level] = []
          if (caught && typeof error === "object" && error !== null) rethrown.add(error)
          throw error
        } finally {
          state.id = outer.id
          state.outlet = outer.outlet
          state.slots = outer.slots
          state.slotTrees = outer.slotTrees
          state.pending = outer.pending
          state.boundaryError = outer.boundaryError
        }
      }
      const renderLevel = (index: number): string => {
        const entry = components[index]!
        if (!entry.boundary) return renderEntry(index, entry)
        try {
          return renderEntry(index, entry)
        } catch (error) {
          if (typeof error === "object" && error !== null && rethrown.has(error)) throw error
          const caught = routeBoundary(ctx as RenderContext | ClientContext, entry, error)
          if (!caught) throw error
          if (caught.component instanceof Promise) {
            repaintAfter(caught.component, state.app)
            return ""
          }
          const clearError = (options?: ClearErrorOptions) => state.app.error?.clear(options) ?? Promise.resolve()
          return renderEntry(
            index,
            {
              id: caught.id,
              caught: caught.caught,
              component: caught.component,
              props: { error: caught.error, clearError },
            },
            true,
          )
        }
      }
      return renderLevel
    }
    const rendered = ctx.tree.components.length ? chain(ctx.tree.components, true)(0) : ""
    state.pending = undefined
    for (const perComponent of chains) {
      for (const inputs of perComponent) {
        for (const { input, options } of inputs ?? []) {
          const entry = state.head.push(input, options)
          entries?.push(entry)
        }
      }
    }
    return rendered
  } finally {
    current = previous
  }
}
