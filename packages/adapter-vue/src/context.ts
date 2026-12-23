import {
  KeepAlive,
  Suspense,
  computed,
  defineComponent,
  h,
  nextTick,
  onBeforeUpdate,
  onUnmounted,
  provide,
  shallowReactive,
  shallowRef,
  watchEffect,
} from "vue"
import type {
  App,
  Component,
  ComputedRef,
  FunctionalComponent,
  InjectionKey,
  PropType,
  ShallowRef,
  Slot,
  VNode,
} from "vue"
import type { AppContext, ClearErrorOptions, ErrorPageProps, ErrorStore, Head, State } from "hamur/app"
import {
  DiagnosticError,
  APP_ROOT_ID,
  createRouterApi,
  layoutOf,
  routeBoundary,
  type RouterSource,
} from "hamur/adapter"
import type { RenderEntry } from "hamur/adapter"
import type { KeptOutlet } from "./keepalive.ts"
import { Guard, RouteBoundary } from "./route-boundary.ts"
import { pathTarget, routeStateOf, setServerHTML, SLOT_ELEMENT } from "hamur/adapter"
import type {
  ClientContext,
  FormStatusStore,
  IslandContext,
  NavigationState,
  RenderContext,
  RenderTree,
  ResolvedRoute,
  RouteValue,
  RouterApi,
} from "hamur/adapter"
import { markdownPageOf, withBase } from "hamur/app"
import type { RouteLocation } from "hamur/app"
import { HAMUR_E4104 } from "./diagnostics/HAMUR_E4104.ts"
import { HAMUR_E4105 } from "./diagnostics/HAMUR_E4105.ts"

export const RouteKey: InjectionKey<RouteValue> = Symbol("hamur-route")
export const RouterKey: InjectionKey<RouterApi> = Symbol("hamur-router")
/** Provided as `true` below a `"never"` lazy component, so its async data stays out of the payload. */
export const NeverHydratedKey: InjectionKey<boolean> = Symbol("hamur-never-hydrated")
export const BaseURLKey: InjectionKey<string> = Symbol("hamur-base-url")
export const HrefKey: InjectionKey<RenderContext["href"]> = Symbol("hamur-href")
export const EntryKey: InjectionKey<() => string> = Symbol("hamur-entry")
/** The whole tree of the page, also in a kept page and in a slot. */
export const TreeKey: InjectionKey<ShallowRef<RenderTree>> = Symbol("hamur-tree")
/** `payload.reads`: the values of `useData(reads)` by the id of the level. */
export const ReadsKey: InjectionKey<ShallowRef<Record<string, unknown> | undefined>> = Symbol("hamur-reads")
export interface ErrorSource {
  /** Set below an error page and in an island's root; any other page reads `shown` alone, as the navigator empties the store only after that page rendered. */
  readonly store?: ErrorStore
  /** The error of the tree on screen. */
  readonly shown: ShallowRef<ErrorPageProps | undefined>
}

export const ErrorKey: InjectionKey<ErrorSource> = Symbol("hamur-error")
export const HeadKey: InjectionKey<Head> = Symbol("hamur-head")
export const HeadPatchesKey: InjectionKey<Array<() => void>> = Symbol("hamur-head-patches")
/** The component files the documents of a server render wait on. */
export const DocumentWaitsKey: InjectionKey<Array<Promise<void>>> = Symbol("hamur-document-waits")
export const StateKey: InjectionKey<State> = Symbol("hamur-state")
interface NavigationSource {
  get(): NavigationState
  subscribe(listener: () => void): () => void
}

export interface Submitted {
  /** The `{ id, instance?, value | failure | error }` of a no-JS post to a page. */
  handlerState?: unknown
}

