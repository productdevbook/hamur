import {
  Errored,
  createComponent,
  createContext,
  createEffect,
  createMemo,
  createSignal,
  mapArray,
  merge,
  onCleanup,
  untrack,
  useContext,
} from "solid-js"
import type { Accessor, Component } from "solid-js"
import { Dynamic, dynamic, isServer, type JSX } from "@solidjs/web"
import type { AppContext as HamurApp, ClearErrorOptions, ErrorPageProps, Head, HamurRedirect } from "hamur/app"
import type {
  ClientContext,
  FormStatusStore,
  IslandContext,
  KeptUnit,
  NavigationState,
  RenderContext,
  RenderEntry,
  RenderTree,
  ResolvedRoute,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import { createError, isRedirect, isHamurError, withBase } from "hamur/app"
import {
  DiagnosticError,
  createRouterApi,
  noteOutlet,
  publicError,
  routeBoundary,
  type RouterSource,
  requireApp,
} from "hamur/adapter"
import { pathTarget, routeStateOf, setServerHTML, SLOT_ELEMENT } from "hamur/adapter"
import type { RouteLocation } from "hamur/app"
import { activation, detach, setHidden, type Activation } from "hamur/adapter"
import type { TeleportSink } from "./runtime/portal.ts"
import { HAMUR_E4302 } from "./diagnostics/HAMUR_E4302.ts"
import { HAMUR_E4303 } from "./diagnostics/HAMUR_E4303.ts"

const SlotElement = dynamic(() => SLOT_ELEMENT, { static: true }) as Component<Record<string, unknown>>

const PUBLIC_FIELDS = new Set(["name", "message", "status", "data", "fatal"])

/** A thrown value that is not an `Error` may reach a boundary as the `cause` of one, so a redirect is read back from it. */
export function redirectOf(error: unknown): HamurRedirect | undefined {
  if (isRedirect(error)) return error
  const cause = error instanceof Error ? error.cause : undefined
  return isRedirect(cause) ? cause : undefined
}

/**
 * What the server render's `onError` returns for a failure Solid handles: the masked error, as a copy with
 * only its public fields, because Solid writes every own property into the hydration script, and Bun adds `stack`,
 * `sourceURL`, `line` and `column`. A boundary's fallback receives this copy, never the error.
 */
export function serializableError(app: HamurApp, error: unknown): unknown {
  const redirect = redirectOf(error)
  if (redirect) return redirect
  const masked = publicError(app, error)
  const own = isRethrown(error)
  const original = originals.get(error as object) ?? error
  if (!isHamurError(masked)) return own ? markRethrown(masked) : masked
  const copy = createError({ status: masked.status, message: masked.message, data: masked.data, fatal: masked.fatal })
  for (const key of Object.getOwnPropertyNames(copy))
    if (!PUBLIC_FIELDS.has(key)) delete (copy as unknown as Record<string, unknown>)[key]
  if (typeof original === "object" && original !== null) originals.set(copy, original)
  return own ? markRethrown(copy) : copy
}

/** The error a serializable copy stands for, which the `error` hook and the request log see. */
const originals = new WeakMap<object, unknown>()

export function originalOf(error: unknown): unknown {
  return typeof error === "object" && error !== null ? (originals.get(error) ?? error) : error
}

const rethrown = new WeakSet<object>()

/** Marks an error a route boundary's own render threw: no route boundary above may catch it. */
function markRethrown<T>(error: T): T {
  if (typeof error === "object" && error !== null) rethrown.add(error)
  return error
}

function isRethrown(error: unknown): boolean {
  return typeof error === "object" && error !== null && rethrown.has(error)
}

export interface NavigationSource {
  get(): NavigationState
  /** The same state without counting as a read of `pending`; a test double may leave it out. */
  peek?(): NavigationState
  subscribe(listener: () => void): () => void
}

export interface AppState {
  route: RouteValue
  router: RouterApi
  baseURL: string
  href: RenderContext["href"]
  components: RenderTree["components"]
  data: Record<string, unknown>
  /** `payload.reads`: the values of `useData(reads)` by the id of the level. */
  reads: Record<string, unknown> | undefined
  handlerState?: unknown
  tree: RenderTree
  /** The whole tree of the page, also in a kept page and in a slot. */
  page: RenderTree
  head: Head
  navigation: NavigationSource
  app: HamurApp
  context: RenderContext | ClientContext
  /** Server: where `Portal` writes; absent in an island's root. */
  teleports?: TeleportSink
}

export interface Level {
  state: Accessor<AppState>
  index: number
  /** The id of the boundary that caught a throw of this level's render. */
  boundary?: string
}

export const AppContext = createContext<Accessor<AppState> | null>(null)
/** The `href` of the `Link` whose children render, read by `useLinkStatus()`. */
export const LinkHrefContext = createContext<Accessor<string> | null>(null)
export const FormStatusContext = createContext<FormStatusStore | null>(null)

export function detachedHref(to: string | RouteLocation): string {
  const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4302, { name: `Link to the route "${name}"` }))
  return withBase(path, "/")
}
export const LevelContext = createContext<Level | null>(null)
export const OutletValueContext = createContext<Accessor<unknown> | null>(null)
/** `true` below a `"never"` lazy component on the server, so its async data stays out of the payload. */
export const NeverHydratedContext = createContext(false)
export const ActivationContext = createContext<Activation | null>(null)

