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
  RouteContext,
  RouterContext,
  SearchContext,
  searchStoreOf,
  BaseURLContext,
  HrefContext,
  LevelsContext,
  ErrorContext,
  HeadContext,
  StateContext,
  LayoutContext,
  MarkdownPageContext,
  SubmittedContext,
  AppContextContext,
  NavigationContext,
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
  error: ErrorSource
}

/** The contexts of a root around `children`. */
export function rootElement(
  ctx: Source,
  { router, head, layout, markdownPage, error }: RootParts,
  children: ComponentChildren,
): VNode<any> {
  const route = routeValue(ctx)
  const page = createElement(LevelsContext.Provider, { value: levelsOf(ctx) }, children)
  return createElement(
    RouteContext.Provider,
    { value: route },
    createElement(
      SearchContext.Provider,
      { value: searchStoreOf(ctx.app, route.search, router) },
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
