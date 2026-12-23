import type { AnchorHTMLAttributes, ComponentChildren } from "preact"
import { createElement } from "preact"
import { useCallback, useContext, useLayoutEffect, useRef } from "preact/hooks"
import type { HamurLinkProps, RouteLocation } from "hamur/app"
import { withoutBase } from "hamur/app"
import type {
  LinkDefaults,
  LinkSlot,
  ResolvedLinkDefaults,
  UseLinkOptions,
  PrefetchOn,
  Navigation,
  CheckedTarget,
  RouteValue,
} from "hamur/adapter"
import {
  createLinkSlot,
  linkAttributes,
  linkState,
  warnRemovedLinkProps,
  relativeTarget,
  resolveLinkTarget,
  setLinkState,
  linkPending,
  linkDefaultsOf,
  linkPrefetchProps,
  isQueryLocation,
  searchTarget,
} from "hamur/adapter"
import { AppContextContext, BaseURLContext, HrefContext, LinkHrefContext, RouteContext } from "../contexts.ts"
import { useHeldRouter } from "./held-router.ts"
import { useNavigationOf } from "./peek-navigation.ts"
import { onBeforeNavigate } from "./navigation-hooks.ts"

interface LinkOwnProps extends HamurLinkProps {
  replace?: boolean
  prefetch?: boolean
  prefetchOn?: PrefetchOn
  /** Removed: write `to`. */
  href?: never
  /** Removed: write `prefetch={false}`. */
  noPrefetch?: never
  /** The query as a function of the validated search of the page on screen. */
  query?: (prev: RouteValue["search"]) => RouteValue["search"]
  /** A serializable object kept in the history entry the click pushes, read as `useRoute().state`. */
  state?: Record<string, unknown>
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
  /** ms a hover or focus waits before it prefetches; one that ends sooner prefetches nothing. */
  prefetchDelay?: number
  /** Runs for a navigation this anchor started, after the `onBeforeNavigate` hooks; `nav.cancel()` stops it. */
  onBeforeNavigate?: (nav: Navigation) => void
  /** A function renders the link itself: it is given the `LinkSlot` and `Link` renders only what it returns. */
  children?: ComponentChildren | ((link: LinkSlot) => ComponentChildren)
}

interface LinkBaseProps extends Record<string, unknown>, LinkOwnProps {}

/** `T` is the string `to`, which is checked against the route table. */
export type LinkProps<T extends string = string> = LinkBaseProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkOwnProps | "href" | "children" | "ref"> & {
    to: CheckedTarget<T> | RouteLocation
  }

type AppRef = ((element: HTMLAnchorElement | null) => void | (() => void)) | { current: HTMLAnchorElement | null }

const NO_DEFAULTS: LinkDefaults = {}

function linkElement(props: LinkProps, defaults: LinkDefaults) {
  return createElement(typeof props.children === "function" ? CustomLink : AnchorLink, {
    link: props,
    defaults,
  } as never)
}

export function Link<T extends string = string>(props: LinkProps<T>) {
  return linkElement(props as LinkProps, NO_DEFAULTS)
}

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof Link {
  return ((props: LinkProps) => linkElement(props, defaults)) as typeof Link
}

