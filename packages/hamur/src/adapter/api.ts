import type { AppContext } from "../app/app.ts"
import type { FetchOptions } from "../shared/fetch.ts"
import type { Navigator } from "../app/navigator/index.ts"
import type { CheckedTarget, RouteLocation, HamurRoutes } from "../app/location.ts"
import type { NavigateOptions } from "../app/navigator/index.ts"
import type { PrefetchOptions, PrefetchResult } from "../app/prefetch.ts"
import type { LoaderData, HamurErrors, HamurLoaders, HamurSearch } from "../app/registry.ts"
import type { ReadContext } from "../app/read.ts"
import type { Serialized } from "../app/serialized.ts"
import type { ErrorPageProps } from "../app/error.ts"
import type { NavigationFailure } from "../app/router-api.ts"
import type { ResolvedRoute, RouteMatch } from "./types.ts"

export type { NavigateOptions, NavigationState } from "../app/navigator/index.ts"
export type {
  AfterEachHook,
  NavigationFailure,
  NavigationGuard,
  NavigationGuardResult,
  ResolvedLocation,
  RouteListEntry,
  RouterErrorHandler,
} from "../app/router-api.ts"

/** How the page on screen came to be: server rendered, an SPA shell mounted in the browser, or a file the build wrote. */
export type RenderMode = "ssr" | "spa" | "prerendered"

/** What `useRoute()` adds to the resolved route. */
export interface RouteState {
  /** The error page's status while one is shown, else the status a loader set with `data(…, { status })`, else 200; a status a component sets is not reflected. */
  status: number
  /** The `useError()` value while an error page is shown, else `undefined`. */
  error: ErrorPageProps | undefined
  renderMode: RenderMode
  /** The state stored with the history entry on screen (`navigate(to, { state })`, `pushState`); `{}` on the server. */
  state: Record<string, unknown>
  /** The history key of the entry on screen; `""` on the server. */
  key: string
  /** How the entry on screen was reached; `"initial"` for the document's first page and on the server. */
  navigationType: "initial" | "push" | "replace" | "pop"
  /** The app path in the address bar while the entry on screen is masked (`navigate(to, { mask })`); `undefined` otherwise and on the server. */
  mask: string | undefined
}

interface RouteFields extends RouteState {
  path: string
  fullPath: string
  query: ResolvedRoute["query"]
  hash: string
  meta: ResolvedRoute["meta"]
  matched: RouteMatch[]
  /** The group folders of the page on screen, without parentheses, outermost first. */
  groups: string[]
}

type RouteOf<N extends string, Name extends string = never> = N extends string
  ? RouteFields & {
      name: [Name] extends [never] ? N : Name
      params: N extends keyof HamurRoutes ? HamurRoutes[N] & ResolvedRoute["params"] : ResolvedRoute["params"]
      search: N extends keyof HamurSearch ? HamurSearch[N] : ResolvedRoute["search"]
    }
  : never

/** `name` is `string` until `hamur typegen` wrote `HamurRoutes`; then it is the union of route names and `params` follows the narrowed `name`. */
export type RouteValue = RouteOf<RouteName>

/** What `useRoute(name)` gives: `params` and `search` of route `N`; `name` stays any route name, since the page on screen may be a child of `N` or a copy of it. `never` is plain `useRoute()`. */
export type RouteFor<N extends string> = [N] extends [never] ? RouteValue : RouteOf<N, RouteName>

/** The names `useRoute(name)` takes: every route of `HamurRoutes` once typegen ran, else any string. */
export type RouteName = [keyof HamurRoutes] extends [never] ? string : keyof HamurRoutes & string

type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
type ToStatus<T> = T extends `${infer S extends number}` ? S : never
/** Every status an error page can show: `HamurError` keeps a status from 400 to 599 and makes any other 500. */
type ErrorStatus = ToStatus<`${4 | 5}${Digit}${Digit}`>
type ErrorFields = Omit<ErrorPageProps, "status" | "data" | "route">
type DeclaredStatus<E> = ToStatus<`${keyof E & (string | number)}`> & ErrorStatus
type PageError<N extends string, E, D extends number = DeclaredStatus<E>> =
  | (D extends unknown ? ErrorFields & { route: N; status: D; data?: Serialized<E[(D | `${D}`) & keyof E]> } : never)
  | (ErrorFields & { route: N; status: Exclude<ErrorStatus, D>; data?: unknown })

