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
  AppContextContext,
  BaseURLContext,
  ErrorContext,
  HeadContext,
  HrefContext,
  LayoutContext,
  LevelsContext,
  MarkdownPageContext,
  NavigationContext,
  RouteContext,
  RouterContext,
  SearchCommit,
  SearchContext,
  StateContext,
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

/** The contexts of a root around `children`; a page and an island give the same tree, which `useId` counts on. */
export function rootElement(
  ctx: Source,
  { router, head, layout, markdownPage, initialError }: RootParts,
  children: ReactNode,
): ReactElement {
  const error: ErrorSource = { store: ctx.app.error, initial: initialError }
  const route = routeValue(ctx)
  const search = searchStoreOf(ctx.app, route.search, router)
  const page = provide(LevelsContext.Provider, levelsOf(ctx), children)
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
              HeadContext.Provider,
              head,
              provide(
                StateContext.Provider,
                ctx.app.state,
                provide(
                  AppContextContext.Provider,
                  ctx.app,
                  provide(
                    SubmittedContext.Provider,
                    { handlerState: ctx.payload?.handlerState },
                    provide(
                      NavigationContext.Provider,
                      navigationOf(ctx.navigator),
                      provide(
                        BaseURLContext.Provider,
                        ctx.baseURL ?? "/",
                        provide(
                          HrefContext.Provider,
                          ctx.href,
                          provide(
                            LayoutContext.Provider,
                            layout,
                            provide(MarkdownPageContext.Provider, markdownPage, page),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    }),
  )
}