/** The error of the route boundary the component renders in, read by `useError()`. */
export const ErrorScope = createContext<ErrorPageProps | null>(null)

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({ ...page, navigator, baseURL })
}

const idle: NavigationState = { state: "idle", pending: false }

export function navigationOf(navigator: unknown): NavigationSource {
  const source = navigator as Partial<NavigationSource> | undefined
  return {
    get: () => source?.get?.() ?? idle,
    subscribe: (listener) => source?.subscribe?.(listener) ?? (() => {}),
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

export function appState(
  ctx: Pick<RenderContext | ClientContext, "route" | "tree" | "payload" | "app" | "head" | "href"> & {
    navigator?: unknown
    baseURL?: string
  },
): AppState {
  const { data = {}, reads } = ctx.payload as { data?: Record<string, unknown>; reads?: Record<string, unknown> }
  return {
    route: routeValue(ctx),
    router: routerOf(ctx.navigator, ctx.baseURL, ctx),
    baseURL: ctx.baseURL ?? "/",
    href: ctx.href,
    components: ctx.tree.components,
    data,
    reads,
    handlerState: (ctx.payload as { handlerState?: unknown }).handlerState,
    tree: ctx.tree,
    page: ctx.tree,
    head: ctx.head,
    navigation: navigationOf(ctx.navigator),
    app: ctx.app,
    context: ctx as RenderContext | ClientContext,
  }
}

export function errorOf(state: AppState): ErrorPageProps | undefined {
  const stored = state.app.error?.get()
  if (stored) return stored
  return state.route.error
}

export function useAppState(name: string): Accessor<AppState> {
  const state = useContext(AppContext)
  if (!state) requireApp(name, HAMUR_E4302)
  return state
}

function Level(props: { state: Accessor<AppState>; index: number }) {
  const entry = () => props.state().components[props.index]
  const last = createMemo(() => props.index >= props.state().components.length - 1)
  return createComponent(LevelContext, {
    value: {
      state: props.state,
      get index() {
        return props.index
      },
    },
    get children() {
      return createComponent(
        Dynamic as Component<Record<string, unknown>>,
        merge(() => entry()?.props ?? {}, {
          get component() {
            return entry()?.component
          },
          get children() {
            return last()
              ? entry()?.props?.children
              : createComponent(Nest, {
                  state: props.state,
                  get index() {
                    return props.index + 1
                  },
                })
          },
        }),
      )
    },
  })
}

export type Props = { state: Accessor<AppState>; index: number }
type EntryOf = () => RenderEntry | undefined

/** What a route boundary renders, in the same nesting whether it came from a catch or from the tree. */
function Body(
  props: Props,
  component: Component<Record<string, unknown>>,
  error: ErrorPageProps,
  componentProps: Record<string, unknown>,
  boundary?: string,
) {
  return createComponent(ErrorScope, {
    value: error,
    get children() {
      return createComponent(LevelContext, {
        value: {
          state: props.state,
          get index() {
            return props.index
          },
          boundary,
        },
        get children() {
          return createComponent(Errored, {
            fallback: (thrown: Accessor<unknown>) => {
              throw markRethrown(untrack(thrown))
            },
            get children() {
              return createComponent(component, componentProps)
            },
          })
        },
      })
    },
  })
}

function Caught(props: Props, entry: EntryOf, error: unknown): JSX.Element {
  if (isRethrown(error)) throw error
  const redirect = redirectOf(error)
  if (redirect) throw redirect
  const state = untrack(props.state)
  const caught = routeBoundary(state.context, entry()!, originalOf(error))
  if (!caught) throw error
  if (caught.component instanceof Promise) {
    const [loaded, load] = createSignal(false)
    void caught.component.then(() => load(true))
    return createMemo(() =>
      loaded() ? untrack(() => Caught(props, entry, error)) : undefined,
    ) as unknown as JSX.Element
  }
  const clearError = (options?: ClearErrorOptions) => state.app.error?.clear(options) ?? Promise.resolve()
  return Body(
    props,
    caught.component as Component<Record<string, unknown>>,
    caught.error,
    { error: caught.error, clearError },
    caught.id,
  )
}

/** A route boundary: a render error below this level shows the boundary component in its place until the entry changes. */
function Guarded(props: Props, entry: EntryOf) {
  let shown: (() => void) | undefined
  // Beside the boundary, not in its fallback, the watch outlives each reset; transparent, it takes no hydration key.
  if (!isServer)
    createEffect(
      entry,
      (current, previous) => {
        if (current === previous || !shown) return
        queueMicrotask(shown)
        shown = undefined
      },
      { defer: true, transparent: true },
    )
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>, reset: () => void) => {
      shown = reset
      return Caught(props, entry, untrack(error))
    },
    get children() {
      return Level(props)
    },
  })
}

