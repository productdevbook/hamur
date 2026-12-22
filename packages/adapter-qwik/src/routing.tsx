import {
  $,
  type ClassList,
  component$,
  type JSXChildren,
  type JSXOutput,
  type PropsOf,
  type QRL,
  type Signal,
  Slot,
  untrack,
  useComputed$,
  useContext,
  useContextProvider,
  useId,
  useServerData,
  useStore,
  useTask$,
  useVisibleTask$,
} from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import {
  DiagnosticError,
  assertFormMethod,
  checkTransitionName,
  createBlocker,
  functionFormAction,
  layoutOf,
  layoutSegments,
  formAttributes,
  linkAttributes,
  linkDefaultsOf,
  linkPending,
  linkPrefetchProps,
  matchesOf,
  navigationBlocker,
  isQueryLocation,
  pathTarget,
  relativeTarget,
  resolveLinkTarget,
  resolveRelative,
  routeDataOf,
  searchTarget,
  warnRemovedLinkProps,
  requireApp,
} from "hamur/adapter"
import type {
  BlockerStore,
  CheckedTarget,
  ClientContext,
  ComponentRenderContext,
  Handler,
  MatchedRoute,
  NavigationBlocker,
  NavigationFailure,
  PrefetchOn,
  RenderContext,
  ResolvedRoute,
  RouteDataName,
  RouteDataOf,
  RouteFor,
  RouteName,
  RouteValue,
  ShouldBlock,
} from "hamur/adapter"
import { navigateTo, redirect, withBase, withoutBase } from "hamur/app"
import type { HamurLinkProps, RouteLocation } from "hamur/app"
import type { NavigateOptions } from "hamur/adapter"
import { clientContext, startedClientContext } from "./client-context.ts"
import { HAMUR_LEVEL, HAMUR_LINK, HAMUR_OUTLET_CONTEXT, HAMUR_QWIK, HAMUR_ROUTER } from "./context.ts"
import type { QwikRouter } from "./router-api.tsx"
import { type HamurQwikStore, type StoreNavigation, linkMatch, routeAt, routeValue, treeAt } from "./store.ts"
import { HAMUR_E4707 } from "./diagnostics/HAMUR_E4707.ts"
import { HAMUR_E4708 } from "./diagnostics/HAMUR_E4708.ts"

export { navigateTo } from "hamur/app"
export type { QwikRouter } from "./router-api.tsx"
export type { StoreNavigation as QwikNavigation } from "./store.ts"

export type Context = RenderContext | ClientContext | ComponentRenderContext

/** The render's context on the server and in `mount`, the started client's in the browser; `undefined` in a resumed page whose client waits for its first event, which a component then starts with `clientContext()`. */
export const contextOf = (served: Context | undefined): Context | undefined => served ?? startedClientContext()

export function appOf(name: string): HamurQwikStore {
  const app = useContext(HAMUR_QWIK, null)
  if (!app) requireApp(name, HAMUR_E4707)
  return app
}

export const NO_PATH: { index: number; path: [] } = { index: -1, path: [] }

/** The route of the level the component renders in: the page's, or that of the slot that shows another route. */
const levelRoute = (app: HamurQwikStore, level: { path: readonly { index: number; name: string }[] }): RouteValue =>
  routeAt(app, level.path)

const segmentsAt = (
  app: HamurQwikStore,
  level: { index: number; path: readonly { index: number; name: string }[] },
  slot: string | undefined,
): string[] => {
  const entry = treeAt(app, level.path)?.components[level.index]
  return layoutSegments(levelRoute(app, level), entry?.id, slot, entry?.outlets)
}

const LINK_OWN = [
  "to",
  "href",
  "noPrefetch",
  "replace",
  "prefetch",
  "prefetchOn",
  "prefetchDelay",
  "relative",
  "mask",
  "unmaskOnReload",
  "viewTransition",
  "activeClass",
  "exactActiveClass",
  "pendingClass",
  "ariaCurrentValue",
  "external",
  "noRel",
  "prefetchedClass",
  "scroll",
  "keepFocus",
  "class",
  "children",
] as const

