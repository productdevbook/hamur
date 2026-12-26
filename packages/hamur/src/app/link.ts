import type { RouteValue } from "../adapter/api.ts"
import type { ResolvedRoute, RouteMatch } from "../adapter/types.ts"
import { locationHref, matchHref, routesOfHref, type RouteLocation } from "./location.ts"
import { customSearchCodec } from "./search-codec.ts"
import type { Navigation } from "./navigation.ts"
import type { AppContext } from "./app.ts"
import { prefetchAttribute, type PrefetchOn, type PrefetchProps, type PrefetchResult } from "./prefetch.ts"
import { viewTransitionAttribute, type ViewTransitionCall } from "./view-transition-option.ts"
import type { NavigateOptions } from "./navigator/index.ts"
import type { NavigationFailure } from "./router-api.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W3010 } from "../shared/diagnostics/client/HAMUR_W3010.ts"
import { warnOnce } from "../shared/deprecate.ts"
import { APP_PATH, linkNote } from "./island-link.ts"
import { decodeSegment } from "../shared/route-rules.ts"

export interface LinkState {
  active: boolean
  exact: boolean
}

type LinkRoute = Pick<ResolvedRoute, "path" | "params" | "matched" | "query">

/** Decodes the segments one by one, so an encoded `/` stays apart from a separator. */
function normalise(path: string): string {
  const decoded = path.includes("%")
    ? path
        .split("/")
        .map((segment) => decodeSegment(segment).replaceAll("%", "%25").replaceAll("/", "%2F"))
        .join("/")
    : path
  return decoded.length > 1 && decoded.endsWith("/") ? decoded.slice(0, -1) : decoded
}

function sortedQuery(params: URLSearchParams): string {
  params.sort()
  return params.toString()
}

function routeQuery(query: LinkRoute["query"]): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query))
    for (const item of Array.isArray(value) ? value : [value]) params.append(key, item)
  return sortedQuery(params)
}

// A matched literal has the same canonical path for all links on the page. A custom codec can
// write a query even for an empty input, and a parameter can change while the match lives.
const literals = new WeakMap<RouteMatch, { pattern: string; path: string }>()

function filledPath(match: RouteMatch, params: LinkRoute["params"]): string | undefined {
  const { path } = match
  const literal = !path.includes(":") && !customSearchCodec()
  if (literal) {
    const held = literals.get(match)
    if (held?.pattern === path) return held.path
  }
  try {
    const filled = normalise(matchHref(match, params))
    if (literal) literals.set(match, { pattern: path, path: filled })
    return filled
  } catch {
    return undefined
  }
}

