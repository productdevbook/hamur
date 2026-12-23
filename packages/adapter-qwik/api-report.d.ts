// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/adapter-qwik
declare module "@hamur/adapter-qwik" {
  export const Announcer: import("@qwik.dev/core/public.js").Component<unknown>
  export function Await(props: AwaitProps): JSXOutput
  export interface AwaitProps {
    value?: unknown
    fallback?: JSXOutput
    children?: JSXOutput
  }
  export const BodyAttrs: import("@qwik.dev/core/public.js").Component<HeadAttrsProps>
  export const ClientOnly: import("@qwik.dev/core/public.js").Component<{
    fallback?: JSXOutput
  }>
  export { DataOf } from "hamur/app"
  export const DevOnly: import("@qwik.dev/core/public.js").Component<{
    fallback?: JSXOutput
  }>
  export function ErrorBoundary(
    props: ErrorBoundaryProps & {
      children?: JSXChildren
      key?: string | number | null
    },
  ): JSXOutput
  export interface ErrorBoundaryFallbackProps {
    error: Error & {
      digest?: string
    }
    reset: QRL<() => void>
  }
  export interface ErrorBoundaryProps {
    fallback: Component<ErrorBoundaryFallbackProps>
  }
  export function Form<N extends string = string>(props: JsxProps<FormProps<N>>): JSXOutput
  interface FormBaseProps {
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
    Omit<PropsOf<"form">, keyof FormBaseProps | "action" | "method" | "children"> &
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
  type HeadAttrsProps = Record<string, string>
  export const HeadLink: import("@qwik.dev/core/public.js").Component<
    {
      [x: string]: string | undefined
    } & {
      key?: string
      tagPriority?: import("hamur/app").TagPriority
    } & {
      tagPosition?: import("hamur/app").TagPosition
    }
  >
  export const HeadMeta: import("@qwik.dev/core/public.js").Component<
    {
      [x: string]: string | undefined
    } & {
      key?: string
      tagPriority?: import("hamur/app").TagPriority
    }
  >
  export const HeadScript: import("@qwik.dev/core/public.js").Component<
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
  export const HeadStyle: import("@qwik.dev/core/public.js").Component<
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
  export const HeadTitle: import("@qwik.dev/core/public.js").Component<{
    title: string
    template?: string
  }>
  export const HtmlAttrs: import("@qwik.dev/core/public.js").Component<HeadAttrsProps>
  export const HttpHeader: import("@qwik.dev/core/public.js").Component<{
    name: string
    value: string
  }>
  export const HttpStatusCode: import("@qwik.dev/core/public.js").Component<{
    code: number
    text?: string
  }>
  export function Island(props: IslandProps): JSXOutput
  export interface IslandProps {
    component: IslandComponent
    props?: Record<string, unknown>
    on?: IslandOn
  }
  type JsxProps<P> = P & {
    key?: string | number | null
    children?: JSXChildren
  }
  export const Link: <T extends string = string>(
    props: JsxProps<LinkProps<T>>,
    key: string | null,
    flags: number,
  ) => JSXOutput
  interface LinkBaseProps extends HamurLinkProps {
    replace?: boolean
    prefetch?: boolean
    prefetchOn?: PrefetchOn
    prefetchDelay?: number
    href?: never
    noPrefetch?: never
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
    class?: ClassList
  }
  export type LinkProps<T extends string = string> = LinkBaseProps &
    Omit<PropsOf<"a">, keyof LinkBaseProps | "href" | "children"> & {
      to: CheckedTarget<T> | RouteLocation
    }
  export const LoadingIndicator: import("@qwik.dev/core/public.js").Component<LoadingIndicatorProps>
  export interface LoadingIndicatorProps {
    color?: string
    errorColor?: string
    height?: number
    duration?: number
    throttle?: number
  }
  export type MarkdownPage = NonNullable<RenderEntry["markdownPage"]>
  export const Navigate: <T extends string = string>(
    props: JsxProps<NavigateProps<T>>,
    key: string | null,
    flags: number,
  ) => JSXOutput
  export interface NavigateProps<T extends string = string> {
    to: CheckedTarget<T, false> | RouteLocation
    replace?: boolean
    state?: NavigateOptions["state"]
  }
  export const Outlet: Component<OutletProps>
  export interface OutletProps {
    name?: string
    context?: unknown
  }
  export interface QwikAction<I, O> extends Readonly<ActionSnapshot<O>> {
    readonly run: QRL<ActionRunner<I, O>["run"]>
    readonly reset: QRL<() => Promise<void>>
  }
  export interface QwikActionOptions<O> {
    initial?: ActionValue<O>
    instance?: string | number
    refresh?: boolean
    onSuccess?: QRL<(value: ActionValue<O>) => void>
    onError?: QRL<(error: HamurError) => void>
  }
  export interface QwikAsyncData<T, D = undefined> {
    readonly data: T | D
    readonly error: HamurError | undefined
    readonly status: AsyncDataStatus
    readonly pending: boolean
    readonly refresh: QRL<() => Promise<void>>
    readonly clear: QRL<() => Promise<void>>
  }
  export interface QwikAsyncDataOptions<T = unknown, R = T, D = T> {
    server?: boolean
    lazy?: boolean
    immediate?: boolean
    dedupe?: "cancel" | "defer"
    pick?: readonly string[]
    default?: QRL<() => D>
    transform?: QRL<(value: R) => T | Promise<T>>
  }
  export interface QwikBlocker {
    state: "unblocked" | "blocked" | "proceeding"
    location?: ResolvedRoute
    proceed: QRL<() => void>
    reset: QRL<() => void>
  }
  export interface QwikBlockerOptions {
    shouldBlock: QRL<ShouldBlock>
    beforeUnload?: boolean
  }
  export type QwikCookieOptions<T = string> = Omit<UseCookieOptions<T>, "app" | "encode" | "decode">
  export type QwikFetchOptions<T = unknown, R = T, D = T> = FetchOptions &
    QwikAsyncDataOptions<T, R, D> & {
      key?: string
    }
  export type QwikForm<I, O> = HandlerFormInstance<I, O> & {
    for(key: string | number): HandlerFormInstance<I, O>
  }
  type QwikHeadInput = Omit<HeadInput, "titleTemplate"> & {
    titleTemplate?: string
  }
  export type QwikNavigation = Pick<NavigationState, "state" | "pending" | "to" | "requested" | "revalidation" | "type">
  export interface QwikRouter {
    navigate: QRL<RouterApi["navigate"]>
    replace: QRL<RouterApi["replace"]>
    back: QRL<RouterApi["back"]>
    forward: QRL<RouterApi["forward"]>
    prefetch: QRL<RouterApi["prefetch"]>
    refresh: QRL<RefreshCall>
    readonly revalidation: "idle" | "loading"
  }
  export type QwikSetSearch = QRL<
    (
      next: Search | ((prev: Search) => Search),
      options?: {
        replace?: boolean
      },
    ) => Promise<NavigationFailure | undefined>
  >
  export { Read } from "hamur/app"
  export { ReadContext } from "hamur/app"
  export { ReadInput } from "hamur/app"
  export { ReadSource } from "hamur/app"
  export { Reads } from "hamur/app"
  type RefreshCall = (
    target?: string | readonly string[] | ((...args: any[]) => unknown) | ReadonlyArray<(...args: any[]) => unknown>,
    input?: unknown,
  ) => Promise<void>
  export const RouteAnnouncer: import("@qwik.dev/core/public.js").Component<RouteAnnouncerProps>
  export interface RouteAnnouncerProps {
    politeness?: RouteAnnouncerPoliteness
    class?: string
    style?: string
  }
  type Search = RouteValue["search"]
  export const Time: import("@qwik.dev/core/public.js").Component<TimeProps>
  export type TimeProps = TimeInput & Omit<PropsOf<"time">, "dateTime" | keyof TimeInput>
  export const clearError: QRL<(options?: ClearErrorOptions) => Promise<void>>
  export { navigateTo } from "hamur/app"
  export { param } from "hamur/app"
  export { read } from "hamur/app"
  export { searchParam } from "hamur/app"
  export function setResponseStatus(status: number, statusText?: string): void
  export function transitionName(name: string): {
    style: {
      viewTransitionName: string
    }
  }
  export function useAction<I, O>(
    handler: QRL<Handler<I, O>>,
    options?: QwikActionOptions<O>,
  ): Readonly<QwikAction<I, O>>
  export function useApp(): AppContext
  export function useAsyncData<R, T = R, D = undefined>(
    key: string,
    handler: QRL<(ctx: ReadContext) => R | Promise<R>>,
    options?: QwikAsyncDataOptions<T, R, D>,
  ): Readonly<QwikAsyncData<T, D>>
  export function useBlocker(options: QRL<ShouldBlock> | QwikBlockerOptions): Readonly<QwikBlocker>
  export function useCookie<T = string>(
    name: string,
    options: QwikCookieOptions<T> & {
      default: () => T
    },
  ): Signal<T>
  export function useCookie<T = string>(name: string, options?: QwikCookieOptions<T>): Signal<T | undefined>
  export function useData<R extends Reads>(reads: R): Readonly<Signal<DataOf<R>>>
  export function useDeferred<T>(promise: T): Readonly<Signal<Awaited<T>>>
  export function useError(): Readonly<Signal<ErrorPageProps | undefined>>
  export function useFetch<T = unknown, R = T, D = undefined>(
    url: string,
    options?: QwikFetchOptions<T, R, D>,
  ): Readonly<QwikAsyncData<T, D>>
  export function useForm<I, O>(handler: QRL<Handler<I, O>>): QwikForm<I, O>
  export function useHead(input: QwikHeadInput | (() => QwikHeadInput)): void
  export function useHeadSafe(input: HeadSafeInput | (() => HeadSafeInput)): void
  export function useHydrated(): Readonly<Signal<boolean>>
  export { useId } from "@qwik.dev/core"
  export function useLayout(): Readonly<
    Signal<{
      name: string | false
      props: Record<string, unknown>
    }>
  >
  export function useLayoutSegment(slot?: string): Readonly<Signal<string | null>>
  export function useLayoutSegments(slot?: string): Readonly<Signal<string[]>>
  export function useLinkStatus(): {
    readonly pending: boolean
  }
  export function useMarkdownPage(): Readonly<{
    value: MarkdownPage | undefined
  }>
  export function useMatches(): Readonly<Signal<MatchedRoute[]>>
  export function useNavigation(): Readonly<StoreNavigation>
  export function useOutletContext<T = unknown>(): T
  export function usePreventNavigate(fn: QRL<NavigationBlocker>): void
  export function usePreviewMode(): PreviewMode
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
  ): Readonly<Signal<string>>
  export function useResponseHeader(name: string): [string | undefined, (value: string | undefined) => void]
  export function useRoute<N extends RouteName>(name: N): Readonly<RouteFor<N>>
  export function useRoute<N extends RouteName = never>(): Readonly<RouteFor<N>>
  export function useRoute(): Readonly<RouteValue>
  export function useRouter(): QwikRouter
  export function useSearch(): {
    value: Readonly<Signal<Search>>
    set: QwikSetSearch
  }
  export function useSearch<S>(select: QRL<(search: Search) => S>): {
    value: Readonly<Signal<S>>
    set: QwikSetSearch
  }
  export function useSeoMeta(input: SeoMetaInput | (() => SeoMetaInput)): void
  export function useState<T>(key: StateKey<T>): Signal<T>
  export function useState<T = unknown>(key: string, init?: T | (() => T)): Signal<T>
}

