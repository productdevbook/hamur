import { scrollRestoreText } from "../../runtime/scroll-restore.ts"
import { parse, stringify } from "../../shared/serialize.ts"
import { redirect } from "../redirect.ts"
import { createHooks } from "../../hooks/index.ts"
import { createError } from "../error.ts"
import type { Head } from "../head.ts"
import type { AppHooks } from "../hooks.ts"
import { RELOAD_KEY } from "../chunk.ts"
import * as refreshFeature from "./refresh.ts"
import * as shallowFeature from "./shallow.ts"
import * as interceptsFeature from "./intercept.ts"
import * as documentRoutesFeature from "./document-routes.ts"
import * as pendingFeature from "./pending.ts"
import * as navigateFeature from "./engine.ts"
import * as loadersFeature from "./loaders.ts"
import * as loadsFeature from "./loads.ts"
import * as readsFeature from "./reads.ts"
import * as readsChunkFeature from "./reads-chunk.ts"
import * as serverHTMLFeature from "../server-component.ts"
import { setFunctionPage } from "../function-page.ts"
import {
  createNavigator,
  functionPageOf,
  type NavigationState,
  type Navigator,
  type NavigatorOptions,
} from "./index.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import type { AppContext } from "../app.ts"
import { createState } from "../state.ts"
import { createAsyncData } from "../async-data.ts"
import { setBuildId, setPrerenderedData } from "../data.ts"
import type { LazyRoute } from "../routes.ts"
import { read } from "../read.ts"
import type { LoaderContext, LoaderModule } from "../loader.ts"
import type { Payload } from "../../adapter/types.ts"
import type { ReadRecord } from "../../shared/page-reads.ts"

export interface FakeForm {
  entries: Array<[string, string | File]>
  attributes: Record<string, string>
  resets: number
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  reset(): void
}

export interface FakeSubmitter {
  name?: string
  value?: string
  attributes: Record<string, string>
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
}

const NativeFormData = globalThis.FormData

/** `new FormData(form, submitter)` over the fake forms: the form's entries, then the submitter's `name=value`. */
class FormOf extends NativeFormData {
  constructor(form?: unknown, submitter?: unknown) {
    super()
    for (const [name, value] of (form as FakeForm | undefined)?.entries ?? []) this.append(name, value)
    const button = submitter as FakeSubmitter | null | undefined
    if (button?.name) this.append(button.name, button.value ?? "")
  }
}

export const jsonResponse = (value: unknown, init: ResponseInit = {}) =>
  new Response(stringify(value), { ...init, headers: { "content-type": "application/json" } })

const KEYS = [
  "location",
  "history",
  "document",
  "requestAnimationFrame",
  "scrollTo",
  "scrollX",
  "scrollY",
  "addEventListener",
  "removeEventListener",
  "sessionStorage",
  "FormData",
] as const

export const saved = new Map<string, PropertyDescriptor | undefined>()

export const g = globalThis as Record<string, unknown> & { reportError?: (error: unknown) => void }

export let assigned: string[]

export let goes: number[]

export let scrolled: Array<[number, number]>

/** The `behavior` of each `scrolled` entry, `undefined` for a call that gave none. */
export let scrollBehaviors: Array<ScrollBehavior | undefined>

let session: Map<string, string>

type Listeners = Map<string, Array<(event: never) => void>>

export let windowListeners: Listeners

export let documentListeners: Listeners

let navigator: Navigator | undefined

export let browserReplaceState: History["replaceState"]

export const root = {} as Element

/** A `load` for each route with a loader that reads what the test's `fetch` answers for the page, as a stub call would. */
const withLoads = (routes: LazyRoute[], fetcher: NavigatorOptions["fetch"]): LazyRoute[] =>
  routes.map((record) => ({
    ...record,
    ...(record.children ? { children: withLoads(record.children, fetcher) } : {}),
    ...(record.hasLoader && !record.sharedLoader
      ? {
          sharedLoader: async (): Promise<LoaderModule> => ({
            load: async (context: LoaderContext) => {
              const { url, signal, prime, depends } = context as LoaderContext & { signal: AbortSignal }
              const response = await fetcher!(`${url.pathname}${url.search}`, {
                headers: { accept: "application/json" },
                signal,
              })
              const {
                redirect: to,
                routes: answers,
                document,
                replace,
                async: primed = {},
                deps = {},
              } = parse(await response.text()) as {
                redirect?: string
                routes?: Record<string, { error?: unknown }>
                document?: true
                replace?: true
                async?: Record<string, { data: unknown }>
                deps?: Record<string, string[]>
              }
              depends(...(deps[record.name] ?? []))
              for (const [key, entry] of Object.entries(primed)) prime(key, entry.data)
              if (to) throw redirect(to, { ...(document ? { document } : {}), ...(replace ? { replace } : {}) })
              const answer = answers?.[record.name]
              if (answer?.error) throw answer.error
              return answer
            },
          }),
        }
      : {}),
  }))

