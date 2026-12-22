// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/adapter-svelte
declare module "@hamur/adapter-svelte" {
  export { AfterNavigateHook } from "hamur/adapter"
  export { default as Announcer } from "./src/Announcer.svelte"
  type AnyFetchOptions = UseFetchOptions<any, any, any, any>
  export { AsyncDataHandler } from "hamur/adapter"
  export { default as Await } from "./src/Await.svelte"
  export { BeforeNavigateHook } from "hamur/adapter"
  export { Blocker } from "hamur/adapter"
  export { BlockerArgs } from "hamur/adapter"
  export { default as BodyAttrs } from "./src/BodyAttrs.svelte"
  export { default as ClientFallback } from "./src/ClientFallback.svelte"
  export { default as ClientOnly } from "./src/ClientOnly.svelte"
  export { DataOf } from "hamur/app"
  export { default as DefaultErrorPage } from "./src/DefaultErrorPage.svelte"
  export interface Deferred<T> {
    readonly current: T | undefined
    readonly error: Error | undefined
    readonly pending: boolean
  }
  export { default as DevOnly } from "./src/DevOnly.svelte"
  export { default as ErrorBoundary } from "./src/ErrorBoundary.svelte"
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
  export { default as Form } from "./src/Form.svelte"
  export { GetCachedData } from "hamur/adapter"
  export { GetCachedDataCause } from "hamur/adapter"
  export { default as HeadLink } from "./src/HeadLink.svelte"
  export { default as HeadMeta } from "./src/HeadMeta.svelte"
  export { default as HeadScript } from "./src/HeadScript.svelte"
  export { default as HeadStyle } from "./src/HeadStyle.svelte"
  export { default as HeadTitle } from "./src/HeadTitle.svelte"
  export { default as HtmlAttrs } from "./src/HtmlAttrs.svelte"
  export { default as HttpHeader } from "./src/HttpHeader.svelte"
  export { default as HttpStatusCode } from "./src/HttpStatusCode.svelte"
  export { default as Island } from "./src/Island.svelte"
  export { default as Link } from "./src/Link.svelte"
  export { LinkDefaults } from "hamur/adapter"
  export { LinkSlot } from "hamur/adapter"
  export { default as LoadingIndicator } from "./src/LoadingIndicator.svelte"
  export { LoadingIndicatorProps } from "hamur/adapter"
  export { MatchedRoute } from "hamur/adapter"
  export { default as Navigate } from "./src/Navigate.svelte"
  export { NavigateHook } from "hamur/adapter"
  export { NavigateOptions } from "hamur/adapter"
  export { NavigateToOptions } from "hamur/app"
  export { Navigation } from "hamur/adapter"
  export { NavigationState } from "hamur/adapter"
  export { NavigationType } from "hamur/adapter"
  export { default as Outlet } from "./src/Outlet.svelte"
  export { PickFrom } from "hamur/app"
  type Props = Record<string, unknown>
  export { Read } from "hamur/app"
  export { ReadContext } from "hamur/app"
  export { ReadInput } from "hamur/app"
  export { ReadSource } from "hamur/app"
  export { Reads } from "hamur/app"
  export { default as RouteAnnouncer } from "./src/RouteAnnouncer.svelte"
  export { RouteDataName } from "hamur/adapter"
  export { RouteDataOf } from "hamur/adapter"
  export { RouteValue } from "hamur/adapter"
  export { RouterApi } from "hamur/adapter"
  type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
  export { default as ServerIsland } from "./src/ServerIsland.svelte"
  type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">
  export { SnapshotOptions } from "hamur/adapter"
  export { default as Time } from "./src/Time.svelte"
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
    readonly data: T | D
    readonly error: HamurError | undefined
    readonly status: AsyncDataStatus
    readonly pending: boolean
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
  export function defineLazyHydrationComponent<P extends Props>(
    on: HydrateOn,
    loader: () => Promise<{
      default: Component<P>
    }>,
    options?: Omit<HydrateOnOptions, "signal">,
  ): Component<
    P & {
      onHydrated?: () => void
    }
  >
  export function defineLink(defaults: LinkDefaults): typeof LinkComponent
  export { disableScrollHandling } from "hamur/app"
  export { forbidden } from "hamur/app"
  export { navigateTo } from "hamur/app"
  export { notFound } from "hamur/app"
  export const onAfterNavigate: (fn: AfterNavigateHook) => void
  export function onAppReady(fn: () => void | Promise<unknown>): void
  export const onBeforeNavigate: (fn: BeforeNavigateHook) => void
  export function onBeforeRouteLeave(fn: NavigationGuard): void
  export function onBeforeRouteUpdate(fn: NavigationGuard): void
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
  export function transitionName(name: string): string
  export { unauthorized } from "hamur/app"
  export function useAction<I, O>(
    fn: Handler<I, O>,
    options?: ActionOptions<O> & {
      instance?: string | number
    },
  ): {
    readonly run: ActionRunner<I, O>["run"]
    readonly state: ActionValue<O> | undefined
    readonly pending: boolean
    readonly error: HamurError | undefined
    readonly failure: FailureOf<O> | undefined
    reset(): void
  }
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
    key: string | (() => string),
    handler: AsyncDataHandler<R>,
    options: UseAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  export function useAsyncData<R, T = R, K extends keyof T & string = never>(
    key: string | (() => string),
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
  export function useBlocker(options: ShouldBlock | UseBlockerOptions): Blocker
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
  export function useData<R extends Reads>(
    reads: R,
  ): {
    readonly value: DataOf<R>
  }
  export function useData<T = unknown>(
    ...unknownRoute: UseDataArgs<T>
  ): {
    readonly value: RouteLoaderData<T>
  }
  export function useDeferred<T>(promise: T): Deferred<Awaited<T>>
  export function useError(): {
    readonly value: RouteError | undefined
  }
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
    url: U | (() => U),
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
    url: U | (() => U),
    options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O>
  export function useFormStatus(): Readonly<FormStatus>
  export function useHead(input: HeadInput | (() => HeadInput)): void
  export function useHeadSafe(input: HeadSafeInput | (() => HeadSafeInput)): void
  export function useHydrated(): {
    readonly current: boolean
  }
  export function useId(): string
  export function useLayout(): {
    readonly value: {
      name: string | false
      props: Record<string, unknown>
    }
  }
  export function useLayoutSegment(slot?: string): {
    readonly value: string | null
  }
  export function useLayoutSegments(slot?: string): {
    readonly value: string[]
  }
  export const useLazyAsyncData: typeof useAsyncData
  export const useLazyFetch: typeof useFetch
  export function useLink<T extends string = string>(
    to: CheckedTarget<T> | RouteLocation | (() => CheckedTarget<T> | RouteLocation),
    options?: UseLinkOptions | (() => UseLinkOptions),
  ): Readonly<LinkSlot>
  export function useLinkStatus(): {
    readonly pending: boolean
  }
  export function useLoadingIndicator(
    options?: LoadingIndicatorOptions,
  ): LoadingIndicatorState & LoadingIndicatorActions
  export function useMarkdownPage(): {
    readonly value: RenderEntry["markdownPage"]
  }
  export function useMatches(): {
    readonly value: MatchedRoute[]
  }
  export function useNavigation(): NavigationState
  export function useOnline(): {
    readonly value: boolean
  }
  export function useOptimistic<T, A = PendingRun>(
    value: T | (() => T),
    reduce: (current: T, pending: A[]) => T,
  ): {
    readonly value: T
  }
  export function useOutletContext<T = unknown>(): {
    readonly value: T
  }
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
    to: string | (() => string),
    {
      relative,
    }?: {
      relative?: "route"
    },
  ): {
    readonly value: string
  }
  export function useResponseHeader(name: string): {
    value: string | undefined
  }
  export function useRoute<N extends RouteName>(name: N): RouteFor<N>
  export function useRoute<N extends RouteName = never>(): RouteFor<N>
  export function useRoute(): RouteValue
  export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions
  export function useRouteData<N extends RouteDataName>(
    name: N,
  ): {
    readonly value: RouteDataOf<N>
  }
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
  export function useSeoMeta(input: SeoMetaInput | (() => SeoMetaInput)): void
  export function useServerHead(input: ServerHeadInput | (() => ServerHeadInput)): void
  export function useServerSeoMeta(input: ServerSeoMetaInput | (() => ServerSeoMetaInput)): void
  export function useSiteConfig(): SiteConfig
  export const useSnapshot: <T>(key: string, options: SnapshotOptions<T>) => void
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
    value: T
  }
}