/**
 * What `useError()` gives: `ErrorPageProps` until a page exports `Errors`; then a union discriminated by `route` and
 * `status`, one member per status a page declares with its `data`, and one plain member for every other route and for no route.
 */
export type RouteError = [keyof HamurErrors] extends [never]
  ? ErrorPageProps
  : | { [N in keyof HamurErrors & string]: PageError<N, HamurErrors[N]> }[keyof HamurErrors & string]
    | (ErrorFields & { route?: Exclude<RouteName, keyof HamurErrors>; status: number; data?: unknown })

/** What `useData<T>()` returns: the loader's data when `T` is a route name of `HamurLoaders`, else `T`. */
export type RouteLoaderData<T> = T extends keyof HamurLoaders ? LoaderData<T> : T

/** Empty, except that once typegen ran a string that is no route name (`useData<"nope">()`) takes an argument that cannot be given. */
export type UseDataArgs<T> = [keyof HamurLoaders] extends [never]
  ? []
  : T extends keyof HamurLoaders
    ? []
    : T extends string
      ? [never]
      : []

/** The names `useRouteData` takes: every route of `HamurLoaders` once typegen ran, else any string. */
export type RouteDataName = [keyof HamurLoaders] extends [never] ? string : keyof HamurLoaders & string

/** What `useRouteData<N>` gives: the loader data of `N` or `undefined`; `unknown` before typegen. */
export type RouteDataOf<N extends string> = N extends keyof HamurLoaders ? LoaderData<N> | undefined : unknown

/** An entry of `route.matched` with the `params` its path names and the `data` of its loader and its reads; read `data` after checking `name`, as it is loosely typed. */
export interface MatchedRoute extends RouteMatch {
  params: ResolvedRoute["params"]
  data: any
}

/**
 * `revalidation` is `"loading"` while `refresh()` runs; it and
 * `currentRoute`, the route on screen, are read when accessed.
 */
export type RouterApi = Pick<
  Navigator,
  | "back"
  | "forward"
  | "go"
  | "refresh"
  | "resolve"
  | "beforeEach"
  | "afterEach"
  | "onError"
  | "isReady"
  | "getRoutes"
  | "hasRoute"
  | "canGoBack"
  | "pushState"
  | "replaceState"
> & {
  navigate: NavigateCall<NavigateOptions>
  push: NavigateCall<NavigateOptions>
  replace: NavigateCall<Omit<NavigateOptions, "replace">>
  prefetch<T extends string = string>(
    to: CheckedTarget<T> | RouteLocation,
    options?: PrefetchOptions,
  ): Promise<PrefetchResult>
  readonly revalidation: "idle" | "loading"
  readonly currentRoute: ResolvedRoute
}

/** `navigate`, `push` and `replace` of `useRouter()`: an external URL type-checks only with `{ external: true }`. */
type NavigateCall<O extends { external?: boolean }> = <T extends string = string, E extends boolean = false>(
  to: CheckedTarget<T, E> | RouteLocation | SearchUpdate,
  options?: Omit<O, "external"> & { external?: E },
) => Promise<NavigationFailure | undefined>

/** The page on screen with the search `query` makes from the validated one; `hash` replaces the hash when given. */
export interface SearchUpdate {
  query: (prev: RouteValue["search"]) => RouteValue["search"]
  hash?: string
}

export type GetCachedDataCause = "initial" | "refresh:hook" | "refresh:manual" | "watch"

/** A value other than `undefined` is used as the data and the handler does not run. */
export type GetCachedData<T = unknown> = (
  key: string,
  app: AppContext,
  ctx: { cause: GetCachedDataCause },
) => T | undefined

export type AsyncDataHandler<R> = (ctx: ReadContext) => R | Promise<R>

export interface FetchRequest extends Omit<FetchOptions, "query" | "body"> {
  query?: FetchOptions["query"] | (() => FetchOptions["query"])
  body?: unknown
}

export interface ErrorBoundaryFallbackProps {
  error: unknown
  reset: () => void
}

/** What `useSearch` gives besides the value: a navigation to the page on screen with another search, `replace` by default. */
export type SetSearch = (
  next: RouteValue["search"] | ((prev: RouteValue["search"]) => RouteValue["search"]),
  options?: { replace?: boolean },
) => Promise<NavigationFailure | undefined>
