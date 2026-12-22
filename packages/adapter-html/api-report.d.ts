// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/adapter-html
declare module "@hamur/adapter-html" {
  export { AfterNavigateHook } from "hamur/adapter"
  export function Announcer(): string
  type AnyFetchOptions = UseFetchOptions<any, any, any, any>
  export { AsyncDataHandler } from "hamur/adapter"
  export function Await<T>(promise: T, { fallback, then, error }: AwaitOptions<T>): string
  export interface AwaitOptions<T> {
    fallback?: string
    then: (value: Awaited<T>) => string
    error?: (error: Error) => string
  }
  export { BeforeNavigateHook } from "hamur/adapter"
  export { Blocker } from "hamur/adapter"
  export { BlockerArgs } from "hamur/adapter"
  export function ClientOnly(
    children: () => string,
    {
      fallback,
    }?: {
      fallback?: string
    },
  ): string
  export { DataOf } from "hamur/app"
  export function DefaultErrorPage({ error }: { error: ErrorPageProps }): string
  export function DevOnly(
    children: (() => string) | undefined,
    {
      fallback,
    }?: {
      fallback?: string
    },
  ): string
  export function ErrorBoundary({ children, fallback }: ErrorBoundaryProps): string
  export { ErrorBoundaryFallbackProps } from "hamur/adapter"
  export interface ErrorBoundaryProps {
    children: () => string | HtmlChildren
    fallback: (props: ErrorBoundaryFallbackProps) => string
  }
  type FetchCall<U extends string, M extends string, B extends string | undefined> = {
    method?: M | string
    baseURL?: B | string
  } & FetchInput<FetchCheckedInput<U, M, B>>
  type FetchInput<X> = X extends {
    key: infer K extends string
    input: infer I
  }
    ? FetchInputField<I, K, I | (() => I)>
    : unknown
  export { FetchRequest } from "hamur/adapter"
  export function Form<N extends string = string>(
    {
      action,
      method,
      encType,
      replace,
      reset,
      reloadDocument,
      refresh,
      instance,
      restore,
      scroll,
      keepFocus,
      viewTransition,
      ...rest
    }: FormProps<N>,
    body?: string,
  ): string
  interface FormBaseProps extends Record<string, unknown> {
    encType?: "application/x-www-form-urlencoded" | "multipart/form-data"
    replace?: boolean
    reset?: boolean
    reloadDocument?: boolean
    refresh?: boolean
    instance?: string | number
    restore?: boolean
    scroll?: boolean
    keepFocus?: boolean
    viewTransition?:
      | boolean
      | {
          types: readonly string[]
        }
  }
  export type FormProps<N extends string = string> = FormBaseProps &
    (
      | {
          action: ((...args: never[]) => unknown) & {
            readonly url: string
          }
          method?: "post"
        }
      | {
          action?:
            | string
            | (RouteLocation & {
                name: N
              })
          method?: "get"
        }
    )
  export { GetCachedData } from "hamur/adapter"
  export { GetCachedDataCause } from "hamur/adapter"
  export interface HtmlChildren {
    toString(): string
    valueOf(): string
    toJSON(): string
  }
  export interface HtmlIsland<P extends object = Record<string, unknown>> {
    render(props: P): string
    hydrate(el: Element, props: P): void | (() => void)
    update?(el: Element, props: P): void
  }
  export interface HtmlProps extends Record<string, unknown> {
    route: RouteValue
    children?: string | HtmlChildren
    error?: RenderTree["error"]
  }
  export interface IslandOptions {
    on?: IslandOn
    persist?: string
    persistProps?: boolean
    fallback?: string
  }
  type LibraryComponent = object
  export function Link<T extends string = string>(props: LinkProps<T>): string
  interface LinkBaseProps extends Record<string, unknown>, HamurLinkProps {
    replace?: boolean
    prefetch?: boolean
    prefetchOn?: PrefetchOn
    href?: never
    noPrefetch?: never
    query?: (prev: RouteValue["search"]) => RouteValue["search"]
    state?: Record<string, unknown>
    relative?: "route"
    mask?: string
    unmaskOnReload?: boolean
    viewTransition?:
      | boolean
      | {
          types: readonly string[]
        }
    activeClass?: string
    exactActiveClass?: string
    pendingClass?: string
    ariaCurrentValue?: "page" | "step" | "location" | "date" | "time" | "true"
    external?: boolean
    noRel?: boolean
    prefetchedClass?: string
    scroll?: boolean
    keepFocus?: boolean
    prefetchDelay?: number
    onBeforeNavigate?: (nav: Navigation) => void
    children?: string | ((link: LinkSlot) => string)
  }
  export { LinkDefaults } from "hamur/adapter"
  export type LinkProps<T extends string = string> = LinkBaseProps & {
    to: CheckedTarget<T> | RouteLocation
  }
  export { LinkSlot } from "hamur/adapter"
  export function LoadingIndicator(props?: LoadingIndicatorProps): string
  export type LoadingIndicatorProps = Omit<LoadingIndicatorCoreProps, "estimatedProgress">
  export { MatchedRoute } from "hamur/adapter"
  type Module<P> = {
    default: (props: P) => string
  }
  export function Navigate<T extends string = string>({ to, replace, state }: NavigateProps<T>): string
  export { NavigateHook } from "hamur/adapter"
  export { NavigateOptions } from "hamur/adapter"
  export interface NavigateProps<T extends string = string> {
    to: CheckedTarget<T, false> | RouteLocation
    replace?: boolean
    state?: NavigateOptions["state"]
  }
  export { NavigateToOptions } from "hamur/app"
  export { Navigation } from "hamur/adapter"
  export { NavigationState } from "hamur/adapter"
  export { NavigationType } from "hamur/adapter"
  export function Outlet({ context, name }?: { context?: unknown; name?: string }): string
  export { PickFrom } from "hamur/app"
  export { Read } from "hamur/app"
  export { ReadContext } from "hamur/app"
  export { ReadInput } from "hamur/app"
  export { ReadSource } from "hamur/app"
  export { Reads } from "hamur/app"
  export function RouteAnnouncer(props?: RouteAnnouncerProps): string
  export { RouteAnnouncerProps } from "hamur/adapter"
  export { RouteDataName } from "hamur/adapter"
  export { RouteDataOf } from "hamur/adapter"
  export { RouteValue } from "hamur/adapter"
  export { RouterApi } from "hamur/adapter"
  type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
  export interface ServerIslandOptions {
    fallback?: string
  }
  type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">
  export { SnapshotOptions } from "hamur/adapter"
  export function Time(props: TimeProps): string
  export type TimeProps = TimeInput & Record<string, unknown>
  type Unkeyed<O, X> = X extends {
    key: infer K extends string
  }
    ? Omit<O, K>
    : O
  export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
    AsyncDataOptions<T, R, D>,
    "pick"
  > {
    watch?: false
    getCachedData?: GetCachedData<NoInfer<T>>
    pick?: readonly K[]
  }
  export interface UseAsyncDataResult<T, D = undefined> {
    readonly data: T | D
    readonly error: HamurError | undefined
    readonly status: AsyncDataStatus
    readonly pending: boolean
    refresh(): Promise<void>
    execute(): Promise<void>
    clear(): void
    subscribe(listener: () => void): () => void
  }
  export { UseBlockerOptions } from "hamur/adapter"
  interface UseFetchLoose {
    <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
      url: U | (() => U),
      options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & {
        method?: M
      },
    ): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
    <T = unknown, R = T, K extends keyof T & string = never, D = T>(
      url: string | (() => string),
      options: UseFetchOptions<T, R, K, D> & {
        default: () => D
      },
    ): UseAsyncDataResult<PickFrom<T, K>, D>
    <T = unknown, R = T, K extends keyof T & string = never>(
      url: string | (() => string),
      options?: UseFetchOptions<T, R, K, undefined>,
    ): UseAsyncDataResult<PickFrom<T, K>>
  }
  export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
    extends FetchRequest, UseAsyncDataOptions<T, R, K, D> {
    key?: string
  }
  export { UseLinkOptions } from "hamur/adapter"
  export { addRouteMiddleware } from "hamur/app"
  export function callOnce(
    key: string,
    fn: () => unknown | Promise<unknown>,
    options?: {
      mode?: "render" | "navigation"
    },
  ): Promise<void>
  export { clearError } from "hamur/app"
  export function clearState(
    keys?: Parameters<typeof clearStateOf>[1],
    options?: {
      reset?: boolean
    },
  ): void
  export function createUseAsyncData(
    defaults:
      | UseAsyncDataOptions<any, any, any, any>
      | ((options: UseAsyncDataOptions<any, any, any, any>) => UseAsyncDataOptions<any, any, any, any>),
  ): typeof useAsyncData
  export function createUseFetch(
    defaults: AnyFetchOptions | ((options: AnyFetchOptions) => AnyFetchOptions),
    {
      $fetch: client,
    }?: {
      $fetch?: $Fetch
    },
  ): UseFetchLoose
  export function defineIsland<P extends object>(island: HtmlIsland<P>): HtmlIsland<P>
  export function defineLazyHydrationComponent<P extends object>(
    on: HydrateOn,
    loader: () => Promise<Module<P>>,
    options?: Omit<HydrateOnOptions, "signal">,
  ): (
    props: P & {
      onHydrated?: () => void
    },
  ) => string
  export function defineLink(defaults: LinkDefaults): typeof Link
  export { disableScrollHandling } from "hamur/app"
  export { forbidden } from "hamur/app"
  export function island<P extends object>(component: HtmlIsland<P>, props?: P, options?: IslandOptions): string
  export function island(component: LibraryComponent, props?: Record<string, unknown>, options?: IslandOptions): string
  export { navigateTo } from "hamur/app"
  export { notFound } from "hamur/app"
  export const onAfterNavigate: (fn: AfterNavigateHook) => () => void
  export function onAppReady(fn: () => void | Promise<unknown>): void
  export const onBeforeNavigate: (fn: BeforeNavigateHook) => () => void
  export const onBeforeRouteLeave: (fn: NavigationGuard) => () => void
  export const onBeforeRouteUpdate: (fn: NavigationGuard) => () => void
  export const onNavigate: (fn: NavigateHook) => () => void
  export function onPrehydrate(fn: (el: Element) => void): string
  export { param } from "hamur/app"
  export { permanentRedirect } from "hamur/app"
  export { read } from "hamur/app"
  export { refreshCookie } from "hamur/app"
  export function rerunOnHydrate(): void
  export { searchParam } from "hamur/app"
  export function serverIsland(name: string, props?: Record<string, unknown>, options?: ServerIslandOptions): string
  export { setPageLayout } from "hamur/app"
  export function setResponseStatus(status: number, statusText?: string): void
  export { showError } from "hamur/app"
  export function transitionName(name: string): string
  export { unauthorized } from "hamur/app"
  export function useAction<I, O>(
    fn: Handler<I, O>,
    options?: ActionOptions<O> & {
      instance?: string | number
    },
  ): {
    run: ActionRunner<I, O>["run"]
    readonly state: ActionValue<O> | undefined
    readonly pending: boolean
    readonly error: HamurError | undefined
    readonly failure: FailureOf<O> | undefined
    reset(): void
    subscribe(listener: () => void): () => void
  }
  export function useAnnouncer({
    politeness,
  }?: {
    politeness?: AnnouncerPoliteness
  }): Pick<AnnouncerState, "message" | "politeness"> & AnnouncerActions
  export function useApp(): AppContext
  export function useAppUpdate(): AppUpdateState &
    AppUpdateActions & {
      subscribe(listener: () => void): () => void
    }
  export function useAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
    fn: Handler<I, R>,
    input: NoInfer<I> | (() => NoInfer<I>) | undefined,
    options: UseAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
    fn: Handler<I, R>,
    input?: NoInfer<I> | (() => NoInfer<I>),
    options?: UseAsyncDataOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
    keyOrGetter: string | (() => string),
    handler: AsyncDataHandler<R>,
    options: UseAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  export function useAsyncData<R, T = R, K extends keyof T & string = never>(
    keyOrGetter: string | (() => string),
    handler: AsyncDataHandler<R>,
    options?: UseAsyncDataOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useAsyncDataEntry<T = unknown>(
    key: string,
  ): {
    data: T | undefined
  }
  export function useAsyncDataEntry<I, O>(
    fn: Handler<I, O>,
    input?: I,
  ): {
    data: O | undefined
  }
  export function useBlocker(options: ShouldBlock | UseBlockerOptions): Blocker & {
    subscribe(listener: () => void): () => void
    remove(): void
  }
  export function useCookie<T = string>(
    name: string,
    options: Omit<UseCookieOptions<T>, "app"> & {
      default: () => T
    },
  ): {
    value: T
  }
  export function useCookie<T = string>(
    name: string,
    options?: Omit<UseCookieOptions<T>, "app">,
  ): {
    value: T | undefined
  }
  export function useData<R extends Reads>(reads: R): DataOf<R>
  export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): RouteLoaderData<T>
  export function useError(): RouteError | undefined
  export function useFetch<
    U extends string,
    M extends string = "GET",
    K extends keyof FetchData<U, M> & string = never,
    D = undefined,
    B extends string | undefined = undefined,
  >(
    url: U | (() => U),
    options?: Unkeyed<UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D>, FetchCheckedInput<U, M, B>> &
      FetchCall<U, M, B>,
  ): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
  export function useFetch<
    T = unknown,
    R = T,
    K extends keyof T & string = never,
    D = T,
    U extends string = string,
    M extends string = "GET",
    B extends string | undefined = undefined,
  >(
    urlOrGetter: U | (() => U),
    options: Unkeyed<UseFetchOptions<T, R, K, D>, FetchCheckedInput<U, M, B>> & {
      default: () => D
    } & FetchCall<U, M, B>,
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  export function useFetch<
    T = unknown,
    R = T,
    K extends keyof T & string = never,
    U extends string = string,
    M extends string = "GET",
    B extends string | undefined = undefined,
  >(
    urlOrGetter: U | (() => U),
    options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O>
  export function useHead(input: HeadInput): void
  export function useHeadSafe(input: HeadSafeInput): void
  export function useHydrated(): () => boolean
  export function useId(): string
  export function useLayout(): {
    name: string | false
    props: Record<string, unknown>
  }
  export function useLayoutSegment(slot?: string): string | null
  export function useLayoutSegments(slot?: string): string[]
  export const useLazyAsyncData: typeof useAsyncData
  export const useLazyFetch: typeof useFetch
  export function useLink<T extends string = string>(
    to: CheckedTarget<T> | RouteLocation,
    options?: UseLinkOptions,
  ): LinkSlot
  export function useLoadingIndicator(
    options?: LoadingIndicatorOptions,
  ): LoadingIndicatorState & LoadingIndicatorActions
  export function useMarkdownPage(): RenderEntry["markdownPage"]
  export function useMatches(): MatchedRoute[]
  export function useNavigation(): NavigationState
  export function useOnline(): {
    readonly value: boolean
  }
  export function useOutletContext<T = unknown>(): T
  export function usePoll(
    ms: number,
    options?: {
      keys?: string[]
    },
  ): () => void
  export const usePreventNavigate: (fn: NavigationBlocker) => () => void
  export function usePreviewMode(): PreviewMode
  export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void
  export function useRequestEvent(): HamurEvent | undefined
  export function useRequestFetch(): $Fetch
  export function useRequestHeader(name: string): string | undefined
  export function useRequestHeaders(names?: readonly string[]): Record<string, string>
  export function useRequestURL(): URL
  export function useResolvedPath(
    to: string,
    {
      relative,
    }?: {
      relative?: "route"
    },
  ): string
  export function useResponseHeader(name: string): {
    value: string | undefined
  }
  export function useRoute<N extends RouteName>(name: N): RouteFor<N>
  export function useRoute<N extends RouteName = never>(): RouteFor<N>
  export function useRoute(): RouteValue
  export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions
  export function useRouteData<N extends RouteDataName>(name: N): RouteDataOf<N>
  export function useRouter(): RouterApi
  export function useRuntimeConfig(): ClientRuntimeConfig
  export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void
  export function useSearch(): {
    readonly value: RouteValue["search"]
    set: SetSearch
  }
  export function useSearch<S>(select: (search: RouteValue["search"]) => S): {
    readonly value: S
    set: SetSearch
  }
  export function useSeoMeta(input: SeoMetaInput): void
  export function useServerHead(input: ServerHeadInput): void
  export function useServerSeoMeta(input: ServerSeoMetaInput): void
  export function useSiteConfig(): SiteConfig
  export const useSnapshot: <T>(key: string, options: SnapshotOptions<T>) => () => void
  export function useState<T>(key: StateKey<T>): {
    value: T
  }
  export function useState<T = unknown>(
    key: string,
    init?: T | (() => T),
  ): {
    value: T
  }
  export function useSyncedState<T>(
    key: string,
    initial: T,
    options?: SyncedStateOptions,
  ): {
    get(): T
    set(value: T): void
    subscribe(callback: (value: T) => void): () => void
  }
}

// @hamur/adapter-html/adapter
declare module "@hamur/adapter-html/adapter" {
  const _default: import("hamur/adapter").Adapter
  export { _default as default }
}

// @hamur/adapter-html/diagnostics
declare module "@hamur/adapter-html/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E4501: {
      readonly title: "An html function of Hamur is called outside a Hamur app"
      readonly message: "{name} must be used inside a Hamur app"
      readonly cause: "A function of `@hamur/adapter-html` (`useRoute`, `useData`, `useState`, …), a `.server` component or a `Link` to a named route runs outside the render of the app's pages, such as at a module's top level, in an event handler or in a component rendered alone, so the app's context is not there."
      readonly fix: "Call it while a page, layout or component of the app renders; in a test, render the component with `renderComponent` of `hamur/test`."
    }
    readonly HAMUR_E4502: {
      readonly title: "An html component does not return a string"
      readonly message: "{name} must return a string"
      readonly cause: "A page, layout or component of an html app returned something other than a string, and the html adapter writes only strings."
      readonly fix: "Return the component's markup as a string."
    }
    readonly HAMUR_E4503: {
      readonly title: "The html adapter is asked to render a value that is not a component"
      readonly message: "renderComponent of the html adapter takes a function returning a string, or an object with a render function"
      readonly cause: "A component rendered alone, such as a mail template or a component of `renderComponent` in a test, is neither a function nor an object with a `render` function."
      readonly fix: "Default-export a function that returns the markup as a string, or an object whose `render` is one."
    }
  }
}