/** Whether a `Link` to the app path `to` is an active or an exact-active link on `route`, whose page a link finds by its own path on each alias too; exact-active compares the query too, in any key order. */
export function linkState(to: string, route: LinkRoute): LinkState {
  if (!/^\/(?!\/)/.test(to)) return { active: false, exact: false }
  const [, pathname, search = ""] = /^([^?#]*)(?:\?([^#]*))?/.exec(to)!
  const target = normalise(pathname!)
  const leaf = route.matched.at(-1)
  if (target === normalise(route.path) || (leaf && target === filledPath(leaf, route.params)))
    return { active: true, exact: sortedQuery(new URLSearchParams(search)) === routeQuery(route.query) }
  for (let i = 0; i < route.matched.length - 1; i++)
    if (filledPath(route.matched[i]!, route.params) === target) return { active: true, exact: false }
  return { active: false, exact: false }
}

export type LinkBeforeNavigate = (nav: Navigation) => void

interface LinkEntry {
  state?: Record<string, unknown>
  onBeforeNavigate?: LinkBeforeNavigate
}

const linkEntries = new WeakMap<object, LinkEntry>()

/** The `state` and the `onBeforeNavigate` handler of a `Link`, kept for its anchor element; `undefined` for both removes the entry. */
export function setLinkState(
  element: object,
  state: Record<string, unknown> | undefined,
  onBeforeNavigate?: LinkBeforeNavigate,
): void {
  if (state === undefined && onBeforeNavigate === undefined) linkEntries.delete(element)
  else linkEntries.set(element, { state, onBeforeNavigate })
}

export function linkStateOf(element: object): Record<string, unknown> | undefined {
  return linkEntries.get(element)?.state
}

export function linkBeforeNavigateOf(element: object): LinkBeforeNavigate | undefined {
  return linkEntries.get(element)?.onBeforeNavigate
}

const OTHER_ORIGIN = /^(?:https?:)?\/\//i

/** What `app.link` and `defineLink` set for every `Link` that does not carry the prop. */
export interface LinkDefaults {
  activeClass?: string
  exactActiveClass?: string
  pendingClass?: string
  prefetchedClass?: string
  /** The `rel` of a `target="_blank"` or other-origin link; `false` adds none. */
  externalRelAttribute?: string | false
  prefetch?: boolean
  prefetchOn?: PrefetchOn
  prefetchDelay?: number
}

/** What `useLink(to, options)` takes of a `Link`'s props, with the registry's, which link resolvers read. */
export interface UseLinkOptions extends HamurLinkProps {
  replace?: boolean
  external?: boolean
  relative?: "route"
  query?: (prev: RouteValue["search"]) => RouteValue["search"]
  state?: Record<string, unknown>
  scroll?: boolean
  keepFocus?: boolean
  viewTransition?: ViewTransitionCall
}

export type ResolvedLinkDefaults = LinkDefaults & {
  activeClass: string
  exactActiveClass: string
  pendingClass: string
}

/** What a `Link` uses when neither `app.link`, `defineLink` nor a prop says otherwise. */
export const LINK_DEFAULTS: ResolvedLinkDefaults = {
  activeClass: "router-link-active",
  exactActiveClass: "router-link-exact-active",
  pendingClass: "router-link-pending",
}

/** `LINK_DEFAULTS`, then `app.link` of the app, then `defaults` (`defineLink`); a prop of the element wins over all three. */
export function linkDefaultsOf(
  app: Pick<AppContext, "config"> | null | undefined,
  defaults?: LinkDefaults,
): ResolvedLinkDefaults {
  const layers = [app?.config?.link, defaults]
  const merged: Record<string, unknown> = { ...LINK_DEFAULTS }
  for (const layer of layers) {
    if (!layer) continue
    for (const [key, value] of Object.entries(layer)) if (value !== undefined) merged[key] = value
    if (layer.prefetchOn !== undefined && layer.prefetch === undefined) merged.prefetch = true
  }
  return merged as unknown as ResolvedLinkDefaults
}

/** The prefetch props of a `Link`, or the defaults' when the element carries neither; a `prefetch` that is not a boolean is ignored. */
export function linkPrefetchProps(props: PrefetchProps, defaults: LinkDefaults): PrefetchProps {
  const { prefetch, prefetchOn } = props
  if (typeof prefetch === "boolean") return { prefetch, prefetchOn }
  if (prefetchOn !== undefined) return { prefetch: undefined, prefetchOn }
  return { prefetch: defaults.prefetch, prefetchOn: defaults.prefetchOn }
}

export interface LinkRelInput {
  href: string
  /** `app.link.externalRelAttribute`; default `"noopener noreferrer"`. */
  externalRelAttribute?: string | false
  target?: unknown
  rel?: unknown
  noRel?: boolean
  external?: boolean
}

/** The `rel` a `Link` renders, or `undefined` to leave the one the props carry. */
export function linkRel({
  href,
  target,
  rel,
  noRel,
  external,
  externalRelAttribute = "noopener noreferrer",
}: LinkRelInput): string | undefined {
  const given = typeof rel === "string"
  const value = given
    ? rel
    : !noRel &&
        externalRelAttribute &&
        ((typeof target === "string" && target.toLowerCase() === "_blank") || OTHER_ORIGIN.test(href))
      ? externalRelAttribute
      : undefined
  if (!external) return given ? undefined : value
  if (!value) return "external"
  return value.toLowerCase().split(/\s+/).includes("external") ? value : `external ${value}`
}

export interface LinkExtraInput extends LinkRelInput {
  prefetchedClass?: string
  scroll?: boolean
  keepFocus?: boolean
  /** ms an `interaction` prefetch waits; 0 or less writes nothing. */
  prefetchDelay?: number
}

let linkCheck: ((href: string) => void) | undefined

/** `hamur dev` sets the check every rendered `Link` calls with its href; builds never do. */
export function setLinkCheck(check: ((href: string) => void) | undefined): () => void {
  linkCheck = check
  return () => {
    if (linkCheck === check) linkCheck = undefined
  }
}

/** The attributes the `Link` adds to the anchor of a `Link`, only for the props that are set. */
export function linkExtraAttributes(input: LinkExtraInput): Record<string, string> {
  return addExtraAttributes(input, {})
}

function addExtraAttributes(input: LinkExtraInput, attrs: Record<string, string>): Record<string, string> {
  if ((import.meta as { dev?: boolean }).dev && !input.external) linkCheck?.(input.href)
  const rel = linkRel(input)
  if (rel !== undefined) attrs.rel = rel
  if (input.prefetchedClass) attrs["data-hamur-prefetched-class"] = input.prefetchedClass
  if (input.scroll === false) attrs["data-hamur-scroll"] = "false"
  if (input.keepFocus) attrs["data-hamur-keepfocus"] = ""
  if (!input.external && (input.prefetchDelay ?? 0) > 0)
    attrs["data-hamur-prefetch-delay"] = String(input.prefetchDelay)
  return attrs
}

/** In dev, one warning per prop name and process for `href`, `noPrefetch` and a string `prefetch` of a `Link`; the adapters read none of the three. */
export function warnRemovedLinkProps(props: object): void {
  if (import.meta.deprecations !== false) {
    const { href, noPrefetch, prefetch } = props as Record<string, unknown>
    const warn = (name: string, prop: string, replacement: string) =>
      warnOnce(`link:${name}`, `[hamur] ${diagnostic(HAMUR_W3010, { prop, replacement })}`)
    if (href !== undefined) warn("href", "href", "to")
    if (noPrefetch !== undefined) warn("noPrefetch", "noPrefetch", "prefetch={false}")
    if (typeof prefetch === "string") warn("prefetch", `prefetch="${prefetch}"`, "prefetch={false} or prefetchOn")
  }
}

export interface LinkAttributeInput extends LinkExtraInput, PrefetchProps {
  replace?: boolean
  viewTransition?: ViewTransitionCall
  pendingClass?: string
  trim?: boolean
  /** The based href of the `mask`. */
  mask?: string
  unmaskOnReload?: boolean
  ariaCurrent?: string
}

/** Every attribute a `Link` writes on its anchor, for a custom render to spread on its own `<a>`; an unset prop writes none. */
export function linkAttributes(input: LinkAttributeInput): Record<string, string> {
  const view = viewTransitionAttribute(input.viewTransition)
  const attrs: Record<string, string> = {}
  if (input.ariaCurrent !== undefined) attrs["aria-current"] = input.ariaCurrent
  attrs.href = input.href
  attrs["data-hamur-prefetch"] = input.external ? "false" : prefetchAttribute(input)
  if (input.replace) attrs["data-hamur-replace"] = ""
  if (view !== undefined) attrs["data-hamur-view-transition"] = view
  if (input.pendingClass !== undefined && input.pendingClass !== LINK_DEFAULTS.pendingClass)
    attrs["data-hamur-pending-class"] = input.pendingClass
  if (input.trim) attrs["data-hamur-trim"] = ""
  if (input.mask !== undefined) {
    attrs["data-hamur-mask"] = input.mask
    if (input.unmaskOnReload === false) attrs["data-hamur-unmask"] = "false"
  }
  if (typeof input.target === "string") attrs.target = input.target
  return addExtraAttributes(input, attrs)
}

/** The navigation attributes a `Form` writes on its `<form>`, as `Link` writes them; `undefined` for an unset prop. */
export function formAttributes(input: { scroll?: boolean; keepFocus?: boolean; viewTransition?: ViewTransitionCall }): {
  "data-hamur-scroll": string | undefined
  "data-hamur-keepfocus": string | undefined
  "data-hamur-view-transition": string | undefined
} {
  return {
    "data-hamur-scroll": input.scroll === false ? "false" : undefined,
    "data-hamur-keepfocus": input.keepFocus ? "" : undefined,
    "data-hamur-view-transition": viewTransitionAttribute(input.viewTransition),
  }
}

/** What a custom-rendered `Link` is given (built for `useLink` too). */
export interface LinkSlot {
  /** Based, with `app.trailingSlash`'s form. */
  href: string
  /** `href`, `data-hamur-*`, `rel`, `aria-current` …, ready to spread on an `<a>`. */
  attrs: Record<string, string>
  active: boolean
  exact: boolean
  pending: boolean
  /** Calls `preventDefault` on the event, then the navigator; an `external` link loads the document. */
  navigate(event?: { preventDefault(): void }): Promise<NavigationFailure | undefined>
  prefetch(): Promise<PrefetchResult>
}

export interface LinkSlotInput {
  href: string
  to: string | RouteLocation
  attrs: Record<string, string | undefined>
  active: boolean
  exact: boolean
  pending: boolean
  external?: boolean
  options: { [K in keyof NavigateOptions]: NavigateOptions[K] | undefined }
  router: {
    navigate(to: string | RouteLocation, options?: NavigateOptions): Promise<NavigationFailure | undefined>
    prefetch(to: string | RouteLocation): Promise<PrefetchResult>
  } | null
}

export function createLinkSlot({
  href,
  to,
  attrs,
  active,
  exact,
  pending,
  external,
  options,
  router,
}: LinkSlotInput): LinkSlot {
  return {
    href,
    attrs: Object.fromEntries(
      Object.entries(attrs).filter((entry): entry is [string, string] => entry[1] !== undefined),
    ),
    active,
    exact,
    pending,
    async navigate(event) {
      event?.preventDefault()
      if (external) return void globalThis.location?.assign(href)
      return router?.navigate(
        to,
        Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)),
      )
    },
    prefetch: async () => (router ? router.prefetch(to) : { type: "skipped" }),
  }
}

