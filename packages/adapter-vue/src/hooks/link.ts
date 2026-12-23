import type { ComputedRef, MaybeRefOrGetter } from "vue"
import { computed, defineComponent, h, inject, toValue } from "vue"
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
} from "hamur/adapter"
import { AppKey, HrefKey, BaseURLKey, NavigationKey, RouteKey, detachedHref } from "../keys.ts"
import LinkComponent from "../components/Link.vue"
import { heldRouter } from "./held-router.ts"

/** A `Link` with `defaults` over `app.link`; a prop of the element wins. */
export function defineLink(defaults: LinkDefaults): typeof LinkComponent {
  return defineComponent({
    name: "Link",
    inheritAttrs: false,
    setup:
      (_, { attrs, slots }) =>
      () =>
        h(LinkComponent as never, { ...attrs, defaults }, slots),
  }) as never
}

/** The `LinkSlot` of a link to `to`, for an element that renders its own `<a>`; `app.link` sets its defaults. */
export function useLink<T extends string = string>(
  to: MaybeRefOrGetter<CheckedTarget<T> | RouteLocation>,
  options?: MaybeRefOrGetter<UseLinkOptions>,
): ComputedRef<LinkSlot> {
  const baseURL = inject(BaseURLKey, "/")
  const resolve = inject(HrefKey, detachedHref)
  const route = inject(RouteKey, null)
  const app = inject(AppKey, null)
  const router = heldRouter()
  const navigation = inject(NavigationKey, null)
  return computed(() => {
    const given = toValue(options) ?? {}
    const defaults = linkDefaultsOf(app)
    const base = toValue(to) as string | RouteLocation
    const searched = route ? searchTarget(relativeTarget(base, route, given.relative), route, given.query) : base
    const { to: target } = resolveLinkTarget(app, searched, given, resolve, given.external)
    const href = resolve(target)
    const state = route
      ? linkState(typeof target === "string" ? target : withoutBase(href, baseURL), route)
      : { active: false, exact: false }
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
        ariaCurrent: state.exact ? "page" : undefined,
        prefetchedClass: defaults.prefetchedClass,
        scroll: given.scroll,
        keepFocus: given.keepFocus,
        prefetchDelay: defaults.prefetchDelay,
        externalRelAttribute: defaults.externalRelAttribute,
      }),
      active: state.active,
      exact: state.exact,
      pending: navigation !== null && linkPending(href, navigation.value, baseURL),
      external: given.external,
      options: {
        replace: given.replace,
        state: given.state,
        viewTransition: given.viewTransition,
        scroll: given.scroll === false ? false : undefined,
        keepFocus: given.keepFocus,
      },
      router,
    })
  })
}
