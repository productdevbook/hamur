// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/adapter-preact
declare module "@hamur/adapter-preact" {
  export { AfterNavigateHook } from "hamur/adapter"
  export function Announcer(): import("preact").VNode<{}>
  type AnyFetchOptions = UseFetchOptions<any, any, any, any>
  export { AsyncDataHandler } from "hamur/adapter"
  export function Await<T>({ fallback, ...props }: AwaitProps<T>): ComponentChildren
  export interface AwaitProps<T> {
    resolve: T
    fallback?: ComponentChildren
    error?: (error: Error) => ComponentChildren
    children: (value: Awaited<T>) => ComponentChildren
  }
  export { BeforeNavigateHook } from "hamur/adapter"
  export { Blocker } from "hamur/adapter"
  export { BlockerArgs } from "hamur/adapter"
  export const BodyAttrs: FunctionComponent<HeadAttrsProps>
  export class ClientFallback extends Component<
    ClientFallbackProps,
    {
      failed: boolean
      error: unknown
    }
  > {
    state: {
      failed: boolean
      error: unknown
    }
    id: string | undefined
    app: AppContext | null
    static getDerivedStateFromError(error: unknown): {
      failed: boolean
      error: unknown
    }
    render(): string | number | bigint | boolean | object | null
  }
  export interface ClientFallbackProps {
    fallback?: ComponentChildren
    keepFallback?: boolean
    onSsrError?: (error: unknown) => unknown
    children?: ComponentChildren
  }
  export function ClientOnly({
    children,
    fallback,
  }: {
    children?: ComponentChildren
    fallback?: ComponentChildren
  }): string | number | bigint | boolean | object | null
  export { DataOf } from "hamur/app"
  export function DefaultErrorPage({ error }: { error: ErrorPageProps }): import("preact").VNode<
    import("preact").ClassAttributes<HTMLElement> & {
      style: {
        fontFamily: string
        textAlign: string
        padding: string
      }
    }
  >
  export function DevOnly({
    children,
    fallback,
  }: {
    children?: ComponentChildren
    fallback?: ComponentChildren
  }): ComponentChildren
  export class ErrorBoundary extends Component<
    ErrorBoundaryProps,
    {
      failed: boolean
      error: unknown
    }
  > {
    state: {
      failed: boolean
      error: unknown
    }
    key: string | undefined
    app: AppContext | null
    static getDerivedStateFromError(error: unknown): {
      failed: boolean
      error: unknown
    }
    reset: () => void
    render(): ComponentChildren
  }
  export { ErrorBoundaryFallbackProps } from "hamur/adapter"
  export interface ErrorBoundaryProps {
    fallback: (props: ErrorBoundaryFallbackProps) => ComponentChildren
    children?: ComponentChildren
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
  export function Form<N extends string = string>({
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
    onSubmit,
    children,
    ...rest
  }: FormProps<N>): import("preact").VNode<{
    value: import("hamur/adapter").FormStatusStore | null
    children?: ComponentChildren
  }>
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
    children?: ComponentChildren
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
  type HeadAttrsProps = Record<string, string>
  export const HeadLink: FunctionComponent<HeadProps<"link">>
  export const HeadMeta: FunctionComponent<HeadProps<"meta">>
  type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number]
  export const HeadScript: FunctionComponent<HeadProps<"script">>
  export const HeadStyle: FunctionComponent<HeadProps<"style">>
  export function HeadTitle({ title, template }: { title: string; template?: string }): null
  export const HtmlAttrs: FunctionComponent<HeadAttrsProps>
  export function HttpHeader({ name, value }: { name: string; value: string }): null
  export function HttpStatusCode({ code, text }: { code: number; text?: string }): null
  export function Island<P extends object>({
    component,
    props,
    on,
    fallback,
    children,
    persist,
    persistProps,
  }: IslandProps<P>): ComponentChild
  export interface IslandProps<P extends object> {
    component: ComponentType<P> | IslandComponent
    props?: P | Record<string, unknown>
    on?: IslandOn
    persist?: string
    persistProps?: boolean
    fallback?: ComponentChild
    children?: ComponentChild
  }
  export function Link<T extends string = string>(
    props: LinkProps<T>,
  ): import("preact").VNode<{
    link: LinkProps
    defaults: LinkDefaults
  }>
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
    children?: ComponentChildren | ((link: LinkSlot) => ComponentChildren)
  }
  export type LinkProps<T extends string = string> = LinkBaseProps &
    Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkOwnProps | "href" | "children" | "ref"> & {
      to: CheckedTarget<T> | RouteLocation
    }
  export { LinkSlot } from "hamur/adapter"
  export function LoadingIndicator(props: LoadingIndicatorProps): import("preact").VNode<
    import("preact").ClassAttributes<HTMLDivElement> & {
      ref: import("preact").RefObject<HTMLDivElement | null>
      "data-hamur-loading-indicator": string
      "aria-hidden": "true"
    }
  >
  export { LoadingIndicatorProps } from "hamur/adapter"
  export { MatchedRoute } from "hamur/adapter"
  type Module<P> = {
    default: ComponentType<P>
  }
  export function Navigate<T extends string = string>({ to, replace, state }: NavigateProps<T>): null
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
  export function Outlet({
    context,
    name,
  }: {
    context?: unknown
    name?: string
  }): string | number | bigint | boolean | object | null
  export { PickFrom } from "hamur/app"
  export { Read } from "hamur/app"
  export { ReadContext } from "hamur/app"
  export { ReadInput } from "hamur/app"
  export { ReadSource } from "hamur/app"
  export { Reads } from "hamur/app"
  export function RouteAnnouncer({
    politeness,
    class: className,
    style,
  }: {
    politeness?: RouteAnnouncerPoliteness
    class?: string
    style?: CSSProperties | string
    children?: ComponentChildren
  }):
    | import("preact").VNode<
        import("preact").ClassAttributes<HTMLDivElement> & {
          ref: import("preact").RefObject<HTMLDivElement | null>
          id: string
          "aria-live": RouteAnnouncerPoliteness
          "aria-atomic": "true"
          role: "alert" | "status" | undefined
          class: string | undefined
          style: string | CSSProperties | undefined
        }
      >
    | import("preact").VNode<
        import("preact").ClassAttributes<HTMLElement> & {
          "aria-live": "off"
          "aria-atomic": "true"
        }
      >
  export { RouteDataName } from "hamur/adapter"
  export { RouteDataOf } from "hamur/adapter"
  export { RouteValue } from "hamur/adapter"
  export { RouterApi } from "hamur/adapter"
  type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
  export function ServerIsland<P extends Record<string, unknown> = Record<string, unknown>>({
    name,
    props,
    fallback,
  }: ServerIslandProps<P>): ComponentChild
  export interface ServerIslandProps<P extends Record<string, unknown> = Record<string, unknown>> {
    name: string
    props?: P
    fallback?: ComponentChild
  }
  type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">
  export { SnapshotOptions } from "hamur/adapter"
  export function Time(props: TimeProps): import("preact").VNode<{
    datetime: string
    "data-locale": string
    "data-time-zone": string
  }>
  export type TimeProps = TimeInput & Omit<TimeHTMLAttributes<HTMLTimeElement>, keyof TimeInput>
  type Unkeyed<O, X> = X extends {
    key: infer K extends string
  }
    ? Omit<O, K>
    : O
  export interface UseActionResult<I, O> {
    run: ActionRunner<I, O>["run"]
    state: ActionValue<O> | undefined
    pending: boolean
    error: HamurError | undefined
    failure: FailureOf<O> | undefined
    reset(): void
  }
  export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
    AsyncDataOptions<T, R, D>,
    "pick"
  > {
    watch?: readonly unknown[] | false
    getCachedData?: GetCachedData<NoInfer<T>>
    pick?: readonly K[]
  }
  export interface UseAsyncDataResult<T, D = undefined> {
    data: T | D
    error: HamurError | undefined
    status: AsyncDataStatus
    pending: boolean
    refresh(): Promise<void>
    execute(): Promise<void>
    clear(): void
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
  export function defineLazyHydrationComponent<P extends object>(
    on: HydrateOn,
    loader: () => Promise<Module<P>>,
    options?: Omit<HydrateOnOptions, "signal">,
  ): ComponentType<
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
      viewTransitionName: string
    }
  }
  export { unauthorized } from "hamur/app"
  export function useAction<I, O>(
    fn: Handler<I, O>,
    options?: ActionOptions<O> & {
      instance?: string | number
    },
  ): UseActionResult<I, O>
  export function useAnnouncer({
    politeness,
  }?: {
    politeness?: AnnouncerPoliteness
  }): Pick<AnnouncerState, "message" | "politeness"> & AnnouncerActions
  export function useApp(): AppContext
  export function useAppUpdate(): AppUpdateState & AppUpdateActions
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
    setData(data: T): void
  }
  export function useAsyncDataEntry<I, O>(
    fn: Handler<I, O>,
    input?: I,
  ): {
    data: O | undefined
    setData(data: O): void
  }
  export function useBlocker(options: ShouldBlock | UseBlockerOptions): Blocker
  export function useCookie<T = string>(
    name: string,
    options: Omit<UseCookieOptions<T>, "app"> & {
      default: () => T
    },
  ): [T, (value: T | undefined) => void]
  export function useCookie<T = string>(
    name: string,
    options?: Omit<UseCookieOptions<T>, "app">,
  ): [T | undefined, (value: T | undefined) => void]
  export function useData<R extends Reads>(reads: R): DataOf<R>
  export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): RouteLoaderData<T>
  export function useDeferred<T>(promise: T): Awaited<T>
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
  export function useFormStatus(): FormStatus
  export function useHead(input: HeadInput): void
  export function useHeadSafe(input: HeadSafeInput): void
  export function useHydrated(): boolean
  export { useId } from "preact/hooks"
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
  export function useLinkStatus(): {
    pending: boolean
  }
  export function useLoadingIndicator(
    options?: LoadingIndicatorOptions,
  ): LoadingIndicatorState & LoadingIndicatorActions
  export function useMarkdownPage(): RenderEntry["markdownPage"]
  export function useMatches(): MatchedRoute[]
  export function useNavigation(): NavigationState
  export function useOnline(): boolean
  export function useOptimistic<T, A = PendingRun>(value: T, reduce: (current: T, pending: A[]) => T): T
  export function useOutletContext<T = unknown>(): T
  export function usePoll(
    ms: number,
    options?: {
      keys?: string[]
    },
  ): void
  export function usePreventNavigate(fn: NavigationBlocker): void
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
  export function useResponseHeader(name: string): [string | undefined, (value: string | undefined) => void]
  export function useRoute<N extends RouteName>(name: N): RouteFor<N>
  export function useRoute<N extends RouteName = never>(): RouteFor<N>
  export function useRoute(): RouteValue
  export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions
  export function useRouteData<N extends RouteDataName>(name: N): RouteDataOf<N>
  export function useRouter(): RouterApi
  export function useRuntimeConfig(): ClientRuntimeConfig
  export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void
  export function useSearch(): {
    value: RouteValue["search"]
    set: SetSearch
  }
  export function useSearch<S>(select: (search: RouteValue["search"]) => S): {
    value: S
    set: SetSearch
  }
  export function useSeoMeta(input: SeoMetaInput): void
  export function useServerHead(input: ServerHeadInput): void
  export function useServerSeoMeta(input: ServerSeoMetaInput): void
  export function useSiteConfig(): SiteConfig
  export function useSnapshot<T>(key: string, options: SnapshotOptions<T>): void
  export function useState<T>(key: StateKey<T>): [T, (value: T | ((previous: T) => T)) => void]
  export function useState<T>(key: string, init?: T | (() => T)): [T, (value: T | ((previous: T) => T)) => void]
  export function useSyncedState<T>(key: string, initial: T, options?: SyncedStateOptions): [T, (value: T) => void]
}

