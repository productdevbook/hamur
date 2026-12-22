// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/adapter-vue
declare module "@hamur/adapter-vue" {
  export { AfterNavigateHook } from "hamur/adapter"
  export const Announcer: DefineSetupFnComponent<
    Record<string, any>,
    {},
    {},
    Record<string, any> & {},
    import("vue").PublicProps
  >
  type AnyFetchOptions = UseFetchOptions<any, any, any, any>
  export { AsyncDataHandler } from "hamur/adapter"
  export { default as Await } from "./src/components/Await.vue"
  export { BeforeNavigateHook } from "hamur/adapter"
  export { Blocker } from "hamur/adapter"
  export { BlockerArgs } from "hamur/adapter"
  export const BodyAttrs: DefineSetupFnComponent<Record<string, string>>
  export { default as ClientFallback } from "./src/components/ClientFallback.vue"
  export { default as ClientOnly } from "./src/components/ClientOnly.vue"
  export { DataOf } from "hamur/app"
  type DeepRef<T> = T extends
    | Date
    | Blob
    | ArrayBufferView
    | ArrayBuffer
    | FormData
    | URLSearchParams
    | ReadableStream
    | ((...args: never[]) => unknown)
    ? T
    : MaybeRef<
        T extends readonly (infer E)[]
          ? DeepRef<E>[]
          : T extends object
            ? {
                [K in keyof T]: DeepRef<T[K]>
              }
            : T
      >
  export { default as DefaultErrorPage } from "./src/components/DefaultErrorPage.vue"
  export { default as DevOnly } from "./src/components/DevOnly.vue"
  export { default as ErrorBoundary } from "./src/components/ErrorBoundary.vue"
  export { ErrorBoundaryFallbackProps } from "hamur/adapter"
  type FetchCall<U extends string, M extends string, B extends string | undefined> = {
    method?: M | string
    baseURL?: B | string
  } & FetchInput<FetchCheckedInput<U, M, B>>
  type FetchInput<X> = X extends {
    key: infer K extends string
    input: infer I
  }
    ? FetchInputField<I, K, MaybeRefOrGetter<DeepRef<I>>>
    : unknown
  export { default as Form } from "./src/components/Form.vue"
  export { GetCachedData } from "hamur/adapter"
  export { GetCachedDataCause } from "hamur/adapter"
  export const HeadLink: DefineSetupFnComponent<
    {
      [x: string]: string | undefined
    } & {
      key?: string
      tagPriority?: import("hamur/app").TagPriority
    } & {
      tagPosition?: import("hamur/app").TagPosition
    }
  >
  export const HeadMeta: DefineSetupFnComponent<
    {
      [x: string]: string | undefined
    } & {
      key?: string
      tagPriority?: import("hamur/app").TagPriority
    }
  >
  export const HeadScript: DefineSetupFnComponent<
    | ({
        key?: string
        tagPriority?: import("hamur/app").TagPriority
      } & {
        tagPosition?: import("hamur/app").TagPosition
      } & {
        [data: `data-${string}`]: string
        innerHTML: () => void
        id?: string
        type?: string
        nonce?: string
      })
    | ({
        [x: string]: string | undefined
      } & {
        key?: string
        tagPriority?: import("hamur/app").TagPriority
      } & {
        tagPosition?: import("hamur/app").TagPosition
      } & {
        innerHTML?: string
      })
  >
  export const HeadStyle: DefineSetupFnComponent<
    {
      key?: string
      tagPriority?: import("hamur/app").TagPriority
    } & {
      tagPosition?: import("hamur/app").TagPosition
    } & {
      innerHTML: string
      media?: string
    }
  >
  export const HeadTitle: DefineSetupFnComponent<
    {
      title: string
      template?: string
    },
    {},
    {},
    {
      title: string
      template?: string
    } & {},
    import("vue").PublicProps
  >
  export const HtmlAttrs: DefineSetupFnComponent<Record<string, string>>
  export const HttpHeader: FunctionalComponent<{
    name: string
    value: string
  }>
  export const HttpStatusCode: FunctionalComponent<{
    code: number
    text?: string
  }>
  export const Island: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      component: {
        type: PropType<IslandProps["component"]>
        required: true
      }
      props: {
        type: PropType<IslandProps["props"]>
        default: undefined
      }
      on: {
        type: PropType<IslandProps["on"]>
        default: undefined
      }
      persist: {
        type: StringConstructor
        default: undefined
      }
      persistProps: {
        type: BooleanConstructor
        default: boolean
      }
    }>,
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        component: {
          type: PropType<IslandProps["component"]>
          required: true
        }
        props: {
          type: PropType<IslandProps["props"]>
          default: undefined
        }
        on: {
          type: PropType<IslandProps["on"]>
          default: undefined
        }
        persist: {
          type: StringConstructor
          default: undefined
        }
        persistProps: {
          type: BooleanConstructor
          default: boolean
        }
      }>
    > &
      Readonly<{}>,
    {
      props: Record<string, unknown> | undefined
      on: IslandOn | undefined
      persist: string
      persistProps: boolean
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface IslandProps {
    component: Component | IslandComponent
    props?: Record<string, unknown>
    on?: IslandOn
    persist?: string
    persistProps?: boolean
  }
  export { default as Link } from "./src/components/Link.vue"
  export { LinkDefaults } from "hamur/adapter"
  export { LinkSlot } from "hamur/adapter"
  export const LoadingIndicator: DefineSetupFnComponent<
    LoadingIndicatorProps,
    {},
    {},
    import("hamur/adapter").LoadingIndicatorLook &
      Pick<LoadingIndicatorOptions, "duration" | "estimatedProgress" | "throttle"> & {},
    import("vue").PublicProps
  >
  export { LoadingIndicatorProps } from "hamur/adapter"
  export { MatchedRoute } from "hamur/adapter"
  type MaybeRefOrGetterDeep<T> = MaybeRefOrGetter<
    T extends (...args: never[]) => unknown
      ? T
      : T extends readonly (infer U)[]
        ? MaybeRefOrGetterDeep<U>[]
        : T extends object
          ? {
              [K in keyof T]: MaybeRefOrGetterDeep<T[K]>
            }
          : T
  >
  export { default as Navigate } from "./src/components/Navigate.vue"
  export { NavigateHook } from "hamur/adapter"
  export { NavigateOptions } from "hamur/adapter"
  export { NavigateToOptions } from "hamur/app"
  export { Navigation } from "hamur/adapter"
  export { NavigationState } from "hamur/adapter"
  export { NavigationType } from "hamur/adapter"
  export { default as Outlet } from "./src/components/Outlet.vue"
  export { PickFrom } from "hamur/app"
  export { Read } from "hamur/app"
  export { ReadContext } from "hamur/app"
  export { ReadInput } from "hamur/app"
  export { ReadSource } from "hamur/app"
  export { Reads } from "hamur/app"
  export const RouteAnnouncer: DefineSetupFnComponent<
    {
      politeness?: RouteAnnouncerPoliteness
    },
    {},
    {},
    {
      politeness?: RouteAnnouncerPoliteness
    } & {},
    import("vue").PublicProps
  >
  export { RouteDataName } from "hamur/adapter"
  export { RouteDataOf } from "hamur/adapter"
  export { RouteValue } from "hamur/adapter"
  export { RouterApi } from "hamur/adapter"
  type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
  export const ServerIsland: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      name: {
        type: StringConstructor
        required: true
      }
      props: {
        type: PropType<ServerIslandProps["props"]>
        default: undefined
      }
    }>,
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        name: {
          type: StringConstructor
          required: true
        }
        props: {
          type: PropType<ServerIslandProps["props"]>
          default: undefined
        }
      }>
    > &
      Readonly<{}>,
    {
      props: Record<string, unknown> | undefined
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface ServerIslandProps {
    name: string
    props?: Record<string, unknown>
  }
  type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">
  export { SnapshotOptions } from "hamur/adapter"
  export const Time: DefineSetupFnComponent<TimeInput, {}, {}, TimeInput & {}, import("vue").PublicProps>
  type Unkeyed<O, X> = X extends {
    key: infer K extends string
  }
    ? Omit<O, K>
    : O
  export interface UseActionResult<I, O> {
    readonly run: ActionRunner<I, O>["run"]
    readonly state: ActionValue<O> | undefined
    readonly pending: boolean
    readonly error: HamurError | undefined
    readonly failure: FailureOf<O> | undefined
    reset(): void
  }
  export interface UseAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
    AsyncDataOptions<T, R, D>,
    "pick"
  > {
    watch?: WatchSource[] | false
    getCachedData?: GetCachedData<NoInfer<T>>
    pick?: readonly K[]
    deep?: boolean
  }
  export interface UseAsyncDataResult<T, D = undefined> {
    data: ComputedRef<T | D>
    error: ComputedRef<HamurError | undefined>
    status: ComputedRef<AsyncDataStatus>
    pending: ComputedRef<boolean>
    refresh(): Promise<void>
    execute(): Promise<void>
    clear(): void
  }
  export { UseBlockerOptions } from "hamur/adapter"
  export interface UseCookieWatchOptions {
    watch?: boolean | "shallow"
  }
  interface UseFetchLoose {
    <U extends string, M extends string = "GET", K extends keyof FetchData<U, M> & string = never, D = undefined>(
      url: MaybeRefOrGetter<U>,
      options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & {
        method?: M
      },
    ): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
    <T = unknown, R = T, K extends keyof T & string = never, D = T>(
      url: MaybeRefOrGetter<string>,
      options: UseFetchOptions<T, R, K, D> & {
        default: () => D
      },
    ): UseAsyncDataResult<PickFrom<T, K>, D>
    <T = unknown, R = T, K extends keyof T & string = never>(
      url: MaybeRefOrGetter<string>,
      options?: UseFetchOptions<T, R, K, undefined>,
    ): UseAsyncDataResult<PickFrom<T, K>>
  }
  export interface UseFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
    extends Omit<FetchOptions, "query" | "body">, UseAsyncDataOptions<T, R, K, D> {
    key?: string
    query?: MaybeRefOrGetter<Record<string, MaybeRef<unknown>> | undefined>
    body?: MaybeRefOrGetter<unknown>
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
  export function defineLazyHydrationComponent<T extends Component>(
    on: HydrateOn,
    loader: () => Promise<{
      default: T
    }>,
    options?: Omit<HydrateOnOptions, "signal">,
  ): T
  export function defineLink(defaults: LinkDefaults): typeof LinkComponent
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
  export function useAnnouncer({ politeness }?: { politeness?: AnnouncerPoliteness }): {
    message: Readonly<Ref<string>>
    politeness: Readonly<Ref<AnnouncerPoliteness>>
  } & AnnouncerActions
  export function useApp(): AppContext
  export function useAppUpdate(): {
    [K in keyof AppUpdateState]: Readonly<Ref<AppUpdateState[K]>>
  } & AppUpdateActions
  export function useAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
    fn: Handler<I, R>,
    input: MaybeRefOrGetter<NoInfer<I>> | undefined,
    options: UseAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  export function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
    fn: Handler<I, R>,
    input?: MaybeRefOrGetter<NoInfer<I>>,
    options?: UseAsyncDataOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
    key: MaybeRefOrGetter<string>,
    handler: AsyncDataHandler<R>,
    options: UseAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): UseAsyncDataResult<PickFrom<T, K>, D>
  export function useAsyncData<R, T = R, K extends keyof T & string = never>(
    key: MaybeRefOrGetter<string>,
    handler: AsyncDataHandler<R>,
    options?: UseAsyncDataOptions<T, R, K, undefined>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useAsyncDataEntry<T = unknown>(
    key: string,
  ): {
    data: Ref<T | undefined>
  }
  export function useAsyncDataEntry<I, O>(
    fn: Handler<I, O>,
    input?: I,
  ): {
    data: Ref<O | undefined>
  }
  export function useBlocker(options: ShouldBlock | UseBlockerOptions): Readonly<ShallowRef<Blocker>>
  export function useCookie<T = string>(
    name: string,
    options: Omit<UseCookieOptions<T>, "app"> &
      UseCookieWatchOptions & {
        default: () => T
      },
  ): Ref<T>
  export function useCookie<T = string>(
    name: string,
    options?: Omit<UseCookieOptions<T>, "app"> & UseCookieWatchOptions,
  ): Ref<T | undefined>
  export function useData<R extends Reads>(reads: R): ComputedRef<DataOf<R>>
  export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): ComputedRef<RouteLoaderData<T>>
  export function useDeferred<T>(promise: T): Promise<Awaited<T>>
  export function useError(): ShallowRef<RouteError | undefined>
  export function useFetch<
    U extends string,
    M extends string = "GET",
    K extends keyof FetchData<U, M> & string = never,
    D = undefined,
    B extends string | undefined = undefined,
  >(
    url: MaybeRefOrGetter<U>,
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
    url: MaybeRefOrGetter<U>,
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
    url: MaybeRefOrGetter<U>,
    options?: Unkeyed<UseFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
  ): UseAsyncDataResult<PickFrom<T, K>>
  export function useForm<I, O>(fn: Handler<I, O>): HandlerForm<I, O>
  export function useFormStatus(): Readonly<FormStatus>
  export function useHead(input: MaybeRefOrGetterDeep<HeadInput>): void
  export function useHeadSafe(input: MaybeRefOrGetterDeep<HeadSafeInput>): void
  export function useHydrated(): Readonly<Ref<boolean>>
  export { useId } from "vue"
  export function useLayout(): ComputedRef<{
    name: string | false
    props: Record<string, unknown>
  }>
  export function useLayoutSegment(slot?: string): ComputedRef<string | null>
  export function useLayoutSegments(slot?: string): ComputedRef<string[]>
  export const useLazyAsyncData: typeof useAsyncData
  export const useLazyFetch: typeof useFetch
  export function useLink<T extends string = string>(
    to: MaybeRefOrGetter<CheckedTarget<T> | RouteLocation>,
    options?: MaybeRefOrGetter<UseLinkOptions>,
  ): ComputedRef<LinkSlot>
  export function useLinkStatus(): {
    pending: ComputedRef<boolean>
  }
  export function useLoadingIndicator(options?: LoadingIndicatorOptions): {
    progress: Readonly<Ref<number>>
    isLoading: Readonly<Ref<boolean>>
    error: Readonly<Ref<boolean>>
  } & LoadingIndicatorActions
  export function useMarkdownPage(): ComputedRef<RenderEntry["markdownPage"]>
  export function useMatches(): ComputedRef<MatchedRoute[]>
  export function useNavigation(): Readonly<ShallowRef<NavigationState>>
  export const useNuxtData: typeof useAsyncDataEntry
  export function useOnline(): Readonly<Ref<boolean>>
  export function useOptimistic<T, A = PendingRun>(
    value: MaybeRefOrGetter<T>,
    reduce: (current: T, pending: A[]) => T,
  ): ComputedRef<T>
  export function useOutletContext<T = unknown>(): ComputedRef<T>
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
    to: MaybeRefOrGetter<string>,
    {
      relative,
    }?: {
      relative?: "route"
    },
  ): ComputedRef<string>
  export function useResponseHeader(name: string): Ref<string | undefined>
  export function useRoute<N extends RouteName>(name: N): RouteFor<N>
  export function useRoute<N extends RouteName = never>(): RouteFor<N>
  export function useRoute(): RouteValue
  export function useRouteAnnouncer(): {
    message: Readonly<Ref<string>>
    politeness: Readonly<Ref<RouteAnnouncerPoliteness>>
  } & RouteAnnouncerActions
  export function useRouteData<N extends RouteDataName>(name: N): ComputedRef<RouteDataOf<N>>
  export function useRouter(): RouterApi
  export function useRuntimeConfig(): ClientRuntimeConfig
  export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void
  export function useSearch(): {
    value: ComputedRef<RouteValue["search"]>
    set: SetSearch
  }
  export function useSearch<S>(select: (search: RouteValue["search"]) => S): {
    value: ComputedRef<S>
    set: SetSearch
  }
  export function useSeoMeta(input: MaybeRefOrGetterDeep<SeoMetaInput>): void
  export function useServerHead(input: MaybeRefOrGetterDeep<ServerHeadInput>): void
  export function useServerSeoMeta(input: MaybeRefOrGetterDeep<ServerSeoMetaInput>): void
  export function useSiteConfig(): SiteConfig
  export function useSnapshot<T>(key: string, options: SnapshotOptions<T>): void
  export function useState<T>(key: StateKeyOf<T>): Ref<T>
  export function useState<T>(key: string, init?: T | (() => T)): Ref<T>
  export function useSyncedState<T>(key: string, initial: T, options?: SyncedStateOptions): Ref<T>
}

