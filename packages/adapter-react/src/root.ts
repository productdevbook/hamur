import { createElement, type ReactElement, type ReactNode } from "react"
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

/** The contexts of a root around `children`; a page and an island give the same tree, which `useId` counts on. */
export function rootElement(
  ctx: Source,
  { router, head, layout, markdownPage, initialError }: RootParts,
  children: ReactNode,
): ReactElement {
  const error: ErrorSource = { store: ctx.app.error, initial: initialError }
  const route = routeValue(ctx)
  const search = searchStoreOf(ctx.app, route.search, router)
  const page = createElement(LevelsContext.Provider, { value: levelsOf(ctx) }, children)
  return createElement(
    RouteContext.Provider,
    { value: route },
    createElement(
      SearchContext.Provider,
      { value: search.store },
      // Keep the sibling position React counts for useId. Effects only run in a browser.
      typeof window === "undefined" ? null : createElement(SearchCommit, { commit: search.commit }),
      createElement(
        RouterContext.Provider,
        { value: router },
        createElement(
          ErrorContext.Provider,
          { value: error },
          createElement(
            HeadContext.Provider,
            { value: head },
            createElement(
              StateContext.Provider,
              { value: ctx.app.state },
              createElement(
                AppContextContext.Provider,
                { value: ctx.app },
                createElement(
                  SubmittedContext.Provider,
                  { value: { handlerState: ctx.payload?.handlerState } },
                  createElement(
                    NavigationContext.Provider,
                    { value: navigationOf(ctx.navigator) },
                    createElement(
                      BaseURLContext.Provider,
                      { value: ctx.baseURL ?? "/" },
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
          ),
        ),
      ),
    ),
  )
}