type Input = Record<string, unknown>

const PARAM = /(\/?)(\*\*)?:([\w-]+)(\?)?/g

/** The `reads` of a page at `path` that has one read, `page`: its input is every param of `path` and the query keys `search`. */
const pageReads = (name: string, path: string, search: string[]): Record<string, ReadRecord> => ({
  page: {
    h: `page:${name}`,
    i: Object.fromEntries([
      ...[...path.matchAll(PARAM)].map(([, , rest, param, optional]) => [
        param,
        { "~p": `${rest ? "..." : ""}${param}${optional ?? ""}` },
      ]),
      ...search.map((key) => [key, { "~s": key }]),
    ]),
    code: true,
  },
})

/** The URL of the page at `path` whose read got `input`. */
function urlOf(path: string, input: Input): string {
  const query = new Map(Object.entries(input))
  const pathname = path.replace(PARAM, (_, slash: string, _rest, param: string) => {
    const value = query.get(param)
    query.delete(param)
    const parts = value === undefined ? [] : [value].flat()
    return parts.length ? slash + parts.map((part) => encodeURIComponent(String(part))).join("/") : ""
  })
  const search = new URLSearchParams([...query].map(([key, value]) => [key, String(value)])).toString()
  return `${pathname || "/"}${search ? `?${search}` : ""}`
}

type Call = (input: Input, init: { signal: AbortSignal }) => unknown

/** The handler of the read of a `readPage`, by the `reads` of its record. */
const readCalls = new WeakMap<object, Call>()

/** What the test's `fetch` answers for the page `name`. */
const answered =
  (name: string, path: string, fetcher: NonNullable<NavigatorOptions["fetch"]>, baseURL: string): Call =>
  async (input, { signal }) => {
    const response = await fetcher(`${baseURL.replace(/\/$/, "")}${urlOf(path, input)}`, {
      headers: { accept: "application/json" },
      signal,
    })
    const {
      redirect: to,
      routes: answers,
      document,
      replace,
    } = parse(await response.text()) as {
      redirect?: string
      routes?: Record<string, { error?: unknown }>
      document?: true
      replace?: true
    }
    if (to) throw redirect(to, { ...(document ? { document } : {}), ...(replace ? { replace } : {}) })
    const answer = answers?.[name]
    if (answer?.error) throw answer.error
    return answer
  }

/** The `reads` export of each page made with reads: a handler that runs the call of its `readPage`, or asks the test's `fetch`. */
function withReads(routes: LazyRoute[], fetcher: NavigatorOptions["fetch"], baseURL: string): LazyRoute[] {
  const made = routes.map((record): LazyRoute => {
    const { name, path, component, reads, slots } = record
    const children = record.children && withReads(record.children, fetcher, baseURL)
    const id = `page:${name}`
    const call =
      reads && (readCalls.get(reads) ?? (reads.page?.h === id && fetcher && answered(name, path, fetcher, baseURL)))
    if (!call && !slots && children === record.children) return record
    const next: LazyRoute = { ...record, children }
    if (slots)
      next.slots = Object.fromEntries(
        Object.entries(slots).map(([slot, own]) => [
          slot,
          {
            ...own,
            routes: withReads(own.routes, fetcher, baseURL),
            ...(own.intercepts ? { intercepts: withReads(own.intercepts, fetcher, baseURL) } : {}),
          },
        ]),
      )
    if (!call) return next
    const handler = Object.assign(async (input: Input, init: { signal: AbortSignal }) => call(input, init), { id })
    next.component = async () => ({ ...(await component()), reads: { page: read(handler as never) } })
    return next
  })
  return made.some((record, at) => record !== routes[at]) ? made : routes
}

