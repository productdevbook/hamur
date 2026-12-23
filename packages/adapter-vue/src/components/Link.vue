<script setup lang="ts" generic="T extends string = string">
import {
  computed,
  inject,
  normalizeClass,
  provide,
  onUnmounted,
  useAttrs,
  useTemplateRef,
  watchEffect,
  type PropType,
} from "vue"
import { withoutBase, type RouteLocation } from "hamur/app"
import { plainState } from "../plain-state.ts"
import {
  createLinkSlot,
  isQueryLocation,
  linkAttributes,
  linkDefaultsOf,
  linkPending,
  linkPrefetchProps,
  linkState,
  relativeTarget,
  resolveLinkTarget,
  searchTarget,
  setLinkState,
  type CheckedTarget,
  type LinkDefaults,
  type Navigation,
  type PrefetchOn,
  warnRemovedLinkProps,
  routerFrom,
  wholeApp,
} from "hamur/adapter"
import { AppKey, BaseURLKey, HrefKey, LinkHrefKey, NavigationKey, RouteKey, RouterKey, detachedHref } from "../keys.ts"

defineOptions({ inheritAttrs: false })

const props = defineProps({
  to: { type: [String, Object] as PropType<CheckedTarget<T> | RouteLocation>, required: true },
  replace: Boolean,
  prefetch: { type: [Boolean, String] as PropType<boolean>, default: undefined },
  prefetchOn: { type: [String, Object] as PropType<PrefetchOn>, default: undefined },
  href: { type: null, default: undefined },
  noPrefetch: { type: null, default: undefined },
  viewTransition: { type: [Boolean, Object] as PropType<boolean | { types: readonly string[] }>, default: undefined },
  query: { type: Function as PropType<(prev: never) => Record<string, unknown>>, default: undefined },
  state: { type: Object as PropType<Record<string, unknown>>, default: undefined },
  relative: { type: String as PropType<"route">, default: undefined },
  mask: { type: String, default: undefined },
  unmaskOnReload: { type: Boolean, default: undefined },
  activeClass: { type: String, default: undefined },
  exactActiveClass: { type: String, default: undefined },
  pendingClass: { type: String, default: undefined },
  external: Boolean,
  noRel: Boolean,
  prefetchedClass: { type: String, default: undefined },
  scroll: { type: Boolean, default: undefined },
  keepFocus: Boolean,
  prefetchDelay: { type: Number, default: undefined },
  onBeforeNavigate: { type: Function as PropType<(nav: Navigation) => void>, default: undefined },
  custom: Boolean,
  defaults: { type: Object as PropType<LinkDefaults>, default: undefined },
  ariaCurrentValue: {
    type: String as PropType<"page" | "step" | "location" | "date" | "time" | "true">,
    default: "page",
  },
})
warnRemovedLinkProps(props)
const baseURL = inject(BaseURLKey, "/")
const app = wholeApp(inject(AppKey, null))
const resolvedDefaults = computed(() => linkDefaultsOf(app, props.defaults))
const linkClasses = computed(() => ({
  active: props.activeClass ?? resolvedDefaults.value.activeClass,
  exact: props.exactActiveClass ?? resolvedDefaults.value.exactActiveClass,
  pending: props.pendingClass ?? resolvedDefaults.value.pendingClass,
  prefetched: props.prefetchedClass ?? resolvedDefaults.value.prefetchedClass,
}))
const resolve = inject(HrefKey, detachedHref)
const route = inject(RouteKey, null)
const given = computed(() => props.to)
const attrs = useAttrs()
const linked = computed(() =>
  resolveLinkTarget(
    app,
    route ? searchTarget(relativeTarget(given.value, route, props.relative), route, props.query) : given.value,
    { ...props, ...attrs },
    resolve,
    props.external,
  ),
)
const target = computed(() => linked.value.to)
const resolved = computed(() => resolve(target.value))
provide(LinkHrefKey, resolved)
const matched = computed(() =>
  route
    ? linkState(typeof target.value === "string" ? target.value : withoutBase(resolved.value, baseURL), route)
    : { active: false, exact: false },
)
const element = useTemplateRef<HTMLAnchorElement>("anchor")
let kept: HTMLAnchorElement | null = null
watchEffect(() => {
  if (kept && kept !== element.value) setLinkState(kept, undefined)
  kept = element.value
  const before = props.onBeforeNavigate
  if (kept) setLinkState(kept, plainState(props.state), before ? (nav) => props.onBeforeNavigate?.(nav) : undefined)
})
onUnmounted(() => kept && setLinkState(kept, undefined))