export const SubmittedKey: InjectionKey<ShallowRef<Submitted>> = Symbol("hamur-submitted")
export const FormStatusKey: InjectionKey<FormStatusStore | null> = Symbol("hamur-form-status")
export const AppKey: InjectionKey<AppContext> = Symbol("hamur-app")
/** The `href` of the `Link` whose slot renders, read by `useLinkStatus()`. */
export const LinkHrefKey: InjectionKey<ComputedRef<string>> = Symbol("hamur-link-href")
export const NavigationKey: InjectionKey<ShallowRef<NavigationState>> = Symbol("hamur-navigation")
export const OutletValueKey: InjectionKey<() => unknown> = Symbol("hamur-outlet-value")
export const OutletKey: InjectionKey<ShallowRef<Slot | undefined>> = Symbol("hamur-outlet")
export const SlotsKey: InjectionKey<() => Record<string, () => VNode | undefined> | null> = Symbol("hamur-slots")
export const SlotTreesKey: InjectionKey<() => RenderEntry["outlets"]> = Symbol("hamur-slot-trees")
export const LayoutKey: InjectionKey<ComputedRef<ReturnType<typeof layoutOf>>> = Symbol("hamur-layout")
export const MarkdownPageKey: InjectionKey<ComputedRef<RenderEntry["markdownPage"]>> = Symbol("hamur-markdown-page")

export function detachedHref(to: string | RouteLocation): string {
  const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4104, { name: `Link to the route "${name}"` }))
  return withBase(path, "/")
}

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({ ...page, navigator, baseURL })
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

const Entry = defineComponent({
  name: "HamurEntry",
  props: {
    component: { type: null, required: true },
    entryProps: { type: null, default: null },
    dataKey: { type: String, required: true },
    outlets: { type: Object as PropType<Record<string, () => VNode | undefined> | null>, default: null },
    slotTrees: { type: Object as PropType<RenderEntry["outlets"]>, default: undefined },
    caught: { type: Boolean, default: false },
    route: { type: Object as PropType<RouteValue | null>, default: null },
  },
  setup(props, { slots }) {
    provide(EntryKey, () => props.dataKey)
    provide(SlotsKey, () => props.outlets)
    provide(SlotTreesKey, () => props.slotTrees)
    if (props.route) {
      const own = shallowReactive({ ...props.route })
      provide(RouteKey, own)
      watchEffect(() => void Object.assign(own, props.route ?? {}))
    }
    if (props.caught) provide(ErrorKey, { shown: shallowRef((props.entryProps as { error: ErrorPageProps }).error) })
    const outlet = shallowRef(slots.default)
    onBeforeUpdate(() => void (outlet.value = slots.default))
    provide(OutletKey, outlet)
    // Vue patches the mounted type in place. A later refresh imports a different object for
    // the same SFC, which would remount it and lose state on the first data update.
    if (import.meta.hot) {
      let mounted = props.component
      return () => {
        const next = props.component
        if (!next?.__hmrId || next.__hmrId !== mounted?.__hmrId) mounted = next
        return h(mounted as never, props.entryProps, slots as never)
      }
    }
    return () => h(props.component as never, props.entryProps, slots as never)
  },
})

interface Painting {
  pending(boundary: object): void
  done(boundary: object): void
  settled(): Promise<void>
}

function createPainting(): Painting {
  const pending = new Set<object>()
  const waiting: Array<() => void> = []
  return {
    pending: (boundary) => void pending.add(boundary),
    done(boundary) {
      pending.delete(boundary)
      if (pending.size === 0) for (const resolve of waiting.splice(0)) resolve()
    },
    settled: () => (pending.size === 0 ? Promise.resolve() : new Promise((resolve) => void waiting.push(resolve))),
  }
}

/** One `Suspense` per page level: an async `setup` renders once it resolves, and a new page replaces the slot only then. */
const PageLevel = defineComponent({
  name: "HamurPage",
  props: {
    painting: { type: Object as PropType<Painting>, required: true },
    entry: { type: Object as PropType<VNode>, required: true },
  },
  setup(props) {
    const boundary = {}
    onUnmounted(() => props.painting.done(boundary))
    return () =>
      h(
        Suspense,
        { onPending: () => props.painting.pending(boundary), onResolve: () => props.painting.done(boundary) },
        { default: () => props.entry },
      )
  },
})

function boundaryView(ctx: Source, painting: Painting, entry: RenderEntry, error: unknown): VNode | Promise<unknown> {
  const caught = routeBoundary(ctx as RenderContext | ClientContext, entry, error)
  if (!caught) throw error
  if (caught.component instanceof Promise) return caught.component
  const clearError = (options?: ClearErrorOptions) => ctx.app.error?.clear(options) ?? Promise.resolve()
  const { id } = caught
  const view = h(PageLevel, {
    painting,
    entry: h(Entry, {
      key: id,
      component: caught.component as never,
      entryProps: { error: caught.error, clearError },
      dataKey: id,
      caught: true,
    }),
  })
  return h(Guard, null, { default: () => view })
}

