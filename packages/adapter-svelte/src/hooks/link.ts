import { getContext } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import type { RouteLocation } from "hamur/app"
import { withoutBase } from "hamur/app"
import type { CheckedTarget, LinkDefaults, LinkSlot, UseLinkOptions } from "hamur/adapter"
import {
  linkPending,
  createLinkSlot,
  isQueryLocation,
  linkAttributes,
  linkDefaultsOf,
  linkPrefetchProps,
  linkState,
  relativeTarget,
  resolveLinkTarget,
  searchTarget,
  routerFrom,
} from "hamur/adapter"
import type { AppState, Level } from "../contexts.ts"
import { LEVEL_KEY, APP_KEY, detachedHref, peekNavigation } from "../contexts.ts"
import type { Source } from "../store.ts"
import { track } from "../store.ts"
import LinkComponent from "../Link.svelte"

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof LinkComponent {
  const bound = (anchor: unknown, props: object) =>
    (LinkComponent as unknown as (anchor: unknown, props: object) => unknown)(
      anchor,
      new Proxy(props, {
        get: (target, key, receiver) => (key === "defaults" ? defaults : Reflect.get(target, key, receiver)),
      }),
    )
  return bound as never
}

/** The `LinkSlot` of a link to `to` as getters, for an element that renders its own `<a>`; `to` and `options` may be functions. `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: CheckedTarget<T> | RouteLocation | (() => CheckedTarget<T> | RouteLocation),
  options?: UseLinkOptions | (() => UseLinkOptions),
): Readonly<LinkSlot> {
  const source = getContext<Source<AppState> | undefined>(APP_KEY)
  const read = source && track(source)
  const level = getContext<Level | undefined>(LEVEL_KEY)
  const subscribeNavigation = createSubscriber((update) => source?.get().navigation?.subscribe(update) ?? (() => {}))
  const slot = (): LinkSlot => {
    subscribeNavigation()
    const app = read?.()
    const given = (typeof options === "function" ? options() : options) ?? {}
    const base = (typeof to === "function" ? to() : to) as string | RouteLocation
    const searched = app
      ? searchTarget(relativeTarget(base, level?.route ?? app.route, given.relative), app.route, given.query as never)
      : base
    const { to: target } = resolveLinkTarget(app?.app, searched, given, app?.href, given.external)
    const href = app ? app.href(target) : detachedHref(target)
    const current = app
      ? linkState(typeof target === "string" ? target : withoutBase(href, app.baseURL), app.route)
      : { active: false, exact: false }
    const defaults = linkDefaultsOf(app?.app)
    return createLinkSlot({
      href,
      to: target,
      attrs: linkAttributes({
        href,
        external: given.external,
        ...linkPrefetchProps({}, defaults),
        replace: given.replace,
        viewTransition: given.viewTransition,
        pendingClass: defaults.pendingClass,
        trim: !!given.query || isQueryLocation(base),
        ariaCurrent: current.exact ? "page" : undefined,
        prefetchedClass: defaults.prefetchedClass,
        scroll: given.scroll,
        keepFocus: given.keepFocus,
        prefetchDelay: defaults.prefetchDelay,
        externalRelAttribute: defaults.externalRelAttribute,
      }),
      active: current.active,
      exact: current.exact,
      pending: !!app && linkPending(href, peekNavigation(app.navigation), app.baseURL),
      external: given.external,
      options: {
        replace: given.replace,
        state: given.state,
        viewTransition: given.viewTransition,
        scroll: given.scroll === false ? false : undefined,
        keepFocus: given.keepFocus,
      },
      router: app ? routerFrom(app.router) : null,
    })
  }
  return {
    get href() {
      return slot().href
    },
    get attrs() {
      return slot().attrs
    },
    get active() {
      return slot().active
    },
    get exact() {
      return slot().exact
    },
    get pending() {
      return slot().pending
    },
    navigate: (event) => slot().navigate(event),
    prefetch: () => slot().prefetch(),
  }
}
