import { computed, nextTick, shallowReactive, shallowRef } from "vue"
import type { App, ShallowRef, VNode } from "vue"
import type { Head } from "hamur/app"
import type {
  ClientContext,
  NavigationState,
  RenderContext,
  RenderEntry,
  RenderTree,
  RouteValue,
  RouterApi,
  RouterSource,
  layoutOf,
} from "hamur/adapter"
import { routeStateOf } from "hamur/adapter"
import {
  AppKey,
  BaseURLKey,
  ErrorKey,
  HeadKey,
  HrefKey,
  LayoutKey,
  MarkdownPageKey,
  NavigationKey,
  ReadsKey,
  RouteKey,
  RouterKey,
  StateKey,
  SubmittedKey,
  TreeKey,
  type ErrorSource,
  type NavigationSource,
  type Submitted,
} from "./keys.ts"
import { createPainting, type Painting } from "./suspense.ts"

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

/** What a page's tree gives its root and an island's root leaves to the module that reads it. */
export interface RootParts {
  router: RouterApi | RouterSource
  head?: Head | undefined
  layout(tree: RenderTree): ReturnType<typeof layoutOf>
  markdownPage(tree: RenderTree): RenderEntry["markdownPage"]
  /** Whether `useError()` below `tree` reads the app's error store. */
  readsStore(tree: RenderTree): boolean
  setup(painting: Painting, source: () => Source): (tree: RenderTree) => VNode | undefined
}

export function rootOf(ctx: Source, parts: RootParts): HamurRoot {
  const route = shallowReactive(routeValue(ctx))
  const tree: ShallowRef<RenderTree> = shallowRef(ctx.tree)
  const reads = shallowRef(readsOf(ctx))
  const submitted = shallowRef(submittedOf(ctx))
  const navigation = navigationOf(ctx.navigator)
  const shown = shallowRef(shownError(ctx))
  const error: ErrorSource = {
    get store() {
      return parts.readsStore(tree.value) ? ctx.app.error : undefined
    },
    shown,
  }
  const painting = createPainting()
  let current = ctx
  const source = () => current
  return {
    component: {
      setup() {
        const render = parts.setup(painting, source)
        return () => render(tree.value)
      },
    },
    install(app) {
      app.provide(RouteKey, route)
      app.provide(RouterKey, parts.router)
      app.provide(BaseURLKey, ctx.baseURL ?? "/")
      app.provide(HrefKey, ctx.href)
      app.provide(TreeKey, tree)
      app.provide(ReadsKey, reads)
      app.provide(SubmittedKey, submitted)
      app.provide(ErrorKey, error)
      app.provide(NavigationKey, navigation)
      app.provide(
        LayoutKey,
        computed(() => parts.layout(tree.value)),
      )
      app.provide(
        MarkdownPageKey,
        computed(() => parts.markdownPage(tree.value)),
      )
      const appContext = ctx.app
      if (appContext) app.provide(AppKey, appContext)
      if (parts.head) app.provide(HeadKey, parts.head)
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