/** An intercepting chain reads the intercepted route with the history entry of the page kept. */
function interceptedRoute(slot: RenderTree, ctx: Source): RouteValue {
  const { state, key, navigationType } = ctx.route
  return routeValue({ ...ctx, route: { ...slot.route!, state, key, navigationType }, tree: slot })
}

let keptOutlet: KeptOutlet | undefined

/** The core's keep-alive feature loads the outlet (`Adapter.keepAliveOutlet`) and hands it to `installKeepAlive` before the first tree that holds kept units; it takes what it needs from the object it is built with, so its chunk imports nothing from the base. */
export function installKeepAlive(module: typeof import("./keepalive.ts")): void {
  keptOutlet ??= module.createKeptOutlet({
    KeepAlive,
    defineComponent,
    h,
    provide,
    shallowReactive,
    shallowRef,
    watchEffect,
    RouteKey,
    ReadsKey,
    routeValue,
    readsOf,
  })
}

function keepAlive(): KeptOutlet {
  if (!keptOutlet)
    throw new Error("A tree with kept pages was rendered before the keep-alive part of the Vue adapter was installed")
  return keptOutlet
}

function nest(tree: RenderTree, painting: Painting, source: () => Source): VNode | undefined {
  return level(tree, 0, painting, source)
}

/** Built anew on every call: Vue mounts a copy of a mounted vnode by hydrating the element it held, so a remounted `Outlet` needs vnodes of its own. */
function level(tree: RenderTree, index: number, painting: Painting, source: () => Source): VNode | undefined {
  const item = tree.components[index]
  if (!item) return undefined
  const { id, component, props, caught } = item
  const below = tree.components[index + 1]
  const inner =
    item.kept !== undefined
      ? () => keepAlive()(item, below, level(tree, index + 1, painting, source), source)
      : below
        ? () => level(tree, index + 1, painting, source)
        : undefined
  const outlets = item.outlets
    ? Object.fromEntries(Object.entries(item.outlets).map(([name, slot]) => [name, () => nest(slot, painting, source)]))
    : null
  const entry = h(
    Entry,
    {
      key: item.key === undefined ? id : `${id}\0${item.key}`,
      component: component as never,
      entryProps: props ?? null,
      dataKey: id,
      outlets,
      slotTrees: item.outlets,
      caught: caught !== undefined,
      route: index === 0 && tree.route ? interceptedRoute(tree, source()) : null,
    },
    (inner ? { default: inner } : undefined) as never,
  )
  let child = id === APP_ROOT_ID || id.startsWith("layout:") ? entry : h(PageLevel, { painting, entry })
  if (caught) {
    const view = child
    child = h(Guard, null, { default: () => view })
  }
  if (item.boundary) {
    const view = child
    child = h(
      RouteBoundary,
      { key: id, resetOn: item, fallback: (error: unknown) => boundaryView(source(), painting, item, error) },
      { default: () => view },
    )
  }
  return child
}

export type Source = Pick<RenderContext | ClientContext, "route" | "tree"> &
  Pick<RenderContext, "app" | "head"> &
  Partial<Pick<RenderContext, "payload" | "baseURL">> &
  Pick<RenderContext, "href"> & { navigator?: unknown }

export const readsOf = (ctx: Source) => ctx.payload?.reads as Record<string, unknown> | undefined
const submittedOf = (ctx: Source): Submitted => ({ handlerState: ctx.payload?.handlerState })

function navigationOf(navigator: unknown): ShallowRef<NavigationState> {
  const source = navigator as Partial<NavigationSource> | undefined
  if (typeof source?.get !== "function" || typeof source.subscribe !== "function")
    return shallowRef<NavigationState>({ state: "idle", pending: false })
  const navigation = shallowRef(source.get())
  source.subscribe(() => (navigation.value = (source as NavigationSource).get()))
  return navigation
}

export interface HamurRoot {
  component: { setup(): () => VNode | undefined }
  install(app: App): void
  /** Resolves after the patch, once every page `Suspense` that went pending in it resolved. */
  update(ctx: Source): Promise<void>
}