// @hamur/adapter-vue/adapter
declare module "@hamur/adapter-vue/adapter" {
  const _default: import("hamur/adapter").Adapter
  export { _default as default }
}

// @hamur/adapter-vue/diagnostics
declare module "@hamur/adapter-vue/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E4101: {
      readonly title: "A Vue <style> block has a lang the adapter does not support"
      readonly message: '<style lang="{lang}"> is not supported ({supported})'
      readonly cause: "A `<style>` block of a Vue component has a `lang` that the adapter does not compile."
      readonly fix: "Use one of `css`, `postcss`, `scss`, `sass`, `less`, `styl` or `stylus`."
    }
    readonly HAMUR_E4102: {
      readonly title: "A Vue <style> block needs the @hamur/css module"
      readonly message: '<style lang="{lang}"> needs the @hamur/css module: install @hamur/css and {preprocessed} and add css() to use in hamur.config.ts'
      readonly cause: 'A Vue `<style lang="…">` needs a preprocessor, and `css()` is not in `use`.'
      readonly fix: "Install `@hamur/css` and the preprocessor the message names, and add `css()` to `use`."
    }
    readonly HAMUR_E4103: {
      readonly title: "A Vue <style src> file is not found"
      readonly message: '<style src="{style}"> was not found (looked for {file})'
      readonly cause: 'A `<style src="…">` of a Vue component names a file that does not exist. The message names the path it looked for.'
      readonly fix: "Fix the path, or create the file."
    }
    readonly HAMUR_E4104: {
      readonly title: "A Vue hook or component of Hamur is used outside a Hamur app"
      readonly message: "{name} must be used inside a Hamur app"
      readonly cause: "A composable (`useRoute`, `useData`, `useHead`, …) of `@hamur/adapter-vue`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Vue tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there."
      readonly fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`."
    }
    readonly HAMUR_E4105: {
      readonly title: "A Vue Link to a named route is rendered in an island"
      readonly message: 'Link to the route "{name}" cannot render in an island; give it a path'
      readonly cause: "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path."
      readonly fix: 'Give the `Link` a path, such as `to="/posts/1"`.'
    }
  }
}

// @hamur/adapter-vue/markdown
declare module "@hamur/adapter-vue/markdown" {
  export const MarkdownRenderer: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      value: {
        type: PropType<MarkdownRendererProps["value"]>
        required: true
      }
      components: {
        type: PropType<Record<string, Component> | false>
        default: undefined
      }
      raw: {
        type: PropType<(html: string) => string>
        default: undefined
      }
    }>,
    () =>
      | import("vue").VNode<
          import("vue").RendererNode,
          import("vue").RendererElement,
          {
            [key: string]: any
          }
        >
      | null,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        value: {
          type: PropType<MarkdownRendererProps["value"]>
          required: true
        }
        components: {
          type: PropType<Record<string, Component> | false>
          default: undefined
        }
        raw: {
          type: PropType<(html: string) => string>
          default: undefined
        }
      }>
    > &
      Readonly<{}>,
    {
      components: false | Record<string, Component>
      raw: (html: string) => string
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
    components?: Record<string, Component> | false
  }
  interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, Component>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-vue/markdown-tree
declare module "@hamur/adapter-vue/markdown-tree" {
  type Components = Record<string, Component>
  export const MarkdownTree: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      value: {
        type: PropType<MarkdownTreeProps["value"]>
        required: true
      }
      components: {
        type: PropType<Components>
        default: undefined
      }
      raw: {
        type: PropType<(html: string) => string>
        default: undefined
      }
    }>,
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        value: {
          type: PropType<MarkdownTreeProps["value"]>
          required: true
        }
        components: {
          type: PropType<Components>
          default: undefined
        }
        raw: {
          type: PropType<(html: string) => string>
          default: undefined
        }
      }>
    > &
      Readonly<{}>,
    {
      components: Components
      raw: (html: string) => string
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, Component>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-vue/error-page
declare module "@hamur/adapter-vue/error-page" {
  export { default } from "./src/components/DefaultErrorPage.vue"
}

// @hamur/adapter-vue/runtime/server
declare module "@hamur/adapter-vue/runtime/server" {
  export function clientComponent(): Component
  export function render(ctx: RenderContext): Promise<RenderResult>
  export function renderComponent(
    component: unknown,
    props: Record<string, unknown>,
    ctx: ComponentRenderContext,
  ): Promise<{
    html: string
  }>
  export function serverComponent(name: string, component: Component): Component
}

// @hamur/adapter-vue/runtime/client
declare module "@hamur/adapter-vue/runtime/client" {
  export function clientComponent(
    load: () => Promise<
      | Component
      | {
          default: Component
        }
    >,
  ): Component
  export function hydrate(ctx: ClientContext): Promise<void>
  export function installKeepAlive(module: typeof import("./src/keepalive.ts")): void
  export function islandErrorHandler(app: ClientContext["app"], el: Element): NonNullable<AppConfig["errorHandler"]>
  export function mount(ctx: ClientContext): Promise<void>
  export function rootErrorHandler(app: ClientContext["app"]): NonNullable<AppConfig["errorHandler"]>
  export function update(ctx: ClientContext): Promise<void>
}

// @hamur/adapter-vue/runtime/component/client
declare module "@hamur/adapter-vue/runtime/component/client" {
  export function serverComponent(name: string): Component
}

// @hamur/adapter-vue/runtime/component/server
declare module "@hamur/adapter-vue/runtime/component/server" {
  export function serverComponent(name: string, component: Component): Component
}

// @hamur/adapter-vue/runtime/keepalive
declare module "@hamur/adapter-vue/runtime/keepalive" {
  export interface KeepAliveBase {
    KeepAlive: typeof KeepAlive
    defineComponent: typeof defineComponent
    h: typeof h
    provide: typeof provide
    shallowReactive: typeof shallowReactive
    shallowRef: typeof shallowRef
    watchEffect: typeof watchEffect
    RouteKey: InjectionKey<RouteValue>
    DataKey: InjectionKey<ShallowRef<Record<string, unknown>>>
    ReadsKey: InjectionKey<ShallowRef<Record<string, unknown> | undefined>>
    routeValue: typeof routeValue
    dataOf: typeof dataOf
    readsOf: typeof readsOf
  }
  export type KeptOutlet = (
    item: {
      kept?: KeptUnit[]
    },
    below: RenderEntry | undefined,
    child: VNode | undefined,
    source: () => Source,
  ) => VNode
  type Source = Pick<RenderContext | ClientContext, "route" | "tree"> &
    Pick<RenderContext, "app" | "head"> &
    Partial<Pick<RenderContext, "payload" | "baseURL">> &
    Pick<RenderContext, "href"> & {
      navigator?: unknown
    }
  export function createKeptOutlet({
    KeepAlive,
    defineComponent,
    h,
    provide,
    shallowReactive,
    shallowRef,
    watchEffect,
    RouteKey,
    DataKey,
    ReadsKey,
    routeValue,
    dataOf,
    readsOf,
  }: KeepAliveBase): KeptOutlet
  const dataOf: (ctx: Source) => Record<string, unknown>
  const readsOf: (ctx: Source) => Record<string, unknown> | undefined
  function routeValue(
    ctx: Pick<RenderContext, "route"> & Partial<Pick<RenderContext, "app" | "payload" | "tree">>,
  ): RouteValue
}

// @hamur/adapter-vue/runtime/island
declare module "@hamur/adapter-vue/runtime/island" {
  export function hydrateIsland(
    el: Element,
    component: unknown,
    props: Record<string, unknown>,
    ctx: IslandContext,
  ): Promise<void>
  export function mountIsland(
    el: Element,
    component: unknown,
    props: Record<string, unknown>,
    ctx: IslandContext,
  ): Promise<void>
  export function unmountIsland(el: Element): void
  export function updateIsland(el: Element, props: Record<string, unknown>): Promise<void> | void
}

// @hamur/adapter-vue/jsx-runtime
declare module "@hamur/adapter-vue/jsx-runtime" {
  export { Fragment } from "vue"
  type Props = Record<string, unknown> & {
    children?: unknown
  }
  export function jsx(type: VNodeTypes, props: Props, key?: unknown): VNode
  export function jsxDEV(type: VNodeTypes, props: Props, key?: unknown): VNode
  export function jsxs(type: VNodeTypes, props: Props, key?: unknown): VNode
}

// @hamur/adapter-vue/jsx-dev-runtime
declare module "@hamur/adapter-vue/jsx-dev-runtime" {
  export { Fragment } from "vue"
  type Props = Record<string, unknown> & {
    children?: unknown
  }
  export function jsx(type: VNodeTypes, props: Props, key?: unknown): VNode
  export function jsxDEV(type: VNodeTypes, props: Props, key?: unknown): VNode
  export function jsxs(type: VNodeTypes, props: Props, key?: unknown): VNode
}
