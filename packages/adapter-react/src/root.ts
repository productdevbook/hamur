import { createElement, type Provider, type ReactElement, type ReactNode } from "react"
import { jsx, jsxs } from "react/jsx-runtime"
import type { Head } from "hamur/app"
import type {
  ClientContext,
  LevelSource,
  RenderContext,
  RenderEntry,
  RenderTree,
  RouteValue,
  RouterApi,
  RouterSource,
} from "hamur/adapter"
import type { layoutOf } from "hamur/adapter"
import { routeStateOf } from "hamur/adapter"
import {
  ErrorContext,
  HrefContext,
  LayoutContext,
  LevelsContext,
  MarkdownPageContext,
  RootContext,
  type RootValues,
  RouteContext,
  RouterContext,
  SearchCommit,
  SearchContext,
  SubmittedContext,
  searchStoreOf,
  type ErrorSource,
  type NavigationSource,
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
  initialError: ErrorSource["initial"]
}

/** The JSX runtime can take ownership of these fresh props. Keep user props on createElement. */
export function provide<T>(provider: Provider<T>, value: NoInfer<T>, children: ReactNode): ReactElement {
  return jsx(provider, { value, children })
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

/** The contexts of a root around `children`; a page and an island give the same tree, which `useId` counts on. */
export function rootElement(
  ctx: Source,
  { island, router, head, layout, markdownPage, initialError }: RootParts,
  children: ReactNode,
): ReactElement {
  const error: ErrorSource = { store: ctx.app.error, initial: initialError }
  const route = routeValue(ctx)
  const search = searchStoreOf(ctx.app, route.search, router)
  const page = provide(LevelsContext.Provider, levelsOf(ctx), children)
  const state = ctx.app.state
  const app = ctx.app
  const submitted = { handlerState: ctx.payload?.handlerState }
  const navigation = navigationOf(ctx.navigator)
  const root = rootValues(island ?? app, { app, head, state, navigation, baseURL: ctx.baseURL ?? "/" })
  return provide(
    RouteContext.Provider,
    route,
    jsxs(SearchContext.Provider, {
      value: search.store,
      children: [
        // Keep the sibling position React counts for useId. Effects only run in a browser.
        typeof window === "undefined" ? null : createElement(SearchCommit, { commit: search.commit }),
        provide(
          RouterContext.Provider,
          router,
          provide(
            ErrorContext.Provider,
            error,
            provide(
              RootContext.Provider,
              root,
              provide(
                SubmittedContext.Provider,
                submitted,
                provide(
                  HrefContext.Provider,
                  ctx.href,
                  provide(LayoutContext.Provider, layout, provide(MarkdownPageContext.Provider, markdownPage, page)),
                ),
              ),
            ),
          ),
        ),
      ],
    }),
  )
}