const RELATIVE = /^(?![a-z][a-z\d+.-]*:|[/\\?#])./i

/**
 * The app path a relative `to` leads to from `route`. Without `relative` it is resolved against the URL path as a
 * browser does; with `"route"`, against the path of the route's pattern filled with its params. Any other target is returned as is.
 */
export function resolveRelative(
  to: string,
  route: Pick<ResolvedRoute, "path" | "params" | "matched">,
  relative?: "route",
): string {
  if (!RELATIVE.test(to)) return to
  let base = route.path
  const leaf = relative === "route" ? route.matched.at(-1) : undefined
  if (leaf) {
    try {
      base = `${matchHref(leaf, route.params).replace(/\/$/, "")}/`
    } catch {}
  }
  const url = new URL(to, `http://hamur${base.startsWith("/") ? base : `/${base}`}`)
  let path = url.pathname
  if (leaf && path.length > 1 && path.endsWith("/") && !/^[^?#]*\/(?:[?#]|$)/.test(to)) path = path.slice(0, -1)
  return `${path}${url.search}${url.hash}`
}

/** `Link relative`: `to` resolved by `resolveRelative` when `relative` is `"route"` and `to` is a string. */
export function relativeTarget<T extends string | RouteLocation>(
  to: T,
  route: Pick<ResolvedRoute, "path" | "params" | "matched">,
  relative?: "route",
): T | string {
  return relative === "route" && typeof to === "string" ? resolveRelative(to, route, "route") : to
}

/** The props of every adapter's `Link`; a module augments it with the props its link resolver reads. */
export interface HamurLinkProps {}

/** Rewrites the app path of a `Link` before the adapter adds the base and builds its `href`. */
export interface LinkResolver {
  /** Prop names the resolver reads; adapters do not write them as attributes. */
  props?: readonly string[]
  resolve(to: string, props: Readonly<Record<string, unknown>>): string
}

export interface ResolvedLinkTarget<T, P> {
  /** `to`, or the app path the resolvers made of it (a named location is turned into its path first). */
  to: T | string
  /** The props without the names the resolvers own. */
  props: P
}

type LinkResolve = (
  to: string | RouteLocation,
  props: object,
  href: unknown,
  external: boolean | undefined,
) => ResolvedLinkTarget<string | RouteLocation, object>

const linkResolves = new WeakMap<object, LinkResolve>()
const linkResolverLists = new WeakMap<object, LinkResolver[]>()

/** Adds `resolver` after those `app` has; the returned function removes it. */
export function addLinkResolver(app: AppContext, resolver: LinkResolver): () => void {
  const list = linkResolverLists.get(app) ?? []
  if (!linkResolverLists.has(app)) {
    linkResolverLists.set(app, list)
    linkResolves.set(app, (to, props, href, external) => runLinkResolvers(list, to, props, href, external))
  }
  list.push(resolver)
  return () => {
    const index = list.indexOf(resolver)
    if (index !== -1) list.splice(index, 1)
  }
}

function runLinkResolvers(
  list: LinkResolver[],
  to: string | RouteLocation,
  props: object,
  href: unknown,
  external: boolean | undefined,
): ResolvedLinkTarget<string | RouteLocation, object> {
  if (!list.length) return { to, props }
  let target = to
  if (!external) {
    const routes = typeof target === "string" ? undefined : target.name === undefined ? [] : routesOfHref(href)
    if (routes) target = locationHref(routes, target as RouteLocation)
    for (const resolver of list)
      if (typeof target === "string" && APP_PATH.test(target))
        target = resolver.resolve(target, props as Readonly<Record<string, unknown>>)
  }
  const owned = list.flatMap((resolver) => resolver.props ?? [])
  if (!owned.some((name) => Object.hasOwn(props, name))) return { to: target, props }
  const descriptors: Record<string, PropertyDescriptor> = Object.getOwnPropertyDescriptors(props)
  for (const name of owned) delete descriptors[name]
  return { to: target, props: Object.defineProperties({}, descriptors) }
}

/**
 * What every adapter's `Link` calls before it builds its `href`: `to` through the link resolvers of `app` in
 * registration order, and `props` (those it writes as attributes) without the names they own. `href` is the context's
 * `href`, whose route table turns a named location into its app path; an `external` link's `to` is never resolved.
 */
export function resolveLinkTarget<T extends string | RouteLocation, P extends object>(
  app: object | null | undefined,
  to: T,
  props: P,
  href?: unknown,
  external?: boolean,
): ResolvedLinkTarget<T, P> {
  linkNote?.(app, to, external)
  const resolve = app ? linkResolves.get(app) : undefined
  return (resolve ? resolve(to, props, href, external) : { to, props }) as ResolvedLinkTarget<T, P>
}
