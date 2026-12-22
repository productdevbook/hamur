// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/adapter-angular
declare module "@hamur/adapter-angular" {
  export interface AngularSetup {
    providers: Array<Provider | EnvironmentProviders>
    readonly injector: EnvironmentInjector | undefined
  }
  export class Announcer {
    protected readonly politeId: string
    protected readonly assertiveId: string
    private readonly store
    private readonly state
    protected readonly regions: Signal<{
      polite: string
      assertive: string
    }>
    private readonly polite
    private readonly assertive
    constructor()
  }
  export { AnnouncerPoliteness } from "hamur/adapter"
  type AriaCurrent = "page" | "step" | "location" | "date" | "time" | "true"
  export interface AsyncDataResource<T, D = undefined> extends Resource<T | D> {
    refresh(): Promise<void>
    clear(): void
  }
  export { Blocker } from "hamur/adapter"
  export { BlockerArgs } from "hamur/adapter"
  export { DataOf } from "hamur/app"
  export class DefaultErrorPage {
    readonly error: import("@angular/core/types/core").InputSignal<ErrorPageProps>
    readonly clearError: import("@angular/core/types/core").InputSignal<(() => void) | undefined>
  }
  export class DevOnly {
    constructor()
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
  export class Form {
    readonly action: import("@angular/core/types/core.js").InputSignalWithTransform<
      FormAction | undefined,
      FormAction | undefined
    >
    readonly method: import("@angular/core/types/core.js").InputSignal<"get" | "post" | undefined>
    readonly encType: import("@angular/core/types/core.js").InputSignal<
      "application/x-www-form-urlencoded" | "multipart/form-data" | undefined
    >
    readonly replace: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly reset: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly reloadDocument: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly refresh: import("@angular/core/types/core.js").InputSignalWithTransform<boolean | undefined, unknown>
    readonly restore: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly instance: import("@angular/core/types/core.js").InputSignal<string | number | undefined>
    readonly scroll: import("@angular/core/types/core.js").InputSignalWithTransform<boolean | undefined, unknown>
    readonly keepFocus: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly viewTransition: import("@angular/core/types/core.js").InputSignal<ViewTransitionCall | undefined>
    private readonly app
    private readonly route
    private readonly router
    private readonly resolve
    private readonly status
    private readonly element
    protected readonly methodAttribute: Signal<"get" | "post">
    protected readonly target: Signal<string | undefined>
    protected readonly navigation: Signal<{
      "data-hamur-scroll": string | undefined
      "data-hamur-keepfocus": string | undefined
      "data-hamur-view-transition": string | undefined
    }>
    private readonly posts
    constructor()
    private enhanceOptions
    private post
    protected flag(value: boolean): "" | null
  }
  type FormAction = string | RouteLocation | FormHandler
  type FormHandler = Handler<any, any>
  abstract class HostWriter {
    protected readonly host: HTMLElement
    protected readonly renderer: Renderer2
    private readonly appRef
    private readonly injector
    private readonly destroyRef
    protected append(template: TemplateRef<unknown>, into?: Element): void
  }
  export interface InjectActionResult<I, O> {
    readonly run: ActionRunner<I, O>["run"]
    readonly state: Signal<ActionValue<O> | undefined>
    readonly pending: Signal<boolean>
    readonly error: Signal<HamurError | undefined>
    readonly failure: Signal<FailureOf<O> | undefined>
    reset(): void
  }
  export interface InjectAsyncDataOptions<T = unknown, R = T, K extends keyof T & string = never, D = T> extends Omit<
    AsyncDataOptions<T, R, D>,
    "pick"
  > {
    watch?: ReadonlyArray<() => unknown> | false
    getCachedData?: GetCachedData<NoInfer<T>>
    pick?: readonly K[]
  }
  export interface InjectFetchOptions<T = unknown, R = T, K extends keyof T & string = never, D = T>
    extends FetchRequest, InjectAsyncDataOptions<T, R, K, D> {
    key?: string
  }
  export interface InjectFormInstance<I, O> {
    readonly fields: FieldsOf<I>
    readonly pending: Signal<boolean>
    readonly result: Signal<O | undefined>
  }
  export interface InjectFormResult<I, O> extends InjectFormInstance<I, O> {
    for(key: string | number): InjectFormInstance<I, O>
  }
  type Input<T> = T | (() => T)
  export class Island extends HostWriter implements OnChanges, OnInit {
    readonly component: import("@angular/core/types/core.js").InputSignal<
      IslandComponent<import("hamur/adapter").IslandLibraryName> | Type<unknown>
    >
    readonly props: import("@angular/core/types/core.js").InputSignal<Record<string, unknown> | undefined>
    readonly on: import("@angular/core/types/core.js").InputSignal<IslandOn | undefined>
    readonly fallback: import("@angular/core/types/core.js").InputSignal<TemplateRef<unknown> | undefined>
    readonly persist: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly persistProps: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    private readonly app
    private readonly id
    private readonly tasks
    private readonly fail
    private readonly server
    private readonly element
    constructor()
    ngOnChanges(): void
    ngOnInit(): void
    private writeForeign
  }
  export class Link<T extends string = string> {
    readonly to: InputSignal<CheckedTarget<T> | RouteLocation>
    readonly replace: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly prefetch: import("@angular/core/types/core.js").InputSignalWithTransform<boolean | undefined, unknown>
    readonly prefetchOn: InputSignal<PrefetchOn | undefined>
    readonly prefetchDelay: import("@angular/core/types/core.js").InputSignalWithTransform<number | undefined, unknown>
    readonly viewTransition: InputSignal<ViewTransitionCall | undefined>
    readonly query: InputSignal<Query | undefined>
    readonly state: InputSignal<Record<string, unknown> | undefined>
    readonly relative: InputSignal<"route" | undefined>
    readonly mask: InputSignal<string | undefined>
    readonly unmaskOnReload: import("@angular/core/types/core.js").InputSignalWithTransform<
      boolean | undefined,
      unknown
    >
    readonly activeClass: InputSignal<string | undefined>
    readonly exactActiveClass: InputSignal<string | undefined>
    readonly pendingClass: InputSignal<string | undefined>
    readonly prefetchedClass: InputSignal<string | undefined>
    readonly ariaCurrentValue: InputSignal<AriaCurrent>
    readonly external: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly noRel: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly scroll: import("@angular/core/types/core.js").InputSignalWithTransform<boolean | undefined, unknown>
    readonly keepFocus: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly beforeNavigate: import("@angular/core/types/_api-chunk.js").OutputEmitterRef<Navigation>
    private readonly app
    private readonly route
    private readonly resolve
    private readonly baseURL
    private readonly element
    private readonly rel
    private readonly target
    private readonly given
    private readonly defaults
    private readonly classNames
    private readonly linked
    private readonly matched
    readonly href: Signal<string>
    protected readonly ariaCurrent: Signal<string | undefined>
    protected readonly keepFocusValue: Signal<"" | undefined>
    protected readonly classes: Signal<string>
    private readonly attrs
    constructor()
    protected attr(name: string): string | undefined
  }
  export { LinkDefaults } from "hamur/adapter"
  export { LinkSlot } from "hamur/adapter"
  export class LoadingIndicator implements OnInit {
    readonly color: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly errorColor: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly height: import("@angular/core/types/core.js").InputSignal<number | undefined>
    readonly duration: import("@angular/core/types/core.js").InputSignal<number | undefined>
    readonly throttle: import("@angular/core/types/core.js").InputSignal<number | undefined>
    readonly estimatedProgress: import("@angular/core/types/core.js").InputSignal<
      ((duration: number, elapsed: number) => number) | undefined
    >
    private readonly injector
    private readonly element
    ngOnInit(): void
  }
  export { LoadingIndicatorOptions } from "hamur/adapter"
  export { LoadingIndicatorProps } from "hamur/adapter"
  export { MatchedRoute } from "hamur/adapter"
  export class Navigate<T extends string = string> implements OnInit {
    readonly to: import("@angular/core/types/core").InputSignal<T | RouteLocation>
    readonly replace: import("@angular/core/types/core").InputSignalWithTransform<boolean, unknown>
    readonly state: import("@angular/core/types/core").InputSignal<Record<string, unknown> | undefined>
    constructor()
    ngOnInit(): void
  }
  export { NavigateOptions } from "hamur/adapter"
  export { Navigation } from "hamur/adapter"
  export { NavigationState } from "hamur/adapter"
  export class Outlet implements OnInit {
    readonly name: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly context: import("@angular/core/types/core.js").InputSignal<unknown>
    private readonly tree
    private readonly fail
    private readonly raiseAbove
    private readonly app
    private readonly payload
    private readonly route
    private readonly above
    private readonly owner
    private readonly injector
    private readonly container
    private readonly pageContext
    private readonly tasks
    private readonly warned
    private shown
    private readonly pages
    private started
    private shownCount
    private readonly view
    private readonly value
    private readonly slotTree
    private readonly slotRoute
    constructor()
    ngOnInit(): void
    private units
    private apply
    private page
    private dropPages
    private dropShown
    private entry
    private show
    private place
    private failed
    private wait
    private raise
    private answer
    private clear
    private setInputs
  }
  type Query = (prev: never) => Record<string, unknown>
  export { Read } from "hamur/app"
  export { ReadContext } from "hamur/app"
  export { ReadInput } from "hamur/app"
  export { ReadSource } from "hamur/app"
  export { Reads } from "hamur/app"
  export class RouteAnnouncer {
    readonly politeness: import("@angular/core/types/core.js").InputSignal<RouteAnnouncerPoliteness | undefined>
    protected readonly id: string
    private readonly store
    private readonly state
    private readonly element
    private readonly styled
    private readonly key
    private readonly tick
    protected readonly message: Signal<string>
    protected readonly live: Signal<RouteAnnouncerPoliteness>
    protected readonly role: Signal<"alert" | "status" | undefined>
    protected readonly owner: Signal<boolean>
    constructor()
  }
  export { RouteAnnouncerPoliteness } from "hamur/adapter"
  export { RouteDataName } from "hamur/adapter"
  export { RouteDataOf } from "hamur/adapter"
  export { RouteValue } from "hamur/adapter"
  export { RouterApi } from "hamur/adapter"
  type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
  export class ServerIsland extends HostWriter implements OnInit {
    readonly name: import("@angular/core/types/core.js").InputSignal<string>
    readonly props: import("@angular/core/types/core.js").InputSignal<Record<string, unknown> | undefined>
    readonly fallback: import("@angular/core/types/core.js").InputSignal<TemplateRef<unknown> | undefined>
    private readonly app
    private readonly id
    private readonly tasks
    private readonly fail
    private readonly server
    private readonly kept
    constructor()
    ngOnInit(): void
  }
  type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">
  export { SnapshotOptions } from "hamur/adapter"
  export class Time {
    readonly datetime: import("@angular/core/types/core.js").InputSignal<string | number | Date>
    readonly locale: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly timeZone: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly relative: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly relativeInterval: import("@angular/core/types/core.js").InputSignalWithTransform<
      number | undefined,
      unknown
    >
    readonly calendar: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly dayPeriod: import("@angular/core/types/core.js").InputSignal<"long" | "narrow" | "short" | undefined>
    readonly numberingSystem: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly dateStyle: import("@angular/core/types/core.js").InputSignal<
      "full" | "long" | "medium" | "short" | undefined
    >
    readonly timeStyle: import("@angular/core/types/core.js").InputSignal<
      "full" | "long" | "medium" | "short" | undefined
    >
    readonly hourCycle: import("@angular/core/types/core.js").InputSignal<"h11" | "h12" | "h23" | "h24" | undefined>
    readonly hour12: import("@angular/core/types/core.js").InputSignalWithTransform<boolean | undefined, unknown>
    readonly localeMatcher: import("@angular/core/types/core.js").InputSignal<"best fit" | "lookup" | undefined>
    readonly formatMatcher: import("@angular/core/types/core.js").InputSignal<"basic" | "best fit" | undefined>
    readonly weekday: import("@angular/core/types/core.js").InputSignal<"long" | "narrow" | "short" | undefined>
    readonly era: import("@angular/core/types/core.js").InputSignal<"long" | "narrow" | "short" | undefined>
    readonly year: import("@angular/core/types/core.js").InputSignal<"2-digit" | "numeric" | undefined>
    readonly month: import("@angular/core/types/core.js").InputSignal<
      "2-digit" | "long" | "narrow" | "numeric" | "short" | undefined
    >
    readonly day: import("@angular/core/types/core.js").InputSignal<"2-digit" | "numeric" | undefined>
    readonly hour: import("@angular/core/types/core.js").InputSignal<"2-digit" | "numeric" | undefined>
    readonly minute: import("@angular/core/types/core.js").InputSignal<"2-digit" | "numeric" | undefined>
    readonly second: import("@angular/core/types/core.js").InputSignal<"2-digit" | "numeric" | undefined>
    readonly fractionalSecondDigits: import("@angular/core/types/core.js").InputSignalWithTransform<
      1 | 2 | 3 | undefined,
      unknown
    >
    readonly timeZoneName: import("@angular/core/types/core.js").InputSignal<
      "long" | "longGeneric" | "longOffset" | "short" | "shortGeneric" | "shortOffset" | undefined
    >
    private readonly app
    private readonly route
    private readonly now
    private readonly props
    protected readonly view: import("@angular/core/types/_chrome_dev_tools_performance-chunk.js").Signal<
      import("hamur/adapter").TimeView
    >
    private readonly interval
    constructor()
  }
  type Unkeyed<O, X> = X extends {
    key: infer K extends string
  }
    ? Omit<O, K>
    : O
  export { UseBlockerOptions } from "hamur/adapter"
  export { UseLinkOptions } from "hamur/adapter"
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
  export { forbidden } from "hamur/app"
  export function injectAction<I, O>(
    fn: Handler<I, O>,
    options?: ActionOptions<O> & {
      instance?: string | number
    },
  ): InjectActionResult<I, O>
  export function injectAnnouncer({ politeness }?: { politeness?: AnnouncerPoliteness }): {
    message: Signal<string>
    politeness: Signal<AnnouncerPoliteness>
  } & AnnouncerActions
  export function injectApp(): AppContext
  export function injectAppUpdate(): {
    [K in keyof AppUpdateState]: Signal<AppUpdateState[K]>
  } & AppUpdateActions
  export function injectAsyncData<I, R, T = R, K extends keyof T & string = never, D = T>(
    fn: Handler<I, R>,
    input: NoInfer<I> | (() => NoInfer<I>) | undefined,
    options: InjectAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): AsyncDataResource<PickFrom<T, K>, D>
  export function injectAsyncData<I, R, T = R, K extends keyof T & string = never>(
    fn: Handler<I, R>,
    input?: NoInfer<I> | (() => NoInfer<I>),
    options?: InjectAsyncDataOptions<T, R, K, undefined>,
  ): AsyncDataResource<PickFrom<T, K>>
  export function injectAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
    key: string | (() => string),
    handler: AsyncDataHandler<R>,
    options: InjectAsyncDataOptions<T, R, K, D> & {
      default: () => D
    },
  ): AsyncDataResource<PickFrom<T, K>, D>
  export function injectAsyncData<R, T = R, K extends keyof T & string = never>(
    key: string | (() => string),
    handler: AsyncDataHandler<R>,
    options?: InjectAsyncDataOptions<T, R, K, undefined>,
  ): AsyncDataResource<PickFrom<T, K>>
  export function injectBlocker(options: ShouldBlock | UseBlockerOptions): Signal<Blocker>
  export function injectCookie<T = string>(
    name: string,
    options: Omit<UseCookieOptions<T>, "app"> & {
      default: () => T
    },
  ): WritableSignal<T>
  export function injectCookie<T = string>(
    name: string,
    options?: Omit<UseCookieOptions<T>, "app">,
  ): WritableSignal<T | undefined>
  export function injectData<R extends Reads>(reads: R): Signal<DataOf<R>>
  export function injectData<T = unknown>(...unknownRoute: UseDataArgs<T>): Signal<RouteLoaderData<T>>
  export function injectDeferred<T>(promise: PromiseLike<T> | T): Resource<Awaited<T>>
  export function injectError(): Signal<ErrorPageProps | null>
  export function injectFetch<
    U extends string,
    M extends string = "GET",
    K extends keyof FetchData<U, M> & string = never,
    D = undefined,
    B extends string | undefined = undefined,
  >(
    url: U | (() => U),
    options?: Unkeyed<InjectFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D>, FetchCheckedInput<U, M, B>> &
      FetchCall<U, M, B>,
  ): AsyncDataResource<PickFrom<FetchData<U, M>, K>, D>
  export function injectFetch<
    T = unknown,
    R = T,
    K extends keyof T & string = never,
    D = T,
    U extends string = string,
    M extends string = "GET",
    B extends string | undefined = undefined,
  >(
    url: U | (() => U),
    options: Unkeyed<InjectFetchOptions<T, R, K, D>, FetchCheckedInput<U, M, B>> & {
      default: () => D
    } & FetchCall<U, M, B>,
  ): AsyncDataResource<PickFrom<T, K>, D>
  export function injectFetch<
    T = unknown,
    R = T,
    K extends keyof T & string = never,
    U extends string = string,
    M extends string = "GET",
    B extends string | undefined = undefined,
  >(
    url: U | (() => U),
    options?: Unkeyed<InjectFetchOptions<T, R, K, undefined>, FetchCheckedInput<U, M, B>> & FetchCall<U, M, B>,
  ): AsyncDataResource<PickFrom<T, K>>
  export function injectForm<I, O>(fn: Handler<I, O>): InjectFormResult<I, O>
  export function injectFormStatus(): Signal<FormStatus>
  export function injectHead(input: Input<HeadInput>): void
  export function injectHeadSafe(input: Input<HeadSafeInput>): void
  export function injectHydrated(): Signal<boolean>
  export function injectId(): string
  export function injectLayout(): Signal<ReturnType<typeof layoutOf>>
  export function injectLayoutSegment(slot?: string): Signal<string | null>
  export function injectLayoutSegments(slot?: string): Signal<string[]>
  export const injectLazyAsyncData: typeof injectAsyncData
  export const injectLazyFetch: typeof injectFetch
  export function injectLink<T extends string = string>(
    to: CheckedTarget<T> | RouteLocation | (() => CheckedTarget<T> | RouteLocation),
    options?: UseLinkOptions | (() => UseLinkOptions),
  ): Signal<LinkSlot>
  export function injectLinkStatus(): {
    pending: Signal<boolean>
  }
  export function injectLoadingIndicator(options?: LoadingIndicatorOptions): {
    progress: Signal<number>
    isLoading: Signal<boolean>
    error: Signal<boolean>
  } & LoadingIndicatorActions
  export function injectMarkdownPage(): Signal<RenderEntry["markdownPage"]>
  export function injectMatches(): Signal<MatchedRoute[]>
  export function injectNavigation(): Signal<NavigationState>
  export function injectNuxtData<T = unknown>(key: string): AsyncDataResource<T>
  export function injectNuxtData<I, O>(fn: Handler<I, O>, input?: I | (() => I)): AsyncDataResource<O>
  export function injectOnline(): Signal<boolean>
  export function injectOptimistic<T, A = PendingRun>(
    value: T | (() => T),
    reduce: (current: T, pending: A[]) => T,
  ): Signal<T>
  export function injectOutletContext<T = unknown>(): Signal<T>
  export function injectPoll(
    ms: number,
    options?: {
      keys?: string[]
    },
  ): void
  export function injectPreventNavigate(fn: NavigationBlocker): void
  export function injectPreviewMode(): PreviewMode
  export function injectReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void
  export function injectRequestEvent(): HamurEvent | undefined
  export function injectRequestFetch(): $Fetch
  export function injectRequestHeader(name: string): string | undefined
  export function injectRequestHeaders(names?: readonly string[]): Record<string, string>
  export function injectRequestURL(): URL
  export function injectResolvedPath(
    to: string | (() => string),
    {
      relative,
    }?: {
      relative?: "route"
    },
  ): Signal<string>
  export function injectResponseHeader(name: string): WritableSignal<string | undefined>
  export function injectRoute<N extends RouteName>(name: N): Signal<RouteFor<N>>
  export function injectRoute<N extends RouteName = never>(): Signal<RouteFor<N>>
  export function injectRoute(): Signal<RouteValue>
  export function injectRouteAnnouncer(): {
    message: Signal<string>
    politeness: Signal<RouteAnnouncerPoliteness>
  } & RouteAnnouncerActions
  export function injectRouteData<N extends RouteDataName>(name: N): Signal<RouteDataOf<N>>
  export function injectRouter(): RouterApi
  export function injectRuntimeConfig(): ClientRuntimeConfig
  export function injectRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void
  export function injectSearch(): {
    value: Signal<RouteValue["search"]>
    set: SetSearch
  }
  export function injectSearch<S>(select: (search: RouteValue["search"]) => S): {
    value: Signal<S>
    set: SetSearch
  }
  export function injectSeoMeta(input: Input<SeoMetaInput>): void
  export function injectServerHead(input: Input<ServerHeadInput>): void
  export function injectServerSeoMeta(input: Input<ServerSeoMetaInput>): void
  export function injectSiteConfig(): SiteConfig
  export function injectSnapshot<T>(key: string, options: SnapshotOptions<T>): void
  export function injectState<T>(key: StateKey<T>): WritableSignal<T>
  export function injectState<T>(key: string, init?: T | (() => T)): WritableSignal<T>
  export function injectSyncedState<T>(key: string, initial: T, options?: SyncedStateOptions): WritableSignal<T>
  export { navigateTo } from "hamur/app"
  export { notFound } from "hamur/app"
  export function onAfterNavigate(fn: AfterNavigateHook): void
  export function onAppReady(fn: () => void | Promise<unknown>): void
  export function onBeforeNavigate(fn: BeforeNavigateHook): void
  export function onBeforeRouteLeave(fn: NavigationGuard): void
  export function onBeforeRouteUpdate(fn: NavigationGuard): void
  export function onNavigate(fn: NavigateHook): void
  export function onPageActivated(fn: () => void): void
  export function onPageDeactivated(fn: () => void): void
  export function onPrehydrate(fn: (el: Element) => void): string | undefined
  export { param } from "hamur/app"
  export { permanentRedirect } from "hamur/app"
  export { read } from "hamur/app"
  export { searchParam } from "hamur/app"
  export function setResponseStatus(status: number, statusText?: string): void
  export { showError } from "hamur/app"
  export function transitionName(name: string): {
    "view-transition-name": string
  }
  export { unauthorized } from "hamur/app"
}