// @hamur/adapter-preact/adapter
declare module "@hamur/adapter-preact/adapter" {
  const _default: import("hamur/adapter").Adapter
  export { _default as default }
}

// @hamur/adapter-preact/diagnostics
declare module "@hamur/adapter-preact/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E4401: {
      readonly title: "A Preact hook or component of Hamur is used outside a Hamur app"
      readonly message: "{name} must be used inside a Hamur app"
      readonly cause: "A hook (`useRoute`, `useData`, `useHead`, …) of `@hamur/adapter-preact`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Preact tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there."
      readonly fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`."
    }
    readonly HAMUR_E4402: {
      readonly title: "A Preact Link to a named route is rendered in an island"
      readonly message: 'Link to the route "{name}" cannot render in an island; give it a path'
      readonly cause: "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path."
      readonly fix: 'Give the `Link` a path, such as `to="/posts/1"`.'
    }
  }
}

// @hamur/adapter-preact/markdown
declare module "@hamur/adapter-preact/markdown" {
  export function MarkdownRenderer({ value, components: given, raw }: MarkdownRendererProps): VNode<any> | null
  export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
    components?: Record<string, ComponentType<any>> | false
  }
  interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, ComponentType<any>>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-preact/markdown-tree
declare module "@hamur/adapter-preact/markdown-tree" {
  export function MarkdownTree({ value, components: given, raw }: MarkdownTreeProps): VNode
  export interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, ComponentType<any>>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-preact/error-page
declare module "@hamur/adapter-preact/error-page" {
  export default function DefaultErrorPage({ error }: { error: ErrorPageProps }): import("preact").VNode<
    import("preact").ClassAttributes<HTMLElement> & {
      style: {
        fontFamily: string
        textAlign: string
        padding: string
      }
    }
  >
}

// @hamur/adapter-preact/runtime/server
declare module "@hamur/adapter-preact/runtime/server" {
  export function clientComponent(): () => ComponentChild
  export function render(ctx: RenderContext): Promise<RenderResult>
  export function renderComponent(
    component: unknown,
    props: Record<string, unknown>,
    ctx: ComponentRenderContext,
  ): Promise<{
    html: string
  }>
  export function serverComponent(
    name: string,
    component: ComponentType<Record<string, unknown>>,
  ): (props: Record<string, unknown>) => ComponentChild
}

// @hamur/adapter-preact/runtime/client
declare module "@hamur/adapter-preact/runtime/client" {
  type Props = Record<string, unknown>
  export function clientComponent(
    load: () => Promise<{
      default: ComponentType<Props>
    }>,
  ): (props: Props) => ComponentChild
  export function hydrate(ctx: ClientContext): Promise<void>
  export const hydrationCanBeAborted = true
  export function installKeepAlive(module: typeof import("./src/keepalive.ts")): void
  export function mount(ctx: ClientContext): Promise<void>
  export function update(ctx: ClientContext): void | Promise<void>
}

// @hamur/adapter-preact/runtime/component/client
declare module "@hamur/adapter-preact/runtime/component/client" {
  export function serverComponent(name: string): (props: Record<string, unknown>) => ComponentChild
}

// @hamur/adapter-preact/runtime/component/server
declare module "@hamur/adapter-preact/runtime/component/server" {
  export function serverComponent(
    name: string,
    component: ComponentType<Record<string, unknown>>,
  ): (props: Record<string, unknown>) => ComponentChild
}

// @hamur/adapter-preact/runtime/keepalive
declare module "@hamur/adapter-preact/runtime/keepalive" {
  export interface KeepAliveBase {
    createElement: typeof createElement
    Fragment: typeof Fragment
    useContext: typeof useContext
    useMemo: typeof useMemo
    useLayoutEffect: typeof useLayoutEffect
    ActivationContext: Context<Activation | undefined>
    activation: typeof activation
    detach: typeof detach
    setHidden: typeof setHidden
    RouteContext: Context<RouteValue | null>
    DataContext: Context<Record<string, unknown>>
    LevelsContext: Context<Pick<LevelSource, "tree" | "reads"> | null>
    levelsOf(ctx: Source): Pick<LevelSource, "tree" | "reads">
    routeValue: typeof routeValue
    nest(tree: RenderTree, ctx: Source): ComponentChildren | undefined
  }
  export type KeptOutlet = (
    holder: {
      kept?: KeptUnit[]
    },
    below: RenderEntry | undefined,
    child: ComponentChildren | undefined,
    ctx: Source,
  ) => VNode[]
  type Source = Pick<RenderContext | ClientContext, "route" | "tree"> &
    Pick<RenderContext, "app" | "head"> &
    Partial<Pick<RenderContext, "payload" | "baseURL">> &
    Pick<RenderContext, "href"> & {
      navigator?: unknown
      page?: RenderTree
    }
  export function createKeptOutlet({
    createElement,
    Fragment,
    useContext,
    useMemo,
    useLayoutEffect,
    ActivationContext,
    activation,
    detach,
    setHidden,
    RouteContext,
    DataContext,
    LevelsContext,
    levelsOf,
    routeValue,
    nest,
  }: KeepAliveBase): KeptOutlet
  function routeValue(
    ctx: Pick<RenderContext, "route"> & Partial<Pick<RenderContext, "app" | "payload" | "tree">>,
  ): RouteValue
}

// @hamur/adapter-preact/runtime/island
declare module "@hamur/adapter-preact/runtime/island" {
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