// @hamur/adapter-html/markdown
declare module "@hamur/adapter-html/markdown" {
  type Components = NonNullable<MarkdownTreeProps["components"]>
  export function MarkdownRenderer({ value, components: given, raw }: MarkdownRendererProps): string
  export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
    components?: Components | false
  }
  interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, (props: Record<string, any>) => string>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-html/markdown-tree
declare module "@hamur/adapter-html/markdown-tree" {
  export function MarkdownTree({ value, components: given, raw }: MarkdownTreeProps): string
  export interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, (props: Record<string, any>) => string>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-html/runtime/server
declare module "@hamur/adapter-html/runtime/server" {
  export function render(ctx: RenderContext): Promise<RenderResult>
  export function renderComponent(
    component: unknown,
    props: Record<string, unknown>,
    ctx?: ComponentRenderContext,
  ): Promise<{
    html: string
  }>
  export function serverComponent(
    name: string,
    component: (props: Record<string, unknown>) => string,
  ): (props?: Record<string, unknown>) => string
}

// @hamur/adapter-html/runtime/client
declare module "@hamur/adapter-html/runtime/client" {
  export function hydrate(ctx: ClientContext): Promise<void>
  export function mount(ctx: ClientContext): Promise<void>
  export function transitionTargets(ctx: ClientContext): {
    page: Element[]
    layout: Element[]
  }
  export function update(ctx: ClientContext): void
}

// @hamur/adapter-html/runtime/component/client
declare module "@hamur/adapter-html/runtime/component/client" {
  export function serverComponent(name: string): (props?: Record<string, unknown>) => string
}

// @hamur/adapter-html/runtime/component/server
declare module "@hamur/adapter-html/runtime/component/server" {
  export function serverComponent(
    name: string,
    component: (props: Record<string, unknown>) => string,
  ): (props?: Record<string, unknown>) => string
}

// @hamur/adapter-html/runtime/island
declare module "@hamur/adapter-html/runtime/island" {
  export function hydrateIsland(
    el: Element,
    component: unknown,
    props: Record<string, unknown>,
    _ctx: IslandContext,
  ): void
  export function mountIsland(
    el: Element,
    component: unknown,
    props: Record<string, unknown>,
    _ctx: IslandContext,
  ): void
  export function unmountIsland(el: Element): void
  export function updateIsland(el: Element, props: Record<string, unknown>): void
}

// @hamur/adapter-html/error-page
declare module "@hamur/adapter-html/error-page" {
  export default function DefaultErrorPage({ error }: { error: ErrorPageProps }): string
}
