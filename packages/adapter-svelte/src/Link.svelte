<script lang="ts" generics="T extends string = string">
  import { getContext, setContext, type Snippet } from "svelte"
  import type { HTMLAnchorAttributes } from "svelte/elements"
  import { withoutBase, type HamurLinkProps, type RouteLocation } from "hamur/app"
  import { createSubscriber } from "svelte/reactivity"
  import {
    LINK_DEFAULTS,
    createLinkSlot,
    linkAttributes,
    linkDefaultsOf,
    linkExtraAttributes,
    linkPending,
    linkPrefetchProps,
    linkState,
    prefetchAttribute,
    viewTransitionAttribute,
    relativeTarget,
    resolveLinkTarget,
    searchTarget,
    setLinkState,
    type CheckedTarget,
    type LinkDefaults,
    type LinkSlot,
    type Navigation,
    type PrefetchOn,
    warnRemovedLinkProps,
  } from "hamur/adapter"
  import { APP_KEY, LEVEL_KEY, LINK_KEY, detachedHref, peekNavigation, type AppState, type Level } from "./context.ts"
  import { track, type Source } from "./store.ts"

  interface Props extends Omit<HTMLAnchorAttributes, "href" | "children">, HamurLinkProps {
    to: CheckedTarget<T> | RouteLocation
    /** Removed: write `to`. */
    href?: never
    replace?: boolean
    prefetch?: boolean
    prefetchOn?: PrefetchOn
    /** Removed: write `prefetch={false}`. */
    noPrefetch?: never
    viewTransition?: boolean | { types: readonly string[] }
    query?: (prev: never) => Record<string, unknown>
    state?: Record<string, unknown>
    relative?: "route"
    mask?: string
    unmaskOnReload?: boolean
    activeClass?: string
    exactActiveClass?: string
    pendingClass?: string
    ariaCurrentValue?: "page" | "step" | "location" | "date" | "time" | "true"
    external?: boolean
    noRel?: boolean
    prefetchedClass?: string
    scroll?: boolean
    prefetchDelay?: number
    onBeforeNavigate?: (nav: Navigation) => void
    /** Renders only the `children` snippet, given the `LinkSlot`, instead of an `<a>`. */
    custom?: boolean
    /** Set by `defineLink`; read over `app.link`. */
    defaults?: LinkDefaults
    children?: Snippet<[LinkSlot]>
  }

  let {
    to,
    href: removedHref,
    query,
    state: entryState,
    relative,
    mask,
    unmaskOnReload,
    replace = false,
    prefetch,
    prefetchOn,
    noPrefetch: removedNoPrefetch,
    viewTransition,
    activeClass,
    exactActiveClass,
    pendingClass,
    ariaCurrentValue = "page",
    external,
    noRel,
    prefetchedClass,
    scroll,
    prefetchDelay,
    onBeforeNavigate,
    custom = false,
    defaults,
    children,
    ...rest
  }: Props = $props()
  warnRemovedLinkProps({ href: removedHref, noPrefetch: removedNoPrefetch, prefetch })
  const source = getContext<Source<AppState> | undefined>(APP_KEY)
  const read = source && track(source)
  const level = getContext<Level | undefined>(LEVEL_KEY)
  const baseURL = source?.get().baseURL ?? "/"
  const resolved = $derived(linkDefaultsOf(source?.get().app, defaults))
  const classes = $derived({
    active: activeClass ?? resolved.activeClass,
    exact: exactActiveClass ?? resolved.exactActiveClass,
    pending: pendingClass ?? resolved.pendingClass,
    prefetched: prefetchedClass ?? resolved.prefetchedClass,
  })
  const mode = $derived(external ? "false" : prefetchAttribute(linkPrefetchProps({ prefetch, prefetchOn }, resolved)))
  const given = $derived(to)
  const linked = $derived(
    resolveLinkTarget(
      read?.().app,
      read ? searchTarget(relativeTarget(given, level?.route ?? read().route, relative), read().route, query) : given,
      rest,
      read?.().href,
      external,
    ),
  )
  const target = $derived(linked.to)
  const attrs = $derived(linked.props)
  const href = $derived(read ? read().href(target) : detachedHref(target))
  setContext(LINK_KEY, () => href)
  const current = $derived(
    read
      ? linkState(typeof target === "string" ? target : withoutBase(href, baseURL), read().route)
      : { active: false, exact: false },
  )
  let anchor: HTMLAnchorElement | undefined = $state()
  $effect(() => {
    const element = anchor
    const before = onBeforeNavigate
    if (!element || (entryState === undefined && !before)) return
    setLinkState(element, entryState, before ? (nav) => onBeforeNavigate?.(nav) : undefined)
    return () => setLinkState(element, undefined)
  })
  const extras = $derived(
    linkExtraAttributes({
      href,
      external,
      noRel,
      rel: rest.rel,
      target: rest.target,
      prefetchedClass: classes.prefetched,
      scroll,
      prefetchDelay: prefetchDelay ?? resolved.prefetchDelay,
      externalRelAttribute: resolved.externalRelAttribute,
    }),
  )
  const subscribeNavigation = createSubscriber((update) => source?.get().navigation?.subscribe(update) ?? (() => {}))
  const slot = $derived.by(() => {
    subscribeNavigation()
    const app = read?.()
    return createLinkSlot({
      href,
      to: target,
      attrs: linkAttributes({
        href,
        external,
        ...linkPrefetchProps({ prefetch, prefetchOn }, resolved),
        replace,
        viewTransition,
        pendingClass: classes.pending,
        trim: !!query,
        mask: mask === undefined ? undefined : app ? app.href(mask) : detachedHref(mask),
        unmaskOnReload,
        ariaCurrent: current.exact ? ariaCurrentValue : undefined,
        rel: rest.rel,
        target: rest.target,
        noRel,
        prefetchedClass: classes.prefetched,
        scroll,
        prefetchDelay: prefetchDelay ?? resolved.prefetchDelay,
        externalRelAttribute: resolved.externalRelAttribute,
      }),
      active: current.active,
      exact: current.exact,
      pending: !!app && linkPending(href, peekNavigation(app.navigation), app.baseURL),
      external,
      options: {
        replace,
        state: entryState,
        mask,
        unmaskOnReload,
        viewTransition,
        scroll: scroll === false ? false : undefined,
      },
      router: app?.router ?? null,
    })
  })
  const plain = $derived(children as Snippet | undefined)
  const marked = $derived({
    ...attrs,
    ...extras,
    ...(current.active ? { class: [rest.class, classes.active, current.exact && classes.exact] } : {}),
    ...(current.exact && attrs["aria-current"] === undefined ? { "aria-current": ariaCurrentValue } : {}),
  })
</script>

{#if custom}
  {@render children?.(slot)}
{:else}
  <a
    bind:this={anchor}
    {...marked}
    {href}
    data-hamur-prefetch={mode}
    data-hamur-replace={replace ? "" : undefined}
    data-hamur-view-transition={viewTransitionAttribute(viewTransition)}
    data-hamur-pending-class={classes.pending === LINK_DEFAULTS.pendingClass ? undefined : classes.pending}
    data-hamur-trim={query ? "" : undefined}
    data-hamur-mask={mask === undefined ? undefined : read ? read().href(mask) : detachedHref(mask)}
    data-hamur-unmask={mask !== undefined && unmaskOnReload === false ? "false" : undefined}>{@render plain?.()}</a
  >
{/if}