interface LinkBaseProps extends HamurLinkProps {
  replace?: boolean
  prefetch?: boolean
  prefetchOn?: PrefetchOn
  /** ms a hover or focus waits before it prefetches; one that ends sooner prefetches nothing. */
  prefetchDelay?: number
  /** Removed: write `to`. */
  href?: never
  /** Removed: write `prefetch={false}`. */
  noPrefetch?: never
  /** `"route"` resolves a relative `to` against the path of the route, its pattern filled with its params, not the URL. */
  relative?: "route"
  /** The app path the address bar shows while `to` renders. */
  mask?: string
  /** `false` renders `to` again after a reload of the masked entry. */
  unmaskOnReload?: boolean
  /** `true` or `{ types }` runs this navigation in a view transition, `false` turns it off. */
  viewTransition?: boolean | { types: readonly string[] }
  activeClass?: string
  exactActiveClass?: string
  /** The class the navigator adds to this anchor while a navigation to it is in flight; `""` adds none. */
  pendingClass?: string
  ariaCurrentValue?: "page" | "step" | "location" | "date" | "time" | "true"
  /** A plain link the navigator never intercepts, with no prefetch and `rel="external"`. */
  external?: boolean
  /** No `rel` is added for a `target="_blank"` or an other-origin `to`. */
  noRel?: boolean
  /** The class the navigator adds to this anchor once its prefetch finished. */
  prefetchedClass?: string
  /** `false` keeps the scroll position for the navigation the click starts. */
  scroll?: boolean
  /** `true` leaves the focus where it is. */
  keepFocus?: boolean
  class?: ClassList
}

/** `T` is the string `to`, which is checked against the route table. */
export type LinkProps<T extends string = string> = LinkBaseProps &
  Omit<PropsOf<"a">, keyof LinkBaseProps | "href" | "children"> & { to: CheckedTarget<T> | RouteLocation }

const classText = (value: ClassList): string =>
  Array.isArray(value)
    ? value.map(classText).filter(Boolean).join(" ")
    : typeof value === "object" && value !== null
      ? Object.entries(value)
          .filter(([, on]) => on)
          .map(([name]) => name)
          .join(" ")
      : value || ""

/** The based href of `to` in a context that has no route table (an island's): an app path under `baseURL`; a named route cannot be built there. */
function detachedHref(to: string | RouteLocation, baseURL: string, ctx: ComponentRenderContext): string {
  const path = pathTarget(to, (name) => new DiagnosticError(HAMUR_E4708, { name }))
  return ctx.href ? ctx.href(path) : withBase(path, baseURL)
}

/** The props a generic component takes in JSX: its own, a `key` and its content. */
type JsxProps<P> = P & { key?: string | number | null; children?: JSXChildren }

/**
 * The match of `path` on the page's route, kept in `app.links` and read there: a navigation writes only the matches it changes,
 * so it renders again only those links and not every link on screen.
 */
function sharedMatch(app: HamurQwikStore, path: string, route: RouteValue): number {
  const match = untrack(() => linkMatch(path, route))
  if (!path.startsWith("/")) return match
  const links = untrack(() => app.links)
  if (untrack(() => links[path]) !== match) links[path] = match
  return links[path]!
}

