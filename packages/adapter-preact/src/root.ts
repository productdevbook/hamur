import type { ComponentChildren, VNode } from "preact"
import { createElement } from "preact"
import type { Head } from "hamur/app"
import type {
  ClientContext,
  RenderContext,
  RenderTree,
  RouteValue,
  RouterApi,
  layoutOf,
  RouterSource,
  LevelSource,
  RenderEntry,
} from "hamur/adapter"
import { routeStateOf } from "hamur/adapter"
import type { ErrorSource, NavigationSource } from "./contexts.ts"
import {
  RootContext,
  type RootValues,
  RouteContext,
  RouterContext,
  SearchContext,
  searchStoreOf,
  HrefContext,
  LevelsContext,
  ErrorContext,
  LayoutContext,
  MarkdownPageContext,
  SubmittedContext,
} from "./contexts.ts"

function navigationOf(navigator: unknown): NavigationSource | null {
  const source = navigator as Partial<NavigationSource> | undefined
  return typeof source?.get === "function" && typeof source.subscribe === "function"
    ? (source as NavigationSource)
    : null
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

export type Source = Pick<RenderContext | ClientContext, "route" | "tree"> &
  Pick<RenderContext, "app" | "head"> &
  Partial<Pick<RenderContext, "payload" | "baseURL">> &
  Pick<RenderContext, "href"> & {
    navigator?: unknown
    /** Set in a kept page, whose `tree` is its own: the whole tree of the page. */
    page?: RenderTree
  }

export function levelsOf(ctx: Source): Pick<LevelSource, "tree" | "reads"> {
  return { tree: ctx.page ?? ctx.tree, reads: ctx.payload?.reads as LevelSource["reads"] }
}

/** What a page's tree gives its root and an island's root leaves to the module that reads it. */
export interface RootParts {
  island?: object
  router: RouterApi | RouterSource
  head: Head | null
  layout: ReturnType<typeof layoutOf>
  markdownPage?: RenderEntry["markdownPage"]
  error: ErrorSource
}

// A page keeps its app and each island keeps its own context across updates. Never retain a server render.
const roots = typeof window === "undefined" ? undefined : new WeakMap<object, RootValues>()

function rootValues(key: object, value: RootValues): RootValues {
  if (!roots) return value
  const previous = roots.get(key)
  if (
    previous &&
    previous.app === value.app &&
    previous.head === value.head &&
    previous.state === value.state &&
    previous.navigation === value.navigation &&
    previous.baseURL === value.baseURL
  )
    return previous
  roots.set(key, value)
  return value
}

/** The contexts of a root around `children`. */
export function rootElement(
  ctx: Source,
  { island, router, head, layout, markdownPage, error }: RootParts,
  children: ComponentChildren,
): VNode<any> {
  const route = routeValue(ctx)
  const page = createElement(LevelsContext.Provider, { value: levelsOf(ctx) }, children)
  const search = searchStoreOf(ctx.app, route.search, router)
  const state = ctx.app.state
  const app = ctx.app
  const submitted = { handlerState: ctx.payload?.handlerState }
  const navigation = navigationOf(ctx.navigator)
  const root = rootValues(island ?? app, { app, head, state, navigation, baseURL: ctx.baseURL ?? "/" })
  return createElement(
    RouteContext.Provider,
    { value: route },
    createElement(
      SearchContext.Provider,
      { value: search },
      createElement(
        RouterContext.Provider,
        { value: router },
        createElement(
          ErrorContext.Provider,
          { value: error },
          createElement(
            RootContext.Provider,
            { value: root },
            createElement(
              SubmittedContext.Provider,
              { value: submitted },
              createElement(
                HrefContext.Provider,
                { value: ctx.href },
                createElement(
                  LayoutContext.Provider,
                  { value: layout },
                  createElement(MarkdownPageContext.Provider, { value: markdownPage }, page),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  )
}