/** What each level of a page shows: the data of its `load`, or the value of its read `page`. */
export const shownData = ({ data, reads }: Payload): Record<string, unknown> => ({
  ...(data as Record<string, unknown> | undefined),
  ...Object.fromEntries(
    Object.entries((reads ?? {}) as Record<string, Input>).map(([level, values]) => [
      level,
      Object.hasOwn(values, "page") ? values.page : values,
    ]),
  ),
})

/** The navigator's parts the entry imports when the config or the route tree asks; a test leaves one out by passing it `undefined`. */
const NAVIGATOR_PARTS = {
  refresh: refreshFeature,
  shallow: shallowFeature,
  intercepts: interceptsFeature,
  pendingComponents: pendingFeature,
  navigate: navigateFeature,
  loaders: loadersFeature,
  loads: loadsFeature,
  readsChunk: readsChunkFeature,
  reads: readsFeature,
  serverHTML: serverHTMLFeature,
  documentRoutes: documentRoutesFeature,
}

export const makeNavigator = (options: Omit<NavigatorOptions, "app"> & { app?: AppContext }) => {
  const routes = withReads(options.routes, options.fetch, options.baseURL)
  const made = createNavigator({
    app: testApp(),
    ...options,
    features: { ...NAVIGATOR_PARTS, ...options.features },
    routes: options.fetch ? withLoads(routes, options.fetch) : routes,
  })
  setFunctionPage(functionPageOf(made))
  return made
}

let onNavigator: ((made: ReturnType<typeof makeNavigator>) => void) | undefined
export function bindNavigator(listener: (made: ReturnType<typeof makeNavigator>) => void): void {
  onNavigator = listener
}
const makeTracked = (options: Parameters<typeof makeNavigator>[0]) => {
  const made = makeNavigator(options)
  navigator = made
  onNavigator?.(made)
  return made
}

export const testApp = (overrides: Partial<AppContext> = {}): AppContext => ({
  state: createState(),
  asyncData: createAsyncData(),
  hooks: createHooks<AppHooks>(),
  config: { public: {} },
  head: {
    push: () => ({ patch() {}, dispose() {} }),
    render: () => ({ title: "", head: "", htmlAttrs: "", bodyAttrs: "" }) as unknown as ReturnType<Head["render"]>,
    apply() {},
  },
  modulePayload: {},
  ...overrides,
})

export const listen = (listeners: Listeners) => (type: string, fn: (event: never) => void) =>
  void listeners.set(type, [...(listeners.get(type) ?? []), fn])

export function install(): void {
  assigned = []
  goes = []
  scrolled = []
  scrollBehaviors = []
  session = new Map()
  windowListeners = new Map()
  documentListeners = new Map()
  let href = "http://localhost/"
  const history = {
    state: null as unknown,
    length: 1,
    scrollRestoration: "auto",
    replaceState(state: unknown, _title: string, to?: string) {
      history.state = state
      if (to) href = new URL(to, href).href
    },
    pushState(state: unknown, _title: string, to?: string) {
      history.state = state
      history.length++
      if (to) href = new URL(to, href).href
    },
    go: (delta: number) => void goes.push(delta),
  }
  const element = () => ({ id: "", style: {}, textContent: "", setAttribute() {} })
  const fakes: Record<string, unknown> = {
    location: {
      get href() {
        return href
      },
      origin: "http://localhost",
      assign: (to: string) => assigned.push(to),
      reload: () => assigned.push("reload"),
      replace: (to: string) => assigned.push(`replace ${to}`),
    },
    history,
    document: {
      title: "",
      body: { append() {} },
      addEventListener: listen(documentListeners),
      removeEventListener() {},
      dispatchEvent(event: Event) {
        for (const fn of documentListeners.get(event.type) ?? []) fn(event as never)
        return !event.defaultPrevented
      },
      getElementById: () => null,
      getElementsByName: () => [],
      createElement: element,
    },
    requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
    scrollTo: (x: number | ScrollToOptions, y?: number) => {
      const at = typeof x === "object" ? ([x.left ?? 0, x.top ?? 0] as [number, number]) : ([x, y!] as [number, number])
      scrolled.push(at)
      scrollBehaviors.push(typeof x === "object" ? x.behavior : undefined)
    },
    scrollX: 0,
    scrollY: 0,
    addEventListener: listen(windowListeners),
    removeEventListener() {},
    sessionStorage: {
      getItem: (name: string) => session.get(name) ?? null,
      setItem: (name: string, value: string) => void session.set(name, value),
    },
    FormData: FormOf,
  }
  browserReplaceState = history.replaceState
  for (const key of KEYS) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
}