// @hamur/adapter-qwik/adapter
declare module "@hamur/adapter-qwik/adapter" {
  export const QWIK_RANGE = "2.0.0-rc.6"
  export function assertQwik(rootDir: string): void
  const _default: import("hamur/adapter").Adapter
  export { _default as default }
}

// @hamur/adapter-qwik/markdown
declare module "@hamur/adapter-qwik/markdown" {
  type Components = NonNullable<MarkdownTreeProps["components"]>
  type MarkdownComponent = FunctionComponent<any> | ((props: any, key: string | null, flags: number) => JSXOutput)
  export function MarkdownRenderer({ value, components: given, raw }: MarkdownRendererProps): JSXOutput
  export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
    components?: Components | false
  }
  interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, MarkdownComponent>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-qwik/markdown-tree
declare module "@hamur/adapter-qwik/markdown-tree" {
  type MarkdownComponent = FunctionComponent<any> | ((props: any, key: string | null, flags: number) => JSXOutput)
  export function MarkdownTree({ value, components: given, raw }: MarkdownTreeProps): JSXOutput
  export interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, MarkdownComponent>
    raw?: (html: string) => string
  }
}

// @hamur/adapter-qwik/client
declare module "@hamur/adapter-qwik/client" {
  export function hydrate(ctx: ClientContext): Promise<void>
  export function mount(ctx: ClientContext): Promise<void>
  export function preloadUpdateHandler(root: ParentNode, doc?: Document): void
  export function update(ctx: ClientContext): Promise<void>
  export function updateHandlerChunks(root: ParentNode, baseURI: string): string[]
}