// @hamur/adapter-angular/adapter
declare module "@hamur/adapter-angular/adapter" {
  export function angularDefines(target: "client" | "server"): BunPlugin
  export function assertAngular(rootDir: string): void
  const _default: import("hamur/adapter").Adapter
  export { _default as default }
}

// @hamur/adapter-angular/diagnostics
declare module "@hamur/adapter-angular/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E4601: {
      readonly title: "An Angular other than major 22 is installed"
      readonly message: "@hamur/adapter-angular supports Angular 22: @angular/core {version} is installed in {rootDir}. Install it with: bun add {packages}"
      readonly cause: "The app has an `@angular/core` of another major than 22, and the adapter compiles only Angular 22."
      readonly fix: "Install the packages the message lists with `bun add`."
    }
    readonly HAMUR_E4602: {
      readonly title: "The @angular packages are at different versions"
      readonly message: "@hamur/adapter-angular needs every @angular package at one version; found @angular/core {core} and {name} {version} in {rootDir}"
      readonly cause: "One of the `@angular/*` packages the adapter lists is installed at another version than `@angular/core`."
      readonly fix: "Install every `@angular/*` package at the version of `@angular/core`."
    }
    readonly HAMUR_E4603: {
      readonly title: "The installed typescript is outside the Angular compiler's range"
      readonly message: '@hamur/adapter-angular needs typescript 6.0 for the Angular compiler (its range is "{range}"); typescript {version} is installed in {rootDir}. Install it with: bun add -d typescript@~6.0.3'
      readonly cause: "The `typescript` the Angular compiler resolves does not satisfy the range that `@angular/compiler-cli` declares as its peer."
      readonly fix: "Run `bun add -d typescript@~6.0.3`."
    }
    readonly HAMUR_E4604: {
      readonly title: "An Angular styleUrl needs the @hamur/css module"
      readonly message: '{file}: styleUrl "{styleUrl}" needs the @hamur/css module: install @hamur/css and {preprocessor} and add css() to use in hamur.config.ts'
      readonly cause: "A component's `styleUrl` is a Sass, Less or Stylus file, which needs a preprocessor, and `css()` is not in `use`."
      readonly fix: "Install `@hamur/css` and the preprocessor the message names, and add `css()` to `use`."
    }
    readonly HAMUR_E4605: {
      readonly title: "The Angular compiler reports problems in the app's components"
      readonly message: "The Angular compiler reports problems:\n{problems}"
      readonly cause: "The Angular compiler found an error in a component, a template or a program file, and the message lists each problem with its file and line."
      readonly fix: "Fix each problem the message lists."
    }
    readonly HAMUR_E4606: {
      readonly title: "A tsconfig file cannot be read"
      readonly message: "{file}: the tsconfig cannot be read: {text}"
      readonly cause: "A `tsconfig.json` the Angular compiler reads has a syntax error or an unreadable `extends`."
      readonly fix: "Fix the file the message names."
    }
    readonly HAMUR_E4607: {
      readonly title: "A client or server component has no file"
      readonly message: "{name}.{kind}: there is no app/components/**/{name}.{kind}.ts file"
      readonly cause: "A `.client` or `.server` component is used, and `app/components/` has no file of that name with that suffix."
      readonly fix: "Create `app/components/<name>.<kind>.ts`, or fix the name."
    }
    readonly HAMUR_E4608: {
      readonly title: "A client or server component does not export a @Component class"
      readonly message: "{file}: a .{kind} component must default-export a class with @Component"
      readonly cause: "The file of a `.client` or `.server` component has no default export that is a class with `@Component`."
      readonly fix: "Default-export the component class from the file."
    }
    readonly HAMUR_E4609: {
      readonly title: "A component with a :not() selector cannot be a client or server wrapper"
      readonly message: "a selector with :not() cannot be a wrapper: {selectors}"
      readonly cause: "A `.client` or `.server` component's selector uses `:not()`, which the wrapper component the adapter generates cannot copy."
      readonly fix: "Write the selector as an element name, attributes and classes."
    }
    readonly HAMUR_E4610: {
      readonly title: "An Angular inject function or component of Hamur is used outside a Hamur app"
      readonly message: "{name} must be used inside a Hamur app"
      readonly cause: "An inject function of `@hamur/adapter-angular` (`injectRoute`, `injectData`, …), an `Island`, a `ServerIsland` or a `Link` to a named route runs in an injector or a component tree that Hamur did not create, so the app's providers are not there."
      readonly fix: "Call it in a page, layout or component that Hamur renders, in its constructor or a field initializer; in a test, render the component with `renderComponent` of `hamur/test`."
    }
    readonly HAMUR_E4611: {
      readonly title: "A Angular Link to a named route is rendered in an island"
      readonly message: 'Link to the route "{name}" cannot render in an island; give it a path'
      readonly cause: "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path."
      readonly fix: 'Give the `Link` a path, such as `to="/posts/1"`.'
    }
    readonly HAMUR_E4612: {
      readonly title: "An Angular package in the workspace is not compiled ahead of time"
      readonly message: "{package}: {file} has Angular decorators but is not compiled ahead of time; list @angular/core in the dependencies or peerDependencies of {manifest}"
      readonly cause: "A source package of the workspace has a component, directive, pipe, module or service, but its `package.json` names `@angular/core` only in `devDependencies` or not at all, so the adapter does not compile its files and the browser would run them without Angular's compiler."
      readonly fix: "Add `@angular/core` to the `peerDependencies` of that package."
    }
    readonly HAMUR_E4613: {
      readonly title: "The Angular sources are on two drives"
      readonly message: "The Angular compiler takes one rootDir and none holds both {first} and {second}, which are on different drives"
      readonly cause: "The app, the library folders of its layers or the Angular packages it links in source are on more than one drive, and Angular emits a reference to a symbol only inside one `rootDir`."
      readonly fix: "Build the app on the drive of the packages it links in source, or move them to the drive of the app."
    }
  }
}