/**
 * The boundary entry of a tree whose load failed. It sits in the markup that the server writes for a render error, so
 * hydration finds the same boundary: its child throws, and its fallback is the entry, in the nesting `Caught` renders.
 */
function Shown(props: Props, entry: EntryOf) {
  const shown = untrack(entry)!
  const error = shown.props?.error as ErrorPageProps
  return createComponent(Errored, {
    fallback: () => Body(props, shown.component as Component<Record<string, unknown>>, error, shown.props ?? {}),
    get children(): never {
      throw createError({ status: error.status, message: error.message })
    },
  })
}

const ISLAND_ENTRY = "island"

/** The app state of an island's own root: one entry; a `Link` takes a path, as no route table ships. */
/**
 * The island's children: the server writes their HTML; in the browser the slot element has no children, which keeps
 * the nodes the server wrote while hydrating, and the same HTML is written only into one Solid creates anew.
 */
function slotElement(uid: string, html: string, kept?: IslandSlot): JSX.Element {
  if (isServer) return createComponent(SlotElement, { uid, innerHTML: html })
  const fill = (node: Element) => {
    if (kept) kept.node = node
    if (html && !node.hasChildNodes()) setServerHTML(node, html)
  }
  return createComponent(SlotElement, { uid, ref: fill })
}

/** The slot element an island root last made and the node it rendered, which an update reuses only while that node is still in the document. */
export interface IslandSlot {
  element?: JSX.Element
  node?: Element
}

export function islandState(
  component: unknown,
  props: Record<string, unknown>,
  ctx: {
    app: HamurApp
    route: ResolvedRoute
    baseURL: string
    href?(path: string): string
    idPrefix: string
    slots?: { default?: string }
    navigator?: IslandContext["navigator"]
  },
  kept: IslandSlot = {},
  update = false,
): AppState {
  const href = (to: string | RouteLocation) => {
    const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4303, { name }))
    return ctx.href ? ctx.href(path) : withBase(path, ctx.baseURL)
  }
  const slot = ctx.slots?.default
  const entryProps =
    slot === undefined
      ? props
      : Object.defineProperty({ ...props }, "children", {
          enumerable: true,
          get: () =>
            update && kept.element !== undefined && kept.node?.isConnected
              ? kept.element
              : (kept.element = slotElement(`s${ctx.idPrefix}`, slot, kept)),
        })
  return appState({
    app: ctx.app,
    head: ctx.app.head,
    route: ctx.route,
    baseURL: ctx.baseURL,
    navigator: ctx.navigator,
    href,
    tree: { components: [{ id: ISLAND_ENTRY, component, props: entryProps }] },
    payload: {},
  })
}