/** A page; with `reads` it reads what the test's `fetch` answers for it, a list also names the query keys the read takes. */
export const page = (name: string, path: string, reads: boolean | string[] = false): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
  ...(reads ? { reads: pageReads(name, path, reads === true ? [] : reads) } : {}),
})

/** A page whose one read, `page`, runs `call`, with every param of `path` and the query keys `search` as its input. */
export function readPage(name: string, path: string, call: Call, search: string[] = []): LazyRoute {
  const reads = pageReads(name, path, search)
  readCalls.set(reads, call)
  return { ...page(name, path), reads }
}

/** A page with a `load` that gives what the test's `fetch` answers for it. */
export const loadPage = (name: string, path: string): LazyRoute => ({ ...page(name, path), hasLoader: true })

export const routes = [
  page("index", "/"),
  page("slow", "/slow", true),
  page("fast", "/fast", true),
  page("plain", "/plain"),
  page("login", "/login"),
]

export function setup(
  respond: (url: string, signal: AbortSignal) => Promise<Response>,
  extra: Partial<NavigatorOptions> = {},
) {
  const updates: Array<{ route: string; data: unknown; path: string }> = []
  const requests: Array<{ url: string; signal: AbortSignal; accept: string | null }> = []
  navigator = makeTracked({
    root,
    routes,
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: {
      update: (ctx) =>
        void updates.push({ route: ctx.route.name, data: shownData(ctx.payload), path: ctx.url.pathname }),
    },
    fetch: async (input, init) => {
      requests.push({ url: input, signal: init!.signal!, accept: new Headers(init!.headers).get("accept") })
      return respond(input, init!.signal!)
    },
    ...extra,
  })
  return { updates, requests, navigator }
}

export const routesAnswer = (routes: object) => jsonResponse({ routes })

/** Runs the inline scroll script of a document whose root is `rootId`, with the test's globals. */
export function restoreScrollEarly({ rootId, appId }: { rootId: string; appId?: string }): void {
  new Function("window", scrollRestoreText(rootId, appId))(globalThis)
}

/** What the browser does on back/forward: the URL and `history.state` move, then `popstate` fires. */
export function pop(to: string, state: unknown, uaTransition = false): void {
  browserReplaceState.call(history, state, "", to)
  for (const fn of windowListeners.get("popstate") ?? []) fn({ state, hasUAVisualTransition: uaTransition } as never)
}

export const entry = () => history.state as { hamurKey: string; hamurIndex: number }

/** A scroll container: `scrollTo` sets its offsets and records the `behavior` it got. */
export function container(id: string, scrollTop = 0, scrollLeft = 0) {
  const element = {
    getAttribute: (name: string) => (name === "data-hamur-scroll-restore" ? id : null),
    scrollTop,
    scrollLeft,
    behaviors: [] as Array<ScrollBehavior | undefined>,
    scrollTo(options: ScrollToOptions) {
      element.scrollLeft = options.left ?? element.scrollLeft
      element.scrollTop = options.top ?? element.scrollTop
      element.behaviors.push(options.behavior)
    },
  }
  return element
}

export async function userScroll(y: number): Promise<void> {
  ;(globalThis as { scrollY: number }).scrollY = y
  for (const fn of windowListeners.get("scroll") ?? []) fn({} as never)
  await Bun.sleep(1)
}