// @hamur/adapter-angular/markdown
declare module "@hamur/adapter-angular/markdown" {
  type Components = Record<string, Type<unknown>>
  export class MarkdownRenderer extends MarkdownTree {
    private readonly tasks
    private readonly loads
    private waiting
    private failed
    protected shown(): ShownDocument | undefined
  }
  export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
    components?: Record<string, Type<unknown>> | false
  }
  class MarkdownTree {
    readonly value: import("@angular/core/types/core.js").InputSignal<MdNode[] | MarkdownDocument | MdNode>
    readonly components: import("@angular/core/types/core.js").InputSignal<false | Components | undefined>
    readonly raw: import("@angular/core/types/core.js").InputSignal<
      | ((html: string) =>
          | string
          | {
              readonly __brand: "TrustedHTML"
            })
      | undefined
    >
    private readonly host
    private readonly renderer
    protected readonly app: import("hamur/app").AppContext
    private readonly resolve
    private readonly injector
    private readonly environment
    private readonly appRef
    constructor()
    protected shown(): ShownDocument | undefined
    private append
    private appendComponent
  }
  interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, Type<unknown>>
    raw?: (html: string) =>
      | string
      | {
          readonly __brand: "TrustedHTML"
        }
  }
  interface ShownDocument {
    value: MarkdownTreeProps["value"]
    components: Components
  }
}

