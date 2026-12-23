import type { Accessor } from "solid-js"
import { createComponent, createEffect, createMemo, merge, omit, untrack, useContext } from "solid-js"
import type { JSX } from "@solidjs/web"
import { isServer } from "@solidjs/web"
import type { HamurLinkProps, RouteLocation } from "hamur/app"
import { withoutBase } from "hamur/app"
import type {
  LinkDefaults,
  LinkSlot,
  Navigation,
  UseLinkOptions,
  PrefetchOn,
  CheckedTarget,
  RouteValue,
} from "hamur/adapter"
import {
  createLinkSlot,
  isQueryLocation,
  linkAttributes,
  linkState,
  warnRemovedLinkProps,
  relativeTarget,
  setLinkState,
  linkDefaultsOf,
  linkPrefetchProps,
  linkPending,
  resolveLinkTarget,
  searchTarget,
} from "hamur/adapter"
import { AppContext as AppStateContext, LevelContext, LinkHrefContext, detachedHref } from "../contexts.ts"
import { element, Anchor } from "./shared.ts"
import { useRouter } from "./router.ts"
import { navigationSignal } from "./peek-navigation.ts"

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
  /** A function renders the link itself: it is given the `LinkSlot` and `Link` renders only what it returns; a function literal given as the child (a data property, not a getter) is the one detected, so no child is evaluated twice. */
  children?: JSX.Element | ((link: LinkSlot) => JSX.Element)
}

interface LinkBaseProps extends Record<string, unknown>, LinkOwnProps {}

/** `T` is the string `to`, which is checked against the route table. */
export type LinkProps<T extends string = string> = LinkBaseProps &
  Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkOwnProps | "href" | "children"> & {
    to: CheckedTarget<T> | RouteLocation
  }

const NO_DEFAULTS: LinkDefaults = {}

function linkElement(props: LinkProps, defaults: LinkDefaults): JSX.Element {
  const own = Object.getOwnPropertyDescriptor(props, "children")
  return createComponent(typeof own?.value === "function" ? CustomLink : AnchorLink, { link: props, defaults })
}

export function Link<T extends string = string>(props: LinkProps<T>): JSX.Element {
  return linkElement(props as LinkProps, NO_DEFAULTS)
}

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof Link {
  return ((props: LinkProps) => linkElement(props, defaults)) as typeof Link
}