const LinkComponent = component$((props: LinkProps) => {
  const ctx = contextOf(useServerData<Context>("hamur"))
  // Qwik waits for a promise a render throws and renders again, so the client has started by then and the reads below are tracked.
  if (!ctx) throw clientContext()
  const app = useContext(HAMUR_QWIK, null)
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  const link = useStore({ href: "" })
  useContextProvider(HAMUR_LINK, link)
  warnRemovedLinkProps(props)
  const rest = Object.fromEntries(
    Object.entries(props).filter(([name]) => !(LINK_OWN as readonly string[]).includes(name)),
  ) as Record<string, unknown>
  const baseURL = app?.baseURL ?? ctx.baseURL ?? "/"
  const defaults = linkDefaultsOf(null, app?.link ?? ctx.app.config.link)
  const followsRoute =
    !!app &&
    (isQueryLocation(props.to) ||
      (props.relative === "route" && typeof props.to === "string") ||
      untrack(() => levelRoute(app, level) !== app.route))
  const route = app ? (followsRoute ? levelRoute(app, level) : untrack(() => levelRoute(app, level))) : undefined
  const relative = route ? relativeTarget(props.to, route, props.relative) : props.to
  const given = route && isQueryLocation(relative) ? searchTarget(relative, route) : relative
  const href = (to: string | RouteLocation) => ("idPrefix" in ctx ? detachedHref(to, baseURL, ctx) : ctx.href(to))
  const resolved = resolveLinkTarget(ctx.app, given, rest, "idPrefix" in ctx ? undefined : ctx.href, props.external)
  const target = href(resolved.to)
  link.href = target
  const path = typeof resolved.to === "string" ? resolved.to : withoutBase(target, baseURL)
  const match = !route ? 0 : followsRoute ? linkMatch(path, route) : sharedMatch(app!, path, route)
  const active = match > 0
  const exact = match === 2
  const attributes = linkAttributes({
    href: target,
    external: props.external,
    ...linkPrefetchProps(props, defaults),
    replace: props.replace,
    viewTransition: props.viewTransition,
    pendingClass: props.pendingClass ?? defaults.pendingClass,
    trim: isQueryLocation(props.to),
    mask: props.mask === undefined ? undefined : href(props.mask),
    unmaskOnReload: props.unmaskOnReload,
    ariaCurrent:
      typeof rest["aria-current"] === "string"
        ? rest["aria-current"]
        : exact
          ? (props.ariaCurrentValue ?? "page")
          : undefined,
    rel: rest.rel,
    target: rest.target,
    noRel: props.noRel,
    prefetchedClass: props.prefetchedClass ?? defaults.prefetchedClass,
    scroll: props.scroll,
    keepFocus: props.keepFocus,
    prefetchDelay: props.prefetchDelay ?? defaults.prefetchDelay,
    externalRelAttribute: defaults.externalRelAttribute,
  })
  const classes = [
    classText(props.class),
    active ? (props.activeClass ?? defaults.activeClass) : "",
    exact ? (props.exactActiveClass ?? defaults.exactActiveClass) : "",
  ]
    .filter(Boolean)
    .join(" ")
  return (
    <a {...(resolved.props as PropsOf<"a">)} {...attributes} {...(classes ? { class: classes } : {})}>
      <Slot />
    </a>
  )
})

/**
 * A plain `<a href>` with `<Slot />` as its content and no handler of its own: the core's document listener navigates on a
 * click, so a click loads none of `Link`'s code.
 */
export const Link = LinkComponent as unknown as <T extends string = string>(
  props: JsxProps<LinkProps<T>>,
  key: string | null,
  flags: number,
) => JSXOutput

export interface NavigateProps<T extends string = string> {
  to: CheckedTarget<T, false> | RouteLocation
  replace?: boolean
  /** Navigation state kept in the history entry; the target reads it as `useRoute().state`. A first request is answered with a 302, which carries none. */
  state?: NavigateOptions["state"]
}

const NavigateComponent = component$((props: NavigateProps) => {
  if (isServer) throw redirect<string>(props.to as string | RouteLocation)
  useVisibleTask$(
    () => void navigateTo<string>(props.to as string | RouteLocation, { replace: props.replace, state: props.state }),
    {
      strategy: "document-ready",
    },
  )
  return null
})

/** Navigates to `to` once it is on screen; on the server it throws the redirect `navigateTo` throws there. */
export const Navigate = NavigateComponent as unknown as <T extends string = string>(
  props: JsxProps<NavigateProps<T>>,
  key: string | null,
  flags: number,
) => JSXOutput

interface FormBaseProps {
  encType?: "application/x-www-form-urlencoded" | "multipart/form-data"
  replace?: boolean
  reset?: boolean
  reloadDocument?: boolean
  refresh?: boolean
  /** With a server function: the store of `useAction(fn, { instance })` this form belongs to. */
  instance?: string | number
  restore?: boolean
  /** `false` keeps the scroll position for the navigation the form starts. */
  scroll?: boolean
  /** `true` leaves the focus where it is. */
  keepFocus?: boolean
  /** `true` or `{ types }` runs this navigation in a view transition, `false` turns it off. */
  viewTransition?: boolean | { types: readonly string[] }
}