// @hamur/adapter-angular/markdown-tree
declare module "@hamur/adapter-angular/markdown-tree" {
  type Components = Record<string, Type<unknown>>
  export class MarkdownTree {
    readonly value: import("@angular/core/types/core.js").InputSignal<MdNode[] | MarkdownDocument | MdNode>
    readonly components: import("@angular/core/types/core.js").InputSignal<false | Components | undefined>
    readonly raw: import("@angular/core/types/core.js").InputSignal<
      | ((html: string) =>
          | string
          | {
              readonly __brand: "TrustedHTML"
            })
      | undefined
    >
    private readonly host
    private readonly renderer
    protected readonly app: import("hamur/app").AppContext
    private readonly resolve
    private readonly injector
    private readonly environment
    private readonly appRef
    constructor()
    protected shown(): ShownDocument | undefined
    private append
    private appendComponent
  }
  export interface MarkdownTreeProps {
    value: MdNode | MdNode[] | MarkdownDocument
    components?: Record<string, Type<unknown>>
    raw?: (html: string) =>
      | string
      | {
          readonly __brand: "TrustedHTML"
        }
  }
  export interface ShownDocument {
    value: MarkdownTreeProps["value"]
    components: Components
  }
}

// @hamur/adapter-angular/error-page
declare module "@hamur/adapter-angular/error-page" {
  export default class DefaultErrorPage {
    readonly error: import("@angular/core/types/core").InputSignal<ErrorPageProps>
    readonly clearError: import("@angular/core/types/core").InputSignal<(() => void) | undefined>
  }
}

