// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/adapter-solid
declare module "@hamur/adapter-solid" {
  export { AfterNavigateHook } from "hamur/adapter"
  export function Announcer(): JSX.Element
  type AnyFetchOptions = UseFetchOptions<any, any, any, any>
  export { AsyncDataHandler } from "hamur/adapter"
  export function Await<T>(props: AwaitProps<T>): JSX.Element
  export interface AwaitProps<T> {
    resolve: T
    fallback?: JSX.Element
    error?: (error: Error) => JSX.Element
    children: (value: Awaited<T>) => JSX.Element
  }
  export { BeforeNavigateHook } from "hamur/adapter"
  export { Blocker } from "hamur/adapter"
  export { BlockerArgs } from "hamur/adapter"
  export function BodyAttrs(props: HeadAttrsProps): JSX.Element
  export function ClientFallback(props: ClientFallbackProps): JSX.Element
  export interface ClientFallbackProps {
    fallback?: JSX.Element
    keepFallback?: boolean
    onSsrError?: (error: unknown) => unknown
    children?: JSX.Element
  }
  export function ClientOnly(props: { children?: JSX.Element; fallback?: JSX.Element }): JSX.Element
  export { DataOf } from "hamur/app"
  export function DefaultErrorPage(props: { error: ErrorPageProps }): JSX.Element
  export function DevOnly(props: { children?: JSX.Element; fallback?: JSX.Element }): JSX.Element
  export function ErrorBoundary(props: {
    fallback: (props: ErrorBoundaryFallbackProps) => JSX.Element
    children?: JSX.Element
  }): JSX.Element
  export { ErrorBoundaryFallbackProps } from "hamur/adapter"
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
  export function Form<N extends string = string>(props: FormProps<N>): JSX.Element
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
    onSubmit?: (args: FormSubmitArgs) => void
    children?: JSX.Element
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
  type HeadAttrsProps = Record<string, string> & {
    children?: never
  }
  export function HeadLink(props: HeadProps<"link">): JSX.Element
  export function HeadMeta(props: HeadProps<"meta">): JSX.Element
  type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number] & {
    children?: never
  }
  export function HeadScript(props: HeadProps<"script">): JSX.Element
  export function HeadStyle(props: HeadProps<"style">): JSX.Element
  export function HeadTitle(props: { title: string; template?: string; children?: never }): JSX.Element
  export function HtmlAttrs(props: HeadAttrsProps): JSX.Element
  export function HttpHeader(props: { name: string; value: string }): JSX.Element
  export function HttpStatusCode(props: { code: number; text?: string }): JSX.Element
  export function Island<P extends Record<string, any>>(props: IslandProps<P>): JSX.Element
  export interface IslandProps<P extends Record<string, any>> {
    component: Component<P> | IslandComponent
    props?: P | Record<string, unknown>
    on?: IslandOn
    persist?: string
    persistProps?: boolean
    fallback?: JSX.Element
    children?: JSX.Element
  }
  export function Link<T extends string = string>(props: LinkProps<T>): JSX.Element
  interface LinkBaseProps extends Record<string, unknown>, LinkOwnProps {}
  export { LinkDefaults } from "hamur/adapter"
  interface LinkOwnProps extends HamurLinkProps {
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
    children?: JSX.Element | ((link: LinkSlot) => JSX.Element)
  }
  export type LinkProps<T extends string = string> = LinkBaseProps &
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkOwnProps | "href" | "children"> & {
      to: CheckedTarget<T> | RouteLocation
    }
  export { LinkSlot } from "hamur/adapter"
  export function LoadingIndicator(props: LoadingIndicatorProps): JSX.Element
  export { LoadingIndicatorProps } from "hamur/adapter"
  export { MatchedRoute } from "hamur/adapter"
  type Module<P extends Props> = {
    default: Component<P>
  }
  export function Navigate<T extends string = string>(props: NavigateProps<T>): JSX.Element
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
  export const Outlet: (props?: { context?: unknown; name?: string }) => JSX.Element
  export { PickFrom } from "hamur/app"
  type Props = Record<string, any>
  export { Read } from "hamur/app"
  export { ReadContext } from "hamur/app"
  export { ReadInput } from "hamur/app"
  export { ReadSource } from "hamur/app"
  export { Reads } from "hamur/app"
  export function RouteAnnouncer(props: {
    politeness?: RouteAnnouncerPoliteness
    class?: string
    style?: string | JSX.CSSProperties
  }): JSX.Element
  export { RouteDataName } from "hamur/adapter"
  export { RouteDataOf } from "hamur/adapter"
  export { RouteValue } from "hamur/adapter"
  export { RouterApi } from "hamur/adapter"
  type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
  export function ServerIsland<P extends Record<string, unknown> = Record<string, unknown>>(
    props: ServerIslandProps<P>,
  ): JSX.Element
  export interface ServerIslandProps<P extends Record<string, unknown> = Record<string, unknown>> {
    name: string
    props?: P
    fallback?: JSX.Element
  }
  type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">
  export { SnapshotOptions } from "hamur/adapter"
  export function Time(props: TimeProps): JSX.Element
  export type TimeProps = TimeInput & Omit<JSX.HTMLAttributes<HTMLTimeElement>, keyof TimeInput>
  type Unkeyed<O, X> = X extends {
    key: infer K extends string
  }
    ? Omit<O, K>
    : O
  export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
    AsyncDataOptions<T, R, D>,
    "pick"
  > {
    watch?: ReadonlyArray<() => unknown> | false
    getCachedData?: GetCachedData<NoInfer<T>>
    pick?: readonly K[]
  }
  export interface UseAsyncDataResult<T, D = undefined> {
    data: Accessor<T | D>
    error: Accessor<HamurError | undefined>
    status: Accessor<AsyncDataStatus>
    pending: Accessor<boolean>
    refresh(): Promise<void>
    execute(): Promise<void>
    clear(): void
  }
  export { UseBlockerOptions } from "hamur/adapter"
  interface UseFetchLoose {
    <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
      url: U | Accessor<U>,
      options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & {
        method?: M
      },
    ): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
    <T = unknown, R = T, K extends keyof T & string = never, D = T>(
      url: string | Accessor<string>,
      options: UseFetchOptions<T, R, K, D> & {
        default: () => D
      },
    ): UseAsyncDataResult<PickFrom<T, K>, D>
    <T = unknown, R = T, K extends keyof T & string = never>(
      url: string | Accessor<string>,
      options?: UseFetchOptions<T, R, K, undefined>,
    ): UseAsyncDataResult<PickFrom<T, K>>
  }
  export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
    extends FetchRequest, UseAsyncDataOptions<T, R, K, D> {
    key?: string
  }
  interface UseFormInstance<I, O> {
    readonly fields: FieldsOf<I>
    pending: Accessor<boolean>
    result: Accessor<O | undefined>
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
  export function defineLazyHydrationComponent<P extends Props>(
    on: HydrateOn,
    loader: () => Promise<Module<P>>,
    options?: Omit<HydrateOnOptions, "signal">,
  ): Component<
    P & {
      onHydrated?: () => void
    }
  >
  export function defineLink(defaults: LinkDefaults): typeof Link
  export { disableScrollHandling } from "hamur/app"
  export { forbidden } from "hamur/app"
  export { navigateTo } from "hamur/app"
  export { notFound } from "hamur/app"
  export const onAfterNavigate: (fn: AfterNavigateHook) => void
  export function onAppReady(fn: () => void | Promise<unknown>): void
  export const onBeforeNavigate: (fn: BeforeNavigateHook) => void
  export const onBeforeRouteLeave: (fn: NavigationGuard) => void
  export const onBeforeRouteUpdate: (fn: NavigationGuard) => void
  export const onNavigate: (fn: NavigateHook) => void
  export function onPageActivated(fn: () => void): void
  export function onPageDeactivated(fn: () => void): void
  export function onPrehydrate(fn: (el: Element) => void): string | undefined
  export { param } from "hamur/app"
  export { permanentRedirect } from "hamur/app"
  export { read } from "hamur/app"
  export { refreshCookie } from "hamur/app"
  export { searchParam } from "hamur/app"
  export { setPageLayout } from "hamur/app"
  export function setResponseStatus(status: number, statusText?: string): void
  export { showError } from "hamur/app"
  export function transitionName(name: string): {
    style: {
      "view-transition-name": string
    }
  }
  export { unauthorized } from "hamur/app"
  export function useAction<I, O>(
    fn: Handler<I, O>,
    options?: ActionOptions<O> & {
      instance?: string | number
    },
  ): {
    run: ActionRunner<I, O>["run"]
    state: Accessor<ActionValue<O> | undefined>
    pending: Accessor<boolean>
    error: Accessor<HamurError | undefined>
    failure: Accessor<FailureOf<O> | undefined>
    reset(): void
  }
  export function useAnnouncer({ politeness }?: { politeness?: AnnouncerPoliteness }): {
    message: Accessor<string>
    politeness: Accessor<AnnouncerPoliteness>
  } & AnnouncerActions
  export function useApp(): AppContext
  export function useAppUpdate(): {
    [K in keyof AppUpdateState]: Accessor<AppUpdateState[K]>
  } & AppUpdateActions
  export function useAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
    fn: Handler<I, R>,
    input: NoInfer<I> | Accessor<NoInfer<I>> | undefined,
    options: UseAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
    fn: Handler<I, R>,
    input?: NoInfer<I> | Accessor<NoInfer<I>>,
    options?: UseAsyncDataOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
    key: string | Accessor<string>,
    handler: AsyncDataHandler<R>,
    options: UseAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  export function useAsyncData<R, T = R, K extends keyof T & string = never>(
    key: string | Accessor<string>,
    handler: AsyncDataHandler<R>,
    options?: UseAsyncDataOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useAsyncDataEntry<T = unknown>(
    key: string,
  ): {
    data: Accessor<T | undefined>
    setData(data: T): void
  }
  export function useAsyncDataEntry<I, O>(
    fn: Handler<I, O>,
    input?: I,
  ): {
    data: Accessor<O | undefined>
    setData(data: O): void
  }
  export function useBlocker(options: ShouldBlock | UseBlockerOptions): Accessor<Blocker>
  export function useCookie<T = string>(
    name: string,
    options: Omit<UseCookieOptions<T>, "app"> & {
      default: () => T
    },
  ): [Accessor<T>, (next: T | undefined) => void]
  export function useCookie<T = string>(
    name: string,
    options?: Omit<UseCookieOptions<T>, "app">,
  ): [Accessor<T | undefined>, (next: T | undefined) => void]
  export function useData<R extends Reads>(reads: R): Accessor<DataOf<R>>
  export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): Accessor<RouteLoaderData<T>>
  export function useDeferred<T>(promise: T): Accessor<Awaited<T> | undefined>
  export function useError(): Accessor<RouteError | undefined>
  export function useFetch<
    U extends string,
    M extends string = "GET",
    K extends keyof FetchData<U, M> & string = never,
    D = undefined,
    B extends string | undefined = undefined,
  >(
    url: U | Accessor<U>,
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
    url: U | Accessor<U>,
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
    url: U | Accessor<U>,
    options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useForm<I, O>(
    fn: Handler<I, O>,
  ): UseFormInstance<I, O> & {
    for(key: string | number): UseFormInstance<I, O>
  }
  export function useFormStatus(): {
    pending: Accessor<boolean>
    data: Accessor<FormData | null>
    action: Accessor<string | null>
  }
  export function useHead(input: HeadInput | (() => HeadInput)): void
  export function useHeadSafe(input: HeadSafeInput | (() => HeadSafeInput)): void
  export function useHydrated(): Accessor<boolean>
  export function useId(): string
  export function useLayout(): Accessor<{
    name: string | false
    props: Record<string, unknown>
  }>
  export function useLayoutSegment(slot?: string): Accessor<string | null>
  export function useLayoutSegments(slot?: string): Accessor<string[]>
  export const useLazyAsyncData: typeof useAsyncData
  export const useLazyFetch: typeof useFetch
  export function useLink<T extends string = string>(
    to: CheckedTarget<T> | RouteLocation | Accessor<CheckedTarget<T> | RouteLocation>,
    options?: UseLinkOptions | Accessor<UseLinkOptions>,
  ): Accessor<LinkSlot>
  export function useLinkStatus(): {
    pending: Accessor<boolean>
  }
  export function useLoadingIndicator(options?: LoadingIndicatorOptions): {
    progress: Accessor<number>
    isLoading: Accessor<boolean>
    error: Accessor<boolean>
  } & LoadingIndicatorActions
  export function useMarkdownPage(): Accessor<RenderEntry["markdownPage"]>
  export function useMatches(): Accessor<MatchedRoute[]>
  export function useNavigation(): Accessor<NavigationState>
  export function useOnline(): Accessor<boolean>
  export function useOptimistic<T, A = PendingRun>(
    value: T | Accessor<T>,
    reduce: (current: T, pending: A[]) => T,
  ): Accessor<T>
  export function useOutletContext<T = unknown>(): Accessor<T>
  export function usePoll(
    ms: number,
    options?: {
      keys?: string[]
    },
  ): void
  export const usePreventNavigate: (fn: NavigationBlocker) => void
  export function usePreviewMode(): PreviewMode
  export function useReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void
  export function useRequestEvent(): HamurEvent | undefined
  export function useRequestFetch(): $Fetch
  export function useRequestHeader(name: string): string | undefined
  export function useRequestHeaders(names?: readonly string[]): Record<string, string>
  export function useRequestURL(): URL
  export function useResolvedPath(
    to: string | Accessor<string>,
    {
      relative,
    }?: {
      relative?: "route"
    },
  ): Accessor<string>
  export function useResponseHeader(name: string): [Accessor<string | undefined>, (value: string | undefined) => void]
  export function useRoute<N extends RouteName>(name: N): Accessor<RouteFor<N>>
  export function useRoute<N extends RouteName = never>(): Accessor<RouteFor<N>>
  export function useRoute(): Accessor<RouteValue>
  export function useRouteAnnouncer(): {
    message: Accessor<string>
    politeness: Accessor<RouteAnnouncerPoliteness>
  } & RouteAnnouncerActions
  export function useRouteData<N extends RouteDataName>(name: N): Accessor<RouteDataOf<N>>
  export function useRouter(): RouterApi
  export function useRuntimeConfig(): ClientRuntimeConfig
  export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void
  export function useSearch(): {
    value: Accessor<RouteValue["search"]>
    set: SetSearch
  }
  export function useSearch<S>(select: (search: RouteValue["search"]) => S): {
    value: Accessor<S>
    set: SetSearch
  }
  export function useSeoMeta(input: SeoMetaInput | (() => SeoMetaInput)): void
  export function useServerHead(input: ServerHeadInput | (() => ServerHeadInput)): void
  export function useServerSeoMeta(input: ServerSeoMetaInput | (() => ServerSeoMetaInput)): void
  export function useSiteConfig(): SiteConfig
  export const useSnapshot: <T>(key: string, options: SnapshotOptions<T>) => void
  export function useState<T>(key: StateKey<T>): [Accessor<T>, (next: T | ((prev: T) => T)) => T]
  export function useState<T = unknown>(
    key: string,
    init?: T | (() => T),
  ): [Accessor<T>, (next: T | ((prev: T) => T)) => T]
  export function useSyncedState<T>(key: string, initial: T, options?: SyncedStateOptions): [Accessor<T>, Setter<T>]
}

// @hamur/adapter-solid/adapter
declare module "@hamur/adapter-solid/adapter" {
  export function assertSolid2(rootDir: string): void
  const _default: import("hamur/adapter").Adapter
  export { _default as default }
}

// @hamur/adapter-solid/diagnostics
declare module "@hamur/adapter-solid/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E4301: {
      readonly title: "The installed Solid is not Solid 2"
      readonly message: "@hamur/adapter-solid supports Solid 2 only: solid-js {version} is installed in {rootDir}. Install it with: bun add solid-js@latest @solidjs/web@latest @solidjs/babel-plugin@latest"
      readonly cause: "The app has a `solid-js` of another major than 2, and the adapter compiles only Solid 2."
      readonly fix: "Run the `bun add` command of the message."
    }
    readonly HAMUR_E4302: {
      readonly title: "A Solid hook or component of Hamur is used outside a Hamur app"
      readonly message: "{name} must be used inside a Hamur app"
      readonly cause: "A hook (`useRoute`, `useData`, `useHead`, …) or the `Outlet` of `@hamur/adapter-solid`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Solid tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there."
      readonly fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`."
    }
    readonly HAMUR_E4303: {
      readonly title: "A Solid Link to a named route is rendered in an island"
      readonly message: 'Link to the route "{name}" cannot render in an island; give it a path'
      readonly cause: "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path."
      readonly fix: 'Give the `Link` a path, such as `to="/posts/1"`.'
    }
    readonly HAMUR_E4304: {
      readonly title: "A Solid Portal's children wait for data on the server"
      readonly message: "A Portal's children render synchronously on the server: put what they wait for in a Loading boundary inside the Portal's own component"
      readonly cause: "On the server a `Portal` writes its children at once, and something inside them waits for data, so the markup it would write is not complete."
      readonly fix: "Wrap what they wait for in a `Loading` boundary inside the component the `Portal` renders."
    }
  }
}

// @hamur/adapter-solid/markdown
declare module "@hamur/adapter-solid/markdown" {
  export function MarkdownRenderer(props: MarkdownRendererProps): JSX.Element
  export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
    components?: Record<string, Component<any>> | false
  }
  interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, Component<any>>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-solid/markdown-tree
declare module "@hamur/adapter-solid/markdown-tree" {
  export function MarkdownTree(props: MarkdownTreeProps): JSX.Element
  export interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, Component<any>>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-solid/runtime/server
declare module "@hamur/adapter-solid/runtime/server" {
  interface AppState {
    route: RouteValue
    router: RouterApi
    baseURL: string
    href: RenderContext["href"]
    components: RenderTree["components"]
    data: Record<string, unknown>
    reads: Record<string, unknown> | undefined
    handlerState?: unknown
    tree: RenderTree
    page: RenderTree
    head: Head
    navigation: NavigationSource
    app: HamurApp
    context: RenderContext | ClientContext
    teleports?: TeleportSink
  }
  interface NavigationSource {
    get(): NavigationState
    peek?(): NavigationState
    subscribe(listener: () => void): () => void
  }
  type TeleportSink = Record<string, string>
  export function clientComponent(): Component<Record<string, unknown>>
  export function guardedRoot(state: Accessor<AppState>): import("solid-js").Element
  export function render(ctx: RenderContext): Promise<RenderResult>
  export function renderComponent(
    component: unknown,
    props: Record<string, unknown>,
    ctx: ComponentRenderContext,
  ): Promise<{
    html: string
    head: string
  }>
  export function serverComponent(
    name: string,
    component: Component<Record<string, unknown>>,
  ): Component<Record<string, unknown>>
}

// @hamur/adapter-solid/runtime/client
declare module "@hamur/adapter-solid/runtime/client" {
  export function clientComponent(
    load: () => Promise<{
      default: Component<Record<string, unknown>>
    }>,
  ): Component<Record<string, unknown>>
  export function hydrate(ctx: ClientContext): Promise<void>
  export const hydrationCanBeAborted = true
  export function installKeepAlive(module: typeof import("./src/keepalive.ts")): void
  export function mount(ctx: ClientContext): Promise<void>
  export function remountRoot(): void
  export function update(ctx: ClientContext): void | Promise<void>
}

// @hamur/adapter-solid/runtime/component/client
declare module "@hamur/adapter-solid/runtime/component/client" {
  export function serverComponent(name: string): Component<Record<string, unknown>>
}

// @hamur/adapter-solid/runtime/component/server
declare module "@hamur/adapter-solid/runtime/component/server" {
  export function serverComponent(
    name: string,
    component: Component<Record<string, unknown>>,
  ): Component<Record<string, unknown>>
}

// @hamur/adapter-solid/runtime/keepalive
declare module "@hamur/adapter-solid/runtime/keepalive" {
  interface AppState {
    route: RouteValue
    router: RouterApi
    baseURL: string
    href: RenderContext["href"]
    components: RenderTree["components"]
    data: Record<string, unknown>
    reads: Record<string, unknown> | undefined
    handlerState?: unknown
    tree: RenderTree
    page: RenderTree
    head: Head
    navigation: NavigationSource
    app: HamurApp
    context: RenderContext | ClientContext
    teleports?: TeleportSink
  }
  export interface KeepAliveBase {
    createComponent: typeof createComponent
    createEffect: typeof createEffect
    createMemo: typeof createMemo
    mapArray: typeof mapArray
    onCleanup: typeof onCleanup
    untrack: typeof untrack
    useContext: typeof useContext
    dynamic: typeof dynamic
    ActivationContext: Context<Activation | null>
    AppContext: Context<Accessor<AppState> | null>
    activation: typeof activation
    detach: typeof detach
    setHidden: typeof setHidden
    routeValue: typeof routeValue
    holderOf(
      state: AppState,
      index: number,
    ):
      | {
          kept?: KeptUnit[]
        }
      | undefined
    Nest(
      props: Props & {
        bare?: boolean
      },
    ): JSX.Element
  }
  interface NavigationSource {
    get(): NavigationState
    peek?(): NavigationState
    subscribe(listener: () => void): () => void
  }
  type Props = {
    state: Accessor<AppState>
    index: number
  }
  type TeleportSink = Record<string, string>
  export function createKeptOutlet({
    createComponent,
    createEffect,
    createMemo,
    mapArray,
    onCleanup,
    untrack,
    useContext,
    dynamic,
    ActivationContext,
    AppContext,
    activation,
    detach,
    setHidden,
    routeValue,
    holderOf,
    Nest,
  }: KeepAliveBase): (props: Props) => JSX.Element
  function routeValue(
    ctx: Pick<RenderContext, "route"> & Partial<Pick<RenderContext, "app" | "payload" | "tree">>,
  ): RouteValue
}

// @hamur/adapter-solid/runtime/island
declare module "@hamur/adapter-solid/runtime/island" {
  export function hydrateIsland(
    el: Element,
    component: unknown,
    props: Record<string, unknown>,
    ctx: IslandContext,
  ): void
  export function mountIsland(el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext): void
  export function unmountIsland(el: Element): void
  export function updateIsland(el: Element, props: Record<string, unknown>): void
}

// @hamur/adapter-solid/error-page
declare module "@hamur/adapter-solid/error-page" {
  export default function DefaultErrorPage(props: { error: ErrorPageProps }): JSX.Element
}