/** The `LinkSlot` of a link to `to`, for an element that renders its own `<a>`; `to` and `options` may be accessors. `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: CheckedTarget<T> | RouteLocation | Accessor<CheckedTarget<T> | RouteLocation>,
  options?: UseLinkOptions | Accessor<UseLinkOptions>,
): Accessor<LinkSlot> {
  const given = (): UseLinkOptions => (typeof options === "function" ? options() : options) ?? {}
  const value = (key: PropertyKey) =>
    key === "to" ? (typeof to === "function" ? to() : to) : (given() as Record<PropertyKey, unknown>)[key]
  const own = (key: PropertyKey) => key === "to" || Object.hasOwn(given(), key)
  // A proxy, so every option and registry prop stays an accessor read when used, as Solid props are.
  const props = new Proxy(
    {},
    {
      get: (_, key) => value(key),
      has: (_, key) => own(key),
      ownKeys: () => ["to", ...Reflect.ownKeys(given()).filter((key) => key !== "to")],
      getOwnPropertyDescriptor: (_, key) =>
        own(key) ? { configurable: true, enumerable: true, get: () => value(key) } : undefined,
    },
  )
  return linkSlotOf(props as unknown as LinkProps, NO_DEFAULTS)
}

function linkParts(props: LinkProps) {
  const base = useContext(AppStateContext)
  const level = useContext(LevelContext)
  untrack(() => warnRemovedLinkProps(props))
  const given = createMemo(() => props.to)
  const resolved = createMemo(() => {
    const searched = base
      ? searchTarget(
          relativeTarget(given(), (level ?? { state: base }).state().route, props.relative),
          base().route,
          props.query,
        )
      : given()
    return resolveLinkTarget(base?.().app, searched, props, base?.().href, props.external)
  })
  const target = () => resolved().to
  const href = createMemo(() => (base ? base().href(target()) : detachedHref(target())))
  const state = createMemo(() =>
    base
      ? linkState(
          typeof target() === "string" ? (target() as string) : withoutBase(href(), base().baseURL),
          base().route,
        )
      : { active: false, exact: false },
  )
  return { base, target, href, state }
}

function AnchorLink(own: { link: LinkProps; defaults: LinkDefaults }): JSX.Element {
  const props = own.link
  const { base, href, state } = linkParts(props)
  const app = base ? untrack(base).app : undefined
  const kept = resolveLinkTarget(app, "/", props, undefined, true).props
  const owned = Object.keys(props).filter((name) => !(name in kept))
  const rest = omit(
    props,
    "to",
    "href",
    "query",
    "state",
    "relative",
    "mask",
    "unmaskOnReload",
    "viewTransition",
    "replace",
    "prefetch",
    "prefetchOn",
    "noPrefetch",
    "activeClass",
    "exactActiveClass",
    "pendingClass",
    "ariaCurrentValue",
    "external",
    "noRel",
    "prefetchedClass",
    "scroll",
    "keepFocus",
    "prefetchDelay",
    "onBeforeNavigate",
    "children",
    ...(owned as never[]),
  )
  const d = linkDefaultsOf(app, own.defaults)
  const classes = () => {
    const { active, exact } = state()
    return (
      [
        rest.class,
        active && (props.activeClass ?? d.activeClass),
        exact && (props.exactActiveClass ?? d.exactActiveClass),
      ]
        .filter(Boolean)
        .join(" ") || undefined
    )
  }
  const written = () =>
    linkAttributes({
      href: href(),
      external: props.external,
      ...linkPrefetchProps(props, d),
      replace: props.replace,
      viewTransition: props.viewTransition,
      pendingClass: props.pendingClass ?? d.pendingClass,
      trim: !!props.query || isQueryLocation(props.to),
      mask: props.mask === undefined ? undefined : base ? base().href(props.mask) : detachedHref(props.mask),
      unmaskOnReload: props.unmaskOnReload,
      ariaCurrent: rest["aria-current"] === undefined && state().exact ? (props.ariaCurrentValue ?? "page") : undefined,
      rel: rest.rel,
      target: rest.target,
      noRel: props.noRel,
      prefetchedClass: props.prefetchedClass ?? d.prefetchedClass,
      scroll: props.scroll,
      keepFocus: props.keepFocus,
      prefetchDelay: props.prefetchDelay ?? d.prefetchDelay,
      externalRelAttribute: d.externalRelAttribute,
    })
  let anchor: HTMLAnchorElement | undefined
  createEffect(
    () => [props.state, props.onBeforeNavigate] as const,
    ([entryState, before]) => {
      const element = anchor
      if (!element || (entryState === undefined && !before)) return
      setLinkState(element, entryState, before ? (nav) => props.onBeforeNavigate?.(nav) : undefined)
      return () => setLinkState(element, undefined)
    },
  )
  return createComponent(
    Anchor,
    merge(
      rest,
      {
        ref(element: HTMLAnchorElement) {
          anchor = element
          if (typeof rest.ref === "function") (rest.ref as (element: HTMLAnchorElement) => void)(element)
        },
        get children() {
          return createComponent(LinkHrefContext, {
            value: href,
            get children() {
              return props.children as JSX.Element
            },
          })
        },
      },
      written,
      // Solid's server renderer writes `class=""` for any `class` key, so the key exists only when there is a class.
      isServer && !classes()
        ? {}
        : {
            get class() {
              return classes()
            },
          },
    ),
  )
}

function linkSlotOf(props: LinkProps, defaults: LinkDefaults): Accessor<LinkSlot> {
  const { base, target, href, state } = linkParts(props)
  const d = linkDefaultsOf(base ? untrack(base).app : undefined, defaults)
  const router = base ? useRouter() : null
  const navigation = base ? navigationSignal(true) : undefined
  return createMemo(() => {
    const { active, exact } = state()
    return createLinkSlot({
      href: href(),
      to: target(),
      attrs: linkAttributes({
        href: href(),
        external: props.external,
        ...linkPrefetchProps(props, d),
        replace: props.replace,
        viewTransition: props.viewTransition,
        pendingClass: props.pendingClass ?? d.pendingClass,
        trim: !!props.query || isQueryLocation(props.to),
        mask: props.mask === undefined ? undefined : base ? base().href(props.mask) : detachedHref(props.mask),
        unmaskOnReload: props.unmaskOnReload,
        ariaCurrent: exact ? (props.ariaCurrentValue ?? "page") : undefined,
        rel: props.rel,
        target: props.target,
        noRel: props.noRel,
        prefetchedClass: props.prefetchedClass ?? d.prefetchedClass,
        scroll: props.scroll,
        keepFocus: props.keepFocus,
        prefetchDelay: props.prefetchDelay ?? d.prefetchDelay,
        externalRelAttribute: d.externalRelAttribute,
      }),
      active,
      exact,
      pending: !!navigation && linkPending(href(), navigation(), base?.().baseURL),
      external: props.external,
      options: {
        replace: props.replace,
        state: props.state,
        mask: props.mask,
        unmaskOnReload: props.unmaskOnReload,
        viewTransition: props.viewTransition,
        scroll: props.scroll === false ? false : undefined,
        keepFocus: props.keepFocus,
      },
      router,
    })
  })
}

function CustomLink(own: { link: LinkProps; defaults: LinkDefaults }): JSX.Element {
  const props = own.link
  const slot = linkSlotOf(props, own.defaults)
  return createComponent(LinkHrefContext, {
    value: () => slot().href,
    get children() {
      return (props.children as (link: LinkSlot) => JSX.Element)(slot())
    },
  })
}