// @hamur/adapter-angular/runtime/server
declare module "@hamur/adapter-angular/runtime/server" {
  interface Controller {
    set(name: string, value: unknown): void
    init(): void
  }
  export function clientComponent(): Controller
  export function render(ctx: RenderContext): Promise<RenderResult>
  export function renderComponent(
    component: unknown,
    props: Record<string, unknown>,
    ctx: ComponentRenderContext,
  ): Promise<{
    html: string
    head?: string
  }>
  export function serverComponent(name: string, component: Type<unknown>): Controller
  export function withoutHydration(document: string): string
}

// @hamur/adapter-angular/runtime/client
declare module "@hamur/adapter-angular/runtime/client" {
  export class ClientErrors extends ErrorHandler {
    private readonly app
    hydrating: boolean
    private readonly watch?
    private readonly viewErrors
    private caught
    constructor(app: AppContext, hydrating?: boolean, watch?: HydrationWatch | undefined)
    handleError(error: unknown): void
    onViewError(error: Error): void
  }
  interface Controller {
    set(name: string, value: unknown): void
    init(): void
  }
  interface HydrationWatch {
    failed(error: unknown): boolean
  }
  type Loaded =
    | Type<unknown>
    | {
        default: Type<unknown>
      }
  export function clientComponent(load: () => Promise<Loaded>): Controller
  export const documentNonce: () => string | null
  export function hydrate(ctx: ClientContext): Promise<void>
  export function mount(ctx: ClientContext): Promise<void>
  export function update(ctx: ClientContext): Promise<void>
}

// @hamur/adapter-angular/runtime/component/client
declare module "@hamur/adapter-angular/runtime/component/client" {
  interface Controller {
    set(name: string, value: unknown): void
    init(): void
  }
  export function serverComponent(name: string): Controller
}

// @hamur/adapter-angular/runtime/component/server
declare module "@hamur/adapter-angular/runtime/component/server" {
  interface Controller {
    set(name: string, value: unknown): void
    init(): void
  }
  export function serverComponent(name: string, component: Type<unknown>): Controller
}

// @hamur/adapter-angular/runtime/island
declare module "@hamur/adapter-angular/runtime/island" {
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
  export function updateIsland(el: Element, props: Record<string, unknown>): Promise<void>
}

// @hamur/adapter-angular/runtime/keepalive
declare module "@hamur/adapter-angular/runtime/keepalive" {}