/** What holds the kept units beside the entry at `index`: the entry above it, or the tree for its first entry. */
function holderOf(state: AppState, index: number): { kept?: KeptUnit[] } | undefined {
  if (index > 0) return state.components[index - 1]
  return state.tree && state.components === state.tree.components ? state.tree : undefined
}

let keptOutlet: ((props: Props) => JSX.Element) | undefined

/** The core's keep-alive feature loads the outlet (`Adapter.keepAliveOutlet`) and hands it to `installKeepAlive` before the first tree that holds kept units; it takes what it needs from the object it is built with, so its chunk imports nothing from the base. */
export function installKeepAlive(module: typeof import("./keepalive.ts")): void {
  keptOutlet ??= module.createKeptOutlet({
    createComponent,
    createEffect,
    createMemo,
    mapArray,
    onCleanup,
    untrack,
    useContext,
    dynamic,
    ActivationContext,
    AppContext,
    activation,
    detach,
    setHidden,
    routeValue,
    holderOf,
    Nest,
  })
}

function KeptOutlet(props: Props): JSX.Element {
  if (!keptOutlet)
    throw new Error("A tree with kept pages was rendered before the keep-alive part of the Solid adapter was installed")
  return keptOutlet(props)
}

function Nest(props: Props & { bare?: boolean }): JSX.Element {
  if (!props.bare) {
    const keeping = createMemo(() => holderOf(props.state(), props.index)?.kept !== undefined)
    return createMemo(() =>
      keeping() ? untrack(() => KeptOutlet(props)) : untrack(() => Plain(props)),
    ) as unknown as JSX.Element
  }
  return Plain(props)
}

function Plain(props: Props): JSX.Element {
  const entry: EntryOf = () => props.state().components[props.index]
  const mode = createMemo(() => (entry()?.boundary ? "catch" : entry()?.caught ? "show" : "plain"))
  const key = createMemo(() => entry()?.key)
  return createMemo(() => {
    const current = mode()
    key()
    return untrack(() =>
      current === "catch" ? Guarded(props, entry) : current === "show" ? Shown(props, entry) : Level(props),
    )
  }) as unknown as JSX.Element
}

const isDev = (import.meta as { dev?: boolean }).dev === true
const warnedSlots = new Set<string>()

export function Outlet(props: { context?: unknown; name?: string } = {}): unknown {
  const level = useContext(LevelContext)
  if (!level) throw new DiagnosticError(HAMUR_E4302, { name: "Outlet" })
  const above = useContext(OutletValueContext)
  const owner = () => level.state().components[level.index]
  if (isDev && props.name === undefined) noteOutlet(untrack(owner)?.id)
  const last = createMemo(() => level.index >= level.state().components.length - 1)
  const slot = createMemo(() => {
    const name = props.name
    if (name === undefined) return undefined
    const tree = owner()?.outlets?.[name]
    if (isDev && !tree && !warnedSlots.has(`${owner()?.id}:${name}`)) {
      warnedSlots.add(`${owner()?.id}:${name}`)
      console.warn(`Outlet name "${name}" has no slot in ${owner()?.id}`)
    }
    return tree
  })
  const slotState = createMemo((): AppState => {
    const page = level.state()
    const own = slot()
    if (!own?.route) return { ...page, components: own?.components ?? [] }
    const { state, key, navigationType } = page.route
    return {
      ...page,
      components: own.components,
      route: routeValue({ ...page.context, route: { ...own.route, state, key, navigationType }, tree: own }),
    }
  })
  return createComponent(OutletValueContext, {
    value: () => (props.context !== undefined ? props.context : above?.()),
    get children() {
      return createMemo(() => {
        if (props.name !== undefined)
          return slot()?.components.length ? createComponent(Nest, { state: slotState, index: 0 }) : undefined
        return last()
          ? undefined
          : createComponent(Nest, {
              state: level.state,
              get index() {
                return level.index + 1
              },
            })
      }) as unknown as JSX.Element
    },
  })
}

export function Root(props: { state: Accessor<AppState> }) {
  return createComponent(AppContext, {
    value: props.state,
    get children() {
      return createComponent(Nest, { state: props.state, index: 0 })
    },
  })
}