// @hamur/adapter-qwik/server
declare module "@hamur/adapter-qwik/server" {
  export function render(ctx: RenderContext): Promise<RenderResult>
  export function renderComponent(
    component: unknown,
    props: Record<string, unknown>,
    ctx: ComponentRenderContext,
  ): Promise<{
    html: string
  }>
}

// @hamur/adapter-qwik/dev
declare module "@hamur/adapter-qwik/dev" {
  export function registerSymbols(entries: Record<string, unknown>): void
}

// @hamur/adapter-qwik/manifest
declare module "@hamur/adapter-qwik/manifest" {
  export interface QwikSymbolManifest {
    manifestHash: string
    mapping: Record<string, string>
  }
  export const manifest: QwikSymbolManifest
  export const publicPath: string
}

// @hamur/adapter-qwik/component/server
declare module "@hamur/adapter-qwik/component/server" {
  export function clientComponent(name: string): (props: Record<string, unknown>) => JSXOutput
  export function serverComponent(name: string, component: unknown): (props: Record<string, unknown>) => JSXOutput
}

// @hamur/adapter-qwik/component/client
declare module "@hamur/adapter-qwik/component/client" {
  type Load = () => Promise<{
    default: unknown
  }>
  export function clientComponent(load: Load): (props: Record<string, unknown>) => JSXOutput
  export function serverComponent(name: string): (props: Record<string, unknown>) => JSXOutput
}