export type FormProps<N extends string = string> = FormBaseProps &
  Omit<PropsOf<"form">, keyof FormBaseProps | "action" | "method" | "children"> &
  /** A server function posts to this page with `?_fn=<id>`. */
  (
    | { action: ((...args: never[]) => unknown) & { readonly url: string }; method?: "post" }
    | { action?: string | (RouteLocation & { name: N }); method?: "get" }
  )

const FORM_OWN = [
  "action",
  "handler",
  "method",
  "encType",
  "replace",
  "reset",
  "reloadDocument",
  "refresh",
  "instance",
  "restore",
  "scroll",
  "keepFocus",
  "viewTransition",
  "children",
] as const

type FormHandler = Pick<Handler<never, unknown>, "id" | "method" | "label">

type FormElementProps = FormBaseProps &
  Omit<PropsOf<"form">, keyof FormBaseProps | "action" | "method" | "children"> & {
    action?: string | RouteLocation
    /** The server function's id, method and label: a container's state cannot hold the function itself. */
    handler?: FormHandler
  }

const FormElement = component$((props: FormElementProps) => {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  const app = useContext(HAMUR_QWIK, null)
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  const { action, handler } = props
  const rest = Object.fromEntries(
    Object.entries(props).filter(([name]) => !(FORM_OWN as readonly string[]).includes(name)),
  ) as PropsOf<"form">
  const baseURL = app?.baseURL ?? ctx.baseURL ?? "/"
  const href = (to: string | RouteLocation) => ("idPrefix" in ctx ? detachedHref(to, baseURL, ctx) : ctx.href(to))
  const page = app ? levelRoute(app, level).fullPath.replace(/#.*$/, "") : undefined
  const target = handler
    ? functionFormAction(handler, page ? href(page) : "/", props.instance)
    : action !== undefined
      ? href(action)
      : page && href(page)
  return (
    <form
      {...rest}
      method={handler ? "post" : "get"}
      action={target}
      enctype={props.encType}
      data-hamur-form=""
      data-hamur-replace={props.replace ? "" : undefined}
      data-hamur-reset={props.reset ? "" : undefined}
      data-hamur-reload={props.reloadDocument ? "" : undefined}
      data-hamur-refresh={props.refresh === false ? "false" : undefined}
      data-hamur-restore={props.restore === false ? "false" : undefined}
      {...formAttributes(props)}
    >
      <Slot />
    </form>
  )
})

/**
 * A `<form data-hamur-form>` with its content and no handler of its own: the core's submit listener sends a `get` form
 * through the navigator, and a form with a server function posts it to this page. It hands a `component$` the server
 * function's id instead of the function, which a container's state cannot hold.
 */
export function Form<N extends string = string>(props: JsxProps<FormProps<N>>): JSXOutput {
  const { action, method, children, ...rest } = props as JsxProps<FormProps> & Record<string, unknown>
  assertFormMethod(action, method as string | undefined)
  if (typeof action !== "function")
    return (
      <FormElement {...rest} action={action}>
        {children}
      </FormElement>
    )
  const { id, method: verb, label } = action as unknown as FormHandler
  return (
    <FormElement {...rest} handler={{ id, method: verb, label }}>
      {children}
    </FormElement>
  )
}

/** The route the component renders under, a store: read `route.path` in the render, or track it in `useTask$` with `track(() => route.path)`. */
export function useRoute<N extends RouteName>(name: N): Readonly<RouteFor<N>>
export function useRoute<N extends RouteName = never>(): Readonly<RouteFor<N>>
export function useRoute(): Readonly<RouteValue>
export function useRoute(_name?: string): Readonly<RouteValue> {
  const app = appOf("useRoute")
  return levelRoute(app, useContext(HAMUR_LEVEL, NO_PATH))
}

/** `{ navigate, back, forward, replace, prefetch, refresh }` as QRLs, and `revalidation`; a `$` that captures it serializes. */
export function useRouter(): QwikRouter {
  appOf("useRouter")
  return useContext(HAMUR_ROUTER)
}

/** The navigator's state, a read-only store: `state`, `pending`, `to`, `requested`, `revalidation`, `type`. */
export function useNavigation(): Readonly<StoreNavigation> {
  return appOf("useNavigation").navigation
}

/** Inside a `Link`'s content, a read-only store whose `pending` is true while a navigation to that link is in flight; false anywhere else. */
export function useLinkStatus(): { readonly pending: boolean } {
  const app = useContext(HAMUR_QWIK, null)
  const link = useContext(HAMUR_LINK, null)
  const status = useStore({ pending: false })
  useTask$(({ track }) => {
    const navigation = app && track(() => ({ ...app.navigation }))
    const href = link && track(() => link.href)
    status.pending = !!href && !!navigation && linkPending(href, navigation, app.baseURL)
  })
  return status
}

/** The app path a `Link` with that `to` and `relative` goes to from the route the component renders under. */
export function useResolvedPath(to: string, { relative }: { relative?: "route" } = {}): Readonly<Signal<string>> {
  const app = appOf("useResolvedPath")
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  return useComputed$(() => resolveRelative(to, levelRoute(app, level), relative))
}

/** The `context` of the nearest `Outlet` above the component; `undefined` when it has none. */
export function useOutletContext<T = unknown>(): T {
  return useContext(HAMUR_OUTLET_CONTEXT, { value: undefined }).value as T
}

/** The layout the page renders in and its props; `{ name: false, props: {} }` without one. */
export function useLayout(): Readonly<Signal<{ name: string | false; props: Record<string, unknown> }>> {
  const app = appOf("useLayout")
  return useComputed$(() => layoutOf({ components: app.tree as never }))
}

/** The path segments below the level the component renders in, outermost first. */
export function useLayoutSegments(slot?: string): Readonly<Signal<string[]>> {
  const app = appOf("useLayoutSegments")
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  return useComputed$(() => segmentsAt(app, level, slot))
}

/** The first segment below the level the component renders in, or `null`. */
export function useLayoutSegment(slot?: string): Readonly<Signal<string | null>> {
  const app = appOf("useLayoutSegment")
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  return useComputed$(() => segmentsAt(app, level, slot)[0] ?? null)
}

/** `route.matched`, outermost first, each with its params and the data of its loader. */
export function useMatches(): Readonly<Signal<MatchedRoute[]>> {
  const app = appOf("useMatches")
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  return useComputed$(() => matchesOf(levelRoute(app, level), app.data, app.reads))
}

/** The loader data of route `name` while it is matched, else `undefined`. */
export function useRouteData<N extends RouteDataName>(name: N): Readonly<Signal<RouteDataOf<N>>> {
  const app = appOf("useRouteData")
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  return useComputed$(() => routeDataOf(levelRoute(app, level), app.data, name) as RouteDataOf<N>)
}

type Search = RouteValue["search"]

/** A navigation to the page on screen with another search, `replace` by default; `next` may be a function of the search. */
export type QwikSetSearch = QRL<
  (next: Search | ((prev: Search) => Search), options?: { replace?: boolean }) => Promise<NavigationFailure | undefined>
>

/** The validated search of the page, or what `select` (a QRL) makes of it, and `set`, a QRL that navigates to another search. */
export function useSearch(): { value: Readonly<Signal<Search>>; set: QwikSetSearch }
export function useSearch<S>(select: QRL<(search: Search) => S>): { value: Readonly<Signal<S>>; set: QwikSetSearch }
export function useSearch<S>(select?: QRL<(search: Search) => S>): {
  value: Readonly<Signal<S | Search>>
  set: QwikSetSearch
} {
  const app = appOf("useSearch")
  const level = useContext(HAMUR_LEVEL, NO_PATH)
  const router = useContext(HAMUR_ROUTER)
  const value = useComputed$(async () => {
    const search = levelRoute(app, level).search
    return select ? await select(search) : search
  })
  const set: QwikSetSearch = $(
    (next: Search | ((prev: Search) => Search), { replace = true }: { replace?: boolean } = {}) => {
      const update = { query: (prev: Search) => (typeof next === "function" ? next(prev) : next) }
      return replace ? router.replace(update) : router.navigate(update)
    },
  )
  return { value, set }
}

const preventing = new Set<string>()

/** Registers `fn` as a blocker on the page's navigator under `id` until `cleanup` runs. */
async function armPreventNavigate(
  id: string,
  fn: QRL<NavigationBlocker>,
  cleanup: (fn: () => void) => void,
): Promise<void> {
  preventing.add(id)
  await clientContext()
  const blocker = await fn.resolve()
  const remove = navigationBlocker((args) => blocker(args))
  cleanup(() => {
    remove()
    preventing.delete(id)
  })
}

/**
 * Runs `fn` (a QRL) before each navigation while the component is on screen; `true` blocks it. A component the browser renders
 * shows once `fn` is registered; on a resumed page, registering starts the app's client.
 */
export function usePreventNavigate(fn: QRL<NavigationBlocker>): void {
  const id = useId()
  useTask$(async ({ cleanup }) => {
    if (!isServer && startedClientContext()) await armPreventNavigate(id, fn, cleanup)
  })
  useVisibleTask$(
    async ({ cleanup }) => {
      if (!preventing.has(id)) await armPreventNavigate(id, fn, cleanup)
    },
    { strategy: "document-ready" },
  )
}

/** What `useBlocker` gives: a read-only store of the blocker's state, with `proceed` and `reset` as QRLs. */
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

const blockers = new Map<string, BlockerStore>()
const waiting = new Map<string, Array<(store: BlockerStore) => void>>()

/** The blocker of `id` once the task that makes it has run. */
const blockerOf = (id: string): Promise<BlockerStore> => {
  const made = blockers.get(id)
  return made ? Promise.resolve(made) : new Promise((resolve) => waiting.set(id, [...(waiting.get(id) ?? []), resolve]))
}

/** Makes the blocker of `id`, registers it on the page's navigator and keeps `value` at its state until `cleanup` runs. */
async function armBlocker(
  id: string,
  given: QwikBlockerOptions,
  value: QwikBlocker,
  cleanup: (fn: () => void) => void,
): Promise<void> {
  await clientContext()
  const shouldBlock = await given.shouldBlock.resolve()
  const store = createBlocker({ shouldBlock, beforeUnload: given.beforeUnload })
  blockers.set(id, store)
  for (const resolve of waiting.get(id) ?? []) resolve(store)
  waiting.delete(id)
  const unsubscribe = store.subscribe(() => {
    const { state, location } = store.get()
    value.state = state
    value.location = location && routeValue(location)
  })
  const stop = store.start()
  cleanup(() => {
    unsubscribe()
    stop()
    if (blockers.get(id) === store) blockers.delete(id)
  })
}

/**
 * Blocks a navigation while `shouldBlock` (a QRL) is true, until `proceed` or `reset`. A component the browser renders shows once
 * its blocker is registered; on a resumed page, registering starts the app's client.
 */
export function useBlocker(options: QRL<ShouldBlock> | QwikBlockerOptions): Readonly<QwikBlocker> {
  const id = useId()
  const given = typeof options === "function" ? { shouldBlock: options } : options
  const value = useStore<QwikBlocker>({
    state: "unblocked",
    proceed: $(() => blockers.get(id)?.get().proceed()),
    reset: $(() => blockers.get(id)?.get().reset()),
  })
  const live = blockers.get(id)
  if (live)
    void given.shouldBlock.resolve().then((shouldBlock) => {
      live.setOptions({ shouldBlock, beforeUnload: given.beforeUnload })
      live.sync()
    })
  // Qwik holds the component's render for this task's promise, so the blocker guards a back or a link before the page shows.
  useTask$(async ({ cleanup }) => {
    if (!isServer && startedClientContext()) await armBlocker(id, given, value, cleanup)
  })
  useVisibleTask$(
    async ({ cleanup }) => {
      if (!blockers.has(id)) await armBlocker(id, given, value, cleanup)
    },
    { strategy: "document-ready" },
  )
  useVisibleTask$(
    async ({ track }) => {
      const store = await blockerOf(id)
      track(() => store.sync())
    },
    { strategy: "document-ready" },
  )
  return value
}

/** `{ style }` with the element's `view-transition-name`. */
export function transitionName(name: string): { style: { viewTransitionName: string } } {
  return { style: { viewTransitionName: checkTransitionName(name) } }
}
