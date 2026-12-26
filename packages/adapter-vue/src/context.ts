import { KeepAlive, defineComponent, h, provide, shallowReactive, shallowRef, watchEffect } from "vue"
import type { VNode } from "vue"
import type { ClearErrorOptions } from "hamur/app"
import type {
  ClientContext,
  RenderContext,
  RenderEntry,
  RenderTree,
  RouteValue,
  RouterApi,
  RouterSource,
} from "hamur/adapter"
import { APP_ROOT_ID, createRouterApi, layoutOf, routeBoundary } from "hamur/adapter"
import { markdownPageOf } from "hamur/app"
import type { KeptOutlet } from "./keepalive.ts"
import { ReadsKey, RouteKey } from "./keys.ts"
import { Entry, PageLevel } from "./page-level.ts"
import { readsOf, rootOf, routeValue, type HamurRoot, type Source } from "./root.ts"
import { Guard, RouteBoundary } from "./route-boundary.ts"
import type { Painting } from "./suspense.ts"

export * from "./keys.ts"
export { readsOf, routeValue, type HamurRoot, type Source } from "./root.ts"

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({ ...page, navigator, baseURL })
}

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

// On the client PageLevel's Suspense root stops Outlet attributes before they reach a page.
const ServerPageEntry = { ...Entry, inheritAttrs: false }

function nest(tree: RenderTree, painting: Painting, source: () => Source, server: boolean): VNode | undefined {
  return level(tree, 0, painting, source, server)
}

/** Built anew on every call: Vue mounts a copy of a mounted vnode by hydrating the element it held, so a remounted `Outlet` needs vnodes of its own. */
function level(
  tree: RenderTree,
  index: number,
  painting: Painting,
  source: () => Source,
  server: boolean,
): VNode | undefined {
  const item = tree.components[index]
  if (!item) return undefined
  const { id, component, props, caught } = item
  const below = tree.components[index + 1]
  const inner =
    item.kept !== undefined
      ? () => keepAlive()(item, below, level(tree, index + 1, painting, source, server), source)
      : below
        ? () => level(tree, index + 1, painting, source, server)
        : undefined
  const outlets = item.outlets
    ? Object.fromEntries(
        Object.entries(item.outlets).map(([name, slot]) => [name, () => nest(slot, painting, source, server)]),
      )
    : null
  const page = id !== APP_ROOT_ID && !id.startsWith("layout:")
  const entry = h(
    server && page ? ServerPageEntry : Entry,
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
  // PageLevel tracks the pending client patch. The server renderer already awaits async setup.
  let child = page && !server ? h(PageLevel, { painting, entry }) : entry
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

export function createRoot(ctx: Source, server = false): HamurRoot {
  return rootOf(ctx, {
    router: routerOf(ctx.navigator, ctx.baseURL, ctx),
    head: ctx.head,
    layout: layoutOf,
    markdownPage: markdownPageOf,
    readsStore: (tree) => tree.error !== undefined,
    setup: (painting, source) => (tree) => {
      const child = nest(tree, painting, source, server)
      return tree.kept === undefined ? child : keepAlive()(tree, tree.components[0], child, source)
    },
  })
}