/** The `LinkSlot` of a link to `to`, for an element that renders its own `<a>`; `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: CheckedTarget<T> | RouteLocation,
  options?: UseLinkOptions,
): LinkSlot {
  return useLinkSlot({ to, ...options } as never, linkDefaultsOf(useContext(AppContextContext)))
}

function useLinkTarget<A extends object>(props: LinkProps, attrs: A) {
  warnRemovedLinkProps(props)
  const { to: target, query, relative } = props
  const route = useContext(RouteContext)
  const hrefOf = useContext(HrefContext)
  const app = useContext(AppContextContext)
  const searched = route ? searchTarget(relativeTarget(target, route, relative), route, query) : target
  const { to, props: rest } = resolveLinkTarget(app, searched, attrs, hrefOf, props.external)
  return { to, route, hrefOf, href: hrefOf(to), rest }
}

function AnchorLink({ link: props, defaults }: { link: LinkProps; defaults: LinkDefaults }) {
  const d = linkDefaultsOf(useContext(AppContextContext), defaults)
  const {
    to: _to,
    href: _href,
    noPrefetch: _noPrefetch,
    query,
    state: entryState,
    relative: _relative,
    mask,
    unmaskOnReload,
    viewTransition,
    replace,
    prefetch,
    prefetchOn,
    activeClass = d.activeClass,
    exactActiveClass = d.exactActiveClass,
    pendingClass = d.pendingClass,
    ariaCurrentValue = "page",
    external,
    noRel,
    prefetchedClass = d.prefetchedClass,
    scroll,
    keepFocus,
    prefetchDelay = d.prefetchDelay,
    onBeforeNavigate,
    children,
    ...attrs
  } = props as LinkProps & { children?: ComponentChildren }
  const baseURL = useContext(BaseURLContext)
  const { to, route, hrefOf, href, rest } = useLinkTarget(props, attrs)
  const anchor = useRef<HTMLAnchorElement | null>(null)
  const appRef = rest.ref as AppRef | undefined
  const ref = useCallback(
    (element: HTMLAnchorElement | null) => {
      anchor.current = element
      if (typeof appRef !== "function") return void (appRef && (appRef.current = element))
      const cleanup = appRef(element)
      return typeof cleanup === "function" ? () => void ((anchor.current = null), cleanup()) : undefined
    },
    [appRef],
  )
  const before = useRef(onBeforeNavigate)
  before.current = onBeforeNavigate
  const hasBefore = onBeforeNavigate !== undefined
  useLayoutEffect(() => {
    const element = anchor.current
    if (!element || (entryState === undefined && !hasBefore)) return
    setLinkState(element, entryState, hasBefore ? (nav) => before.current?.(nav) : undefined)
    return () => setLinkState(element, undefined)
  }, [entryState, hasBefore])
  const state = route ? linkState(typeof to === "string" ? to : withoutBase(href, baseURL), route) : undefined
  const key = "className" in rest ? "className" : "class"
  const classes = [rest[key], state?.active && activeClass, state?.exact && exactActiveClass].filter(Boolean).join(" ")
  return createElement(
    "a",
    {
      ...rest,
      ref,
      ...(classes ? { [key]: classes } : {}),
      ...linkAttributes({
        href,
        external,
        ...linkPrefetchProps({ prefetch, prefetchOn }, d),
        replace,
        viewTransition,
        pendingClass,
        trim: !!query || isQueryLocation(props.to),
        mask: mask === undefined ? undefined : hrefOf(mask),
        unmaskOnReload,
        ariaCurrent: state?.exact && rest["aria-current"] === undefined ? ariaCurrentValue : undefined,
        rel: rest.rel,
        target: rest.target,
        noRel,
        prefetchedClass,
        scroll,
        keepFocus,
        prefetchDelay,
        externalRelAttribute: d.externalRelAttribute,
      }),
    },
    createElement(LinkHrefContext.Provider, { value: href }, children),
  )
}

function CustomLink({ link: props, defaults }: { link: LinkProps; defaults: LinkDefaults }) {
  const slot = useLinkSlot(props, linkDefaultsOf(useContext(AppContextContext), defaults))
  return createElement(
    LinkHrefContext.Provider,
    { value: slot.href },
    (props.children as (link: LinkSlot) => ComponentChildren)(slot),
  )
}

function useLinkSlot(props: LinkProps, d: ResolvedLinkDefaults): LinkSlot {
  const {
    state: entryState,
    mask,
    unmaskOnReload,
    viewTransition,
    replace,
    prefetch,
    prefetchOn,
    pendingClass = d.pendingClass,
    ariaCurrentValue = "page",
    external,
    noRel,
    prefetchedClass = d.prefetchedClass,
    scroll,
    keepFocus,
    prefetchDelay = d.prefetchDelay,
    query,
    rel,
    target,
  } = props
  const baseURL = useContext(BaseURLContext)
  const router = useHeldRouter()
  const navigation = useNavigationOf(true)
  const { to, route, hrefOf, href } = useLinkTarget(props, props)
  const state = route ? linkState(typeof to === "string" ? to : withoutBase(href, baseURL), route) : undefined
  return createLinkSlot({
    href,
    to,
    attrs: linkAttributes({
      href,
      external,
      ...linkPrefetchProps({ prefetch, prefetchOn }, d),
      replace,
      viewTransition,
      pendingClass,
      trim: !!query || isQueryLocation(props.to),
      mask: mask === undefined ? undefined : hrefOf(mask),
      unmaskOnReload,
      ariaCurrent: state?.exact ? ariaCurrentValue : undefined,
      rel,
      target,
      noRel,
      prefetchedClass,
      scroll,
      keepFocus,
      prefetchDelay,
      externalRelAttribute: d.externalRelAttribute,
    }),
    active: !!state?.active,
    exact: !!state?.exact,
    pending: linkPending(href, navigation, baseURL),
    external,
    options: {
      replace,
      state: entryState,
      mask,
      unmaskOnReload,
      viewTransition,
      scroll: scroll === false ? false : undefined,
      keepFocus,
    },
    router,
  })
}