function marked() {
  const { active, exact } = matched.value
  const left = linked.value.props as Record<string, unknown>
  const bound: Record<string, unknown> = Object.fromEntries(Object.entries(attrs).filter(([name]) => name in left))
  const classes = normalizeClass([attrs.class, active && linkClasses.value.active, exact && linkClasses.value.exact])
  if (classes) bound.class = classes
  const { rel, ...written } = linkAttributes({
    href: resolved.value,
    external: props.external,
    ...linkPrefetchProps(props, resolvedDefaults.value),
    replace: props.replace,
    viewTransition: props.viewTransition,
    pendingClass: linkClasses.value.pending,
    trim: !!props.query || isQueryLocation(given.value),
    mask: props.mask === undefined ? undefined : resolve(props.mask),
    unmaskOnReload: props.unmaskOnReload,
    ariaCurrent: exact && bound["aria-current"] === undefined ? props.ariaCurrentValue : undefined,
    rel: attrs.rel,
    target: attrs.target,
    noRel: props.noRel,
    prefetchedClass: linkClasses.value.prefetched,
    scroll: props.scroll,
    keepFocus: props.keepFocus,
    prefetchDelay: props.prefetchDelay ?? resolvedDefaults.value.prefetchDelay,
    externalRelAttribute: resolvedDefaults.value.externalRelAttribute,
  })
  return Object.assign(bound, rel === undefined ? {} : { rel }, written)
}

const heldRouter = inject(RouterKey, null)
const router = heldRouter && routerFrom(heldRouter)
const navigation = inject(NavigationKey, null)
const linkSlot = computed(() =>
  createLinkSlot({
    href: resolved.value,
    to: target.value,
    attrs: linkAttributes({
      href: resolved.value,
      external: props.external,
      ...linkPrefetchProps(props, resolvedDefaults.value),
      replace: props.replace,
      viewTransition: props.viewTransition,
      pendingClass: linkClasses.value.pending,
      trim: !!props.query || isQueryLocation(given.value),
      mask: props.mask === undefined ? undefined : resolve(props.mask),
      unmaskOnReload: props.unmaskOnReload,
      ariaCurrent: matched.value.exact ? props.ariaCurrentValue : undefined,
      rel: attrs.rel,
      target: attrs.target,
      noRel: props.noRel,
      prefetchedClass: linkClasses.value.prefetched,
      scroll: props.scroll,
      keepFocus: props.keepFocus,
      prefetchDelay: props.prefetchDelay ?? resolvedDefaults.value.prefetchDelay,
      externalRelAttribute: resolvedDefaults.value.externalRelAttribute,
    }),
    active: matched.value.active,
    exact: matched.value.exact,
    pending: navigation !== null && linkPending(resolved.value, navigation.value, baseURL),
    external: props.external,
    options: {
      replace: props.replace,
      state: plainState(props.state),
      mask: props.mask,
      unmaskOnReload: props.unmaskOnReload,
      viewTransition: props.viewTransition,
      scroll: props.scroll === false ? false : undefined,
      keepFocus: props.keepFocus || undefined,
    },
    router,
  }),
)
</script>

<template>
  <slot v-if="custom" v-bind="linkSlot" />
  <a v-else ref="anchor" v-bind="marked()">
    <slot />
  </a>
</template>