export function errorSetup(
  respond: () => Response = () => routesAnswer({}),
  errorPageMeta?: NavigatorOptions["errorPageMeta"],
) {
  const updates: Array<{ route: string; ids: string[]; error?: unknown; props?: Record<string, unknown> }> = []
  const app = testApp()
  const errors: unknown[] = []
  app.hooks!.hook("page:error", (error) => void errors.push(error))
  navigator = makeTracked({
    root,
    routes: [
      page("index", "/"),
      page("fast", "/fast", true),
      {
        ...page("guarded", "/guarded"),
        component: async () => ({
          default: "guarded",
          meta: {
            middleware: [
              () => {
                throw createError({ status: 403, message: "no" })
              },
            ],
          },
        }),
      },
    ],
    errorPage: "E",
    errorPageMeta,
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) =>
        void updates.push({
          route: ctx.route.name,
          ids: ctx.tree.components.map((entry) => entry.id),
          error: ctx.payload.error,
          props: ctx.tree.components[0]!.props,
        }),
    },
    fetch: async () => respond(),
  })
  return { updates, app, errors, navigator }
}

export function renderFailureSetup(
  throwsOn: (route: string) => boolean,
  respond: (url: string, signal: AbortSignal) => Promise<Response> = async () => routesAnswer({}),
) {
  const updates: string[] = []
  const hooked: unknown[] = []
  const app = testApp()
  app.hooks!.hook("app:error", (error) => void hooked.push(error))
  navigator = makeTracked({
    root,
    routes,
    errorPage: "E",
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) => {
        if (throwsOn(ctx.route.name)) throw new Error(`${ctx.route.name} broke`)
        updates.push(ctx.route.name)
      },
    },
    fetch: async (input, init) => respond(input, init!.signal!),
  })
  return { updates, hooked, app, navigator }
}

export async function quiet(run: () => Promise<void>): Promise<void> {
  const originalError = console.error
  const originalReport = g.reportError
  console.error = () => {}
  g.reportError = () => {}
  try {
    await run()
  } finally {
    console.error = originalError
    g.reportError = originalReport
  }
}