const shownError = (ctx: Source) => routeStateOf({ payload: ctx.payload, tree: ctx.tree }).error

export function createRoot(ctx: Source, island = false): HamurRoot {
  const route = shallowReactive(routeValue(ctx))
  const router = routerOf(ctx.navigator, ctx.baseURL, ctx)
  const tree: ShallowRef<RenderTree> = shallowRef(ctx.tree)
  const reads = shallowRef(readsOf(ctx))
  const submitted = shallowRef(submittedOf(ctx))
  const navigation = navigationOf(ctx.navigator)
  const shown = shallowRef(shownError(ctx))
  const error: ErrorSource = {
    get store() {
      return island || tree.value.error ? ctx.app.error : undefined
    },
    shown,
  }
  const painting = createPainting()
  let current = ctx
  return {
    component: {
      setup: () => () => {
        const child = nest(tree.value, painting, () => current)
        return tree.value.kept === undefined
          ? child
          : keepAlive()(tree.value, tree.value.components[0], child, () => current)
      },
    },
    install(app) {
      app.provide(RouteKey, route)
      app.provide(RouterKey, router)
      app.provide(BaseURLKey, ctx.baseURL ?? "/")
      app.provide(HrefKey, ctx.href)
      app.provide(TreeKey, tree)
      app.provide(ReadsKey, reads)
      app.provide(SubmittedKey, submitted)
      app.provide(ErrorKey, error)
      app.provide(NavigationKey, navigation)
      app.provide(
        LayoutKey,
        computed(() => layoutOf(tree.value)),
      )
      app.provide(
        MarkdownPageKey,
        computed(() => markdownPageOf(tree.value)),
      )
      const appContext = ctx.app
      if (appContext) app.provide(AppKey, appContext)
      if (ctx.head) app.provide(HeadKey, ctx.head)
      const state = ctx.app.state
      if (state) app.provide(StateKey, state)
    },
    async update(next) {
      current = next
      // First, so `useData(reads)` of a page being left sees that it leaves before its data goes.
      tree.value = next.tree
      Object.assign(route, routeValue(next))
      reads.value = readsOf(next)
      submitted.value = submittedOf(next)
      shown.value = shownError(next)
      await nextTick()
      await painting.settled()
    },
  }
}

const ISLAND_ENTRY = "island"

/**
 * The island with its children as its default slot: the server writes their HTML; in the browser the slot element is
 * bare, which Vue hydrates keeping the nodes the server wrote, and the same HTML is written only into one Vue creates anew.
 */
function slotted(component: unknown, uid: string, html: string): FunctionalComponent {
  const fill = (node: unknown) => {
    if (node instanceof Element && html && !node.hasChildNodes()) setServerHTML(node, html)
  }
  const slot = () =>
    typeof document === "undefined" ? h(SLOT_ELEMENT, { uid, innerHTML: html }) : h(SLOT_ELEMENT, { uid, ref: fill })
  return (props) => h(component as Component, props, { default: slot })
}

/** The root of an island: the app's route, state and head around one entry; a `Link` takes a path, as no route table ships. */
export function createIslandRoot(
  component: unknown,
  props: Record<string, unknown>,
  ctx: {
    app: AppContext
    route: ResolvedRoute
    baseURL: string
    href?(path: string): string
    idPrefix: string
    slots?: { default?: string }
    navigator?: IslandContext["navigator"]
  },
): HamurRoot & { setProps(props: Record<string, unknown>): Promise<void> } {
  const href = (to: string | RouteLocation) => {
    const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4105, { name }))
    return ctx.href ? ctx.href(path) : withBase(path, ctx.baseURL)
  }
  const slot = ctx.slots?.default
  const entry = slot === undefined ? component : slotted(component, `s${ctx.idPrefix}`, slot)
  const source = (own: Record<string, unknown>) => ({
    app: ctx.app,
    head: ctx.app.head,
    route: ctx.route,
    baseURL: ctx.baseURL,
    navigator: ctx.navigator,
    href,
    tree: { components: [{ id: ISLAND_ENTRY, component: entry, props: own }] },
  })
  const root = createRoot(source(props), true)
  return { ...root, setProps: (own) => root.update(source(own)) }
}