// @hamur/adapter-svelte/adapter
declare module "@hamur/adapter-svelte/adapter" {
  const _default: import("hamur/adapter").Adapter
  export { _default as default }
}

// @hamur/adapter-svelte/diagnostics
declare module "@hamur/adapter-svelte/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E4201: {
      readonly title: "A Svelte <style> block needs the @hamur/css module"
      readonly message: '<style lang="{lang}"> needs the @hamur/css module: install @hamur/css and {preprocessed} and add css() to use in hamur.config.ts'
      readonly cause: 'A Svelte `<style lang="…">` needs a preprocessor, and `css()` is not in `use`.'
      readonly fix: "Install `@hamur/css` and the preprocessor the message names, and add `css()` to `use`."
    }
    readonly HAMUR_E4202: {
      readonly title: "A Svelte hook or component of Hamur is used outside a Hamur app"
      readonly message: "{name} must be used inside a Hamur app"
      readonly cause: "A function (`useRoute`, `useData`, `useId`, …) or the `Outlet` of `@hamur/adapter-svelte`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Svelte tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there."
      readonly fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`."
    }
    readonly HAMUR_E4203: {
      readonly title: "A Svelte Link to a named route is rendered in an island"
      readonly message: 'Link to the route "{name}" cannot render in an island; give it a path'
      readonly cause: "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path."
      readonly fix: 'Give the `Link` a path, such as `to="/posts/1"`.'
    }
  }
}

// @hamur/adapter-svelte/markdown
declare module "@hamur/adapter-svelte/markdown" {
  export { default as MarkdownRenderer } from "./src/MarkdownRenderer.svelte"
  export interface MarkdownRendererProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, Component<any>> | false
    raw?: (html: string) => string
  }
}

// @hamur/adapter-svelte/markdown-tree
declare module "@hamur/adapter-svelte/markdown-tree" {
  export { default as MarkdownTree } from "./src/MarkdownTree.svelte"
}

// @hamur/adapter-svelte/runtime/server
declare module "@hamur/adapter-svelte/runtime/server" {
  export function clientComponent(): Component<Record<string, unknown>>
  export function render(ctx: RenderContext): Promise<RenderResult>
  export function renderComponent(
    component: unknown,
    props: Record<string, unknown>,
    ctx: ComponentRenderContext,
  ): Promise<{
    html: string
    head?: string
  }>
  export function serverComponent(
    name: string,
    component: Component<Record<string, unknown>>,
  ): Component<Record<string, unknown>>
}

// @hamur/adapter-svelte/runtime/client
declare module "@hamur/adapter-svelte/runtime/client" {
  export function clientComponent(
    load: () => Promise<{
      default: Component<Record<string, unknown>>
    }>,
  ): Component<Record<string, unknown>>
  export function hydrate(ctx: ClientContext): Promise<void>
  export function installKeepAlive(module: { default: Component<any> }): void
  export function mount(ctx: ClientContext): Promise<void>
  export function update(ctx: ClientContext): void
}

// @hamur/adapter-svelte/runtime/component/client
declare module "@hamur/adapter-svelte/runtime/component/client" {
  export function serverComponent(name: string): Component<Record<string, unknown>>
}

// @hamur/adapter-svelte/runtime/component/server
declare module "@hamur/adapter-svelte/runtime/component/server" {
  export function serverComponent(
    name: string,
    component: Component<Record<string, unknown>>,
  ): Component<Record<string, unknown>>
}

// @hamur/adapter-svelte/runtime/keepalive
declare module "@hamur/adapter-svelte/runtime/keepalive" {
  export { default } from "./src/KeptOutlet.svelte"
}

// @hamur/adapter-svelte/runtime/island
declare module "@hamur/adapter-svelte/runtime/island" {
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

// @hamur/adapter-svelte/error-page
declare module "@hamur/adapter-svelte/error-page" {
  export { default } from "./src/DefaultErrorPage.svelte"
}