export function guardSetup() {
  const updates: string[] = []
  const requests: string[] = []
  const calls: string[] = []
  navigator = makeTracked({
    root,
    routes: [
      page("index", "/"),
      page("plain", "/plain"),
      {
        ...page("guarded", "/guarded", true),
        component: async () => ({ default: "guarded", meta: { middleware: [() => (calls.push("guard"), false)] } }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
    fetch: async (input) => {
      requests.push(input)
      return routesAnswer({})
    },
  })
  return { updates, requests, calls, navigator }
}

export class AnchorStub {
  readonly isConnected = true
  constructor(
    readonly path: string,
    readonly mode = "visible",
  ) {}
  getAttribute(name: string) {
    return name === "href" ? this.path : name === "data-hamur-prefetch" ? this.mode : null
  }
  hasAttribute(name: string): boolean {
    return name === "data-hamur-prefetch"
  }
}

export const hoverAnchor = class extends AnchorStub {
  override getAttribute(name: string) {
    return name === "data-hamur-prefetch" ? "" : super.getAttribute(name)
  }
}

export function prefetchSetup(connection?: object, navigatorOptions: Partial<NavigatorOptions> = {}, mode = "visible") {
  const observed: unknown[] = []
  let observerCallback!: (entries: Array<{ isIntersecting: boolean; target: unknown }>) => void
  const idle: Array<() => void> = []
  const mutationCallbacks: Array<(records: Array<{ type?: string; target: unknown }>) => void> = []
  const anchors = Array.from({ length: 100 }, (_, i) => new AnchorStub(`/blog/p${i}`, mode))
  const extra: Record<string, unknown> = {
    IntersectionObserver: class {
      constructor(callback: typeof observerCallback) {
        observerCallback = callback
      }
      observe(element: unknown) {
        observed.push(element)
      }
      unobserve() {}
      disconnect() {}
    },
    MutationObserver: class {
      constructor(callback: (records: Array<{ type?: string; target: unknown }>) => void) {
        mutationCallbacks.push(callback)
      }
      observe() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    },
    requestIdleCallback: (fn: () => void) => void idle.push(fn),
    HTMLAnchorElement: AnchorStub,
    PointerEvent: class {},
    navigator: { connection },
  }
  const restore = Object.keys(extra).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  for (const [name, value] of Object.entries(extra))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  ;(document as unknown as { querySelectorAll: () => unknown[] }).querySelectorAll = () => anchors
  let inFlight = 0
  let maxInFlight = 0
  let chunkLoads = 0
  const requests: string[] = []
  navigator = makeTracked({
    root,
    routes: [
      page("index", "/"),
      page("plain", "/plain"),
      {
        ...page("post", "/blog/:slug", true),
        component: async () => {
          chunkLoads++
          maxInFlight = Math.max(maxInFlight, ++inFlight)
          await Bun.sleep(2)
          inFlight--
          return { default: "post" }
        },
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update() {} },
    fetch: async (input) => {
      requests.push(input)
      return routesAnswer({ post: {} })
    },
    ...navigatorOptions,
  })
  const cleanup = () => {
    navigator?.destroy()
    navigator = undefined
    for (const [name, descriptor] of restore) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete g[name]
    }
  }
  const runIdle = async () => {
    for (let i = 0; i < 200; i++) {
      if (!idle.length) await until(() => idle.length > 0 || inFlight === 0)
      if (!idle.length) break
      idle.shift()!()
      await Bun.sleep(5)
    }
  }
  const showAll = () => observerCallback(anchors.map((target) => ({ isIntersecting: true, target })))
  const hover = () => {
    const anchor = new hoverAnchor("/blog/h")
    for (const fn of documentListeners.get("mouseover") ?? [])
      fn({ target: { closest: () => anchor }, composedPath: () => [anchor] } as never)
  }
  const focus = () => {
    const anchor = new hoverAnchor("/blog/h")
    for (const fn of documentListeners.get("focusin") ?? [])
      fn({ target: { closest: () => anchor }, composedPath: () => [anchor] } as never)
  }
  const hoverOn = (anchor: unknown) => {
    for (const fn of documentListeners.get("mouseover") ?? [])
      fn({ target: { closest: () => anchor }, composedPath: () => [anchor] } as never)
  }
  const mutate = (target: unknown) => {
    for (const callback of mutationCallbacks) callback([{ target }])
  }
  const change = (target: unknown) => {
    for (const callback of mutationCallbacks) callback([{ type: "attributes", target }])
  }
  const fire = (type: string, anchor: unknown, relatedTarget: unknown = null) => {
    for (const fn of documentListeners.get(type) ?? [])
      fn({ target: { closest: () => anchor }, composedPath: () => [anchor], relatedTarget } as never)
  }
  return {
    observed,
    anchors,
    report: (entries: Array<{ isIntersecting: boolean; target: unknown }>) => observerCallback(entries),
    requests,
    showAll,
    runIdle,
    hover,
    hoverOn,
    mutate,
    change,
    focus,
    fire,
    idle,
    cleanup,
    stats: () => ({ chunkLoads, maxInFlight }),
  }
}

export const payloadAnswer = (
  route: string,
  extra: { async?: object; state?: object; data?: object; reads?: object; parts?: object } = {},
) =>
  jsonResponse({
    route,
    data: { ...extra.data, ...(extra.async ? { $async: extra.async } : {}) },
    ...(extra.reads ? { reads: extra.reads } : {}),
    ...(extra.parts ? { parts: extra.parts } : {}),
    state: extra.state ?? {},
    buildId: "b1",
  })

export function staticCleanup(): void {
  setPrerenderedData(false)
  setBuildId(undefined)
}

export interface FakeLink {
  tag: string
  rel: string
  href: string
  as: string
  nonce?: string
  attributes: Map<string, string>
  listeners: Map<string, Array<() => void>>
  getAttribute(name: string): string | null
  setAttribute(name: string, value: string): void
  addEventListener(type: string, fn: () => void): void
  before(node: FakeLink): void
  after(node: FakeLink): void
  remove(): void
  fire(type: string): void
}

/** A head of `<link>` elements, enough for the navigator's stylesheet handling. */
export function installHead(
  initial: Array<{ href: string; scoped?: boolean; component?: boolean; rel?: string; inline?: boolean }>,
  nonce?: string,
) {
  const head: FakeLink[] = []
  const link = (): FakeLink => {
    const node: FakeLink = {
      tag: "link",
      rel: "",
      href: "",
      as: "",
      attributes: new Map(),
      listeners: new Map(),
      getAttribute: (name) =>
        name === "href" || name === "rel" || name === "as" ? node[name] || null : (node.attributes.get(name) ?? null),
      setAttribute: (name, value) => void node.attributes.set(name, value),
      addEventListener: (type, fn) => void node.listeners.set(type, [...(node.listeners.get(type) ?? []), fn]),
      before: (other) => {
        other.remove()
        head.splice(head.indexOf(node), 0, other)
      },
      after: (other) => {
        other.remove()
        head.splice(head.indexOf(node) + 1, 0, other)
      },
      remove: () => {
        if (head.includes(node)) head.splice(head.indexOf(node), 1)
      },
      fire: (type) => {
        for (const fn of node.listeners.get(type) ?? []) fn()
        node.listeners.delete(type)
      },
    }
    return node
  }
  for (const { href, scoped = true, component = false, rel = "stylesheet", inline = false } of initial) {
    const node = link()
    if (inline) {
      node.tag = "style"
      node.setAttribute("data-hamur-href", href)
    } else {
      node.rel = rel
      node.href = href
    }
    if (scoped) node.setAttribute("data-hamur-css", "")
    if (component) node.setAttribute("data-hamur-component", "")
    head.push(node)
  }
  const base = document as unknown as Record<string, unknown>
  const matches = (node: FakeLink, selector: string) => {
    if (selector === "link[data-hamur-css], style[data-hamur-css]") return node.attributes.has("data-hamur-css")
    if (selector === "link[data-hamur-css], style[data-hamur-css], [data-hamur-component]")
      return node.attributes.has("data-hamur-css") || node.attributes.has("data-hamur-component")
    if (selector === 'link[rel="stylesheet"], style[data-hamur-href]')
      return node.rel === "stylesheet" || node.attributes.has("data-hamur-href")
    if (selector === "link[data-hamur-prefetched]") return node.attributes.has("data-hamur-prefetched")
    if (selector === "[data-hamur-scroll-restore]") return false
    if (selector.startsWith("a[")) return false
    const rel = selector.match(/^link\[rel="(\w+)"\]$/)?.[1]
    if (rel) return node.rel === rel
    throw new Error(`unexpected selector ${selector}`)
  }
  Object.defineProperty(globalThis, "document", {
    value: {
      ...base,
      head: { append: (node: FakeLink) => void head.push(node) },
      createElement: (tag: string) => (tag === "link" ? link() : (base.createElement as () => object)()),
      querySelectorAll: (selector: string) =>
        selector === 'meta[property="csp-nonce"]'
          ? nonce
            ? [{ nonce }]
            : []
          : head.filter((node) => matches(node, selector)),
    },
    configurable: true,
    writable: true,
  })
  return {
    head,
    hrefs: () =>
      head.map(
        (node) =>
          `${node.tag === "style" ? "style:" : node.rel === "stylesheet" ? "" : `${node.rel}:`}${node.href || node.attributes.get("data-hamur-href")}${node.attributes.has("data-hamur-css") ? "" : " (global)"}`,
      ),
    find: (href: string) => head.find((node) => node.href === href)!,
  }
}

export const CSS: Record<string, string> = {
  root: "/root.css",
  "layout/default": "/layout.css",
  "route/index": "/index.css",
  "route/plain": "/plain.css",
  "route/fast": "/layout.css",
}

export const idle = async () => {
  for (let i = 0; i < 5; i++) await Bun.sleep(0)
}

export const chunkError = () =>
  new TypeError("Failed to fetch dynamically imported module: http://localhost/_hamur/x.js")

export function flaky<T>(value: T, failures: number, error: () => Error = chunkError) {
  const loader = Object.assign(
    async () => {
      if (loader.calls++ < failures) throw error()
      return value
    },
    { calls: 0 },
  )
  return loader
}

export const stamp = () => session.get(RELOAD_KEY)

export const seedStamp = (url: string) => session.set(RELOAD_KEY, JSON.stringify({ url, at: Date.now() }))

export async function until(done: () => boolean, timeout = 4_000): Promise<void> {
  const end = Date.now() + timeout
  while (!done()) {
    if (Date.now() > end) throw new Error("timed out")
    await Bun.sleep(10)
  }
}

const attributesOf = (attributes: Record<string, string>) => ({
  attributes,
  getAttribute: (name: string) => attributes[name] ?? null,
  hasAttribute: (name: string) => name in attributes,
  setAttribute: (name: string, value: string) => void (attributes[name] = value),
  removeAttribute: (name: string) => void delete attributes[name],
})

export function fakeForm(attributes: Record<string, string>, entries: Array<[string, string | File]> = []): FakeForm {
  const form: FakeForm = { entries, resets: 0, ...attributesOf(attributes), reset: () => void form.resets++ }
  return form
}

export const button = (attributes: Record<string, string> = {}, name?: string, value?: string): FakeSubmitter => ({
  ...attributesOf(attributes),
  ...(name ? { name, value } : {}),
})

/** What the browser does on a form submit: the `submit` event bubbles to `document` with its submitter. */
export function submitForm(form: FakeForm, submitter: FakeSubmitter | null = null) {
  let prevented = false
  const event = {
    target: form,
    submitter,
    get defaultPrevented() {
      return prevented
    },
    preventDefault: () => void (prevented = true),
  }
  for (const fn of documentListeners.get("submit") ?? []) fn(event as never)
  return event
}

export const settle = () => Bun.sleep(5)

export const hold = (signal: AbortSignal) =>
  new Promise<Response>((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)))

const actionRoutes = [
  page("index", "/"),
  { ...page("todos", "/todos", true) },
  { ...page("done", "/done", true) },
  page("search", "/search"),
  page("plain", "/plain"),
]

interface Sent {
  url: string
  method: string
  body: unknown
  headers: Headers
  signal: AbortSignal
}

export function actionSetup(
  respond: (request: Sent) => Promise<Response> | Response,
  options: Partial<NavigatorOptions> = {},
) {
  const updates: Array<{ route: string; path: string; data: unknown }> = []
  const sent: Sent[] = []
  const states: NavigationState[] = []
  const app = testApp()
  navigator = makeTracked({
    root,
    routes: actionRoutes,
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    app,
    adapter: {
      update: (ctx) =>
        void updates.push({
          route: ctx.route.name,
          path: `${ctx.url.pathname}${ctx.url.search}`,
          data: shownData(ctx.payload),
        }),
    },
    fetch: async (input, init = {}) => {
      const request = {
        url: input,
        method: init.method ?? "GET",
        body: init.body,
        headers: new Headers(init.headers),
        signal: init.signal!,
      }
      sent.push(request)
      return respond(request)
    },
    ...options,
  })
  const nav = navigator
  nav.subscribe(() => states.push(nav.get()))
  /** Navigates to /todos and forgets what that sent and painted. */
  const onTodos = async () => {
    await nav.navigate("/todos")
    sent.length = 0
    updates.length = 0
    states.length = 0
  }
  return { updates, sent, states, app, navigator: nav, onTodos }
}

export const answer = (value: object, status = 200) => jsonResponse(value, { status })

export const dataOr = (action: (request: Sent) => Promise<Response> | Response) => (request: Sent) =>
  request.method === "POST" ? action(request) : routesAnswer({ todos: { items: [] }, done: { items: [] } })

export const failure = () => answer({ type: "failure", status: 422, data: { errors: { title: "Required" } } }, 422)

const fnState: { restore?: () => void } = {}

interface FnSent {
  url: string
}

/** The server function stub fetches with the global `fetch`; this answers it. */
export function stubFetch(respond: (request: FnSent) => Promise<Response> | Response): FnSent[] {
  const calls: FnSent[] = []
  const original = globalThis.fetch
  globalThis.fetch = (async (input: string) => {
    const request = { url: String(input) }
    calls.push(request)
    return respond(request)
  }) as typeof fetch
  fnState.restore = () => void (globalThis.fetch = original)
  return calls
}

export const fnValue = (value: unknown) =>
  new Response(stringify({ value }), { headers: { "content-type": "application/json", "x-hamur-fn": "value" } })

export const fnRedirect = (to: string, flags: { document?: true; replace?: true } = {}) =>
  new Response(stringify({ redirect: to, ...flags }), {
    headers: { "content-type": "application/json", "x-hamur-fn": "redirect" },
  })

export const addTodo = serverFunctionStub<string, string>("0123456789abcdef", {
  method: "POST",
  url: "/_hamur/fn/0123456789abcdef",
})

export function uninstall(local?: ReturnType<typeof makeNavigator>): void {
  if (local && local !== navigator) local.destroy()
  navigator?.destroy()
  navigator = undefined
  fnState.restore?.()
  fnState.restore = undefined
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete g[key]
  }
}
