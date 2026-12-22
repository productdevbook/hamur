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
  type RefreshCall = (target?: string | readonly string[] | HandlerReference, input?: unknown) => Promise<void>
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
  export function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): Readonly<Signal<RouteLoaderData<T>>>
  export function useDeferred<T>(promise: T): Readonly<Signal<Awaited<T>>>
  export function useError(): Readonly<Signal<ErrorPageProps | undefined>>
  export function useFetch<T = unknown, R = T, D = undefined>(
    url: string,
    options?: QwikFetchOptions<T, R, D>,
  ): Readonly<QwikAsyncData<T, D>>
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
  export function useRouteData<N extends RouteDataName>(name: N): Readonly<Signal<RouteDataOf<N>>>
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

// @hamur/adapter-qwik/diagnostics
declare module "@hamur/adapter-qwik/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E4701: {
      readonly title: "The installed Qwik is outside the supported range"
      readonly message: "@hamur/adapter-qwik supports @qwik.dev/core {range}: {version} is installed in {rootDir}. Install it with: bun add @qwik.dev/core@{range}"
      readonly cause: "The `@qwik.dev/core` in the app is of a version the adapter does not support."
      readonly fix: "Run the `bun add` command of the message."
    }
    readonly HAMUR_E4702: {
      readonly title: "The app lists @builder.io/qwik, which is Qwik 1"
      readonly message: "@hamur/adapter-qwik supports Qwik 2 (@qwik.dev/core); @builder.io/qwik is Qwik 1. Move the components with bunx @qwik.dev/core@{range} migrate-v2 and remove @builder.io/qwik"
      readonly cause: "The app's `dependencies` or `devDependencies` hold `@builder.io/qwik`, the package of Qwik 1."
      readonly fix: "Run `bunx @qwik.dev/core@<range> migrate-v2` as the message says, then remove `@builder.io/qwik`."
    }
    readonly HAMUR_E4703: {
      readonly title: "The Qwik optimizer reports errors in a file"
      readonly message: "The Qwik optimizer reports errors:\n{errors}"
      readonly cause: "The Qwik optimizer found an error in a component file, as a value a `$` function cannot capture."
      readonly fix: "Fix each error the message lists."
    }
    readonly HAMUR_E4704: {
      readonly title: "A Qwik client file uses server$"
      readonly message: "{file}: server$ is Qwik Router's; call a handler through #server instead"
      readonly cause: "A file that goes to the browser calls `server$`, which belongs to Qwik Router and which Hamur does not provide."
      readonly fix: "Move the work into a handler under `server/` and call it through `#server`."
    }
    readonly HAMUR_E4705: {
      readonly title: "The default export of a Qwik page, layout or error page is not a component$"
      readonly message: "{file}: the default export of a Qwik {kind} must be a component$ (found: {found})"
      readonly cause: "A page, layout or error page of a Qwik app default-exports something other than the result of `component$`."
      readonly fix: "Wrap the default export in `component$`."
    }
    readonly HAMUR_E4706: {
      readonly title: "A Qwik app builds with a single or inline client bundle"
      readonly message: '@hamur/adapter-qwik: build.clientBundle {value} cannot build a Qwik app: each segment is a chunk of its own, loaded on its first event. Set build.clientBundle to "split"'
      readonly cause: '`build.clientBundle` is `"single"` or `"inline"`, which join the chunks that Qwik loads one by one.'
      readonly fix: 'Set `build.clientBundle` to `"split"`.'
    }
    readonly HAMUR_E4707: {
      readonly title: "A Qwik hook of Hamur is used outside a Hamur app"
      readonly message: "{name} must be called inside a Hamur app"
      readonly cause: "A hook of `@hamur/adapter-qwik` (`useRoute`, `useData`, `useHead`, …) runs in a `component$` that Hamur did not render, so the app's context is not there."
      readonly fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`."
    }
    readonly HAMUR_E4708: {
      readonly title: "A Qwik Link to a named route is rendered where the app has no route table"
      readonly message: '@hamur/adapter-qwik: the route "{name}" cannot be linked to where the app has no route table'
      readonly cause: "A `Link` with `{ name, params }` renders in an island or in a component rendered alone, which has no route table to turn the name into a path."
      readonly fix: 'Give the `Link` a path, such as `to="/posts/1"`.'
    }
    readonly HAMUR_E4709: {
      readonly title: "A Qwik useHead() receives a titleTemplate that is a function"
      readonly message: "@hamur/adapter-qwik: useHead({{ titleTemplate }}) got a function, which the page cannot carry to the browser; use a string with %s"
      readonly cause: "Qwik resumes the page in the browser from what the server wrote into it, and a function cannot be written there, so the browser would have no `titleTemplate`."
      readonly fix: 'Write `titleTemplate` as a string with `%s` where the page\'s title goes, such as `"%s · Site"`.'
    }
    readonly HAMUR_E4710: {
      readonly title: "@hamur/adapter-qwik/manifest is imported outside a Hamur build"
      readonly message: "@hamur/adapter-qwik/manifest is written by the adapter's build plugin; import it only from code that Hamur builds"
      readonly cause: "The module stands in for the client build's map of Qwik symbols to chunks, which the adapter's build plugin writes; code that runs without that build, such as a script run with `bun`, gets the stand-in."
      readonly fix: "Import it only from code that `hamur build` or `hamur dev` builds."
    }
    readonly HAMUR_E4711: {
      readonly title: "Qwik's Catch or Pending is used in a render that sends no script"
      readonly message: "Qwik's Catch or Pending {where} needs its inline script, which {output} does not send; use ErrorBoundary or Await of @hamur/adapter-qwik"
      readonly cause: "A page with `meta.scripts: false`, or a component rendered alone such as a mail template, sends no `<script>`, and Qwik's own `Catch` and `Pending` show what they caught or waited for only through an inline script."
      readonly fix: "Use `ErrorBoundary` or `Await` of `@hamur/adapter-qwik`, which render in place."
    }
    readonly HAMUR_E4712: {
      readonly title: "A Qwik page's data holds a value Qwik cannot serialize"
      readonly message: "@hamur/adapter-qwik: the data of {pathname} holds {kind} at {path}, which Qwik cannot serialize into the page; return plain objects, arrays, primitives, Date, URL, Map or Set from the loader or the handler"
      readonly cause: "Qwik writes the page's data into the HTML to resume it in the browser, and the loader, or a handler the page reads, returned a class instance, a function or a symbol, which Qwik cannot write."
      readonly fix: "Return plain objects, arrays, primitives, `Date`, `URL`, `Map` or `Set` from the loader or the handler."
    }
  }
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
